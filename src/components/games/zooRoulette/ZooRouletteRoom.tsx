import React, { useCallback, useEffect, useRef, useState } from 'react';
import { List, MessageCircle, TrendingUp, Users, X } from 'lucide-react';
import { ModalType, PlayerState } from '../../../types/app';
import { useZooAudio } from './useZooAudio';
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

type ZooOutcomeId =
  | 'pigeon'
  | 'swallow'
  | 'peacock'
  | 'eagle'
  | 'rabbit'
  | 'monkey'
  | 'panda'
  | 'lion'
  | 'shark'
  | 'goldshark'
  | 'winmore'
  | 'takeall';

type ZooBetId =
  | 'bird'
  | 'shark'
  | 'beast'
  | 'pigeon'
  | 'peacock'
  | 'panda'
  | 'monkey'
  | 'swallow'
  | 'eagle'
  | 'lion'
  | 'rabbit';

interface ZooOutcomeDef {
  id: ZooOutcomeId;
  name: string;
  sprite: string;
  multiplier: number;
  group: 'bird' | 'beast' | 'shark' | 'special';
  weight: number;
  tag?: string;
}

const ZOO_OUTCOMES: Record<ZooOutcomeId, ZooOutcomeDef> = {
  pigeon: { id: 'pigeon', name: 'Pigeon', sprite: '/assets/sprites/zoo/animal_pigeon.png', multiplier: 8, group: 'bird', weight: 11 },
  swallow: { id: 'swallow', name: 'Swallow', sprite: '/assets/sprites/zoo/animal_swallow.png', multiplier: 6, group: 'bird', weight: 15 },
  peacock: { id: 'peacock', name: 'Peacock', sprite: '/assets/sprites/zoo/animal_peacock.png', multiplier: 8, group: 'bird', weight: 11 },
  eagle: { id: 'eagle', name: 'Eagle', sprite: '/assets/sprites/zoo/animal_eagle.png', multiplier: 12, group: 'bird', weight: 7.5 },
  rabbit: { id: 'rabbit', name: 'Rabbit', sprite: '/assets/sprites/zoo/animal_rabbit.png', multiplier: 6, group: 'beast', weight: 15 },
  monkey: { id: 'monkey', name: 'Monkey', sprite: '/assets/sprites/zoo/animal_monkey.png', multiplier: 8, group: 'beast', weight: 11 },
  panda: { id: 'panda', name: 'Panda', sprite: '/assets/sprites/zoo/animal_panda.png', multiplier: 8, group: 'beast', weight: 11 },
  lion: { id: 'lion', name: 'Lion', sprite: '/assets/sprites/zoo/animal_lion.png', multiplier: 12, group: 'beast', weight: 7.5 },
  shark: { id: 'shark', name: 'Shark', sprite: '/assets/sprites/zoo/animal_shark.png', multiplier: 24, group: 'shark', weight: 3.5, tag: 'x24' },
  goldshark: { id: 'goldshark', name: 'Gold Shark', sprite: '/assets/sprites/zoo/animal_goldshark.png', multiplier: 100, group: 'shark', weight: 1.0, tag: 'x100' },
  winmore: { id: 'winmore', name: 'Win more', sprite: '/assets/sprites/zoo/icon_winmore.png', multiplier: 2, group: 'special', weight: 3.5 },
  takeall: { id: 'takeall', name: 'Take All', sprite: '/assets/sprites/zoo/icon_takeall.png', multiplier: 0, group: 'special', weight: 3.0 },
};

// Exact 28-slot clockwise perimeter track (9 cols x 7 rows) verified directly from a770837e.jpg
const ZOO_TRACK_28: Array<{ index: number; row: number; col: number; outcome: ZooOutcomeId }> = [
  // Top row (9 cols: 0..8)
  { index: 0, row: 1, col: 1, outcome: 'pigeon' },
  { index: 1, row: 1, col: 2, outcome: 'swallow' },
  { index: 2, row: 1, col: 3, outcome: 'swallow' },
  { index: 3, row: 1, col: 4, outcome: 'swallow' },
  { index: 4, row: 1, col: 5, outcome: 'goldshark' },
  { index: 5, row: 1, col: 6, outcome: 'rabbit' },
  { index: 6, row: 1, col: 7, outcome: 'rabbit' },
  { index: 7, row: 1, col: 8, outcome: 'rabbit' },
  { index: 8, row: 1, col: 9, outcome: 'monkey' },
  // Right col (5 rows: 9..13)
  { index: 9, row: 2, col: 9, outcome: 'monkey' },
  { index: 10, row: 3, col: 9, outcome: 'monkey' },
  { index: 11, row: 4, col: 9, outcome: 'takeall' },
  { index: 12, row: 5, col: 9, outcome: 'panda' },
  { index: 13, row: 6, col: 9, outcome: 'panda' },
  // Bottom row right->left (9 cols: 14..22)
  { index: 14, row: 7, col: 9, outcome: 'panda' },
  { index: 15, row: 7, col: 8, outcome: 'lion' },
  { index: 16, row: 7, col: 7, outcome: 'lion' },
  { index: 17, row: 7, col: 6, outcome: 'lion' },
  { index: 18, row: 7, col: 5, outcome: 'shark' },
  { index: 19, row: 7, col: 4, outcome: 'eagle' },
  { index: 20, row: 7, col: 3, outcome: 'eagle' },
  { index: 21, row: 7, col: 2, outcome: 'eagle' },
  { index: 22, row: 7, col: 1, outcome: 'peacock' },
  // Left col bottom->top (5 rows: 23..27)
  { index: 23, row: 6, col: 1, outcome: 'peacock' },
  { index: 24, row: 5, col: 1, outcome: 'peacock' },
  { index: 25, row: 4, col: 1, outcome: 'winmore' },
  { index: 26, row: 3, col: 1, outcome: 'pigeon' },
  { index: 27, row: 2, col: 1, outcome: 'pigeon' },
];

const ZOO_SEATS: TableSeat[] = [
  { id: 'zoo-s1', name: 'Shubham ..', fullName: 'Shubham Raj', region: 'India Delhi', balance: 3420, vip: 7, sprite: '/assets/sprites/dvt/seat_2.png', frameSprite: '/assets/sprites/dvt/seat_frame_2.png', side: 'left', ringClass: 'from-fuchsia-200 via-purple-400 to-indigo-700', badgeBg: 'bg-purple-700' },
  { id: 'zoo-s2', name: 'Purushot..', fullName: 'Purushottam K', region: 'India Bihar', balance: 2940, vip: 4, sprite: '/assets/sprites/dvt/seat_1.png', frameSprite: '/assets/sprites/dvt/seat_frame_1.png', side: 'left', ringClass: 'from-amber-200 via-amber-400 to-orange-600', badgeBg: 'bg-amber-600' },
  { id: 'zoo-s3', name: 'Kaif Kha..', fullName: 'Kaif Khan', region: 'India UP', balance: 4190, vip: 3, sprite: '/assets/sprites/dvt/seat_4.png', frameSprite: '/assets/sprites/dvt/seat_frame_3.png', side: 'left', ringClass: 'from-sky-200 via-cyan-400 to-blue-700', badgeBg: 'bg-sky-600' },
  { id: 'zoo-s4', name: 'PR KR', fullName: 'PR KR King', region: 'India Mumbai', balance: 4680, vip: 7, sprite: '/assets/sprites/dvt/seat_4.png', frameSprite: '/assets/sprites/dvt/seat_frame_2.png', side: 'right', ringClass: 'from-fuchsia-200 via-purple-400 to-indigo-700', badgeBg: 'bg-purple-700' },
  { id: 'zoo-s5', name: 'ADRIJA B..', fullName: 'ADRIJA Biswas', region: 'India Kolkata', balance: 3250, vip: 4, sprite: '/assets/sprites/dvt/seat_1.png', frameSprite: '/assets/sprites/dvt/seat_frame_5.png', side: 'right', ringClass: 'from-amber-200 via-yellow-400 to-orange-600', badgeBg: 'bg-amber-600' },
  { id: 'zoo-s6', name: 'Knowledg..', fullName: 'Knowledge Hub', region: 'India Pune', balance: 2510, vip: 6, sprite: '/assets/sprites/dvt/seat_5.png', frameSprite: '/assets/sprites/dvt/seat_frame_6.png', side: 'right', ringClass: 'from-yellow-200 via-amber-400 to-red-600', badgeBg: 'bg-red-600' },
];

const INITIAL_ZOO_HISTORY: ZooOutcomeId[] = [
  'lion', 'pigeon', 'rabbit', 'monkey', 'panda', 'peacock',
  'swallow', 'eagle', 'rabbit', 'pigeon', 'monkey', 'panda',
  'peacock', 'swallow', 'swallow', 'swallow', 'eagle', 'swallow', 'lion',
];

const EMPTY_ZOO_BETS = (): Record<ZooBetId, number> => ({
  bird: 0,
  shark: 0,
  beast: 0,
  pigeon: 0,
  peacock: 0,
  panda: 0,
  monkey: 0,
  swallow: 0,
  eagle: 0,
  lion: 0,
  rabbit: 0,
});

function createInitialZooPools(): Record<ZooBetId, number> {
  return {
    bird: 178333,
    shark: 803,
    beast: 163638,
    pigeon: 29882,
    peacock: 28151,
    panda: 31325,
    monkey: 30161,
    swallow: 45814,
    eagle: 18250,
    lion: 13947,
    rabbit: 33614,
  };
}

function pickWeightedZooSlot(): number {
  const defs = Object.values(ZOO_OUTCOMES);
  const total = defs.reduce((a, d) => a + d.weight, 0);
  let r = Math.random() * total;
  let chosen: ZooOutcomeId = 'swallow';
  for (const d of defs) {
    r -= d.weight;
    if (r <= 0) {
      chosen = d.id;
      break;
    }
  }
  const matching = ZOO_TRACK_28.filter((s) => s.outcome === chosen);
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
    .padStart(2, '0')}${suffix}`;
}

// Exact ZOO TREND Modal matching Screenshot a9de3aeb.jpg (Last 100 Rounds + 6-col Road with zig-zag SVG line)
const ZooTrendModal: React.FC<{ history: ZooOutcomeId[]; onClose: () => void }> = ({
  history,
  onClose,
}) => {
  const rows: ZooOutcomeId[] = [
    'goldshark',
    'shark',
    'swallow',
    'peacock',
    'pigeon',
    'eagle',
    'rabbit',
    'panda',
    'monkey',
    'lion',
  ];
  const last6 = history.slice(-6);
  const startRoundNum = Math.max(1, 52 - last6.length);

  // Build zig-zag coordinates across the 6 columns (row index 0..9)
  const points = last6
    .map((o, colIdx) => {
      const rIdx = rows.indexOf(o);
      if (rIdx === -1) return null;
      const x = ((colIdx + 0.5) / 6) * 100;
      const y = ((rIdx + 0.5) / rows.length) * 100;
      return `${x},${y}`;
    })
    .filter(Boolean)
    .join(' ');

  return (
    <div className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-3">
      <div className="w-full max-w-[390px] rounded-2xl bg-[#181d30] border-2 border-[#3f4b6e] shadow-2xl overflow-hidden">
        <div className="relative bg-[#111524] py-3 px-4 border-b border-white/10 text-center">
          <h3 className="text-[20px] font-black text-white tracking-wider">TREND</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trend"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-2 border-white/80 text-white flex items-center justify-center active:scale-90 transition cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[3]" />
          </button>
        </div>

        <div className="p-3 space-y-2.5">
          <div className="text-center text-[13px] font-extrabold text-slate-200">
            Last 100 Rounds
          </div>

          {/* Recent 8 Strip with NEW tag */}
          <div className="relative flex items-center justify-between bg-[#0b101c] border border-white/10 rounded-lg px-2 py-1.5">
            {history.slice(-8).map((oid, idx, arr) => (
              <div key={idx} className="relative w-8 h-8 flex items-center justify-center">
                {idx === arr.length - 1 && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-1 py-[0.5px] rounded-[2px] bg-red-600 text-[7px] font-black text-amber-200 leading-none">
                    NEW
                  </span>
                )}
                <img
                  src={ZOO_OUTCOMES[oid].sprite}
                  alt={ZOO_OUTCOMES[oid].name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 object-contain"
                />
              </div>
            ))}
          </div>

          <div className="text-center text-[13px] font-extrabold text-slate-200">Road</div>

          {/* 6-Column Road Matrix with Zig-Zag Line matching a9de3aeb.jpg */}
          <div className="rounded-xl bg-[#11172a] border border-slate-500/40 overflow-hidden">
            {/* Header Round Numbers */}
            <div className="grid grid-cols-7 bg-[#1d2742] border-b border-slate-600/40 py-1 text-center text-[13px] font-black text-[#ffda47] tabular-nums">
              <span />
              {last6.map((_, idx) => (
                <span key={idx}>{startRoundNum + idx}</span>
              ))}
            </div>

            <div className="relative grid grid-cols-7">
              {/* Left Animal Axis Column */}
              <div className="flex flex-col divide-y divide-slate-700/40 border-r border-slate-600/40 bg-[#151e36]">
                {rows.map((rid) => (
                  <div key={rid} className="h-[30px] flex items-center justify-center relative">
                    <img
                      src={ZOO_OUTCOMES[rid].sprite}
                      alt={ZOO_OUTCOMES[rid].name}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 object-contain"
                    />
                    {ZOO_OUTCOMES[rid].tag && (
                      <span className="absolute bottom-0 right-0.5 text-[7.5px] font-black text-amber-300 drop-shadow">
                        {ZOO_OUTCOMES[rid].tag}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* 6-Column Grid + Overlay SVG Zig-Zag Line */}
              <div className="relative col-span-6">
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 w-full h-full z-10"
                >
                  <polyline
                    points={points}
                    fill="none"
                    stroke="#ff3b6b"
                    strokeWidth="2.4"
                    vectorEffect="non-scaling-stroke"
                  />
                  <polyline
                    points={points}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>

                <div className="grid grid-cols-6">
                  {rows.map((rid, rIdx) =>
                    last6.map((actual, cIdx) => {
                      const hit = actual === rid;
                      const missCount = ((rIdx * 7 + cIdx + 3) % 45) + 1;
                      return (
                        <div
                          key={`${rid}-${cIdx}`}
                          className="h-[30px] border-b border-r border-slate-700/35 flex items-center justify-center relative z-20"
                        >
                          {hit ? (
                            <img
                              src={ZOO_OUTCOMES[rid].sprite}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-6 h-6 object-contain drop-shadow-[0_0_6px_rgba(255,255,255,0.7)]"
                            />
                          ) : (
                            <span className="text-[11px] font-bold text-slate-300/80 tabular-nums">
                              {missCount}
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ZooRouletteRoomProps {
  player: PlayerState;
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

export const ZooRouletteRoom: React.FC<ZooRouletteRoomProps> = ({
  player,
  onExit,
  onAdjustBalance,
  onOpenLobbyModal,
  onToggleSound,
}) => {
  const [phase, setPhase] = useState<'betting' | 'spinning' | 'result'>('betting');
  const [timer, setTimer] = useState<number>(12);
  const [showStartBanner, setShowStartBanner] = useState<boolean>(true);
  const [period, setPeriod] = useState<number>(202612092335);
  const playZoo = useZooAudio(player.soundEnabled, player.musicEnabled && phase !== 'result', period);
  const [history, setHistory] = useState<ZooOutcomeId[]>(INITIAL_ZOO_HISTORY);
  const [specialTimes, setSpecialTimes] = useState({
    winmore: '10:08:59am',
    goldshark: '09:42:11pm',
    shark: '09:34:15pm',
  });

  const [activeSlot, setActiveSlot] = useState<number>(7);
  const [trailSlots, setTrailSlots] = useState<number[]>([7]);
  const [winnerOutcome, setWinnerOutcome] = useState<ZooOutcomeId | null>(null);
  const [showVictory, setShowVictory] = useState<boolean>(false);

  const [chipSlots, setChipSlots] = useState<number[]>([1, 5, 10, 20]);
  const [selectedChip, setSelectedChip] = useState<number>(1);
  const [myBets, setMyBets] = useState<Record<ZooBetId, number>>(EMPTY_ZOO_BETS);
  const [lastRoundBets, setLastRoundBets] = useState<Record<ZooBetId, number>>(EMPTY_ZOO_BETS);
  const [tablePools, setTablePools] = useState<Record<ZooBetId, number>>(createInitialZooPools);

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
  const [seats, setSeats] = useState<TableSeat[]>(() => createInitialSeatsFrom(ZOO_SEATS));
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
  const seatBetsRef = useRef<Record<string, Record<ZooBetId, number>>>({});
  const seatTotalWonRef = useRef<Record<string, number>>({});
  const chipFlight = useChipFlightController();
  const onlinePlayersBtnRef = useRef<HTMLButtonElement | null>(null);
  const playerBalanceRef = useRef<HTMLDivElement | null>(null);
  const arenaCenterRef = useRef<HTMLDivElement | null>(null);
  const seatRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const zoneRefs = useRef<Record<ZooBetId, HTMLButtonElement | null>>({
    bird: null,
    shark: null,
    beast: null,
    pigeon: null,
    peacock: null,
    panda: null,
    monkey: null,
    swallow: null,
    eagle: null,
    lion: null,
    rabbit: null,
  });
  const onAdjustRef = useRef(onAdjustBalance);
  onAdjustRef.current = onAdjustBalance;
  const spinTimerRef = useRef<number | null>(null);
  const cancelSpinRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const t = window.setTimeout(() => setShowStartBanner(false), 1600);
    const rafId = requestAnimationFrame(() => {
      if (!mountedRef.current) return;
      const seedKeys: ZooBetId[] = ['bird', 'beast', 'pigeon', 'panda', 'swallow', 'lion', 'shark'];
      const vals = [1, 5, 10, 20, 50, 100];
      seedKeys.forEach((betId, i) => {
        chipFlight.throwChip({
          fromEl: onlinePlayersBtnRef.current,
          fromFallback: { x: 0.78, y: 0.85 },
          toEl: zoneRefs.current[betId],
          value: vals[i % vals.length],
          size: 18,
          scatter: 0.26,
          duration: 240,
          delay: i * 40,
          zoneKey: betId,
          maxZoneChips: 10,
          owner: 'online',
        });
      });
    });
    return () => {
      mountedRef.current = false;
      cancelAnimationFrame(rafId);
      cancelSpinRef.current?.();
      cancelSpinRef.current = null;
      window.clearTimeout(t);
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
      chipFlight.clearAll();
    };
  }, [chipFlight]);

  const flashToast = useCallback((msg: string) => {
    setRoomToast(msg);
    setTimeout(() => setRoomToast((c) => (c === msg ? null : c)), 2500);
  }, []);

  // All 6 Seated Players + Online Players (2000-5000 balance) continuously betting every round
  useEffect(() => {
    if (phase !== 'betting') return;
    const keys: ZooBetId[] = [
      'bird', 'bird', 'beast', 'beast', 'pigeon', 'peacock', 'panda', 'monkey',
      'swallow', 'eagle', 'lion', 'rabbit', 'shark',
    ];
    const iv = window.setInterval(() => {
      if (phaseRef.current !== 'betting' || timerRef.current <= 1) return;

      const delta = EMPTY_ZOO_BETS();
      let seatsChanged = false;
      let onlineChanged = false;
      let otherThrew = false;

      const activeSeats = seatsRef.current.filter((s) => s.balance >= 1);
      const activeOnline = onlinePlayersRef.current.filter((p) => p.balance >= 1);

      const sumBets = (rec?: Record<ZooBetId, number>) =>
        rec ? Object.values(rec).reduce((a, b) => a + b, 0) : 0;

      for (let k = 0; k < 4; k += 1) {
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

        const betId = keys[Math.floor(Math.random() * keys.length)];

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
                seatBetsRef.current[seat.id] = EMPTY_ZOO_BETS();
              }
              seatBetsRef.current[seat.id][betId] += val;
              delta[betId] += val;
              const idx = seatsRef.current.findIndex((s) => s.id === seat.id);
              chipFlight.throwChip({
                fromEl: seatRefs.current[seat.id],
                fromFallback: { x: seat.side === 'left' ? 0.08 : 0.92, y: 0.3 },
                toEl: zoneRefs.current[betId],
                value: val,
                size: 18,
                scatter: 0.26,
                delay: k * 55,
                zoneKey: betId,
                maxZoneChips: 10,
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
                seatBetsRef.current[op.id] = EMPTY_ZOO_BETS();
              }
              seatBetsRef.current[op.id][betId] += val;
              delta[betId] += val;
              chipFlight.throwChip({
                fromEl: onlinePlayersBtnRef.current,
                fromFallback: { x: 0.78, y: 0.85 },
                toEl: zoneRefs.current[betId],
                value: val,
                size: 18,
                scatter: 0.26,
                delay: k * 55,
                zoneKey: betId,
                maxZoneChips: 10,
                owner: 'online',
              });
              continue;
            }
          }
        }

        const val = pickCrowdChip(betId === 'shark');
        otherThrew = true;
        if (!seatBetsRef.current.other) {
          seatBetsRef.current.other = EMPTY_ZOO_BETS();
        }
        seatBetsRef.current.other[betId] += val;
        delta[betId] += val;
        chipFlight.throwChip({
          fromEl: onlinePlayersBtnRef.current,
          fromFallback: { x: 0.78, y: 0.85 },
          toEl: zoneRefs.current[betId],
          value: val,
          size: 18,
          scatter: 0.26,
          delay: k * 55,
          zoneKey: betId,
          maxZoneChips: 10,
          owner: 'online',
        });
      }

      if (seatsChanged || onlineChanged || otherThrew) playZoo('chip', 0.24);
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
      setTablePools((prev) => {
        const next = { ...prev };
        (Object.keys(delta) as ZooBetId[]).forEach((k) => {
          next[k] += delta[k];
        });
        return next;
      });
    }, 520);
    return () => window.clearInterval(iv);
  }, [phase, chipFlight, playZoo]);

  const runZooSpin = useCallback(() => {
    const targetSlot = pickWeightedZooSlot();
    const startSlot = activeSlotRef.current;
    const dist = (targetSlot - startSlot + 28) % 28;
    const totalSteps = 56 + (dist === 0 ? 28 : dist);
    let cur = startSlot;

    cancelSpinRef.current?.();
    cancelSpinRef.current = runRafStepSequence(
      totalSteps,
      (stepIdx) => {
        if (stepIdx === 0) return 80;
        const rem = totalSteps - stepIdx;
        let delay = 48;
        if (rem <= 16) delay = 68 + (16 - rem) * 13;
        if (rem <= 6) delay = 185 + (6 - rem) * 32;
        return delay;
      },
      (stepIdx) => {
        if (!mountedRef.current) return;
        cur = (cur + 1) % 28;
        setActiveSlot(cur);
        setTrailSlots([cur, (cur + 27) % 28, (cur + 26) % 28, (cur + 25) % 28]);
        const step = stepIdx + 1;
        if (step % 2 === 0 || step > totalSteps - 10) playZoo('spin', 0.23);
      },
      () => {
        if (!mountedRef.current) return;
        const winId = ZOO_TRACK_28[targetSlot].outcome;
        const winDef = ZOO_OUTCOMES[winId];
        setTrailSlots([targetSlot]);
        setWinnerOutcome(winId);
        setPhase('result');
        setShowVictory(true);
        if (winId !== 'winmore' && winId !== 'takeall') {
          setHistory((h) => [...h.slice(-29), winId]);
        }
        if (winId === 'winmore' || winId === 'goldshark' || winId === 'shark') {
          setSpecialTimes((prev) => ({ ...prev, [winId]: formatNowClock() }));
        }

        const calcZooPayout = (bets?: Record<ZooBetId, number>): number => {
          if (!bets) return 0;
          const total = Object.values(bets).reduce((a, b) => a + b, 0);
          if (total <= 0) return 0;
          if (winId === 'takeall') return 0;
          if (winId === 'winmore') return total * 2;
          if (winId === 'goldshark') return bets.shark * 100;
          if (winId === 'shark') return bets.shark * 24;
          let pay = 0;
          if (winDef.group === 'bird' && bets.bird > 0) pay += bets.bird * 2;
          if (winDef.group === 'beast' && bets.beast > 0) pay += bets.beast * 2;
          const exact = bets[winId as ZooBetId] || 0;
          if (exact > 0) pay += exact * winDef.multiplier;
          return pay;
        };

        // Settle all 6 seated players
        const nextSeatWins: Record<string, number> = {};
        const winningSeatIds: string[] = [];
        let anySeatWon = false;
        seatsRef.current.forEach((seat) => {
          const winPay = calcZooPayout(seatBetsRef.current[seat.id]);
          if (winPay > 0) {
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

        // Settle all online players + crowd
        let totalOnlineWin = 0;
        onlinePlayersRef.current.forEach((op) => {
          const winPay = calcZooPayout(seatBetsRef.current[op.id]);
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

        const crowdWin = calcZooPayout(seatBetsRef.current.other);
        const totalOtherWin = totalOnlineWin + crowdWin;
        if (totalOtherWin > 0) {
          setOtherWinFloat(totalOtherWin);
        }

        // Settle human player bets
        const bets = myBetsRef.current;
        const totalStaked = Object.values(bets).reduce((a, b) => a + b, 0);
        const payout = calcZooPayout(bets);

        if (payout > 0) {
          playZoo('result', 0.26);
          playZoo('credit', 0.92);
          onAdjustRef.current(payout, `Zoo Roulette (${winDef.name})`, 0);
          flashToast(`YOU WON ₹${payout.toFixed(2)} ON ${winDef.name}!`);
        }
        if (totalStaked > 0) setLastRoundBets({ ...bets });

        // Determine winning bet zones for smooth settlement sweeps
        const allZones: ZooBetId[] = [
          'bird', 'shark', 'beast', 'pigeon', 'peacock', 'panda',
          'monkey', 'swallow', 'eagle', 'lion', 'rabbit',
        ];
        let winningZones: ZooBetId[] = [];
        if (winId === 'winmore') {
          winningZones = allZones;
        } else if (winId === 'takeall') {
          winningZones = [];
        } else if (winId === 'shark' || winId === 'goldshark') {
          winningZones = ['shark'];
        } else {
          winningZones = [winId as ZooBetId];
          if (winDef.group === 'bird') winningZones.push('bird');
          if (winDef.group === 'beast') winningZones.push('beast');
        }

        chipFlight.sweepChips({
          excludeZoneKeys: winningZones,
          toEl: arenaCenterRef.current,
          toFallback: { x: 0.5, y: 0.34 },
          duration: 420,
        });

        window.setTimeout(() => {
          if (!mountedRef.current) return;
          if (winningZones.length === 0) return;
          const primaryZone = winningZones[0];
          if (payout > 0) {
            chipFlight.sweepChips({
              zoneKeys: winningZones,
              toEl: playerBalanceRef.current,
              toFallback: { x: 0.5, y: 0.86 },
              duration: 480,
            });
            chipFlight.throwBurst(
              payout,
              {
                fromEl: zoneRefs.current[primaryZone],
                toEl: playerBalanceRef.current,
                toFallback: { x: 0.5, y: 0.86 },
                size: 20,
                persist: false,
                fadeOutOnLand: true,
                owner: 'self',
              },
              5,
              55
            );
          } else if (winningSeatIds.length > 0) {
            chipFlight.sweepChips({
              zoneKeys: winningZones,
              toEl: seatRefs.current[winningSeatIds[0]],
              duration: 460,
            });
          } else if (totalOtherWin > 0) {
            chipFlight.sweepChips({
              zoneKeys: winningZones,
              toEl: onlinePlayersBtnRef.current,
              duration: 460,
            });
          } else {
            chipFlight.sweepChips({
              zoneKeys: winningZones,
              toEl: arenaCenterRef.current,
              duration: 420,
            });
          }

          winningSeatIds.slice(0, 3).forEach((sid, idx) => {
            chipFlight.throwChip({
              fromEl: zoneRefs.current[primaryZone],
              toEl: seatRefs.current[sid],
              value: 100,
              size: 18,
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
          setWinnerOutcome(null);
          chipFlight.clearAll();
          setTablePools(EMPTY_ZOO_BETS());
          setMyBets(EMPTY_ZOO_BETS());
          seatBetsRef.current = {};
          setSeatWinFloats({});
          setOtherWinFloat(null);

          // Remove busted (< 1 balance) players & bring in new players with 2000-5000 balance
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
          setShowStartBanner(true);
          window.setTimeout(() => {
            if (mountedRef.current) setShowStartBanner(false);
          }, 1500);
        }, 3200);
      }
    );
  }, [flashToast, chipFlight, playZoo]);

  useEffect(() => {
    if (phase !== 'betting') return;
    if (timer > 0 && timer <= 3) playZoo('countdown', 0.65);
    const tick = window.setTimeout(() => {
      if (timer > 1) {
        setTimer(timer - 1);
        return;
      }
      setTimer(0);
      setPhase('spinning');
      playZoo('close');
      runZooSpin();
    }, 1000);
    return () => window.clearTimeout(tick);
  }, [phase, timer, playZoo, runZooSpin]);

  const placeZooBet = (betId: ZooBetId) => {
    if (phase !== 'betting') {
      flashToast('Showdown in progress! Wait for Start Betting.');
      return;
    }
    if (player.balance < selectedChip) {
      flashToast('Insufficient balance! Tap Add Cash.');
      onOpenLobbyModal('add_cash');
      return;
    }
    playZoo('chip', 1.4);
    onAdjustBalance(-selectedChip, `Zoo Roulette (${betId.toUpperCase()})`, selectedChip);
    setMyBets((prev) => ({ ...prev, [betId]: prev[betId] + selectedChip }));
    setTablePools((prev) => ({ ...prev, [betId]: prev[betId] + selectedChip }));
    chipFlight.throwChip({
      fromEl: playerBalanceRef.current,
      fromFallback: { x: 0.5, y: 0.86 },
      toEl: zoneRefs.current[betId],
      value: selectedChip,
      size: 20,
      scatter: 0.24,
      zoneKey: betId,
      maxZoneChips: 12,
      owner: 'self',
      reactOnThrow: true,
    });
  };

  const handleRebet = () => {
    if (phase !== 'betting') {
      flashToast('Wait for next betting round to REBET.');
      return;
    }
    const needed = Object.values(lastRoundBets).reduce((a, b) => a + b, 0);
    if (needed <= 0) {
      flashToast('Place a bet first to use REBET.');
      return;
    }
    if (player.balance < needed) {
      flashToast('Not enough balance for REBET!');
      onOpenLobbyModal('add_cash');
      return;
    }
    playZoo('chip', 1.4);
    onAdjustBalance(-needed, 'Zoo Roulette Rebet', needed);
    setMyBets((prev) => {
      const next = { ...prev };
      (Object.keys(lastRoundBets) as ZooBetId[]).forEach((k) => {
        next[k] += lastRoundBets[k];
      });
      return next;
    });
    setTablePools((prev) => {
      const next = { ...prev };
      (Object.keys(lastRoundBets) as ZooBetId[]).forEach((k) => {
        next[k] += lastRoundBets[k];
      });
      return next;
    });
    (Object.keys(lastRoundBets) as ZooBetId[]).forEach((k, zIdx) => {
      if (lastRoundBets[k] > 0) {
        chipFlight.throwBurst(
          lastRoundBets[k],
          {
            fromEl: playerBalanceRef.current,
            fromFallback: { x: 0.5, y: 0.86 },
            toEl: zoneRefs.current[k],
            size: 20,
            scatter: 0.24,
            zoneKey: k,
            maxZoneChips: 12,
            owner: 'self',
            reactOnThrow: true,
          },
          3,
          55 + zIdx * 8
        );
      }
    });
    flashToast(`Rebet ₹${needed} placed!`);
  };

  const recent7 = history.slice(-7);
  const winDef = winnerOutcome ? ZOO_OUTCOMES[winnerOutcome] : null;
  const isBetCardWinning = (betId: ZooBetId) => {
    if (phase !== 'result' || !winDef) return false;
    if (betId === 'bird' && winDef.group === 'bird') return true;
    if (betId === 'beast' && winDef.group === 'beast') return true;
    if (betId === 'shark' && winDef.group === 'shark') return true;
    return betId === winDef.id;
  };

  const animalCards: Array<{
    id: ZooBetId;
    label: string;
    mult: string;
    sprite: string;
    tone: 'green' | 'purple';
  }> = [
    { id: 'pigeon', label: 'Pigeon', mult: 'x8', sprite: '/assets/sprites/zoo/animal_pigeon.png', tone: 'green' },
    { id: 'peacock', label: 'Peacock', mult: 'x8', sprite: '/assets/sprites/zoo/animal_peacock.png', tone: 'green' },
    { id: 'panda', label: 'Panda', mult: 'x8', sprite: '/assets/sprites/zoo/animal_panda.png', tone: 'purple' },
    { id: 'monkey', label: 'Monkey', mult: 'x8', sprite: '/assets/sprites/zoo/animal_monkey.png', tone: 'purple' },
    { id: 'swallow', label: 'Swallow', mult: 'x6', sprite: '/assets/sprites/zoo/animal_swallow.png', tone: 'green' },
    { id: 'eagle', label: 'Eagle', mult: 'x12', sprite: '/assets/sprites/zoo/animal_eagle.png', tone: 'green' },
    { id: 'lion', label: 'Lion', mult: 'x12', sprite: '/assets/sprites/zoo/animal_lion.png', tone: 'purple' },
    { id: 'rabbit', label: 'Rabbit', mult: 'x6', sprite: '/assets/sprites/zoo/animal_rabbit.png', tone: 'purple' },
  ];

  return (
    <div className="fixed inset-0 z-40 bg-[#0b1f17] flex items-center justify-center sm:py-3">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-emerald-300/35 sm:shadow-[0_24px_70px_rgba(0,0,0,0.9)] bg-gradient-to-b from-[#3bc6d9] via-[#135c3d] to-[#0c2617] overflow-hidden flex flex-col select-none">
        {/* ================= TOP SKY + PALM TREES + ROULETTE ZOO HEADER ================= */}
        <div className="relative shrink-0 h-[clamp(90px,13.5dvh,122px)] overflow-hidden">
          <img
            src="/assets/sprites/zoo/zoo_header.jpg"
            alt="ROULETTE ZOO"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-bottom pointer-events-none"
          />

          <div className="relative z-20 flex items-start justify-between px-3 pt-2.5">
            <button
              type="button"
              onClick={() => {
                setSubModal('menu');
              }}
              aria-label="Game menu"
              className="w-10 h-10 rounded-full bg-[#6b4d32]/90 border-2 border-[#c29763] text-amber-100 flex items-center justify-center active:scale-90 transition cursor-pointer shadow"
            >
              <List className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={() => {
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
        </div>

        {/* ================= MAIN 28-SLOT (9x7) JUNGLE BOARD + OVERLAPPING SIDE VIP SEATS ================= */}
        <div className="relative shrink-0 px-1.5 flex items-center justify-center">
          {/* Left 3 VIP Seats — overlapping outer left edge of board like reference screenshot */}
          <div className="pointer-events-none absolute left-[1px] top-[9%] bottom-[9%] w-[58px] min-[390px]:w-[62px] flex flex-col justify-between items-center z-30">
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
                    className={`pointer-events-auto relative flex flex-col items-center w-full transition-all duration-300 cursor-pointer ${
                      phase === 'betting' || phase === 'result'
                        ? 'translate-x-0 opacity-100'
                        : '-translate-x-10 opacity-0 pointer-events-none'
                    }`}
                  >
                    {seatWin && (
                      <span className="pointer-events-none absolute -top-4 left-1/2 z-40 px-1.5 py-[0.5px] rounded-full bg-black/85 border border-[#a8ff47]/80 text-[9px] font-black text-[#a8ff47] tabular-nums whitespace-nowrap animate-win-float">
                        +₹{seatWin}
                      </span>
                    )}
                    {isJustJoined && !seatWin && (
                      <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-40 px-1 py-[0.5px] rounded-full bg-emerald-600 border border-emerald-200 text-[6.5px] font-black text-white shadow animate-bounce">
                        NEW
                      </span>
                    )}
                    {hasMagic && (
                      <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 z-40 text-[24px] animate-bounce">
                        {magicFx.icon}
                      </span>
                    )}
                    <img
                      src={seat.frameSprite}
                      alt={seat.name}
                      referrerPolicy="no-referrer"
                      className={`w-[52px] h-[52px] min-[390px]:w-[56px] min-[390px]:h-[56px] sm:w-[58px] sm:h-[58px] aspect-square shrink-0 rounded-full object-cover transition ${
                        seatWin
                          ? 'ring-2 ring-[#ffe873] drop-shadow-[0_0_10px_rgba(168,255,71,0.95)]'
                          : isJustJoined
                          ? 'ring-2 ring-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                          : 'drop-shadow-[0_3px_8px_rgba(0,0,0,0.9)]'
                      }`}
                    />
                    <span className="-mt-1.5 px-1.5 py-[0.5px] rounded bg-black/75 border border-white/10 text-[9px] font-bold text-[#ffdc9c] truncate max-w-[60px] shadow">
                      {seat.name}
                    </span>
                  </button>
                );
              })}
          </div>

          <div className="relative w-[min(calc(100%-22px),396px,calc(36.5dvh*9/7))] aspect-[9/7] mx-auto rounded-[12px] bg-[#1b754e] p-[4px] border-2 border-[#3fd18b]/65 shadow-[0_8px_22px_rgba(0,0,0,0.6)]">
            <div className="w-full h-full grid grid-cols-9 grid-rows-7 gap-[2px]">
              {/* 28 Perimeter Animal / Special Tiles */}
              {ZOO_TRACK_28.map((slot) => {
                const def = ZOO_OUTCOMES[slot.outcome];
                const trailPos = trailSlots.indexOf(slot.index);
                const isHead = trailPos === 0;
                const isTrail1 = trailPos === 1;
                const isTrail2 = trailPos === 2;
                const isTrail3 = trailPos === 3;

                return (
                  <div
                    key={slot.index}
                    style={{ gridRow: slot.row, gridColumn: slot.col }}
                    className={`relative rounded-[4px] flex items-center justify-center p-[1.5px] transition-all duration-75 ${
                      isHead
                        ? 'bg-[#fff285]/80 border-2 border-white shadow-[0_0_16px_#ffe64d] scale-[1.08] z-20'
                        : isTrail1
                        ? 'bg-[#e8e36b]/60 border-2 border-[#fff08a] shadow-[0_0_10px_#ffe64d] z-10'
                        : isTrail2
                        ? 'bg-[#94cf5f]/45 border border-[#e3ff80]'
                        : isTrail3
                        ? 'bg-[#2a7353] border border-[#96ff96]/50'
                        : 'bg-[#0e4235] border border-[#247a63]/70'
                    }`}
                  >
                    <img
                      src={def.sprite}
                      alt={def.name}
                      referrerPolicy="no-referrer"
                      className="w-[92%] h-[92%] object-contain drop-shadow"
                    />
                    {def.tag && (
                      <span
                        className="absolute bottom-0 inset-x-0 text-center text-[8.5px] sm:text-[9.5px] font-black text-[#ffdf3b] leading-none"
                        style={{
                          textShadow: '0 1.5px 0 #000, -1px 0 0 #000, 1px 0 0 #000',
                        }}
                      >
                        {def.tag}
                      </span>
                    )}
                  </div>
                );
              })}

              {/* Center 7x5 Jungle Arena */}
              <div
                ref={arenaCenterRef}
                className="relative col-start-2 col-end-9 row-start-2 row-end-7 rounded-[7px] overflow-hidden bg-[#062922] border-2 border-[#08382c] flex flex-col justify-between"
              >
                {/* Top Lion vs Eagle Banner + Countdown Ring */}
                <div className="relative h-[44%] overflow-hidden flex flex-col items-center justify-center pt-0.5">
                  <img
                    src="/assets/sprites/zoo/zoo_arena_top.jpg"
                    alt="Lion vs Eagle"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                  />

                  {/* Golden Countdown Circle */}
                  <div className="relative z-10 w-[46px] h-[46px] sm:w-[50px] sm:h-[50px] rounded-full bg-gradient-to-b from-[#ffeb6b] via-[#e69a12] to-[#9c5100] border-[2.5px] border-[#381800] ring-2 ring-[#48f551] flex items-center justify-center shadow-[0_3px_10px_rgba(0,0,0,0.75)]">
                    <span className="text-[20px] sm:text-[22px] font-black text-[#2b0f00] tabular-nums leading-none">
                      {phase === 'betting' ? timer : 0}
                    </span>
                  </div>
                  <span
                    className="relative z-10 text-[11.5px] sm:text-[12.5px] font-black text-[#ffe875] leading-tight mt-0.5"
                    style={{ textShadow: '0 1.5px 0 #3d1800, 0 2px 4px #000' }}
                  >
                    {phase === 'betting' ? 'Bet Time' : 'Showdown'}
                  </span>
                </div>

                {/* Middle Special Hit Times (Win more | Gold Shark | Blue Shark) */}
                <div className="flex-1 bg-[#062922] px-1.5 py-0.5 grid grid-cols-3 items-center text-center">
                  <div className="flex flex-col items-center">
                    <img
                      src="/assets/sprites/zoo/icon_winmore.png"
                      alt="Win more"
                      referrerPolicy="no-referrer"
                      className="w-[32px] h-[32px] sm:w-[36px] sm:h-[36px] object-contain drop-shadow"
                    />
                    <span className="text-[8px] sm:text-[8.5px] font-bold text-teal-100/90 tabular-nums">
                      {specialTimes.winmore}
                    </span>
                  </div>
                  <div className="flex flex-col items-center">
                    <img
                      src="/assets/sprites/zoo/animal_goldshark.png"
                      alt="Gold Shark"
                      referrerPolicy="no-referrer"
                      className="w-[32px] h-[32px] sm:w-[36px] sm:h-[36px] object-contain drop-shadow"
                    />
                    <span className="text-[8px] sm:text-[8.5px] font-bold text-teal-100/90 tabular-nums">
                      {specialTimes.goldshark}
                    </span>
                  </div>
                  <div className="flex flex-col items-center">
                    <img
                      src="/assets/sprites/zoo/animal_shark.png"
                      alt="Blue Shark"
                      referrerPolicy="no-referrer"
                      className="w-[32px] h-[32px] sm:w-[36px] sm:h-[36px] object-contain drop-shadow"
                    />
                    <span className="text-[8px] sm:text-[8.5px] font-bold text-teal-100/90 tabular-nums">
                      {specialTimes.shark}
                    </span>
                  </div>
                </div>

                {/* Bottom 7-Animal Road + Purple Trend Button */}
                <div className="bg-[#051f1a] px-1.5 py-1 flex items-center justify-between gap-1 border-t border-teal-400/25">
                  <div className="flex items-center justify-between flex-1 min-w-0 gap-0.5">
                    {recent7.map((oid, idx) => (
                      <div key={idx} className="relative w-[20px] h-[20px] sm:w-[22px] sm:h-[22px] flex items-center justify-center">
                        {idx === recent7.length - 1 && (
                          <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-1 py-[0.5px] rounded-[3px] bg-[#ea2414] text-[6px] font-black text-amber-200 leading-none shadow">
                            NEW
                          </span>
                        )}
                        <img
                          src={ZOO_OUTCOMES[oid].sprite}
                          alt={ZOO_OUTCOMES[oid].name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain drop-shadow"
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSubModal('trend');
                    }}
                    aria-label="Open Zoo Trend"
                    className="w-[28px] h-[20px] rounded-[4px] bg-gradient-to-b from-[#8b8df0] to-[#4f52b8] border border-indigo-200/75 text-white flex items-center justify-center active:scale-90 transition cursor-pointer shrink-0 shadow"
                  >
                    <TrendingUp className="w-3.5 h-3.5 stroke-[2.8]" />
                  </button>
                </div>

                {/* Giant Golden 3..2..1 Final Countdown Number (matching 273bb71e.jpg) */}
                {phase === 'betting' && timer <= 3 && timer > 0 && (
                  <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                    <span
                      className="font-arcade text-[72px] text-[#ffe047] animate-bounce leading-none"
                      style={{
                        textShadow: '0 4px 0 #7a2e00, 0 0 26px rgba(255,215,50,0.95)',
                      }}
                    >
                      {timer}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Roaring Lion START BETTING! Banner (matching 77904e29.jpg) */}
            {showStartBanner && phase === 'betting' && (
              <div className="pointer-events-none absolute inset-x-2 bottom-2 z-30 flex items-center justify-center animate-victory-pop">
                <div className="w-full py-2 px-4 rounded-xl bg-gradient-to-r from-[#8f180b]/95 via-[#d43915]/95 to-[#8f180b]/95 border-2 border-[#ffe27a] shadow-[0_8px_24px_rgba(0,0,0,0.85)] flex items-center justify-center gap-2">
                  <img
                    src="/assets/sprites/zoo/animal_lion.png"
                    alt="Lion"
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 object-contain drop-shadow"
                  />
                  <span
                    className="font-arcade text-[28px] text-[#fff18a] tracking-wide"
                    style={{ textShadow: '0 2px 0 #5c1100, 0 4px 10px rgba(0,0,0,0.8)' }}
                  >
                    Start Betting!
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Right 3 VIP Seats — overlapping outer right edge of board like reference screenshot */}
          <div className="pointer-events-none absolute right-[1px] top-[9%] bottom-[9%] w-[58px] min-[390px]:w-[62px] flex flex-col justify-between items-center z-30">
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
                    className={`pointer-events-auto relative flex flex-col items-center w-full transition-all duration-300 cursor-pointer ${
                      phase === 'betting' || phase === 'result'
                        ? 'translate-x-0 opacity-100'
                        : 'translate-x-10 opacity-0 pointer-events-none'
                    }`}
                  >
                    {seatWin && (
                      <span className="pointer-events-none absolute -top-4 left-1/2 z-40 px-1.5 py-[0.5px] rounded-full bg-black/85 border border-[#a8ff47]/80 text-[9px] font-black text-[#a8ff47] tabular-nums whitespace-nowrap animate-win-float">
                        +₹{seatWin}
                      </span>
                    )}
                    {isJustJoined && !seatWin && (
                      <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-40 px-1 py-[0.5px] rounded-full bg-emerald-600 border border-emerald-200 text-[6.5px] font-black text-white shadow animate-bounce">
                        NEW
                      </span>
                    )}
                    {hasMagic && (
                      <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 z-40 text-[24px] animate-bounce">
                        {magicFx.icon}
                      </span>
                    )}
                    <img
                      src={seat.frameSprite}
                      alt={seat.name}
                      referrerPolicy="no-referrer"
                      className={`w-[52px] h-[52px] min-[390px]:w-[56px] min-[390px]:h-[56px] sm:w-[58px] sm:h-[58px] aspect-square shrink-0 rounded-full object-cover transition ${
                        seatWin
                          ? 'ring-2 ring-[#ffe873] drop-shadow-[0_0_10px_rgba(168,255,71,0.95)]'
                          : isJustJoined
                          ? 'ring-2 ring-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                          : 'drop-shadow-[0_3px_8px_rgba(0,0,0,0.9)]'
                      }`}
                    />
                    <span className="-mt-1.5 px-1.5 py-[0.5px] rounded bg-black/75 border border-white/10 text-[9px] font-bold text-[#ffdc9c] truncate max-w-[60px] shadow">
                      {seat.name}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>

        {/* ================= 11-CARD ZOO BETTING GRID (Bird / Shark / Beast + 8 Animals) ================= */}
        <div className="relative z-30 flex-1 min-h-0 px-2 pt-1.5 pb-0.5 flex flex-col justify-evenly overflow-visible">
          {/* Row 1: Bird x2 | Shark x24 | Beast x2 */}
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                {
                  id: 'bird' as const,
                  label: 'Bird',
                  mult: 'x2',
                  bg: 'from-[#6ee38e] via-[#34b357] to-[#1a7836] border-[#a8ffc0]',
                  sprite: '/assets/sprites/zoo/animal_swallow.png',
                },
                {
                  id: 'shark' as const,
                  label: 'Shark',
                  mult: 'x24',
                  bg: 'from-[#42d6ff] via-[#0ea5e9] to-[#0369a1] border-[#99ecff]',
                  sprite: '/assets/sprites/zoo/animal_shark.png',
                },
                {
                  id: 'beast' as const,
                  label: 'Beast',
                  mult: 'x2',
                  bg: 'from-[#d78cff] via-[#a83ef2] to-[#7117bd] border-[#f2c4ff]',
                  sprite: '/assets/sprites/zoo/animal_lion.png',
                },
              ]
            ).map((card) => {
              const win = isBetCardWinning(card.id);
              const isShark = card.id === 'shark';
              return (
                <button
                  key={card.id}
                  ref={(el) => {
                    zoneRefs.current[card.id] = el;
                  }}
                  type="button"
                  onClick={() => placeZooBet(card.id)}
                  className={`relative h-[clamp(46px,7dvh,56px)] rounded-[9px] bg-gradient-to-b ${card.bg} border-2 overflow-hidden flex flex-col items-center justify-between py-0.5 px-1 transition cursor-pointer shadow ${
                    win ? 'ring-[3px] ring-white brightness-125 shadow-[0_0_20px_#fff]' : 'active:scale-[0.97]'
                  }`}
                >
                  <img
                    src={card.sprite}
                    alt=""
                    referrerPolicy="no-referrer"
                    className={`pointer-events-none absolute inset-0 m-auto object-contain ${
                      isShark ? 'w-14 h-14 -translate-y-1 opacity-90' : 'w-12 h-12 opacity-40'
                    }`}
                  />
                  <span className="relative z-20 text-[11px] font-black text-white tabular-nums leading-none drop-shadow-[0_1.5px_1px_#000]">
                    {tablePools[card.id] > 0 ? tablePools[card.id] : '\u00A0'}
                  </span>
                  <div className="relative z-20 flex items-baseline gap-1 leading-none">
                    <span
                      className="text-[16px] sm:text-[17px] font-black text-white"
                      style={{ textShadow: '0 1.5px 0 #000, 0 -1px 0 #000, 1.5px 0 0 #000, -1.5px 0 0 #000' }}
                    >
                      {card.label}
                    </span>
                    <span
                      className="text-[14px] font-black text-[#ffe64d]"
                      style={{ textShadow: '0 1.5px 0 #000' }}
                    >
                      {card.mult}
                    </span>
                  </div>
                  {myBets[card.id] > 0 && (
                    <span className="absolute bottom-0.5 right-1 z-20 px-1 rounded bg-black/75 text-[9px] font-black text-[#6bff52] tabular-nums">
                      ₹{myBets[card.id]}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Rows 2 & 3: 4x2 Individual Animals (Green Birds on Left, Purple Beasts on Right) */}
          <div className="grid grid-cols-4 gap-1.5 mt-1">
            {animalCards.map((card) => {
              const win = isBetCardWinning(card.id);
              const bgClass =
                card.tone === 'green'
                  ? 'from-[#70e68f] via-[#34b357] to-[#1a7836] border-[#9effb7]'
                  : 'from-[#d98eff] via-[#a338eb] to-[#6a15b5] border-[#f0bfff]';

              return (
                <button
                  key={card.id}
                  ref={(el) => {
                    zoneRefs.current[card.id] = el;
                  }}
                  type="button"
                  onClick={() => placeZooBet(card.id)}
                  className={`relative h-[clamp(52px,8.2dvh,64px)] rounded-[8px] bg-gradient-to-b ${bgClass} border-2 overflow-hidden flex flex-col items-center justify-between py-0.5 px-0.5 transition cursor-pointer shadow ${
                    win ? 'ring-[3px] ring-white brightness-125 shadow-[0_0_18px_#fff]' : 'active:scale-[0.97]'
                  }`}
                >
                  <span className="relative z-20 text-[10.5px] font-black text-white tabular-nums leading-none drop-shadow-[0_1.5px_1px_#000]">
                    {tablePools[card.id] > 0 ? tablePools[card.id] : '\u00A0'}
                  </span>
                  <img
                    src={card.sprite}
                    alt={card.label}
                    referrerPolicy="no-referrer"
                    className="pointer-events-none relative z-10 w-[28px] h-[28px] sm:w-[32px] sm:h-[32px] object-contain drop-shadow"
                  />
                  <div className="relative z-20 flex items-baseline gap-0.5 leading-none">
                    <span
                      className="text-[11px] sm:text-[11.5px] font-black text-white"
                      style={{ textShadow: '0 1.5px 0 #000, -1px 0 0 #000, 1px 0 0 #000' }}
                    >
                      {card.label}
                    </span>
                    <span
                      className="text-[10.5px] font-black text-[#ffe64d]"
                      style={{ textShadow: '0 1.5px 0 #000' }}
                    >
                      {card.mult}
                    </span>
                  </div>
                  {myBets[card.id] > 0 && (
                    <span className="absolute top-0.5 right-0.5 z-20 px-1 rounded bg-black/75 text-[8.5px] font-black text-[#6bff52] tabular-nums">
                      ₹{myBets[card.id]}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="text-center text-[10.5px] font-bold text-emerald-100/80 mt-0.5 tabular-nums">
            Period{' '}
            <span className="px-2 py-0.5 rounded bg-black/55 border border-white/10 text-white font-extrabold">
              {period}
            </span>
          </div>

          {activeEmote && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-2xl bg-black/85 border border-amber-300 text-center shadow-xl">
              <span className={activeEmote.length <= 3 ? 'text-4xl' : 'text-xs font-extrabold text-amber-200'}>
                {activeEmote}
              </span>
            </div>
          )}
        </div>

        {/* ================= LOWER ACTION BAR + WOODEN BALANCE ARCH ================= */}
        <div className="relative z-20 shrink-0 px-3 pt-0.5 flex items-end justify-between">
          <div className="flex items-center gap-2.5 pb-1">
            <button
              type="button"
              onClick={() => {
                setSubModal('jackpot');
              }}
              aria-label="Lucky 3Patti Jackpot"
              className="active:scale-92 transition cursor-pointer"
            >
              <img src="/assets/sprites/dvt/jackpot_badge.png" alt="Jackpot" referrerPolicy="no-referrer" className="w-[46px] h-[46px] object-contain" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSubModal('emote');
              }}
              aria-label="Open Chat"
              className="w-10 h-10 rounded-full bg-[#6b4423] border-2 border-[#c28e53] text-amber-100 flex items-center justify-center active:scale-90 transition cursor-pointer"
            >
              <MessageCircle className="w-5 h-5 fill-amber-100 text-[#4a2b10]" />
            </button>
          </div>

          <div
            ref={playerBalanceRef}
            className="relative -mb-[2px] px-3.5 pt-1.5 pb-1 rounded-t-2xl bg-gradient-to-b from-[#9c693e] to-[#7a4f2c] border-t-2 border-x-2 border-[#d4a26a] shadow"
          >
            <div className="px-4 py-[2px] rounded-full bg-[#4a2a14] text-[12px] font-black text-[#ffdf66] tabular-nums text-center min-w-[92px]">
              ₹{player.balance.toFixed(2)}
            </div>
          </div>

          <div className="flex items-center gap-2.5 pb-1">
            <button
              ref={onlinePlayersBtnRef}
              type="button"
              onClick={() => {
                setSubModal('players');
              }}
              aria-label="Online players"
              className={`relative w-10 h-10 rounded-full bg-[#6b4423] border-2 text-amber-100 flex items-center justify-center active:scale-90 transition cursor-pointer ${
                otherWinFloat !== null
                  ? 'border-[#a8ff47] ring-2 ring-[#a8ff47] shadow-[0_0_16px_rgba(168,255,71,0.95)] scale-105'
                  : otherThrowPulse
                  ? 'border-amber-300 scale-105 shadow-[0_0_10px_rgba(251,191,36,0.75)]'
                  : 'border-[#c28e53]'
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
                setSubModal('chips');
              }}
              aria-label="Bet chips"
              className="w-10 h-10 rounded-full active:scale-90 transition cursor-pointer"
            >
              <img src="/assets/sprites/dvt/btn_gear_chip.png" alt="Bet Chips" referrerPolicy="no-referrer" className="w-full h-full rounded-full object-contain" />
            </button>
          </div>
        </div>

        {/* ================= WOODEN BOTTOM 4 CHIPS + REBET TRAY ================= */}
        <div className="relative z-20 shrink-0 bg-gradient-to-b from-[#825530] via-[#633c1e] to-[#422510] border-t-2 border-[#d4a26a] px-2.5 py-1.5 flex items-center justify-between gap-1.5">
          {chipSlots.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                playZoo('chip', 0.7);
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
            onClick={handleRebet}
            aria-label="Rebet"
            className="w-[52px] h-[52px] min-[375px]:w-[58px] min-[375px]:h-[58px] sm:w-[62px] sm:h-[62px] rounded-full active:scale-92 transition cursor-pointer shrink-0"
          >
            <img src="/assets/sprites/dvt/btn_rebet.png" alt="REBET" referrerPolicy="no-referrer" className="w-full h-full rounded-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]" />
          </button>
        </div>

        {/* GPU-Accelerated Smooth Chip Flight Layer */}
        <ChipFlightOverlay controller={chipFlight} className="z-[36]" />

        {/* ================= ZOO GOLDEN SUNBURST + PURPLE RIBBON SHOWDOWN POPUP (fbb3ac3b.jpg) ================= */}
        {showVictory && winDef && (
          <div className="pointer-events-none absolute inset-0 z-40 bg-black/68 flex flex-col items-center justify-center">
            <div className="relative flex flex-col items-center justify-center animate-victory-pop">
              <div
                className="animate-sunburst absolute w-[310px] h-[310px] rounded-full opacity-90"
                style={{
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(255,235,100,0.8) 0deg 10deg, transparent 10deg 22deg)',
                  maskImage: 'radial-gradient(circle, black 22%, transparent 72%)',
                  WebkitMaskImage: 'radial-gradient(circle, black 22%, transparent 72%)',
                }}
              />
              <div
                className="absolute w-[220px] h-[220px] rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(255,246,155,0.95) 0%, rgba(255,205,40,0.4) 50%, transparent 74%)',
                }}
              />
              <div className="relative z-10 flex items-end justify-center gap-1">
                <img
                  src={winDef.sprite}
                  alt={winDef.name}
                  referrerPolicy="no-referrer"
                  className="w-[144px] h-[144px] object-contain drop-shadow-[0_8px_18px_rgba(0,0,0,0.65)]"
                />
                {winDef.multiplier > 0 && (
                  <span
                    className="font-arcade text-[38px] text-[#ffde3b] leading-none mb-2"
                    style={{ textShadow: '0 2px 0 #702600, 0 4px 10px rgba(0,0,0,0.75)' }}
                  >
                    x{winDef.multiplier}
                  </span>
                )}
              </div>
              <div className="relative z-20 -mt-2 px-10 py-1.5 rounded-full bg-gradient-to-b from-[#d96bff] via-[#9e27eb] to-[#690db5] border-2 border-[#f2c2ff] shadow-[0_6px_18px_rgba(0,0,0,0.75)]">
                <span
                  className="font-arcade text-[24px] tracking-wide text-[#fff27a]"
                  style={{ textShadow: '0 2px 0 #450570' }}
                >
                  {winDef.name}
                </span>
              </div>
            </div>
          </div>
        )}

        {roomToast && (
          <div className="pointer-events-none absolute top-[62px] left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-black/88 border border-amber-300 text-xs font-black text-amber-200 shadow-xl whitespace-nowrap">
            {roomToast}
          </div>
        )}
      </div>

      {subModal === 'trend' && (
        <ZooTrendModal history={history} onClose={() => setSubModal(null)} />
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
