import React, { useCallback, useEffect, useRef, useState } from 'react';
import { List, MessageCircle, TrendingUp, Users, Volume2, VolumeX, X } from 'lucide-react';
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

interface RedVsBlackRoomProps {
  player: PlayerState;
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

type RvbZone = 'red' | 'black' | 'lucky';
type Suit = '♠' | '♥' | '♦' | '♣';

interface Card {
  rank: number; // 2..14 (14=A)
  suit: Suit;
}

interface HandEval {
  category: number; // 6=Trail, 5=PureSeq, 4=Seq, 3=Color, 2=Pair, 1=HighCard
  label: string;
  luckyMult: number;
  score: number;
}

const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];
const RANK_LABEL = (r: number) =>
  r === 14 ? 'A' : r === 13 ? 'K' : r === 12 ? 'Q' : r === 11 ? 'J' : String(r);

function evaluateTeenPattiHand(cards: Card[]): HandEval {
  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const [r1, r2, r3] = sorted.map((c) => c.rank);
  const sameSuit = cards[0].suit === cards[1].suit && cards[1].suit === cards[2].suit;
  const isTrail = r1 === r2 && r2 === r3;
  const isSeq =
    (r1 === r2 + 1 && r2 === r3 + 1) || (r1 === 14 && r2 === 3 && r3 === 2);

  if (isTrail) {
    return { category: 6, label: 'Trail', luckyMult: 10, score: 6_000_000 + r1 * 1000 };
  }
  if (sameSuit && isSeq) {
    const high = r1 === 14 && r2 === 3 ? 14 : r1;
    return { category: 5, label: 'Pure Seq', luckyMult: 6, score: 5_000_000 + high * 1000 };
  }
  if (isSeq) {
    const high = r1 === 14 && r2 === 3 ? 14 : r1;
    return { category: 4, label: 'Sequence', luckyMult: 4, score: 4_000_000 + high * 1000 };
  }
  if (sameSuit) {
    return {
      category: 3,
      label: 'Color',
      luckyMult: 3,
      score: 3_000_000 + r1 * 400 + r2 * 20 + r3,
    };
  }
  if (r1 === r2 || r2 === r3) {
    const pairRank = r1 === r2 ? r1 : r2;
    const kicker = r1 === r2 ? r3 : r1;
    return {
      category: 2,
      label: 'Pair',
      luckyMult: 2,
      score: 2_000_000 + pairRank * 400 + kicker,
    };
  }
  return {
    category: 1,
    label: 'High Card',
    luckyMult: 0,
    score: 1_000_000 + r1 * 400 + r2 * 20 + r3,
  };
}

function dealTwoHands(): { red: Card[]; black: Card[] } {
  const deck: Card[] = [];
  for (let r = 2; r <= 14; r++) {
    for (const s of SUITS) {
      deck.push({ rank: r, suit: s });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return { red: deck.slice(0, 3), black: deck.slice(3, 6) };
}

const SEATS_RVB: TableSeat[] = [
  { ...DVT_SEATS[0], name: 'rohit la..', fullName: 'Rohit Lal', vip: 4, balance: 3120 },
  { ...DVT_SEATS[1], name: 'Arjun P..', fullName: 'Arjun Patel', vip: 5, balance: 2760 },
  { ...DVT_SEATS[2], name: 'Jose Gom..', fullName: 'Jose Gomes', vip: 4, balance: 4320 },
  { ...DVT_SEATS[3], name: 'Yousuf k..', fullName: 'Yousuf Khan', vip: 4, balance: 3580 },
  { ...DVT_SEATS[4], name: 'Rishabh ..', fullName: 'Rishabh Gupta', vip: 6, balance: 4840 },
  { ...DVT_SEATS[5], name: 'Raza Kha..', fullName: 'Raza Khan', vip: 4, balance: 2490 },
];

const PlayingCardView: React.FC<{ card: Card; faceUp: boolean; delayMs?: number }> = ({
  card,
  faceUp,
  delayMs = 0,
}) => {
  const isRed = card.suit === '♥' || card.suit === '♦';
  return (
    <div className="w-[42px] h-[58px] dvt-card-perspective select-none">
      <div
        className={`dvt-card-flipper ${faceUp ? 'is-flipped' : ''}`}
        style={{ transitionDelay: faceUp ? `${delayMs}ms` : '0ms' }}
      >
        <div className="dvt-card-face rounded-[4px] overflow-hidden shadow-md border border-amber-200/70">
          <img
            src="/assets/sprites/dvt/card_back.png"
            alt="Card Back"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="dvt-card-face dvt-card-face-front rounded-[4px] bg-white border border-slate-300 shadow-md flex flex-col justify-between p-1">
          <div
            className={`flex flex-col items-start leading-none font-black ${
              isRed ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            <span className="text-[14px] tracking-tighter">{RANK_LABEL(card.rank)}</span>
            <span className="text-[11px]">{card.suit}</span>
          </div>
          <div
            className={`self-end text-[20px] leading-none -mt-3 ${
              isRed ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {card.suit}
          </div>
        </div>
      </div>
    </div>
  );
};

export const RedVsBlackRoom: React.FC<RedVsBlackRoomProps> = ({
  player,
  onExit,
  onAdjustBalance,
  onOpenLobbyModal,
  onToggleSound,
}) => {
  const [phase, setPhase] = useState<'betting' | 'showdown'>('betting');
  const [timer, setTimer] = useState(14);
  const [banner, setBanner] = useState<'start' | 'stop' | null>('start');
  const [hands, setHands] = useState(() => dealTwoHands());
  const [winner, setWinner] = useState<'red' | 'black' | null>(null);
  const [history, setHistory] = useState<Array<'R' | 'B'>>([
    'B',
    'B',
    'B',
    'B',
    'B',
    'R',
    'B',
    'R',
    'B',
    'B',
  ]);

  const [trayChips, setTrayChips] = useState<ChipDenom[]>([1, 5, 10, 20]);
  const [selectedChip, setSelectedChip] = useState<ChipDenom>(1);
  const [myBets, setMyBets] = useState<Record<RvbZone, number>>({ red: 0, black: 0, lucky: 0 });
  const [lastMyBets, setLastMyBets] = useState<Record<RvbZone, number>>({
    red: 0,
    black: 0,
    lucky: 0,
  });
  const [tableBets, setTableBets] = useState<Record<RvbZone, number>>({
    red: 0,
    black: 0,
    lucky: 0,
  });
  const chipFlight = useChipFlightController();

  const [toast, setToast] = useState<string | null>(null);
  const [winAmt, setWinAmt] = useState<number | null>(null);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [trendOpen, setTrendOpen] = useState(false);
  const [playersOpen, setPlayersOpen] = useState(false);
  const [chipSettingsOpen, setChipSettingsOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [jackpotOpen, setJackpotOpen] = useState(false);
  const [seats, setSeats] = useState<TableSeat[]>(() => createInitialSeatsFrom(SEATS_RVB));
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
  const handsRef = useRef(hands);
  handsRef.current = hands;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const timerRef = useRef(timer);
  timerRef.current = timer;
  const seatsRef = useRef<TableSeat[]>(seats);
  const onlinePlayersRef = useRef<OnlinePlayerEntry[]>(onlinePlayers);
  const seatBetsRef = useRef<Record<string, Record<RvbZone, number>>>({});
  const selfTotalWonRef = useRef(0);
  const seatTotalWonRef = useRef<Record<string, number>>({});
  const mountedRef = useRef(true);

  const playerAvatarRef = useRef<HTMLDivElement | null>(null);
  const onlineBtnRef = useRef<HTMLButtonElement | null>(null);
  const dealerAnchorRef = useRef<HTMLDivElement | null>(null);
  const seatRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const zoneRefs = useRef<Record<RvbZone, HTMLButtonElement | null>>({
    red: null,
    black: null,
    lucky: null,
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

  useEffect(() => {
    const t = window.setTimeout(() => setBanner(null), 1500);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => {
      setTickerIdx((i) => (i + 1) % TICKER_MESSAGES.length);
    }, 4500);
    return () => window.clearInterval(t);
  }, []);

  const throwTableChip = useCallback(
    (
      zone: RvbZone,
      denom: ChipDenom,
      fromEl: HTMLElement | null,
      owner: 'self' | 'seat' | 'online' = 'self',
      delay = 0
    ) => {
      chipFlight.throwChip({
        fromEl,
        toEl: zoneRefs.current[zone],
        sprite: CHIP_META[denom]?.sprite,
        value: denom,
        size: 24,
        delay,
        zoneKey: zone,
        maxZoneChips: 22,
        scatter: 0.3,
        owner,
        reactOnThrow: owner === 'self' || owner === 'seat',
      });
    },
    [chipFlight]
  );

  // Round countdown loop
  useEffect(() => {
    const interval = window.setInterval(() => {
      setTimer((prev) => {
        if (prev <= 1) {
          if (phase === 'betting') {
            setPhase('showdown');
            setBanner('stop');
            window.setTimeout(() => setBanner(null), 1100);

            const redEval = evaluateTeenPattiHand(handsRef.current.red);
            const blackEval = evaluateTeenPattiHand(handsRef.current.black);
            const winSide: 'red' | 'black' = redEval.score >= blackEval.score ? 'red' : 'black';
            const winEval = winSide === 'red' ? redEval : blackEval;

            window.setTimeout(() => {
              if (!mountedRef.current) return;
              setWinner(winSide);
              setHistory((h) => [...h.slice(-29), winSide === 'red' ? 'R' : 'B']);
              soundFX.playWin();

              const calcRvbPayout = (b?: Record<RvbZone, number>): number => {
                if (!b) return 0;
                let pay = 0;
                if (winSide === 'red' && b.red > 0) pay += b.red * 2;
                if (winSide === 'black' && b.black > 0) pay += b.black * 2;
                if (b.lucky > 0 && winEval.luckyMult > 0) pay += b.lucky * winEval.luckyMult;
                return pay;
              };

              const winZones: RvbZone[] = winEval.luckyMult > 0 ? [winSide, 'lucky'] : [winSide];
              chipFlight.sweepChips({
                excludeZoneKeys: winZones,
                toEl: dealerAnchorRef.current,
                duration: 440,
                maxAnimated: 22,
              });

              const nextSeatWins: Record<string, number> = {};
              let anySeatWon = false;
              seatsRef.current.forEach((seat, sIdx) => {
                const winPay = calcRvbPayout(seatBetsRef.current[seat.id]);
                if (winPay > 0) {
                  seat.balance += winPay;
                  seatTotalWonRef.current[seat.id] =
                    (seatTotalWonRef.current[seat.id] ?? 0) + winPay;
                  nextSeatWins[seat.id] = winPay;
                  anySeatWon = true;
                  chipFlight.throwChip({
                    fromEl: zoneRefs.current[winSide],
                    toEl: seatRefs.current[seat.id] ?? null,
                    value: winPay >= 500 ? 500 : winPay >= 100 ? 100 : 20,
                    size: 21,
                    delay: 150 + sIdx * 35,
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
                const winPay = calcRvbPayout(seatBetsRef.current[op.id]);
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

              const crowdWin = calcRvbPayout(seatBetsRef.current.other);
              const totalOtherWin = totalOnlineWin + crowdWin;
              if (totalOtherWin > 0) {
                setOtherWinFloat(totalOtherWin);
              }

              const bets = myBetsRef.current;
              const wagered = bets.red + bets.black + bets.lucky;
              let playerWon = false;
              if (wagered > 0) {
                setLastMyBets({ ...bets });
                const payout = calcRvbPayout(bets);
                if (payout > 0) {
                  playerWon = true;
                  setWinAmt(payout);
                  selfTotalWonRef.current += payout;
                  onAdjustBalance(payout, `Red VS Black Win (${winSide.toUpperCase()})`, 0);
                  chipFlight.throwBurst(
                    payout,
                    {
                      fromEl: zoneRefs.current[bets[winSide] > 0 ? winSide : 'lucky'],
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
                  window.setTimeout(() => setWinAmt(null), 2600);
                }
              }

              window.setTimeout(() => {
                if (!mountedRef.current) return;
                chipFlight.sweepChips({
                  zoneKeys: winZones,
                  toEl: playerWon ? playerAvatarRef.current : onlineBtnRef.current,
                  duration: 480,
                  maxAnimated: 22,
                });
              }, 300);
            }, 900);

            return 5;
          } else {
            // New betting round + replace busted (< 1 balance) players
            setHands(dealTwoHands());
            setWinner(null);
            setMyBets({ red: 0, black: 0, lucky: 0 });
            setTableBets({ red: 0, black: 0, lucky: 0 });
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
            setBanner('start');
            window.setTimeout(() => setBanner(null), 1400);
            return 14;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [chipFlight, phase, onAdjustBalance, showToast]);

  // All 6 Seated Players + Online Players (2000-5000 balance) continuously betting every round
  useEffect(() => {
    if (phase !== 'betting') return;
    const zones: RvbZone[] = ['red', 'red', 'black', 'black', 'lucky'];
    const t = window.setInterval(() => {
      if (phaseRef.current !== 'betting' || timerRef.current <= 1) return;

      const count = 2 + Math.floor(Math.random() * 2);
      const addPools: Record<RvbZone, number> = { red: 0, black: 0, lucky: 0 };
      let seatsChanged = false;
      let onlineChanged = false;
      let otherThrew = false;

      const activeSeats = seatsRef.current.filter((s) => s.balance >= 1);
      const activeOnline = onlinePlayersRef.current.filter((p) => p.balance >= 1);
      const sumBets = (rec?: Record<RvbZone, number>) =>
        rec ? rec.red + rec.black + rec.lucky : 0;

      for (let i = 0; i < count; i++) {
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
                seatBetsRef.current[seat.id] = { red: 0, black: 0, lucky: 0 };
              }
              seatBetsRef.current[seat.id][z] += d;
              addPools[z] += d;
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
                seatBetsRef.current[op.id] = { red: 0, black: 0, lucky: 0 };
              }
              seatBetsRef.current[op.id][z] += d;
              addPools[z] += d;
              throwTableChip(z, d, onlineBtnRef.current, 'online', i * 75);
              continue;
            }
          }
        }

        const d = pickCrowdChip(z === 'lucky');
        otherThrew = true;
        if (!seatBetsRef.current.other) {
          seatBetsRef.current.other = { red: 0, black: 0, lucky: 0 };
        }
        seatBetsRef.current.other[z] += d;
        addPools[z] += d;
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
      setTableBets((prev) => ({
        red: prev.red + addPools.red,
        black: prev.black + addPools.black,
        lucky: prev.lucky + addPools.lucky,
      }));
    }, 420);
    return () => window.clearInterval(t);
  }, [phase, throwTableChip]);

  const placeBet = (zone: RvbZone) => {
    if (phase !== 'betting') {
      showToast('Betting closed for Showdown!');
      return;
    }
    if (zone === 'red' && myBets.black > 0) {
      soundFX.playLoss();
      showToast('Only one side allowed! You already bet on BLACK.');
      return;
    }
    if (zone === 'black' && myBets.red > 0) {
      soundFX.playLoss();
      showToast('Only one side allowed! You already bet on RED.');
      return;
    }
    if (player.balance < selectedChip) {
      soundFX.playLoss();
      showToast('Insufficient balance! Tap Add Cash.');
      return;
    }
    soundFX.playChip();
    onAdjustBalance(-selectedChip, `Red VS Black Bet (${zone.toUpperCase()})`, selectedChip);
    setMyBets((prev) => ({ ...prev, [zone]: prev[zone] + selectedChip }));
    setTableBets((prev) => ({ ...prev, [zone]: prev[zone] + selectedChip }));
    throwTableChip(zone, selectedChip, playerAvatarRef.current, 'self', 0);
  };

  const handleRebet = () => {
    if (phase !== 'betting') return;
    if (lastMyBets.red > 0 && lastMyBets.black > 0) {
      showToast('Only one side (RED or BLACK) allowed per round.');
      return;
    }
    if ((lastMyBets.red > 0 && myBets.black > 0) || (lastMyBets.black > 0 && myBets.red > 0)) {
      soundFX.playLoss();
      showToast('Cannot rebet opposite side in the same round!');
      return;
    }
    const total = lastMyBets.red + lastMyBets.black + lastMyBets.lucky;
    if (total <= 0) {
      showToast('No previous bet to repeat.');
      return;
    }
    if (player.balance < total) {
      soundFX.playLoss();
      showToast('Insufficient balance for Rebet.');
      return;
    }
    soundFX.playChip();
    onAdjustBalance(-total, 'Red VS Black Rebet', total);
    setMyBets((prev) => ({
      red: prev.red + lastMyBets.red,
      black: prev.black + lastMyBets.black,
      lucky: prev.lucky + lastMyBets.lucky,
    }));
    setTableBets((prev) => ({
      red: prev.red + lastMyBets.red,
      black: prev.black + lastMyBets.black,
      lucky: prev.lucky + lastMyBets.lucky,
    }));
    let stagger = 0;
    (['red', 'black', 'lucky'] as RvbZone[]).forEach((z) => {
      if (lastMyBets[z] > 0) {
        throwTableChip(z, selectedChip, playerAvatarRef.current, 'self', stagger);
        stagger += 60;
      }
    });
  };

  const redEval = evaluateTeenPattiHand(hands.red);
  const blackEval = evaluateTeenPattiHand(hands.black);
  const ticker = TICKER_MESSAGES[tickerIdx];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0d0e15]">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-[#191a23] flex flex-col overflow-hidden select-none sm:rounded-[22px] sm:border-2 sm:border-slate-700/70 shadow-2xl">
        {/* Top Header */}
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

          <div className="flex-1 mx-2 rounded-full bg-black/55 px-2.5 py-1 text-[10px] text-center truncate border border-white/10">
            <span className="text-sky-300 font-bold">📢 {ticker.vip}</span>{' '}
            <span className="text-amber-300 font-black">{ticker.amount}</span>{' '}
            <span className="text-rose-300">in {ticker.game}</span>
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

        {/* Center Golden Alarm Clock */}
        <div ref={dealerAnchorRef} className="shrink-0 flex flex-col items-center my-1.5">
          <div className="relative w-11 h-11 rounded-full bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 p-[3px] shadow-[0_0_14px_rgba(251,191,36,0.5)]">
            <span className="absolute -top-1.5 left-1 w-3 h-2 rounded-t-full bg-amber-400 -rotate-30" />
            <span className="absolute -top-1.5 right-1 w-3 h-2 rounded-t-full bg-amber-400 rotate-30" />
            <div className="w-full h-full rounded-full bg-gradient-to-b from-[#2563c2] to-[#133a80] flex items-center justify-center">
              <span className="text-[17px] font-black text-white tabular-nums">{timer}</span>
            </div>
          </div>
          <span className="text-[10.5px] font-bold text-amber-300 mt-0.5">
            {phase === 'betting' ? 'Bet Time ...' : 'Showdown ...'}
          </span>
        </div>

        {/* Main Blue Felt Table + 6 Winged VIP Seats */}
        <div className="relative flex-1 min-h-0 px-2.5 pb-1 flex flex-col">
          <div className="relative flex-1 min-h-0 rounded-[26px] bg-gradient-to-b from-[#1360a8] via-[#1772c2] to-[#0f5291] border-[6px] border-[#262b38] shadow-[inset_0_0_26px_rgba(0,0,0,0.45)] flex flex-col overflow-visible">
            {/* Road Strip (10 R/B Pills + Purple Trend Button) */}
            <div className="px-3 pt-2.5 pb-2 flex items-center justify-center gap-1.5 bg-[#0e4d88]/60">
              {history.slice(-10).map((item, idx) => {
                const isLast = idx === 9;
                return (
                  <div key={idx} className="relative">
                    {isLast && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-1 rounded bg-red-600 text-[7px] font-black text-white">
                        NEW
                      </span>
                    )}
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black text-white shadow ${
                        item === 'R'
                          ? 'bg-gradient-to-b from-red-500 to-red-700 border border-rose-300/70'
                          : 'bg-gradient-to-b from-slate-700 to-slate-950 border border-slate-400/50'
                      }`}
                    >
                      {item}
                    </span>
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => setTrendOpen(true)}
                className="ml-1 px-2.5 py-0.5 rounded-full bg-gradient-to-b from-purple-400 to-purple-700 border border-purple-200/70 text-white shadow cursor-pointer active:scale-90"
              >
                <TrendingUp className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Two 3-Card Hands Row */}
            <div className="grid grid-cols-2 divide-x divide-sky-300/30 py-2 px-2 bg-[#166db8]/60 border-b border-sky-300/30 shrink-0">
              {/* RED Hand (Left) */}
              <div className="relative flex items-center justify-center gap-1 pr-1">
                {hands.red.map((c, i) => (
                  <PlayingCardView key={i} card={c} faceUp={phase === 'showdown'} delayMs={i * 110} />
                ))}
                {phase === 'showdown' && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center">
                    <span className="px-2 py-0.5 rounded bg-black/65 text-[12px] font-black text-amber-300 drop-shadow">
                      {redEval.label}
                    </span>
                  </div>
                )}
                {winner === 'red' && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center animate-victory-pop">
                    <div className="px-3 py-0.5 -rotate-12 rounded bg-gradient-to-b from-red-500 to-red-700 border-2 border-amber-300 text-[16px] font-black text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.9)]">
                      WIN
                    </div>
                  </div>
                )}
              </div>

              {/* BLACK Hand (Right) */}
              <div className="relative flex items-center justify-center gap-1 pl-1">
                {hands.black.map((c, i) => (
                  <PlayingCardView key={i} card={c} faceUp={phase === 'showdown'} delayMs={260 + i * 110} />
                ))}
                {phase === 'showdown' && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center">
                    <span className="px-2 py-0.5 rounded bg-black/65 text-[12px] font-black text-amber-300 drop-shadow">
                      {blackEval.label}
                    </span>
                  </div>
                )}
                {winner === 'black' && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center animate-victory-pop">
                    <div className="px-3 py-0.5 -rotate-12 rounded bg-gradient-to-b from-red-500 to-red-700 border-2 border-amber-300 text-[16px] font-black text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.9)]">
                      WIN
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Center LUCKY Hit Zone */}
            <button
              ref={(el) => {
                zoneRefs.current.lucky = el;
              }}
              type="button"
              onClick={() => placeBet('lucky')}
              className={`relative flex-1 flex flex-col items-center justify-center border-b border-sky-300/35 cursor-pointer active:bg-sky-400/15 transition overflow-visible ${
                winner &&
                ((winner === 'red' && redEval.luckyMult > 0) ||
                  (winner === 'black' && blackEval.luckyMult > 0))
                  ? 'ring-3 ring-inset ring-amber-300 bg-amber-400/15'
                  : ''
              }`}
            >
              <span className="absolute top-1.5 text-[11px] font-black text-white tabular-nums drop-shadow">
                {tableBets.lucky}/<span className="text-amber-300">{myBets.lucky}</span>
              </span>
              <span className="text-[20px] font-black text-sky-300/45 tracking-wider">
                LUCKY HIT
              </span>
              <span className="text-[9.5px] font-bold text-sky-100/65">
                Pair x2 · Color x3 · Seq x4 · Trail x10
              </span>
            </button>

            {/* Bottom Split Zones: RED 1:2 | BLACK 1:2 */}
            <div className="flex-1 grid grid-cols-2 divide-x divide-sky-300/35">
              {/* RED */}
              <button
                ref={(el) => {
                  zoneRefs.current.red = el;
                }}
                type="button"
                onClick={() => placeBet('red')}
                className={`relative flex flex-col items-center justify-center transition overflow-visible ${
                  myBets.black > 0 && phase === 'betting'
                    ? 'cursor-not-allowed opacity-50'
                    : 'cursor-pointer active:bg-sky-400/15'
                } ${
                  winner === 'red'
                    ? 'ring-[3px] ring-inset ring-yellow-300 bg-yellow-400/15'
                    : myBets.red > 0
                    ? 'ring-2 ring-inset ring-rose-400/80 bg-rose-500/10'
                    : ''
                }`}
              >
                <span className="absolute top-1.5 text-[11px] font-black text-white tabular-nums drop-shadow">
                  {tableBets.red}/<span className="text-amber-300">{myBets.red}</span>
                </span>
                <span className="text-[20px] font-black text-[#c93424] tracking-wide">RED</span>
                <span className="text-[16px] font-black text-[#a8261a] -mt-1">1:2</span>
              </button>

              {/* BLACK */}
              <button
                ref={(el) => {
                  zoneRefs.current.black = el;
                }}
                type="button"
                onClick={() => placeBet('black')}
                className={`relative flex flex-col items-center justify-center transition overflow-visible ${
                  myBets.red > 0 && phase === 'betting'
                    ? 'cursor-not-allowed opacity-50'
                    : 'cursor-pointer active:bg-sky-400/15'
                } ${
                  winner === 'black'
                    ? 'ring-[3px] ring-inset ring-yellow-300 bg-yellow-400/15'
                    : myBets.black > 0
                    ? 'ring-2 ring-inset ring-sky-400/80 bg-slate-800/15'
                    : ''
                }`}
              >
                <span className="absolute top-1.5 text-[11px] font-black text-white tabular-nums drop-shadow">
                  {tableBets.black}/<span className="text-amber-300">{myBets.black}</span>
                </span>
                <span className="text-[20px] font-black text-[#0f172a] tracking-wide">BLACK</span>
                <span className="text-[16px] font-black text-[#1e293b] -mt-1">1:2</span>
              </button>
            </div>

            {/* Start / Stop Betting Ribbons */}
            {banner === 'start' && (
              <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                <div className="w-full py-3 bg-gradient-to-r from-transparent via-amber-500/95 to-transparent text-center shadow-2xl">
                  <span className="font-arcade text-[34px] text-[#fff6b0] drop-shadow-[0_3px_0_#9a3412] tracking-wide">
                    Start Betting!
                  </span>
                </div>
              </div>
            )}

            {banner === 'stop' && (
              <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                <div className="w-full py-3 bg-gradient-to-r from-transparent via-slate-900/90 to-transparent text-center shadow-2xl">
                  <span className="font-arcade text-[34px] text-sky-200 drop-shadow-[0_3px_0_#1e3a8a] tracking-wide">
                    Stop Betting!
                  </span>
                </div>
              </div>
            )}

            {winAmt !== null && (
              <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                <div className="px-6 py-2.5 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-500 to-orange-700 border-2 border-yellow-100 shadow-2xl text-center animate-bounce">
                  <div className="text-[11px] font-black text-amber-950 uppercase">You Won!</div>
                  <div className="text-[22px] font-black text-white tabular-nums">
                    +₹{winAmt.toFixed(2)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 6 Winged VIP Seats around Table Edges */}
          {seats.map((seat, idx) => {
            const isLeft = seat.side === 'left';
            const row = isLeft ? idx : idx - 3;
            const topPct = row === 0 ? '-1%' : row === 1 ? '39%' : '71%';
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
                  left: isLeft ? '3px' : undefined,
                  right: !isLeft ? '3px' : undefined,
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
                <img
                  src={seat.frameSprite}
                  alt={seat.name}
                  className={`w-12 h-12 object-contain rounded-full transition ${
                    seatWin
                      ? 'ring-2 ring-[#ffe873] drop-shadow-[0_0_10px_rgba(168,255,71,0.95)]'
                      : isJustJoined
                      ? 'ring-2 ring-emerald-300'
                      : 'drop-shadow-[0_3px_5px_rgba(0,0,0,0.85)]'
                  }`}
                />
                <span className="mt-[-4px] px-1.5 py-0.5 rounded bg-black/80 text-[8.5px] font-bold text-white truncate max-w-[58px]">
                  Bot · {seat.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom Player HUD */}
        <div className="relative z-20 flex items-end justify-between px-3 pb-1.5 pt-2">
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

        {/* Chat Popup */}
        {chatOpen && (
          <div className="absolute bottom-24 left-3 z-40 w-48 rounded-xl bg-slate-900/95 border border-slate-600 p-2 shadow-2xl space-y-1">
            {['RED streak!', 'BLACK wins this!', 'Lucky Trail!', 'Nice hand!'].map((msg) => (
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

        {/* Menu Modal */}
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
                <span className="text-xs font-black text-amber-300">RED VS BLACK</span>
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
              className="w-full max-w-[340px] rounded-2xl bg-[#1c2133] border-2 border-sky-400/60 p-3.5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-black text-amber-300">RED VS BLACK TREND</span>
                <button
                  type="button"
                  onClick={() => setTrendOpen(false)}
                  className="text-white/70 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="grid grid-cols-10 gap-1.5">
                {history.map((item, i) => (
                  <span
                    key={i}
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black text-white ${
                      item === 'R' ? 'bg-red-600' : 'bg-slate-900 border border-slate-500'
                    }`}
                  >
                    {item}
                  </span>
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
