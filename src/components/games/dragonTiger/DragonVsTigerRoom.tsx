import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, TrendingUp, Users, Volume2 } from 'lucide-react';
import { TICKER_ANNOUNCEMENTS } from '../../../data/lobbyData';
import { ModalType, PlayerState } from '../../../types/app';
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
  PlayingCard,
  ResultOctagon,
  TABLE_SEATS,
  drawRandomCard,
} from './dvtData';

type RoundPhase = 'betting' | 'stop' | 'showdown' | 'waiting';
type BetZone = 'Tie' | 'D' | 'T';

interface PlacedChip {
  id: string;
  zone: BetZone;
  value: number;
  x: number; // % inside zone playfield (clamped safely within bounds)
  y: number; // % inside zone playfield (clamped safely within bounds)
  stackOffsetY: number; // px vertical stack lift
  fromX: number; // px origin offset relative to landing point
  fromY: number; // px origin offset relative to landing point
  arcX: number; // px perpendicular arc curve midpoint offset
  arcY: number; // px perpendicular arc curve midpoint offset
  rotStart: number; // deg
  rotMid: number; // deg
  rotEnd: number; // deg
  delayMs: number;
  settleDx?: number;
  settleDy?: number;
  settleFade?: boolean;
}

interface DragonVsTigerRoomProps {
  player: PlayerState;
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

const TIE_ANCHORS = [
  { x: 26, y: 46 },
  { x: 38, y: 54 },
  { x: 50, y: 44 },
  { x: 62, y: 54 },
  { x: 74, y: 46 },
];

const SIDE_ANCHORS = [
  { x: 27, y: 36 },
  { x: 50, y: 34 },
  { x: 73, y: 36 },
  { x: 30, y: 62 },
  { x: 52, y: 60 },
  { x: 72, y: 62 },
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getCardFaceContent(card: PlayingCard, isWinner: boolean, isDimmed: boolean) {
  return (
    <div
      className={`w-full h-full rounded-[5px] bg-gradient-to-b from-white to-[#f2f4f8] border border-slate-300 shadow-[0_4px_14px_rgba(0,0,0,0.8)] flex flex-col justify-between p-1 relative overflow-hidden transition-all duration-300 ${
        isWinner
          ? 'ring-[3px] ring-[#ffe873] shadow-[0_0_24px_rgba(255,232,115,0.95)]'
          : isDimmed
          ? 'opacity-75 brightness-90'
          : ''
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

  return (
    <div
      className="w-full h-full animate-card-deal"
      style={
        {
          '--deal-x': side === 'D' ? '44px' : '-44px',
          '--deal-y': '-88px',
          '--deal-rot': side === 'D' ? '-15deg' : '15deg',
          animationDelay: side === 'D' ? '0ms' : '120ms',
        } as React.CSSProperties
      }
    >
      <div className="w-full h-full dvt-card-perspective">
        <div className={`dvt-card-flipper ${flipped ? 'is-flipped' : ''}`}>
          {/* Back Face */}
          <div className="dvt-card-face rounded-[5px] overflow-hidden shadow-[0_4px_14px_rgba(0,0,0,0.85)] border border-amber-200/40">
            <img
              src="/assets/sprites/dvt/card_back.png"
              alt="Card back"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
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
}) => {
  const [phase, setPhase] = useState<RoundPhase>('betting');
  const [roundId, setRoundId] = useState<number>(1);
  const [timer, setTimer] = useState<number>(14);
  const [showStartIntro, setShowStartIntro] = useState<boolean>(true);
  const [period, setPeriod] = useState<number>(202612093205);
  const [history, setHistory] = useState<DvtOutcome[]>(INITIAL_DVT_HISTORY);

  // Betting state (authorized player actions only — no simulated bots or fake pools)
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
  const [boardChips, setBoardChips] = useState<PlacedChip[]>([]);

  // Card dealing, 3D flip & settlement state
  const [cardsDealt, setCardsDealt] = useState<boolean>(false);
  const [dragonCard, setDragonCard] = useState<PlayingCard | null>(null);
  const [tigerCard, setTigerCard] = useState<PlayingCard | null>(null);
  const [revealDragon, setRevealDragon] = useState<boolean>(false);
  const [revealTiger, setRevealTiger] = useState<boolean>(false);
  const [roundWinner, setRoundWinner] = useState<DvtOutcome | null>(null);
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
  const tiePlayfieldRef = useRef<HTMLDivElement | null>(null);
  const dragonPlayfieldRef = useRef<HTMLDivElement | null>(null);
  const tigerPlayfieldRef = useRef<HTMLDivElement | null>(null);

  // Mutable refs for clean interval/timeout orchestration
  const myBetsRef = useRef(myBets);
  myBetsRef.current = myBets;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const timerRef = useRef(timer);
  timerRef.current = timer;
  const roundWinnerRef = useRef<DvtOutcome | null>(roundWinner);
  roundWinnerRef.current = roundWinner;
  const onAdjustRef = useRef(onAdjustBalance);
  onAdjustRef.current = onAdjustBalance;
  const boardChipsRef = useRef(boardChips);
  boardChipsRef.current = boardChips;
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

  const getZoneRef = (zone: BetZone) =>
    zone === 'Tie'
      ? tiePlayfieldRef.current
      : zone === 'D'
      ? dragonPlayfieldRef.current
      : tigerPlayfieldRef.current;

  const computeChipTrajectory = useCallback(
    (
      zone: BetZone,
      chipX: number,
      chipY: number,
      originEl: HTMLElement | null,
      curveSign: number
    ) => {
      const zoneEl = getZoneRef(zone);
      if (!originEl || !zoneEl) {
        return {
          fromX: zone === 'D' ? 35 : zone === 'T' ? -35 : 0,
          fromY: 165,
          arcX: curveSign * 22,
          arcY: -22,
        };
      }
      const originRect = originEl.getBoundingClientRect();
      const zoneRect = zoneEl.getBoundingClientRect();

      const originCx = originRect.left + originRect.width / 2;
      const originCy = originRect.top + originRect.height / 2;
      const targetCx = zoneRect.left + (chipX / 100) * zoneRect.width;
      const targetCy = zoneRect.top + (chipY / 100) * zoneRect.height;

      const fromX = originCx - targetCx;
      const fromY = originCy - targetCy;

      // Perpendicular vector for curved trajectory
      const dx = -fromX;
      const dy = -fromY;
      const dist = Math.hypot(dx, dy) || 1;
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const curveMag = Math.min(44, Math.max(18, dist * 0.16)) * curveSign;

      return {
        fromX: Math.round(fromX),
        fromY: Math.round(fromY),
        arcX: Math.round(perpX * curveMag),
        arcY: Math.round(perpY * curveMag - 12),
      };
    },
    []
  );

  const buildPlacedChip = useCallback(
    (
      zone: BetZone,
      value: number,
      existingZoneCount: number,
      originEl: HTMLElement | null,
      delayMs = 0,
      idPrefix = 'me'
    ): PlacedChip => {
      const anchors = zone === 'Tie' ? TIE_ANCHORS : SIDE_ANCHORS;
      const anchor = anchors[existingZoneCount % anchors.length];
      const layer = Math.floor(existingZoneCount / anchors.length);

      const jitterX = ((existingZoneCount * 7) % 5) - 2;
      const jitterY = ((existingZoneCount * 11) % 5) - 2;
      const chipX = clamp(anchor.x + jitterX, 20, 80);
      const chipY = clamp(anchor.y + jitterY, zone === 'Tie' ? 30 : 24, zone === 'Tie' ? 68 : 74);
      const stackOffsetY = -Math.min(layer, 5) * 3;

      const curveSign =
        zone === 'D' ? -1 : zone === 'T' ? 1 : existingZoneCount % 2 === 0 ? -1 : 1;
      const { fromX, fromY, arcX, arcY } = computeChipTrajectory(
        zone,
        chipX,
        chipY,
        originEl,
        curveSign
      );

      return {
        id: `${idPrefix}-${zone}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        zone,
        value,
        x: chipX,
        y: chipY,
        stackOffsetY,
        fromX,
        fromY,
        arcX,
        arcY,
        rotStart: curveSign * -22,
        rotMid: curveSign * 9,
        rotEnd: ((existingZoneCount % 3) - 1) * 4,
        delayMs,
      };
    },
    [computeChipTrajectory]
  );

  const computeSettleOffset = useCallback(
    (chip: PlacedChip, targetEl: HTMLElement | null) => {
      const zoneEl = getZoneRef(chip.zone);
      if (!zoneEl || !targetEl) {
        return { dx: 0, dy: -160 };
      }
      const zoneRect = zoneEl.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      const chipCx = zoneRect.left + (chip.x / 100) * zoneRect.width;
      const chipCy = zoneRect.top + (chip.y / 100) * zoneRect.height;
      const targetCx = targetRect.left + targetRect.width / 2;
      const targetCy = targetRect.top + targetRect.height / 2;
      return {
        dx: Math.round(targetCx - chipCx),
        dy: Math.round(targetCy - chipCy),
      };
    },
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

      // Stop Betting -> Showdown (Sequential 3D Flip -> Compare -> Roar FX -> Settle Chips -> Update Balance)
      if (curr === 'stop') {
        phaseRef.current = 'showdown';
        timerRef.current = 4;
        setPhase('showdown');
        setTimer(4);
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

        // Step 1: Sequential 3D Flip — Dragon first (Showdown... 2 -> 1)
        scheduleTimeout(() => {
          soundFX.playClick();
          setRevealDragon(true);
        }, 420);

        // Step 2: Sequential 3D Flip — Tiger second (Showdown... 1 -> 0)
        scheduleTimeout(() => {
          soundFX.playClick();
          setRevealTiger(true);
        }, 1150);

        // Step 3: Compare card values & trigger Roar / Fire / Highlight
        scheduleTimeout(() => {
          setRoundWinner(winner);
          if (myBetsRef.current[winner] > 0) {
            soundFX.playWin();
          } else if (myBetsRef.current.D + myBetsRef.current.T + myBetsRef.current.Tie > 0) {
            soundFX.playLoss();
          }
        }, 1650);

        // Step 4: Move settled chips according to actual game result
        scheduleTimeout(() => {
          const bets = myBetsRef.current;
          const winBet = bets[winner];

          const existingWinCount = boardChipsRef.current.filter((c) => c.zone === winner).length;
          const payoutChip =
            winBet > 0
              ? buildPlacedChip(
                  winner,
                  winBet >= 500 ? 500 : winBet >= 100 ? 100 : winBet >= 20 ? 20 : 10,
                  existingWinCount,
                  dealerRef.current,
                  0,
                  'payout'
                )
              : null;

          if (payoutChip) {
            soundFX.playChip();
          }

          setBoardChips((prevChips) => {
            const moved = prevChips.map((chip) => {
              if (chip.zone !== winner) {
                const { dx, dy } = computeSettleOffset(chip, dealerRef.current);
                return { ...chip, settleDx: dx, settleDy: dy, settleFade: true };
              }
              return chip;
            });
            return payoutChip ? [...moved, payoutChip] : moved;
          });
        }, 2300);

        // Step 5: Move winning zone chips (stake + payout) smoothly to player avatar
        scheduleTimeout(() => {
          setBoardChips((prevChips) =>
            prevChips.map((chip) => {
              if (chip.zone === winner && !chip.settleFade) {
                const { dx, dy } = computeSettleOffset(chip, avatarRef.current);
                return { ...chip, settleDx: dx, settleDy: dy, settleFade: true };
              }
              return chip;
            })
          );
        }, 2800);

        // Step 6: Confirmed settlement -> update player balance ONLY after chip settlement
        scheduleTimeout(() => {
          if (settledRef.current) return;
          settledRef.current = true;

          const bets = myBetsRef.current;
          const totalStaked = bets.D + bets.T + bets.Tie;
          let grossPayout = 0;
          if (winner === 'D' && bets.D > 0) grossPayout += bets.D * 2;
          if (winner === 'T' && bets.T > 0) grossPayout += bets.T * 2;
          if (winner === 'Tie' && bets.Tie > 0) grossPayout += bets.Tie * 9;

          if (totalStaked > 0) {
            const netDelta = Number((grossPayout - totalStaked).toFixed(2));
            const winnerLabel =
              winner === 'D' ? 'Dragon' : winner === 'T' ? 'Tiger' : 'Tie';
            onAdjustRef.current(
              netDelta,
              `Dragon VS Tiger (${winnerLabel} ${netDelta >= 0 ? 'Win' : 'Settled'})`,
              totalStaked
            );
            setLastRoundBets({ ...bets });
            setBalancePulse(true);
            scheduleTimeout(() => setBalancePulse(false), 600);

            if (netDelta > 0) {
              soundFX.playCoin();
              setWinStreak((s) => s + 1);
              setWinFloatAmt(netDelta);
              scheduleTimeout(() => setWinFloatAmt(null), 1700);
              flashRoomToast(`CONFIRMED WIN +₹${netDelta.toFixed(2)}!`);
            } else if (netDelta === 0) {
              flashRoomToast('ROUND SETTLED (PUSH)');
            } else {
              setWinStreak(0);
              flashRoomToast(`ROUND SETTLED (${winnerLabel} Won)`);
            }
          }
        }, 3250);

        return;
      }

      // Showdown -> Waiting (Smooth table reset before next round)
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
          setBoardChips([]);
          setTablePools({ Tie: 0, D: 0, T: 0 });
          setMyBets({ Tie: 0, D: 0, T: 0 });
          setCardsDealt(false);
          setDragonCard(null);
          setTigerCard(null);
          setRevealDragon(false);
          setRevealTiger(false);
          setRoundWinner(null);
          setTableResetting(false);
        }, 350);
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
      setCardsDealt(false);
      setShowStartIntro(true);
      scheduleTimeout(() => {
        soundFX.playChip();
        setCardsDealt(true);
      }, 450);
      scheduleTimeout(() => setShowStartIntro(false), 2450);
    }, 1000);

    return () => window.clearInterval(tick);
  }, [buildPlacedChip, computeSettleOffset, flashRoomToast, scheduleTimeout]);

  const totalStaked = myBets.D + myBets.T + myBets.Tie;
  const availableBalance = Math.max(0, Number((player.balance - totalStaked).toFixed(2)));
  const isBettingActive = phase === 'betting';

  const placeBet = (zone: BetZone) => {
    if (!isBettingActive) {
      flashRoomToast('Betting is closed for this round!');
      return;
    }
    if (availableBalance < selectedChip) {
      soundFX.playLoss();
      flashRoomToast('Insufficient balance! Tap Add Cash.');
      onOpenLobbyModal('add_cash');
      return;
    }

    soundFX.playChip();
    const existingZoneCount = boardChipsRef.current.filter((c) => c.zone === zone).length;
    const newChip = buildPlacedChip(
      zone,
      selectedChip,
      existingZoneCount,
      avatarRef.current,
      0,
      'me'
    );

    setMyBets((prev) => ({ ...prev, [zone]: prev[zone] + selectedChip }));
    setTablePools((prev) => ({ ...prev, [zone]: prev[zone] + selectedChip }));
    setBoardChips((prev) => [...prev.slice(-72), newChip]);
  };

  const handleRebet = () => {
    if (!isBettingActive) {
      flashRoomToast('Betting is closed for this round!');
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
    const newChips: PlacedChip[] = [];
    let delay = 0;
    (['Tie', 'D', 'T'] as BetZone[]).forEach((z) => {
      const amt = lastRoundBets[z];
      if (amt > 0) {
        const existingCount =
          boardChipsRef.current.filter((c) => c.zone === z).length +
          newChips.filter((c) => c.zone === z).length;
        const chipVal = chipSlots.includes(amt) ? amt : selectedChip;
        newChips.push(
          buildPlacedChip(z, chipVal, existingCount, avatarRef.current, delay, 'rb')
        );
        delay += 75;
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
    setBoardChips((prev) => [...prev.slice(-70), ...newChips]);

    flashRoomToast(`Rebet ₹${needed} placed!`);
  };

  const recent11 = history.slice(-11);
  const tieChips = boardChips.filter((c) => c.zone === 'Tie');
  const dragonChips = boardChips.filter((c) => c.zone === 'D');
  const tigerChips = boardChips.filter((c) => c.zone === 'T');
  const isWarningCountdown = phase === 'betting' && timer <= 3 && timer > 0;
  const bothRevealed = revealDragon && revealTiger && dragonCard && tigerCard;

  return (
    <div className="fixed inset-0 z-40 bg-[#0d0d1c] flex items-center justify-center sm:py-3">
      <div className="relative w-full sm:max-w-[420px] h-screen sm:h-[850px] sm:max-h-[94vh] min-h-[600px] sm:rounded-[26px] sm:border-[3px] sm:border-amber-400/35 sm:shadow-[0_24px_70px_rgba(0,0,0,0.85)] bg-[#251f47] overflow-hidden flex flex-col select-none">
        {/* ================= TOP MOONLIT SKY + DRAGON VS TIGER ARENA ================= */}
        <div className="relative shrink-0 w-full aspect-[1080/610] max-h-[228px] overflow-hidden border-b-2 border-[#4d2724]">
          <img
            src="/assets/sprites/dvt/arena_sky.jpg"
            alt="Dragon vs Tiger Arena"
            referrerPolicy="no-referrer"
            className="w-full h-full object-fill pointer-events-none"
          />

          {/* Top-center dealer origin anchor for card dealing & chip settlement */}
          <div
            ref={dealerRef}
            className="pointer-events-none absolute left-1/2 top-[16%] -translate-x-1/2 w-4 h-4"
          />

          {/* Temporary darkened backdrop + Dragon Blue & Tiger Orange Fire effects during Game Start / Showdown */}
          {showStartIntro && (
            <div
              key={`dim-${roundId}`}
              className="pointer-events-none absolute inset-0 z-10 bg-black/55 animate-arena-dim"
            />
          )}

          {/* Dragon Blue Glow Aura */}
          {(showStartIntro || roundWinner === 'D') && (
            <div
              className="pointer-events-none absolute left-0 top-[22%] w-[44%] h-[78%] z-10 animate-side-aura"
              style={{
                background:
                  'radial-gradient(circle at 38% 58%, rgba(56,189,248,0.62) 0%, rgba(37,99,235,0.28) 48%, transparent 74%)',
              }}
            />
          )}

          {/* Tiger Orange Fire Glow Aura */}
          {(showStartIntro || roundWinner === 'T') && (
            <div
              className="pointer-events-none absolute right-0 top-[22%] w-[44%] h-[78%] z-10 animate-side-aura"
              style={{
                background:
                  'radial-gradient(circle at 62% 58%, rgba(251,146,60,0.68) 0%, rgba(234,88,12,0.3) 48%, transparent 74%)',
              }}
            />
          )}

          {/* Exact Hit-Target Overlays Matching Crisp Painted Top Bar Controls */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setSubModal('menu');
            }}
            aria-label="Game menu"
            className="absolute left-[2.2%] top-[5.5%] w-[11%] h-[19.5%] rounded-full active:scale-90 active:bg-white/15 transition cursor-pointer z-20"
          />

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setSubModal('tiger_king');
            }}
            aria-label="Tiger King Get 10000"
            className="absolute left-[38.8%] top-[4.5%] w-[25%] h-[17.5%] rounded-lg active:scale-95 active:bg-amber-300/15 transition cursor-pointer z-20"
          />

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onOpenLobbyModal('bonus_pot');
            }}
            aria-label="Open Bonus Pot"
            className="absolute left-[68%] top-[2.5%] w-[15%] h-[23%] active:scale-90 transition cursor-pointer z-20"
          >
            <span className="absolute top-[2%] right-[-10%] px-1.5 py-[1px] rounded-full bg-gradient-to-b from-[#ff7a18] to-[#d93d00] border border-amber-200/70 text-[9px] font-black text-white tabular-nums shadow">
              ₹{player.bonusPotAvailable.toFixed(2)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onOpenLobbyModal('add_cash');
            }}
            aria-label="Add Cash"
            className="absolute left-[86.5%] top-[4.5%] w-[12%] h-[22%] rounded-full active:scale-90 active:bg-amber-300/15 transition cursor-pointer z-20"
          >
            <span className="notif-ring absolute top-[6%] right-[8%] w-2 h-2 rounded-full bg-red-500 border border-white" />
          </button>

          {/* Live Winner Marquee Cleanly Covering Static Ticker Strip */}
          <div className="absolute left-[23%] right-[19%] top-[53.2%] h-[11.2%] rounded-[4px] bg-[#04070e] border border-white/10 flex items-center overflow-hidden px-1.5 z-10">
            <Volume2 className="w-3 h-3 text-sky-300 shrink-0 mr-1" />
            <div className="overflow-hidden flex-1">
              <div className="animate-marquee text-[10px] font-bold leading-none">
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
            <div className="pointer-events-none absolute right-0 top-[29%] z-30 flex items-center gap-2 rounded-l-full bg-gradient-to-r from-[#5e2214]/95 to-[#3d130a]/95 border border-amber-400/50 pl-1.5 pr-3 py-1 shadow-lg">
              <div className="relative w-8 h-8 rounded-full border-2 border-purple-300 shrink-0">
                <img
                  src="/assets/sprites/dvt/seat_4.png"
                  alt={vipBanner.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover"
                />
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1 rounded-full bg-purple-700 text-[8px] font-black text-amber-200">
                  {vipBanner.vip}
                </span>
              </div>
              <div className="leading-tight">
                <div className="text-[9.5px] font-bold text-amber-200">
                  VIP{vipBanner.vip} {vipBanner.name}
                </div>
                <div className="text-[9.5px] font-semibold text-amber-300/95">
                  I'm here,hello everyone.
                </div>
              </div>
            </div>
          )}

          {/* Exact Card Slots Aligned Over Dragon & Tiger Positions with Deal + 3D Flip */}
          <div className="pointer-events-none absolute left-[28.1%] top-[63.5%] w-[14.6%] h-[33%] z-20">
            <FlipCardSlot
              side="D"
              dealt={cardsDealt}
              flipped={revealDragon}
              card={dragonCard}
              isWinner={roundWinner === 'D'}
              isLoser={roundWinner === 'T'}
            />
          </div>
          <div className="pointer-events-none absolute left-[59.4%] top-[63.5%] w-[14.6%] h-[33%] z-20">
            <FlipCardSlot
              side="T"
              dealt={cardsDealt}
              flipped={revealTiger}
              card={tigerCard}
              isWinner={roundWinner === 'T'}
              isLoser={roundWinner === 'D'}
            />
          </div>

          {/* Card Value Comparison Badge after Sequential 3D Reveal */}
          {bothRevealed && roundWinner && (
            <div className="pointer-events-none absolute left-1/2 bottom-1 -translate-x-1/2 z-30 px-2.5 py-0.5 rounded-full bg-black/85 border border-amber-300/75 text-[10px] font-black text-amber-200 whitespace-nowrap shadow-lg animate-victory-pop">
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
                {roundWinner === 'D'
                  ? 'DRAGON'
                  : roundWinner === 'T'
                  ? 'TIGER'
                  : 'TIE'}
              </span>
            </div>
          )}
        </div>

        {/* ================= STATUS & RECENT ROAD BAR WITH TEMPLE LANTERNS ================= */}
        <div
          className={`relative shrink-0 bg-gradient-to-b from-[#1a1839] to-[#231e44] px-3 pt-1 pb-2 border-b transition-colors duration-300 ${
            isWarningCountdown ? 'border-rose-500/80' : 'border-[#4d355e]'
          }`}
        >
          {/* Left & Right Wooden Pillar Caps + Hanging Glowing Yellow Lanterns */}
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-[13px] bg-gradient-to-r from-[#5c2529] to-[#3a161a] flex flex-col items-center pt-1">
            <span className="w-[12px] h-[28px] rounded-r-full bg-gradient-to-b from-[#fff7ad] via-[#ffbe2e] to-[#eb6b00] shadow-[0_0_14px_#ffbe2e]" />
            <span className="w-[3px] h-[14px] bg-red-600/90 mt-0.5 rounded-full" />
          </div>
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-[13px] bg-gradient-to-l from-[#5c2529] to-[#3a161a] flex flex-col items-center pt-1">
            <span className="w-[12px] h-[28px] rounded-l-full bg-gradient-to-b from-[#fff7ad] via-[#ffbe2e] to-[#eb6b00] shadow-[0_0_14px_#ffbe2e]" />
            <span className="w-[3px] h-[14px] bg-red-600/90 mt-0.5 rounded-full" />
          </div>

          {/* Countdown Status Line with Scale Bounce & Final-3s Warning Glow */}
          <div className="text-center text-[13.5px] font-extrabold tracking-wide mb-1.5 tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
            {phase === 'betting' && (
              <span className={isWarningCountdown ? 'text-[#ff7854]' : 'text-[#ffe494]'}>
                Bet time...{' '}
                <span
                  key={`${roundId}-b-${timer}`}
                  className={`${
                    isWarningCountdown
                      ? 'animate-timer-warning text-[#ffeb99] font-black'
                      : 'animate-timer-bounce'
                  }`}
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
              <span className="text-slate-300">
                Waiting...{' '}
                <span key={`${roundId}-w-${timer}`} className="animate-timer-bounce">
                  {timer}
                </span>
              </span>
            )}
          </div>

          {/* 11-Chip Road Strip + Trend Button */}
          <div className="flex items-center justify-between gap-1 px-2">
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
        </div>

        {/* ================= MAIN 3-ZONE BETTING BOARD + 6 WINGED VIP SEATS ================= */}
        <div className="relative flex-1 px-[26px] pt-2.5 pb-1 flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#251f47] via-[#2b2452] to-[#231d42]">
          {/* Temporary Background Darken Overlay during Start Intro */}
          {showStartIntro && (
            <div
              key={`board-dim-${roundId}`}
              className="pointer-events-none absolute inset-0 z-[25] bg-black/50 animate-arena-dim"
            />
          )}

          {/* Subtle Final-3s Warning Vignette */}
          {isWarningCountdown && (
            <div
              className="pointer-events-none absolute inset-0 z-10 animate-pulse"
              style={{
                boxShadow: 'inset 0 0 38px rgba(255, 72, 36, 0.35)',
              }}
            />
          )}

          {/* Left & Right Maroon Temple Pillars Framing the Arena */}
          <div className="pointer-events-none absolute left-0 inset-y-0 w-[12px] bg-gradient-to-r from-[#5e272b] via-[#471c20] to-[#2e1014] border-r border-black/40" />
          <div className="pointer-events-none absolute right-0 inset-y-0 w-[12px] bg-gradient-to-l from-[#5e272b] via-[#471c20] to-[#2e1014] border-l border-black/40" />

          {/* TOP FULL-WIDTH GREEN TIE (1:9) BOX */}
          <button
            type="button"
            disabled={!isBettingActive}
            onClick={() => placeBet('Tie')}
            className={`relative w-full h-[98px] rounded-[10px] border transition-all duration-300 overflow-hidden flex flex-col shadow-[0_4px_12px_rgba(0,0,0,0.45)] ${
              isBettingActive ? 'cursor-pointer active:brightness-110' : 'cursor-default'
            } ${
                roundWinner === 'Tie'
                  ? 'border-[#5cff9d] ring-[3px] ring-[#34d399] shadow-[0_0_28px_rgba(52,211,153,0.95),0_0_46px_rgba(168,85,247,0.75)]'
                  : roundWinner
                  ? 'border-[#6ee067]/40 opacity-50 brightness-75 saturate-75'
                  : 'border-[#6ee067]/75'
            } ${tableResetting ? 'opacity-65' : ''}`}
          >
            {/* Animated Winning Green/Purple Border Overlay */}
            {roundWinner === 'Tie' && (
              <span className="pointer-events-none absolute inset-0 z-30 rounded-[10px] border-[3px] border-[#c084fc] shadow-[inset_0_0_24px_rgba(52,211,153,0.85)] animate-win-border" />
            )}

            {/* Top Pool Strip */}
            <div className="relative z-20 w-full h-[22px] bg-[#248b25] flex items-center justify-center shrink-0">
              <span className="dvt-pool-num text-[15px] font-black tabular-nums leading-none">
                {tablePools.Tie}
              </span>
            </div>

            {/* Middle Bright Green Playfield + Chips */}
            <div
              ref={tiePlayfieldRef}
              className="relative flex-1 w-full bg-[#52a847] flex items-center justify-center overflow-hidden"
            >
              <div className="pointer-events-none flex flex-col items-center justify-center select-none">
                <span className="text-[28px] font-black text-[#1d5e1c]/65 leading-none tracking-tight">
                  Tie
                </span>
                <span className="text-[15px] font-extrabold text-[#1d5e1c]/60 leading-none">
                  1:9
                </span>
              </div>

              {/* Stacked Chips Inside Tie Area */}
              <div className="pointer-events-none absolute inset-0">
                {tieChips.map((c) => (
                  <div
                    key={c.id}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    style={{
                      left: `${c.x}%`,
                      top: `${c.y}%`,
                      transform:
                        c.settleDx !== undefined
                          ? `translate3d(${c.settleDx}px, ${c.settleDy}px, 0) scale(0.82)`
                          : `translate3d(0, ${c.stackOffsetY}px, 0)`,
                      opacity: c.settleFade ? 0 : 1,
                      transition:
                        c.settleDx !== undefined
                          ? 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms ease'
                          : undefined,
                    }}
                  >
                    <div
                      className="animate-chip-arc"
                      style={
                        {
                          '--from-x': `${c.fromX}px`,
                          '--from-y': `${c.fromY}px`,
                          '--arc-x': `${c.arcX}px`,
                          '--arc-y': `${c.arcY}px`,
                          '--rot-start': `${c.rotStart}deg`,
                          '--rot-mid': `${c.rotMid}deg`,
                          '--rot-end': `${c.rotEnd}deg`,
                          animationDelay: `${c.delayMs}ms`,
                        } as React.CSSProperties
                      }
                    >
                      <CasinoChip value={c.value} size="board" />
                    </div>
                  </div>
                ))}
              </div>

              {/* Tie Winning Symbol */}
              {roundWinner === 'Tie' && (
                <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center animate-victory-pop">
                  <div className="px-4 py-1 rounded-full bg-gradient-to-r from-emerald-500/95 via-purple-600/95 to-emerald-500/95 border-2 border-emerald-200 shadow-[0_0_24px_rgba(52,211,153,0.95)]">
                    <span className="font-arcade text-[18px] text-white tracking-wider drop-shadow">
                      TIE 1:9 WIN!
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Player Bet Strip */}
            <div className="relative z-20 w-full h-[22px] bg-[#248b25] flex items-center justify-center shrink-0">
              <span className="dvt-mybet-num text-[14px] font-black tabular-nums leading-none">
                {myBets.Tie}
              </span>
            </div>
          </button>

          {/* BOTTOM 2-COLUMN ROW: DRAGON (1:2) vs TIGER (1:2) */}
          <div className="grid grid-cols-2 gap-2.5 flex-1 my-2 min-h-[196px]">
            {/* DRAGON ZONE */}
            <button
              type="button"
              disabled={!isBettingActive}
              onClick={() => placeBet('D')}
              className={`relative rounded-[10px] border transition-all duration-300 overflow-hidden flex flex-col shadow-[0_4px_14px_rgba(0,0,0,0.45)] ${
                isBettingActive ? 'cursor-pointer active:brightness-110' : 'cursor-default'
              } ${
                roundWinner === 'D'
                  ? 'border-[#8cf3ff] ring-[3px] ring-[#38bdf8] shadow-[0_0_28px_rgba(56,189,248,0.98)]'
                  : roundWinner
                  ? 'border-[#a7b2ff]/35 opacity-50 brightness-75 saturate-75'
                  : showStartIntro
                  ? 'border-[#7dd3fc] shadow-[0_0_18px_rgba(56,189,248,0.65)]'
                  : 'border-[#a7b2ff]/70'
              } ${tableResetting ? 'opacity-65' : ''}`}
            >
              {/* Animated Winning Blue Border Overlay */}
              {roundWinner === 'D' && (
                <span className="pointer-events-none absolute inset-0 z-30 rounded-[10px] border-[3px] border-[#66e5ff] shadow-[inset_0_0_26px_rgba(56,189,248,0.85)] animate-win-border" />
              )}

              {/* Top Royal Indigo Strip */}
              <div className="relative z-20 w-full h-[26px] bg-[#5f5ac4] flex items-center justify-center shrink-0">
                <span className="dvt-pool-num text-[16px] font-black tabular-nums leading-none">
                  {tablePools.D}
                </span>
              </div>

              {/* Middle Periwinkle Blue Playfield + Clean Dragon Art + Chips */}
              <div
                ref={dragonPlayfieldRef}
                className="relative flex-1 w-full bg-[#8e98df] flex flex-col items-center justify-end pb-2 overflow-hidden"
              >
                <img
                  src="/assets/sprites/dvt/board_dragon_wm.png"
                  alt=""
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[82%] max-w-[132px] h-[72%] object-contain opacity-95"
                />
                <div className="pointer-events-none relative z-0 flex flex-col items-center leading-none">
                  <span className="text-[24px] font-black text-[#2e3882] tracking-tight drop-shadow-[0_1px_0_rgba(255,255,255,0.35)]">
                    Dragon
                  </span>
                  <span className="text-[16px] font-extrabold text-[#2e3882] mt-0.5">
                    1:2
                  </span>
                </div>

                {/* Stacked Chips Inside Dragon Area */}
                <div className="pointer-events-none absolute inset-0 z-10">
                  {dragonChips.map((c) => (
                    <div
                      key={c.id}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                      style={{
                        left: `${c.x}%`,
                        top: `${c.y}%`,
                        transform:
                          c.settleDx !== undefined
                            ? `translate3d(${c.settleDx}px, ${c.settleDy}px, 0) scale(0.82)`
                            : `translate3d(0, ${c.stackOffsetY}px, 0)`,
                        opacity: c.settleFade ? 0 : 1,
                        transition:
                          c.settleDx !== undefined
                            ? 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms ease'
                            : undefined,
                      }}
                    >
                      <div
                        className="animate-chip-arc"
                        style={
                          {
                            '--from-x': `${c.fromX}px`,
                            '--from-y': `${c.fromY}px`,
                            '--arc-x': `${c.arcX}px`,
                            '--arc-y': `${c.arcY}px`,
                            '--rot-start': `${c.rotStart}deg`,
                            '--rot-mid': `${c.rotMid}deg`,
                            '--rot-end': `${c.rotEnd}deg`,
                            animationDelay: `${c.delayMs}ms`,
                          } as React.CSSProperties
                        }
                      >
                        <CasinoChip value={c.value} size="board" />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Showdown Glowing Blue Dragon Vortex & Roar Burst (exact video 00:34-00:35) */}
                {roundWinner === 'D' && (
                  <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                    <div
                      className="absolute w-[156px] h-[156px] rounded-full animate-vortex-spin"
                      style={{
                        background:
                          'conic-gradient(from 0deg, transparent, rgba(56,189,248,0.65), rgba(147,197,253,0.9), transparent, rgba(56,189,248,0.6), transparent)',
                        filter: 'blur(4px)',
                      }}
                    />
                    <img
                      src="/assets/sprites/dvt/dragon_roar.png"
                      alt="Dragon Wins"
                      referrerPolicy="no-referrer"
                      className="relative w-[138px] h-[146px] object-contain animate-victory-pop drop-shadow-[0_0_26px_rgba(110,235,255,0.98)]"
                    />
                  </div>
                )}
              </div>

              {/* Bottom Royal Indigo Strip */}
              <div className="relative z-20 w-full h-[25px] bg-[#5f5ac4] flex items-center justify-center shrink-0">
                <span className="dvt-mybet-num text-[15px] font-black tabular-nums leading-none">
                  {myBets.D}
                </span>
              </div>
            </button>

            {/* TIGER ZONE */}
            <button
              type="button"
              disabled={!isBettingActive}
              onClick={() => placeBet('T')}
              className={`relative rounded-[10px] border transition-all duration-300 overflow-hidden flex flex-col shadow-[0_4px_14px_rgba(0,0,0,0.45)] ${
                isBettingActive ? 'cursor-pointer active:brightness-110' : 'cursor-default'
              } ${
                roundWinner === 'T'
                  ? 'border-[#ffe57a] ring-[3px] ring-[#fb923c] shadow-[0_0_28px_rgba(251,146,60,0.98)]'
                  : roundWinner
                  ? 'border-[#f5c78e]/35 opacity-50 brightness-75 saturate-75'
                  : showStartIntro
                  ? 'border-[#fdba74] shadow-[0_0_18px_rgba(251,146,60,0.68)]'
                  : 'border-[#f5c78e]/70'
              } ${tableResetting ? 'opacity-65' : ''}`}
            >
              {/* Animated Winning Orange-Gold Border Overlay */}
              {roundWinner === 'T' && (
                <span className="pointer-events-none absolute inset-0 z-30 rounded-[10px] border-[3px] border-[#ffbe3b] shadow-[inset_0_0_26px_rgba(251,146,60,0.85)] animate-win-border" />
              )}

              {/* Top Darker Bronze Strip */}
              <div className="relative z-20 w-full h-[26px] bg-[#ab743d] flex items-center justify-center shrink-0">
                <span className="dvt-pool-num text-[16px] font-black tabular-nums leading-none">
                  {tablePools.T}
                </span>
              </div>

              {/* Middle Warm Tan-Gold Playfield + Clean Tiger Art + Chips */}
              <div
                ref={tigerPlayfieldRef}
                className="relative flex-1 w-full bg-[#d7a66f] flex flex-col items-center justify-end pb-2 overflow-hidden"
              >
                <img
                  src="/assets/sprites/dvt/board_tiger_wm.png"
                  alt=""
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 w-[88%] max-w-[142px] h-[68%] object-contain opacity-85"
                  style={{
                    WebkitMaskImage:
                      'radial-gradient(ellipse 84% 82% at 56% 56%, #000 58%, transparent 94%)',
                    maskImage:
                      'radial-gradient(ellipse 84% 82% at 56% 56%, #000 58%, transparent 94%)',
                  }}
                />
                <div className="pointer-events-none relative z-0 flex flex-col items-center leading-none">
                  <span className="text-[24px] font-black text-[#73380d] tracking-tight drop-shadow-[0_1px_0_rgba(255,235,200,0.35)]">
                    Tiger
                  </span>
                  <span className="text-[16px] font-extrabold text-[#73380d] mt-0.5">
                    1:2
                  </span>
                </div>

                {/* Stacked Chips Inside Tiger Area */}
                <div className="pointer-events-none absolute inset-0 z-10">
                  {tigerChips.map((c) => (
                    <div
                      key={c.id}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                      style={{
                        left: `${c.x}%`,
                        top: `${c.y}%`,
                        transform:
                          c.settleDx !== undefined
                            ? `translate3d(${c.settleDx}px, ${c.settleDy}px, 0) scale(0.82)`
                            : `translate3d(0, ${c.stackOffsetY}px, 0)`,
                        opacity: c.settleFade ? 0 : 1,
                        transition:
                          c.settleDx !== undefined
                            ? 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms ease'
                            : undefined,
                      }}
                    >
                      <div
                        className="animate-chip-arc"
                        style={
                          {
                            '--from-x': `${c.fromX}px`,
                            '--from-y': `${c.fromY}px`,
                            '--arc-x': `${c.arcX}px`,
                            '--arc-y': `${c.arcY}px`,
                            '--rot-start': `${c.rotStart}deg`,
                            '--rot-mid': `${c.rotMid}deg`,
                            '--rot-end': `${c.rotEnd}deg`,
                            animationDelay: `${c.delayMs}ms`,
                          } as React.CSSProperties
                        }
                      >
                        <CasinoChip value={c.value} size="board" />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Showdown Blazing Fire Tiger Roar Burst (exact video 00:58-00:59) */}
                {roundWinner === 'T' && (
                  <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                    <div
                      className="absolute w-[162px] h-[162px] rounded-full animate-vortex-spin"
                      style={{
                        background:
                          'conic-gradient(from 0deg, transparent, rgba(255,115,0,0.75), rgba(255,220,80,0.95), transparent, rgba(234,88,12,0.75), transparent)',
                        filter: 'blur(5px)',
                      }}
                    />
                    <div
                      className="absolute w-[132px] h-[132px] rounded-full animate-tiger-fire"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(255,238,140,0.9) 18%, rgba(255,140,20,0.7) 55%, rgba(220,38,38,0.35) 75%, transparent 92%)',
                      }}
                    />
                    <img
                      src="/assets/sprites/dvt/board_tiger_wm.png"
                      alt="Tiger Wins"
                      referrerPolicy="no-referrer"
                      className="relative w-[138px] h-[138px] object-contain animate-tiger-fire"
                      style={{
                        WebkitMaskImage:
                          'radial-gradient(ellipse 82% 80% at 56% 56%, #000 55%, transparent 92%)',
                        maskImage:
                          'radial-gradient(ellipse 82% 80% at 56% 56%, #000 55%, transparent 92%)',
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Bottom Darker Bronze Strip */}
              <div className="relative z-20 w-full h-[25px] bg-[#ab743d] flex items-center justify-center shrink-0">
                <span className="dvt-mybet-num text-[15px] font-black tabular-nums leading-none">
                  {myBets.T}
                </span>
              </div>
            </button>
          </div>

          {/* Period Number Row */}
          <div className="relative z-10 text-center text-[11px] font-bold text-slate-300/85 mb-0.5 tabular-nums">
            Period{' '}
            <span className="px-2 py-0.5 rounded bg-[#181433]/90 text-white font-extrabold tracking-wide border border-white/10">
              {period}
            </span>
          </div>

          {/* 6 Clickable Floating Ornate Winged VIP Player Seats on Left & Right Edges */}
          {TABLE_SEATS.map((seat, idx) => {
            const isLeft = seat.side === 'left';
            const rowIndex = isLeft ? idx : idx - 3;
            const topPos =
              rowIndex === 0 ? 'top-[18px]' : rowIndex === 1 ? 'top-[118px]' : 'top-[206px]';
            const hasMagic = magicFx && magicFx.seatId === seat.id;

            return (
              <button
                key={seat.id}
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
                className={`absolute z-20 ${
                  isLeft ? 'left-0.5' : 'right-0.5'
                } ${topPos} flex flex-col items-center w-[64px] active:scale-92 transition cursor-pointer`}
              >
                {hasMagic && (
                  <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-30 text-[34px] animate-bounce drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]">
                    {magicFx.icon}
                  </span>
                )}
                <img
                  src={seat.frameSprite}
                  alt={seat.name}
                  referrerPolicy="no-referrer"
                  className="w-[56px] h-[56px] rounded-full object-cover drop-shadow-[0_4px_8px_rgba(0,0,0,0.75)]"
                />
                <span className="-mt-1 px-1.5 py-[1px] rounded-full bg-black/70 text-[9px] font-bold text-[#ffdc9c] truncate max-w-[62px] shadow">
                  {seat.name}
                </span>
              </button>
            );
          })}

          {/* GAME START: Circular Clash Halo + Dragon & Tiger Clash -> Golden VS -> Start Betting Banner (00:04-00:06 / 00:28-00:30 / 00:52-00:54) */}
          {showStartIntro && phase === 'betting' && (
            <div
              key={`clash-${roundId}`}
              className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden"
            >
              {/* Circular Translucent Golden-White Clash Shield Halo */}
              <div
                className="absolute top-[6%] w-[274px] h-[274px] rounded-full border-2 border-amber-100/75 animate-clash-ring"
                style={{
                  background:
                    'radial-gradient(circle, rgba(255,250,214,0.88) 0%, rgba(255,198,84,0.52) 38%, rgba(255,255,255,0.22) 66%, rgba(255,255,255,0.08) 100%)',
                  boxShadow:
                    '0 0 36px rgba(255,220,120,0.6), inset 0 0 42px rgba(255,248,210,0.55)',
                }}
              />

              {/* Left Blue Dragon Lunge */}
              <div className="absolute left-[4%] top-[16%] w-[166px] h-[166px] animate-dragon-clash">
                <div
                  className="absolute inset-0 rounded-full blur-md"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(56,189,248,0.82) 15%, rgba(37,99,235,0.35) 60%, transparent 82%)',
                  }}
                />
                <img
                  src="/assets/sprites/dvt/board_dragon_wm.png"
                  alt=""
                  referrerPolicy="no-referrer"
                  className="relative w-full h-full object-contain drop-shadow-[0_0_20px_rgba(56,189,248,0.98)]"
                  style={{
                    WebkitMaskImage:
                      'radial-gradient(circle at 52% 50%, #000 58%, transparent 92%)',
                    maskImage:
                      'radial-gradient(circle at 52% 50%, #000 58%, transparent 92%)',
                  }}
                />
              </div>

              {/* Right Fiery Tiger Lunge */}
              <div className="absolute right-[4%] top-[16%] w-[170px] h-[170px] animate-tiger-clash">
                <div
                  className="absolute inset-0 rounded-full blur-md"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,180,40,0.88) 15%, rgba(234,88,12,0.4) 60%, transparent 82%)',
                  }}
                />
                <img
                  src="/assets/sprites/dvt/board_tiger_wm.png"
                  alt=""
                  referrerPolicy="no-referrer"
                  className="relative w-full h-full object-contain drop-shadow-[0_0_20px_rgba(255,165,30,0.98)]"
                  style={{
                    WebkitMaskImage:
                      'radial-gradient(ellipse 82% 80% at 56% 56%, #000 55%, transparent 92%)',
                    maskImage:
                      'radial-gradient(ellipse 82% 80% at 56% 56%, #000 55%, transparent 92%)',
                  }}
                />
              </div>

              {/* Center Clash Sunburst Explosion */}
              <div
                className="absolute top-[13%] w-[215px] h-[215px] rounded-full animate-clash-burst"
                style={{
                  animationDelay: '180ms',
                  background:
                    'radial-gradient(circle, rgba(255,255,245,0.98) 0%, rgba(255,224,96,0.9) 24%, rgba(255,136,20,0.55) 52%, transparent 76%)',
                }}
              />

              {/* Golden VS Zoom-In & Zoom-Out */}
              <div
                className="relative -mt-10 animate-vs-clash flex flex-col items-center justify-center"
                style={{ animationDelay: '360ms' }}
              >
                <div
                  className="font-arcade text-[68px] leading-none tracking-tight select-none"
                  style={{
                    background:
                      'linear-gradient(180deg, #fffdf0 0%, #ffe66b 42%, #ff9900 84%, #b44600 100%)',
                    WebkitBackgroundClip: 'text',
                    backgroundClip: 'text',
                    color: 'transparent',
                    WebkitTextStroke: '2.5px #4d1900',
                    filter:
                      'drop-shadow(0 0 24px rgba(255, 208, 60, 0.98)) drop-shadow(0 6px 10px rgba(0, 0, 0, 0.85))',
                  }}
                >
                  VS
                </div>
              </div>
            </div>
          )}

          {/* GAME START: Animated Start Betting Banner (Slides into center & smoothly fades out) */}
          {showStartIntro && phase === 'betting' && (
            <div
              key={`start-banner-${roundId}`}
              className="pointer-events-none absolute inset-x-4 top-[25%] z-[35] flex items-center justify-center animate-start-banner"
              style={{ animationDelay: '840ms' }}
            >
              <img
                src="/assets/sprites/dvt/start_betting_plaque.png"
                alt="Start Betting"
                referrerPolicy="no-referrer"
                className="w-full max-w-[335px] h-auto object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.85)]"
              />
            </div>
          )}

          {/* STOP BETTING SLEEK RIBBON (Exact match to 00:20 / 00:44) */}
          {phase === 'stop' && (
            <div
              key={`stop-${roundId}`}
              className="pointer-events-none absolute inset-x-0 top-[29%] z-[35] flex items-center justify-center animate-stop-banner"
            >
              <div
                className="w-full py-2.5 border-y-2 border-[#c7b3e6]/80 shadow-[0_10px_30px_rgba(0,0,0,0.75)] text-center"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(64,52,96,0.22) 0%, rgba(92,76,134,0.92) 22%, rgba(114,96,158,0.96) 50%, rgba(92,76,134,0.92) 78%, rgba(64,52,96,0.22) 100%)',
                }}
              >
                <span className="font-arcade text-[27px] text-white tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                  Stop Betting
                </span>
              </div>
            </div>
          )}

          {/* Sent Emote / Quick Chat Bubble */}
          {activeEmote && (
            <div className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-2xl bg-black/80 border border-amber-300 text-center shadow-xl">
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
        </div>

        {/* ================= LOWER ACTION ICONS + PLAYER AVATAR & CURVED BALANCE ARCH ================= */}
        <div className="relative z-20 shrink-0 px-3 pt-0.5 flex items-end justify-between bg-gradient-to-b from-transparent to-[#231d42]">
          {/* Left: Jackpot AAA Lucky 3Patti + Chat */}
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
                className="w-[46px] h-[46px] object-contain drop-shadow"
              />
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('emote');
              }}
              aria-label="Open Emotes and Chat"
              className="w-10 h-10 rounded-full bg-black/45 border border-white/20 text-slate-200 flex items-center justify-center active:scale-90 transition cursor-pointer"
            >
              <MessageCircle className="w-5 h-5 fill-slate-200/85 text-slate-900" />
            </button>
          </div>

          {/* Center Authorized Player Avatar + Raised Curved Wooden Balance Arch */}
          <div
            className={`relative -mb-[2px] pl-1.5 pr-3 pt-1 pb-1 rounded-t-2xl bg-gradient-to-b from-[#693d37] to-[#57312c] border-t-2 border-x-2 border-[#a87564] shadow flex items-center gap-1.5 transition-transform duration-300 ${
              balancePulse ? 'scale-105 ring-2 ring-amber-300' : ''
            }`}
          >
            <div
              ref={avatarRef}
              className="relative w-7 h-7 rounded-full border-2 border-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.5)] shrink-0 overflow-hidden bg-slate-900"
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
              <div className="px-2.5 py-[2px] rounded-full bg-[#381a19] text-[12px] font-black text-[#ffdf66] tabular-nums">
                ₹{player.balance.toFixed(2)}
              </div>
              {totalStaked > 0 && (
                <span className="text-[9px] font-bold text-amber-200/90 pl-1 mt-0.5 tabular-nums">
                  Bet ₹{totalStaked}
                </span>
              )}
            </div>
          </div>

          {/* Right: Online Players + Exact Green Gear-Chip Button */}
          <div className="flex items-center gap-2.5 pb-1">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('players');
              }}
              aria-label="Online players"
              className="w-10 h-10 rounded-full bg-black/45 border border-white/20 text-slate-200 flex items-center justify-center active:scale-90 transition cursor-pointer"
            >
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
                className="w-full h-full rounded-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.6)]"
              />
            </button>
          </div>
        </div>

        {/* ================= BOTTOM 4 REAL CHIPS + EXACT REBET TRAY ================= */}
        <div
          className={`relative z-20 shrink-0 bg-gradient-to-b from-[#57312c] via-[#40211e] to-[#291311] border-t-2 border-[#a87564] px-2.5 py-2 flex items-center justify-between gap-1.5 transition-opacity duration-200 ${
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
                size="lg"
                selected={selectedChip === val}
                dimmed={availableBalance < val && selectedChip !== val}
              />
            </button>
          ))}

          {/* Exact Glossy Coral-Red REBET Button Sprite */}
          <button
            type="button"
            disabled={!isBettingActive}
            onClick={handleRebet}
            aria-label="Rebet previous round"
            className={`w-[62px] h-[62px] rounded-full transition shrink-0 ${
              isBettingActive
                ? 'active:scale-92 cursor-pointer'
                : 'opacity-50 cursor-not-allowed'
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

        {/* Floating Room Toast */}
        {roomToast && (
          <div className="pointer-events-none absolute top-[210px] left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-black/85 border border-amber-300 text-xs font-black text-amber-200 shadow-xl whitespace-nowrap">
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
          onSelectPlayer={(p) => {
            setSubModal(null);
            setSelectedPlayerInfo(p);
          }}
          onClose={() => setSubModal(null)}
        />
      )}
      {selectedPlayerInfo && (
        <PlayerInfoModal
          target={selectedPlayerInfo}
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
