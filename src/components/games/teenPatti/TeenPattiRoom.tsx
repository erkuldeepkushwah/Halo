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
import { formatGullakAmount } from '../../../utils/rewardsLogic';
import { soundFX } from '../../../utils/sound';
import { TICKER_MESSAGES, createRandomGameBotProfiles } from '../dragonTiger/dvtData';
import { Lucky3PattiModal, PlayerInfoModal } from '../dragonTiger/DvtSubModals';
import {
  ChipFlightOverlay,
  useChipFlightController,
} from '../shared/ChipFlightLayer';
import {
  BotPersonality,
  buildBotWinEmojiSends,
  Card,
  CelebratoryEmojiSend,
  decideBotAction,
  getInitialBotChips,
  Suit,
} from './botAI';

interface TeenPattiRoomProps {
  player: PlayerState;
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

interface SeatPlayer {
  id: number;
  name: string;
  avatar: string;
  chips: number;
  startingHandChips: number;
  handInvested: number;
  personality?: BotPersonality;
  cards: Card[];
  seen: boolean;
  packed: boolean;
  isHuman: boolean;
  empty?: boolean;
  lastBet: number;
  actionTag?: string;
}

interface FlyingEmojiParticle {
  id: string;
  emoji: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  delayMs: number;
  toSeatId: number;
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
  const [flyingEmojis, setFlyingEmojis] = useState<FlyingEmojiParticle[]>([]);
  const [receivedEmojis, setReceivedEmojis] = useState<Record<number, string>>({});
  const [winnerEmoji, setWinnerEmoji] = useState<{ seatId: number; emoji: string } | null>(null);

  const [tickerIdx, setTickerIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [jackpotOpen, setJackpotOpen] = useState(false);
  const [selectedBotSeatId, setSelectedBotSeatId] = useState<number | null>(null);
  const [magicFx, setMagicFx] = useState<{ icon: string; seatId: number; text: string } | null>(null);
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
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const practiceBankRef = useRef(practiceBank);
  practiceBankRef.current = practiceBank;
  const playerBalanceRef = useRef(player.balance);
  playerBalanceRef.current = player.balance;
  const turnTimerRef = useRef(turnTimer);
  turnTimerRef.current = turnTimer;

  const nextHandTimerRef = useRef<number | null>(null);
  const bootCoinsTimerRef = useRef<number | null>(null);
  const bootPhaseTimerRef = useRef<number | null>(null);
  const emojiTimerRef = useRef<number | null>(null);
  const botShowTimerRef = useRef<number | null>(null);

  // Persistent bot session bankrolls so bots smartly preserve stacks across hands
  const [botProfiles] = useState(() => createRandomGameBotProfiles(3));
  const botBankrollsRef = useRef<Record<number, number>>({});
  const botBootScaleRef = useRef<number | null>(null);

  const clearHandTimers = useCallback(() => {
    if (nextHandTimerRef.current !== null) {
      window.clearTimeout(nextHandTimerRef.current);
      nextHandTimerRef.current = null;
    }
    if (bootCoinsTimerRef.current !== null) {
      window.clearTimeout(bootCoinsTimerRef.current);
      bootCoinsTimerRef.current = null;
    }
    if (bootPhaseTimerRef.current !== null) {
      window.clearTimeout(bootPhaseTimerRef.current);
      bootPhaseTimerRef.current = null;
    }
    if (emojiTimerRef.current !== null) {
      window.clearTimeout(emojiTimerRef.current);
      emojiTimerRef.current = null;
    }
    if (botShowTimerRef.current !== null) {
      window.clearTimeout(botShowTimerRef.current);
      botShowTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearHandTimers();
    };
  }, [clearHandTimers]);

  const chipFlight = useChipFlightController();
  const tableShellRef = useRef<HTMLDivElement | null>(null);
  const humanAvatarRef = useRef<HTMLDivElement | null>(null);
  const potAnchorRef = useRef<HTMLDivElement | null>(null);
  const dealerAnchorRef = useRef<HTMLDivElement | null>(null);
  const opponentRefs = useRef<Record<number, HTMLButtonElement | null>>({});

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
          reactOnThrow: true,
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
      setFlyingEmojis([]);
      setReceivedEmojis({});
      setWinnerEmoji(null);

      // Initialize or carry forward realistic bot bankrolls scaled to table boot
      const botSpecs: Array<{
        id: number;
        name: string;
        avatar: string;
        personality: BotPersonality;
        cards: Card[];
      }> = [
        {
          id: 0,
          name: botProfiles[0].name,
          avatar: botProfiles[0].avatar,
          personality: 'cautious',
          cards: deck.slice(0, 3),
        },
        {
          id: 1,
          name: botProfiles[1].name,
          avatar: botProfiles[1].avatar,
          personality: 'balanced',
          cards: deck.slice(3, 6),
        },
        {
          id: 3,
          name: botProfiles[2].name,
          avatar: botProfiles[2].avatar,
          personality: 'bold',
          cards: deck.slice(6, 9),
        },
      ];

      if (botBootScaleRef.current !== bootVal) {
        botBootScaleRef.current = bootVal;
        botBankrollsRef.current = {};
      }

      const resolveBotStack = (id: number, personality: BotPersonality) => {
        const existing = botBankrollsRef.current[id];
        const stack =
          existing !== undefined && existing >= bootVal * 2
            ? existing
            : getInitialBotChips(bootVal, personality);
        const afterBoot = Number(Math.max(0, stack - bootVal).toFixed(2));
        botBankrollsRef.current[id] = afterBoot;
        return { starting: stack, afterBoot };
      };

      const arjunStack = resolveBotStack(0, 'cautious');
      const meeraStack = resolveBotStack(1, 'balanced');
      const rohanStack = resolveBotStack(3, 'bold');

      const initialSeats: SeatPlayer[] = [
        {
          ...botSpecs[0],
          chips: arjunStack.afterBoot,
          startingHandChips: arjunStack.starting,
          handInvested: bootVal,
          seen: false,
          packed: false,
          isHuman: false,
          lastBet: bootVal,
        },
        {
          ...botSpecs[1],
          chips: meeraStack.afterBoot,
          startingHandChips: meeraStack.starting,
          handInvested: bootVal,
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
          startingHandChips: 0,
          handInvested: 0,
          cards: [],
          seen: false,
          packed: true,
          isHuman: false,
          empty: true,
          lastBet: 0,
        },
        {
          ...botSpecs[2],
          chips: rohanStack.afterBoot,
          startingHandChips: rohanStack.starting,
          handInvested: bootVal,
          seen: false,
          packed: false,
          isHuman: false,
          lastBet: bootVal,
        },
        {
          id: 4,
          name: player.playerName,
          avatar: player.avatarUrl || '/assets/sprites/avatar.png',
          chips: Number(Math.max(0, currentHumanBal - bootVal).toFixed(2)),
          startingHandChips: currentHumanBal,
          handInvested: bootVal,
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
      clearHandTimers();
      bootCoinsTimerRef.current = window.setTimeout(() => {
        [0, 1, 3].forEach((seatId, idx) => {
          throwPotCoins(opponentRefs.current[seatId] ?? null, 1, idx * 65);
        });
        throwPotCoins(humanAvatarRef.current, 1, 200);
      }, 120);

      bootPhaseTimerRef.current = window.setTimeout(() => {
        setTablePhase('playing');
        setTurnIdx(4); // Human starts first for snappy interactive feel!
        turnTimerRef.current = 10;
        setTurnTimer(10);
      }, 1450);
    },
    [clearHandTimers, onAdjustBalance, player.playerName, player.avatarUrl, throwPotCoins, variant, botProfiles]
  );

  const joinTable = (boot: number, entry: number, practiceMode: boolean) => {
    if (!practiceMode && player.balance < entry) {
      soundFX.playLoss();
      showToast(`Need ≥ ₹${entry} for Cash! Try PRACTICE mode (80,000 free chips).`);
      return;
    }
    soundFX.playClick();
    bootRef.current = boot;
    isPracticeRef.current = practiceMode;
    stageRef.current = 'table';
    setBootAmt(boot);
    setIsPractice(practiceMode);
    setStage('table');
    const bal = practiceMode ? practiceBankRef.current : playerBalanceRef.current;
    startNewHand(boot, practiceMode, bal);
  };

  const launchBotCelebratoryEmojis = useCallback(
    (winnerSeat: SeatPlayer, activeSeats: SeatPlayer[]) => {
      const otherSeatIds = activeSeats
        .filter((s) => !s.empty && s.id !== winnerSeat.id)
        .map((s) => s.id);

      const sends: CelebratoryEmojiSend[] = buildBotWinEmojiSends({
        winnerSeatId: winnerSeat.id,
        winnerName: winnerSeat.name,
        otherSeatIds,
      });

      if (sends.length === 0) return;

      const primaryEmoji = sends[0].emoji;
      setWinnerEmoji({ seatId: winnerSeat.id, emoji: primaryEmoji });
      showToast(`${winnerSeat.name} won & sent ${sends.map((s) => s.emoji).join(' ')}!`);

      const shellRect = tableShellRef.current?.getBoundingClientRect();
      const fromEl = opponentRefs.current[winnerSeat.id];
      const fromRect = fromEl?.getBoundingClientRect();

      if (shellRect && fromRect) {
        const fromX = fromRect.left - shellRect.left + fromRect.width / 2;
        const fromY = fromRect.top - shellRect.top + fromRect.height / 2;

        const particles: FlyingEmojiParticle[] = [];
        sends.forEach((send) => {
          const targetEl =
            send.toSeatId === 4
              ? humanAvatarRef.current
              : opponentRefs.current[send.toSeatId];
          const targetRect = targetEl?.getBoundingClientRect();
          if (!targetRect) return;
          particles.push({
            id: `${send.id}-${Date.now()}`,
            emoji: send.emoji,
            fromX,
            fromY,
            toX: targetRect.left - shellRect.left + targetRect.width / 2,
            toY: targetRect.top - shellRect.top + targetRect.height / 2,
            delayMs: send.delayMs,
            toSeatId: send.toSeatId,
          });
        });

        setFlyingEmojis(particles);

        particles.forEach((p) => {
          window.setTimeout(() => {
            setReceivedEmojis((prev) => ({ ...prev, [p.toSeatId]: p.emoji }));
          }, p.delayMs + 580);
        });
      }
    },
    [showToast]
  );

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

      const updatedWinnerChips = Number((bestSeat.chips + netPot).toFixed(2));
      if (!bestSeat.isHuman) {
        botBankrollsRef.current[bestSeat.id] = updatedWinnerChips;
        // Winning bot sends celebratory emojis to all other players at the table!
        if (emojiTimerRef.current !== null) window.clearTimeout(emojiTimerRef.current);
        emojiTimerRef.current = window.setTimeout(() => {
          if (stageRef.current !== 'table') return;
          launchBotCelebratoryEmojis(bestSeat, activeSeats);
        }, 280);
      }

      setSeats((prev) =>
        prev.map((s) =>
          s.id === bestSeat.id ? { ...s, chips: updatedWinnerChips } : s
        )
      );

      if (bestSeat.isHuman) {
        if (isPracticeRef.current) {
          const nextPractice = Number((practiceBankRef.current + netPot).toFixed(2));
          practiceBankRef.current = nextPractice;
          setPracticeBank(nextPractice);
        } else {
          onAdjustBalance(netPot, `Teen Patti Win (${bestEval.label})`, 0);
        }
      }

      // Auto deal next hand after 4.4s (never inside a setState updater!)
      if (nextHandTimerRef.current !== null) window.clearTimeout(nextHandTimerRef.current);
      nextHandTimerRef.current = window.setTimeout(() => {
        if (stageRef.current !== 'table') return;
        const nextBal = isPracticeRef.current
          ? Math.max(5000, practiceBankRef.current)
          : playerBalanceRef.current;
        if (!isPracticeRef.current && nextBal < bootRef.current) {
          isPracticeRef.current = true;
          setIsPractice(true);
          startNewHand(10, true, 80000);
        } else {
          startNewHand(bootRef.current, isPracticeRef.current, nextBal);
        }
      }, 4400);
    },
    [
      chipFlight,
      jokerRank,
      launchBotCelebratoryEmojis,
      onAdjustBalance,
      startNewHand,
    ]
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
      turnTimerRef.current = 10;
      setTurnTimer(10);
    },
    [resolveShowdown, turnIdx]
  );

  // Smart Bot Turn AI & turn countdown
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
        const activeCountNow = currSeats.filter((s) => !s.empty && !s.packed).length;

        const decision = decideBotAction({
          botId: bot.id,
          botName: bot.name,
          chips: bot.chips,
          startingHandChips: bot.startingHandChips,
          handInvested: bot.handInvested,
          seen: bot.seen,
          personality: bot.personality || 'balanced',
          handEval: ev,
          currentStake: stakeRef.current,
          bootAmt: bootRef.current,
          activeCount: activeCountNow,
          roundsPlayed,
        });

        if (decision.action === 'pack') {
          soundFX.playClick();
          const nextSeats = currSeats.map((s) =>
            s.id === bot.id ? { ...s, packed: true, actionTag: 'PACK' } : s
          );
          setSeats(nextSeats);
          advanceTurn(nextSeats, potRef.current);
          return;
        }

        if (decision.action === 'show') {
          const pay = Math.min(bot.chips, decision.payAmount);
          const remainingChips = Number(Math.max(0, bot.chips - pay).toFixed(2));
          botBankrollsRef.current[bot.id] = remainingChips;
          soundFX.playChip();
          throwPotCoins(opponentRefs.current[bot.id] ?? null, 2, 0);
          const nextPot = Number((potRef.current + pay).toFixed(2));
          setPot(nextPot);
          const nextSeats = currSeats.map((s) =>
            s.id === bot.id
              ? {
                  ...s,
                  seen: true,
                  chips: remainingChips,
                  handInvested: s.handInvested + pay,
                  lastBet: pay,
                  actionTag: 'SHOW!',
                }
              : s
          );
          setSeats(nextSeats);
          showToast(`${bot.name} requested a Show! (${decision.reason})`);
          if (botShowTimerRef.current !== null) window.clearTimeout(botShowTimerRef.current);
          botShowTimerRef.current = window.setTimeout(() => {
            if (stageRef.current !== 'table') return;
            resolveShowdown(nextSeats, nextPot);
          }, 600);
          return;
        }

        const isRaise = decision.action === 'raise';
        if (isRaise) {
          setCurrentStake((st) => st * 2);
        }
        const pay = Math.min(bot.chips, decision.payAmount);
        const remainingChips = Number(Math.max(0, bot.chips - pay).toFixed(2));
        botBankrollsRef.current[bot.id] = remainingChips;

        soundFX.playChip();
        throwPotCoins(opponentRefs.current[bot.id] ?? null, isRaise || decision.shouldSee ? 2 : 1, 0);
        const nextPot = Number((potRef.current + pay).toFixed(2));
        setPot(nextPot);

        const nextSeats = currSeats.map((s) =>
          s.id === bot.id
            ? {
                ...s,
                seen: s.seen || decision.shouldSee,
                chips: remainingChips,
                handInvested: s.handInvested + pay,
                lastBet: pay,
                actionTag: isRaise ? '2X RAISE' : decision.shouldSee ? 'CHAAL' : 'BLIND',
              }
            : s
        );
        setSeats(nextSeats);
        advanceTurn(nextSeats, nextPot);
      }, 1150);
      return () => window.clearTimeout(botThink);
    }

    // Human turn countdown (read timer via ref so no side effects run inside setState updater)
    const timerInt = window.setInterval(() => {
      if (turnTimerRef.current <= 1) {
        turnTimerRef.current = 10;
        setTurnTimer(10);
        // Auto-pack on timeout
        const nextSeats = seatsRef.current.map((s) => (s.isHuman ? { ...s, packed: true } : s));
        setSeats(nextSeats);
        advanceTurn(nextSeats, potRef.current, true);
        return;
      }
      const nextTick = turnTimerRef.current - 1;
      turnTimerRef.current = nextTick;
      setTurnTimer(nextTick);
    }, 1000);
    return () => window.clearInterval(timerInt);
  }, [
    advanceTurn,
    jokerRank,
    resolveShowdown,
    roundsPlayed,
    showToast,
    stage,
    tablePhase,
    throwPotCoins,
    turnIdx,
  ]);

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
        reactOnThrow: true,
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

  const totalBonusValue = player.gullakBalance || 0;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0d0e15]">
      <div
        ref={tableShellRef}
        className="anim-game-enter relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-[#1a1b24] flex flex-col overflow-hidden select-none sm:rounded-[22px] sm:border-2 sm:border-slate-700/70 shadow-2xl"
      >
        {/* Top Bar */}
        <div className="relative z-30 flex items-center justify-between px-3 pt-2.5 pb-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setMenuOpen(true);
              }}
              aria-label="Open Teen Patti menu"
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
              aria-label="Hand rankings guide"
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
              aria-label="Open Bonus and Gullak"
              className="relative cursor-pointer active:scale-95"
            >
              <span className="absolute -top-1 -right-1 px-1 rounded bg-red-600 text-[8px] font-black text-white tabular-nums">
                ₹{formatGullakAmount(totalBonusValue)}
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
                {/* Avatar + Profile Click Trigger (bot balance hidden on table, shown live in profile popup) */}
                <button
                  ref={(el) => {
                    opponentRefs.current[seat.id] = el;
                  }}
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setSelectedBotSeatId(seat.id);
                  }}
                  aria-label={`View ${seat.name} profile`}
                  data-testid={`tp-seat-${seat.id}`}
                  className="relative flex flex-col items-center cursor-pointer active:scale-95 transition"
                >
                  {dealerIdx === seat.id && (
                    <span className="absolute -top-1 -right-1 z-20 w-5 h-5 rounded-full bg-slate-200 border border-slate-700 text-[10px] font-black text-slate-900 flex items-center justify-center shadow">
                      D
                    </span>
                  )}
                  {magicFx && magicFx.seatId === seat.id && (
                    <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 z-40 text-[26px] animate-bounce drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]">
                      {magicFx.icon}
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
                  <span className="mt-0.5 px-1.5 py-[0.5px] rounded-full bg-black/75 text-[8.5px] font-bold text-white/95 leading-tight">
                    {seat.name} · Bot
                  </span>
                  {isWinner && (
                    <span className="absolute -top-5 text-[15px] font-black text-amber-300 drop-shadow-[0_2px_2px_#000] whitespace-nowrap">
                      +{winPayout}
                    </span>
                  )}
                  {/* Winning Bot Celebratory Emoji Bubble */}
                  {winnerEmoji?.seatId === seat.id && (
                    <span
                      data-testid="bot-win-emoji"
                      className="anim-tp-emoji-pop absolute -top-13 left-1/2 z-40 px-2 py-0.5 rounded-full bg-amber-400/95 border border-white text-base shadow-lg"
                    >
                      {winnerEmoji.emoji}
                    </span>
                  )}
                  {/* Received Celebratory Emoji from Winning Bot */}
                  {receivedEmojis[seat.id] && (
                    <span className="anim-tp-emoji-pop absolute -top-8 left-1/2 z-40 text-xl drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                      {receivedEmojis[seat.id]}
                    </span>
                  )}
                </button>

                {/* Opponent 3 Cards */}
                <div className="relative flex flex-col items-center">
                  {seat.actionTag === 'SHOW!' && (
                    <span className="mb-0.5 px-1.5 py-0.5 rounded-full bg-rose-600 border border-amber-200 text-[8.5px] font-black text-white shadow animate-pulse">
                      SHOW!
                    </span>
                  )}
                  {seat.actionTag !== 'SHOW!' && seat.seen && !seat.packed && tablePhase === 'playing' && (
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
                    {seat.packed
                      ? 'PACKED'
                      : seat.actionTag === 'SHOW!'
                      ? `SHOW ${seat.lastBet}`
                      : seat.actionTag === '2X RAISE'
                      ? `2X ${seat.lastBet}`
                      : seat.seen
                      ? `CHAAL ${seat.lastBet}`
                      : `BLIND ${seat.lastBet}`}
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
          {/* Human Avatar + PACKET bubble + Received Winner Emoji */}
          <div ref={humanAvatarRef} className="relative flex flex-col items-center">
            {receivedEmojis[4] && (
              <span
                data-testid="human-received-emoji"
                className="anim-tp-emoji-pop absolute -top-9 left-[75%] z-40 px-2 py-0.5 rounded-full bg-black/80 border border-amber-300 text-lg shadow-xl"
              >
                {receivedEmojis[4]}
              </span>
            )}
            {humanSeat?.packed && (
              <span className="absolute -left-16 top-2 px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-[10px] font-bold text-slate-200">
                PACKED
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
                src={player.avatarUrl || '/assets/sprites/avatar.png'}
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
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setJackpotOpen(true);
                }}
                aria-label="Open Lucky 3Patti Jackpot"
                className="active:scale-90 transition cursor-pointer"
              >
                <img
                  src="/assets/sprites/dvt/jackpot_badge.png"
                  alt="Jackpot"
                  className="w-11 h-11 object-contain"
                />
              </button>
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

        {/* Flying Celebratory Emojis from Winning Bot to Other Players */}
        {flyingEmojis.map((p) => (
          <div
            key={p.id}
            style={
              {
                '--from-x': `${p.fromX - 14}px`,
                '--from-y': `${p.fromY - 14}px`,
                '--mid-x': `${(p.fromX + p.toX) / 2 - 14}px`,
                '--mid-y': `${Math.min(p.fromY, p.toY) - 42}px`,
                '--to-x': `${p.toX - 14}px`,
                '--to-y': `${p.toY - 14}px`,
                animationDelay: `${p.delayMs}ms`,
              } as React.CSSProperties
            }
            className="anim-tp-emoji-fly pointer-events-none absolute left-0 top-0 z-[48] text-2xl drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)]"
          >
            {p.emoji}
          </div>
        ))}

        {/* GPU-accelerated requestAnimationFrame Chip/Coin Flight Layer */}
        <ChipFlightOverlay controller={chipFlight} className="z-[36]" />

        {/* Toast */}
        {toast && (
          <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-black/85 border border-amber-300/70 text-[11px] font-bold text-amber-200 whitespace-nowrap max-w-[92%] truncate">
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
                  aria-label="Close guide"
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
                  aria-label="Close menu"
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
                  clearHandTimers();
                  stageRef.current = 'selector';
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
                  clearHandTimers();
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

        {/* Lucky 3Patti Jackpot Mini-Game */}
        {jackpotOpen && (
          <Lucky3PattiModal
            balance={player.balance}
            onAdjustBalance={onAdjustBalance}
            onClose={() => setJackpotOpen(false)}
            onOpenAddCash={() => {
              setJackpotOpen(false);
              onOpenLobbyModal('add_cash');
            }}
          />
        )}

        {/* Live Bot Player Profile Popup */}
        {selectedBotSeatId !== null && (() => {
          const targetSeat = seats.find((s) => s.id === selectedBotSeatId && !s.empty);
          if (!targetSeat) return null;
          const profileMeta =
            targetSeat.id === 0
              ? {
                  region: 'Maharashtra',
                  vip: 4,
                  ringClass: 'from-sky-300 via-blue-400 to-indigo-600',
                  badgeBg: 'bg-sky-600',
                }
              : targetSeat.id === 1
              ? {
                  region: 'Delhi',
                  vip: 6,
                  ringClass: 'from-amber-200 via-yellow-400 to-amber-600',
                  badgeBg: 'bg-amber-600',
                }
              : {
                  region: 'Gujarat',
                  vip: 7,
                  ringClass: 'from-rose-300 via-red-400 to-rose-700',
                  badgeBg: 'bg-rose-600',
                };
          return (
            <PlayerInfoModal
              target={{
                id: String(targetSeat.id),
                name: targetSeat.name,
                isBot: true,
                region: 'Simulated player',
                vip: botProfiles[targetSeat.id === 3 ? 2 : targetSeat.id]?.vip ?? profileMeta.vip,
                balance: targetSeat.chips,
                balanceDisplay: isPractice
                  ? `🪙 ${Math.round(targetSeat.chips).toLocaleString('en-IN')}`
                  : `₹ ${Math.round(targetSeat.chips).toLocaleString('en-IN')}`,
                sprite: targetSeat.avatar,
                ringClass: profileMeta.ringClass,
                badgeBg: profileMeta.badgeBg,
              }}
              onSendMagic={(icon, label, targetName, targetId) => {
                setMagicFx({ icon, seatId: Number(targetId), text: label });
                showToast(`Sent ${icon} ${label} to ${targetName}!`);
                window.setTimeout(() => setMagicFx(null), 2200);
              }}
              onClose={() => setSelectedBotSeatId(null)}
            />
          );
        })()}
      </div>
    </div>
  );
};
