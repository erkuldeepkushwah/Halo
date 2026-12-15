import { useTableAudio } from './useTableAudio';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, TrendingUp, Users, Volume2 } from 'lucide-react';
import { TICKER_ANNOUNCEMENTS } from '../../../data/lobbyData';
import { ModalType, PlayerState, TigerKingEntry } from '../../../types/app';
import { soundFX } from '../../../utils/sound';
import {
  BetChipsModal,
  DvtMenuModal,
  EmoteDrawer,
  Lucky3PattiModal,
  PlayerInfoModal,
  PlayersListModal,
  TigerKingModal,
  TrendModal,
} from './DvtSubModals';
import {
  CasinoChip,
  DvtOutcome,
  INITIAL_DVT_HISTORY,
  OnlinePlayerEntry,
  PlayingCard,
  ResultOctagon,
  TABLE_SEATS,
  TableSeat,
  createInitialOnlinePlayers,
  createInitialTableSeats,
  createReplacementOnlinePlayer,
  createReplacementSeat,
  drawRandomCard,
} from './dvtData';
import {
  DragonTigerWinCelebration,
  preloadDragonTigerWinSprites,
} from './WinSpriteAnimation';
import {
  ChipFlightOverlay,
  useChipFlightController,
} from '../shared/ChipFlightLayer';

type RoundPhase = 'betting' | 'stop' | 'showdown' | 'waiting';
type BetZone = 'Tie' | 'D' | 'T';

interface DragonVsTigerRoomProps {
  player: PlayerState;
  onExit: () => void;
  onMinimize: () => void;
  onRoundStart: () => void;
  isVisible: boolean;
  onRoundActiveChange: (active: boolean) => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
  onTigerKingUpdate: (entries: TigerKingEntry[]) => void;
}

const CROWD_CHIP_VALUES = [1, 5, 10, 20, 50, 100, 500, 2000] as const;

function pickCrowdChip(zone: BetZone): number {
  const r = Math.random();
  if (zone === 'Tie') {
    if (r < 0.2) return 5;
    if (r < 0.45) return 10;
    if (r < 0.72) return 20;
    if (r < 0.9) return 50;
    return 100;
  }
  if (r < 0.14) return 10;
  if (r < 0.3) return 20;
  if (r < 0.5) return 50;
  if (r < 0.74) return 100;
  if (r < 0.92) return 500;
  return 2000;
}

function pickSeatChip(balance: number): number {
  const affordable = CROWD_CHIP_VALUES.filter((v) => v <= balance);
  if (affordable.length === 0) return 0;
  // When balance is healthy, pick lively mid-to-high chips; when low, step down naturally to 0
  const maxIdx = affordable.length - 1;
  const r = Math.random();
  if (balance >= 2000) {
    if (r < 0.14) return affordable[Math.min(2, maxIdx)]; // 10
    if (r < 0.34) return affordable[Math.min(3, maxIdx)]; // 20
    if (r < 0.56) return affordable[Math.min(4, maxIdx)]; // 50
    if (r < 0.8) return affordable[Math.min(5, maxIdx)]; // 100
    if (r < 0.94) return affordable[Math.min(6, maxIdx)]; // 500
    return affordable[maxIdx]; // 2000
  }
  if (balance >= 200) {
    return affordable[Math.min(maxIdx, Math.floor(Math.random() * affordable.length))];
  }
  // Low balance: bet affordable chips so they can reach 0 cleanly
  return affordable[maxIdx];
}

function createEmptySeatBets(): Record<string, Record<BetZone, number>> {
  const map: Record<string, Record<BetZone, number>> = {
    other: { Tie: 0, D: 0, T: 0 },
  };
  TABLE_SEATS.forEach((s) => {
    map[s.id] = { Tie: 0, D: 0, T: 0 };
  });
  return map;
}

function getCardFaceContent(card: PlayingCard, isWinner: boolean, isDimmed: boolean) {
  return (
    <div
      className={`w-full h-full rounded-[5px] bg-gradient-to-b from-white to-[#f2f4f8] border shadow-[0_4px_14px_rgba(0,0,0,0.8)] flex flex-col justify-between p-1 relative overflow-hidden transition-all duration-300 ${
        isWinner
          ? 'border-[#fff7b2] ring-[2.5px] ring-[#ffe873] shadow-[0_0_24px_rgba(255,166,28,0.98)]'
          : isDimmed
          ? 'border-slate-300 opacity-75 brightness-90'
          : 'border-slate-300'
      }`}
    >
      <div
        className={`leading-none font-black text-[15px] sm:text-[17px] ${
          card.isRed ? 'text-[#d91a1a]' : 'text-[#151824]'
        }`}
      >
        <div>{card.label}</div>
        <div className="text-[12px] sm:text-[14px] -mt-0.5">{card.suit}</div>
      </div>
      <div
        className={`self-end text-[24px] sm:text-[28px] leading-none -mt-3 mr-0.5 ${
          card.isRed ? 'text-[#d91a1a]' : 'text-[#151824]'
        }`}
      >
        {card.suit}
      </div>
    </div>
  );
}

const FlipCardSlot: React.FC<{
  side: 'D' | 'T';
  dealt: boolean;
  flipped: boolean;
  card: PlayingCard | null;
  isWinner: boolean;
  isLoser: boolean;
}> = ({ side, dealt, flipped, card, isWinner, isLoser }) => {
  if (!dealt) {
    return (
      <div className="w-full h-full rounded-[5px] bg-gradient-to-b from-[#252a46] to-[#1a1e33] border border-white/15 shadow-inner" />
    );
  }

  const showFire = flipped && isWinner;

  return (
    <div
      className="relative w-full h-full animate-card-deal"
      style={
        {
          '--deal-x': side === 'D' ? '44px' : '-44px',
          '--deal-y': '-88px',
          '--deal-rot': side === 'D' ? '-15deg' : '15deg',
          animationDelay: side === 'D' ? '0ms' : '120ms',
        } as React.CSSProperties
      }
    >
      {/* Blazing Fire Border & Flame Aura on Winning Top Card */}
      {showFire && (
        <div className="pointer-events-none absolute -inset-[7px] z-0">
          {/* Outer flickering fire halo */}
          <div
            className="absolute inset-0 rounded-[10px] animate-card-fire-aura"
            style={{
              background:
                'radial-gradient(ellipse at 50% 55%, rgba(255,244,156,0.95) 0%, rgba(255,156,28,0.88) 48%, rgba(239,68,68,0.72) 76%, transparent 95%)',
            }}
          />
          {/* Rising flame tongues along top & sides (GPU-only, no filter blur repaint) */}
          <div
            className="absolute -top-2.5 inset-x-0.5 h-5 rounded-t-full animate-card-fire-lick"
            style={{
              background:
                'radial-gradient(circle at 22% 80%, rgba(255,220,85,0.9), rgba(255,98,10,0.65) 55%, transparent 80%), radial-gradient(circle at 52% 85%, rgba(255,245,160,0.95), rgba(255,115,0,0.72) 58%, transparent 82%), radial-gradient(circle at 80% 80%, rgba(255,210,70,0.9), rgba(234,88,12,0.65) 55%, transparent 80%)',
            }}
          />
          <div
            className="absolute inset-y-0 -left-1.5 w-3 rounded-l-full animate-card-fire-lick"
            style={{
              animationDelay: '120ms',
              background:
                'linear-gradient(90deg, transparent, rgba(255,115,0,0.72), rgba(255,235,120,0.85))',
            }}
          />
          <div
            className="absolute inset-y-0 -right-1.5 w-3 rounded-r-full animate-card-fire-lick"
            style={{
              animationDelay: '210ms',
              background:
                'linear-gradient(270deg, transparent, rgba(255,115,0,0.72), rgba(255,235,120,0.85))',
            }}
          />
          {/* Floating fiery embers */}
          <span
            className="absolute -top-1 left-[20%] w-1.5 h-1.5 rounded-full bg-[#fff3a1] shadow-[0_0_6px_#ff8c00] animate-card-ember"
            style={{ '--ember-x': '-5px', animationDelay: '0ms' } as React.CSSProperties}
          />
          <span
            className="absolute -top-1.5 left-[55%] w-1.5 h-1.5 rounded-full bg-[#ffd24d] shadow-[0_0_6px_#ff5500] animate-card-ember"
            style={{ '--ember-x': '4px', animationDelay: '280ms' } as React.CSSProperties}
          />
          <span
            className="absolute -top-1 right-[18%] w-1 h-1 rounded-full bg-[#fff8c9] shadow-[0_0_5px_#ff9500] animate-card-ember"
            style={{ '--ember-x': '6px', animationDelay: '520ms' } as React.CSSProperties}
          />
        </div>
      )}

      {/* Subtle Bottom Fire Glow around Face-Down Cards during Betting */}
      {!flipped && (
        <div className="pointer-events-none absolute -inset-x-[3px] -bottom-[4px] h-[56%] z-0">
          <div
            className="w-full h-full rounded-b-[8px] animate-card-fire-aura"
            style={{
              background:
                'radial-gradient(ellipse at 50% 82%, rgba(255,215,70,0.88) 0%, rgba(255,115,15,0.68) 54%, transparent 88%)',
            }}
          />
        </div>
      )}

      <div className="relative z-10 w-full h-full dvt-card-perspective">
        <div className={`dvt-card-flipper ${flipped ? 'is-flipped' : ''}`}>
          {/* Back Face with Live Burning Flames during Betting */}
          <div className="dvt-card-face rounded-[5px] overflow-hidden shadow-[0_4px_14px_rgba(0,0,0,0.85)] border border-amber-200/55">
            <img
              src="/assets/sprites/dvt/card_back.png"
              alt="Card back"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            {!flipped && (
              <>
                {/* Flickering golden-orange flames over the painted card-back fire */}
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[54%] animate-card-fire-lick mix-blend-screen"
                  style={{
                    background:
                      'radial-gradient(ellipse at 28% 92%, rgba(255,236,120,0.95) 0%, rgba(255,115,0,0.75) 45%, transparent 78%), radial-gradient(ellipse at 72% 90%, rgba(255,240,130,0.95) 0%, rgba(255,105,0,0.75) 45%, transparent 78%), linear-gradient(0deg, rgba(255,165,20,0.78) 0%, rgba(255,80,0,0.35) 55%, transparent 100%)',
                  }}
                />
                {/* Rising sparks/embers from card-back flames */}
                <span
                  className="pointer-events-none absolute bottom-2 left-[24%] w-1.5 h-1.5 rounded-full bg-[#fff6b0] shadow-[0_0_6px_#ff8c00] animate-card-ember"
                  style={{ '--ember-x': '-4px', animationDelay: '0ms' } as React.CSSProperties}
                />
                <span
                  className="pointer-events-none absolute bottom-1.5 left-[54%] w-1.5 h-1.5 rounded-full bg-[#ffd24d] shadow-[0_0_6px_#ff5500] animate-card-ember"
                  style={{ '--ember-x': '3px', animationDelay: '300ms' } as React.CSSProperties}
                />
                <span
                  className="pointer-events-none absolute bottom-2 right-[22%] w-1 h-1 rounded-full bg-[#fff8c9] shadow-[0_0_5px_#ff9500] animate-card-ember"
                  style={{ '--ember-x': '5px', animationDelay: '580ms' } as React.CSSProperties}
                />
              </>
            )}
          </div>

          {/* Front Face */}
          <div className="dvt-card-face dvt-card-face-front">
            {card && getCardFaceContent(card, isWinner, isLoser)}
          </div>
        </div>
      </div>
    </div>
  );
};

export const DragonVsTigerRoom: React.FC<DragonVsTigerRoomProps> = ({
  player,
  onExit,
  onMinimize,
  onRoundStart,
  isVisible,
  onRoundActiveChange,
  onAdjustBalance,
  onOpenLobbyModal,
  onToggleSound,
  onTigerKingUpdate,
}) => {
  const { playEffect, playChipThrow } = useTableAudio(isVisible && player.soundEnabled, player.musicEnabled);
  const [phase, setPhase] = useState<RoundPhase>('betting');
  const [roundId, setRoundId] = useState<number>(1);
  const [timer, setTimer] = useState<number>(14);
  const [showStartIntro, setShowStartIntro] = useState<boolean>(true);
  const [period, setPeriod] = useState<number>(202612093205);
  const [history, setHistory] = useState<DvtOutcome[]>(INITIAL_DVT_HISTORY);

  // Betting state
  const [chipSlots, setChipSlots] = useState<number[]>([1, 5, 10, 20]);
  const [selectedChip, setSelectedChip] = useState<number>(1);
  const [myBets, setMyBets] = useState<Record<BetZone, number>>({ Tie: 0, D: 0, T: 0 });
  const [lastRoundBets, setLastRoundBets] = useState<Record<BetZone, number>>({
    Tie: 0,
    D: 0,
    T: 0,
  });
  const [tablePools, setTablePools] = useState<Record<BetZone, number>>({
    Tie: 0,
    D: 0,
    T: 0,
  });
  const chipFlight = useChipFlightController();
  const [seats, setSeats] = useState<TableSeat[]>(() => createInitialTableSeats());
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerEntry[]>(() =>
    createInitialOnlinePlayers()
  );
  const [justJoinedSeats, setJustJoinedSeats] = useState<Record<string, boolean>>({});
  const [seatWinFloats, setSeatWinFloats] = useState<Record<string, number>>({});
  const [otherWinFloat, setOtherWinFloat] = useState<number | null>(null);
  const [otherThrowPulse, setOtherThrowPulse] = useState<boolean>(false);

  // Card dealing, 3D flip & settlement state
  const [cardsDealt, setCardsDealt] = useState<boolean>(false);
  const [dragonCard, setDragonCard] = useState<PlayingCard | null>(null);
  const [tigerCard, setTigerCard] = useState<PlayingCard | null>(null);
  const [revealDragon, setRevealDragon] = useState<boolean>(false);
  const [revealTiger, setRevealTiger] = useState<boolean>(false);
  const [roundWinner, setRoundWinner] = useState<DvtOutcome | null>(null);
  const [roundWinPayout, setRoundWinPayout] = useState<number>(0);
  const [balancePulse, setBalancePulse] = useState<boolean>(false);
  const [winFloatAmt, setWinFloatAmt] = useState<number | null>(null);
  const [tableResetting, setTableResetting] = useState<boolean>(false);
  const [winStreak, setWinStreak] = useState<number>(0);

  // Floating emotes / VIP greeting / toast
  const [activeEmote, setActiveEmote] = useState<string | null>(null);
  const [vipBanner, setVipBanner] = useState<{ name: string; vip: number } | null>({
    name: 'sira kol',
    vip: 5,
  });
  const [roomToast, setRoomToast] = useState<string | null>(null);

  // Sub-modals & Player Info / Magic FX
  const [subModal, setSubModal] = useState<
    null | 'trend' | 'chips' | 'emote' | 'jackpot' | 'tiger_king' | 'players' | 'menu'
  >(null);
  const [selectedPlayerInfo, setSelectedPlayerInfo] = useState<{
    id: string;
    name: string;
    region: string;
    vip: number;
    balance: number;
    sprite: string;
    ringClass: string;
    badgeBg: string;
  } | null>(null);
  const [magicFx, setMagicFx] = useState<{ icon: string; seatId: string; text: string } | null>(
    null
  );

  // DOM refs for identical chip trajectories on mobile and desktop
  const avatarRef = useRef<HTMLDivElement | null>(null);
  const playerCardRef = useRef<HTMLDivElement | null>(null);
  const dealerRef = useRef<HTMLDivElement | null>(null);
  const onlinePlayersBtnRef = useRef<HTMLButtonElement | null>(null);
  const seatRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tiePlayfieldRef = useRef<HTMLDivElement | null>(null);
  const dragonPlayfieldRef = useRef<HTMLDivElement | null>(null);
  const tigerPlayfieldRef = useRef<HTMLDivElement | null>(null);

  // Mutable refs for clean interval/timeout orchestration
  const myBetsRef = useRef(myBets);
  myBetsRef.current = myBets;
  const seatsRef = useRef<TableSeat[]>(seats);
  const seatTotalWonRef = useRef<Record<string, number>>({});
  const mySessionWonRef = useRef(0);
  const onlinePlayersRef = useRef<OnlinePlayerEntry[]>(onlinePlayers);
  const publishTigerKing = () => {
    onTigerKingUpdate([
      ...seatsRef.current.map((s) => ({
        id: s.id, name: s.name, totalWon: seatTotalWonRef.current[s.id] ?? 0,
        vip: s.vip, avatar: s.sprite, ringClass: s.ringClass, badgeBg: s.badgeBg,
      })),
      ...onlinePlayersRef.current.map((p) => ({
        id: p.id, name: p.name, totalWon: p.totalWon ?? 0,
        vip: p.vip, avatar: p.sprite, ringClass: p.ringClass, badgeBg: p.badgeBg,
      })),
      {
        id: 'me', name: player.playerName, totalWon: mySessionWonRef.current,
        vip: player.vipLevel, avatar: '/assets/sprites/avatar.png',
        ringClass: 'from-slate-100 via-slate-300 to-slate-500', badgeBg: 'bg-slate-600', isSelf: true,
      },
    ]);
  };
  const publishTigerKingRef = useRef(publishTigerKing);
  publishTigerKingRef.current = publishTigerKing;
  useEffect(() => { publishTigerKingRef.current(); }, []);
  const seatBetsRef = useRef<Record<string, Record<BetZone, number>>>(createEmptySeatBets());
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const isVisibleRef = useRef(isVisible);
  isVisibleRef.current = isVisible;
  const timerRef = useRef(timer);
  timerRef.current = timer;
  const roundWinnerRef = useRef<DvtOutcome | null>(roundWinner);
  roundWinnerRef.current = roundWinner;
  const onAdjustRef = useRef(onAdjustBalance);
  onAdjustRef.current = onAdjustBalance;
  const settledRef = useRef<boolean>(false);
  const timeoutsRef = useRef<number[]>([]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timeoutsRef.current.push(id);
    return id;
  }, []);

  const clearScheduledTimeouts = useCallback(() => {
    timeoutsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutsRef.current = [];
  }, []);

  useEffect(() => {
    preloadDragonTigerWinSprites();
    return () => {
      clearScheduledTimeouts();
    };
  }, [clearScheduledTimeouts]);

  const flashRoomToast = useCallback(
    (msg: string) => {
      setRoomToast(msg);
      scheduleTimeout(() => {
        setRoomToast((c) => (c === msg ? null : c));
      }, 2400);
    },
    [scheduleTimeout]
  );

  const getZoneRef = useCallback(
    (zone: BetZone) =>
      zone === 'Tie'
        ? tiePlayfieldRef.current
        : zone === 'D'
        ? dragonPlayfieldRef.current
        : tigerPlayfieldRef.current,
    []
  );

  // Initial Game Start Clash -> Deal Cards -> Start Betting & VIP entry banner
  useEffect(() => {
    const tDeal = window.setTimeout(() => {
      playChipThrow(true);
      setCardsDealt(true);
    }, 450);
    const tIntro = window.setTimeout(() => setShowStartIntro(false), 2450);
    const tVip = window.setTimeout(() => setVipBanner(null), 4200);
    return () => {
      window.clearTimeout(tDeal);
      window.clearTimeout(tIntro);
      window.clearTimeout(tVip);
    };
  }, []);

  // Periodic VIP greeting banner
  useEffect(() => {
    const vips = [
      { name: 'sira kol', vip: 5 },
      { name: 'sakeel ahma', vip: 6 },
      { name: 'Jay Sharma', vip: 5 },
    ];
    let i = 1;
    const iv = window.setInterval(() => {
      setVipBanner(vips[i % vips.length]);
      i += 1;
      window.setTimeout(() => setVipBanner(null), 4000);
    }, 18000);
    return () => window.clearInterval(iv);
  }, []);

  // All 6 Seated Players + Online Players List continuously betting via zero-rerender rAF ChipFlightController
  useEffect(() => {
    const waveIv = window.setInterval(() => {
      if (phaseRef.current !== 'betting' || timerRef.current > 13 || timerRef.current <= 1) {
        return;
      }

      const throwCount = timerRef.current >= 10 ? 4 : 3;
      const poolDelta: Record<BetZone, number> = { Tie: 0, D: 0, T: 0 };
      let seatsChanged = false;
      let onlineChanged = false;
      let otherThrewChip = false;
      let threwAny = false;

      const activeSeats = seatsRef.current.filter((s) => s.balance >= 1);
      const activeOnline = onlinePlayersRef.current.filter((p) => p.balance >= 1);

      for (let i = 0; i < throwCount; i++) {
        const unbetSeats = activeSeats.filter((s) => {
          const sb = seatBetsRef.current[s.id];
          return !sb || sb.D + sb.T + sb.Tie === 0;
        });
        const unbetOnline = activeOnline.filter((p) => {
          const ob = seatBetsRef.current[p.id];
          return !ob || ob.D + ob.T + ob.Tie === 0;
        });

        let targetType: 'seat' | 'online' | 'crowd' = 'crowd';
        if (unbetSeats.length > 0 && (unbetOnline.length === 0 || i % 2 === 0)) {
          targetType = 'seat';
        } else if (unbetOnline.length > 0) {
          targetType = 'online';
        } else if (activeSeats.length > 0 && (activeOnline.length === 0 || Math.random() < 0.5)) {
          targetType = 'seat';
        } else if (activeOnline.length > 0) {
          targetType = 'online';
        }

        const rZone = Math.random();
        const zone: BetZone = rZone < 0.13 ? 'Tie' : rZone < 0.565 ? 'D' : 'T';
        const targetEl = getZoneRef(zone);

        if (targetType === 'seat') {
          const seat =
            unbetSeats.length > 0
              ? unbetSeats[Math.floor(Math.random() * unbetSeats.length)]
              : activeSeats[Math.floor(Math.random() * activeSeats.length)];

          if (seat && seat.balance >= 1) {
            const val = pickSeatChip(seat.balance);
            if (val <= 0) continue;

            seat.balance = Math.max(0, seat.balance - val);
            seatsChanged = true;
            threwAny = true;

            chipFlight.throwChip({
              fromEl: seatRefs.current[seat.id] ?? null,
              toEl: targetEl,
              value: val,
              size: 21,
              delay: i * 90,
              zoneKey: zone,
              maxZoneChips: 24,
              scatter: zone === 'Tie' ? 0.34 : 0.3,
              owner: 'seat',
              reactOnThrow: true,
            });

            poolDelta[zone] += val;
            if (!seatBetsRef.current[seat.id]) {
              seatBetsRef.current[seat.id] = { Tie: 0, D: 0, T: 0 };
            }
            seatBetsRef.current[seat.id][zone] += val;
            continue;
          }
        }

        if (targetType === 'online') {
          const onlinePlayer =
            unbetOnline.length > 0
              ? unbetOnline[Math.floor(Math.random() * unbetOnline.length)]
              : activeOnline[Math.floor(Math.random() * activeOnline.length)];

          if (onlinePlayer && onlinePlayer.balance >= 1) {
            const val = pickSeatChip(onlinePlayer.balance);
            if (val <= 0) continue;

            onlinePlayer.balance = Math.max(0, onlinePlayer.balance - val);
            onlineChanged = true;
            otherThrewChip = true;
            threwAny = true;

            chipFlight.throwChip({
              fromEl: onlinePlayersBtnRef.current,
              toEl: targetEl,
              value: val,
              size: 21,
              delay: i * 90,
              zoneKey: zone,
              maxZoneChips: 24,
              scatter: zone === 'Tie' ? 0.34 : 0.3,
              owner: 'online',
            });

            poolDelta[zone] += val;
            if (!seatBetsRef.current[onlinePlayer.id]) {
              seatBetsRef.current[onlinePlayer.id] = { Tie: 0, D: 0, T: 0 };
            }
            seatBetsRef.current[onlinePlayer.id][zone] += val;
            continue;
          }
        }

        const val = pickCrowdChip(zone);
        otherThrewChip = true;
        threwAny = true;
        chipFlight.throwChip({
          fromEl: onlinePlayersBtnRef.current,
          toEl: targetEl,
          value: val,
          size: 21,
          delay: i * 90,
          zoneKey: zone,
          maxZoneChips: 24,
          scatter: zone === 'Tie' ? 0.34 : 0.3,
          owner: 'online',
        });
        poolDelta[zone] += val;
        if (!seatBetsRef.current.other) {
          seatBetsRef.current.other = { Tie: 0, D: 0, T: 0 };
        }
        seatBetsRef.current.other[zone] += val;
      }

      if (seatsChanged) {
        setSeats(seatsRef.current.map((s) => ({ ...s })));
      }
      if (onlineChanged) {
        setOnlinePlayers(onlinePlayersRef.current.map((p) => ({ ...p })));
      }
      if (otherThrewChip) {
        setOtherThrowPulse(true);
        window.setTimeout(() => setOtherThrowPulse(false), 240);
      }
      if (threwAny) {
        playChipThrow(true);
        setTablePools((prev) => ({
          Tie: prev.Tie + poolDelta.Tie,
          D: prev.D + poolDelta.D,
          T: prev.T + poolDelta.T,
        }));
      }
    }, 620);

    return () => window.clearInterval(waveIv);
  }, [chipFlight, getZoneRef]);

  // Master Round State Machine Loop
  useEffect(() => {
    const tick = window.setInterval(() => {
      const prev = timerRef.current;
      if (prev > 1) {
        const nextVal = prev - 1;
        timerRef.current = nextVal;
        setTimer(nextVal);
        if (phaseRef.current === 'betting' && nextVal <= 5) {
          playEffect('tick');
        }
        return;
      }

      const curr = phaseRef.current;

      // Countdown reaches 0 -> Stop Betting immediately
      if (curr === 'betting') {
        phaseRef.current = 'stop';
        timerRef.current = 1;
        setPhase('stop');
        setTimer(1);
        setShowStartIntro(false);
        // Only reopen a minimized table if the player has a stake in this round.
        const bets = myBetsRef.current;
        if (!isVisibleRef.current && bets.D + bets.T + bets.Tie > 0) {
          onRoundStart();
        }
        playEffect('timer-end');
        return;
      }

      // Stop Betting -> Showdown (Sequential 3D Flip -> Compare -> Slow Celebration -> Settle Chips -> Update Balance)
      if (curr === 'stop') {
        phaseRef.current = 'showdown';
        timerRef.current = 6;
        setPhase('showdown');
        setTimer(6);
        settledRef.current = false;

        const dCard = drawRandomCard();
        const tCard = drawRandomCard();
        setDragonCard(dCard);
        setTigerCard(tCard);
        setRevealDragon(false);
        setRevealTiger(false);
        setRoundWinner(null);
        setCardsDealt(true);

        const winner: DvtOutcome =
          dCard.rank > tCard.rank ? 'D' : tCard.rank > dCard.rank ? 'T' : 'Tie';

        // Step 1: Sequential 3D Flip — Dragon first
        scheduleTimeout(() => {
          playEffect('card-flip');
          setRevealDragon(true);
        }, 450);

        // Step 2: Sequential 3D Flip — Tiger second
        scheduleTimeout(() => {
          playEffect('card-flip');
          setRevealTiger(true);
        }, 1250);

        // Step 3: Compare card values & trigger Modern Smooth Winning Celebration
        scheduleTimeout(() => {
          const mult = winner === 'Tie' ? 9 : 2;
          const expectedPayout = (myBetsRef.current[winner] ?? 0) * mult;
          setRoundWinPayout(expectedPayout);
          setRoundWinner(winner);
          if (winner !== 'Tie') {
            playEffect(winner === 'D' ? 'dragon-roar' : 'tiger-roar', 0.9);
          }
        }, 1850);

        // Step 4: Sweep losing chips to dealer & throw dealer payout chips into winning zone
        scheduleTimeout(() => {
          const bets = myBetsRef.current;
          const winBet = bets[winner];
          const winZoneEl = getZoneRef(winner);

          // Sweep losing zones smoothly up to dealer
          chipFlight.sweepChips({
            excludeZoneKeys: [winner],
            toEl: dealerRef.current,
            duration: 460,
            maxAnimated: 24,
            staggerMs: 12,
          });

          if (winBet > 0) {
            chipFlight.throwBurst(
              winBet * (winner === 'Tie' ? 9 : 2),
              {
                fromEl: dealerRef.current,
                toEl: winZoneEl,
                size: 22,
                zoneKey: winner,
                maxZoneChips: 30,
                scatter: 0.28,
                owner: 'dealer',
              },
              3,
              45
            );
            playChipThrow(true);
          }

          // Dealer payout chips for winning seated players
          seatsRef.current.forEach((seat, sIdx) => {
            const seatStake = seatBetsRef.current[seat.id]?.[winner] ?? 0;
            if (seatStake > 0) {
              chipFlight.throwChip({
                fromEl: dealerRef.current,
                toEl: winZoneEl,
                value: seatStake >= 500 ? 500 : seatStake >= 100 ? 100 : 20,
                size: 21,
                delay: 40 + sIdx * 35,
                zoneKey: winner,
                maxZoneChips: 30,
                scatter: 0.28,
                owner: 'dealer',
              });
            }
          });
        }, 2850);

        // Step 5: Glide winning zone chips smoothly back to winning player / seats / crowd
        scheduleTimeout(() => {
          const bets = myBetsRef.current;
          const winBet = bets[winner];
          const winZoneEl = getZoneRef(winner);

          chipFlight.sweepChips({
            zoneKey: winner,
            toEl: winBet > 0 ? avatarRef.current : onlinePlayersBtnRef.current,
            duration: 500,
            maxAnimated: 26,
            staggerMs: 14,
          });

          if (winBet > 0) {
            chipFlight.throwBurst(
              winBet * (winner === 'Tie' ? 9 : 2),
              {
                fromEl: winZoneEl,
                toEl: avatarRef.current,
                size: 22,
                persist: false,
                fadeOutOnLand: true,
                duration: 480,
                scatter: 0.08,
                owner: 'self',
              },
              4,
              42
            );
          }

          seatsRef.current.forEach((seat, sIdx) => {
            const seatStake = seatBetsRef.current[seat.id]?.[winner] ?? 0;
            if (seatStake > 0) {
              chipFlight.throwChip({
                fromEl: winZoneEl,
                toEl: seatRefs.current[seat.id] ?? null,
                value: seatStake >= 500 ? 500 : seatStake >= 100 ? 100 : 20,
                size: 20,
                delay: sIdx * 32,
                persist: false,
                fadeOutOnLand: true,
                duration: 470,
                scatter: 0.08,
                owner: 'seat',
              });
            }
          });
        }, 3950);

        // Step 6: Confirmed settlement -> update balances + show +amount floats on ALL winning profiles
        scheduleTimeout(() => {
          if (settledRef.current) return;
          settledRef.current = true;

          const mult = winner === 'Tie' ? 9 : 2;
          const nextSeatWins: Record<string, number> = {};
          let anySeatWon = false;

          seatsRef.current.forEach((seat) => {
            const stake = seatBetsRef.current[seat.id]?.[winner] ?? 0;
            if (stake > 0) {
              const winPayout = stake * mult;
              seat.balance += winPayout;
              seatTotalWonRef.current[seat.id] =
                (seatTotalWonRef.current[seat.id] ?? 0) + winPayout;
              nextSeatWins[seat.id] = winPayout;
              anySeatWon = true;
            }
          });

          if (anySeatWon) {
            setSeats(seatsRef.current.map((s) => ({ ...s })));
          }
          setSeatWinFloats(nextSeatWins);
          scheduleTimeout(() => setSeatWinFloats({}), 2550);

          let totalOnlineWin = 0;
          onlinePlayersRef.current.forEach((op) => {
            const stake = seatBetsRef.current[op.id]?.[winner] ?? 0;
            if (stake > 0) {
              const winPayout = stake * mult;
              op.balance += winPayout;
              op.totalWon = (op.totalWon ?? 0) + winPayout;
              op.lastWin = winPayout;
              totalOnlineWin += winPayout;
            } else {
              op.lastWin = 0;
            }
          });

          setOnlinePlayers(onlinePlayersRef.current.map((p) => ({ ...p })));

          const otherStake = seatBetsRef.current.other?.[winner] ?? 0;
          const totalUsersBtnWin = totalOnlineWin + otherStake * mult;
          if (totalUsersBtnWin > 0) {
            setOtherWinFloat(totalUsersBtnWin);
            scheduleTimeout(() => setOtherWinFloat(null), 2550);
          }

          const bets = myBetsRef.current;
          const totalStaked = bets.D + bets.T + bets.Tie;
          let grossPayout = 0;
          if (winner === 'D' && bets.D > 0) grossPayout += bets.D * 2;
          if (winner === 'T' && bets.T > 0) grossPayout += bets.T * 2;
          if (winner === 'Tie' && bets.Tie > 0) grossPayout += bets.Tie * 9;

          mySessionWonRef.current = Number((mySessionWonRef.current + grossPayout).toFixed(2));
          publishTigerKingRef.current();

          if (totalStaked > 0) {
            const netDelta = Number((grossPayout - totalStaked).toFixed(2));
            const winnerLabel =
              winner === 'D' ? 'Dragon' : winner === 'T' ? 'Tiger' : 'Tie';
            if (grossPayout > 0) {
              onAdjustRef.current(
                grossPayout,
                `Dragon VS Tiger (${winnerLabel} Win)`,
                0
              );
            }
            setLastRoundBets({ ...bets });
            setBalancePulse(true);
            scheduleTimeout(() => setBalancePulse(false), 600);

            if (grossPayout > 0) {
              playEffect('single-coin');
              if (netDelta > 0) {
                setWinStreak((s) => s + 1);
              } else if (netDelta < 0) {
                setWinStreak(0);
              }
              setWinFloatAmt(grossPayout);
              scheduleTimeout(() => setWinFloatAmt(null), 2550);
              flashRoomToast(
                netDelta > 0
                  ? `CONFIRMED WIN +₹${grossPayout.toFixed(2)}!`
                  : `PAYOUT +₹${grossPayout.toFixed(2)}`
              );
            } else {
              setWinStreak(0);
              flashRoomToast(`ROUND SETTLED (${winnerLabel} Won)`);
            }
          }
        }, 4850);

        return;
      }

      // Showdown -> Waiting (Smooth table reset + exit busted seats & bring in new players)
      if (curr === 'showdown') {
        phaseRef.current = 'waiting';
        timerRef.current = 2;
        setPhase('waiting');
        setTimer(2);
        setTableResetting(true);

        const w = roundWinnerRef.current;
        if (w) {
          setHistory((h) => [...h.slice(-49), w]);
        }

        scheduleTimeout(() => {
          chipFlight.clearAll();
          setTablePools({ Tie: 0, D: 0, T: 0 });
          setMyBets({ Tie: 0, D: 0, T: 0 });
          seatBetsRef.current = createEmptySeatBets();
          setSeatWinFloats({});
          setOtherWinFloat(null);
          setCardsDealt(false);
          setDragonCard(null);
          setTigerCard(null);
          setRevealDragon(false);
          setRevealTiger(false);
          setRoundWinner(null);
          setRoundWinPayout(0);
          setTableResetting(false);

          // Check for any seated or online player whose balance ran out (< 1) -> remove & replace with new named player
          const activeNames = new Set([
            ...seatsRef.current.map((s) => s.name),
            ...onlinePlayersRef.current.map((p) => p.name),
          ]);
          const exitedNames: string[] = [];
          const joinedPlayers: TableSeat[] = [];

          seatsRef.current = seatsRef.current.map((seat) => {
            if (seat.balance < 1) {
              exitedNames.push(seat.name);
              activeNames.delete(seat.name);
              seatTotalWonRef.current[seat.id] = 0;
              const replacement = createReplacementSeat(seat, activeNames);
              activeNames.add(replacement.name);
              joinedPlayers.push(replacement);
              return replacement;
            }
            return seat;
          });

          const exitedOnlineNames: string[] = [];
          const joinedOnlinePlayers: OnlinePlayerEntry[] = [];

          onlinePlayersRef.current = onlinePlayersRef.current.map((op) => {
            if (op.balance < 1) {
              exitedOnlineNames.push(op.name);
              activeNames.delete(op.name);
              const replacement = createReplacementOnlinePlayer(activeNames);
              activeNames.add(replacement.name);
              joinedOnlinePlayers.push(replacement);
              return replacement;
            }
            return op;
          });

          if (joinedPlayers.length > 0) {
            setSeats(seatsRef.current.map((s) => ({ ...s })));
            const joinedMap: Record<string, boolean> = {};
            joinedPlayers.forEach((p) => {
              joinedMap[p.id] = true;
            });
            setJustJoinedSeats(joinedMap);
            scheduleTimeout(() => setJustJoinedSeats({}), 2600);

            const newest = joinedPlayers[0];
            setVipBanner({ name: newest.fullName, vip: newest.vip });
            scheduleTimeout(() => setVipBanner(null), 3500);
            flashRoomToast(
              `${exitedNames[0]} exited · ${newest.fullName} joined (₹${newest.balance})`
            );
          }

          if (joinedOnlinePlayers.length > 0) {
            setOnlinePlayers(onlinePlayersRef.current.map((p) => ({ ...p })));
            if (joinedPlayers.length === 0) {
              const newestOnline = joinedOnlinePlayers[0];
              setVipBanner({ name: newestOnline.name, vip: newestOnline.vip });
              scheduleTimeout(() => setVipBanner(null), 3500);
              flashRoomToast(
                `${exitedOnlineNames[0]} removed · ${newestOnline.name} joined (₹${newestOnline.balance})`
              );
            }
          }
          if (joinedPlayers.length > 0 || joinedOnlinePlayers.length > 0) publishTigerKingRef.current();
        }, 750);
        return;
      }

      // Waiting -> New Round Game Start Clash Animation -> Deal Cards -> Start Betting
      phaseRef.current = 'betting';
      timerRef.current = 14;
      setPhase('betting');
      setTimer(14);
      setRoundId((r) => r + 1);
      setPeriod((p) => p + 1);
      settledRef.current = false;
      seatBetsRef.current = createEmptySeatBets();
      setSeatWinFloats({});
      setOtherWinFloat(null);
      setCardsDealt(false);
      setShowStartIntro(true);
      scheduleTimeout(() => {
        playChipThrow(true);
        setCardsDealt(true);
      }, 450);
      scheduleTimeout(() => setShowStartIntro(false), 2450);
    }, 1000);

    return () => window.clearInterval(tick);
  }, [chipFlight, flashRoomToast, getZoneRef, scheduleTimeout, onRoundStart]);

  const totalStaked = myBets.D + myBets.T + myBets.Tie;
  const committedRound = totalStaked > 0 && phase !== 'waiting';
  useEffect(() => {
    onRoundActiveChange(committedRound);
  }, [committedRound, onRoundActiveChange]);

  const handleExit = () => {
    setSubModal(null);
    const bets = myBetsRef.current;
    if (bets.D + bets.T + bets.Tie > 0 && phaseRef.current !== 'waiting') {
      onMinimize();
      return;
    }
    onExit();
  };
  const availableBalance = Math.max(0, Number(player.balance.toFixed(2)));
  const isBettingActive = phase === 'betting';

  const placeBet = (zone: BetZone) => {
    if (!isBettingActive) {
      flashRoomToast('Betting is closed for this round!');
      return;
    }
    if (zone === 'D' && myBets.T > 0) {
      soundFX.playLoss();
      flashRoomToast('Only one side allowed! You already bet on Tiger.');
      return;
    }
    if (zone === 'T' && myBets.D > 0) {
      soundFX.playLoss();
      flashRoomToast('Only one side allowed! You already bet on Dragon.');
      return;
    }
    if (availableBalance < selectedChip) {
      soundFX.playLoss();
      flashRoomToast('Insufficient balance! Tap Add Cash.');
      onOpenLobbyModal('add_cash');
      return;
    }

    playChipThrow();
    const zoneLabel = zone === 'D' ? 'Dragon' : zone === 'T' ? 'Tiger' : 'Tie';
    onAdjustBalance(-selectedChip, `Dragon VS Tiger Bet (${zoneLabel})`, selectedChip);

    chipFlight.throwChip({
      fromEl: avatarRef.current,
      toEl: getZoneRef(zone),
      value: selectedChip,
      size: 22,
      zoneKey: zone,
      maxZoneChips: 24,
      scatter: zone === 'Tie' ? 0.34 : 0.3,
      owner: 'self',
      reactOnThrow: true,
      reactEl: playerCardRef.current,
    });

    setMyBets((prev) => ({ ...prev, [zone]: prev[zone] + selectedChip }));
    setTablePools((prev) => ({ ...prev, [zone]: prev[zone] + selectedChip }));
  };

  const handleRebet = () => {
    if (!isBettingActive) {
      flashRoomToast('Betting is closed for this round!');
      return;
    }
    if (lastRoundBets.D > 0 && lastRoundBets.T > 0) {
      flashRoomToast('Only one side (Dragon or Tiger) allowed per round.');
      return;
    }
    if ((lastRoundBets.D > 0 && myBets.T > 0) || (lastRoundBets.T > 0 && myBets.D > 0)) {
      soundFX.playLoss();
      flashRoomToast('Cannot rebet opposite side in the same round!');
      return;
    }
    const needed = lastRoundBets.D + lastRoundBets.T + lastRoundBets.Tie;
    if (needed <= 0) {
      flashRoomToast('Place a bet first to use REBET.');
      return;
    }
    if (availableBalance < needed) {
      soundFX.playLoss();
      flashRoomToast('Not enough balance for REBET!');
      onOpenLobbyModal('add_cash');
      return;
    }

    playChipThrow();
    onAdjustBalance(-needed, 'Dragon VS Tiger Rebet', needed);

    let zoneOffset = 0;
    (['Tie', 'D', 'T'] as BetZone[]).forEach((z) => {
      const amt = lastRoundBets[z];
      if (amt > 0) {
        const chipVal = chipSlots.includes(amt) ? amt : selectedChip;
        chipFlight.throwChip({
          fromEl: avatarRef.current,
          toEl: getZoneRef(z),
          value: chipVal,
          size: 22,
          delay: zoneOffset,
          zoneKey: z,
          maxZoneChips: 24,
          scatter: z === 'Tie' ? 0.34 : 0.3,
          owner: 'self',
          reactOnThrow: true,
          reactEl: playerCardRef.current,
        });
        zoneOffset += 65;
      }
    });

    setMyBets((prev) => ({
      Tie: prev.Tie + lastRoundBets.Tie,
      D: prev.D + lastRoundBets.D,
      T: prev.T + lastRoundBets.T,
    }));
    setTablePools((prev) => ({
      Tie: prev.Tie + lastRoundBets.Tie,
      D: prev.D + lastRoundBets.D,
      T: prev.T + lastRoundBets.T,
    }));

    flashRoomToast(`Rebet ₹${needed} placed!`);
  };

  const recent11 = history.slice(-11);
  const isWarningCountdown = phase === 'betting' && timer <= 3 && timer > 0;
  const bothRevealed = revealDragon && revealTiger && dragonCard && tigerCard;

  return (
    <div className="fixed inset-0 z-40 bg-[#0a0818] flex items-center justify-center sm:py-3">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-amber-400/35 sm:shadow-[0_24px_70px_rgba(0,0,0,0.85)] bg-[#140e28] overflow-hidden select-none">
        {/* ================= FULL-BLEED DRAGON VS TIGER PAINTED BOARD BACKGROUND ================= */}
        <img
          src="/assets/sprites/dvt/board_bg_full.webp"
          alt="Dragon vs Tiger Board"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 w-full h-full object-fill select-none"
        />

        {/* Top-center dealer origin anchor for card dealing & chip settlement */}
        <div
          ref={dealerRef}
          className="pointer-events-none absolute left-1/2 top-[18%] -translate-x-1/2 w-4 h-4"
        />

        {/* Temporary Background Darken Overlay during Start Intro */}
        {showStartIntro && (
          <div
            key={`board-dim-${roundId}`}
            className="pointer-events-none absolute inset-0 z-[24] bg-black/50 animate-arena-dim"
          />
        )}

        {/* Subtle Final-3s Warning Vignette */}
        {isWarningCountdown && (
          <div
            className="pointer-events-none absolute inset-0 z-10 animate-pulse"
            style={{
              boxShadow: 'inset 0 0 42px rgba(255, 72, 36, 0.38)',
            }}
          />
        )}

        {/* ================= CONTINUOUSLY MOVING TOP DRAGON & TOP TIGER ================= */}
        {/* Top-Left Moving Blue Dragon with Ice-Fire Mane & Glowing Eye */}
        <div
          className="pointer-events-none absolute left-0 top-[13.5%] w-[29%] h-[13%] z-[8] overflow-hidden"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 84% 78% at 44% 54%, #000 58%, transparent 96%)',
            maskImage:
              'radial-gradient(ellipse 84% 78% at 44% 54%, #000 58%, transparent 96%)',
          }}
        >
          {/* Soft night-sky cover behind moving horns/mane so static edge doesn't ghost */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 75% 65% at 42% 38%, rgba(7, 25, 68, 0.88) 38%, transparent 82%)',
            }}
          />
          <div className="relative w-full h-full animate-top-dragon-move">
            <img
              src="/assets/sprites/dvt/board_bg_full.webp"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute left-0 max-w-none object-fill"
              style={{
                width: '344.8276%',
                height: '769.2308%',
                top: '-103.846%',
              }}
            />
            {/* Flowing Blue Frost Flame Aura along Dragon's Mane & Horns */}
            <div
              className="absolute left-[4%] top-[24%] w-[62%] h-[42%] rounded-full animate-card-fire-lick mix-blend-screen"
              style={{
                background:
                  'radial-gradient(ellipse at 45% 55%, rgba(125,243,255,0.65) 0%, rgba(56,189,248,0.38) 55%, transparent 82%)',
              }}
            />
            {/* Glowing Blue Dragon Eye */}
            <span
              className="absolute left-[69%] top-[53%] w-2.5 h-2.5 rounded-full bg-cyan-200 animate-beast-eye mix-blend-screen"
              style={{ boxShadow: '0 0 10px 3px rgba(56,189,248,0.95)' }}
            />
          </div>
        </div>

        {/* Top-Right Moving Fiery Tiger with Blazing Mane & Glowing Eye */}
        <div
          className="pointer-events-none absolute right-0 top-[13.5%] w-[29%] h-[13%] z-[8] overflow-hidden"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 84% 78% at 56% 54%, #000 58%, transparent 96%)',
            maskImage:
              'radial-gradient(ellipse 84% 78% at 56% 54%, #000 58%, transparent 96%)',
          }}
        >
          {/* Soft night-sky cover behind moving tiger fire mane */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 75% 65% at 58% 38%, rgba(7, 25, 68, 0.88) 38%, transparent 82%)',
            }}
          />
          <div className="relative w-full h-full animate-top-tiger-move">
            <img
              src="/assets/sprites/dvt/board_bg_full.webp"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute right-0 max-w-none object-fill"
              style={{
                width: '344.8276%',
                height: '769.2308%',
                top: '-103.846%',
              }}
            />
            {/* Blazing Fire Aura along Tiger's Flaming Mane */}
            <div
              className="absolute right-[4%] top-[14%] w-[68%] h-[46%] rounded-full animate-card-fire-lick mix-blend-screen"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 60%, rgba(255,235,120,0.65) 0%, rgba(251,146,60,0.42) 55%, transparent 82%)',
              }}
            />
            {/* Glowing Golden Tiger Eye */}
            <span
              className="absolute left-[22.5%] top-[44.5%] w-2.5 h-2.5 rounded-full bg-amber-200 animate-beast-eye mix-blend-screen"
              style={{ boxShadow: '0 0 10px 3px rgba(255,190,40,0.98)' }}
            />
            {/* Rising Tiger Fire Sparks */}
            <span
              className="absolute right-[24%] top-[22%] w-1.5 h-1.5 rounded-full bg-[#fff4a3] shadow-[0_0_6px_#ff8c00] animate-card-ember"
              style={{ '--ember-x': '4px', animationDelay: '0ms' } as React.CSSProperties}
            />
            <span
              className="absolute right-[48%] top-[18%] w-1.5 h-1.5 rounded-full bg-[#ffd24d] shadow-[0_0_6px_#ff5500] animate-card-ember"
              style={{ '--ember-x': '-3px', animationDelay: '350ms' } as React.CSSProperties}
            />
          </div>
        </div>

        {/* Dragon Blue Glow Aura over top Dragon & Board */}
        {(showStartIntro || roundWinner === 'D') && (
          <div
            className="pointer-events-none absolute left-0 top-[10%] w-[46%] h-[20%] z-10 animate-side-aura"
            style={{
              background:
                'radial-gradient(circle at 42% 55%, rgba(56,189,248,0.58) 0%, rgba(37,99,235,0.22) 52%, transparent 76%)',
            }}
          />
        )}

        {/* Tiger Orange Fire Glow Aura over top Tiger */}
        {(showStartIntro || roundWinner === 'T') && (
          <div
            className="pointer-events-none absolute right-0 top-[10%] w-[46%] h-[20%] z-10 animate-side-aura"
            style={{
              background:
                'radial-gradient(circle at 58% 55%, rgba(251,146,60,0.62) 0%, rgba(234,88,12,0.25) 52%, transparent 76%)',
            }}
          />
        )}

        {/* ================= TOP SKY CONTROLS (MENU · TIGER KING · BONUS · ADD CASH) ================= */}
        <div className="absolute inset-x-0 top-[1.3%] px-3 flex items-start justify-between z-30">
          {/* Menu Button */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setSubModal('menu');
            }}
            aria-label="Game menu"
            className="w-9 h-9 rounded-full bg-[#15203f]/85 border border-sky-300/35 shadow-[0_3px_10px_rgba(0,0,0,0.6)] flex flex-col items-center justify-center gap-[3.5px] active:scale-90 transition cursor-pointer"
          >
            <span className="w-4 h-[2px] rounded-full bg-slate-100" />
            <span className="w-4 h-[2px] rounded-full bg-slate-100" />
            <span className="w-4 h-[2px] rounded-full bg-slate-100" />
          </button>

          {/* Center Tiger King Banner */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              publishTigerKingRef.current();
              onOpenLobbyModal('tiger_king');
            }}
            aria-label="Tiger King Get 10000"
            className="px-3.5 py-1 rounded-xl bg-gradient-to-b from-[#4c2824]/95 to-[#281113]/95 border border-amber-300/65 shadow-[0_4px_12px_rgba(0,0,0,0.65)] text-center active:scale-95 transition cursor-pointer"
          >
            <div className="text-[11px] font-black text-amber-200 leading-tight">Tiger King</div>
            <div className="text-[9.5px] font-extrabold text-[#ffe45e] leading-tight tabular-nums">
              Get ₹10,000
            </div>
          </button>

          {/* Right Bonus Pot & Add Cash */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenLobbyModal('bonus_pot');
              }}
              aria-label="Open Bonus Pot"
              className="relative flex flex-col items-center active:scale-90 transition cursor-pointer"
            >
              <img
                src="/assets/sprites/promo_bonus.png"
                alt="Bonus"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-amber-300/60 shadow"
              />
              <span className="absolute -top-1 -right-2 px-1 py-[0.5px] rounded-full bg-gradient-to-b from-[#ff7a18] to-[#d93d00] border border-amber-200/80 text-[8.5px] font-black text-white tabular-nums shadow">
                ₹{(player.gullakBalance || 0).toFixed(2)}
              </span>
              <span className="text-[8.5px] font-extrabold text-amber-200 -mt-0.5 drop-shadow">
                Bonus
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenLobbyModal('add_cash');
              }}
              aria-label="Add Cash"
              className="relative flex flex-col items-center active:scale-90 transition cursor-pointer"
            >
              <img
                src="/assets/sprites/dvt/add_cash_coin.png"
                alt="Add Cash"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover shadow"
              />
              <span className="notif-ring absolute -top-0.5 right-0 w-2 h-2 rounded-full bg-red-500 border border-white" />
              <span className="text-[8.5px] font-extrabold text-amber-200 -mt-0.5 drop-shadow whitespace-nowrap">
                Add Cash
              </span>
            </button>
          </div>
        </div>

        {/* Live Winner Marquee Floating Cleanly Above Roof Crest */}
        <div className="absolute left-[18%] right-[15%] top-[10.8%] h-[20px] rounded-full bg-black/60 border border-white/15 flex items-center overflow-hidden px-2 z-20">
          <Volume2 className="w-3 h-3 text-sky-300 shrink-0 mr-1.5" />
          <div className="overflow-hidden flex-1">
            <div className="animate-marquee text-[9.5px] font-bold leading-none">
              {[...TICKER_ANNOUNCEMENTS, ...TICKER_ANNOUNCEMENTS].map((item, idx) => (
                <span key={idx} className="inline-flex items-center mr-7">
                  <span className="text-[#8ae3ff] font-bold">{item.vip}</span>
                  <span className="mx-1 text-white/95">Won</span>
                  <span className="text-[#ffd23f] font-extrabold">{item.amount}</span>
                  <span className="mx-1 text-white/95">in</span>
                  <span className="text-[#ff5947] font-bold">{item.game}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* VIP Entry Greeting Toast */}
        {vipBanner && (
          <div className="pointer-events-none absolute right-0 top-[6.8%] z-30 flex items-center gap-2 rounded-l-full bg-gradient-to-r from-[#5e2214]/95 to-[#3d130a]/95 border border-amber-400/50 pl-1.5 pr-3 py-1 shadow-lg">
            <div className="relative w-7 h-7 rounded-full border-2 border-purple-300 shrink-0">
              <img
                src="/assets/sprites/dvt/seat_4.png"
                alt={vipBanner.name}
                referrerPolicy="no-referrer"
                className="w-full h-full rounded-full object-cover"
              />
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1 rounded-full bg-purple-700 text-[7.5px] font-black text-amber-200">
                {vipBanner.vip}
              </span>
            </div>
            <div className="leading-tight">
              <div className="text-[9px] font-bold text-amber-200">
                VIP{vipBanner.vip} {vipBanner.name}
              </div>
              <div className="text-[9px] font-semibold text-amber-300/95">
                I'm here,hello everyone.
              </div>
            </div>
          </div>
        )}

        {/* ================= PAGODA ROOF CREST: LEFT CARD · VS · RIGHT CARD ================= */}
        {/* Center Fiery VS Emblem inside Roof Plaque */}
        <div
          className="pointer-events-none absolute left-1/2 top-[19.3%] -translate-x-1/2 z-20 font-arcade text-[34px] leading-none tracking-tight"
          style={{
            background: 'linear-gradient(180deg, #fffdf0 0%, #ffe66b 45%, #ff8800 88%, #b43400 100%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            WebkitTextStroke: '1.5px #4d1900',
            filter: 'drop-shadow(0 0 10px rgba(255,190,40,0.85)) drop-shadow(0 2px 3px #000)',
          }}
        >
          VS
        </div>

        {/* Left & Right Card Slots Flanking VS on Pagoda Roof */}
        <div className="pointer-events-none absolute left-[27.8%] top-[17.1%] w-[13.6%] h-[8.8%] z-20 overflow-visible">
          <FlipCardSlot
            side="D"
            dealt={cardsDealt}
            flipped={revealDragon}
            card={dragonCard}
            isWinner={roundWinner === 'D' || roundWinner === 'Tie'}
            isLoser={roundWinner === 'T'}
          />
        </div>
        <div className="pointer-events-none absolute left-[58.6%] top-[17.1%] w-[13.6%] h-[8.8%] z-20 overflow-visible">
          <FlipCardSlot
            side="T"
            dealt={cardsDealt}
            flipped={revealTiger}
            card={tigerCard}
            isWinner={roundWinner === 'T' || roundWinner === 'Tie'}
            isLoser={roundWinner === 'D'}
          />
        </div>

        {/* Card Value Comparison Badge after Sequential 3D Reveal */}
        {bothRevealed && roundWinner && (
          <div className="pointer-events-none absolute left-1/2 top-[24.8%] -translate-x-1/2 z-30 px-2.5 py-0.5 rounded-full bg-black/88 border border-amber-300/75 text-[10px] font-black text-amber-200 whitespace-nowrap shadow-lg animate-victory-pop">
            {dragonCard.label}
            {dragonCard.suit}{' '}
            {dragonCard.rank > tigerCard.rank
              ? '>'
              : dragonCard.rank < tigerCard.rank
              ? '<'
              : '='}{' '}
            {tigerCard.label}
            {tigerCard.suit} ·{' '}
            <span
              className={
                roundWinner === 'D'
                  ? 'text-sky-300'
                  : roundWinner === 'T'
                  ? 'text-amber-300'
                  : 'text-emerald-300'
              }
            >
              {roundWinner === 'D' ? 'DRAGON' : roundWinner === 'T' ? 'TIGER' : 'TIE'}
            </span>
          </div>
        )}

        {/* ================= STATUS TIMER & 11-CHIP ROAD STRIP ================= */}
        {/* Countdown Status Line Aligned Inside Upper Indigo Band (27.1% - 30.2%) */}
        <div className="absolute inset-x-[8%] top-[27.0%] h-[3.2%] flex items-center justify-center z-20 text-[13px] font-extrabold tracking-wide tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {phase === 'betting' && (
            <span className={isWarningCountdown ? 'text-[#ff7854]' : 'text-[#ffe494]'}>
              Bet time...{' '}
              <span
                key={`${roundId}-b-${timer}`}
                className={
                  isWarningCountdown
                    ? 'animate-timer-warning text-[#ffeb99] font-black'
                    : 'animate-timer-bounce'
                }
              >
                {timer}
              </span>
            </span>
          )}
          {phase === 'stop' && (
            <span className="text-rose-300 font-black">Stop Betting...</span>
          )}
          {phase === 'showdown' && (
            <span className="text-amber-200">
              Showdown...{' '}
              <span key={`${roundId}-s-${timer}`} className="animate-timer-bounce">
                {timer}
              </span>
            </span>
          )}
          {phase === 'waiting' && (
            <span className="text-slate-200">
              Waiting...{' '}
              <span key={`${roundId}-w-${timer}`} className="animate-timer-bounce">
                {timer}
              </span>
            </span>
          )}
        </div>

        {/* 11-Chip Road Strip + Trend Button Aligned Inside Lower Indigo Band (30.8% - 35.4%) */}
        <div className="absolute inset-x-[5.5%] top-[30.7%] h-[4.6%] flex items-center justify-between gap-1 z-20">
          <div className="flex items-center gap-[3px] flex-1 justify-between">
            {recent11.map((res, idx) => {
              const isNewest = idx === recent11.length - 1;
              return (
                <ResultOctagon
                  key={isNewest ? `new-${history.length}` : `hist-${idx}`}
                  outcome={res}
                  size="md"
                  isNew={isNewest}
                />
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setSubModal('trend');
            }}
            aria-label="Open Trend Road"
            className="ml-1 w-9 h-7 rounded-[6px] bg-gradient-to-b from-[#8b8df0] via-[#6669d4] to-[#4b4eb0] border border-indigo-200/80 text-white flex items-center justify-center shadow-[0_2px_6px_rgba(0,0,0,0.5)] active:scale-90 transition cursor-pointer shrink-0"
          >
            <TrendingUp className="w-5 h-5 stroke-[2.8]" />
          </button>
        </div>

        {/* ================= 3 INTERACTIVE BETTING ZONES ALIGNED OVER PAINTED BOARD ================= */}
        {/* TOP GREEN TIE (1:9) BOX (36.2% - 47.0%) */}
        <button
          type="button"
          disabled={!isBettingActive}
          onClick={() => placeBet('Tie')}
          className={`absolute left-[5.5%] right-[5.5%] top-[36.2%] h-[10.8%] rounded-[10px] transition-all duration-300 flex flex-col z-10 ${
            isBettingActive ? 'cursor-pointer active:brightness-110' : 'cursor-default'
          } ${
            roundWinner === 'Tie'
              ? 'ring-[3px] ring-[#5cff9d] shadow-[0_0_28px_rgba(52,211,153,0.95),0_0_46px_rgba(168,85,247,0.75)]'
              : roundWinner
              ? 'bg-black/45 brightness-75'
              : 'bg-transparent'
          } ${tableResetting ? 'opacity-65' : ''}`}
        >
          {roundWinner === 'Tie' && (
            <span className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-[10px] border-[3px] border-[#c084fc] shadow-[inset_0_0_24px_rgba(52,211,153,0.85)] animate-win-border" />
          )}

          {/* Top Pool Strip */}
          <div className="relative z-20 w-full h-[18px] rounded-t-[10px] bg-black/25 flex items-center justify-center shrink-0">
            <span className="dvt-pool-num text-[14px] font-black tabular-nums leading-none">
              {tablePools.Tie}
            </span>
          </div>

          {/* Transparent Middle Lotus Playfield + Chips (unclipped so chips fly smoothly across table) */}
          <div
            ref={tiePlayfieldRef}
            className="relative flex-1 w-full flex items-center justify-center"
          >
            <div className="pointer-events-none flex flex-col items-center justify-center select-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
              <span className="text-[22px] font-black text-[#eaffdf] leading-none tracking-tight">
                Tie
              </span>
              <span className="text-[12px] font-extrabold text-[#c7ffc0] leading-none mt-0.5">
                1:9
              </span>
            </div>
          </div>

          {/* Bottom Player Bet Strip */}
          <div className="relative z-20 w-full h-[18px] rounded-b-[10px] bg-black/28 flex items-center justify-center shrink-0">
            <span className="dvt-mybet-num text-[13.5px] font-black tabular-nums leading-none">
              {myBets.Tie}
            </span>
          </div>
        </button>

        {/* DRAGON (1:2) LEFT BOX (48.1% - 74.1%) */}
        <button
          type="button"
          disabled={!isBettingActive}
          onClick={() => placeBet('D')}
          className={`absolute left-[5.5%] w-[43.5%] top-[48.1%] h-[26.0%] rounded-[10px] transition-all duration-300 flex flex-col z-10 ${
            !isBettingActive
              ? 'cursor-default'
              : myBets.T > 0
              ? 'cursor-not-allowed opacity-60'
              : 'cursor-pointer active:brightness-110'
          } ${
            roundWinner === 'D'
              ? 'ring-[3px] ring-[#66e5ff] shadow-[0_0_28px_rgba(56,189,248,0.98)]'
              : roundWinner
              ? 'bg-black/45 brightness-75'
              : myBets.D > 0
              ? 'ring-2 ring-[#7dd3fc]/85'
              : showStartIntro
              ? 'ring-2 ring-[#7dd3fc]/80 shadow-[0_0_18px_rgba(56,189,248,0.65)]'
              : 'bg-transparent'
          } ${tableResetting ? 'opacity-65' : ''}`}
        >
          {roundWinner === 'D' && (
            <span className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-[10px] border-[3px] border-[#66e5ff] shadow-[inset_0_0_26px_rgba(56,189,248,0.85)] animate-win-border" />
          )}

          {/* Top Pool Strip */}
          <div className="relative z-20 w-full h-[22px] rounded-t-[10px] bg-black/28 flex items-center justify-center shrink-0">
            <span className="dvt-pool-num text-[15px] font-black tabular-nums leading-none">
              {tablePools.D}
            </span>
          </div>

          {/* Transparent Dragon Playfield letting Painted Glowing Dragon Shine Through */}
          <div
            ref={dragonPlayfieldRef}
            className="relative flex-1 w-full flex flex-col items-center justify-end pb-2"
          >
            <div className="pointer-events-none relative z-0 flex flex-col items-center leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
              <span className="text-[22px] font-black text-[#e6efff] tracking-tight">
                Dragon
              </span>
              <span className="text-[14px] font-extrabold text-[#bdd4ff] mt-0.5">1:2</span>
            </div>
          </div>

          {/* Bottom Player Bet Strip */}
          <div className="relative z-20 w-full h-[22px] rounded-b-[10px] bg-black/30 flex items-center justify-center shrink-0">
            <span className="dvt-mybet-num text-[14.5px] font-black tabular-nums leading-none">
              {myBets.D}
            </span>
          </div>
        </button>

        {/* TIGER (1:2) RIGHT BOX (48.1% - 74.1%) */}
        <button
          type="button"
          disabled={!isBettingActive}
          onClick={() => placeBet('T')}
          className={`absolute left-[51.0%] w-[43.5%] top-[48.1%] h-[26.0%] rounded-[10px] transition-all duration-300 flex flex-col z-10 ${
            !isBettingActive
              ? 'cursor-default'
              : myBets.D > 0
              ? 'cursor-not-allowed opacity-60'
              : 'cursor-pointer active:brightness-110'
          } ${
            roundWinner === 'T'
              ? 'ring-[3px] ring-[#ffbe3b] shadow-[0_0_28px_rgba(251,146,60,0.98)]'
              : roundWinner
              ? 'bg-black/45 brightness-75'
              : myBets.T > 0
              ? 'ring-2 ring-[#fdba74]/85'
              : showStartIntro
              ? 'ring-2 ring-[#fdba74]/80 shadow-[0_0_18px_rgba(251,146,60,0.68)]'
              : 'bg-transparent'
          } ${tableResetting ? 'opacity-65' : ''}`}
        >
          {roundWinner === 'T' && (
            <span className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-[10px] border-[3px] border-[#ffbe3b] shadow-[inset_0_0_26px_rgba(251,146,60,0.85)] animate-win-border" />
          )}

          {/* Top Pool Strip */}
          <div className="relative z-20 w-full h-[22px] rounded-t-[10px] bg-black/28 flex items-center justify-center shrink-0">
            <span className="dvt-pool-num text-[15px] font-black tabular-nums leading-none">
              {tablePools.T}
            </span>
          </div>

          {/* Transparent Tiger Playfield letting Painted Roaring Tiger Shine Through */}
          <div
            ref={tigerPlayfieldRef}
            className="relative flex-1 w-full flex flex-col items-center justify-end pb-2"
          >
            <div className="pointer-events-none relative z-0 flex flex-col items-center leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
              <span className="text-[22px] font-black text-[#fff3d6] tracking-tight">
                Tiger
              </span>
              <span className="text-[14px] font-extrabold text-[#ffe0a3] mt-0.5">1:2</span>
            </div>
          </div>

          {/* Bottom Player Bet Strip */}
          <div className="relative z-20 w-full h-[22px] rounded-b-[10px] bg-black/30 flex items-center justify-center shrink-0">
            <span className="dvt-mybet-num text-[14.5px] font-black tabular-nums leading-none">
              {myBets.T}
            </span>
          </div>
        </button>

        {/* ================= 6 CLICKABLE WINGED VIP PLAYER SEATS ================= */}
        {seats.map((seat, idx) => {
          const isLeft = seat.side === 'left';
          const rowIndex = isLeft ? idx : idx - 3;
          const topPos =
            rowIndex === 0 ? 'top-[37.2%]' : rowIndex === 1 ? 'top-[50.4%]' : 'top-[62.6%]';
          const hasMagic = magicFx && magicFx.seatId === seat.id;
          const seatWin = seatWinFloats[seat.id];
          const isJustJoined = justJoinedSeats[seat.id];

          return (
            <button
              key={seat.id}
              ref={(el) => {
                seatRefs.current[seat.id] = el;
              }}
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSelectedPlayerInfo({
                  id: seat.id,
                  name: seat.fullName,
                  region: seat.region,
                  vip: seat.vip,
                  balance: seat.balance,
                  sprite: seat.sprite,
                  ringClass: seat.ringClass,
                  badgeBg: seat.badgeBg,
                });
              }}
              aria-label={`View ${seat.name} profile`}
              className={`absolute ${seatWin ? 'z-[36]' : 'z-20'} ${
                isLeft ? 'left-[0.5%]' : 'right-[0.5%]'
              } ${topPos} flex flex-col items-center w-[56px] active:scale-92 transition cursor-pointer`}
            >
              {seatWin && (
                <span className="pointer-events-none absolute -top-5 left-1/2 z-40 px-1.5 py-[1px] rounded-full bg-black/75 border border-[#a8ff47]/70 text-[11px] font-black text-[#a8ff47] drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)] tabular-nums whitespace-nowrap animate-win-float">
                  +₹{seatWin}
                </span>
              )}
              {isJustJoined && !seatWin && (
                <span className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 z-40 px-1.5 py-[0.5px] rounded-full bg-emerald-600 border border-emerald-200 text-[7.5px] font-black text-white shadow animate-bounce">
                  NEW
                </span>
              )}
              {hasMagic && (
                <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-30 text-[30px] animate-bounce drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]">
                  {magicFx.icon}
                </span>
              )}
              <img
                src={seat.frameSprite}
                alt={seat.name}
                referrerPolicy="no-referrer"
                className={`w-[48px] h-[48px] rounded-full object-cover transition ${
                  seatWin
                    ? 'ring-2 ring-[#ffe873] drop-shadow-[0_0_12px_rgba(168,255,71,0.95)]'
                    : isJustJoined
                    ? 'ring-2 ring-emerald-300 drop-shadow-[0_0_10px_rgba(52,211,153,0.9)]'
                    : 'drop-shadow-[0_4px_8px_rgba(0,0,0,0.8)]'
                }`}
              />
              <span className="-mt-1 px-1 py-[0.5px] rounded-full bg-black/80 text-[8.5px] font-bold text-[#ffdc9c] truncate max-w-[56px] shadow">
                {seat.name}
              </span>
            </button>
          );
        })}

        {/* ================= GAME START CLASH · START BETTING · STOP BETTING ================= */}
        {showStartIntro && phase === 'betting' && (
          <div
            key={`clash-dim-${roundId}`}
            className="pointer-events-none absolute inset-0 z-[28] bg-black/55 animate-arena-dim"
          />
        )}

        {showStartIntro && phase === 'betting' && (
          <div
            key={`clash-${roundId}`}
            className="pointer-events-none absolute inset-x-0 top-[33.2%] z-30 flex items-center justify-center overflow-hidden"
          >
            <div className="relative w-full aspect-[702/441]">
              {/* Center Impact Flash Behind Seam */}
              <div
                className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 w-[190px] h-[190px] rounded-full animate-clash-burst"
                style={{
                  animationDelay: '220ms',
                  background:
                    'radial-gradient(circle, rgba(255,255,240,0.95) 0%, rgba(255,212,82,0.82) 28%, rgba(255,120,20,0.45) 56%, transparent 78%)',
                }}
              />

              {/* Left Blue Dragon + V Clash Half */}
              <img
                src="/assets/sprites/dvt/clash_dragon.webp"
                alt="Dragon VS"
                referrerPolicy="no-referrer"
                className="absolute left-0 top-0 w-[57.55%] h-[82.54%] object-contain animate-dragon-clash drop-shadow-[0_0_20px_rgba(56,189,248,0.85)]"
              />

              {/* Right Fiery Tiger + S Clash Half */}
              <img
                src="/assets/sprites/dvt/clash_tiger.webp"
                alt="VS Tiger"
                referrerPolicy="no-referrer"
                className="absolute left-[41.74%] top-[34.69%] w-[58.26%] h-[65.31%] object-contain animate-tiger-clash drop-shadow-[0_0_20px_rgba(251,146,60,0.85)]"
              />
            </div>
          </div>
        )}

        {/* Winged Gold Start Betting Banner */}
        {showStartIntro && phase === 'betting' && (
          <div
            key={`start-banner-${roundId}`}
            className="pointer-events-none absolute inset-x-3 top-[46%] z-[35] flex items-center justify-center animate-start-banner"
            style={{ animationDelay: '920ms' }}
          >
            <img
              src="/assets/sprites/dvt/start_betting_plaque.webp"
              alt="Start Betting"
              referrerPolicy="no-referrer"
              className="w-full max-w-[355px] h-auto object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.88)]"
            />
          </div>
        )}

        {/* Winged Purple Stop Betting Banner */}
        {phase === 'stop' && (
          <div
            key={`stop-${roundId}`}
            className="pointer-events-none absolute inset-x-3 top-[46%] z-[35] flex items-center justify-center animate-stop-banner"
          >
            <img
              src="/assets/sprites/dvt/stop_betting_plaque.webp"
              alt="Stop Betting"
              referrerPolicy="no-referrer"
              className="w-full max-w-[355px] h-auto object-contain drop-shadow-[0_10px_28px_rgba(0,0,0,0.9)]"
            />
          </div>
        )}

        {/* Sent Emote / Quick Chat Bubble */}
        {activeEmote && (
          <div className="pointer-events-none absolute bottom-[16%] left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-2xl bg-black/80 border border-amber-300 text-center shadow-xl">
            <span
              className={
                activeEmote.length <= 3
                  ? 'text-4xl'
                  : 'text-xs font-extrabold text-amber-200'
              }
            >
              {activeEmote}
            </span>
          </div>
        )}

        {/* ================= PERIOD PILL OVER CHERRY-BLOSSOM RIVER ================= */}
        <div className="pointer-events-none absolute inset-x-3 top-[83.4%] z-20 flex items-center justify-center">
          <div className="text-[10.5px] font-bold text-slate-100 drop-shadow-[0_1px_3px_#000] tabular-nums whitespace-nowrap">
            Period{' '}
            <span className="px-2 py-0.5 rounded bg-[#181433]/85 text-white font-extrabold tracking-wide border border-white/15">
              {period}
            </span>
          </div>
        </div>

        {/* ================= LOWER ACTION ICONS + CURVED ARCH BALANCE ================= */}
        <div className="absolute inset-x-0 top-[86.9%] h-[5.3%] px-3 flex items-center justify-between z-[36]">
          {/* Left: Jackpot + Chat */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('jackpot');
              }}
              aria-label="Open Lucky 3Patti Jackpot"
              className="active:scale-92 transition cursor-pointer"
            >
              <img
                src="/assets/sprites/dvt/jackpot_badge.png"
                alt="Jackpot Lucky 3Patti"
                referrerPolicy="no-referrer"
                className="w-[40px] h-[40px] object-contain drop-shadow"
              />
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('emote');
              }}
              aria-label="Open Emotes and Chat"
              className="w-9 h-9 rounded-full bg-black/45 border border-white/25 text-slate-200 flex items-center justify-center active:scale-90 transition cursor-pointer"
            >
              <MessageCircle className="w-4 h-4 fill-slate-200/85 text-slate-900" />
            </button>
          </div>

          {/* Center Avatar & Balance Pill Aligned inside Painted Curved Arch */}
          <div
            ref={playerCardRef}
            className={`relative mt-2.5 flex items-center gap-1.5 px-2 py-0.5 rounded-full transition-transform duration-300 ${
              balancePulse ? 'scale-105 ring-2 ring-amber-300 bg-black/40' : ''
            }`}
          >
            <div
              ref={avatarRef}
              className="relative w-6 h-6 rounded-full border-2 border-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.5)] shrink-0 overflow-hidden bg-slate-900"
              title={player.playerName}
            >
              <img
                src="/assets/sprites/avatar.png"
                alt={player.playerName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            {winFloatAmt !== null && (
              <span className="pointer-events-none absolute -top-7 left-1/2 z-40 text-[16px] font-black text-[#a8ff47] drop-shadow-[0_2px_2px_#0b3600] tabular-nums whitespace-nowrap animate-win-float">
                +₹{winFloatAmt.toFixed(0)}
              </span>
            )}
            <div className="flex flex-col items-start leading-none">
              <span className="text-[12px] font-black text-[#ffdf66] tabular-nums drop-shadow">
                ₹{player.balance.toFixed(2)}
              </span>
              {totalStaked > 0 && (
                <span className="text-[8.5px] font-bold text-amber-200/90 tabular-nums">
                  Bet ₹{totalStaked}
                </span>
              )}
            </div>
          </div>

          {/* Right: Online Players + Gear Chip */}
          <div className="flex items-center gap-2">
            <button
              ref={onlinePlayersBtnRef}
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('players');
              }}
              aria-label="Online players"
              className={`relative z-30 w-9 h-9 rounded-full bg-black/50 border text-slate-200 flex items-center justify-center active:scale-90 transition cursor-pointer ${
                otherWinFloat !== null
                  ? 'border-[#a8ff47] ring-2 ring-[#a8ff47] shadow-[0_0_16px_rgba(168,255,71,0.95)] scale-105'
                  : otherThrowPulse
                  ? 'border-amber-300 scale-105 shadow-[0_0_10px_rgba(251,191,36,0.75)]'
                  : 'border-white/25'
              }`}
            >
              {otherWinFloat !== null && (
                <span className="pointer-events-none absolute -top-7 left-1/2 z-50 px-2 py-[1.5px] rounded-full bg-black/85 border border-[#a8ff47] text-[12px] font-black text-[#a8ff47] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] tabular-nums whitespace-nowrap animate-win-float">
                  +₹{otherWinFloat}
                </span>
              )}
              <Users className="w-4 h-4" />
              <span className="pointer-events-none absolute -bottom-1 -right-1 min-w-[16px] h-[14px] px-1 rounded-full bg-amber-500 border border-amber-100 text-[8.5px] font-black text-amber-950 flex items-center justify-center shadow">
                {onlinePlayers.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('chips');
              }}
              aria-label="Customize bet chips"
              className="w-9 h-9 rounded-full active:scale-90 transition cursor-pointer"
            >
              <img
                src="/assets/sprites/dvt/btn_gear_chip.png"
                alt="Bet Chips Settings"
                referrerPolicy="no-referrer"
                className="w-full h-full rounded-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.6)]"
              />
            </button>
          </div>
        </div>

        {/* ================= BOTTOM 4 REAL CHIPS + REBET TRAY ================= */}
        <div
          className={`absolute inset-x-0 top-[92.3%] bottom-0 z-20 px-2.5 flex items-center justify-between gap-1.5 transition-opacity duration-200 ${
            !isBettingActive ? 'opacity-65' : 'opacity-100'
          }`}
        >
          {chipSlots.map((val) => (
            <button
              key={val}
              type="button"
              disabled={!isBettingActive}
              onClick={() => {
                soundFX.playClick();
                setSelectedChip(val);
              }}
              className={`focus-visible:outline-2 focus-visible:outline-amber-300 rounded-full ${
                isBettingActive ? 'cursor-pointer' : 'cursor-not-allowed'
              }`}
            >
              <CasinoChip
                value={val}
                size="md"
                selected={selectedChip === val}
                dimmed={availableBalance < val && selectedChip !== val}
              />
            </button>
          ))}

          <button
            type="button"
            disabled={!isBettingActive}
            onClick={handleRebet}
            aria-label="Rebet previous round"
            className={`w-[46px] h-[46px] sm:w-[54px] sm:h-[54px] rounded-full transition shrink-0 ${
              isBettingActive ? 'active:scale-92 cursor-pointer' : 'opacity-50 cursor-not-allowed'
            }`}
          >
            <img
              src="/assets/sprites/dvt/btn_rebet.png"
              alt="REBET"
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]"
            />
          </button>
        </div>

        {/* GPU-accelerated requestAnimationFrame Chip Flight & Table Chip Layer */}
        <ChipFlightOverlay controller={chipFlight} className="z-[37]" />

        {/* Modern High-FPS Winning Celebration Overlay (Dragon / Tiger / Tie) */}
        {roundWinner && (
          <DragonTigerWinCelebration
            winner={
              roundWinner === 'D' ? 'dragon' : roundWinner === 'T' ? 'tiger' : 'tie'
            }
            payout={roundWinPayout}
          />
        )}

        {roomToast && (
          <div className="pointer-events-none absolute top-[24%] left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-black/85 border border-amber-300 text-xs font-black text-amber-200 shadow-xl whitespace-nowrap">
            {roomToast}
          </div>
        )}
      </div>

      {/* ================= SUB-MODALS ================= */}
      {subModal === 'trend' && (
        <TrendModal history={history} onClose={() => setSubModal(null)} />
      )}
      {subModal === 'chips' && (
        <BetChipsModal
          selectedChips={chipSlots}
          onConfirm={(next) => {
            setChipSlots(next);
            if (!next.includes(selectedChip)) setSelectedChip(next[0]);
          }}
          onClose={() => setSubModal(null)}
        />
      )}
      {subModal === 'emote' && (
        <EmoteDrawer
          onSendEmote={(content) => {
            setActiveEmote(content);
            scheduleTimeout(() => setActiveEmote(null), 2600);
          }}
          onClose={() => setSubModal(null)}
        />
      )}
      {subModal === 'jackpot' && (
        <Lucky3PattiModal
          balance={player.balance}
          onAdjustBalance={onAdjustBalance}
          onOpenAddCash={() => onOpenLobbyModal('add_cash')}
          onClose={() => setSubModal(null)}
        />
      )}
      {subModal === 'tiger_king' && (
        <TigerKingModal winStreak={winStreak} onClose={() => setSubModal(null)} />
      )}
      {subModal === 'players' && (
        <PlayersListModal
          onlinePlayers={onlinePlayers}
          winnerPlayers={[
            ...onlinePlayers,
            ...seats.map((s) => ({
              id: s.id,
              name: s.name,
              region: s.region,
              vip: s.vip,
              balance: s.balance,
              totalWon: seatTotalWonRef.current[s.id] ?? 0,
              sprite: s.sprite,
              ringClass: s.ringClass,
              badgeBg: s.badgeBg,
              crown: s.vip >= 7,
            })),
          ].sort((a, b) => (b.totalWon ?? 0) - (a.totalWon ?? 0) || b.balance - a.balance)}
          onSelectPlayer={(p) => {
            setSubModal(null);
            setSelectedPlayerInfo(p);
          }}
          onClose={() => setSubModal(null)}
        />
      )}
      {selectedPlayerInfo && (
        <PlayerInfoModal
          target={
            seats.find((s) => s.id === selectedPlayerInfo.id) ??
            onlinePlayers.find((p) => p.id === selectedPlayerInfo.id) ??
            selectedPlayerInfo
          }
          onSendMagic={(icon, label, targetName, targetId) => {
            setMagicFx({ icon, seatId: targetId, text: label });
            flashRoomToast(`Sent ${icon} ${label} to ${targetName}!`);
            scheduleTimeout(() => setMagicFx(null), 2200);
          }}
          onClose={() => setSelectedPlayerInfo(null)}
        />
      )}
      {subModal === 'menu' && (
        <DvtMenuModal
          soundEnabled={player.soundEnabled}
          onToggleSound={onToggleSound}
          onExit={handleExit}
          onClose={() => setSubModal(null)}
        />
      )}
    </div>
  );
};
