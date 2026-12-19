import React, { useCallback, useEffect, useRef, useState } from 'react';
import { List, MessageCircle, Users, Volume2, VolumeX, X } from 'lucide-react';
import { ModalType, PlayerState } from '../../../types/app';
import { soundFX } from '../../../utils/sound';
import {
  ALL_CHIPS,
  CHIP_META,
  ChipDenom,
  DVT_SEATS,
  OnlinePlayerEntry,
  TICKER_MESSAGES,
  TableSeat,
  createInitialOnlinePlayers,
  currentPlayerEntry,
  createInitialSeatsFrom,
  createReplacementOnlinePlayer,
  createReplacementSeat,
  pickCrowdChip,
  pickSeatChip,
} from '../dragonTiger/dvtData';
import { Lucky3PattiModal, PlayerInfoModal, PlayersListModal } from '../dragonTiger/DvtSubModals';
import {
  ChipFlightOverlay,
  useChipFlightController,
} from '../shared/ChipFlightLayer';
import { runRafStepSequence } from '../shared/rafUtils';
import { useAndarBaharAudio } from './useAndarBaharAudio';

interface AndarBaharRoomProps {
  player: PlayerState;
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

type AbZone =
  | 'andar'
  | 'bahar'
  | 'r1_5'
  | 'r6_10'
  | 'r11_15'
  | 'r16_25'
  | 'r26_30'
  | 'r31_35'
  | 'r36_40'
  | 'r41p';

type Suit = '♠' | '♥' | '♦' | '♣';

interface PlayingCard {
  rank: number; // 1..13
  suit: Suit;
}

interface AbHistoryItem {
  winner: 'andar' | 'bahar';
  jokerRank: number;
  cardsDealt: number;
  rangeLabel: string;
}

const SIDE_BETS: Array<{
  id: AbZone;
  label: string;
  mult: number;
  min: number;
  max: number;
  defaultMissed?: number;
}> = [
  { id: 'r1_5', label: '1-5', mult: 3.5, min: 1, max: 5 },
  { id: 'r6_10', label: '6-10', mult: 4.5, min: 6, max: 10 },
  { id: 'r11_15', label: '11-15', mult: 5.5, min: 11, max: 15 },
  { id: 'r16_25', label: '16-25', mult: 4.5, min: 16, max: 25 },
  { id: 'r26_30', label: '26-30', mult: 15, min: 26, max: 30 },
  { id: 'r31_35', label: '31-35', mult: 25, min: 31, max: 35 },
  { id: 'r36_40', label: '36-40', mult: 50, min: 36, max: 40, defaultMissed: 60 },
  { id: 'r41p', label: '41or more', mult: 120, min: 41, max: 52, defaultMissed: 16 },
];

const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];
const RANK_TEXT = (r: number) =>
  r === 1 ? 'A' : r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : String(r);

function getRangeForCount(count: number): (typeof SIDE_BETS)[number] {
  return SIDE_BETS.find((b) => count >= b.min && count <= b.max) || SIDE_BETS[7];
}

function createEmptyBets(): Record<AbZone, number> {
  return {
    andar: 0,
    bahar: 0,
    r1_5: 0,
    r6_10: 0,
    r11_15: 0,
    r16_25: 0,
    r26_30: 0,
    r31_35: 0,
    r36_40: 0,
    r41p: 0,
  };
}

const INITIAL_HISTORY: AbHistoryItem[] = [
  { winner: 'bahar', jokerRank: 5, cardsDealt: 12, rangeLabel: '11-15' },
  { winner: 'andar', jokerRank: 9, cardsDealt: 8, rangeLabel: '6-10' },
  { winner: 'andar', jokerRank: 2, cardsDealt: 18, rangeLabel: '16-25' },
  { winner: 'bahar', jokerRank: 11, cardsDealt: 4, rangeLabel: '1-5' },
  { winner: 'bahar', jokerRank: 13, cardsDealt: 14, rangeLabel: '11-15' },
  { winner: 'andar', jokerRank: 7, cardsDealt: 11, rangeLabel: '11-15' },
  { winner: 'bahar', jokerRank: 9, cardsDealt: 8, rangeLabel: '6-10' },
  { winner: 'andar', jokerRank: 3, cardsDealt: 20, rangeLabel: '16-25' },
  { winner: 'bahar', jokerRank: 4, cardsDealt: 17, rangeLabel: '16-25' },
  { winner: 'andar', jokerRank: 13, cardsDealt: 20, rangeLabel: '16-25' },
];

const SEATS_AB: TableSeat[] = [
  { ...DVT_SEATS[0], name: 'Priyansh..', fullName: 'Priyansh Verma', vip: 6, balance: 3240 },
  { ...DVT_SEATS[1], name: 'Adnan Ra..', fullName: 'Adnan Raza', vip: 4, balance: 2890 },
  { ...DVT_SEATS[2], name: 'Samsing ..', fullName: 'Samsing Kumar', vip: 5, balance: 4120 },
  { ...DVT_SEATS[3], name: 'Rounak y..', fullName: 'Rounak Yadav', vip: 10, balance: 4650 },
  { ...DVT_SEATS[4], name: 'Mothrapa..', fullName: 'Mothrapal Patel', vip: 3, balance: 2340 },
  { ...DVT_SEATS[5], name: 'SHANKAR ..', fullName: 'Shankar Rao', vip: 4, balance: 3780 },
];

const MiniCard: React.FC<{ card: PlayingCard; highlight?: boolean; size?: 'sm' | 'lg' }> = ({
  card,
  highlight,
  size = 'sm',
}) => {
  const isRed = card.suit === '♥' || card.suit === '♦';
  const rText = RANK_TEXT(card.rank);

  if (size === 'lg') {
    return (
      <div
        className={`relative w-[56px] h-[74px] rounded-md bg-white border-2 ${
          highlight ? 'border-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.9)]' : 'border-slate-200'
        } shadow-lg flex flex-col justify-between p-1 select-none`}
      >
        <div
          className={`flex flex-col items-start leading-none font-black ${
            isRed ? 'text-red-600' : 'text-slate-900'
          }`}
        >
          <span className="text-[17px] tracking-tighter">{rText}</span>
          <span className="text-[12px] -mt-0.5">{card.suit}</span>
        </div>
        <div
          className={`self-center text-[26px] leading-none -mt-3 ${
            isRed ? 'text-red-600' : 'text-slate-900'
          }`}
        >
          {card.suit}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`animate-card-slide-in shrink-0 w-[26px] h-[38px] rounded-[3px] bg-white border ${
        highlight
          ? 'border-amber-400 ring-2 ring-amber-300 z-10 scale-105'
          : 'border-slate-300'
      } shadow flex flex-col items-start justify-start px-0.5 py-0.5 -ml-2 first:ml-0 select-none`}
    >
      <span
        className={`text-[11px] font-black leading-none ${
          isRed ? 'text-red-600' : 'text-slate-900'
        }`}
      >
        {rText}
      </span>
      <span
        className={`text-[10px] leading-none mt-0.5 ${
          isRed ? 'text-red-600' : 'text-slate-900'
        }`}
      >
        {card.suit}
      </span>
    </div>
  );
};

export const AndarBaharRoom: React.FC<AndarBaharRoomProps> = ({
  player,
  onExit,
  onAdjustBalance,
  onOpenLobbyModal,
  onToggleSound,
}) => {
  const [phase, setPhase] = useState<'betting' | 'dealing' | 'showdown'>('betting');
  useAndarBaharAudio(player.soundEnabled, player.musicEnabled, phase);
  const [timer, setTimer] = useState(12);
  const [jokerCard, setJokerCard] = useState<PlayingCard>({ rank: 10, suit: '♥' });
  const [andarCards, setAndarCards] = useState<PlayingCard[]>([]);
  const [baharCards, setBaharCards] = useState<PlayingCard[]>([]);
  const [winnerSide, setWinnerSide] = useState<'andar' | 'bahar' | null>(null);
  const [winningSideBet, setWinningSideBet] = useState<AbZone | null>(null);
  const [history, setHistory] = useState<AbHistoryItem[]>(INITIAL_HISTORY);
  const [missed36, setMissed36] = useState(60);
  const [missed41, setMissed41] = useState(16);

  const [trayChips, setTrayChips] = useState<ChipDenom[]>([1, 5, 10, 20]);
  const [selectedChip, setSelectedChip] = useState<ChipDenom>(1);
  const [myBets, setMyBets] = useState<Record<AbZone, number>>(createEmptyBets);
  const [lastMyBets, setLastMyBets] = useState<Record<AbZone, number>>(createEmptyBets);
  const [tableBets, setTableBets] = useState<Record<AbZone, number>>(createEmptyBets);
  const chipFlight = useChipFlightController();

  const [toast, setToast] = useState<string | null>(null);
  const [winBannerAmt, setWinBannerAmt] = useState<number | null>(null);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [trendOpen, setTrendOpen] = useState(false);
  const [playersOpen, setPlayersOpen] = useState(false);
  const [chipSettingsOpen, setChipSettingsOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [jackpotOpen, setJackpotOpen] = useState(false);
  const [seats, setSeats] = useState<TableSeat[]>(() => createInitialSeatsFrom(SEATS_AB));
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerEntry[]>(() =>
    createInitialOnlinePlayers(new Set(seats.map(s => s.name)))
  );
  const [seatWinFloats, setSeatWinFloats] = useState<Record<string, number>>({});
  const [otherWinFloat, setOtherWinFloat] = useState<number | null>(null);
  const [otherThrowPulse, setOtherThrowPulse] = useState<boolean>(false);
  const [justJoinedSeats, setJustJoinedSeats] = useState<Record<string, boolean>>({});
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

  const myBetsRef = useRef(myBets);
  myBetsRef.current = myBets;
  const jokerRef = useRef(jokerCard);
  jokerRef.current = jokerCard;
  const timerRef = useRef(timer);
  timerRef.current = timer;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const seatsRef = useRef<TableSeat[]>(seats);
  const onlinePlayersRef = useRef<OnlinePlayerEntry[]>(onlinePlayers);
  const seatBetsRef = useRef<Record<string, Record<AbZone, number>>>({});
  const selfTotalWonRef = useRef(0);
  const seatTotalWonRef = useRef<Record<string, number>>({});
  const cancelDealRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(true);

  const playerAvatarRef = useRef<HTMLDivElement | null>(null);
  const onlineBtnRef = useRef<HTMLButtonElement | null>(null);
  const jokerAnchorRef = useRef<HTMLDivElement | null>(null);
  const seatRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const zoneRefs = useRef<Record<AbZone, HTMLButtonElement | null>>({
    andar: null,
    bahar: null,
    r1_5: null,
    r6_10: null,
    r11_15: null,
    r16_25: null,
    r26_30: null,
    r31_35: null,
    r36_40: null,
    r41p: null,
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2200);
  }, []);

  // Ticker rotation
  useEffect(() => {
    const t = window.setInterval(() => {
      setTickerIdx((i) => (i + 1) % TICKER_MESSAGES.length);
    }, 4500);
    return () => window.clearInterval(t);
  }, []);

  const throwTableChip = useCallback(
    (
      zone: AbZone,
      denom: ChipDenom,
      fromEl: HTMLElement | null,
      owner: 'self' | 'seat' | 'online' = 'self',
      delay = 0
    ) => {
      const isMain = zone === 'andar' || zone === 'bahar';
      chipFlight.throwChip({
        fromEl,
        toEl: zoneRefs.current[zone],
        sprite: CHIP_META[denom]?.sprite,
        value: denom,
        size: isMain ? 22 : 18,
        delay,
        zoneKey: zone,
        maxZoneChips: isMain ? 16 : 8,
        scatter: isMain ? 0.3 : 0.24,
        owner,
        reactOnThrow: owner === 'self' || owner === 'seat',
      });
    },
    [chipFlight]
  );

  // Run the card dealing sequence
  const startDealing = useCallback(() => {
    setPhase('dealing');
    setAndarCards([]);
    setBaharCards([]);
    setWinnerSide(null);
    setWinningSideBet(null);

    const joker = jokerRef.current;
    // Build shuffled deck excluding joker card
    const deck: PlayingCard[] = [];
    for (let r = 1; r <= 13; r++) {
      for (const s of SUITS) {
        if (r === joker.rank && s === joker.suit) continue;
        deck.push({ rank: r, suit: s });
      }
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    // Decide cards dealt sequentially alternating Andar/Bahar until rank matches joker
    const sequence: Array<{ side: 'andar' | 'bahar'; card: PlayingCard }> = [];
    let matchSide: 'andar' | 'bahar' = 'andar';
    for (let idx = 0; idx < deck.length; idx++) {
      const side: 'andar' | 'bahar' = idx % 2 === 0 ? 'andar' : 'bahar';
      const card = deck[idx];
      sequence.push({ side, card });
      if (card.rank === joker.rank) {
        matchSide = side;
        break;
      }
    }

    const stepMs = sequence.length > 22 ? 120 : 185;
    if (cancelDealRef.current) cancelDealRef.current();

    cancelDealRef.current = runRafStepSequence(
      sequence.length,
      (idx) => (idx === 0 ? 320 : stepMs),
      (idx) => {
        if (!mountedRef.current) return;
        const item = sequence[idx];
        soundFX.playClick();
        if (item.side === 'andar') {
          setAndarCards((prev) => [...prev, item.card]);
        } else {
          setBaharCards((prev) => [...prev, item.card]);
        }
      },
      () => {
        if (!mountedRef.current) return;
        const totalDealt = sequence.length;
        const rangeInfo = getRangeForCount(totalDealt);
        setWinnerSide(matchSide);
        setWinningSideBet(rangeInfo.id);
        setPhase('showdown');
        setTimer(4);
        soundFX.playWin();

        setMissed36((m) => (rangeInfo.id === 'r36_40' ? 0 : m + 1));
        setMissed41((m) => (rangeInfo.id === 'r41p' ? 0 : m + 1));

        setHistory((prev) => [
          ...prev.slice(-29),
          {
            winner: matchSide,
            jokerRank: joker.rank,
            cardsDealt: totalDealt,
            rangeLabel: rangeInfo.label,
          },
        ]);

        // Sweep losing zone chips smoothly to center joker/dealer & winning chips back to winners
        const winZones: AbZone[] = [matchSide, rangeInfo.id];
        chipFlight.sweepChips({
          excludeZoneKeys: winZones,
          toEl: jokerAnchorRef.current,
          duration: 440,
          maxAnimated: 22,
        });

        const calcAbPayout = (bets?: Record<AbZone, number>): number => {
          if (!bets) return 0;
          let pay = 0;
          if (matchSide === 'andar' && bets.andar > 0) pay += bets.andar * 1.9;
          if (matchSide === 'bahar' && bets.bahar > 0) pay += bets.bahar * 2;
          if (bets[rangeInfo.id] > 0) pay += bets[rangeInfo.id] * rangeInfo.mult;
          return Math.round(pay);
        };

        const nextSeatWins: Record<string, number> = {};
        let anySeatWon = false;
        seatsRef.current.forEach((seat, sIdx) => {
          const winPay = calcAbPayout(seatBetsRef.current[seat.id]);
          if (winPay > 0) {
            seat.balance += winPay;
            seatTotalWonRef.current[seat.id] = (seatTotalWonRef.current[seat.id] ?? 0) + winPay;
            nextSeatWins[seat.id] = winPay;
            anySeatWon = true;
            chipFlight.throwChip({
              fromEl: zoneRefs.current[matchSide],
              toEl: seatRefs.current[seat.id] ?? null,
              value: winPay >= 500 ? 500 : winPay >= 100 ? 100 : 20,
              size: 20,
              delay: 140 + sIdx * 35,
              persist: false,
              fadeOutOnLand: true,
              duration: 460,
            });
          }
        });
        if (anySeatWon) {
          setSeats(seatsRef.current.map((s) => ({ ...s })));
        }
        setSeatWinFloats(nextSeatWins);

        let totalOnlineWin = 0;
        onlinePlayersRef.current.forEach((op) => {
          const winPay = calcAbPayout(seatBetsRef.current[op.id]);
          if (winPay > 0) {
            op.balance += winPay;
            op.totalWon = (op.totalWon ?? 0) + winPay;
            op.lastWin = winPay;
            totalOnlineWin += winPay;
          } else {
            op.lastWin = 0;
          }
        });
        setOnlinePlayers(onlinePlayersRef.current.map((p) => ({ ...p })));

        const crowdWin = calcAbPayout(seatBetsRef.current.other);
        const totalOtherWin = totalOnlineWin + crowdWin;
        if (totalOtherWin > 0) {
          setOtherWinFloat(totalOtherWin);
        }

        const bets = myBetsRef.current;
        const totalWagered = Object.values(bets).reduce((a, b) => a + b, 0);
        let playerWon = false;
        if (totalWagered > 0) {
          setLastMyBets({ ...bets });
          let payout = 0;
          if (matchSide === 'andar' && bets.andar > 0) payout += bets.andar * 1.9;
          if (matchSide === 'bahar' && bets.bahar > 0) payout += bets.bahar * 2;
          if (bets[rangeInfo.id] > 0) payout += bets[rangeInfo.id] * rangeInfo.mult;

          if (payout > 0) {
            playerWon = true;
            const rounded = Number(payout.toFixed(2));
            setWinBannerAmt(rounded);
            selfTotalWonRef.current += rounded;
            onAdjustBalance(rounded, `Andar & Bahar Win (${matchSide.toUpperCase()})`, 0);
            chipFlight.throwBurst(
              rounded,
              {
                fromEl: zoneRefs.current[bets[matchSide] > 0 ? matchSide : rangeInfo.id],
                toEl: playerAvatarRef.current,
                size: 22,
                persist: false,
                fadeOutOnLand: true,
                duration: 480,
                scatter: 0.08,
              },
              4,
              45
            );
            window.setTimeout(() => setWinBannerAmt(null), 2800);
          }
        }

        window.setTimeout(() => {
          if (!mountedRef.current) return;
          chipFlight.sweepChips({
            zoneKeys: winZones,
            toEl: playerWon ? playerAvatarRef.current : onlineBtnRef.current,
            duration: 460,
            maxAnimated: 20,
          });
        }, 280);
      }
    );
  }, [chipFlight, onAdjustBalance]);

  // Main round loop timer
  useEffect(() => {
    if (phase === 'dealing') return;
    const interval = window.setInterval(() => {
      setTimer((prev) => {
        if (prev <= 1) {
          if (phase === 'betting') {
            startDealing();
            return 0;
          } else {
            // Start new betting round & replace any busted (< 1 balance) players
            const newRank = Math.floor(Math.random() * 13) + 1;
            const newSuit = SUITS[Math.floor(Math.random() * 4)];
            setJokerCard({ rank: newRank, suit: newSuit });
            setAndarCards([]);
            setBaharCards([]);
            setWinnerSide(null);
            setWinningSideBet(null);
            setMyBets(createEmptyBets());
            setTableBets(createEmptyBets());
            chipFlight.clearAll();
            seatBetsRef.current = {};
            setSeatWinFloats({});
            setOtherWinFloat(null);

            const activeNames = new Set([
              ...seatsRef.current.map((s) => s.name),
              ...onlinePlayersRef.current.map((p) => p.name),
            ]);
            const exitedNames: string[] = [];
            const joinedSeats: TableSeat[] = [];

            seatsRef.current = seatsRef.current.map((seat) => {
              if (seat.balance < 1) {
                exitedNames.push(seat.name);
                activeNames.delete(seat.name);
                seatTotalWonRef.current[seat.id] = 0;
                const replacement = createReplacementSeat(seat, activeNames);
                activeNames.add(replacement.name);
                joinedSeats.push(replacement);
                return replacement;
              }
              return seat;
            });

            const exitedOnline: string[] = [];
            const joinedOnline: OnlinePlayerEntry[] = [];
            onlinePlayersRef.current = onlinePlayersRef.current.map((op) => {
              if (op.balance < 1) {
                exitedOnline.push(op.name);
                activeNames.delete(op.name);
                const replacement = createReplacementOnlinePlayer(activeNames);
                activeNames.add(replacement.name);
                joinedOnline.push(replacement);
                return replacement;
              }
              return op;
            });

            if (joinedSeats.length > 0) {
              setSeats(seatsRef.current.map((s) => ({ ...s })));
              const joinedMap: Record<string, boolean> = {};
              joinedSeats.forEach((p) => {
                joinedMap[p.id] = true;
              });
              setJustJoinedSeats(joinedMap);
              window.setTimeout(() => {
                if (mountedRef.current) setJustJoinedSeats({});
              }, 2600);
              const newest = joinedSeats[0];
              showToast(`${exitedNames[0]} exited · ${newest.fullName} joined (₹${newest.balance})`);
            }
            if (joinedOnline.length > 0) {
              setOnlinePlayers(onlinePlayersRef.current.map((p) => ({ ...p })));
              if (joinedSeats.length === 0) {
                const newestOp = joinedOnline[0];
                showToast(`${exitedOnline[0]} exited · ${newestOp.name} joined (₹${newestOp.balance})`);
              }
            }

            setPhase('betting');
            return 12;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [chipFlight, phase, startDealing, showToast]);

  // Cleanup deal rAF on unmount
  useEffect(() => {
    return () => {
      if (cancelDealRef.current) cancelDealRef.current();
    };
  }, []);

  // All 6 Seated Players + Online Players (2000-5000 balance) continuously betting every round
  useEffect(() => {
    if (phase !== 'betting') return;
    const zones: AbZone[] = [
      'andar',
      'andar',
      'andar',
      'bahar',
      'bahar',
      'bahar',
      'r1_5',
      'r6_10',
      'r11_15',
      'r16_25',
      'r26_30',
      'r31_35',
      'r36_40',
      'r41p',
    ];
    const t = window.setInterval(() => {
      if (phaseRef.current !== 'betting' || timerRef.current <= 1) return;

      const burst = 2 + Math.floor(Math.random() * 2);
      const delta = createEmptyBets();
      let seatsChanged = false;
      let onlineChanged = false;
      let otherThrew = false;

      const activeSeats = seatsRef.current.filter((s) => s.balance >= 1);
      const activeOnline = onlinePlayersRef.current.filter((p) => p.balance >= 1);
      const sumBets = (rec?: Record<AbZone, number>) =>
        rec ? Object.values(rec).reduce((a, b) => a + b, 0) : 0;

      for (let i = 0; i < burst; i++) {
        const unbetSeats = activeSeats.filter((s) => sumBets(seatBetsRef.current[s.id]) === 0);
        const unbetOnline = activeOnline.filter((p) => sumBets(seatBetsRef.current[p.id]) === 0);

        let targetType: 'seat' | 'online' | 'crowd' = 'crowd';
        if (unbetSeats.length > 0 && (unbetOnline.length === 0 || i % 2 === 0)) {
          targetType = 'seat';
        } else if (unbetOnline.length > 0) {
          targetType = 'online';
        } else if (activeSeats.length > 0 && (activeOnline.length === 0 || Math.random() < 0.55)) {
          targetType = 'seat';
        } else if (activeOnline.length > 0) {
          targetType = 'online';
        }

        const z = zones[Math.floor(Math.random() * zones.length)];

        if (targetType === 'seat') {
          const seat =
            unbetSeats.length > 0
              ? unbetSeats[Math.floor(Math.random() * unbetSeats.length)]
              : activeSeats[Math.floor(Math.random() * activeSeats.length)];
          if (seat && seat.balance >= 1) {
            const d = pickSeatChip(seat.balance);
            if (d !== 0) {
              seat.balance = Math.max(0, seat.balance - d);
              seatsChanged = true;
              if (!seatBetsRef.current[seat.id]) {
                seatBetsRef.current[seat.id] = createEmptyBets();
              }
              seatBetsRef.current[seat.id][z] += d;
              delta[z] += d;
              throwTableChip(z, d, seatRefs.current[seat.id] ?? null, 'seat', i * 75);
              continue;
            }
          }
        }

        if (targetType === 'online') {
          const op =
            unbetOnline.length > 0
              ? unbetOnline[Math.floor(Math.random() * unbetOnline.length)]
              : activeOnline[Math.floor(Math.random() * activeOnline.length)];
          if (op && op.balance >= 1) {
            const d = pickSeatChip(op.balance);
            if (d !== 0) {
              op.balance = Math.max(0, op.balance - d);
              onlineChanged = true;
              otherThrew = true;
              if (!seatBetsRef.current[op.id]) {
                seatBetsRef.current[op.id] = createEmptyBets();
              }
              seatBetsRef.current[op.id][z] += d;
              delta[z] += d;
              throwTableChip(z, d, onlineBtnRef.current, 'online', i * 75);
              continue;
            }
          }
        }

        const d = pickCrowdChip(z !== 'andar' && z !== 'bahar');
        otherThrew = true;
        if (!seatBetsRef.current.other) {
          seatBetsRef.current.other = createEmptyBets();
        }
        seatBetsRef.current.other[z] += d;
        delta[z] += d;
        throwTableChip(z, d, onlineBtnRef.current, 'online', i * 75);
      }

      if (seatsChanged) {
        setSeats(seatsRef.current.map((s) => ({ ...s })));
      }
      if (onlineChanged) {
        setOnlinePlayers(onlinePlayersRef.current.map((p) => ({ ...p })));
      }
      if (otherThrew) {
        setOtherThrowPulse(true);
        window.setTimeout(() => {
          if (mountedRef.current) setOtherThrowPulse(false);
        }, 250);
      }
      setTableBets((prev) => {
        const next = { ...prev };
        (Object.keys(delta) as AbZone[]).forEach((k) => {
          next[k] += delta[k];
        });
        return next;
      });
    }, 450);
    return () => window.clearInterval(t);
  }, [phase, throwTableChip]);

  const placeBet = (zone: AbZone) => {
    if (phase !== 'betting') {
      showToast('Wait for Bet Time!');
      return;
    }
    if (player.balance < selectedChip) {
      soundFX.playLoss();
      showToast('Insufficient balance! Tap Add Cash.');
      return;
    }
    soundFX.playChip();
    onAdjustBalance(-selectedChip, `Andar & Bahar Bet (${zone})`, selectedChip);
    setMyBets((prev) => ({ ...prev, [zone]: prev[zone] + selectedChip }));
    setTableBets((prev) => ({ ...prev, [zone]: prev[zone] + selectedChip }));
    throwTableChip(zone, selectedChip, playerAvatarRef.current, 'self', 0);
  };

  const handleRebet = () => {
    if (phase !== 'betting') return;
    const total = Object.values(lastMyBets).reduce((a, b) => a + b, 0);
    if (total <= 0) {
      showToast('No previous round bet to repeat.');
      return;
    }
    if (player.balance < total) {
      soundFX.playLoss();
      showToast('Insufficient balance for Rebet.');
      return;
    }
    soundFX.playChip();
    onAdjustBalance(-total, 'Andar & Bahar Rebet', total);
    let stagger = 0;
    (Object.keys(lastMyBets) as AbZone[]).forEach((k) => {
      if (lastMyBets[k] > 0) {
        throwTableChip(k, selectedChip, playerAvatarRef.current, 'self', stagger);
        stagger += 55;
      }
    });
    setMyBets((prev) => {
      const next = { ...prev };
      (Object.keys(lastMyBets) as AbZone[]).forEach((k) => {
        if (lastMyBets[k] > 0) next[k] += lastMyBets[k];
      });
      return next;
    });
    setTableBets((prev) => {
      const next = { ...prev };
      (Object.keys(lastMyBets) as AbZone[]).forEach((k) => {
        next[k] += lastMyBets[k];
      });
      return next;
    });
  };

  // Compute Andar vs Bahar trend percentages
  const andarCount = history.filter((h) => h.winner === 'andar').length;
  const andarPct = Math.round((andarCount / Math.max(1, history.length)) * 100);
  const baharPct = 100 - andarPct;

  // Build Big Road columns for top-left matrix
  const roadCols: Array<Array<'andar' | 'bahar'>> = [];
  history.forEach((h) => {
    const lastCol = roadCols[roadCols.length - 1];
    if (!lastCol || lastCol[0] !== h.winner || lastCol.length >= 5) {
      roadCols.push([h.winner]);
    } else {
      lastCol.push(h.winner);
    }
  });
  const displayCols = roadCols.slice(-14);

  const totalDealtCards = andarCards.length + baharCards.length;
  const ticker = TICKER_MESSAGES[tickerIdx];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0c0d14]">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-[#1a1b24] flex flex-col overflow-hidden select-none sm:rounded-[22px] sm:border-2 sm:border-slate-700/70 shadow-2xl">
        {/* Top Bar */}
        <div className="relative z-20 flex items-center justify-between px-3 pt-2.5 pb-1">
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

          {/* Center Dark-Gold Timer Circle */}
          <div className="flex flex-col items-center">
            <div className="w-11 h-11 rounded-full bg-gradient-to-b from-[#f5ce5b] via-[#b8861e] to-[#4f3409] p-[2.5px] shadow-[0_0_12px_rgba(245,206,91,0.45)]">
              <div className="w-full h-full rounded-full bg-gradient-to-b from-[#3d3012] to-[#120d05] flex items-center justify-center">
                <span className="text-[19px] font-black text-[#ffe46b] tabular-nums">
                  {phase === 'dealing' ? totalDealtCards : timer}
                </span>
              </div>
            </div>
            <span className="text-[10px] font-bold text-amber-200/90 mt-0.5 tracking-wide">
              {phase === 'betting'
                ? 'Bet Time...'
                : phase === 'dealing'
                ? 'Dealing...'
                : 'Waiting...'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenLobbyModal('bonus_pot');
              }}
              className="relative flex flex-col items-center cursor-pointer active:scale-95"
            >
              <span className="absolute -top-1.5 -right-1 px-1 py-0.2 rounded bg-red-600 text-[8px] font-black text-white">
                ₹{(player.gullakBalance || 0).toFixed(2)}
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
              className="relative flex flex-col items-center cursor-pointer active:scale-95"
            >
              <img
                src="/assets/sprites/dvt/add_cash_coin.png"
                alt="Add Cash"
                className="w-9 h-9 object-contain"
              />
            </button>
          </div>
        </div>

        {/* Top Road Matrix + 6 Recent Joker Pills */}
        <div className="px-2 pt-1 pb-1.5 bg-[#2a0c0e] border-y border-amber-900/60 flex items-center gap-1.5">
          {/* Left 5x14 Ring Road */}
          <div
            onClick={() => setTrendOpen(true)}
            className="flex-1 grid grid-cols-14 gap-[1px] bg-[#3a1618] p-[2px] rounded border border-red-900/70 cursor-pointer"
          >
            {Array.from({ length: 14 }).map((_, colIdx) => {
              const col = displayCols[colIdx] || [];
              return (
                <div key={colIdx} className="flex flex-col gap-[1px]">
                  {Array.from({ length: 5 }).map((__, rowIdx) => {
                    const cell = col[rowIdx];
                    return (
                      <div
                        key={rowIdx}
                        className="w-full aspect-square bg-[#180708] flex items-center justify-center"
                      >
                        {cell && (
                          <span
                            className={`w-[78%] h-[78%] rounded-full border-[1.8px] ${
                              cell === 'andar' ? 'border-sky-400' : 'border-orange-500'
                            }`}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Right 6 Recent Joker Cards + Range */}
          <div
            onClick={() => setTrendOpen(true)}
            className="flex items-center gap-1 cursor-pointer shrink-0"
          >
            {history.slice(-6).map((item, idx) => {
              const isLast = idx === 5;
              return (
                <div key={idx} className="relative flex flex-col items-center">
                  {isLast && (
                    <span className="absolute -top-2.5 px-1 rounded bg-red-600 text-[7px] font-black text-white leading-tight">
                      NEW
                    </span>
                  )}
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black text-white shadow ${
                      isLast
                        ? 'bg-[#6b1518] border-[1.5px] border-amber-300'
                        : 'bg-[#7b1d1e] border border-red-400/40'
                    }`}
                  >
                    {RANK_TEXT(item.jokerRank)}
                  </div>
                  <span className="text-[7px] text-rose-200/80 font-bold mt-0.5 tabular-nums">
                    {item.rangeLabel}
                  </span>
                </div>
              );
            })}
            <span className="text-white/80 text-xs font-black pl-0.5">◀</span>
          </div>
        </div>

        {/* Two Horizontal Card Dealing Trays (Top Blue = Andar, Bottom Red = Bahar) */}
        <div className="relative shrink-0 px-2 py-1 space-y-1 bg-[#1e0b0d]">
          {/* Andar Blue Tray */}
          <div
            className={`relative h-[clamp(34px,5.5dvh,44px)] rounded-md bg-gradient-to-r from-[#135c9c] via-[#1c72be] to-[#135c9c] border ${
              winnerSide === 'andar'
                ? 'border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.9)]'
                : 'border-sky-400/35'
            } flex items-center px-2 overflow-hidden`}
          >
            <div className="flex items-center overflow-hidden">
              {andarCards.slice(-13).map((c, i) => (
                <MiniCard
                  key={i}
                  card={c}
                  highlight={winnerSide === 'andar' && i === andarCards.slice(-13).length - 1}
                />
              ))}
            </div>
          </div>

          {/* Floating Ticker Overlay */}
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-[86%] rounded-full bg-black/70 px-3 py-0.5 text-[10px] text-center truncate border border-white/10">
            <span className="text-sky-300 font-bold">📢 {ticker.vip}</span>{' '}
            <span className="text-amber-300 font-black">{ticker.amount}</span>{' '}
            <span className="text-rose-300">in {ticker.game}</span>
          </div>

          {/* Bahar Red Tray */}
          <div
            className={`relative h-[clamp(34px,5.5dvh,44px)] rounded-md bg-gradient-to-r from-[#6e1210] via-[#8f1a16] to-[#6e1210] border ${
              winnerSide === 'bahar'
                ? 'border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.9)]'
                : 'border-red-400/35'
            } flex items-center px-2 overflow-hidden`}
          >
            <div className="flex items-center overflow-hidden">
              {baharCards.slice(-13).map((c, i) => (
                <MiniCard
                  key={i}
                  card={c}
                  highlight={winnerSide === 'bahar' && i === baharCards.slice(-13).length - 1}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Main Green Felt Table + 6 Winged VIP Seats */}
        <div className="relative flex-1 min-h-0 px-2 pt-1.5 pb-1 flex flex-col">
          {/* Percentage Pills */}
          <div className="flex items-center justify-between px-14 -mb-2 z-10">
            <span className="px-3 py-0.5 rounded-full bg-gradient-to-b from-sky-500 to-blue-700 text-[10px] font-black text-white shadow border border-sky-300/60 tabular-nums">
              {andarPct}%
            </span>
            <span className="px-3 py-0.5 rounded-full bg-gradient-to-b from-red-500 to-rose-800 text-[10px] font-black text-white shadow border border-rose-300/60 tabular-nums">
              {baharPct}%
            </span>
          </div>

          {/* Green Felt Frame */}
          <div className="relative flex-1 min-h-0 rounded-2xl bg-gradient-to-b from-[#1f9e60] via-[#1b8c54] to-[#136d41] border-[5px] border-[#2c313d] shadow-[inset_0_0_24px_rgba(0,0,0,0.45)] flex flex-col overflow-visible">
            {/* Top Main Bets Row: ANDAR | Joker Card | BAHAR */}
            <div className="grid grid-cols-[1fr_68px_1fr] items-stretch border-b border-emerald-300/30 min-h-[clamp(62px,10.5dvh,82px)]">
              {/* ANDAR Box */}
              <button
                ref={(el) => {
                  zoneRefs.current.andar = el;
                }}
                type="button"
                onClick={() => placeBet('andar')}
                className={`relative bg-gradient-to-b from-[#1868ad] to-[#13558f] flex flex-col items-center justify-center p-1 cursor-pointer active:brightness-110 transition overflow-visible ${
                  winnerSide === 'andar' ? 'ring-3 ring-inset ring-amber-300' : ''
                }`}
              >
                <span className="text-[16px] font-black text-[#09294d] tracking-wide">ANDAR</span>
                <span className="text-[14px] font-extrabold text-[#0b335e] -mt-0.5">1:1.9</span>
                {(tableBets.andar > 0 || myBets.andar > 0) && (
                  <span className="relative z-10 mt-0.5 px-2 py-0.2 rounded-full bg-black/55 text-[10px] font-black text-white tabular-nums">
                    {tableBets.andar}
                    {myBets.andar > 0 && <span className="text-amber-300">/{myBets.andar}</span>}
                  </span>
                )}
              </button>

              {/* Center Joker Card */}
              <div
                ref={jokerAnchorRef}
                className="relative bg-[#146e42] flex flex-col items-center justify-center py-1"
              >
                <MiniCard card={jokerCard} size="lg" />
                {totalDealtCards > 0 && (
                  <span className="absolute bottom-1 px-2 py-0.2 rounded-full bg-black/80 text-[10px] font-black text-amber-300 tabular-nums">
                    {totalDealtCards}
                  </span>
                )}
              </div>

              {/* BAHAR Box */}
              <button
                ref={(el) => {
                  zoneRefs.current.bahar = el;
                }}
                type="button"
                onClick={() => placeBet('bahar')}
                className={`relative bg-gradient-to-b from-[#8f211c] to-[#6e1713] flex flex-col items-center justify-center p-1 cursor-pointer active:brightness-110 transition overflow-visible ${
                  winnerSide === 'bahar' ? 'ring-3 ring-inset ring-amber-300' : ''
                }`}
              >
                <span className="text-[16px] font-black text-[#450907] tracking-wide">BAHAR</span>
                <span className="text-[14px] font-extrabold text-[#4a0c0a] -mt-0.5">1:2</span>
                {(tableBets.bahar > 0 || myBets.bahar > 0) && (
                  <span className="relative z-10 mt-0.5 px-2 py-0.2 rounded-full bg-black/55 text-[10px] font-black text-white tabular-nums">
                    {tableBets.bahar}
                    {myBets.bahar > 0 && <span className="text-amber-300">/{myBets.bahar}</span>}
                  </span>
                )}
              </button>
            </div>

            {/* SIDE BETS Header */}
            <div className="text-center py-1 bg-[#19824f] border-b border-emerald-300/25">
              <div className="text-[13px] font-black text-[#0b472a] tracking-wider leading-none">
                SIDE BETS
              </div>
              <div className="text-[9.5px] font-semibold text-emerald-100/90 mt-0.5">
                Bet how many cards will be dealt on this round
              </div>
            </div>

            {/* 4x2 Side Bets Grid */}
            <div className="flex-1 grid grid-cols-2 grid-rows-4 divide-x divide-y divide-emerald-300/30">
              {SIDE_BETS.map((sb) => {
                const isWinner = winningSideBet === sb.id;
                const missedText =
                  sb.id === 'r36_40'
                    ? `missed ${missed36} times`
                    : sb.id === 'r41p'
                    ? `missed ${missed41} times`
                    : null;
                return (
                  <button
                    key={sb.id}
                    ref={(el) => {
                      zoneRefs.current[sb.id] = el;
                    }}
                    type="button"
                    onClick={() => placeBet(sb.id)}
                    className={`relative flex flex-col items-center justify-center px-2 py-1 cursor-pointer active:bg-emerald-400/20 transition overflow-visible ${
                      isWinner ? 'bg-amber-400/30 ring-2 ring-inset ring-amber-300' : ''
                    }`}
                  >
                    {missedText && (
                      <span className="text-[8.5px] font-semibold text-emerald-200/80 leading-none mb-0.5">
                        {missedText}
                      </span>
                    )}
                    {(tableBets[sb.id] > 0 || myBets[sb.id] > 0) && (
                      <span className="relative z-10 px-2 py-0.2 rounded-full bg-black/55 text-[9.5px] font-black text-white mb-0.5 tabular-nums">
                        {tableBets[sb.id]}
                        {myBets[sb.id] > 0 && (
                          <span className="text-amber-300">/{myBets[sb.id]}</span>
                        )}
                      </span>
                    )}
                    <div className="text-[12.5px] font-extrabold text-emerald-100/85 tracking-tight leading-none">
                      {sb.label} <span className="text-emerald-200/95">x{sb.mult}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Win Amount Popup */}
            {winBannerAmt !== null && (
              <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/35">
                <div className="px-6 py-3 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-500 to-orange-700 border-2 border-yellow-100 shadow-2xl text-center animate-bounce">
                  <div className="text-[11px] font-black text-amber-950 uppercase">You Won!</div>
                  <div className="text-[24px] font-black text-white drop-shadow tabular-nums">
                    +₹{winBannerAmt.toFixed(2)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 6 Winged VIP Seats Overlaid on Table Left & Right Edges */}
          {seats.map((seat, idx) => {
            const isLeft = seat.side === 'left';
            const row = isLeft ? idx : idx - 3;
            const topPct = row === 0 ? '8%' : row === 1 ? '41%' : '72%';
            const seatWin = seatWinFloats[seat.id];
            const isJustJoined = justJoinedSeats[seat.id];
            const hasMagic = magicFx && magicFx.seatId === seat.id;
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
                aria-label={`View ${seat.name} · Bot`}
                className="absolute z-20 flex flex-col items-center w-[54px] cursor-pointer active:scale-95 transition"
                style={{
                  top: topPct,
                  left: isLeft ? '2px' : undefined,
                  right: !isLeft ? '2px' : undefined,
                }}
              >
                {seatWin && (
                  <span className="pointer-events-none absolute -top-5 left-1/2 z-40 px-1.5 py-[1px] rounded-full bg-black/80 border border-[#a8ff47]/80 text-[10px] font-black text-[#a8ff47] tabular-nums whitespace-nowrap animate-win-float">
                    +₹{seatWin}
                  </span>
                )}
                {isJustJoined && !seatWin && (
                  <span className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 z-40 px-1.5 py-[0.5px] rounded-full bg-emerald-600 border border-emerald-200 text-[7px] font-black text-white shadow animate-bounce">
                    NEW
                  </span>
                )}
                {hasMagic && (
                  <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 z-40 text-[28px] animate-bounce">
                    {magicFx.icon}
                  </span>
                )}
                <div className="relative w-12 h-12">
                  <img
                    src={seat.frameSprite}
                    alt={seat.name}
                    className={`w-full h-full object-contain rounded-full transition ${
                      seatWin
                        ? 'ring-2 ring-[#ffe873] drop-shadow-[0_0_10px_rgba(168,255,71,0.95)]'
                        : isJustJoined
                        ? 'ring-2 ring-emerald-300'
                        : 'drop-shadow-[0_3px_5px_rgba(0,0,0,0.8)]'
                    }`}
                  />
                </div>
                <span className="mt-[-4px] px-1.5 py-0.5 rounded bg-black/80 text-[8.5px] font-bold text-white truncate max-w-[58px]">
                  Bot · {seat.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom Player Info Row */}
        <div className="relative z-20 flex items-end justify-between px-3 pb-1.5 pt-1">
          <div className="flex items-center gap-2">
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
            <button
              type="button"
              onClick={() => setChatOpen((o) => !o)}
              className="w-9 h-9 rounded-full bg-slate-800/90 border border-slate-500/60 flex items-center justify-center text-white cursor-pointer active:scale-90"
            >
              <MessageCircle className="w-4 h-4" />
            </button>
          </div>

          {/* Center Player Avatar & Balance */}
          <div ref={playerAvatarRef} className="flex flex-col items-center -mt-3">
            <div className="relative w-14 h-14 rounded-full p-[2px] bg-gradient-to-b from-slate-200 to-slate-500 shadow-lg">
              <img
                src={player.avatarUrl || '/assets/sprites/avatar.png'}
                alt={player.playerName}
                className="w-full h-full rounded-full object-cover"
              />
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-slate-600 border border-white text-[10px] font-black text-white flex items-center justify-center">
                {player.vipLevel}
              </span>
            </div>
            <span className="mt-1 px-2.5 py-0.5 rounded-full bg-black/70 text-[11px] font-black text-amber-300 tabular-nums">
              ₹{player.balance.toFixed(2)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              ref={onlineBtnRef}
              type="button"
              onClick={() => {
                soundFX.playClick();
                setPlayersOpen(true);
              }}
              className={`relative w-9 h-9 rounded-full bg-slate-800/90 border flex items-center justify-center text-white cursor-pointer active:scale-90 transition ${
                otherWinFloat !== null
                  ? 'border-[#a8ff47] ring-2 ring-[#a8ff47] shadow-[0_0_16px_rgba(168,255,71,0.95)] scale-105'
                  : otherThrowPulse
                  ? 'border-amber-300 scale-105 shadow-[0_0_10px_rgba(251,191,36,0.75)]'
                  : 'border-slate-500/60'
              }`}
            >
              {otherWinFloat !== null && (
                <span className="pointer-events-none absolute -top-7 left-1/2 z-50 px-2 py-[1.5px] rounded-full bg-black/85 border border-[#a8ff47] text-[11px] font-black text-[#a8ff47] tabular-nums whitespace-nowrap animate-win-float">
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
              onClick={() => setChipSettingsOpen(true)}
              className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer active:scale-90"
            >
              <img
                src="/assets/sprites/dvt/btn_gear_chip.png"
                alt="Chips"
                className="w-9 h-9 object-contain"
              />
            </button>
          </div>
        </div>

        {/* GPU-accelerated requestAnimationFrame Chip Flight Layer */}
        <ChipFlightOverlay controller={chipFlight} className="z-[36]" />

        {/* Bottom Chip Tray + REBET */}
        <div className="relative z-20 shrink-0 bg-gradient-to-b from-[#2f3242] to-[#1a1c28] border-t border-slate-500/40 px-2.5 py-1.5 flex items-center justify-between gap-1">
          {trayChips.map((denom) => {
            const active = selectedChip === denom;
            return (
              <button
                key={denom}
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setSelectedChip(denom);
                }}
                className={`relative w-[46px] h-[46px] min-[380px]:w-[54px] min-[380px]:h-[54px] rounded-full transition cursor-pointer shrink-0 ${
                  active
                    ? 'scale-110 -translate-y-1.5 drop-shadow-[0_0_12px_rgba(251,191,36,0.95)]'
                    : 'opacity-85 hover:opacity-100'
                }`}
              >
                <img
                  src={CHIP_META[denom].sprite}
                  alt={`Chip ${denom}`}
                  className="w-full h-full object-contain"
                />
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleRebet}
            className="w-[48px] h-[48px] min-[380px]:w-[56px] min-[380px]:h-[56px] active:scale-90 transition cursor-pointer shrink-0"
          >
            <img
              src="/assets/sprites/dvt/btn_rebet.png"
              alt="REBET"
              className="w-full h-full object-contain"
            />
          </button>
        </div>

        {/* Toast */}
        {toast && (
          <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-black/85 border border-amber-300/70 text-[11px] font-bold text-amber-200 whitespace-nowrap">
            {toast}
          </div>
        )}

        {/* Quick Chat Popup */}
        {chatOpen && (
          <div className="absolute bottom-24 left-3 z-40 w-52 rounded-xl bg-slate-900/95 border border-slate-600 p-2 shadow-2xl space-y-1">
            {['Andar is hot!', 'Bahar all the way!', 'Side bet x15 incoming!', 'Good luck all!'].map(
              (msg) => (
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
              )
            )}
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
                <span className="text-xs font-black text-amber-300">ANDAR &amp; BAHAR</span>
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

        {/* Trend Modal */}
        {trendOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/75 flex items-center justify-center p-3"
            onClick={() => setTrendOpen(false)}
          >
            <div
              className="w-full max-w-[350px] rounded-2xl bg-[#1e1b29] border-2 border-amber-400/60 p-3.5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-black text-amber-300">ANDAR &amp; BAHAR TREND</span>
                <button
                  type="button"
                  onClick={() => setTrendOpen(false)}
                  className="text-white/80 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex justify-between text-xs font-bold mb-2">
                <span className="text-sky-400">ANDAR: {andarPct}%</span>
                <span className="text-orange-400">BAHAR: {baharPct}%</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 max-h-60 overflow-y-auto">
                {history
                  .slice()
                  .reverse()
                  .map((h, i) => (
                    <div
                      key={i}
                      className={`rounded-lg p-1.5 text-center border ${
                        h.winner === 'andar'
                          ? 'bg-sky-900/50 border-sky-400/60'
                          : 'bg-red-900/50 border-orange-400/60'
                      }`}
                    >
                      <div className="text-xs font-black text-white">
                        {h.winner === 'andar' ? 'A' : 'B'} · {RANK_TEXT(h.jokerRank)}
                      </div>
                      <div className="text-[9px] text-amber-200">{h.cardsDealt} cards</div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* Online Players & Player Profile Modals */}
        {playersOpen && (
          <PlayersListModal
            onlinePlayers={[currentPlayerEntry(player, selfTotalWonRef.current), ...onlinePlayers]}
            winnerPlayers={[
            ...(selfTotalWonRef.current > 0 ? [currentPlayerEntry(player, selfTotalWonRef.current)] : []),
              ...onlinePlayers,
              ...seats.map((s) => ({
                id: s.id,
                name: s.name,
                region: s.region,
                vip: s.vip,
                balance: s.balance,
                totalWon: seatTotalWonRef.current[s.id] ?? 0,
                sprite: s.sprite,
              isBot: s.isBot,
                ringClass: s.ringClass,
                badgeBg: s.badgeBg,
                crown: s.vip >= 7,
              })),
            ].sort((a, b) => (b.totalWon ?? 0) - (a.totalWon ?? 0) || b.balance - a.balance)}
            onSelectPlayer={(p) => {
              setPlayersOpen(false);
              setSelectedPlayerInfo(p);
            }}
            onClose={() => setPlayersOpen(false)}
          />
        )}
        {selectedPlayerInfo && (
          <PlayerInfoModal
            target={
              (selectedPlayerInfo.id === 'self' ? currentPlayerEntry(player, selfTotalWonRef.current) : undefined) ??
            seats.find((s) => s.id === selectedPlayerInfo.id) ??
              onlinePlayers.find((p) => p.id === selectedPlayerInfo.id) ??
              selectedPlayerInfo
            }
            onSendMagic={(icon, label, targetName, targetId) => {
              setMagicFx({ icon, seatId: targetId, text: label });
              showToast(`Sent ${icon} ${label} to ${targetName}!`);
              window.setTimeout(() => setMagicFx(null), 2200);
            }}
            onClose={() => setSelectedPlayerInfo(null)}
          />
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

        {/* Chip Customizer */}
        {chipSettingsOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/75 flex items-center justify-center p-3"
            onClick={() => setChipSettingsOpen(false)}
          >
            <div
              className="w-full max-w-[330px] rounded-2xl bg-[#1f2436] border border-amber-300/60 p-3.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-sm font-black text-amber-300">Select 4 Table Chips</span>
                <button
                  type="button"
                  onClick={() => setChipSettingsOpen(false)}
                  className="text-white/70 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {ALL_CHIPS.map((d) => {
                  const chosen = trayChips.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setTrayChips((prev) => {
                          if (prev.includes(d)) {
                            return prev.length > 1 ? prev.filter((x) => x !== d) : prev;
                          }
                          if (prev.length >= 4) return [...prev.slice(1), d].sort((a, b) => a - b);
                          return [...prev, d].sort((a, b) => a - b);
                        });
                      }}
                      className={`p-1 rounded-xl border transition cursor-pointer ${
                        chosen
                          ? 'bg-amber-400/20 border-amber-300 scale-105'
                          : 'bg-black/30 border-white/10 opacity-55'
                      }`}
                    >
                      <img
                        src={CHIP_META[d].sprite}
                        alt={String(d)}
                        className="w-10 h-10 mx-auto object-contain"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

