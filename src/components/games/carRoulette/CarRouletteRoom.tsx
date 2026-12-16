import React, { useCallback, useEffect, useRef, useState } from 'react';
import { List, MessageCircle, TrendingUp, Users, Volume2, X } from 'lucide-react';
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
} from '../dragonTiger/DvtSubModals';
import {
  CasinoChip,
  OnlinePlayerEntry,
  TableSeat,
  createInitialOnlinePlayers,
  createInitialSeatsFrom,
  createReplacementOnlinePlayer,
  createReplacementSeat,
  pickCrowdChip,
  pickSeatChip,
} from '../dragonTiger/dvtData';
import { ChipFlightOverlay, useChipFlightController } from '../shared/ChipFlightLayer';
import { runRafStepSequence } from '../shared/rafUtils';

export type CarBrandId =
  | 'ferrari'
  | 'lambo'
  | 'maserati'
  | 'porsche'
  | 'mercedes'
  | 'bmw'
  | 'lexus'
  | 'vw';

interface CarBrandDef {
  id: CarBrandId;
  name: string;
  multiplier: number;
  logo: string;
  weight: number;
}

const CAR_BRANDS: CarBrandDef[] = [
  { id: 'ferrari', name: 'Ferrari', multiplier: 40, logo: '/assets/sprites/car/logo_ferrari.png', weight: 2.3 },
  { id: 'lambo', name: 'Lamborghini', multiplier: 30, logo: '/assets/sprites/car/logo_lambo.png', weight: 3.1 },
  { id: 'maserati', name: 'Maserati', multiplier: 20, logo: '/assets/sprites/car/logo_maserati.png', weight: 4.8 },
  { id: 'porsche', name: 'Porsche', multiplier: 10, logo: '/assets/sprites/car/logo_porsche.png', weight: 9.8 },
  { id: 'mercedes', name: 'Mercedes-Benz', multiplier: 5, logo: '/assets/sprites/car/logo_mercedes.png', weight: 20.0 },
  { id: 'bmw', name: 'BMW', multiplier: 5, logo: '/assets/sprites/car/logo_bmw.png', weight: 20.0 },
  { id: 'lexus', name: 'Lexus', multiplier: 5, logo: '/assets/sprites/car/logo_lexus.png', weight: 20.0 },
  { id: 'vw', name: 'Volkswagen', multiplier: 5, logo: '/assets/sprites/car/logo_vw.png', weight: 20.0 },
];

const CAR_MAP: Record<CarBrandId, CarBrandDef> = Object.fromEntries(
  CAR_BRANDS.map((b) => [b.id, b])
) as Record<CarBrandId, CarBrandDef>;

// Exact 24-slot clockwise perimeter track verified from ef299e70.jpg
const CAR_TRACK_24: Array<{ index: number; row: number; col: number; brandId: CarBrandId }> = [
  // Top row (0..6)
  { index: 0, row: 1, col: 1, brandId: 'porsche' },
  { index: 1, row: 1, col: 2, brandId: 'vw' },
  { index: 2, row: 1, col: 3, brandId: 'mercedes' },
  { index: 3, row: 1, col: 4, brandId: 'ferrari' },
  { index: 4, row: 1, col: 5, brandId: 'lexus' },
  { index: 5, row: 1, col: 6, brandId: 'bmw' },
  { index: 6, row: 1, col: 7, brandId: 'maserati' },
  // Right col (7..11)
  { index: 7, row: 2, col: 7, brandId: 'vw' },
  { index: 8, row: 3, col: 7, brandId: 'mercedes' },
  { index: 9, row: 4, col: 7, brandId: 'lambo' },
  { index: 10, row: 5, col: 7, brandId: 'lexus' },
  { index: 11, row: 6, col: 7, brandId: 'bmw' },
  // Bottom row right->left (12..18)
  { index: 12, row: 7, col: 7, brandId: 'porsche' },
  { index: 13, row: 7, col: 6, brandId: 'vw' },
  { index: 14, row: 7, col: 5, brandId: 'mercedes' },
  { index: 15, row: 7, col: 4, brandId: 'ferrari' },
  { index: 16, row: 7, col: 3, brandId: 'lexus' },
  { index: 17, row: 7, col: 2, brandId: 'bmw' },
  { index: 18, row: 7, col: 1, brandId: 'maserati' },
  // Left col bottom->top (19..23)
  { index: 19, row: 6, col: 1, brandId: 'vw' },
  { index: 20, row: 5, col: 1, brandId: 'mercedes' },
  { index: 21, row: 4, col: 1, brandId: 'lambo' },
  { index: 22, row: 3, col: 1, brandId: 'lexus' },
  { index: 23, row: 2, col: 1, brandId: 'bmw' },
];

const CAR_SEATS: TableSeat[] = [
  { id: 'car-s1', name: 'Mangala ..', fullName: 'Mangala Singh', region: 'India Gujarat', balance: 3182, vip: 3, sprite: '/assets/sprites/dvt/seat_5.png', frameSprite: '/assets/sprites/dvt/seat_frame_3.png', side: 'left', ringClass: 'from-sky-200 via-cyan-400 to-blue-700', badgeBg: 'bg-sky-600' },
  { id: 'car-s2', name: 'Santosh ..', fullName: 'Santosh Verma', region: 'India Bihar', balance: 2450, vip: 3, sprite: '/assets/sprites/dvt/seat_3.png', frameSprite: '/assets/sprites/dvt/seat_frame_3.png', side: 'left', ringClass: 'from-sky-200 via-cyan-400 to-blue-700', badgeBg: 'bg-sky-600' },
  { id: 'car-s3', name: 'Aryan ga..', fullName: 'Aryan Gamer', region: 'India Delhi', balance: 4820, vip: 4, sprite: '/assets/sprites/dvt/seat_3.png', frameSprite: '/assets/sprites/dvt/seat_frame_1.png', side: 'left', ringClass: 'from-amber-200 via-amber-400 to-orange-600', badgeBg: 'bg-amber-600' },
  { id: 'car-s4', name: 'namasvis..', fullName: 'Namasvis Pro', region: 'India Karnataka', balance: 3924, vip: 7, sprite: '/assets/sprites/dvt/seat_6.png', frameSprite: '/assets/sprites/dvt/seat_frame_2.png', side: 'right', ringClass: 'from-fuchsia-200 via-purple-400 to-indigo-700', badgeBg: 'bg-purple-700' },
  { id: 'car-s5', name: 'Abhishri..', fullName: 'Abhishri Sharma', region: 'India Mumbai', balance: 4190, vip: 6, sprite: '/assets/sprites/dvt/seat_1.png', frameSprite: '/assets/sprites/dvt/seat_frame_5.png', side: 'right', ringClass: 'from-amber-200 via-yellow-400 to-red-600', badgeBg: 'bg-red-600' },
  { id: 'car-s6', name: 'traffic ..', fullName: 'Traffic Rider', region: 'India Punjab', balance: 2340, vip: 6, sprite: '/assets/sprites/dvt/seat_5.png', frameSprite: '/assets/sprites/dvt/seat_frame_6.png', side: 'right', ringClass: 'from-yellow-200 via-amber-400 to-red-600', badgeBg: 'bg-red-600' },
];

const INITIAL_CAR_HISTORY: CarBrandId[] = [
  'bmw', 'mercedes', 'vw', 'lexus', 'porsche', 'bmw',
  'vw', 'mercedes', 'lexus', 'vw', 'bmw', 'mercedes',
  'maserati', 'bmw', 'vw', 'lexus', 'porsche', 'vw',
  'maserati', 'vw', 'vw', 'mercedes',
];

const EMPTY_CAR_NUMS = (): Record<CarBrandId, number> => ({
  ferrari: 0,
  lambo: 0,
  maserati: 0,
  porsche: 0,
  mercedes: 0,
  bmw: 0,
  lexus: 0,
  vw: 0,
});

function createInitialCarPools(): Record<CarBrandId, number> {
  return {
    ferrari: 4071,
    lambo: 6039,
    maserati: 8779,
    porsche: 18534,
    mercedes: 59455,
    bmw: 46576,
    lexus: 48940,
    vw: 38473,
  };
}

function pickWeightedCarSlot(): number {
  const total = CAR_BRANDS.reduce((a, b) => a + b.weight, 0);
  let r = Math.random() * total;
  let chosen: CarBrandId = 'mercedes';
  for (const b of CAR_BRANDS) {
    r -= b.weight;
    if (r <= 0) {
      chosen = b.id;
      break;
    }
  }
  const matching = CAR_TRACK_24.filter((s) => s.brandId === chosen);
  return matching[Math.floor(Math.random() * matching.length)].index;
}

function formatNowClock(): string {
  const d = new Date();
  let h = d.getHours();
  const suffix = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return `${h.toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d
    .getSeconds()
    .toString()
    .padStart(2, '0')} ${suffix}`;
}

interface CarRouletteRoomProps {
  player: PlayerState;
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

export const CarRouletteRoom: React.FC<CarRouletteRoomProps> = ({
  player,
  onExit,
  onAdjustBalance,
  onOpenLobbyModal,
  onToggleSound,
}) => {
  const [phase, setPhase] = useState<'betting' | 'spinning' | 'result'>('betting');
  const [timer, setTimer] = useState<number>(11);
  const [period, setPeriod] = useState<number>(202612092405);
  const [history, setHistory] = useState<CarBrandId[]>(INITIAL_CAR_HISTORY);
  const [lastBigTimes, setLastBigTimes] = useState({
    ferrari: '10:10:30 pm',
    lambo: '09:43:52 pm',
    maserati: '10:40:32 pm',
  });

  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [trailSlots, setTrailSlots] = useState<number[]>([0]);
  const [winnerBrand, setWinnerBrand] = useState<CarBrandId | null>(null);
  const [showVictory, setShowVictory] = useState<boolean>(false);

  const [chipSlots, setChipSlots] = useState<number[]>([1, 5, 10, 20]);
  const [selectedChip, setSelectedChip] = useState<number>(1);
  const [myBets, setMyBets] = useState<Record<CarBrandId, number>>(EMPTY_CAR_NUMS);
  const [lastRoundBets, setLastRoundBets] = useState<Record<CarBrandId, number>>(EMPTY_CAR_NUMS);
  const [tablePools, setTablePools] = useState<Record<CarBrandId, number>>(createInitialCarPools);

  const [drawingNotice, setDrawingNotice] = useState<string | null>(null);
  const [roomToast, setRoomToast] = useState<string | null>(null);
  const [activeEmote, setActiveEmote] = useState<string | null>(null);
  const [subModal, setSubModal] = useState<
    null | 'trend' | 'chips' | 'emote' | 'jackpot' | 'players' | 'menu'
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
  const [seats, setSeats] = useState<TableSeat[]>(() => createInitialSeatsFrom(CAR_SEATS));
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerEntry[]>(() =>
    createInitialOnlinePlayers()
  );
  const [seatWinFloats, setSeatWinFloats] = useState<Record<string, number>>({});
  const [otherWinFloat, setOtherWinFloat] = useState<number | null>(null);
  const [otherThrowPulse, setOtherThrowPulse] = useState<boolean>(false);
  const [justJoinedSeats, setJustJoinedSeats] = useState<Record<string, boolean>>({});

  const [magicFx, setMagicFx] = useState<{ icon: string; seatId: string; text: string } | null>(
    null
  );

  const myBetsRef = useRef(myBets);
  myBetsRef.current = myBets;
  const activeSlotRef = useRef(activeSlot);
  activeSlotRef.current = activeSlot;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const timerRef = useRef(timer);
  timerRef.current = timer;
  const seatsRef = useRef<TableSeat[]>(seats);
  const onlinePlayersRef = useRef<OnlinePlayerEntry[]>(onlinePlayers);
  const seatBetsRef = useRef<Record<string, Record<CarBrandId, number>>>({});
  const seatTotalWonRef = useRef<Record<string, number>>({});
  const chipFlight = useChipFlightController();
  const onlinePlayersBtnRef = useRef<HTMLButtonElement | null>(null);
  const playerBalanceRef = useRef<HTMLDivElement | null>(null);
  const arenaCenterRef = useRef<HTMLDivElement | null>(null);
  const seatRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const zoneRefs = useRef<Record<CarBrandId, HTMLButtonElement | null>>({
    ferrari: null,
    lambo: null,
    maserati: null,
    porsche: null,
    mercedes: null,
    bmw: null,
    lexus: null,
    vw: null,
  });
  const onAdjustRef = useRef(onAdjustBalance);
  onAdjustRef.current = onAdjustBalance;
  const spinTimerRef = useRef<number | null>(null);
  const cancelSpinRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const rafId = requestAnimationFrame(() => {
      if (!mountedRef.current) return;
      const vals = [1, 5, 10, 20, 50, 100];
      CAR_BRANDS.forEach((b, idx) => {
        const count = idx >= 4 ? 2 : 1;
        for (let i = 0; i < count; i += 1) {
          chipFlight.throwChip({
            fromEl: onlinePlayersBtnRef.current,
            fromFallback: { x: 0.78, y: 0.84 },
            toEl: zoneRefs.current[b.id],
            value: vals[(idx + i * 2) % vals.length],
            size: 19,
            scatter: 0.28,
            duration: 240,
            delay: idx * 35 + i * 25,
            zoneKey: b.id,
            maxZoneChips: 12,
            owner: 'online',
          });
        }
      });
    });
    return () => {
      mountedRef.current = false;
      cancelAnimationFrame(rafId);
      cancelSpinRef.current?.();
      cancelSpinRef.current = null;
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
      chipFlight.clearAll();
    };
  }, [chipFlight]);

  const flashToast = useCallback((msg: string) => {
    setRoomToast(msg);
    setTimeout(() => setRoomToast((c) => (c === msg ? null : c)), 2500);
  }, []);

  const flashDrawing = useCallback((msg: string) => {
    setDrawingNotice(msg);
    setTimeout(() => setDrawingNotice((c) => (c === msg ? null : c)), 2000);
  }, []);

  // All 6 Seated Players + Online Players (2000-5000 balance) continuously betting every round
  useEffect(() => {
    if (phase !== 'betting') return;
    const weighted: CarBrandId[] = [
      'mercedes', 'mercedes', 'bmw', 'bmw', 'lexus', 'lexus', 'vw', 'vw',
      'porsche', 'maserati', 'lambo', 'ferrari',
    ];
    const iv = window.setInterval(() => {
      if (phaseRef.current !== 'betting' || timerRef.current <= 1) return;

      const addPools = EMPTY_CAR_NUMS();
      let seatsChanged = false;
      let onlineChanged = false;
      let otherThrew = false;

      const activeSeats = seatsRef.current.filter((s) => s.balance >= 1);
      const activeOnline = onlinePlayersRef.current.filter((p) => p.balance >= 1);
      const sumBets = (rec?: Record<CarBrandId, number>) =>
        rec ? Object.values(rec).reduce((a, b) => a + b, 0) : 0;

      for (let k = 0; k < 3; k += 1) {
        const unbetSeats = activeSeats.filter((s) => sumBets(seatBetsRef.current[s.id]) === 0);
        const unbetOnline = activeOnline.filter((p) => sumBets(seatBetsRef.current[p.id]) === 0);

        let targetType: 'seat' | 'online' | 'crowd' = 'crowd';
        if (unbetSeats.length > 0 && (unbetOnline.length === 0 || k % 2 === 0)) {
          targetType = 'seat';
        } else if (unbetOnline.length > 0) {
          targetType = 'online';
        } else if (activeSeats.length > 0 && (activeOnline.length === 0 || Math.random() < 0.55)) {
          targetType = 'seat';
        } else if (activeOnline.length > 0) {
          targetType = 'online';
        }

        const brandId = weighted[Math.floor(Math.random() * weighted.length)];

        if (targetType === 'seat') {
          const seat =
            unbetSeats.length > 0
              ? unbetSeats[Math.floor(Math.random() * unbetSeats.length)]
              : activeSeats[Math.floor(Math.random() * activeSeats.length)];
          if (seat && seat.balance >= 1) {
            const val = pickSeatChip(seat.balance);
            if (val > 0) {
              seat.balance = Math.max(0, seat.balance - val);
              seatsChanged = true;
              if (!seatBetsRef.current[seat.id]) {
                seatBetsRef.current[seat.id] = EMPTY_CAR_NUMS();
              }
              seatBetsRef.current[seat.id][brandId] += val;
              addPools[brandId] += val;
              const idx = seatsRef.current.findIndex((s) => s.id === seat.id);
              chipFlight.throwChip({
                fromEl: seatRefs.current[seat.id],
                fromFallback: { x: seat.side === 'left' ? 0.08 : 0.92, y: 0.32 },
                toEl: zoneRefs.current[brandId],
                value: val,
                size: 19,
                scatter: 0.28,
                delay: k * 65,
                zoneKey: brandId,
                maxZoneChips: 12,
                owner: 'seat',
                seatIndex: idx,
                reactOnThrow: true,
              });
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
            const val = pickSeatChip(op.balance);
            if (val > 0) {
              op.balance = Math.max(0, op.balance - val);
              onlineChanged = true;
              otherThrew = true;
              if (!seatBetsRef.current[op.id]) {
                seatBetsRef.current[op.id] = EMPTY_CAR_NUMS();
              }
              seatBetsRef.current[op.id][brandId] += val;
              addPools[brandId] += val;
              chipFlight.throwChip({
                fromEl: onlinePlayersBtnRef.current,
                fromFallback: { x: 0.78, y: 0.84 },
                toEl: zoneRefs.current[brandId],
                value: val,
                size: 19,
                scatter: 0.28,
                delay: k * 65,
                zoneKey: brandId,
                maxZoneChips: 12,
                owner: 'online',
              });
              continue;
            }
          }
        }

        const val = pickCrowdChip(
          brandId === 'ferrari' || brandId === 'lambo' || brandId === 'maserati'
        );
        otherThrew = true;
        if (!seatBetsRef.current.other) {
          seatBetsRef.current.other = EMPTY_CAR_NUMS();
        }
        seatBetsRef.current.other[brandId] += val;
        addPools[brandId] += val;
        chipFlight.throwChip({
          fromEl: onlinePlayersBtnRef.current,
          fromFallback: { x: 0.78, y: 0.84 },
          toEl: zoneRefs.current[brandId],
          value: val,
          size: 19,
          scatter: 0.28,
          delay: k * 65,
          zoneKey: brandId,
          maxZoneChips: 12,
          owner: 'online',
        });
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
      setTablePools((prev) => ({
        ferrari: prev.ferrari + addPools.ferrari,
        lambo: prev.lambo + addPools.lambo,
        maserati: prev.maserati + addPools.maserati,
        porsche: prev.porsche + addPools.porsche,
        mercedes: prev.mercedes + addPools.mercedes,
        bmw: prev.bmw + addPools.bmw,
        lexus: prev.lexus + addPools.lexus,
        vw: prev.vw + addPools.vw,
      }));
    }, 520);

    return () => window.clearInterval(iv);
  }, [phase, chipFlight]);

  const runCarSpin = useCallback(() => {
    const targetSlot = pickWeightedCarSlot();
    const startSlot = activeSlotRef.current;
    const dist = (targetSlot - startSlot + 24) % 24;
    const totalSteps = 48 + (dist === 0 ? 24 : dist);
    let cur = startSlot;

    cancelSpinRef.current?.();
    cancelSpinRef.current = runRafStepSequence(
      totalSteps,
      (stepIdx) => {
        if (stepIdx === 0) return 80;
        const rem = totalSteps - stepIdx;
        let delay = 52;
        if (rem <= 15) delay = 72 + (15 - rem) * 14;
        if (rem <= 6) delay = 190 + (6 - rem) * 34;
        return delay;
      },
      (stepIdx) => {
        if (!mountedRef.current) return;
        cur = (cur + 1) % 24;
        setActiveSlot(cur);
        setTrailSlots([cur, (cur + 23) % 24, (cur + 22) % 24, (cur + 21) % 24]);
        const step = stepIdx + 1;
        if (step % 2 === 0 || step > totalSteps - 10) soundFX.playClick();
      },
      () => {
        if (!mountedRef.current) return;
        const winId = CAR_TRACK_24[targetSlot].brandId;
        const winDef = CAR_MAP[winId];
        setTrailSlots([targetSlot]);
        setWinnerBrand(winId);
        setPhase('result');
        setShowVictory(true);
        setHistory((h) => [...h.slice(-29), winId]);
        if (winId === 'ferrari' || winId === 'lambo' || winId === 'maserati') {
          setLastBigTimes((prev) => ({ ...prev, [winId]: formatNowClock() }));
        }

        // Settle all 6 seated players
        const nextSeatWins: Record<string, number> = {};
        const winningSeatIds: string[] = [];
        let anySeatWon = false;
        seatsRef.current.forEach((seat) => {
          const stake = seatBetsRef.current[seat.id]?.[winId] ?? 0;
          if (stake > 0) {
            const winPay = stake * winDef.multiplier;
            seat.balance += winPay;
            seatTotalWonRef.current[seat.id] = (seatTotalWonRef.current[seat.id] ?? 0) + winPay;
            nextSeatWins[seat.id] = winPay;
            winningSeatIds.push(seat.id);
            anySeatWon = true;
          }
        });
        if (anySeatWon) {
          setSeats(seatsRef.current.map((s) => ({ ...s })));
        }
        setSeatWinFloats(nextSeatWins);

        // Settle online players + crowd
        let totalOnlineWin = 0;
        onlinePlayersRef.current.forEach((op) => {
          const stake = seatBetsRef.current[op.id]?.[winId] ?? 0;
          if (stake > 0) {
            const winPay = stake * winDef.multiplier;
            op.balance += winPay;
            op.totalWon = (op.totalWon ?? 0) + winPay;
            op.lastWin = winPay;
            totalOnlineWin += winPay;
          } else {
            op.lastWin = 0;
          }
        });
        setOnlinePlayers(onlinePlayersRef.current.map((p) => ({ ...p })));

        const crowdStake = seatBetsRef.current.other?.[winId] ?? 0;
        const totalOtherWin = totalOnlineWin + crowdStake * winDef.multiplier;
        if (totalOtherWin > 0) {
          setOtherWinFloat(totalOtherWin);
        }

        const bets = myBetsRef.current;
        const totalStaked = Object.values(bets).reduce((a, b) => a + b, 0);
        const winBet = bets[winId] || 0;
        const playerPayout = winBet > 0 ? winBet * winDef.multiplier : 0;
        if (playerPayout > 0) {
          soundFX.playWin();
          onAdjustRef.current(
            playerPayout,
            `Car Roulette (${winDef.name} x${winDef.multiplier})`,
            0
          );
          flashToast(`YOU WON ₹${playerPayout.toFixed(2)} ON ${winDef.name}!`);
        } else if (totalStaked > 0) {
          soundFX.playLoss();
        }
        if (totalStaked > 0) setLastRoundBets({ ...bets });

        // Smooth GPU chip settlement sweeps
        chipFlight.sweepChips({
          excludeZoneKeys: [winId],
          toEl: arenaCenterRef.current,
          toFallback: { x: 0.5, y: 0.34 },
          duration: 420,
        });

        window.setTimeout(() => {
          if (!mountedRef.current) return;
          if (playerPayout > 0) {
            chipFlight.sweepChips({
              zoneKey: winId,
              toEl: playerBalanceRef.current,
              toFallback: { x: 0.5, y: 0.86 },
              duration: 480,
            });
            chipFlight.throwBurst(
              playerPayout,
              {
                fromEl: zoneRefs.current[winId],
                toEl: playerBalanceRef.current,
                toFallback: { x: 0.5, y: 0.86 },
                size: 21,
                persist: false,
                fadeOutOnLand: true,
                owner: 'self',
              },
              5,
              55
            );
          } else if (winningSeatIds.length > 0) {
            chipFlight.sweepChips({
              zoneKey: winId,
              toEl: seatRefs.current[winningSeatIds[0]],
              duration: 460,
            });
          } else if (totalOtherWin > 0) {
            chipFlight.sweepChips({
              zoneKey: winId,
              toEl: onlinePlayersBtnRef.current,
              duration: 460,
            });
          } else {
            chipFlight.sweepChips({
              zoneKey: winId,
              toEl: arenaCenterRef.current,
              duration: 420,
            });
          }

          winningSeatIds.slice(0, 3).forEach((sid, idx) => {
            chipFlight.throwChip({
              fromEl: zoneRefs.current[winId],
              toEl: seatRefs.current[sid],
              value: 100,
              size: 19,
              delay: idx * 70,
              persist: false,
              fadeOutOnLand: true,
              owner: 'seat',
            });
          });
        }, 320);

        spinTimerRef.current = window.setTimeout(() => {
          if (!mountedRef.current) return;
          setShowVictory(false);
          setWinnerBrand(null);
          chipFlight.clearAll();
          setTablePools(EMPTY_CAR_NUMS());
          setMyBets(EMPTY_CAR_NUMS());
          seatBetsRef.current = {};
          setSeatWinFloats({});
          setOtherWinFloat(null);

          // Remove busted (< 1 balance) players & bring in replacements (2000-5000 balance)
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
            flashToast(`${exitedNames[0]} exited · ${newest.fullName} joined (₹${newest.balance})`);
          }
          if (joinedOnline.length > 0) {
            setOnlinePlayers(onlinePlayersRef.current.map((p) => ({ ...p })));
            if (joinedSeats.length === 0) {
              const newestOp = joinedOnline[0];
              flashToast(`${exitedOnline[0]} exited · ${newestOp.name} joined (₹${newestOp.balance})`);
            }
          }

          setPeriod((p) => p + 1);
          setPhase('betting');
          setTimer(14);
        }, 3200);
      }
    );
  }, [flashToast, chipFlight]);

  useEffect(() => {
    if (phase !== 'betting') return;
    const iv = window.setInterval(() => {
      setTimer((prev) => {
        if (prev > 1) return prev - 1;
        setPhase('spinning');
        runCarSpin();
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(iv);
  }, [phase, runCarSpin]);

  const placeCarBet = (brandId: CarBrandId) => {
    if (phase !== 'betting') {
      flashDrawing('The game is drawing a lottery, waiting for the next round!');
      return;
    }
    if (player.balance < selectedChip) {
      soundFX.playLoss();
      flashToast('Insufficient balance! Tap Add Cash.');
      onOpenLobbyModal('add_cash');
      return;
    }
    soundFX.playClick();
    onAdjustBalance(-selectedChip, `Car Roulette (${CAR_MAP[brandId].name})`, selectedChip);
    setMyBets((prev) => ({ ...prev, [brandId]: prev[brandId] + selectedChip }));
    setTablePools((prev) => ({ ...prev, [brandId]: prev[brandId] + selectedChip }));
    chipFlight.throwChip({
      fromEl: playerBalanceRef.current,
      fromFallback: { x: 0.5, y: 0.86 },
      toEl: zoneRefs.current[brandId],
      value: selectedChip,
      size: 21,
      scatter: 0.26,
      zoneKey: brandId,
      maxZoneChips: 14,
      owner: 'self',
      reactOnThrow: true,
    });
  };

  const handleRepeat = () => {
    if (phase !== 'betting') {
      flashDrawing('The game is drawing a lottery, waiting for the next round!');
      return;
    }
    const needed = Object.values(lastRoundBets).reduce((a, b) => a + b, 0);
    if (needed <= 0) {
      flashToast('Place a bet first to use REPEAT.');
      return;
    }
    if (player.balance < needed) {
      soundFX.playLoss();
      flashToast('Not enough balance for REPEAT!');
      onOpenLobbyModal('add_cash');
      return;
    }
    soundFX.playCoin();
    onAdjustBalance(-needed, 'Car Roulette Repeat', needed);
    setMyBets((prev) => {
      const next = { ...prev };
      (Object.keys(lastRoundBets) as CarBrandId[]).forEach((k) => {
        next[k] += lastRoundBets[k];
      });
      return next;
    });
    setTablePools((prev) => {
      const next = { ...prev };
      (Object.keys(lastRoundBets) as CarBrandId[]).forEach((k) => {
        next[k] += lastRoundBets[k];
      });
      return next;
    });
    (Object.keys(lastRoundBets) as CarBrandId[]).forEach((k, zIdx) => {
      if (lastRoundBets[k] > 0) {
        chipFlight.throwBurst(
          lastRoundBets[k],
          {
            fromEl: playerBalanceRef.current,
            fromFallback: { x: 0.5, y: 0.86 },
            toEl: zoneRefs.current[k],
            size: 21,
            scatter: 0.26,
            zoneKey: k,
            maxZoneChips: 14,
            owner: 'self',
            reactOnThrow: true,
          },
          3,
          55 + zIdx * 10
        );
      }
    });
    flashToast(`Repeat ₹${needed} placed!`);
  };

  const recent6 = history.slice(-6);
  const circ = 2 * Math.PI * 36;
  const ringOffset = circ * (1 - (phase === 'betting' ? timer / 14 : 1));

  return (
    <div className="fixed inset-0 z-40 bg-[#080b14] flex items-center justify-center sm:py-3">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-cyan-400/30 sm:shadow-[0_24px_70px_rgba(0,0,0,0.9)] bg-gradient-to-b from-[#130e1c] via-[#0e1629] to-[#121926] overflow-hidden flex flex-col select-none">
        {/* ================= TOP BAR ================= */}
        <div className="relative z-20 shrink-0 flex items-start justify-between px-3 pt-2.5">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setSubModal('menu');
            }}
            aria-label="Game menu"
            className="w-10 h-10 rounded-full bg-[#132945] border-2 border-cyan-300/60 text-cyan-200 flex items-center justify-center active:scale-90 transition cursor-pointer shadow"
          >
            <List className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenLobbyModal('bonus_pot');
              }}
              className="relative flex flex-col items-center active:scale-90 transition cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full overflow-hidden border border-amber-300/40 bg-[#2a0b10] shadow">
                <img
                  src="/assets/sprites/modal_bonus_pot.png"
                  alt="Bonus Pot"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_20%] scale-[1.35]"
                />
              </div>
              <span className="absolute -top-1 -right-2.5 px-1.5 py-[0.5px] rounded-full bg-[#ea2815] border border-amber-200/80 text-[8.5px] font-black text-white tabular-nums shadow">
                ₹{(player.gullakBalance || 0).toFixed(2)}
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
              <div className="w-9 h-9 rounded-full overflow-hidden border border-amber-300/60 bg-[#3a2604] shadow">
                <img
                  src="/assets/sprites/dvt/add_cash_coin.png"
                  alt="Add Cash"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_14%] scale-[1.24]"
                />
              </div>
              <span className="notif-ring absolute -top-0.5 right-0 w-2 h-2 rounded-full bg-red-500 border border-white" />
              <span className="-mt-1 text-[9.5px] font-black text-amber-200 drop-shadow-[0_1px_2px_#000] whitespace-nowrap">
                Add Cash
              </span>
            </button>
          </div>
        </div>

        {/* ================= GOLDEN CAR ROULETTE MARQUEE SIGN + LIVE TICKER ================= */}
        <div className="relative z-20 shrink-0 flex flex-col items-center -mt-1 mb-1 px-3">
          <img
            src="/assets/sprites/car/header_sign.png"
            alt="CAR ROULETTE"
            referrerPolicy="no-referrer"
            className="h-[36px] w-auto object-contain drop-shadow-[0_3px_10px_rgba(0,0,0,0.85)]"
          />
          {/* Live Winner Ticker Strip Directly Under Header Sign (matching screenshot) */}
          <div className="pointer-events-none mt-0.5 w-full max-w-[360px] h-[18px] rounded-[4px] bg-[#081529]/90 border border-cyan-400/35 flex items-center overflow-hidden px-1.5 shadow">
            <Volume2 className="w-3 h-3 text-sky-300 shrink-0 mr-1" />
            <div className="overflow-hidden flex-1">
              <div className="animate-marquee text-[9.5px] font-bold leading-none">
                {[...TICKER_ANNOUNCEMENTS, ...TICKER_ANNOUNCEMENTS].map((item, idx) => (
                  <span key={idx} className="inline-flex items-center mr-6">
                    <span className="text-[#8ae3ff]">{item.vip}</span>
                    <span className="mx-1 text-white">Won</span>
                    <span className="text-[#ffd23f]">{item.amount}</span>
                    <span className="mx-1 text-white">in</span>
                    <span className="text-[#ff5947]">{item.game}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ================= MAIN 24-SLOT BLUE CAR ROULETTE BOARD + OVERLAPPING SIDE VIP SEATS ================= */}
        <div className="relative shrink-0 px-1.5 flex items-center justify-center">
          {/* Left 3 VIP Seats — overlapping outer left edge of board like reference screenshot */}
          <div className="pointer-events-none absolute left-[1px] top-[10%] bottom-[10%] w-[60px] min-[390px]:w-[64px] flex flex-col justify-between items-center z-30">
            {seats
              .filter((s) => s.side === 'left')
              .map((seat) => {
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
                    aria-label={`View ${seat.name}`}
                    data-testid={`car-seat-${seat.id}`}
                    className={`pointer-events-auto relative flex flex-col items-center w-full transition-all duration-300 cursor-pointer ${
                      phase === 'betting' || phase === 'result'
                        ? 'translate-x-0 opacity-100'
                        : '-translate-x-10 opacity-0 pointer-events-none'
                    }`}
                  >
                    {seatWin && (
                      <span className="pointer-events-none absolute -top-4 left-1/2 z-40 px-1.5 py-[0.5px] rounded-full bg-black/85 border border-[#a8ff47]/80 text-[9.5px] font-black text-[#a8ff47] tabular-nums whitespace-nowrap animate-win-float">
                        +₹{seatWin}
                      </span>
                    )}
                    {isJustJoined && !seatWin && (
                      <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-40 px-1 py-[0.5px] rounded-full bg-emerald-600 border border-emerald-200 text-[6.5px] font-black text-white shadow animate-bounce">
                        NEW
                      </span>
                    )}
                    {hasMagic && (
                      <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 z-40 text-[26px] animate-bounce">
                        {magicFx.icon}
                      </span>
                    )}
                    <img
                      src={seat.frameSprite}
                      alt={seat.name}
                      referrerPolicy="no-referrer"
                      className={`w-[54px] h-[54px] min-[390px]:w-[58px] min-[390px]:h-[58px] sm:w-[60px] sm:h-[60px] aspect-square shrink-0 rounded-full object-cover transition ${
                        seatWin
                          ? 'ring-2 ring-[#ffe873] drop-shadow-[0_0_10px_rgba(168,255,71,0.95)]'
                          : isJustJoined
                          ? 'ring-2 ring-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                          : 'drop-shadow-[0_3px_8px_rgba(0,0,0,0.9)]'
                      }`}
                    />
                    <span className="-mt-1.5 px-1.5 py-[0.5px] rounded bg-black/75 border border-white/10 text-[9px] font-bold text-[#ffdc9c] truncate max-w-[62px] shadow">
                      {seat.name}
                    </span>
                  </button>
                );
              })}
          </div>

          {/* Wide 7x7 Blue Car Roulette Board */}
          <div
            data-testid="car-roulette-board"
            className="relative w-[min(calc(100%-24px),392px,43dvh)] aspect-square mx-auto rounded-[13px] bg-gradient-to-b from-[#1a56c4] via-[#134299] to-[#174db0] p-[4px] border-2 border-[#39b6ff]/75 shadow-[0_0_24px_rgba(30,130,255,0.45)]"
          >
            <div className="w-full h-full grid grid-cols-7 grid-rows-7 gap-[2.5px]">
              {/* 24 Perimeter Circular Car Brand Medallions */}
              {CAR_TRACK_24.map((slot) => {
                const brand = CAR_MAP[slot.brandId];
                const trailPos = trailSlots.indexOf(slot.index);
                const isHead = trailPos === 0;
                const isTrail1 = trailPos === 1;
                const isTrail2 = trailPos === 2;
                const isTrail3 = trailPos === 3;

                return (
                  <div
                    key={slot.index}
                    style={{ gridRow: slot.row, gridColumn: slot.col }}
                    className={`relative rounded-full flex items-center justify-center p-[1px] transition-transform duration-75 ${
                      isHead
                        ? 'ring-[3px] ring-white shadow-[0_0_16px_#ff5cf4,0_0_10px_#fff] scale-110 z-20'
                        : isTrail1
                        ? 'ring-2 ring-[#f48cff] shadow-[0_0_10px_#d946ef] z-10'
                        : isTrail2
                        ? 'ring-2 ring-[#c084fc]/70'
                        : isTrail3
                        ? 'ring-1 ring-[#a855f7]/45'
                        : ''
                    }`}
                  >
                    <img
                      src={brand.logo}
                      alt={brand.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-full object-contain scale-[1.03] drop-shadow"
                    />
                  </div>
                );
              })}

              {/* Center 5x5 Futuristic Racing Arena */}
              <div
                ref={arenaCenterRef}
                className="relative col-start-2 col-end-7 row-start-2 row-end-7 rounded-[9px] overflow-hidden bg-[#0a1a36] border-2 border-cyan-400/55 flex flex-col justify-between"
              >
                {/* Top Racing Track + Glowing Speedometer Dial */}
                <div className="relative flex-1 overflow-hidden flex flex-col items-center justify-center pt-1">
                  <img
                    src="/assets/sprites/car/track_bg.jpg"
                    alt="Race track"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover opacity-90 pointer-events-none"
                  />

                  {/* Speedometer Countdown Ring */}
                  <div className="relative z-10 w-[60px] h-[60px] sm:w-[68px] sm:h-[68px] rounded-full bg-gradient-to-b from-[#2b3b54] to-[#0c1829] border-2 border-cyan-300/85 shadow-[0_0_20px_rgba(0,220,255,0.7)] flex items-center justify-center">
                    <svg
                      viewBox="0 0 84 84"
                      className={`absolute inset-0 w-full h-full -rotate-90 ${
                        phase === 'spinning' ? 'animate-spin' : ''
                      }`}
                    >
                      <circle cx="42" cy="42" r="36" fill="none" stroke="#1e293b" strokeWidth="5" />
                      <circle
                        cx="42"
                        cy="42"
                        r="36"
                        fill="none"
                        stroke="#22ff66"
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={circ}
                        strokeDashoffset={phase === 'spinning' ? circ * 0.45 : ringOffset}
                        className="transition-all duration-500"
                      />
                    </svg>
                    <div className="w-[70%] h-[70%] rounded-full bg-gradient-to-b from-[#077694] to-[#04415e] flex items-center justify-center shadow-inner">
                      <span className="font-mono text-[23px] sm:text-[26px] font-black text-[#d8ffff] drop-shadow-[0_0_8px_#00f7ff] tabular-nums leading-none">
                        {phase === 'betting' ? timer : 0}
                      </span>
                    </div>
                  </div>

                  <div className="relative z-10 text-[12.5px] sm:text-[14px] font-black text-white drop-shadow-[0_2px_4px_#000] mt-0.5 tracking-wide">
                    {phase === 'betting' ? 'Bet Time ..' : 'Showdown ..'}
                  </div>
                </div>

                {/* Middle 3-Column Last Big-Car Hit Timestamps */}
                <div className="grid grid-cols-3 divide-x divide-cyan-300/25 bg-gradient-to-b from-[#0c5c94] via-[#0b4b7a] to-[#083459] py-1.5 px-1 border-y border-cyan-300/35">
                  {(['ferrari', 'lambo', 'maserati'] as const).map((bigId) => (
                    <div key={bigId} className="flex flex-col items-center text-center min-w-0">
                      <img
                        src={CAR_MAP[bigId].logo}
                        alt={CAR_MAP[bigId].name}
                        referrerPolicy="no-referrer"
                        className="w-[30px] h-[30px] sm:w-[34px] sm:h-[34px] rounded-full object-contain drop-shadow"
                      />
                      <span className="mt-0.5 text-[8px] sm:text-[8.5px] font-bold text-cyan-50 tabular-nums whitespace-nowrap">
                        {lastBigTimes[bigId]}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Bottom 6-Icon Car Road + Purple Trend Button */}
                <div className="bg-[#061c38] px-1.5 py-1 flex items-center justify-between gap-1">
                  <div className="flex items-center justify-between flex-1 min-w-0 gap-0.5">
                    {recent6.map((bid, idx) => (
                      <div key={idx} className="relative w-[22px] h-[22px] sm:w-[24px] sm:h-[24px] flex items-center justify-center">
                        {idx === recent6.length - 1 && (
                          <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-1 py-[0.5px] rounded-[3px] bg-[#ea2414] text-[6.5px] font-black text-amber-200 leading-none shadow">
                            NEW
                          </span>
                        )}
                        <img
                          src={CAR_MAP[bid].logo}
                          alt={CAR_MAP[bid].name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-contain drop-shadow"
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setSubModal('trend');
                    }}
                    aria-label="Open Car Roulette Trend"
                    className="w-[30px] h-[22px] rounded-[5px] bg-gradient-to-b from-[#8b8df0] to-[#4f52b8] border border-indigo-200/75 text-white flex items-center justify-center active:scale-90 transition cursor-pointer shrink-0 shadow"
                  >
                    <TrendingUp className="w-3.5 h-3.5 stroke-[2.8]" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right 3 VIP Seats — overlapping outer right edge of board like reference screenshot */}
          <div className="pointer-events-none absolute right-[1px] top-[10%] bottom-[10%] w-[60px] min-[390px]:w-[64px] flex flex-col justify-between items-center z-30">
            {seats
              .filter((s) => s.side === 'right')
              .map((seat) => {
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
                    aria-label={`View ${seat.name}`}
                    data-testid={`car-seat-${seat.id}`}
                    className={`pointer-events-auto relative flex flex-col items-center w-full transition-all duration-300 cursor-pointer ${
                      phase === 'betting' || phase === 'result'
                        ? 'translate-x-0 opacity-100'
                        : 'translate-x-10 opacity-0 pointer-events-none'
                    }`}
                  >
                    {seatWin && (
                      <span className="pointer-events-none absolute -top-4 left-1/2 z-40 px-1.5 py-[0.5px] rounded-full bg-black/85 border border-[#a8ff47]/80 text-[9.5px] font-black text-[#a8ff47] tabular-nums whitespace-nowrap animate-win-float">
                        +₹{seatWin}
                      </span>
                    )}
                    {isJustJoined && !seatWin && (
                      <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-40 px-1 py-[0.5px] rounded-full bg-emerald-600 border border-emerald-200 text-[6.5px] font-black text-white shadow animate-bounce">
                        NEW
                      </span>
                    )}
                    {hasMagic && (
                      <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 z-40 text-[26px] animate-bounce">
                        {magicFx.icon}
                      </span>
                    )}
                    <img
                      src={seat.frameSprite}
                      alt={seat.name}
                      referrerPolicy="no-referrer"
                      className={`w-[54px] h-[54px] min-[390px]:w-[58px] min-[390px]:h-[58px] sm:w-[60px] sm:h-[60px] aspect-square shrink-0 rounded-full object-cover transition ${
                        seatWin
                          ? 'ring-2 ring-[#ffe873] drop-shadow-[0_0_10px_rgba(168,255,71,0.95)]'
                          : isJustJoined
                          ? 'ring-2 ring-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                          : 'drop-shadow-[0_3px_8px_rgba(0,0,0,0.9)]'
                      }`}
                    />
                    <span className="-mt-1.5 px-1.5 py-[0.5px] rounded bg-black/75 border border-white/10 text-[9px] font-bold text-[#ffdc9c] truncate max-w-[62px] shadow">
                      {seat.name}
                    </span>
                  </button>
                );
              })}
          </div>

          {drawingNotice && (
            <div className="pointer-events-none absolute inset-x-0 top-[76%] z-40 bg-black/82 py-2 px-3 text-center text-[12px] font-bold text-white border-y border-white/15">
              {drawingNotice}
            </div>
          )}
        </div>

        {/* ================= 4x2 FUTURISTIC HEX-BLUE CAR BETTING CARDS ================= */}
        <div className="relative z-30 flex-1 min-h-0 px-2.5 pt-1 flex flex-col justify-center">
          <div className="grid grid-cols-4 gap-1.5">
            {CAR_BRANDS.map((brand) => {
              const poolAmt = tablePools[brand.id];
              const myAmt = myBets[brand.id];
              const isWin = phase === 'result' && winnerBrand === brand.id;

              return (
                <button
                  key={brand.id}
                  ref={(el) => {
                    zoneRefs.current[brand.id] = el;
                  }}
                  type="button"
                  onClick={() => placeCarBet(brand.id)}
                  className={`relative h-[clamp(62px,9.8dvh,80px)] rounded-[7px] overflow-hidden flex flex-col items-center justify-between py-1 px-1 border transition cursor-pointer bg-gradient-to-b from-[#071836] via-[#0b2a5e] to-[#114ea8] ${
                    isWin
                      ? 'border-white ring-2 ring-cyan-300 shadow-[0_0_20px_rgba(0,238,255,0.95)] brightness-125'
                      : 'border-[#298cff]/70 active:scale-[0.97] active:brightness-115'
                  }`}
                >
                  {/* Subtle Cyber Dot-Hex Overlay */}
                  <span
                    className="pointer-events-none absolute inset-0 opacity-25"
                    style={{
                      backgroundImage:
                        'radial-gradient(circle, rgba(120,215,255,0.75) 1px, transparent 1px)',
                      backgroundSize: '8px 8px',
                    }}
                  />

                  {/* Top Yellow Pool Counter */}
                  <span className="relative z-20 text-[11px] font-black text-[#ffe440] tabular-nums leading-none drop-shadow-[0_1px_2px_#000]">
                    {poolAmt > 0 ? poolAmt : '\u00A0'}
                  </span>

                  {/* Large Car Medallion + Bold Outlined Multiplier */}
                  <div className="relative z-10 flex flex-col items-center justify-center flex-1">
                    <img
                      src={brand.logo}
                      alt={brand.name}
                      referrerPolicy="no-referrer"
                      className="w-[40px] h-[40px] sm:w-[44px] sm:h-[44px] rounded-full object-contain drop-shadow"
                    />
                    <span
                      className="-mt-2.5 text-[16px] sm:text-[17px] font-black text-white tracking-tight leading-none"
                      style={{
                        textShadow:
                          '0 1.5px 0 #000, 0 -1px 0 #000, 1.5px 0 0 #000, -1.5px 0 0 #000, 0 0 8px rgba(0,217,255,0.65)',
                      }}
                    >
                      x{brand.multiplier}
                    </span>
                  </div>

                  {/* Player Own Wager Badge */}
                  {myAmt > 0 && (
                    <span className="absolute bottom-0.5 right-1 z-20 px-1 rounded bg-black/75 text-[9.5px] font-black text-[#6bff52] tabular-nums">
                      ₹{myAmt}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Period Row Below Cards Matching Reference Photo */}
          <div className="text-center text-[11px] font-bold text-slate-300/85 mt-1 tabular-nums">
            Period{' '}
            <span className="px-2 py-0.5 rounded bg-black/55 border border-white/10 text-white font-extrabold">
              {period}
            </span>
          </div>

          {activeEmote && (
            <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-2xl bg-black/85 border border-cyan-300 text-center shadow-xl">
              <span className={activeEmote.length <= 3 ? 'text-4xl' : 'text-xs font-extrabold text-cyan-200'}>
                {activeEmote}
              </span>
            </div>
          )}
        </div>

        {/* ================= LOWER ACTION BAR + STEEL BALANCE ARCH ================= */}
        <div className="relative z-20 shrink-0 px-3 pt-0.5 flex items-end justify-between">
          <div className="flex items-center gap-2.5 pb-1">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('jackpot');
              }}
              aria-label="Lucky 3Patti Jackpot"
              className="active:scale-92 transition cursor-pointer"
            >
              <img
                src="/assets/sprites/dvt/jackpot_badge.png"
                alt="Jackpot"
                referrerPolicy="no-referrer"
                className="w-[48px] h-[48px] object-contain"
              />
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('emote');
              }}
              aria-label="Open Chat"
              className="w-10 h-10 rounded-full bg-[#132945] border-2 border-cyan-300/50 text-cyan-100 flex items-center justify-center active:scale-90 transition cursor-pointer"
            >
              <MessageCircle className="w-5 h-5 fill-cyan-100/90 text-[#0c1f36]" />
            </button>
          </div>

          <div
            ref={playerBalanceRef}
            className="relative -mb-[2px] px-3.5 pt-1.5 pb-1 rounded-t-2xl bg-gradient-to-b from-[#455166] to-[#2e3747] border-t-2 border-x-2 border-[#7f90ad] shadow"
          >
            <div className="px-4 py-[2px] rounded-full bg-[#121824] text-[12px] font-black text-[#ffdf66] tabular-nums text-center min-w-[92px]">
              ₹{player.balance.toFixed(2)}
            </div>
          </div>

          <div className="flex items-center gap-2.5 pb-1">
            <button
              ref={onlinePlayersBtnRef}
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubModal('players');
              }}
              aria-label="Online players"
              className={`relative w-10 h-10 rounded-full bg-[#132945] border-2 text-cyan-100 flex items-center justify-center active:scale-90 transition cursor-pointer ${
                otherWinFloat !== null
                  ? 'border-[#a8ff47] ring-2 ring-[#a8ff47] shadow-[0_0_16px_rgba(168,255,71,0.95)] scale-105'
                  : otherThrowPulse
                  ? 'border-amber-300 scale-105 shadow-[0_0_10px_rgba(251,191,36,0.75)]'
                  : 'border-cyan-300/50'
              }`}
            >
              {otherWinFloat !== null && (
                <span className="pointer-events-none absolute -top-7 left-1/2 z-50 px-2 py-[1.5px] rounded-full bg-black/85 border border-[#a8ff47] text-[11px] font-black text-[#a8ff47] tabular-nums whitespace-nowrap animate-win-float">
                  +₹{otherWinFloat}
                </span>
              )}
              <Users className="w-5 h-5" />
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
              aria-label="Bet chips"
              className="w-10 h-10 rounded-full active:scale-90 transition cursor-pointer"
            >
              <img
                src="/assets/sprites/dvt/btn_gear_chip.png"
                alt="Bet Chips"
                referrerPolicy="no-referrer"
                className="w-full h-full rounded-full object-contain"
              />
            </button>
          </div>
        </div>

        {/* ================= BOTTOM 4 CHIPS + EXACT ORANGE REPEAT BUTTON ================= */}
        <div className="relative z-20 shrink-0 bg-gradient-to-b from-[#333c4d] via-[#222936] to-[#151a24] border-t-2 border-[#7f90ad] px-2.5 py-1.5 flex items-center justify-between gap-1.5">
          {chipSlots.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSelectedChip(val);
              }}
              className="cursor-pointer rounded-full"
            >
              <CasinoChip
                value={val}
                size="tray"
                selected={selectedChip === val}
                dimmed={player.balance < val && selectedChip !== val}
              />
            </button>
          ))}

          <button
            type="button"
            onClick={handleRepeat}
            aria-label="Repeat previous bet"
            className="w-[52px] h-[52px] min-[375px]:w-[58px] min-[375px]:h-[58px] sm:w-[62px] sm:h-[62px] rounded-full active:scale-92 transition cursor-pointer shrink-0"
          >
            <img
              src="/assets/sprites/car/btn_repeat.png"
              alt="REPEAT"
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]"
            />
          </button>
        </div>

        {/* GPU-Accelerated Smooth Chip Flight Layer */}
        <ChipFlightOverlay controller={chipFlight} className="z-[36]" />

        {/* ================= SHOWDOWN SPORTS CAR VICTORY BANNER (97cc1311.jpg) ================= */}
        {showVictory && winnerBrand && (
          <div className="pointer-events-none absolute inset-0 z-40 bg-black/68 flex flex-col items-center justify-center px-4">
            <div className="w-full flex flex-col items-center animate-victory-pop">
              <div className="relative flex items-center justify-center">
                <img
                  src="/assets/sprites/car/car_showdown.png"
                  alt={CAR_MAP[winnerBrand].name}
                  referrerPolicy="no-referrer"
                  className="w-[245px] h-auto object-contain drop-shadow-[0_10px_24px_rgba(0,180,255,0.65)]"
                />
                <img
                  src={CAR_MAP[winnerBrand].logo}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute -left-2 -top-2 w-12 h-12 rounded-full object-contain drop-shadow-[0_0_12px_rgba(255,255,255,0.9)]"
                />
                <span
                  className="absolute right-1 bottom-2 font-arcade text-[40px] text-[#ffe23b] leading-none"
                  style={{ textShadow: '0 2px 0 #5c3300, 0 4px 12px rgba(0,0,0,0.85)' }}
                >
                  x{CAR_MAP[winnerBrand].multiplier}
                </span>
              </div>

              <div className="mt-2 w-[92%] py-2.5 bg-gradient-to-r from-transparent via-[#0b8cff] to-transparent border-y border-cyan-300/60 text-center shadow-[0_0_30px_rgba(11,140,255,0.85)]">
                <span
                  className="text-[28px] font-black text-[#ffe64d] tracking-wide"
                  style={{ textShadow: '0 2px 6px rgba(0,0,0,0.75)' }}
                >
                  {CAR_MAP[winnerBrand].name}
                </span>
              </div>
            </div>
          </div>
        )}

        {roomToast && (
          <div className="pointer-events-none absolute top-[62px] left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-black/88 border border-cyan-300 text-xs font-black text-cyan-200 shadow-xl whitespace-nowrap">
            {roomToast}
          </div>
        )}
      </div>

      {/* Car Trend Modal */}
      {subModal === 'trend' && (
        <div className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-3">
          <div className="w-full max-w-[380px] rounded-2xl bg-[#111b33] border-2 border-cyan-400/45 shadow-2xl overflow-hidden">
            <div className="relative bg-[#0a1224] py-3 px-4 border-b border-white/10 text-center">
              <h3 className="text-[18px] font-black text-white">Car Roulette Trend</h3>
              <button
                type="button"
                onClick={() => setSubModal(null)}
                aria-label="Close trend"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-2 border-white/80 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[3]" />
              </button>
            </div>
            <div className="p-3 space-y-3">
              <div className="grid grid-cols-4 gap-1.5">
                {CAR_BRANDS.map((b) => {
                  const cnt = history.filter((h) => h === b.id).length;
                  return (
                    <div key={b.id} className="rounded-lg bg-[#192847] p-1.5 flex flex-col items-center">
                      <img src={b.logo} alt={b.name} referrerPolicy="no-referrer" className="w-8 h-8 rounded-full" />
                      <span className="text-[10px] font-black text-amber-300">x{b.multiplier}</span>
                      <span className="text-[10px] font-bold text-cyan-200">{cnt} hits</span>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-6 gap-1.5 bg-[#0a1326] p-2 rounded-xl">
                {history.slice(-24).map((bid, i, arr) => (
                  <div
                    key={i}
                    className={`relative rounded-full p-0.5 flex items-center justify-center ${
                      i === arr.length - 1 ? 'ring-2 ring-amber-300' : ''
                    }`}
                  >
                    <img src={CAR_MAP[bid].logo} alt="" referrerPolicy="no-referrer" className="w-7 h-7 rounded-full" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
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
          onSendEmote={(c) => {
            setActiveEmote(c);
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
            flashToast(`Sent ${icon} ${label} to ${targetName}!`);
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
