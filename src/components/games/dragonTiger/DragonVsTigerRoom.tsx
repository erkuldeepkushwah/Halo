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
  x: number; // % inside middle playfield
  y: number; // % inside middle playfield
  fromX: number; // px origin offset for smooth fly-in
  fromY: number; // px origin offset for smooth fly-in
}

interface DragonVsTigerRoomProps {
  player: PlayerState;
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

function createStarterBoardChips(): PlacedChip[] {
  const starters: PlacedChip[] = [];
  const tieVals = [1, 5, 10, 20, 50, 100];
  const sideVals = [10, 20, 50, 100, 100, 500, 2000];

  for (let i = 0; i < 6; i += 1) {
    starters.push({
      id: `init-tie-${i}`,
      zone: 'Tie',
      value: tieVals[i % tieVals.length],
      x: 24 + Math.random() * 52,
      y: 26 + Math.random() * 48,
      fromX: 0,
      fromY: 0,
    });
  }
  for (let i = 0; i < 9; i += 1) {
    starters.push({
      id: `init-d-${i}`,
      zone: 'D',
      value: sideVals[i % sideVals.length],
      x: 18 + Math.random() * 64,
      y: 16 + Math.random() * 68,
      fromX: 0,
      fromY: 0,
    });
    starters.push({
      id: `init-t-${i}`,
      zone: 'T',
      value: sideVals[(i + 2) % sideVals.length],
      x: 18 + Math.random() * 64,
      y: 16 + Math.random() * 68,
      fromX: 0,
      fromY: 0,
    });
  }
  return starters;
}

const RevealedCard: React.FC<{ card: PlayingCard; isWinner: boolean }> = ({
  card,
  isWinner,
}) => (
  <div
    className={`w-full h-full rounded-[5px] bg-gradient-to-b from-white to-[#f2f4f8] border border-slate-300 shadow-[0_4px_14px_rgba(0,0,0,0.8)] flex flex-col justify-between p-1 relative overflow-hidden transition-transform duration-300 ${
      isWinner
        ? 'scale-105 ring-[3px] ring-[#ffe873] shadow-[0_0_24px_rgba(255,232,115,0.95)]'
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
    Tie: 591,
    D: 18450,
    T: 21320,
  });
  const [boardChips, setBoardChips] = useState<PlacedChip[]>(() => createStarterBoardChips());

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
    const t1 = setTimeout(() => setShowStartBanner(false), 1700);
    const t2 = setTimeout(() => setVipBanner(null), 4200);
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

  // Simulated table bot chip tossing during Betting phase (builds authentic dense chip mounds)
  useEffect(() => {
    if (phase !== 'betting') return;
    const tieBotChips = [1, 5, 10, 20, 50, 100];
    const sideBotChips = [10, 20, 50, 100, 100, 500, 500, 2000, 5000];
    const origins = [
      { x: -135, y: -35 },
      { x: -135, y: 20 },
      { x: -135, y: 75 },
      { x: 135, y: -35 },
      { x: 135, y: 20 },
      { x: 135, y: 75 },
      { x: 65, y: 155 }, // bottom crowd
    ];

    const iv = setInterval(() => {
      const batch: PlacedChip[] = [];
      let tieAdd = 0;
      let dAdd = 0;
      let tAdd = 0;

      for (let k = 0; k < 4; k += 1) {
        const roll = Math.random();
        const zone: BetZone = roll < 0.16 ? 'Tie' : roll < 0.58 ? 'D' : 'T';
        const val =
          zone === 'Tie'
            ? tieBotChips[Math.floor(Math.random() * tieBotChips.length)]
            : sideBotChips[Math.floor(Math.random() * sideBotChips.length)];

        if (zone === 'Tie') tieAdd += val;
        else if (zone === 'D') dAdd += val;
        else tAdd += val;

        const orig = origins[Math.floor(Math.random() * origins.length)];
        batch.push({
          id: `c-${Date.now()}-${k}-${Math.random().toString(36).slice(2, 6)}`,
          zone,
          value: val,
          x: zone === 'Tie' ? 25 + Math.random() * 50 : 18 + Math.random() * 64,
          y: zone === 'Tie' ? 24 + Math.random() * 52 : 16 + Math.random() * 68,
          fromX: orig.x,
          fromY: orig.y,
        });
      }

      setTablePools((prev) => ({
        Tie: prev.Tie + tieAdd,
        D: prev.D + dAdd,
        T: prev.T + tAdd,
      }));
      setBoardChips((prev) => [...prev.slice(-94), ...batch]);
    }, 340);

    return () => clearInterval(iv);
  }, [phase]);

  // Master Round State Machine Loop
  useEffect(() => {
    const tick = setInterval(() => {
      setTimer((prev) => {
        if (prev > 0) return prev - 1;

        const curr = phaseRef.current;
        if (curr === 'betting') {
          setPhase('stop');
          soundFX.playClick();
          return 1;
        }

        if (curr === 'stop') {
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
        setTimeout(() => setShowStartBanner(false), 1600);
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
      ...prev.slice(-96),
      {
        id: `me-${Date.now()}-${Math.random()}`,
        zone,
        value: selectedChip,
        x: zone === 'Tie' ? 28 + Math.random() * 44 : 20 + Math.random() * 60,
        y: zone === 'Tie' ? 24 + Math.random() * 48 : 18 + Math.random() * 60,
        fromX: zone === 'D' ? 30 : zone === 'T' ? -30 : 0,
        fromY: 165,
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

    const rebetChips: PlacedChip[] = [];
    (['Tie', 'D', 'T'] as BetZone[]).forEach((z) => {
      if (lastRoundBets[z] > 0) {
        rebetChips.push({
          id: `rb-${z}-${Date.now()}-${Math.random()}`,
          zone: z,
          value: selectedChip,
          x: z === 'Tie' ? 35 + Math.random() * 30 : 25 + Math.random() * 50,
          y: 30 + Math.random() * 40,
          fromX: 80,
          fromY: 170,
        });
      }
    });
    setBoardChips((prev) => [...prev.slice(-94), ...rebetChips]);
    flashRoomToast(`Rebet ₹${needed} placed!`);
  };

  const recent11 = history.slice(-11);
  const tieChips = boardChips.filter((c) => c.zone === 'Tie');
  const dragonChips = boardChips.filter((c) => c.zone === 'D');
  const tigerChips = boardChips.filter((c) => c.zone === 'T');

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
            {/* Dynamic live Bonus Pot badge seamlessly over painted ₹0.25 pill */}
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

          {/* Exact Card Reveal Overlays Aligned Directly Over Baked Card Backs */}
          <div className="pointer-events-none absolute left-[28.1%] top-[63.5%] w-[14.6%] h-[33%] z-20">
            {revealDragon && dragonCard && (
              <RevealedCard card={dragonCard} isWinner={roundWinner === 'D'} />
            )}
          </div>
          <div className="pointer-events-none absolute left-[59.4%] top-[63.5%] w-[14.6%] h-[33%] z-20">
            {revealTiger && tigerCard && (
              <RevealedCard card={tigerCard} isWinner={roundWinner === 'T'} />
            )}
          </div>
        </div>

        {/* ================= STATUS & RECENT ROAD BAR WITH TEMPLE LANTERNS ================= */}
        <div className="relative shrink-0 bg-gradient-to-b from-[#1a1839] to-[#231e44] px-3 pt-1 pb-2 border-b border-[#4d355e]">
          {/* Left & Right Wooden Pillar Caps + Hanging Glowing Yellow Lanterns */}
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-[13px] bg-gradient-to-r from-[#5c2529] to-[#3a161a] flex flex-col items-center pt-1">
            <span className="w-[12px] h-[28px] rounded-r-full bg-gradient-to-b from-[#fff7ad] via-[#ffbe2e] to-[#eb6b00] shadow-[0_0_14px_#ffbe2e]" />
            <span className="w-[3px] h-[14px] bg-red-600/90 mt-0.5 rounded-full" />
          </div>
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-[13px] bg-gradient-to-l from-[#5c2529] to-[#3a161a] flex flex-col items-center pt-1">
            <span className="w-[12px] h-[28px] rounded-l-full bg-gradient-to-b from-[#fff7ad] via-[#ffbe2e] to-[#eb6b00] shadow-[0_0_14px_#ffbe2e]" />
            <span className="w-[3px] h-[14px] bg-red-600/90 mt-0.5 rounded-full" />
          </div>

          {/* Countdown Status Line */}
          <div className="text-center text-[13.5px] font-extrabold text-[#ffe494] tracking-wide mb-1.5 tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
            {phase === 'betting' && `Bet time... ${timer}`}
            {phase === 'stop' && `Stop Betting...`}
            {phase === 'showdown' && `Showdown... ${timer}`}
            {phase === 'waiting' && `Waiting... ${timer}`}
          </div>

          {/* 11-Chip Road Strip + Trend Button */}
          <div className="flex items-center justify-between gap-1 px-2">
            <div className="flex items-center gap-[3px] flex-1 justify-between">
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
              className="ml-1 w-9 h-7 rounded-[6px] bg-gradient-to-b from-[#8b8df0] via-[#6669d4] to-[#4b4eb0] border border-indigo-200/80 text-white flex items-center justify-center shadow-[0_2px_6px_rgba(0,0,0,0.5)] active:scale-90 transition cursor-pointer shrink-0"
            >
              <TrendingUp className="w-5 h-5 stroke-[2.8]" />
            </button>
          </div>
        </div>

        {/* ================= MAIN 3-ZONE BETTING BOARD + 6 WINGED VIP SEATS ================= */}
        <div className="relative flex-1 px-[26px] pt-2.5 pb-1 flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#251f47] via-[#2b2452] to-[#231d42]">
          {/* Left & Right Maroon Temple Pillars Framing the Arena */}
          <div className="pointer-events-none absolute left-0 inset-y-0 w-[12px] bg-gradient-to-r from-[#5e272b] via-[#471c20] to-[#2e1014] border-r border-black/40" />
          <div className="pointer-events-none absolute right-0 inset-y-0 w-[12px] bg-gradient-to-l from-[#5e272b] via-[#471c20] to-[#2e1014] border-l border-black/40" />

          {/* TOP FULL-WIDTH GREEN TIE (1:9) BOX — Exact 3-Band Reference Layout */}
          <button
            type="button"
            onClick={() => placeBet('Tie')}
            className={`relative w-full h-[98px] rounded-[10px] border transition cursor-pointer overflow-hidden flex flex-col shadow-[0_4px_12px_rgba(0,0,0,0.45)] ${
              roundWinner === 'Tie'
                ? 'border-amber-300 ring-[3px] ring-amber-300 shadow-[0_0_24px_rgba(255,220,80,0.9)]'
                : 'border-[#6ee067]/75 active:brightness-110'
            }`}
          >
            {/* Top Pool Strip */}
            <div className="relative z-20 w-full h-[22px] bg-[#248b25] flex items-center justify-center shrink-0">
              <span className="dvt-pool-num text-[15px] font-black tabular-nums leading-none">
                {tablePools.Tie}
              </span>
            </div>

            {/* Middle Bright Green Playfield + Chips */}
            <div className="relative flex-1 w-full bg-[#52a847] flex items-center justify-center overflow-hidden">
              <div className="pointer-events-none flex flex-col items-center justify-center select-none">
                <span className="text-[28px] font-black text-[#1d5e1c]/65 leading-none tracking-tight">
                  Tie
                </span>
                <span className="text-[15px] font-extrabold text-[#1d5e1c]/60 leading-none">
                  1:9
                </span>
              </div>

              {/* Stacked Real Casino Chips */}
              <div className="pointer-events-none absolute inset-0">
                {tieChips.map((c) => (
                  <div
                    key={c.id}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${c.x}%`, top: `${c.y}%` }}
                  >
                    <div
                      className={c.fromX !== 0 || c.fromY !== 0 ? 'animate-chip-fly' : ''}
                      style={
                        {
                          '--from-x': `${c.fromX}px`,
                          '--from-y': `${c.fromY}px`,
                        } as React.CSSProperties
                      }
                    >
                      <CasinoChip value={c.value} size="board" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Player Bet Strip */}
            <div className="relative z-20 w-full h-[22px] bg-[#248b25] flex items-center justify-center shrink-0">
              <span className="dvt-mybet-num text-[14px] font-black tabular-nums leading-none">
                {myBets.Tie}
              </span>
            </div>
          </button>

          {/* BOTTOM 2-COLUMN ROW: DRAGON (1:2) vs TIGER (1:2) — Exact 3-Band Reference Layout */}
          <div className="grid grid-cols-2 gap-2.5 flex-1 my-2 min-h-[196px]">
            {/* DRAGON ZONE */}
            <button
              type="button"
              onClick={() => placeBet('D')}
              className={`relative rounded-[10px] border transition cursor-pointer overflow-hidden flex flex-col shadow-[0_4px_14px_rgba(0,0,0,0.45)] ${
                roundWinner === 'D'
                  ? 'border-[#8cf3ff] ring-[3px] ring-[#66e5ff] shadow-[0_0_26px_rgba(88,219,255,0.95)]'
                  : 'border-[#a7b2ff]/70 active:brightness-110'
              }`}
            >
              {/* Top Royal Indigo Strip */}
              <div className="relative z-20 w-full h-[26px] bg-[#5f5ac4] flex items-center justify-center shrink-0">
                <span className="dvt-pool-num text-[16px] font-black tabular-nums leading-none">
                  {tablePools.D}
                </span>
              </div>

              {/* Middle Periwinkle Blue Playfield + Clean Dragon Art + Chips */}
              <div className="relative flex-1 w-full bg-[#8e98df] flex flex-col items-center justify-end pb-2 overflow-hidden">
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

                {/* Stacked Real Casino Chips */}
                <div className="pointer-events-none absolute inset-0 z-10">
                  {dragonChips.map((c) => (
                    <div
                      key={c.id}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                      style={{ left: `${c.x}%`, top: `${c.y}%` }}
                    >
                      <div
                        className={c.fromX !== 0 || c.fromY !== 0 ? 'animate-chip-fly' : ''}
                        style={
                          {
                            '--from-x': `${c.fromX}px`,
                            '--from-y': `${c.fromY}px`,
                          } as React.CSSProperties
                        }
                      >
                        <CasinoChip value={c.value} size="board" />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Showdown Glowing Blue Dragon Roar Burst */}
                {roundWinner === 'D' && (
                  <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center animate-pulse">
                    <img
                      src="/assets/sprites/dvt/dragon_roar.png"
                      alt="Dragon Wins"
                      referrerPolicy="no-referrer"
                      className="w-[144px] h-[156px] object-contain drop-shadow-[0_0_24px_rgba(110,235,255,0.95)]"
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
              onClick={() => placeBet('T')}
              className={`relative rounded-[10px] border transition cursor-pointer overflow-hidden flex flex-col shadow-[0_4px_14px_rgba(0,0,0,0.45)] ${
                roundWinner === 'T'
                  ? 'border-[#ffe57a] ring-[3px] ring-[#ffbe3b] shadow-[0_0_26px_rgba(255,190,59,0.95)]'
                  : 'border-[#f5c78e]/70 active:brightness-110'
              }`}
            >
              {/* Top Darker Bronze Strip */}
              <div className="relative z-20 w-full h-[26px] bg-[#ab743d] flex items-center justify-center shrink-0">
                <span className="dvt-pool-num text-[16px] font-black tabular-nums leading-none">
                  {tablePools.T}
                </span>
              </div>

              {/* Middle Warm Tan-Gold Playfield + Clean Tiger Art + Chips */}
              <div className="relative flex-1 w-full bg-[#d7a66f] flex flex-col items-center justify-end pb-2 overflow-hidden">
                <img
                  src="/assets/sprites/dvt/board_tiger_wm.png"
                  alt=""
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 w-[88%] max-w-[142px] h-[68%] object-contain opacity-85"
                />
                <div className="pointer-events-none relative z-0 flex flex-col items-center leading-none">
                  <span className="text-[24px] font-black text-[#73380d] tracking-tight drop-shadow-[0_1px_0_rgba(255,235,200,0.35)]">
                    Tiger
                  </span>
                  <span className="text-[16px] font-extrabold text-[#73380d] mt-0.5">
                    1:2
                  </span>
                </div>

                {/* Stacked Real Casino Chips */}
                <div className="pointer-events-none absolute inset-0 z-10">
                  {tigerChips.map((c) => (
                    <div
                      key={c.id}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                      style={{ left: `${c.x}%`, top: `${c.y}%` }}
                    >
                      <div
                        className={c.fromX !== 0 || c.fromY !== 0 ? 'animate-chip-fly' : ''}
                        style={
                          {
                            '--from-x': `${c.fromX}px`,
                            '--from-y': `${c.fromY}px`,
                          } as React.CSSProperties
                        }
                      >
                        <CasinoChip value={c.value} size="board" />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Showdown Glowing Golden Tiger Roar Burst */}
                {roundWinner === 'T' && (
                  <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center animate-pulse">
                    <img
                      src="/assets/sprites/dvt/board_tiger_wm.png"
                      alt="Tiger Wins"
                      referrerPolicy="no-referrer"
                      className="w-[146px] h-[146px] object-contain drop-shadow-[0_0_24px_rgba(255,205,60,0.95)]"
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
                  isLeft ? 'left-0.5' : 'right-0.5'
                } ${topPos} flex flex-col items-center w-[64px] active:scale-92 transition cursor-pointer`}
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

          {/* Exact Ornate Gold START BETTING Plaque / Purple STOP BETTING Banner */}
          {showStartBanner && phase === 'betting' && (
            <div className="pointer-events-none absolute inset-x-4 top-[25%] z-30 flex items-center justify-center">
              <img
                src="/assets/sprites/dvt/start_betting_plaque.png"
                alt="Start Betting"
                referrerPolicy="no-referrer"
                className="w-full max-w-[335px] h-auto object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.85)]"
              />
            </div>
          )}

          {phase === 'stop' && (
            <div className="pointer-events-none absolute inset-x-6 top-[32%] z-30 flex items-center justify-center">
              <div className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#5a3b82]/95 via-[#7d5aa8]/95 to-[#5a3b82]/95 border-2 border-purple-200/80 shadow-[0_10px_28px_rgba(0,0,0,0.8)] text-center">
                <span className="font-arcade text-[26px] text-white tracking-wide drop-shadow">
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

        {/* ================= LOWER ACTION ICONS + CURVED BALANCE ARCH ================= */}
        <div className="relative z-20 shrink-0 px-3 pt-0.5 flex items-end justify-between bg-gradient-to-b from-transparent to-[#231d42]">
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

          {/* Center Raised Curved Wooden Balance Arch Matching Reference Photo */}
          <div className="relative -mb-[2px] px-3 pt-1.5 pb-1 rounded-t-2xl bg-gradient-to-b from-[#693d37] to-[#57312c] border-t-2 border-x-2 border-[#a87564] shadow">
            <div className="px-4 py-[2px] rounded-full bg-[#381a19] text-[12px] font-black text-[#ffdf66] tabular-nums">
              ₹{player.balance.toFixed(2)}
            </div>
          </div>

          {/* Right: Online Players + Exact Green Gear-Chip Button */}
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
        <div className="relative z-20 shrink-0 bg-gradient-to-b from-[#57312c] via-[#40211e] to-[#291311] border-t-2 border-[#a87564] px-2.5 py-2 flex items-center justify-between gap-1.5">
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

          {/* Exact Glossy Coral-Red REBET Button Sprite */}
          <button
            type="button"
            onClick={handleRebet}
            aria-label="Rebet previous round"
            className="w-[62px] h-[62px] rounded-full active:scale-92 transition cursor-pointer shrink-0"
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
