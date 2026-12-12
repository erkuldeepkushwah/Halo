import React, { useCallback, useEffect, useRef, useState } from 'react';
import { List, Megaphone, MessageCircle, TrendingUp, Users } from 'lucide-react';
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
  onAdjustBalance,
  onOpenLobbyModal,
  onToggleSound,
  onTigerKingUpdate,
}) => {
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
      soundFX.playChip();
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
        if (phaseRef.current === 'betting' && nextVal <= 3) {
          soundFX.playWheelTick();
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
        soundFX.playClick();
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
          soundFX.playClick();
          setRevealDragon(true);
        }, 450);

        // Step 2: Sequential 3D Flip — Tiger second
        scheduleTimeout(() => {
          soundFX.playClick();
          setRevealTiger(true);
        }, 1250);

        // Step 3: Compare card values & trigger Modern Smooth Winning Celebration
        scheduleTimeout(() => {
          const mult = winner === 'Tie' ? 9 : 2;
          const expectedPayout = (myBetsRef.current[winner] ?? 0) * mult;
          setRoundWinPayout(expectedPayout);
          setRoundWinner(winner);
          if (myBetsRef.current[winner] > 0) {
            soundFX.playWin();
          } else if (myBetsRef.current.D + myBetsRef.current.T + myBetsRef.current.Tie > 0) {
            soundFX.playLoss();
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
            soundFX.playChip();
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
              soundFX.playCoin();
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
        soundFX.playChip();
        setCardsDealt(true);
      }, 450);
      scheduleTimeout(() => setShowStartIntro(false), 2450);
    }, 1000);

    return () => window.clearInterval(tick);
  }, [chipFlight, flashRoomToast, getZoneRef, scheduleTimeout]);

  const totalStaked = myBets.D + myBets.T + myBets.Tie;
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

    soundFX.playChip();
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

    soundFX.playCoin();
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
    <div className="fixed inset-0 z-40 bg-[#05080f] flex items-center justify-center sm:py-3">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-amber-400/35 sm:shadow-[0_24px_70px_rgba(0,0,0,0.85)] bg-[#1c1a3c] overflow-hidden select-none">
        {/* ================= 1. DARK MOONLIT NIGHT SKY (0% - 27.5%) ================= */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[28%] z-0 overflow-hidden"
          style={{
            background:
              'linear-gradient(180deg, #05080e 0%, #0b1420 44%, #142233 78%, #1a273c 100%)',
          }}
        >
          {/* Subtle night stars */}
          <span className="absolute left-[11%] top-[24%] w-[2px] h-[2px] rounded-full bg-white/55" />
          <span className="absolute left-[28%] top-[16%] w-[1.5px] h-[1.5px] rounded-full bg-sky-100/50" />
          <span className="absolute left-[46%] top-[32%] w-[2px] h-[2px] rounded-full bg-white/40" />
          <span className="absolute left-[63%] top-[20%] w-[1.5px] h-[1.5px] rounded-full bg-white/50" />
          <span className="absolute left-[82%] top-[28%] w-[2px] h-[2px] rounded-full bg-sky-100/45" />

          {/* Glowing Pale Full Moon (upper-left like reference) */}
          <div
            className="absolute left-[16.5%] top-[38%] w-[44px] h-[44px] rounded-full"
            style={{
              background:
                'radial-gradient(circle at 38% 36%, #e8eef5 0%, #c8d2de 62%, #9aa8b8 100%)',
              boxShadow:
                '0 0 24px 6px rgba(190, 212, 235, 0.28), 0 0 56px 14px rgba(120, 155, 195, 0.16)',
            }}
          />

          {/* Soft Misty Night Clouds */}
          <div
            className="absolute -left-[8%] top-[44%] w-[62%] h-[42%] rounded-full opacity-55"
            style={{
              background:
                'radial-gradient(ellipse at 50% 60%, rgba(44, 62, 82, 0.55) 0%, rgba(16, 26, 38, 0.35) 58%, transparent 78%)',
            }}
          />
          <div
            className="absolute right-[-6%] top-[26%] w-[60%] h-[48%] rounded-full opacity-60"
            style={{
              background:
                'radial-gradient(ellipse at 50% 50%, rgba(28, 42, 60, 0.65) 0%, rgba(10, 18, 28, 0.4) 60%, transparent 80%)',
            }}
          />
        </div>

        {/* ================= 2. PAGODA ROOF EAVES & TOP BEASTS (15.5% - 28%) ================= */}
        {/* Curved Blue-Tiled Pagoda Roof Ridge */}
        <div className="pointer-events-none absolute inset-x-0 top-[18.2%] h-[9.6%] z-[5] overflow-hidden">
          <svg
            viewBox="0 0 420 90"
            preserveAspectRatio="none"
            className="w-full h-full block"
          >
            <defs>
              <linearGradient id="dvtRoofSlope" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#354878" />
                <stop offset="55%" stopColor="#26345d" />
                <stop offset="100%" stopColor="#1b2546" />
              </linearGradient>
              <linearGradient id="dvtRoofGold" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#7a4c28" />
                <stop offset="25%" stopColor="#d99a54" />
                <stop offset="50%" stopColor="#ffe18a" />
                <stop offset="75%" stopColor="#d99a54" />
                <stop offset="100%" stopColor="#7a4c28" />
              </linearGradient>
              <linearGradient id="dvtFanShield" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#764234" />
                <stop offset="55%" stopColor="#5a2e22" />
                <stop offset="100%" stopColor="#3f1e16" />
              </linearGradient>
            </defs>
            {/* Outer roof silhouette */}
            <path
              d="M0 52 L110 38 L210 10 L310 38 L420 52 L420 88 L0 88 Z"
              fill="url(#dvtRoofSlope)"
            />
            {/* Gold ridge trim */}
            <path
              d="M0 52 L110 38 L210 10 L310 38 L420 52"
              fill="none"
              stroke="url(#dvtRoofGold)"
              strokeWidth="3.2"
            />
            {/* Repeating blue pagoda eaves cylinders */}
            {Array.from({ length: 24 }).map((_, i) => {
              const cx = 9 + i * 17.5;
              return (
                <g key={i}>
                  <rect
                    x={cx - 6.5}
                    y="62"
                    width="13"
                    height="24"
                    rx="6"
                    fill="#3d5082"
                    stroke="#1c274a"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={cx}
                    cy="76"
                    r="5.6"
                    fill="#4c629c"
                    stroke="#1a2445"
                    strokeWidth="1.2"
                  />
                  <circle cx={cx} cy="76" r="2.6" fill="#2d3c69" />
                </g>
              );
            })}
            {/* Bottom golden roof cornice bar */}
            <rect x="0" y="83" width="420" height="5" fill="url(#dvtRoofGold)" />
            {/* Center Curved Fan Shield Plaque behind VS */}
            <path
              d="M148 45 Q210 20 272 45 L254 78 Q210 64 166 78 Z"
              fill="url(#dvtFanShield)"
              stroke="#e8b878"
              strokeWidth="2.4"
            />
            <path
              d="M155 47 Q210 25 265 47 L250 73 Q210 60 170 73 Z"
              fill="none"
              stroke="#b0724c"
              strokeWidth="1"
              opacity="0.7"
            />
          </svg>
        </div>

        {/* ================= 3. MAROON WOODEN PILLARS, LANTERNS & DARK INDIGO TABLE ================= */}
        {/* Deep Royal Indigo Matte Felt Table Canvas */}
        <div
          className="pointer-events-none absolute inset-x-[4%] top-[27.5%] bottom-[8.5%] z-[1]"
          style={{
            background:
              'linear-gradient(180deg, #1b1838 0%, #24224b 24%, #26244f 68%, #1a1839 100%)',
          }}
        />

        {/* Left & Right Deep Maroon Temple Pillars */}
        <div
          className="pointer-events-none absolute left-0 top-[27.5%] bottom-[8.5%] w-[4.2%] z-[4] border-r border-[#8c4347]/55"
          style={{
            background:
              'linear-gradient(90deg, #331317 0%, #682c31 52%, #4a1c21 100%)',
          }}
        />
        <div
          className="pointer-events-none absolute right-0 top-[27.5%] bottom-[8.5%] w-[4.2%] z-[4] border-l border-[#8c4347]/55"
          style={{
            background:
              'linear-gradient(90deg, #4a1c21 0%, #682c31 48%, #331317 100%)',
          }}
        />

        {/* Hanging Warm Glowing Temple Lanterns (Left & Right below pagoda eaves) */}
        <div className="pointer-events-none absolute -left-[3px] top-[28.2%] z-[9] flex flex-col items-center">
          <div className="w-[20px] h-[34px] rounded-[9px] bg-gradient-to-b from-[#ffeb78] via-[#ffb52e] to-[#e06a14] border-y-[3px] border-[#78260f] shadow-[0_0_22px_5px_rgba(255,180,45,0.7)]" />
          <div className="w-[3px] h-[14px] bg-gradient-to-b from-[#d93025] to-[#8a120a] rounded-b-full" />
        </div>
        <div className="pointer-events-none absolute -right-[3px] top-[28.2%] z-[9] flex flex-col items-center">
          <div className="w-[20px] h-[34px] rounded-[9px] bg-gradient-to-b from-[#ffeb78] via-[#ffb52e] to-[#e06a14] border-y-[3px] border-[#78260f] shadow-[0_0_22px_5px_rgba(255,180,45,0.7)]" />
          <div className="w-[3px] h-[14px] bg-gradient-to-b from-[#d93025] to-[#8a120a] rounded-b-full" />
        </div>

        {/* Top-center dealer origin anchor for card dealing & chip settlement */}
        <div
          ref={dealerRef}
          className="pointer-events-none absolute left-1/2 top-[19%] -translate-x-1/2 w-4 h-4"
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
        {/* Top-Left Moving Blue Dragon */}
        <div
          className="pointer-events-none absolute -left-[1%] top-[14.2%] w-[31%] h-[13.6%] z-[8] overflow-hidden"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 84% 78% at 44% 56%, #000 56%, transparent 94%)',
            maskImage:
              'radial-gradient(ellipse 84% 78% at 44% 56%, #000 56%, transparent 94%)',
          }}
        >
          <div className="relative w-full h-full animate-top-dragon-move">
            <img
              src="/assets/sprites/dvt/board_bg_full.webp"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute left-0 max-w-none object-fill"
              style={{
                width: '322.58%',
                height: '735.29%',
                top: '-103.5%',
              }}
            />
            <div
              className="absolute left-[4%] top-[24%] w-[62%] h-[42%] rounded-full animate-card-fire-lick mix-blend-screen"
              style={{
                background:
                  'radial-gradient(ellipse at 45% 55%, rgba(125,243,255,0.62) 0%, rgba(56,189,248,0.34) 55%, transparent 82%)',
              }}
            />
            <span
              className="absolute left-[69%] top-[53%] w-2.5 h-2.5 rounded-full bg-cyan-200 animate-beast-eye mix-blend-screen"
              style={{ boxShadow: '0 0 10px 3px rgba(56,189,248,0.95)' }}
            />
          </div>
        </div>

        {/* Top-Right Moving Fiery Tiger */}
        <div
          className="pointer-events-none absolute -right-[1%] top-[14.2%] w-[31%] h-[13.6%] z-[8] overflow-hidden"
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 84% 78% at 56% 56%, #000 56%, transparent 94%)',
            maskImage:
              'radial-gradient(ellipse 84% 78% at 56% 56%, #000 56%, transparent 94%)',
          }}
        >
          <div className="relative w-full h-full animate-top-tiger-move">
            <img
              src="/assets/sprites/dvt/board_bg_full.webp"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute right-0 max-w-none object-fill"
              style={{
                width: '322.58%',
                height: '735.29%',
                top: '-103.5%',
              }}
            />
            <div
              className="absolute right-[4%] top-[14%] w-[68%] h-[46%] rounded-full animate-card-fire-lick mix-blend-screen"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 60%, rgba(255,235,120,0.62) 0%, rgba(251,146,60,0.38) 55%, transparent 82%)',
              }}
            />
            <span
              className="absolute left-[22.5%] top-[44.5%] w-2.5 h-2.5 rounded-full bg-amber-200 animate-beast-eye mix-blend-screen"
              style={{ boxShadow: '0 0 10px 3px rgba(255,190,40,0.98)' }}
            />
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

        {/* Dragon Blue Glow Aura over top Dragon */}
        {(showStartIntro || roundWinner === 'D') && (
          <div
            className="pointer-events-none absolute left-0 top-[11%] w-[46%] h-[19%] z-10 animate-side-aura"
            style={{
              background:
                'radial-gradient(circle at 42% 55%, rgba(56,189,248,0.52) 0%, rgba(37,99,235,0.2) 52%, transparent 76%)',
            }}
          />
        )}

        {/* Tiger Orange Fire Glow Aura over top Tiger */}
        {(showStartIntro || roundWinner === 'T') && (
          <div
            className="pointer-events-none absolute right-0 top-[11%] w-[46%] h-[19%] z-10 animate-side-aura"
            style={{
              background:
                'radial-gradient(circle at 58% 55%, rgba(251,146,60,0.56) 0%, rgba(234,88,12,0.22) 52%, transparent 76%)',
            }}
          />
        )}

        {/* ================= 4. TOP SKY CONTROLS (MENU · TIGER KING · BONUS · ADD CASH) ================= */}
        <div className="absolute inset-x-0 top-[2.6%] px-3 flex items-start justify-between z-30">
          {/* Top-Left Circular List Menu Button */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setSubModal('menu');
            }}
            aria-label="Game menu"
            className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/25 shadow-[0_3px_10px_rgba(0,0,0,0.55)] flex items-center justify-center text-slate-200 active:scale-90 transition cursor-pointer"
          >
            <List className="w-5 h-5 stroke-[2.2]" />
          </button>

          {/* Center Tiger King Get ₹10,000 Bronze Plaque */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              publishTigerKingRef.current();
              onOpenLobbyModal('tiger_king');
            }}
            aria-label="Tiger King Get 10000"
            className="relative px-4 py-1 rounded-[5px] bg-gradient-to-b from-[#694827]/92 via-[#4a2e17]/95 to-[#331d0e]/95 border border-[#c99558]/80 shadow-[0_4px_14px_rgba(0,0,0,0.65)] text-center active:scale-95 transition cursor-pointer"
          >
            <span className="pointer-events-none absolute left-1.5 top-1 text-[8px] text-amber-200/80 leading-none">✦</span>
            <span className="pointer-events-none absolute right-1.5 top-1 text-[8px] text-amber-200/80 leading-none">✦</span>
            <div className="text-[12px] font-extrabold text-[#ffebb8] leading-tight tracking-wide">
              Tiger King
            </div>
            <div className="text-[12px] font-black text-[#ffd84d] leading-tight tabular-nums">
              Get ₹10,000
            </div>
          </button>

          {/* Right Bonus Pot & Add Cash */}
          <div className="flex items-start gap-2.5">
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
                src="/assets/sprites/modal_bonus_pot.png"
                alt="Bonus"
                referrerPolicy="no-referrer"
                className="w-9 h-9 object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.7)]"
              />
              <span className="absolute -top-1 -right-2.5 px-1.5 py-[1px] rounded-full bg-gradient-to-b from-[#ff5a1f] to-[#c92a00] border border-amber-200/75 text-[9px] font-black text-white tabular-nums shadow leading-none">
                ₹{Number(player.bonusPotAvailable.toFixed(2))}
              </span>
              <span className="text-[10px] font-black text-[#ffe46b] -mt-1 drop-shadow-[0_1.5px_1px_rgba(0,0,0,0.95)]">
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
                className="w-9 h-9 rounded-full object-cover drop-shadow-[0_3px_6px_rgba(0,0,0,0.7)]"
              />
              <span className="notif-ring absolute -top-0.5 right-0 w-2.5 h-2.5 rounded-full bg-red-500 border border-white/90" />
              <span className="text-[10px] font-black text-[#ffe46b] -mt-1 drop-shadow-[0_1.5px_1px_rgba(0,0,0,0.95)] whitespace-nowrap">
                Add Cash
              </span>
            </button>
          </div>
        </div>

        {/* Live Winner Marquee Floating Cleanly Above Roof Crest */}
        <div className="absolute left-[22%] right-[16%] top-[16.4%] h-[22px] rounded-[3px] bg-black/72 flex items-center overflow-hidden px-2 z-20">
          <Megaphone className="w-3.5 h-3.5 text-[#5eeaff] shrink-0 mr-1.5 -scale-x-100" />
          <div className="overflow-hidden flex-1">
            <div className="animate-marquee text-[11px] font-bold leading-none">
              {[...TICKER_ANNOUNCEMENTS, ...TICKER_ANNOUNCEMENTS].map((item, idx) => (
                <span key={idx} className="inline-flex items-center mr-7">
                  <span className="text-[#5eeaff] font-bold">{item.vip}</span>
                  <span className="mx-1 text-white">Won</span>
                  <span className="text-[#ffd63b] font-extrabold">{item.amount}</span>
                  <span className="mx-1 text-white">in</span>
                  <span className="text-[#ff5947] font-bold">{item.game}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* VIP Entry Greeting Toast */}
        {vipBanner && (
          <div className="pointer-events-none absolute right-0 top-[9.8%] z-30 flex items-center gap-2 rounded-l-full bg-gradient-to-r from-[#5e2214]/95 to-[#3d130a]/95 border border-amber-400/50 pl-1.5 pr-3 py-1 shadow-lg">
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

        {/* ================= 5. PAGODA ROOF CREST: LEFT CARD · VS · RIGHT CARD ================= */}
        {/* Center Fiery VS Emblem inside Roof Fan Shield */}
        <div
          className="pointer-events-none absolute left-1/2 top-[20.3%] -translate-x-1/2 z-20 font-arcade text-[34px] leading-none tracking-tight"
          style={{
            background: 'linear-gradient(180deg, #fffdf0 0%, #ffe66b 42%, #ff7b14 86%, #b82d00 100%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            WebkitTextStroke: '1.5px #4d1900',
            filter: 'drop-shadow(0 0 10px rgba(255,180,40,0.8)) drop-shadow(0 2px 3px #000)',
          }}
        >
          VS
        </div>

        {/* Left & Right Card Slots Flanking VS on Pagoda Roof */}
        <div className="pointer-events-none absolute left-[27.5%] top-[18.4%] w-[12.8%] h-[8.2%] z-20 overflow-visible">
          <FlipCardSlot
            side="D"
            dealt={cardsDealt}
            flipped={revealDragon}
            card={dragonCard}
            isWinner={roundWinner === 'D' || roundWinner === 'Tie'}
            isLoser={roundWinner === 'T'}
          />
        </div>
        <div className="pointer-events-none absolute left-[59.7%] top-[18.4%] w-[12.8%] h-[8.2%] z-20 overflow-visible">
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
          <div className="pointer-events-none absolute left-1/2 top-[25.8%] -translate-x-1/2 z-30 px-2.5 py-0.5 rounded-full bg-black/88 border border-amber-300/75 text-[10px] font-black text-amber-200 whitespace-nowrap shadow-lg animate-victory-pop">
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

        {/* ================= 6. STATUS TIMER & 11-CHIP ROAD STRIP ================= */}
        {/* Countdown Status Line (28.3% - 31.6%) */}
        <div className="absolute inset-x-[6%] top-[28.3%] h-[3.4%] flex items-center justify-center z-20 text-[15px] font-extrabold tracking-wide tabular-nums drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.9)]">
          {phase === 'betting' && (
            <span className={isWarningCountdown ? 'text-[#ff7854]' : 'text-[#ffe89e]'}>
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
            <span className="text-[#ffe89e]">
              Showdown...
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

        {/* 11-Chip Road Strip + Trend Button (31.8% - 36.2%) */}
        <div className="absolute inset-x-[4.2%] top-[31.8%] h-[4.4%] bg-[#262040]/92 border-y border-[#6e4c56]/55 px-[2.2%] flex items-center justify-between gap-1 z-20">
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
            className="ml-1 w-9 h-7 rounded-[6px] bg-gradient-to-b from-[#9ea0f7] via-[#7578db] to-[#5255b5] border border-indigo-200/80 text-white flex items-center justify-center shadow-[0_2px_6px_rgba(0,0,0,0.5)] active:scale-90 transition cursor-pointer shrink-0"
          >
            <TrendingUp className="w-5 h-5 stroke-[2.8]" />
          </button>
        </div>

        {/* ================= 7. THREE COLOR-BLOCKED BETTING ZONES (MATCHING SCREENSHOT 2) ================= */}
        {/* TOP GREEN TIE (1:9) BOX (37.8% - 49.0%) */}
        <button
          type="button"
          disabled={!isBettingActive}
          onClick={() => placeBet('Tie')}
          className={`absolute left-[8%] right-[8%] top-[37.8%] h-[11.2%] rounded-[9px] transition-all duration-300 flex flex-col z-10 shadow-[0_4px_14px_rgba(0,0,0,0.45)] ${
            isBettingActive ? 'cursor-pointer active:brightness-110' : 'cursor-default'
          } ${
            roundWinner === 'Tie'
              ? 'ring-[2.5px] ring-[#ffe875] shadow-[0_0_26px_rgba(120,255,140,0.95)]'
              : roundWinner
              ? 'brightness-75'
              : 'border border-[#69d65c]/45'
          } ${tableResetting ? 'opacity-65' : ''}`}
        >
          {roundWinner === 'Tie' && (
            <span className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-[9px] border-[2.5px] border-[#fff08a] shadow-[inset_0_0_20px_rgba(255,240,120,0.65)] animate-win-border" />
          )}

          {/* Top Emerald Pool Strip */}
          <div className="relative z-20 w-full h-[23px] rounded-t-[8px] bg-[#3ca633] flex items-center justify-center shrink-0">
            <span className="dvt-pool-num text-[16px] font-black tabular-nums leading-none">
              {tablePools.Tie}
            </span>
          </div>

          {/* Center Fresh Meadow Green Tie Field */}
          <div
            ref={tiePlayfieldRef}
            className="relative flex-1 w-full bg-gradient-to-b from-[#72bd5a] via-[#68b450] to-[#5ba645] flex items-center justify-center"
          >
            <div className="pointer-events-none flex flex-col items-center justify-center select-none leading-none">
              <span className="dvt-tie-label text-[25px] font-black tracking-tight">
                Tie
              </span>
              <span className="dvt-tie-label text-[15px] font-extrabold mt-0.5">
                1:9
              </span>
            </div>
          </div>

          {/* Bottom Emerald My Bet Strip */}
          <div className="relative z-20 w-full h-[21px] rounded-b-[8px] bg-[#3ca633] flex items-center justify-center shrink-0">
            <span className="dvt-mybet-num text-[15px] font-black tabular-nums leading-none">
              {myBets.Tie}
            </span>
          </div>
        </button>

        {/* DRAGON (1:2) LEFT BOX (50.8% - 75.0%) */}
        <button
          type="button"
          disabled={!isBettingActive}
          onClick={() => placeBet('D')}
          className={`absolute left-[8%] w-[40.8%] top-[50.8%] h-[24.2%] rounded-[9px] transition-all duration-300 flex flex-col z-10 shadow-[0_4px_14px_rgba(0,0,0,0.45)] ${
            !isBettingActive
              ? 'cursor-default'
              : myBets.T > 0
              ? 'cursor-not-allowed opacity-65'
              : 'cursor-pointer active:brightness-110'
          } ${
            roundWinner === 'D'
              ? 'ring-[2.5px] ring-[#ffe875] shadow-[0_0_26px_rgba(120,210,255,0.95)]'
              : roundWinner
              ? 'brightness-75'
              : myBets.D > 0
              ? 'ring-2 ring-[#9bd6ff]'
              : 'border border-[#8c94f5]/50'
          } ${tableResetting ? 'opacity-65' : ''}`}
        >
          {roundWinner === 'D' && (
            <span className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-[9px] border-[2.5px] border-[#fff08a] shadow-[inset_0_0_22px_rgba(125,211,252,0.75)] animate-win-border" />
          )}

          {/* Top Indigo Pool Strip */}
          <div className="relative z-20 w-full h-[25px] rounded-t-[8px] bg-[#6460dc] flex items-center justify-center shrink-0">
            <span className="dvt-pool-num text-[16px] font-black tabular-nums leading-none">
              {tablePools.D}
            </span>
          </div>

          {/* Center Periwinkle Dragon Field with Coiled Dragon Art */}
          <div
            ref={dragonPlayfieldRef}
            className="relative flex-1 w-full bg-gradient-to-b from-[#98a3f2] via-[#8894e8] to-[#7c87e0] flex flex-col items-center justify-end pb-2.5 overflow-hidden"
          >
            <img
              src="/assets/sprites/dvt/board_dragon_wm.png"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 w-full h-full object-contain object-center opacity-95 scale-[1.06]"
              style={{
                WebkitMaskImage:
                  'radial-gradient(ellipse 84% 84% at 52% 48%, #000 62%, transparent 98%)',
                maskImage:
                  'radial-gradient(ellipse 84% 84% at 52% 48%, #000 62%, transparent 98%)',
              }}
            />
            <div className="pointer-events-none relative z-10 flex flex-col items-center leading-none">
              <span className="dvt-dragon-label text-[24px] font-black tracking-tight">
                Dragon
              </span>
              <span className="dvt-dragon-label text-[16px] font-extrabold mt-0.5">
                1:2
              </span>
            </div>
          </div>

          {/* Bottom Indigo My Bet Strip */}
          <div className="relative z-20 w-full h-[23px] rounded-b-[8px] bg-[#6460dc] flex items-center justify-center shrink-0">
            <span className="dvt-mybet-num text-[15px] font-black tabular-nums leading-none">
              {myBets.D}
            </span>
          </div>
        </button>

        {/* TIGER (1:2) RIGHT BOX (50.8% - 75.0%) */}
        <button
          type="button"
          disabled={!isBettingActive}
          onClick={() => placeBet('T')}
          className={`absolute left-[51.2%] w-[40.8%] top-[50.8%] h-[24.2%] rounded-[9px] transition-all duration-300 flex flex-col z-10 shadow-[0_4px_14px_rgba(0,0,0,0.45)] ${
            !isBettingActive
              ? 'cursor-default'
              : myBets.D > 0
              ? 'cursor-not-allowed opacity-65'
              : 'cursor-pointer active:brightness-110'
          } ${
            roundWinner === 'T'
              ? 'ring-[2.5px] ring-[#ffe875] shadow-[0_0_28px_rgba(255,198,64,0.95)]'
              : roundWinner
              ? 'brightness-75'
              : myBets.T > 0
              ? 'ring-2 ring-[#ffe082]'
              : 'border border-[#f2c179]/55'
          } ${tableResetting ? 'opacity-65' : ''}`}
        >
          {roundWinner === 'T' && (
            <span className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-[9px] border-[2.5px] border-[#fff08a] shadow-[inset_0_0_24px_rgba(255,214,90,0.72)] animate-win-border" />
          )}

          {/* Top Golden-Ochre Pool Strip */}
          <div className="relative z-20 w-full h-[25px] rounded-t-[8px] bg-[#c77d36] flex items-center justify-center shrink-0">
            <span className="dvt-pool-num text-[16px] font-black tabular-nums leading-none">
              {tablePools.T}
            </span>
          </div>

          {/* Center Golden-Amber Tiger Field with Roaring Tiger Art */}
          <div
            ref={tigerPlayfieldRef}
            className="relative flex-1 w-full bg-gradient-to-b from-[#e0b278] via-[#d39a5a] to-[#c48546] flex flex-col items-center justify-end pb-2.5 overflow-hidden"
          >
            {/* Clean roaring tiger illustration cropped from board artwork (zero stray text) */}
            <img
              src="/assets/sprites/dvt/board_bg_full.webp"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute max-w-none opacity-42 mix-blend-multiply"
              style={{
                width: '268%',
                height: '520%',
                left: '-148%',
                top: '-270%',
                WebkitMaskImage:
                  'radial-gradient(ellipse 68% 66% at 72% 62%, #000 50%, transparent 92%)',
                maskImage:
                  'radial-gradient(ellipse 68% 66% at 72% 62%, #000 50%, transparent 92%)',
              }}
            />
            <img
              src="/assets/sprites/dvt/board_tiger_wm.png"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-x-[-6%] top-[6%] w-[112%] h-[78%] object-contain object-right opacity-85"
              style={{
                clipPath: 'inset(15% 0% 6% 15%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 78% 76% at 56% 52%, #000 52%, transparent 95%)',
                maskImage:
                  'radial-gradient(ellipse 78% 76% at 56% 52%, #000 52%, transparent 95%)',
              }}
            />
            <div className="pointer-events-none relative z-10 flex flex-col items-center leading-none">
              <span className="dvt-tiger-label text-[24px] font-black tracking-tight">
                Tiger
              </span>
              <span className="dvt-tiger-label text-[16px] font-extrabold mt-0.5">
                1:2
              </span>
            </div>
          </div>

          {/* Bottom Golden-Ochre My Bet Strip */}
          <div className="relative z-20 w-full h-[23px] rounded-b-[8px] bg-[#c77d36] flex items-center justify-center shrink-0">
            <span className="dvt-mybet-num text-[15px] font-black tabular-nums leading-none">
              {myBets.T}
            </span>
          </div>
        </button>

        {/* ================= 8. SIX CLICKABLE ORNATE VIP PLAYER SEATS ================= */}
        {seats.map((seat, idx) => {
          const isLeft = seat.side === 'left';
          const rowIndex = isLeft ? idx : idx - 3;
          const topPos =
            rowIndex === 0 ? 'top-[40.0%]' : rowIndex === 1 ? 'top-[51.6%]' : 'top-[62.0%]';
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
                isLeft ? 'left-[1.2%]' : 'right-[1.2%]'
              } ${topPos} flex flex-col items-center w-[64px] active:scale-92 transition cursor-pointer`}
            >
              {/* Bold Metallic Gold +Amount Win Pop Across Avatar (matches +1600 in Screenshot 2) */}
              {seatWin && (
                <span className="pointer-events-none absolute top-[14%] left-1/2 z-40 text-[18px] font-black dvt-seat-win-num tabular-nums whitespace-nowrap animate-win-float">
                  +{seatWin}
                </span>
              )}
              {isJustJoined && !seatWin && (
                <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-40 px-1.5 py-[0.5px] rounded-full bg-emerald-600 border border-emerald-200 text-[7.5px] font-black text-white shadow animate-bounce">
                  NEW
                </span>
              )}
              {hasMagic && (
                <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-30 text-[30px] animate-bounce drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]">
                  {magicFx.icon}
                </span>
              )}

              {/* Clean Circular Ornate VIP Avatar + Medallion Badge */}
              <div className="relative w-[52px] h-[52px] flex items-center justify-center">
                {seat.vip >= 6 && (
                  <span className="pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2 text-[11px] leading-none drop-shadow z-20">
                    👑
                  </span>
                )}
                <div
                  className={`w-[48px] h-[48px] rounded-full p-[3px] bg-gradient-to-b ${seat.ringClass} transition ${
                    seatWin
                      ? 'ring-2 ring-[#ffe873] shadow-[0_0_16px_rgba(255,224,90,0.95)]'
                      : isJustJoined
                      ? 'ring-2 ring-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.9)]'
                      : 'shadow-[0_4px_10px_rgba(0,0,0,0.75)]'
                  }`}
                >
                  <img
                    src={seat.sprite}
                    alt={seat.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
                <span
                  className={`absolute -bottom-1 left-1/2 -translate-x-1/2 min-w-[20px] h-[18px] px-1 rounded-full ${seat.badgeBg} border-[1.5px] border-amber-200 text-[10.5px] font-black text-white flex items-center justify-center shadow-[0_2px_4px_rgba(0,0,0,0.7)]`}
                >
                  {seat.vip}
                </span>
              </div>

              {/* Single Sleek Dark Name Pill (matching Screenshot 2) */}
              <span className="mt-1 px-2 py-[1px] rounded-full bg-black/68 text-[10px] font-semibold text-[#e8ca9e] truncate max-w-[66px] shadow">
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
              <div
                className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 w-[190px] h-[190px] rounded-full animate-clash-burst"
                style={{
                  animationDelay: '220ms',
                  background:
                    'radial-gradient(circle, rgba(255,255,240,0.95) 0%, rgba(255,212,82,0.82) 28%, rgba(255,120,20,0.45) 56%, transparent 78%)',
                }}
              />
              <img
                src="/assets/sprites/dvt/clash_dragon.webp"
                alt="Dragon VS"
                referrerPolicy="no-referrer"
                className="absolute left-0 top-0 w-[57.55%] h-[82.54%] object-contain animate-dragon-clash drop-shadow-[0_0_20px_rgba(56,189,248,0.85)]"
              />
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

        {/* ================= 9. PERIOD LINE DIRECTLY BELOW DRAGON & TIGER ================= */}
        <div className="pointer-events-none absolute inset-x-3 top-[75.8%] z-20 flex items-center justify-center">
          <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#9a99bd] tabular-nums whitespace-nowrap">
            <span>Period</span>
            <span className="px-2.5 py-[2px] rounded-[4px] bg-[#14132a] text-white font-extrabold tracking-wide border border-white/10">
              {period}
            </span>
          </div>
        </div>

        {/* ================= 10. LOWER ACTION ICONS + CURVED MAROON BALANCE ARCH ================= */}
        {/* Bottom Curved Maroon Dock Backdrop */}
        <div className="pointer-events-none absolute inset-x-0 top-[91.2%] bottom-0 z-[15] bg-gradient-to-b from-[#5d2e2b] via-[#4a2220] to-[#361614] border-t-[2px] border-[#b0785e]/85 shadow-[0_-6px_20px_rgba(0,0,0,0.55)]" />

        <div className="absolute inset-x-0 top-[85.8%] h-[6.2%] px-3 flex items-end justify-between z-[36]">
          {/* Left: Jackpot + Chat */}
          <div className="flex items-center gap-2.5 pb-1">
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
                className="w-[46px] h-[46px] object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.7)]"
              />
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('emote');
              }}
              aria-label="Open Emotes and Chat"
              className="w-10 h-10 rounded-full bg-[#15142b]/80 border border-white/25 text-slate-200 flex items-center justify-center active:scale-90 transition cursor-pointer"
            >
              <MessageCircle className="w-5 h-5 fill-slate-200/90 text-[#15142b]" />
            </button>
          </div>

          {/* Center Curved Maroon Arch with Dark Recessed Balance Pill */}
          <div
            ref={avatarRef}
            className={`relative flex flex-col items-center justify-center px-3 pt-1.5 pb-1 rounded-t-[18px] bg-gradient-to-b from-[#653431] to-[#562a28] border-t-[2px] border-x-[2px] border-[#b57c62]/90 min-w-[112px] transition-transform duration-300 ${
              balancePulse ? 'scale-105 ring-2 ring-amber-300' : ''
            }`}
          >
            {winFloatAmt !== null && (
              <span className="pointer-events-none absolute -top-7 left-1/2 z-40 text-[16px] font-black text-[#a8ff47] drop-shadow-[0_2px_2px_#0b3600] tabular-nums whitespace-nowrap animate-win-float">
                +₹{winFloatAmt.toFixed(0)}
              </span>
            )}
            <div className="px-3.5 py-[3px] rounded-full bg-[#2a1211] border border-[#733f37]/60 shadow-inner flex items-center justify-center">
              <span className="text-[12.5px] font-extrabold text-[#ffda5c] tabular-nums leading-none">
                ₹{player.balance.toFixed(2)}
              </span>
            </div>
            {totalStaked > 0 && (
              <span className="mt-0.5 text-[8.5px] font-bold text-amber-200/90 tabular-nums leading-none">
                Bet ₹{totalStaked}
              </span>
            )}
          </div>

          {/* Right: Online Players + Green Gear Chip */}
          <div className="flex items-center gap-2.5 pb-1">
            <button
              ref={onlinePlayersBtnRef}
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('players');
              }}
              aria-label="Online players"
              className={`relative z-30 w-10 h-10 rounded-full bg-[#15142b]/80 border text-slate-200 flex items-center justify-center active:scale-90 transition cursor-pointer ${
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
              <Users className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('chips');
              }}
              aria-label="Customize bet chips"
              className="w-10 h-10 rounded-full active:scale-90 transition cursor-pointer"
            >
              <img
                src="/assets/sprites/dvt/btn_gear_chip.png"
                alt="Bet Chips Settings"
                referrerPolicy="no-referrer"
                className="w-full h-full rounded-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
              />
            </button>
          </div>
        </div>

        {/* ================= 11. BOTTOM 4 REAL CHIPS + REBET TRAY ================= */}
        <div
          className={`absolute inset-x-0 top-[91.8%] bottom-0 z-20 px-2.5 flex items-center justify-between gap-1.5 transition-opacity duration-200 ${
            !isBettingActive ? 'opacity-70' : 'opacity-100'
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
            className={`w-[54px] h-[54px] sm:w-[58px] sm:h-[58px] rounded-full transition shrink-0 ${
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
          onExit={onExit}
          onClose={() => setSubModal(null)}
        />
      )}
    </div>
  );
};
