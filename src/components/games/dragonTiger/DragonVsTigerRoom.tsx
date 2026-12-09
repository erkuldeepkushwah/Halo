import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  List,
  MessageCircle,
  Settings,
  TrendingUp,
  Users,
  Volume2,
} from 'lucide-react';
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
  x: number; // % 12..88
  y: number; // % 18..76
}

interface DragonVsTigerRoomProps {
  player: PlayerState;
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

const CardFace: React.FC<{ card: PlayingCard | null; revealed: boolean }> = ({
  card,
  revealed,
}) => {
  if (!revealed || !card) {
    return (
      <img
        src="/assets/sprites/dvt/card_back.png"
        alt="Card back"
        referrerPolicy="no-referrer"
        className="w-[56px] h-[72px] rounded-[6px] object-cover shadow-[0_4px_12px_rgba(0,0,0,0.7)] border border-amber-200/70"
      />
    );
  }
  return (
    <div className="w-[56px] h-[72px] rounded-[6px] bg-white border border-slate-300 shadow-[0_4px_14px_rgba(0,0,0,0.75)] flex flex-col justify-between p-1 relative overflow-hidden">
      <div
        className={`leading-none font-black text-[18px] ${
          card.isRed ? 'text-[#d91a1a]' : 'text-[#151824]'
        }`}
      >
        <div>{card.label}</div>
        <div className="text-[14px] -mt-0.5">{card.suit}</div>
      </div>
      <div
        className={`self-end text-[28px] leading-none -mt-3 mr-0.5 ${
          card.isRed ? 'text-[#d91a1a]' : 'text-[#151824]'
        }`}
      >
        {card.suit}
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
  const [timer, setTimer] = useState<number>(13);
  const [showStartBanner, setShowStartBanner] = useState<boolean>(true);
  const [period, setPeriod] = useState<number>(202612093204);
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
    Tie: 162,
    D: 4250,
    T: 4890,
  });
  const [boardChips, setBoardChips] = useState<PlacedChip[]>([]);

  // Showdown cards & result
  const [dragonCard, setDragonCard] = useState<PlayingCard | null>(null);
  const [tigerCard, setTigerCard] = useState<PlayingCard | null>(null);
  const [revealDragon, setRevealDragon] = useState(false);
  const [revealTiger, setRevealTiger] = useState(false);
  const [roundWinner, setRoundWinner] = useState<DvtOutcome | null>(null);
  const [seatWins, setSeatWins] = useState<Record<string, number>>({});
  const [winStreak, setWinStreak] = useState(0);

  // Floating emotes / VIP entry toast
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

  // Refs for stable interval callbacks
  const myBetsRef = useRef(myBets);
  myBetsRef.current = myBets;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const onAdjustRef = useRef(onAdjustBalance);
  onAdjustRef.current = onAdjustBalance;

  const flashRoomToast = useCallback((msg: string) => {
    setRoomToast(msg);
    setTimeout(() => {
      setRoomToast((c) => (c === msg ? null : c));
    }, 2400);
  }, []);

  // Dismiss initial Start Betting plaque & VIP entry banner cleanly
  useEffect(() => {
    const t1 = setTimeout(() => setShowStartBanner(false), 1600);
    const t2 = setTimeout(() => setVipBanner(null), 4500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  // Periodic VIP greeting banner like screenshots
  useEffect(() => {
    const vips = [
      { name: 'sira kol', vip: 5 },
      { name: 'sakeel ahma', vip: 6 },
      { name: 'Jay Sharma', vip: 5 },
    ];
    let i = 1;
    const iv = setInterval(() => {
      setVipBanner(vips[i % vips.length]);
      i += 1;
      setTimeout(() => setVipBanner(null), 4000);
    }, 18000);
    return () => clearInterval(iv);
  }, []);

  // Simulated table bot chip tossing during Betting phase
  useEffect(() => {
    if (phase !== 'betting') return;
    const botPoolChips = [1, 5, 10, 20, 50, 100, 500, 2000];
    const iv = setInterval(() => {
      const batch: PlacedChip[] = [];
      let tieAdd = 0;
      let dAdd = 0;
      let tAdd = 0;

      for (let k = 0; k < 3; k += 1) {
        const roll = Math.random();
        const zone: BetZone = roll < 0.14 ? 'Tie' : roll < 0.57 ? 'D' : 'T';
        const val =
          zone === 'Tie'
            ? [1, 5, 10, 20, 50, 100][Math.floor(Math.random() * 6)]
            : botPoolChips[Math.floor(Math.random() * botPoolChips.length)];

        if (zone === 'Tie') tieAdd += val;
        else if (zone === 'D') dAdd += val;
        else tAdd += val;

        batch.push({
          id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          zone,
          value: val,
          x: zone === 'Tie' ? 24 + Math.random() * 52 : 18 + Math.random() * 64,
          y: zone === 'Tie' ? 22 + Math.random() * 48 : 16 + Math.random() * 62,
        });
      }

      setTablePools((prev) => ({
        Tie: prev.Tie + tieAdd,
        D: prev.D + dAdd,
        T: prev.T + tAdd,
      }));
      setBoardChips((prev) => [...prev.slice(-72), ...batch]);
    }, 420);

    return () => clearInterval(iv);
  }, [phase]);

  // Master Round State Machine Loop
  useEffect(() => {
    const tick = setInterval(() => {
      setTimer((prev) => {
        if (prev > 0) return prev - 1;

        const curr = phaseRef.current;
        if (curr === 'betting') {
          // Transition to Stop Betting
          setPhase('stop');
          soundFX.playClick();
          return 1;
        }

        if (curr === 'stop') {
          // Transition to Showdown & Deal Cards
          setPhase('showdown');
          const dCard = drawRandomCard();
          const tCard = drawRandomCard();
          setDragonCard(dCard);
          setTigerCard(tCard);
          setRevealDragon(false);
          setRevealTiger(false);

          const winner: DvtOutcome =
            dCard.rank > tCard.rank ? 'D' : tCard.rank > dCard.rank ? 'T' : 'Tie';

          setTimeout(() => {
            soundFX.playClick();
            setRevealDragon(true);
          }, 350);

          setTimeout(() => {
            soundFX.playClick();
            setRevealTiger(true);
            setRoundWinner(winner);

            // Settle player bets
            const bets = myBetsRef.current;
            const totalStaked = bets.D + bets.T + bets.Tie;
            let payout = 0;
            if (winner === 'D' && bets.D > 0) payout += bets.D * 2;
            if (winner === 'T' && bets.T > 0) payout += bets.T * 2;
            if (winner === 'Tie' && bets.Tie > 0) payout += bets.Tie * 9;

            if (payout > 0) {
              soundFX.playWin();
              onAdjustRef.current(
                payout,
                `Dragon VS Tiger (${winner === 'D' ? 'Dragon' : winner === 'T' ? 'Tiger' : 'Tie'} Win)`,
                0
              );
              setWinStreak((s) => s + 1);
              flashRoomToast(`YOU WON ₹${payout.toFixed(2)}!`);
            } else if (totalStaked > 0) {
              soundFX.playLoss();
              setWinStreak(0);
            }

            if (totalStaked > 0) {
              setLastRoundBets({ ...bets });
            }

            // Show authentic floating win amounts on seats
            setSeatWins({
              'seat-1': 560,
              'seat-2': 5800,
              'seat-3': 230,
              'seat-4': 1420,
            });
          }, 1050);

          return 3;
        }

        if (curr === 'showdown') {
          // Push outcome into history & move to Waiting
          setPhase('waiting');
          setRoundWinner((w) => {
            if (w) {
              setHistory((h) => [...h.slice(-49), w]);
            }
            return w;
          });
          setBoardChips([]);
          setTablePools({ Tie: 0, D: 0, T: 0 });
          setMyBets({ Tie: 0, D: 0, T: 0 });
          return 2;
        }

        // Waiting -> New Round Start Betting
        setPhase('betting');
        setPeriod((p) => p + 1);
        setDragonCard(null);
        setTigerCard(null);
        setRevealDragon(false);
        setRevealTiger(false);
        setRoundWinner(null);
        setSeatWins({});
        setShowStartBanner(true);
        setTimeout(() => setShowStartBanner(false), 1500);
        return 14;
      });
    }, 1000);

    return () => clearInterval(tick);
  }, [flashRoomToast]);

  const placeBet = (zone: BetZone) => {
    if (phase !== 'betting') {
      flashRoomToast('Wait for next betting round!');
      return;
    }
    if (player.balance < selectedChip) {
      soundFX.playLoss();
      flashRoomToast('Insufficient balance! Tap Add Cash.');
      onOpenLobbyModal('add_cash');
      return;
    }

    soundFX.playClick();
    onAdjustBalance(
      -selectedChip,
      `Dragon VS Tiger (${zone === 'D' ? 'Dragon' : zone === 'T' ? 'Tiger' : 'Tie'})`,
      selectedChip
    );

    setMyBets((prev) => ({ ...prev, [zone]: prev[zone] + selectedChip }));
    setTablePools((prev) => ({ ...prev, [zone]: prev[zone] + selectedChip }));
    setBoardChips((prev) => [
      ...prev.slice(-76),
      {
        id: `me-${Date.now()}-${Math.random()}`,
        zone,
        value: selectedChip,
        x: zone === 'Tie' ? 28 + Math.random() * 44 : 20 + Math.random() * 60,
        y: zone === 'Tie' ? 22 + Math.random() * 44 : 18 + Math.random() * 56,
      },
    ]);
  };

  const handleRebet = () => {
    if (phase !== 'betting') {
      flashRoomToast('Wait for betting time to rebet!');
      return;
    }
    const needed = lastRoundBets.D + lastRoundBets.T + lastRoundBets.Tie;
    if (needed <= 0) {
      flashRoomToast('Place a bet first to use REBET.');
      return;
    }
    if (player.balance < needed) {
      soundFX.playLoss();
      flashRoomToast('Not enough balance for REBET!');
      onOpenLobbyModal('add_cash');
      return;
    }
    soundFX.playCoin();
    onAdjustBalance(-needed, 'Dragon VS Tiger Rebet', needed);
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
  const tieChips = boardChips.filter((c) => c.zone === 'Tie');
  const dragonChips = boardChips.filter((c) => c.zone === 'D');
  const tigerChips = boardChips.filter((c) => c.zone === 'T');

  return (
    <div className="fixed inset-0 z-40 bg-[#0d0d1c] flex items-center justify-center sm:py-3">
      <div className="relative w-full sm:max-w-[420px] h-screen sm:h-[850px] sm:max-h-[94vh] min-h-[600px] sm:rounded-[26px] sm:border-[3px] sm:border-amber-400/35 sm:shadow-[0_24px_70px_rgba(0,0,0,0.85)] bg-[#1f1c42] overflow-hidden flex flex-col select-none">
        {/* ================= TOP MOONLIT SKY + DRAGON VS TIGER ARENA ================= */}
        <div
          className="relative shrink-0 h-[196px] bg-cover bg-center border-b-2 border-[#3a2842]"
          style={{
            backgroundImage: 'url(/assets/sprites/dvt/arena_sky.jpg)',
          }}
        >
          {/* Top Bar Controls over Sky */}
          <div className="relative z-20 flex items-start justify-between px-3 pt-2.5">
            {/* Hamburger Menu */}
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('menu');
              }}
              aria-label="Game menu"
              className="w-10 h-10 rounded-full bg-black/45 border border-white/25 text-white flex items-center justify-center active:scale-90 transition cursor-pointer"
            >
              <List className="w-5 h-5" />
            </button>

            {/* Tiger King Center Plaque */}
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('tiger_king');
              }}
              className="px-4 py-1 rounded-lg bg-gradient-to-b from-[#4a301e]/95 to-[#2b1a10]/95 border border-amber-400/60 shadow-[0_3px_10px_rgba(0,0,0,0.6)] text-center active:scale-95 transition cursor-pointer"
            >
              <div className="text-[11px] font-bold text-[#ffdca2] leading-tight">Tiger King</div>
              <div className="text-[12px] font-black text-[#ffe46b] leading-tight">Get ₹10,000</div>
            </button>

            {/* Right: Bonus Pot + Add Cash */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onOpenLobbyModal('bonus_pot');
                }}
                className="relative flex flex-col items-center active:scale-90 transition cursor-pointer"
              >
                <img
                  src="/assets/sprites/promo_bonus.png"
                  alt="Bonus Pot"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover"
                />
                <span className="absolute -top-1 -right-2 px-1 py-[0.5px] rounded bg-gradient-to-b from-[#ff9824] to-[#d95300] border border-amber-200 text-[8.5px] font-black text-white tabular-nums">
                  ₹{player.bonusPotAvailable.toFixed(2)}
                </span>
                <span className="-mt-1 text-[9.5px] font-black text-amber-200 drop-shadow-[0_1px_2px_#000]">
                  Bonus
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onOpenLobbyModal('add_cash');
                }}
                className="relative flex flex-col items-center active:scale-90 transition cursor-pointer"
              >
                <img
                  src="/assets/sprites/dvt/add_cash_coin.png"
                  alt="Add Cash"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover"
                />
                <span className="notif-ring absolute top-0 right-0 w-2 h-2 rounded-full bg-red-500 border border-white" />
                <span className="-mt-1 text-[9.5px] font-black text-amber-200 drop-shadow-[0_1px_2px_#000] whitespace-nowrap">
                  Add Cash
                </span>
              </button>
            </div>
          </div>

          {/* Live Ticker Strip over Sky */}
          <div className="relative z-10 px-10 mt-5">
            <div className="h-[20px] rounded-full bg-black/55 border border-white/10 flex items-center overflow-hidden px-2">
              <Volume2 className="w-3 h-3 text-sky-300 shrink-0 mr-1.5" />
              <div className="overflow-hidden flex-1">
                <div className="animate-marquee text-[10.5px] font-semibold">
                  {[...TICKER_ANNOUNCEMENTS, ...TICKER_ANNOUNCEMENTS].map((item, idx) => (
                    <span key={idx} className="inline-flex items-center mr-8">
                      <span className="text-[#8ae3ff] font-bold">{item.vip}</span>
                      <span className="mx-1 text-white/90">Won</span>
                      <span className="text-[#ffd23f] font-extrabold">{item.amount}</span>
                      <span className="mx-1 text-white/90">in</span>
                      <span className="text-[#ff5947] font-bold">{item.game}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* VIP Entry Greeting Toast */}
          {vipBanner && (
            <div className="pointer-events-none absolute right-0 top-[56px] z-30 flex items-center gap-2 rounded-l-full bg-gradient-to-r from-[#5e2214]/95 to-[#3d130a]/95 border border-amber-400/50 pl-1.5 pr-3 py-1 shadow-lg">
              <div className="relative w-9 h-9 rounded-full border-2 border-purple-300 shrink-0">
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
                <div className="text-[10px] font-bold text-amber-200">
                  VIP{vipBanner.vip} {vipBanner.name}
                </div>
                <div className="text-[10px] font-semibold text-amber-300/95">
                  I'm here,hello everyone.
                </div>
              </div>
            </div>
          )}

          {/* Two Card Slots Flanking VS Emblem */}
          <div className="absolute bottom-2 inset-x-0 z-20 flex items-center justify-center gap-9 pointer-events-none">
            <div
              className={`transition-transform duration-300 ${
                roundWinner === 'D'
                  ? 'scale-110 ring-[3px] ring-[#ffe873] shadow-[0_0_22px_rgba(255,232,115,0.95)] rounded-[6px]'
                  : ''
              }`}
            >
              <CardFace card={dragonCard} revealed={revealDragon} />
            </div>
            <div
              className={`transition-transform duration-300 ${
                roundWinner === 'T'
                  ? 'scale-110 ring-[3px] ring-[#ffe873] shadow-[0_0_22px_rgba(255,232,115,0.95)] rounded-[6px]'
                  : ''
              }`}
            >
              <CardFace card={tigerCard} revealed={revealTiger} />
            </div>
          </div>
        </div>

        {/* ================= STATUS & RECENT ROAD BAR ================= */}
        <div className="relative shrink-0 bg-gradient-to-b from-[#171636] to-[#1e1b40] px-2 pt-1.5 pb-2 border-b border-indigo-400/20">
          {/* Hanging yellow temple lanterns on far left & right edges */}
          <span className="pointer-events-none absolute left-0 top-1 w-2.5 h-8 rounded-r-full bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-600 shadow-[0_0_12px_#ffb703]" />
          <span className="pointer-events-none absolute right-0 top-1 w-2.5 h-8 rounded-l-full bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-600 shadow-[0_0_12px_#ffb703]" />

          {/* Countdown Status Line */}
          <div className="text-center text-[14px] font-extrabold text-[#ffe494] tracking-wide mb-2 tabular-nums drop-shadow">
            {phase === 'betting' && `Bet time... ${timer}`}
            {phase === 'stop' && `Stop Betting...`}
            {phase === 'showdown' && `Showdown... ${timer}`}
            {phase === 'waiting' && `Waiting... ${timer}`}
          </div>

          {/* 11-Chip Road Strip + Trend Button */}
          <div className="flex items-center justify-between gap-1 px-2">
            <div className="flex items-center gap-1 flex-1 justify-between">
              {recent11.map((res, idx) => (
                <ResultOctagon
                  key={idx}
                  outcome={res}
                  size="md"
                  isNew={idx === recent11.length - 1}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('trend');
              }}
              aria-label="Open Trend Road"
              className="ml-1 w-9 h-7 rounded-md bg-gradient-to-b from-[#7a7ce8] to-[#4f52b8] border border-indigo-200/70 text-white flex items-center justify-center shadow active:scale-90 transition cursor-pointer shrink-0"
            >
              <TrendingUp className="w-5 h-5 stroke-[2.8]" />
            </button>
          </div>
        </div>

        {/* ================= MAIN 3-ZONE BETTING BOARD + 6 VIP SEATS ================= */}
        <div className="relative flex-1 px-6 pt-2.5 pb-1 flex flex-col justify-between overflow-hidden">
          {/* Top Full-Width Green TIE (1:9) Box */}
          <button
            type="button"
            onClick={() => placeBet('Tie')}
            className={`relative w-full h-[88px] rounded-xl border-2 transition cursor-pointer overflow-hidden flex flex-col items-center justify-between py-1.5 ${
              roundWinner === 'Tie'
                ? 'border-amber-300 ring-2 ring-amber-300 bg-gradient-to-b from-[#39b839] to-[#238a23]'
                : 'border-[#5be85b]/80 bg-gradient-to-b from-[#2f9c34] via-[#278c2d] to-[#1d7324] active:brightness-110'
            }`}
          >
            {/* Background Watermark */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center opacity-30">
              <span className="text-[28px] font-black text-emerald-950 leading-none">Tie</span>
              <span className="text-[16px] font-extrabold text-emerald-950 leading-none">1:9</span>
            </div>

            {/* Total Pool Counter */}
            <span className="relative z-10 text-[16px] font-black text-[#5aff4d] tabular-nums drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.85)]">
              {tablePools.Tie}
            </span>

            {/* Scattered Table Chips */}
            <div className="pointer-events-none absolute inset-0">
              {tieChips.map((c) => (
                <div
                  key={c.id}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${c.x}%`, top: `${c.y}%` }}
                >
                  <CasinoChip value={c.value} size="xs" />
                </div>
              ))}
            </div>

            {/* Player's Own Bet */}
            <span className="relative z-10 text-[14px] font-black text-[#ffcf33] tabular-nums drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.9)]">
              {myBets.Tie}
            </span>
          </button>

          {/* Bottom 2-Column Row: DRAGON (1:2) vs TIGER (1:2) */}
          <div className="grid grid-cols-2 gap-2.5 flex-1 my-2.5 min-h-[185px]">
            {/* DRAGON ZONE */}
            <button
              type="button"
              onClick={() => placeBet('D')}
              className={`relative rounded-xl border-2 transition cursor-pointer overflow-hidden flex flex-col items-center justify-between py-2 ${
                roundWinner === 'D'
                  ? 'border-[#8cf3ff] ring-[3px] ring-[#66e5ff] shadow-[0_0_26px_rgba(88,219,255,0.9)] bg-gradient-to-b from-[#697cff] to-[#4a52d4]'
                  : 'border-[#8f9dff]/80 bg-gradient-to-b from-[#6875e8] via-[#5d68db] to-[#4c4ec2] active:brightness-110'
              }`}
            >
              {/* Dragon Watermark */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center opacity-35">
                <img
                  src="/assets/sprites/dvt/dragon_art.png"
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-28 h-28 object-contain opacity-65"
                />
                <span className="-mt-4 text-[24px] font-black text-[#141d63] leading-none">
                  Dragon
                </span>
                <span className="text-[16px] font-extrabold text-[#141d63]">1:2</span>
              </div>

              <span className="relative z-10 text-[16px] font-black text-[#5aff4d] tabular-nums drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.85)]">
                {tablePools.D}
              </span>

              <div className="pointer-events-none absolute inset-0">
                {dragonChips.map((c) => (
                  <div
                    key={c.id}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${c.x}%`, top: `${c.y}%` }}
                  >
                    <CasinoChip value={c.value} size="xs" />
                  </div>
                ))}
              </div>

              {/* Showdown Glowing Blue Dragon Roar Burst matching Screenshot 21-22-22 */}
              {roundWinner === 'D' && (
                <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center animate-pulse">
                  <img
                    src="/assets/sprites/dvt/dragon_roar.png"
                    alt="Dragon Wins"
                    referrerPolicy="no-referrer"
                    className="w-[146px] h-[160px] object-contain drop-shadow-[0_0_24px_rgba(110,235,255,0.95)]"
                  />
                </div>
              )}

              <span className="relative z-10 text-[14px] font-black text-[#ffcf33] tabular-nums drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.9)]">
                {myBets.D}
              </span>
            </button>

            {/* TIGER ZONE */}
            <button
              type="button"
              onClick={() => placeBet('T')}
              className={`relative rounded-xl border-2 transition cursor-pointer overflow-hidden flex flex-col items-center justify-between py-2 ${
                roundWinner === 'T'
                  ? 'border-[#ffe57a] ring-[3px] ring-[#ffbe3b] shadow-[0_0_26px_rgba(255,190,59,0.9)] bg-gradient-to-b from-[#dfa059] to-[#b56a1f]'
                  : 'border-[#f5be78]/80 bg-gradient-to-b from-[#d1985e] via-[#bd7e3e] to-[#9c5f24] active:brightness-110'
              }`}
            >
              {/* Tiger Watermark */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center opacity-35">
                <img
                  src="/assets/sprites/dvt/tiger_art.png"
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-28 h-28 object-contain opacity-65"
                />
                <span className="-mt-4 text-[24px] font-black text-[#542402] leading-none">
                  Tiger
                </span>
                <span className="text-[16px] font-extrabold text-[#542402]">1:2</span>
              </div>

              <span className="relative z-10 text-[16px] font-black text-[#5aff4d] tabular-nums drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.85)]">
                {tablePools.T}
              </span>

              <div className="pointer-events-none absolute inset-0">
                {tigerChips.map((c) => (
                  <div
                    key={c.id}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${c.x}%`, top: `${c.y}%` }}
                  >
                    <CasinoChip value={c.value} size="xs" />
                  </div>
                ))}
              </div>

              {/* Showdown Glowing Golden Tiger Roar Burst */}
              {roundWinner === 'T' && (
                <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center animate-pulse">
                  <img
                    src="/assets/sprites/dvt/tiger_art.png"
                    alt="Tiger Wins"
                    referrerPolicy="no-referrer"
                    className="w-[140px] h-[140px] object-contain drop-shadow-[0_0_24px_rgba(255,205,60,0.95)]"
                  />
                </div>
              )}

              <span className="relative z-10 text-[14px] font-black text-[#ffcf33] tabular-nums drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.9)]">
                {myBets.T}
              </span>
            </button>
          </div>

          {/* Period Number Row */}
          <div className="text-center text-[11px] font-bold text-slate-300/80 mb-1 tabular-nums">
            Period{' '}
            <span className="px-2 py-0.5 rounded bg-black/45 text-white font-extrabold tracking-wide">
              {period}
            </span>
          </div>

          {/* 6 Clickable Floating VIP Player Seats on Left & Right Edges */}
          {TABLE_SEATS.map((seat, idx) => {
            const isLeft = seat.side === 'left';
            const rowIndex = isLeft ? idx : idx - 3;
            const topPos = rowIndex === 0 ? 'top-[22px]' : rowIndex === 1 ? 'top-[116px]' : 'top-[206px]';
            const seatWinAmt = seatWins[seat.id];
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
                  isLeft ? 'left-1' : 'right-1'
                } ${topPos} flex flex-col items-center w-[62px] active:scale-92 transition cursor-pointer`}
              >
                {seatWinAmt && (
                  <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 text-[14px] font-black text-[#ffe44d] drop-shadow-[0_2px_2px_#000] tabular-nums">
                    +{seatWinAmt}
                  </span>
                )}
                {hasMagic && (
                  <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-30 text-[34px] animate-bounce drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]">
                    {magicFx.icon}
                  </span>
                )}
                <div
                  className={`relative w-[48px] h-[48px] rounded-full p-[2.5px] bg-gradient-to-b ${seat.ringClass} shadow-[0_3px_10px_rgba(0,0,0,0.65)]`}
                >
                  <img
                    src={seat.sprite}
                    alt={seat.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                  <span
                    className={`absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full ${seat.badgeBg} border border-amber-200 text-[9px] font-black text-white flex items-center justify-center`}
                  >
                    {seat.vip}
                  </span>
                </div>
                <span className="mt-1 px-1.5 py-[1px] rounded-full bg-black/65 text-[9px] font-bold text-amber-200 truncate max-w-[60px]">
                  {seat.name}
                </span>
              </button>
            );
          })}

          {/* Golden START BETTING / Purple STOP BETTING Center Banner */}
          {showStartBanner && phase === 'betting' && (
            <div className="pointer-events-none absolute inset-x-6 top-[32%] z-30 flex items-center justify-center">
              <div className="w-full py-3 rounded-xl bg-gradient-to-b from-[#fff3b5] via-[#e8c674] to-[#b58734] border-2 border-[#fff9d9] shadow-[0_10px_28px_rgba(0,0,0,0.75)] text-center">
                <span className="font-arcade text-[28px] text-[#7a2304] tracking-wide drop-shadow-[0_1px_0_rgba(255,255,255,0.6)]">
                  Start Betting
                </span>
              </div>
            </div>
          )}

          {phase === 'stop' && (
            <div className="pointer-events-none absolute inset-x-8 top-[34%] z-30 flex items-center justify-center">
              <div className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#5a3b82]/95 via-[#7d5aa8]/95 to-[#5a3b82]/95 border-2 border-purple-200/80 shadow-[0_10px_28px_rgba(0,0,0,0.75)] text-center">
                <span className="font-arcade text-[26px] text-white tracking-wide drop-shadow">
                  Stop Betting
                </span>
              </div>
            </div>
          )}

          {/* Sent Emote / Quick Chat Bubble */}
          {activeEmote && (
            <div className="pointer-events-none absolute bottom-10 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-2xl bg-black/80 border border-amber-300 text-center shadow-xl">
              <span className={activeEmote.length <= 3 ? 'text-4xl' : 'text-xs font-extrabold text-amber-200'}>
                {activeEmote}
              </span>
            </div>
          )}
        </div>

        {/* ================= LOWER ACTION ICONS + BALANCE NOTCH ================= */}
        <div className="relative z-20 shrink-0 px-3 pt-1 flex items-end justify-between">
          {/* Left: Jackpot AAA Lucky 3Patti + Chat */}
          <div className="flex items-center gap-3 pb-1">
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
                className="w-[48px] h-[48px] object-contain drop-shadow"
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

          {/* Center Balance Notch */}
          <div className="px-5 py-1 rounded-t-xl bg-[#4d2f2b] border-t-2 border-x-2 border-[#a87564] text-[12px] font-black text-[#ffdf66] tabular-nums shadow">
            ₹{player.balance.toFixed(2)}
          </div>

          {/* Right: Online Players + Bet Chips Config */}
          <div className="flex items-center gap-3 pb-1">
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
              className="w-10 h-10 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-700 border-2 border-white/80 text-white flex items-center justify-center shadow active:scale-90 transition cursor-pointer"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ================= BOTTOM 4 CHIPS + REBET TRAY ================= */}
        <div className="relative z-20 shrink-0 bg-gradient-to-b from-[#5c3631] via-[#422320] to-[#2c1513] border-t-2 border-[#9e6c5b] px-2.5 py-2 flex items-center justify-between gap-1.5">
          {chipSlots.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSelectedChip(val);
              }}
              className="cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300 rounded-full"
            >
              <CasinoChip
                value={val}
                size="lg"
                selected={selectedChip === val}
                dimmed={player.balance < val && selectedChip !== val}
              />
            </button>
          ))}

          {/* Coral-Red REBET Button */}
          <button
            type="button"
            onClick={handleRebet}
            className="w-[58px] h-[58px] rounded-full bg-gradient-to-b from-[#ff7b54] via-[#e34729] to-[#a82411] border-2 border-[#ffb99e] shadow-[0_4px_10px_rgba(0,0,0,0.55),inset_0_2px_2px_rgba(255,255,255,0.45)] flex items-center justify-center text-[13px] font-black text-white tracking-tight active:scale-92 transition cursor-pointer shrink-0"
          >
            REBET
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
            setTimeout(() => setActiveEmote(null), 2600);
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
            setTimeout(() => setMagicFx(null), 2200);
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
