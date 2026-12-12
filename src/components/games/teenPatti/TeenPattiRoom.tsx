import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Lightbulb,
  List,
  MessageCircle,
  Spade,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ModalType, PlayerState } from '../../../types/app';
import { soundFX } from '../../../utils/sound';
import { TICKER_MESSAGES } from '../dragonTiger/dvtData';
import {
  ChipFlightOverlay,
  useChipFlightController,
} from '../shared/ChipFlightLayer';

interface TeenPattiRoomProps {
  player: PlayerState;
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

type Suit = '♠' | '♥' | '♦' | '♣';
interface Card {
  rank: number; // 2..14
  suit: Suit;
}

interface SeatPlayer {
  id: number;
  name: string;
  avatar: string;
  chips: number;
  cards: Card[];
  seen: boolean;
  packed: boolean;
  isHuman: boolean;
  empty?: boolean;
  lastBet: number;
}

const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];
const RANK_TEXT = (r: number) =>
  r === 14 ? 'A' : r === 13 ? 'K' : r === 12 ? 'Q' : r === 11 ? 'J' : String(r);

function evalHand(cards: Card[], jokerRank: number | null): {
  category: number;
  label: string;
  score: number;
  strengthPct: number;
} {
  if (cards.length < 3) return { category: 1, label: 'High card', score: 0, strengthPct: 20 };

  const evalExact = (three: Card[]) => {
    const s = [...three].sort((a, b) => b.rank - a.rank);
    const [r1, r2, r3] = s.map((c) => c.rank);
    const sameSuit = three[0].suit === three[1].suit && three[1].suit === three[2].suit;
    const isTrail = r1 === r2 && r2 === r3;
    const isSeq =
      (r1 === r2 + 1 && r2 === r3 + 1) || (r1 === 14 && r2 === 3 && r3 === 2);

    if (isTrail) return { category: 6, label: 'Trail', score: 6_000_000 + r1 * 1000, strengthPct: 98 };
    if (sameSuit && isSeq)
      return {
        category: 5,
        label: 'Pure Seq',
        score: 5_000_000 + (r1 === 14 && r2 === 3 ? 14 : r1) * 1000,
        strengthPct: 88,
      };
    if (isSeq)
      return {
        category: 4,
        label: 'Sequence',
        score: 4_000_000 + (r1 === 14 && r2 === 3 ? 14 : r1) * 1000,
        strengthPct: 74,
      };
    if (sameSuit)
      return {
        category: 3,
        label: 'Color',
        score: 3_000_000 + r1 * 400 + r2 * 20 + r3,
        strengthPct: 60,
      };
    if (r1 === r2 || r2 === r3) {
      const p = r1 === r2 ? r1 : r2;
      const k = r1 === r2 ? r3 : r1;
      return { category: 2, label: 'Pair', score: 2_000_000 + p * 400 + k, strengthPct: 44 };
    }
    return {
      category: 1,
      label: 'High card',
      score: 1_000_000 + r1 * 400 + r2 * 20 + r3,
      strengthPct: Math.min(34, Math.max(14, r1 * 2)),
    };
  };

  if (jokerRank === null || !cards.some((c) => c.rank === jokerRank)) {
    return evalExact(cards);
  }
  // Wild joker substitution (try best possible rank/suit)
  let best = evalExact(cards);
  const idx = cards.findIndex((c) => c.rank === jokerRank);
  for (let r = 2; r <= 14; r++) {
    for (const suit of SUITS) {
      const clone = [...cards];
      clone[idx] = { rank: r, suit };
      const res = evalExact(clone);
      if (res.score > best.score) best = res;
    }
  }
  return best;
}

function dealDeck(): Card[] {
  const deck: Card[] = [];
  for (let r = 2; r <= 14; r++) {
    for (const suit of SUITS) deck.push({ rank: r, suit });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

const CASH_TABLES = [
  { id: 'c1', players: 172, boot: 1, entry: 10 },
  { id: 'c5', players: 104, boot: 5, entry: 50 },
  { id: 'c10', players: 48, boot: 10, entry: 100 },
  { id: 'c20', players: 118, boot: 20, entry: 200 },
  { id: 'c50', players: 85, boot: 50, entry: 500 },
  { id: 'c100', players: 13, boot: 100, entry: 1600 },
  { id: 'c200', players: 14, boot: 200, entry: 3200 },
];

const PRACTICE_TABLES = [
  { id: 'p10', players: 264, boot: 10, entry: 100 },
  { id: 'p50', players: 148, boot: 50, entry: 500 },
  { id: 'p100', players: 92, boot: 100, entry: 1000 },
  { id: 'p500', players: 41, boot: 500, entry: 5000 },
];

const FaceCard: React.FC<{ card: Card; large?: boolean; dimmed?: boolean }> = ({
  card,
  large,
  dimmed,
}) => {
  const isRed = card.suit === '♥' || card.suit === '♦';
  return (
    <div
      className={`animate-card-reveal-pop ${
        large ? 'w-[48px] h-[68px]' : 'w-[34px] h-[48px]'
      } rounded-[4px] border border-slate-400 shadow-md flex flex-col justify-between p-1 select-none -ml-3 first:ml-0 ${
        dimmed ? 'bg-slate-300/90' : 'bg-white'
      }`}
    >
      <div
        className={`flex flex-col items-start leading-none font-black ${
          isRed ? 'text-red-600' : 'text-slate-900'
        }`}
      >
        <span className={large ? 'text-[16px]' : 'text-[12px]'}>{RANK_TEXT(card.rank)}</span>
        <span className={large ? 'text-[13px]' : 'text-[10px]'}>{card.suit}</span>
      </div>
      <div
        className={`self-end leading-none ${large ? 'text-[22px] -mt-3' : 'text-[15px] -mt-2'} ${
          isRed ? 'text-red-600' : 'text-slate-900'
        }`}
      >
        {card.suit}
      </div>
    </div>
  );
};

export const TeenPattiRoom: React.FC<TeenPattiRoomProps> = ({
  player,
  onExit,
  onAdjustBalance,
  onOpenLobbyModal,
  onToggleSound,
}) => {
  // Stage: selector sheet first (exact screenshot 22-51-33), then full table!
  const [stage, setStage] = useState<'selector' | 'table'>('selector');
  const [modeTab, setModeTab] = useState<'cash' | 'practice'>('cash');
  const [variant, setVariant] = useState<'classic' | 'joker'>('classic');
  const [bootAmt, setBootAmt] = useState(10);
  const [isPractice, setIsPractice] = useState(true);
  const [practiceBank, setPracticeBank] = useState(80000);

  // Table state
  const [seats, setSeats] = useState<SeatPlayer[]>([]);
  const [pot, setPot] = useState(0);
  const [currentStake, setCurrentStake] = useState(10);
  const [turnIdx, setTurnIdx] = useState(0);
  const [turnTimer, setTurnTimer] = useState(10);
  const [dealerIdx, setDealerIdx] = useState(3);
  const [jokerRank, setJokerRank] = useState<number | null>(null);
  const [tablePhase, setTablePhase] = useState<'boot' | 'playing' | 'showdown'>('boot');
  const [winnerId, setWinnerId] = useState<number | null>(null);
  const [winnerLabel, setWinnerLabel] = useState<string>('');
  const [winPayout, setWinPayout] = useState<number>(0);
  const [roundsPlayed, setRoundsPlayed] = useState(0);
  const [tipAnim, setTipAnim] = useState(false);

  const [tickerIdx, setTickerIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const seatsRef = useRef(seats);
  seatsRef.current = seats;
  const potRef = useRef(pot);
  potRef.current = pot;
  const stakeRef = useRef(currentStake);
  stakeRef.current = currentStake;
  const isPracticeRef = useRef(isPractice);
  isPracticeRef.current = isPractice;
  const bootRef = useRef(bootAmt);
  bootRef.current = bootAmt;

  const chipFlight = useChipFlightController();
  const humanAvatarRef = useRef<HTMLDivElement | null>(null);
  const potAnchorRef = useRef<HTMLDivElement | null>(null);
  const dealerAnchorRef = useRef<HTMLDivElement | null>(null);
  const opponentRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const throwPotCoins = useCallback(
    (fromEl: HTMLElement | null, count = 1, baseDelay = 0) => {
      for (let i = 0; i < count; i++) {
        chipFlight.throwChip({
          fromEl,
          toEl: potAnchorRef.current,
          sprite: '/assets/sprites/teenpatti/gold_coin.png',
          size: 26,
          delay: baseDelay + i * 55,
          duration: 380,
          persist: false,
          fadeOutOnLand: true,
          scatter: 0.24,
        });
      }
    },
    [chipFlight]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2200);
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => {
      setTickerIdx((i) => (i + 1) % TICKER_MESSAGES.length);
    }, 4500);
    return () => window.clearInterval(t);
  }, []);

  const startNewHand = useCallback(
    (bootVal: number, practiceMode: boolean, currentHumanBal: number) => {
      const deck = dealDeck();
      const jRank = variant === 'joker' ? deck[15].rank : null;
      setJokerRank(jRank);

      const initialSeats: SeatPlayer[] = [
        {
          id: 0,
          name: 'Arjun',
          avatar: '/assets/sprites/dvt/seat_frame_3.png',
          chips: 79990,
          cards: deck.slice(0, 3),
          seen: false,
          packed: false,
          isHuman: false,
          lastBet: bootVal,
        },
        {
          id: 1,
          name: 'Meera',
          avatar: '/assets/sprites/dvt/seat_frame_2.png',
          chips: 79980,
          cards: deck.slice(3, 6),
          seen: false,
          packed: false,
          isHuman: false,
          lastBet: bootVal,
        },
        {
          id: 2,
          name: 'Empty',
          avatar: '',
          chips: 0,
          cards: [],
          seen: false,
          packed: true,
          isHuman: false,
          empty: true,
          lastBet: 0,
        },
        {
          id: 3,
          name: 'Rohan',
          avatar: '/assets/sprites/dvt/seat_frame_4.png',
          chips: 80009,
          cards: deck.slice(6, 9),
          seen: false,
          packed: false,
          isHuman: false,
          lastBet: bootVal,
        },
        {
          id: 4,
          name: player.playerName,
          avatar: '/assets/sprites/avatar.png',
          chips: Number(Math.max(0, currentHumanBal - bootVal).toFixed(2)),
          cards: deck.slice(9, 12),
          seen: false,
          packed: false,
          isHuman: true,
          lastBet: bootVal,
        },
      ];

      if (practiceMode) {
        setPracticeBank((b) => Math.max(0, b - bootVal));
      } else {
        onAdjustBalance(-bootVal, 'Teen Patti Boot', bootVal);
      }

      setSeats(initialSeats);
      setPot(bootVal * 4);
      setCurrentStake(bootVal);
      setWinnerId(null);
      setWinnerLabel('');
      setWinPayout(0);
      setRoundsPlayed(0);
      setTablePhase('boot');
      setDealerIdx((d) => (d + 1) % 4);
      soundFX.playCoin();

      // Smoothly toss boot coins from every active seat into the center pot
      window.setTimeout(() => {
        [0, 1, 3].forEach((seatId, idx) => {
          throwPotCoins(opponentRefs.current[seatId] ?? null, 1, idx * 65);
        });
        throwPotCoins(humanAvatarRef.current, 1, 200);
      }, 120);

      window.setTimeout(() => {
        setTablePhase('playing');
        setTurnIdx(4); // Human starts first for snappy interactive feel!
        setTurnTimer(10);
      }, 1500);
    },
    [onAdjustBalance, player.playerName, throwPotCoins, variant]
  );

  const joinTable = (boot: number, entry: number, practiceMode: boolean) => {
    if (!practiceMode && player.balance < entry) {
      soundFX.playLoss();
      showToast(`Need ≥ ₹${entry} for Cash! Try PRACTICE mode (80,000 free chips).`);
      return;
    }
    soundFX.playClick();
    setBootAmt(boot);
    setIsPractice(practiceMode);
    setStage('table');
    const bal = practiceMode ? practiceBank : player.balance;
    startNewHand(boot, practiceMode, bal);
  };

  const resolveShowdown = useCallback(
    (activeSeats: SeatPlayer[], totalPot: number) => {
      setTablePhase('showdown');
      const contenders = activeSeats.filter((s) => !s.empty && !s.packed);
      let bestSeat = contenders[0] || activeSeats[4];
      let bestEval = evalHand(bestSeat.cards, jokerRank);

      contenders.forEach((s) => {
        const ev = evalHand(s.cards, jokerRank);
        if (ev.score > bestEval.score) {
          bestEval = ev;
          bestSeat = s;
        }
      });

      const netPot = Number((totalPot * 0.96).toFixed(2));
      setWinnerId(bestSeat.id);
      setWinnerLabel(bestEval.label);
      setWinPayout(netPot);
      soundFX.playWin();

      // Sweep golden pot coins smoothly from center pot to the winning player
      const winnerTarget = bestSeat.isHuman
        ? humanAvatarRef.current
        : opponentRefs.current[bestSeat.id] ?? null;
      for (let i = 0; i < 6; i++) {
        chipFlight.throwChip({
          fromEl: potAnchorRef.current,
          toEl: winnerTarget,
          sprite: '/assets/sprites/teenpatti/gold_coin.png',
          size: 26,
          delay: 140 + i * 55,
          duration: 460,
          persist: false,
          fadeOutOnLand: true,
          scatter: 0.1,
        });
      }

      setSeats((prev) =>
        prev.map((s) =>
          s.id === bestSeat.id ? { ...s, chips: Number((s.chips + netPot).toFixed(2)) } : s
        )
      );

      if (bestSeat.isHuman) {
        if (isPracticeRef.current) {
          setPracticeBank((b) => Number((b + netPot).toFixed(2)));
        } else {
          onAdjustBalance(netPot, `Teen Patti Win (${bestEval.label})`, 0);
        }
      }

      // Auto deal next hand after 4.2s
      window.setTimeout(() => {
        setStage((currStage) => {
          if (currStage !== 'table') return currStage;
          const nextBal = isPracticeRef.current
            ? Math.max(5000, practiceBank)
            : player.balance;
          if (!isPracticeRef.current && nextBal < bootRef.current) {
            setIsPractice(true);
            startNewHand(10, true, 80000);
          } else {
            startNewHand(bootRef.current, isPracticeRef.current, nextBal);
          }
          return currStage;
        });
      }, 4200);
    },
    [chipFlight, jokerRank, onAdjustBalance, player.balance, practiceBank, startNewHand]
  );

  const advanceTurn = useCallback(
    (updatedSeats: SeatPlayer[], updatedPot: number, nextRoundInc = false) => {
      const active = updatedSeats.filter((s) => !s.empty && !s.packed);
      if (active.length <= 1) {
        resolveShowdown(updatedSeats, updatedPot);
        return;
      }
      if (nextRoundInc) {
        setRoundsPlayed((r) => r + 1);
      }
      let next = (turnIdx + 1) % updatedSeats.length;
      for (let i = 0; i < updatedSeats.length; i++) {
        if (!updatedSeats[next].empty && !updatedSeats[next].packed) break;
        next = (next + 1) % updatedSeats.length;
      }
      setTurnIdx(next);
      setTurnTimer(10);
    },
    [resolveShowdown, turnIdx]
  );

  // Bot turn AI & turn countdown
  useEffect(() => {
    if (stage !== 'table' || tablePhase !== 'playing') return;
    const current = seatsRef.current[turnIdx];
    if (!current || current.empty || current.packed) return;

    if (!current.isHuman) {
      const botThink = window.setTimeout(() => {
        const currSeats = seatsRef.current;
        const bot = currSeats[turnIdx];
        if (!bot || bot.packed) return;
        const ev = evalHand(bot.cards, jokerRank);
        const activeCount = currSeats.filter((s) => !s.empty && !s.packed).length;

        // Bot decides: pack weak hand occasionally, or show if 2 left & rounds >= 2, else call
        if (roundsPlayed >= 2 && activeCount === 2 && Math.random() < 0.45) {
          resolveShowdown(currSeats, potRef.current);
          return;
        }
        if (ev.category === 1 && ev.strengthPct < 22 && activeCount > 2 && Math.random() < 0.35) {
          soundFX.playClick();
          const nextSeats = currSeats.map((s) => (s.id === bot.id ? { ...s, packed: true } : s));
          setSeats(nextSeats);
          advanceTurn(nextSeats, potRef.current);
          return;
        }

        const shouldSee = !bot.seen && Math.random() < 0.4;
        const isNowSeen = bot.seen || shouldSee;
        const pay = isNowSeen ? stakeRef.current * 2 : stakeRef.current;
        soundFX.playChip();
        throwPotCoins(opponentRefs.current[bot.id] ?? null, isNowSeen ? 2 : 1, 0);
        const nextPot = potRef.current + pay;
        setPot(nextPot);
        const nextSeats = currSeats.map((s) =>
          s.id === bot.id
            ? { ...s, seen: isNowSeen, chips: Math.max(0, s.chips - pay), lastBet: pay }
            : s
        );
        setSeats(nextSeats);
        advanceTurn(nextSeats, nextPot);
      }, 1250);
      return () => window.clearTimeout(botThink);
    }

    // Human turn countdown
    const timerInt = window.setInterval(() => {
      setTurnTimer((prev) => {
        if (prev <= 1) {
          // Auto-pack on timeout
          const nextSeats = seatsRef.current.map((s) => (s.isHuman ? { ...s, packed: true } : s));
          setSeats(nextSeats);
          advanceTurn(nextSeats, potRef.current, true);
          return 10;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timerInt);
  }, [advanceTurn, jokerRank, resolveShowdown, roundsPlayed, stage, tablePhase, throwPotCoins, turnIdx]);

  const humanSeat = seats[4];
  const isMyTurn = tablePhase === 'playing' && turnIdx === 4 && humanSeat && !humanSeat.packed;
  const activeCount = seats.filter((s) => !s.empty && !s.packed).length;
  const myCallCost = humanSeat?.seen ? currentStake * 2 : currentStake;

  const handleSeeCards = () => {
    if (!humanSeat || humanSeat.seen || humanSeat.packed) return;
    soundFX.playClick();
    setSeats((prev) => prev.map((s) => (s.isHuman ? { ...s, seen: true } : s)));
  };

  const handlePack = () => {
    if (!isMyTurn) return;
    soundFX.playLoss();
    const nextSeats = seats.map((s) => (s.isHuman ? { ...s, packed: true } : s));
    setSeats(nextSeats);
    advanceTurn(nextSeats, pot, true);
  };

  const handleCall = (doubleStake: boolean) => {
    if (!isMyTurn || !humanSeat) return;
    const cost = doubleStake ? myCallCost * 2 : myCallCost;
    const avail = isPractice ? practiceBank : player.balance;
    if (avail < cost) {
      soundFX.playLoss();
      showToast('Not enough chips! Tap Add Cash or Pack.');
      return;
    }
    soundFX.playChip();
    throwPotCoins(humanAvatarRef.current, doubleStake ? 2 : 1, 0);
    if (doubleStake) setCurrentStake((s) => s * 2);
    if (isPractice) {
      setPracticeBank((b) => Math.max(0, b - cost));
    } else {
      onAdjustBalance(-cost, `Teen Patti ${humanSeat.seen ? 'Chaal' : 'Blind'}`, cost);
    }
    const nextPot = pot + cost;
    setPot(nextPot);
    const nextSeats = seats.map((s) =>
      s.isHuman
        ? { ...s, chips: Number(Math.max(0, s.chips - cost).toFixed(2)), lastBet: cost }
        : s
    );
    setSeats(nextSeats);
    advanceTurn(nextSeats, nextPot, true);
  };

  const handleShow = () => {
    if (!isMyTurn || !humanSeat) return;
    const cost = myCallCost;
    const avail = isPractice ? practiceBank : player.balance;
    if (avail >= cost) {
      if (isPractice) setPracticeBank((b) => Math.max(0, b - cost));
      else onAdjustBalance(-cost, 'Teen Patti Show', cost);
    }
    soundFX.playChip();
    throwPotCoins(humanAvatarRef.current, 2, 0);
    const nextPot = pot + cost;
    setPot(nextPot);
    resolveShowdown(seats, nextPot);
  };

  const handleTipDealer = () => {
    soundFX.playCoin();
    setTipAnim(true);
    for (let i = 0; i < 3; i++) {
      chipFlight.throwChip({
        fromEl: humanAvatarRef.current,
        toEl: dealerAnchorRef.current,
        sprite: '/assets/sprites/teenpatti/gold_coin.png',
        size: 24,
        delay: i * 70,
        duration: 460,
        persist: false,
        fadeOutOnLand: true,
        scatter: 0.14,
      });
    }
    showToast('Thank you for tipping the Dealer! ♥');
    window.setTimeout(() => setTipAnim(false), 1600);
  };

  // --- STAGE 1: EXACT ROOM SELECTOR SHEET (Screenshot 22-51-33) ---
  if (stage === 'selector') {
    const rows = modeTab === 'cash' ? CASH_TABLES : PRACTICE_TABLES;
    return (
      <div className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-[2px]">
        <div className="relative w-full sm:max-w-[420px] h-[72dvh] max-h-[85dvh] sm:h-[600px] bg-[#1b1f2c] sm:rounded-2xl overflow-hidden flex flex-col border-t-2 sm:border-2 border-slate-600/60 shadow-2xl select-none">
          {/* Top CASH / PRACTICE Tabs */}
          <div className="grid grid-cols-2 h-[54px] shrink-0">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setModeTab('cash');
              }}
              className={`flex items-center justify-center gap-2 font-black text-[15px] tracking-wide cursor-pointer transition ${
                modeTab === 'cash'
                  ? 'bg-[#5c84c2] text-white'
                  : 'bg-[#2a3147] text-slate-300/80'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white text-[#4870b0] flex items-center justify-center text-sm font-black">
                ₹
              </span>
              CASH
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setModeTab('practice');
              }}
              className={`flex items-center justify-center gap-2 font-black text-[15px] tracking-wide cursor-pointer transition ${
                modeTab === 'practice'
                  ? 'bg-[#5c84c2] text-white'
                  : 'bg-[#2a3147] text-slate-300/80'
              }`}
            >
              <span className="w-6 h-6 rounded-full border-2 border-dashed border-current flex items-center justify-center text-[10px]">
                ●
              </span>
              PRACTICE
            </button>
          </div>

          {/* Close X pill top-right */}
          <button
            type="button"
            onClick={onExit}
            aria-label="Close selector"
            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/40 text-white/80 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Sub-mode Pills: CLASSIC | JOKER */}
          <div className="flex items-center justify-center gap-6 py-3.5 px-4 bg-[#171b26] border-b border-slate-700/60">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setVariant('classic');
              }}
              className={`w-36 py-1.5 rounded-full text-[15px] font-black tracking-wide border-2 cursor-pointer transition ${
                variant === 'classic'
                  ? 'border-[#6f97d9] text-[#8eb4f0] bg-[#25324d]'
                  : 'border-slate-600 text-slate-400 bg-transparent'
              }`}
            >
              CLASSIC
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setVariant('joker');
              }}
              className={`w-36 py-1.5 rounded-full text-[15px] font-black tracking-wide border-2 cursor-pointer transition ${
                variant === 'joker'
                  ? 'border-[#6f97d9] text-[#8eb4f0] bg-[#25324d]'
                  : 'border-slate-600 text-slate-400 bg-transparent'
              }`}
            >
              JOKER
            </button>
          </div>

          {/* Table Column Headers */}
          <div className="grid grid-cols-[1.5fr_1fr_1fr_0.9fr] px-3 py-2 text-[12px] font-semibold text-slate-400 bg-[#181c28] border-b border-slate-700/50">
            <span className="pl-2">Name</span>
            <span className="text-center">MaxPlayers</span>
            <span className="text-center">Points Value</span>
            <span className="text-right pr-2">Entry</span>
          </div>

          {/* Table Rows */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/80">
            {rows.map((row, idx) => (
              <button
                key={row.id}
                type="button"
                onClick={() => joinTable(row.boot, row.entry, modeTab === 'practice')}
                className={`w-full grid grid-cols-[1.5fr_1fr_1fr_0.9fr] items-center px-3 py-3.5 text-left transition cursor-pointer hover:bg-[#29324a] active:bg-[#313d59] ${
                  idx % 2 === 0 ? 'bg-[#1a1f2e]' : 'bg-[#161a26]'
                }`}
              >
                <div>
                  <div className="text-[13px] font-bold text-white leading-tight">
                    teen patti {variant}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5 tabular-nums">
                    <Users className="w-3 h-3" />
                    <span>{row.players}</span>
                  </div>
                </div>
                <div className="flex items-center justify-center gap-1">
                  {[0, 1, 2, 3, 4].map((d) => (
                    <span key={d} className="w-2.5 h-2.5 rounded-full bg-green-500" />
                  ))}
                </div>
                <div className="text-center text-[13.5px] font-bold text-white tabular-nums">
                  {modeTab === 'cash' ? `₹${row.boot}` : row.boot}
                </div>
                <div className="text-right pr-1 text-[13.5px] font-bold text-white tabular-nums">
                  ≥ {modeTab === 'cash' ? `₹${row.entry}` : row.entry}
                </div>
              </button>
            ))}
          </div>

          {toast && (
            <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-full bg-black/90 border border-amber-300 text-[11px] font-bold text-amber-200 whitespace-nowrap shadow-xl">
              {toast}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- STAGE 2: EXACT CRIMSON VELVET TEEN PATTI TABLE ---
  const ticker = TICKER_MESSAGES[tickerIdx];
  const myEval = humanSeat ? evalHand(humanSeat.cards, jokerRank) : null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0d0e15]">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-[#1a1b24] flex flex-col overflow-hidden select-none sm:rounded-[22px] sm:border-2 sm:border-slate-700/70 shadow-2xl">
        {/* Top Bar */}
        <div className="relative z-30 flex items-center justify-between px-3 pt-2.5 pb-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setMenuOpen(true);
              }}
              className="w-9 h-9 rounded-full bg-white/5 border border-white/30 flex items-center justify-center text-white active:scale-90 transition cursor-pointer"
            >
              <List className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setGuideOpen(true);
              }}
              className="w-9 h-9 rounded-full bg-white/5 border border-white/30 flex items-center justify-center text-white active:scale-90 transition cursor-pointer"
            >
              <Lightbulb className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenLobbyModal('bonus_pot');
              }}
              className="relative cursor-pointer active:scale-95"
            >
              <span className="absolute -top-1 -right-1 px-1 rounded bg-red-600 text-[8px] font-black text-white">
                ₹{player.bonusPotAvailable.toFixed(2)}
              </span>
              <img
                src="/assets/sprites/promo_bonus.png"
                alt="Bonus"
                className="w-9 h-9 object-contain"
              />
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenLobbyModal('add_cash');
              }}
              className="cursor-pointer active:scale-95"
            >
              <img
                src="/assets/sprites/dvt/add_cash_coin.png"
                alt="Add Cash"
                className="w-9 h-9 object-contain"
              />
            </button>
          </div>
        </div>

        {/* Female Dealer + TIP Heart Button */}
        <div
          ref={dealerAnchorRef}
          className="relative z-20 shrink-0 flex items-end justify-center -mb-5 pt-0.5"
        >
          <img
            src="/assets/sprites/teenpatti/dealer.png"
            alt="Dealer"
            className="w-[82px] h-[90px] min-[380px]:w-[96px] min-[380px]:h-[106px] object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
          />
          <button
            type="button"
            onClick={handleTipDealer}
            className="absolute right-[26%] top-3 w-11 h-11 rounded-full bg-gradient-to-b from-rose-500 to-red-700 border-2 border-pink-300/70 shadow-[0_0_16px_rgba(244,63,94,0.8)] flex items-center justify-center text-[11px] font-black text-white active:scale-90 transition cursor-pointer"
          >
            TIP
          </button>

          {/* Flying Gold Coins on Tip */}
          {tipAnim && (
            <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 flex gap-1 animate-bounce">
              {[0, 1, 2].map((c) => (
                <img
                  key={c}
                  src="/assets/sprites/teenpatti/gold_coin.png"
                  alt=""
                  className="w-6 h-6 object-contain drop-shadow"
                />
              ))}
            </div>
          )}
        </div>

        {/* Ticker Ribbon right across top arch */}
        <div className="relative z-20 mx-5 mb-[-10px] rounded-full bg-black/75 border border-white/10 px-3 py-0.5 text-[10px] text-center truncate">
          <span className="text-sky-300 font-bold">📢 {ticker.vip}</span>{' '}
          <span className="text-amber-300 font-black">{ticker.amount}</span>{' '}
          <span className="text-rose-300">in {ticker.game}</span>
        </div>

        {/* Crimson Velvet Teen Patti Table */}
        <div className="relative flex-1 min-h-0 mx-2 my-1 rounded-[34px] bg-gradient-to-b from-[#9c090e] via-[#8b070c] to-[#690509] border-[8px] border-[#292d3a] shadow-[inset_0_0_32px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center overflow-visible">
          {/* Top Pot Pill */}
          <div className="absolute top-6 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-black/45 border border-red-400/25 flex items-center gap-2">
            <span className="w-4 h-4 rounded-full bg-white border-2 border-dashed border-red-600 inline-block" />
            <span className="text-[14px] font-black text-amber-300 tabular-nums">{pot}</span>
            {jokerRank !== null && (
              <span className="ml-1 px-1.5 py-0.2 rounded bg-amber-400 text-amber-950 text-[9px] font-black">
                JOKER: {RANK_TEXT(jokerRank)}
              </span>
            )}
          </div>

          {/* Center Watermark + Golden Coin Pile */}
          <div className="flex flex-col items-center justify-center">
            <span className="font-arcade text-[28px] text-[#6d0408]/80 tracking-widest mb-1">
              TEEN PATTI
            </span>
            <div ref={potAnchorRef} className="relative w-28 h-20 flex items-center justify-center">
              <img
                src="/assets/sprites/teenpatti/gold_coin.png"
                alt=""
                className="w-11 h-11 object-contain -mr-3 -mt-3 drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)]"
              />
              <img
                src="/assets/sprites/teenpatti/gold_coin.png"
                alt=""
                className="w-12 h-12 object-contain mt-3 drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)]"
              />
              <img
                src="/assets/sprites/teenpatti/gold_coin.png"
                alt=""
                className="w-11 h-11 object-contain -ml-3 -mt-2 drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)]"
              />
            </div>
          </div>

          {/* Boot Collection Banner */}
          {tablePhase === 'boot' && (
            <div className="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2 z-30 py-2 rounded-full bg-black/75 text-center text-[13px] font-bold text-white shadow-xl">
              Collecting boot amount of {bootAmt}
            </div>
          )}

          {/* 4 Opponent Seats (0=TopLeft, 1=BottomLeft, 2=TopRight Empty, 3=BottomRight) */}
          {seats.slice(0, 4).map((seat, idx) => {
            const posClass =
              idx === 0
                ? 'top-[22%] left-1.5'
                : idx === 1
                ? 'bottom-[14%] left-1.5'
                : idx === 2
                ? 'top-[22%] right-1.5'
                : 'bottom-[14%] right-1.5';
            const isLeft = idx === 0 || idx === 1;
            const isWinner = winnerId === seat.id;
            const isTurn = tablePhase === 'playing' && turnIdx === seat.id;

            if (seat.empty) {
              return (
                <div
                  key={seat.id}
                  className={`absolute ${posClass} w-14 h-14 rounded-full bg-black/25 border border-white/25 flex flex-col items-center justify-center text-white/45 text-[9px] font-bold`}
                >
                  <Users className="w-4 h-4 mb-0.5" />
                  Empty
                </div>
              );
            }

            return (
              <div
                key={seat.id}
                className={`absolute ${posClass} z-20 flex ${
                  isLeft ? 'flex-row' : 'flex-row-reverse'
                } items-center gap-1.5`}
              >
                {/* Avatar + Balance */}
                <div
                  ref={(el) => {
                    opponentRefs.current[seat.id] = el;
                  }}
                  className="relative flex flex-col items-center"
                >
                  {dealerIdx === seat.id && (
                    <span className="absolute -top-1 -right-1 z-20 w-5 h-5 rounded-full bg-slate-200 border border-slate-700 text-[10px] font-black text-slate-900 flex items-center justify-center shadow">
                      D
                    </span>
                  )}
                  <div
                    className={`relative w-13 h-13 rounded-full ${
                      isTurn ? 'ring-3 ring-lime-400' : ''
                    } ${seat.packed ? 'opacity-50 grayscale' : ''}`}
                  >
                    <img
                      src={seat.avatar}
                      alt={seat.name}
                      className="w-full h-full object-contain drop-shadow"
                    />
                    {isTurn && (
                      <span className="absolute inset-0 flex items-center justify-center text-[18px] font-black text-lime-300 drop-shadow-[0_2px_2px_#000]">
                        {turnTimer}
                      </span>
                    )}
                  </div>
                  <span className="px-1.5 py-0.2 rounded-full bg-black/65 text-[9.5px] font-black text-amber-200 tabular-nums mt-0.5">
                    {seat.chips}
                  </span>
                  {isWinner && (
                    <span className="absolute -top-5 text-[15px] font-black text-amber-300 drop-shadow-[0_2px_2px_#000] whitespace-nowrap">
                      +{winPayout}
                    </span>
                  )}
                </div>

                {/* Opponent 3 Cards */}
                <div className="relative flex flex-col items-center">
                  {seat.seen && !seat.packed && tablePhase === 'playing' && (
                    <span className="mb-0.5 px-1.5 py-0.2 rounded bg-white/80 text-[8px] font-black text-slate-900">
                      SEEN
                    </span>
                  )}
                  <div className="flex items-center">
                    {tablePhase === 'showdown' && !seat.packed
                      ? seat.cards.map((c, ci) => <FaceCard key={ci} card={c} />)
                      : [0, 1, 2].map((ci) => (
                          <img
                            key={ci}
                            src="/assets/sprites/teenpatti/blue_card_back.png"
                            alt=""
                            className={`w-[30px] h-[44px] rounded-[3px] -ml-3.5 first:ml-0 border border-white/80 shadow ${
                              seat.packed ? 'opacity-40' : ''
                            }`}
                          />
                        ))}
                  </div>
                  <span className="text-[9px] font-bold text-white/90 mt-0.5">
                    {seat.packed ? 'PACKED' : seat.seen ? `CHAAL ${seat.lastBet}` : `BLIND ${seat.lastBet}`}
                  </span>

                  {/* Winner Badge */}
                  {isWinner && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-arcade text-[16px] text-amber-300 drop-shadow-[0_2px_0_#7c2d12]">
                        WINNER
                      </span>
                      <span className="px-2 py-0.2 rounded-full bg-yellow-400 text-[9px] font-black text-amber-950 shadow">
                        {winnerLabel}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Human Seat + Cards + Action Bar */}
        <div className="relative z-20 shrink-0 px-3 pt-0.5 pb-2 flex flex-col items-center">
          {/* Human Avatar + PACKET bubble */}
          <div ref={humanAvatarRef} className="relative flex flex-col items-center">
            {humanSeat?.packed && (
              <span className="absolute -left-16 top-2 px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-[10px] font-bold text-slate-200">
                PACKET
              </span>
            )}
            {winnerId === 4 && (
              <span className="absolute -top-6 text-[18px] font-black text-amber-300 drop-shadow animate-bounce">
                WINNER +{winPayout} ({winnerLabel})
              </span>
            )}
            <div
              className={`relative w-14 h-14 rounded-full p-[2px] bg-gradient-to-b from-slate-200 to-slate-500 shadow-lg ${
                isMyTurn ? 'ring-3 ring-lime-400' : ''
              }`}
            >
              <img
                src="/assets/sprites/avatar.png"
                alt={player.playerName}
                className="w-full h-full rounded-full object-cover"
              />
              {isMyTurn && (
                <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-lime-500 text-slate-950 font-black text-xs flex items-center justify-center border border-white">
                  {turnTimer}
                </span>
              )}
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-slate-600 border border-white text-[10px] font-black text-white flex items-center justify-center">
                {player.vipLevel}
              </span>
            </div>
            <span className="mt-1 px-2.5 py-0.5 rounded-full bg-black/70 text-[11px] font-black text-amber-300 tabular-nums">
              {isPractice ? `🪙 ${practiceBank}` : `₹${player.balance.toFixed(2)}`}
            </span>
          </div>

          {/* Human 3 Cards + SEE overlay */}
          <div className="relative flex items-center justify-center mt-1.5">
            {humanSeat && (humanSeat.seen || tablePhase === 'showdown') ? (
              <div className="flex flex-col items-center">
                <div className="flex items-center">
                  {humanSeat.cards.map((c, i) => (
                    <FaceCard key={i} card={c} large dimmed={humanSeat.packed} />
                  ))}
                </div>
                {myEval && (
                  <div className="mt-1 w-28">
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden border border-slate-600">
                      <div
                        className="h-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400"
                        style={{ width: `${myEval.strengthPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSeeCards}
                className="relative flex items-center cursor-pointer active:scale-95 transition"
              >
                {[0, 1, 2].map((i) => (
                  <img
                    key={i}
                    src="/assets/sprites/teenpatti/blue_card_back.png"
                    alt="Card"
                    className="w-[46px] h-[64px] rounded-[4px] -ml-4 first:ml-0 border border-white/80 shadow-md"
                  />
                ))}
                <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 mx-auto w-20 py-0.5 rounded-full bg-black/70 border border-amber-300 text-[13px] font-black text-white tracking-wider">
                  SEE
                </span>
              </button>
            )}
          </div>

          {/* Action Buttons when it's Your Turn */}
          {isMyTurn && (
            <div className="mt-2 w-full flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={handlePack}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-slate-600 to-slate-800 border border-slate-400/50 text-xs font-black text-white active:scale-95 cursor-pointer"
              >
                PACK
              </button>
              <button
                type="button"
                onClick={() => handleCall(false)}
                className="px-4 py-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-700 border border-emerald-200/70 text-xs font-black text-white active:scale-95 cursor-pointer tabular-nums"
              >
                {humanSeat.seen ? 'CHAAL' : 'BLIND'} {myCallCost}
              </button>
              <button
                type="button"
                onClick={() => handleCall(true)}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 border border-yellow-100 text-xs font-black text-amber-950 active:scale-95 cursor-pointer tabular-nums"
              >
                2X ({myCallCost * 2})
              </button>
              {activeCount >= 2 && (
                <button
                  type="button"
                  onClick={handleShow}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-rose-500 to-red-700 border border-rose-200/70 text-xs font-black text-white active:scale-95 cursor-pointer"
                >
                  SHOW
                </button>
              )}
            </div>
          )}

          {/* Bottom Corner Icons (Jackpot, Chat, Spade) */}
          <div className="pointer-events-none absolute inset-x-3 bottom-2 flex items-end justify-between">
            <div className="pointer-events-auto flex flex-col items-start gap-1.5">
              <button
                type="button"
                onClick={() => setChatOpen((o) => !o)}
                className="w-9 h-9 rounded-full bg-slate-800/90 border border-slate-500/60 flex items-center justify-center text-white cursor-pointer active:scale-90"
              >
                <MessageCircle className="w-4 h-4" />
              </button>
              <img
                src="/assets/sprites/dvt/jackpot_badge.png"
                alt="Jackpot"
                className="w-11 h-11 object-contain"
              />
            </div>

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="pointer-events-auto w-9 h-9 rounded-full bg-slate-800/90 border border-slate-500/60 flex items-center justify-center text-white cursor-pointer active:scale-90 mb-2"
            >
              <Spade className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* GPU-accelerated requestAnimationFrame Chip/Coin Flight Layer */}
        <ChipFlightOverlay controller={chipFlight} className="z-[36]" />

        {/* Toast */}
        {toast && (
          <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-black/85 border border-amber-300/70 text-[11px] font-bold text-amber-200 whitespace-nowrap">
            {toast}
          </div>
        )}

        {/* Chat Popup */}
        {chatOpen && (
          <div className="absolute bottom-24 left-3 z-40 w-48 rounded-xl bg-slate-900/95 border border-slate-600 p-2 shadow-2xl space-y-1">
            {['Playing Blind!', 'Nice Chaal!', 'Show me!', 'Trail incoming!'].map((msg) => (
              <button
                key={msg}
                type="button"
                onClick={() => {
                  showToast(`You: ${msg}`);
                  setChatOpen(false);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[11px] text-white cursor-pointer"
              >
                {msg}
              </button>
            ))}
          </div>
        )}

        {/* Hand Rankings Guide Modal */}
        {guideOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
            onClick={() => setGuideOpen(false)}
          >
            <div
              className="w-full max-w-[330px] rounded-2xl bg-[#201622] border-2 border-amber-400/60 p-4 space-y-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-sm font-black text-amber-300">TEEN PATTI HAND RANKINGS</span>
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  className="text-white/70 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {[
                ['1. Trail (Set)', 'A♠ A♥ A♦ — Three of same rank'],
                ['2. Pure Sequence', 'A♠ K♠ Q♠ — Consecutive same suit'],
                ['3. Sequence', '10♥ 9♣ 8♦ — Consecutive mixed suits'],
                ['4. Color (Flush)', 'K♥ 8♥ 3♥ — Any 3 cards same suit'],
                ['5. Pair', 'Q♠ Q♦ 2♠ — Two cards of same rank'],
                ['6. High Card', 'Highest card wins'],
              ].map(([name, desc]) => (
                <div key={name} className="rounded-lg bg-white/5 px-3 py-1.5">
                  <div className="text-xs font-black text-amber-200">{name}</div>
                  <div className="text-[11px] text-slate-300">{desc}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Menu Drawer */}
        {menuOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/70 flex items-start justify-start p-3"
            onClick={() => setMenuOpen(false)}
          >
            <div
              className="w-52 rounded-2xl bg-[#1f2230] border border-slate-500/50 p-3 space-y-2 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-xs font-black text-amber-300">TEEN PATTI</span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="text-white/70 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={onToggleSound}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white/5 text-xs font-bold text-white cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  {player.soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  )}
                  Sound
                </span>
                <span>{player.soundEnabled ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setStage('selector');
                }}
                className="w-full py-2 rounded-lg bg-sky-600 text-xs font-black text-white cursor-pointer"
              >
                Switch Table
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onExit();
                }}
                className="w-full py-2 rounded-lg bg-red-600/90 text-xs font-black text-white cursor-pointer"
              >
                Back to Lobby
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
