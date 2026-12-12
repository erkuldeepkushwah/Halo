import React, { useEffect, useState } from 'react';
import { ChevronRight, List, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { ModalType, PlayerState } from '../../../types/app';
import { soundFX } from '../../../utils/sound';

interface MineSweeperRoomProps {
  player: PlayerState;
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

interface MineRecord {
  id: string;
  time: string;
  user: string;
  avatar: string;
  pass: number;
  bonus: number;
}

const INITIAL_RECORDS: MineRecord[] = [
  { id: 'r1', time: '09/12 22:51:03', user: 'varun Tagore', avatar: '/assets/sprites/dvt/seat_frame_1.png', pass: 6, bonus: 71.96 },
  { id: 'r2', time: '09/12 22:51:03', user: 'Manisha Talu..', avatar: '/assets/sprites/dvt/seat_frame_2.png', pass: 7, bonus: 54.13 },
  { id: 'r3', time: '09/12 22:51:03', user: 'Sudhir Kumar..', avatar: '/assets/sprites/dvt/seat_frame_3.png', pass: 2, bonus: 33.38 },
  { id: 'r4', time: '09/12 22:50:48', user: 'sharda Bhaga..', avatar: '/assets/sprites/dvt/seat_frame_4.png', pass: 2, bonus: 30.12 },
  { id: 'r5', time: '09/12 22:50:48', user: 'molvi Salman', avatar: '/assets/sprites/dvt/seat_frame_5.png', pass: 3, bonus: 3.92 },
  { id: 'r6', time: '09/12 22:50:48', user: 'Lucky binta ..', avatar: '/assets/sprites/dvt/seat_frame_6.png', pass: 4, bonus: 53.94 },
  { id: 'r7', time: '09/12 22:50:41', user: 'gabin dias', avatar: '/assets/sprites/dvt/seat_frame_3.png', pass: 3, bonus: 38.25 },
  { id: 'r8', time: '09/12 22:50:41', user: 'Sunday Arts', avatar: '/assets/sprites/dvt/seat_frame_1.png', pass: 3, bonus: 37.57 },
  { id: 'r9', time: '09/12 22:50:36', user: 'aaru Mahto', avatar: '/assets/sprites/dvt/seat_frame_2.png', pass: 2, bonus: 19.6 },
];

const RANDOM_NAMES = [
  'Ravi Sharma',
  'Kajal Das',
  'Mukul Verma',
  'Aniket Singh',
  'Priya Patel',
  'Deepak Yadav',
  'Suman Joshi',
];

const BET_OPTIONS = [1, 2, 5, 10, 20] as const;

const BOMB_COUNT_BY_BET: Record<number, number> = {
  1: 1,
  2: 2,
  5: 3,
  10: 4,
  20: 5,
};

const PAYOUT_TABLE: Record<number, number[]> = {
  1: [1.13, 1.27, 1.40, 1.53, 1.67, 1.80, 1.93, 2.07, 2.20, 2.33, 2.47, 2.60, 2.73, 2.87, 3],
  2: [1.14, 1.29, 1.43, 1.57, 1.71, 1.86, 2.00, 2.14, 2.29, 2.43, 2.57, 2.71, 2.86, 3],
  5: [1.15, 1.31, 1.46, 1.62, 1.77, 1.92, 2.08, 2.23, 2.38, 2.54, 2.69, 2.85, 3],
  10: [1.17, 1.33, 1.50, 1.67, 1.83, 2.00, 2.17, 2.33, 2.50, 2.67, 2.83, 3],
  20: [1.18, 1.36, 1.55, 1.73, 1.91, 2.09, 2.27, 2.45, 2.64, 2.82, 3],
};

const OPEN_ROWS = Array.from({ length: 15 }, (_, i) => i + 1);

/** Transparent 3D Glossy Bomb with metallic cap, twisted fuse & glowing spark matching reference photo */
export const GlossySparkBombSvg: React.FC<{ className?: string }> = ({
  className = 'w-11 h-11',
}) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="bombBodyGrad" cx="34%" cy="32%" r="68%">
        <stop offset="0%" stopColor="#6b7280" />
        <stop offset="28%" stopColor="#2b2f36" />
        <stop offset="70%" stopColor="#111318" />
        <stop offset="100%" stopColor="#030406" />
      </radialGradient>
      <radialGradient id="bombWarmSpot" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#fff7cc" stopOpacity="0.95" />
        <stop offset="35%" stopColor="#f59e0b" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="bombCapGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#94a3b8" />
        <stop offset="25%" stopColor="#f3c677" />
        <stop offset="55%" stopColor="#475569" />
        <stop offset="85%" stopColor="#111827" />
        <stop offset="100%" stopColor="#64748b" />
      </linearGradient>
      <radialGradient id="sparkGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="28%" stopColor="#fef08a" />
        <stop offset="60%" stopColor="#f97316" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#dc2626" stopOpacity="0" />
      </radialGradient>
    </defs>

    {/* Ground shadow */}
    <ellipse cx="52" cy="109" rx="28" ry="4.5" fill="rgba(0,0,0,0.28)" />

    {/* Main glossy bomb sphere */}
    <circle cx="52" cy="72" r="35" fill="url(#bombBodyGrad)" stroke="#090b0f" strokeWidth="1.5" />

    {/* Subtle silver outer rim reflection */}
    <path
      d="M23 58 A32 32 0 0 0 42 101"
      fill="none"
      stroke="rgba(255,255,255,0.28)"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M78 52 A31 31 0 0 1 70 97"
      fill="none"
      stroke="rgba(203,213,225,0.34)"
      strokeWidth="1.8"
      strokeLinecap="round"
    />

    {/* Warm amber specular spot */}
    <ellipse cx="38" cy="56" rx="11" ry="9" fill="url(#bombWarmSpot)" />

    {/* Metallic neck collar (tilted toward upper-right) */}
    <g transform="translate(61 39) rotate(18)">
      <path
        d="M-12 0 L-12 12 C-12 15 12 15 12 12 L12 0 Z"
        fill="url(#bombCapGrad)"
        stroke="#0f172a"
        strokeWidth="1.1"
      />
      <ellipse cx="0" cy="0" rx="12" ry="4.2" fill="#9ca3af" stroke="#1e293b" strokeWidth="1" />
      <ellipse cx="0" cy="0" rx="6.5" ry="2.2" fill="#18181b" />
    </g>

    {/* Twisted rope fuse */}
    <path
      d="M61 38 C64 25 76 17 91 21"
      fill="none"
      stroke="#573b26"
      strokeWidth="4.6"
      strokeLinecap="round"
    />
    <path
      d="M61 38 C64 25 76 17 91 21"
      fill="none"
      stroke="#d6b48a"
      strokeWidth="2.6"
      strokeDasharray="2.5 3"
      strokeLinecap="round"
    />

    {/* Fiery starburst spark at fuse tip */}
    <g transform="translate(93 21)">
      <circle cx="0" cy="0" r="17" fill="url(#sparkGlow)" />
      <path
        d="M0,-19 L2.5,-4 L16,-12 L4.5,0 L19,4 L3.5,4.5 L9,18 L0,5.5 L-11,16 L-4,3.5 L-16,1 L-4,-3 L-11,-15 L-2,-4.5 Z"
        fill="#fbbf24"
        opacity="0.92"
      />
      <path
        d="M0,-12 L1.8,-2.5 L10,-8 L3,0 L12,2.5 L2.5,3 L6,12 L0,3.5 L-7,10 L-2.5,2 L-10,0.5 L-2.5,-2 L-7,-10 L-1.5,-3 Z"
        fill="#fffbeb"
      />
      <circle cx="0" cy="0" r="3.4" fill="#ffffff" />
    </g>
  </svg>
);

function multiplierForPass(bet: number, pass: number): number {
  if (pass <= 0) return 1;
  const list = PAYOUT_TABLE[bet] || PAYOUT_TABLE[1];
  const idx = Math.min(pass - 1, list.length - 1);
  return list[idx];
}

function formatMult(mult: number): string {
  return mult === 3 ? '3x' : `${mult.toFixed(2)}x`;
}

function formatXAmount(bet: number, mult: number): string {
  return `₹${(bet * mult).toFixed(2)}`;
}

function nowStamp(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${mi}:${ss}`;
}

export const MineSweeperRoom: React.FC<MineSweeperRoomProps> = ({
  player,
  onExit,
  onAdjustBalance,
  onOpenLobbyModal,
  onToggleSound,
}) => {
  const [status, setStatus] = useState<'idle' | 'playing' | 'boom' | 'cashed'>('idle');
  const [betAmount, setBetAmount] = useState<number>(1);
  const [mines, setMines] = useState<Set<number>>(new Set());
  const [revealedOrder, setRevealedOrder] = useState<number[]>([]);
  const [explodedTile, setExplodedTile] = useState<number | null>(null);
  const [records, setRecords] = useState<MineRecord[]>(INITIAL_RECORDS);
  const [bottomTab, setBottomTab] = useState<'chart' | 'records'>('chart');
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const bombCount = BOMB_COUNT_BY_BET[betAmount] ?? 1;
  const maxSafeTiles = 16 - bombCount;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2200);
  };

  // Live background records feed
  useEffect(() => {
    const t = window.setInterval(() => {
      const name = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
      const bet = BET_OPTIONS[Math.floor(Math.random() * BET_OPTIONS.length)];
      const maxOpen = 16 - (BOMB_COUNT_BY_BET[bet] ?? 1);
      const pass = 1 + Math.floor(Math.random() * Math.min(7, maxOpen));
      const bonus = Number((bet * multiplierForPass(bet, pass)).toFixed(2));
      const frame = `/assets/sprites/dvt/seat_frame_${1 + Math.floor(Math.random() * 6)}.png`;
      setRecords((prev) => [
        {
          id: `mr-${Date.now()}`,
          time: nowStamp(),
          user: name,
          avatar: frame,
          pass,
          bonus,
        },
        ...prev.slice(0, 24),
      ]);
    }, 6500);
    return () => window.clearInterval(t);
  }, []);

  const startRound = () => {
    if (player.balance < betAmount) {
      soundFX.playLoss();
      showToast('Insufficient balance! Tap Add Cash.');
      return;
    }
    soundFX.playClick();
    onAdjustBalance(-betAmount, `Bomb Blast ₹${betAmount} Entry`, betAmount);

    const mineSet = new Set<number>();
    while (mineSet.size < bombCount) {
      mineSet.add(Math.floor(Math.random() * 16));
    }
    setMines(mineSet);
    setRevealedOrder([]);
    setExplodedTile(null);
    setStatus('playing');
    setBottomTab('chart');
  };

  const passCount = revealedOrder.length;
  const currentMult = multiplierForPass(betAmount, passCount);
  const currentPayout = Number((betAmount * currentMult).toFixed(2));
  const nextMult =
    passCount < maxSafeTiles ? multiplierForPass(betAmount, passCount + 1) : 3;
  const nextPayout = Number((betAmount * nextMult).toFixed(2));

  const unpickedSafeChanceMap = new Map<number, number>();
  if (status === 'boom' || status === 'cashed') {
    let nextStep = passCount + 1;
    for (let i = 0; i < 16; i++) {
      if (!mines.has(i) && !revealedOrder.includes(i)) {
        unpickedSafeChanceMap.set(i, nextStep);
        nextStep += 1;
      }
    }
  }

  const cashOut = (overridePass?: number) => {
    const p = overridePass ?? passCount;
    if (p <= 0) return;
    const mult = multiplierForPass(betAmount, p);
    const winVal = Number((betAmount * mult).toFixed(2));
    soundFX.playWin();
    onAdjustBalance(winVal, `Bomb Blast Cash Out (${p} Open · ${formatMult(mult)})`, 0);
    setStatus('cashed');
    showToast(`Cashed Out ₹${winVal.toFixed(2)} (${formatMult(mult)})!`);
    setRecords((prev) => [
      {
        id: `me-${Date.now()}`,
        time: nowStamp(),
        user: player.playerName,
        avatar: '/assets/sprites/avatar.png',
        pass: p,
        bonus: winVal,
      },
      ...prev.slice(0, 24),
    ]);
  };

  const handleTileTap = (idx: number) => {
    if (status !== 'playing' || revealedOrder.includes(idx)) return;
    setBottomTab('chart');
    if (mines.has(idx)) {
      soundFX.playLoss();
      setExplodedTile(idx);
      setStatus('boom');
      showToast('BOOM! Bomb Blast!');
      return;
    }
    soundFX.playCoin();
    const nextOrder = [...revealedOrder, idx];
    setRevealedOrder(nextOrder);
    if (nextOrder.length === maxSafeTiles) {
      cashOut(nextOrder.length);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0f1714]">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-white flex flex-col overflow-hidden select-none sm:rounded-[22px] sm:border-2 sm:border-emerald-700/60 shadow-2xl">
        {/* Top Emerald Curved Header */}
        <div className="relative z-20 shrink-0 bg-gradient-to-r from-[#0a5c3a] via-[#10804e] to-[#0a5c3a] px-3 py-2 flex items-center justify-between shadow-md">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setMenuOpen(true);
            }}
            aria-label="Open menu"
            className="w-9 h-9 rounded-full bg-black/20 border border-white/50 flex items-center justify-center text-white active:scale-90 transition cursor-pointer"
          >
            <List className="w-5 h-5" />
          </button>

          {/* Dark Green Balance Pill */}
          <div className="px-6 py-1 rounded-full bg-[#094a22] border border-emerald-400/25 text-[15px] font-bold text-white tabular-nums shadow-inner">
            ₹ {player.balance.toFixed(2)}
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

        {/* 4x4 Bomb Blast Board */}
        <div className="shrink-0 px-3 pt-2 pb-1">
          <div className="relative grid grid-cols-4 grid-rows-4 gap-1.5 w-full h-[216px] min-[390px]:h-[236px] sm:h-[256px] max-h-[34dvh] mx-auto">
            {Array.from({ length: 16 }).map((_, idx) => {
              const openIdx = revealedOrder.indexOf(idx);
              const isPickedSafe = openIdx !== -1;
              const isMine = mines.has(idx);
              const showAll = status === 'boom' || status === 'cashed';
              const isUnpickedSafe = showAll && !isMine && !isPickedSafe;
              const isExploded = explodedTile === idx;
              const tileMult = isPickedSafe ? multiplierForPass(betAmount, openIdx + 1) : null;
              const unpickedChance = unpickedSafeChanceMap.get(idx);
              const unpickedMult =
                unpickedChance !== undefined
                  ? multiplierForPass(betAmount, unpickedChance)
                  : null;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleTileTap(idx)}
                  className={`relative w-full h-full min-h-0 rounded-[6px] flex flex-col items-center justify-center overflow-hidden transition cursor-pointer ${
                    isExploded
                      ? 'bg-gradient-to-b from-amber-200 via-orange-200 to-rose-300 border-2 border-red-600 shadow-[inset_0_0_10px_rgba(220,38,38,0.45)]'
                      : isPickedSafe
                      ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 text-white shadow-inner'
                      : showAll && isMine
                      ? 'bg-rose-100 border border-rose-400'
                      : isUnpickedSafe
                      ? 'bg-emerald-50 border border-emerald-300/80 text-emerald-700'
                      : 'bg-[#a3a3a3] hover:bg-[#969696] active:scale-96 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
                  }`}
                >
                  {isPickedSafe && tileMult !== null && (
                    <>
                      <Sparkles className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                      <span className="text-[11px] font-black text-white leading-tight tabular-nums drop-shadow">
                        {formatXAmount(betAmount, tileMult)}
                      </span>
                    </>
                  )}

                  {isUnpickedSafe && unpickedMult !== null && (
                    <>
                      <span className="text-[9px] font-extrabold text-emerald-700 leading-none uppercase tracking-wide">
                        SAFE
                      </span>
                      <span className="mt-0.5 text-[11px] font-black text-emerald-800 leading-tight tabular-nums">
                        {formatXAmount(betAmount, unpickedMult)}
                      </span>
                    </>
                  )}

                  {(isExploded || (showAll && isMine)) && (
                    <div className="relative w-full h-full flex items-center justify-center p-0.5">
                      {isExploded && (
                        <span className="pointer-events-none absolute inset-1 rounded-full bg-amber-400/40 animate-ping" />
                      )}
                      <GlossySparkBombSvg
                        className={`relative z-10 w-[82%] h-[82%] drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)] ${
                          isExploded ? 'scale-105' : 'opacity-95'
                        }`}
                      />
                      {isExploded && (
                        <span className="absolute z-20 bottom-0.5 px-1 py-[1px] rounded bg-red-600 text-[7.5px] font-black text-white leading-none tracking-wider uppercase shadow">
                          BLAST
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}

            {/* Center Glowing Blue Circular Start Button (Idle only, never blocks result cards) */}
            {status === 'idle' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <button
                  type="button"
                  onClick={startRound}
                  className="pointer-events-auto w-[80px] h-[80px] rounded-full bg-[#0d7df8] text-white font-black text-[17px] shadow-[0_0_0_9px_rgba(56,152,255,0.35),0_8px_20px_rgba(13,125,248,0.5)] active:scale-92 transition cursor-pointer flex items-center justify-center"
                >
                  Start
                </button>
              </div>
            )}
          </div>

          {/* Live Status / Result Bar / Bet Selector */}
          <div className="mt-2">
            {status === 'playing' ? (
              <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-300 rounded-xl px-3 py-1.5">
                <div className="text-left">
                  <div className="text-[11px] font-bold text-slate-600 tabular-nums">
                    Chance: <span className="font-black text-emerald-700">{passCount}</span>
                    {passCount > 0 && (
                      <span className="ml-1 font-black text-emerald-700">
                        (₹{currentPayout.toFixed(2)})
                      </span>
                    )}{' '}
                    · Next:{' '}
                    <span className="font-black text-amber-700">₹{nextPayout.toFixed(2)}</span>
                  </div>
                  <div className="text-[14px] font-black text-emerald-600 tabular-nums">
                    Bonus: ₹{currentPayout.toFixed(2)} ({bombCount} Bomb{bombCount > 1 ? 's' : ''})
                  </div>
                </div>
                <button
                  type="button"
                  disabled={passCount === 0}
                  onClick={() => cashOut()}
                  className={`px-3.5 py-2 rounded-lg text-xs font-black text-white shadow cursor-pointer shrink-0 ${
                    passCount > 0
                      ? 'bg-emerald-600 hover:bg-emerald-500 active:scale-95'
                      : 'bg-slate-400 cursor-not-allowed'
                  }`}
                >
                  Cash Out
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                {status === 'idle' ? (
                  <p className="text-center text-[13px] font-black leading-snug text-[#f2a01d]">
                    Open boxes without hitting a bomb! ({bombCount} Bomb{bombCount > 1 ? 's' : ''} · Max ₹{(betAmount * 3).toFixed(0)})
                  </p>
                ) : (
                  <div
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 border ${
                      status === 'boom'
                        ? 'bg-rose-50 border-rose-300'
                        : 'bg-emerald-50 border-emerald-300'
                    }`}
                  >
                    <div className="text-left min-w-0">
                      <div
                        className={`text-[12.5px] font-black leading-tight ${
                          status === 'boom' ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {status === 'boom'
                          ? 'BOOM! Bomb Blast — All Cards Revealed'
                          : `Cashed Out ₹${currentPayout.toFixed(2)}!`}
                      </div>
                      <div className="text-[10.5px] font-bold text-slate-600 tabular-nums">
                        Opened: {passCount}/{maxSafeTiles} · {bombCount} Bomb{bombCount > 1 ? 's' : ''} shown
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={startRound}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0d7df8] hover:bg-blue-600 text-xs font-black text-white shadow active:scale-95 transition cursor-pointer shrink-0"
                    >
                      Play Again
                    </button>
                  </div>
                )}

                {/* Bet Selector Row */}
                <div className="flex items-center justify-center gap-1 flex-wrap">
                  <span className="text-[11px] font-bold text-slate-500 mr-0.5">Bet:</span>
                  {BET_OPTIONS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setBetAmount(b);
                        if (status !== 'idle') {
                          setStatus('idle');
                          setMines(new Set());
                          setRevealedOrder([]);
                          setExplodedTile(null);
                        }
                      }}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-black border cursor-pointer tabular-nums transition flex items-center gap-1 ${
                        betAmount === b
                          ? 'bg-[#0d7df8] text-white border-[#0d7df8] shadow-sm'
                          : 'bg-slate-100 text-slate-700 border-slate-300'
                      }`}
                    >
                      <span>₹{b}</span>
                      <span
                        className={`text-[9px] font-bold ${
                          betAmount === b ? 'text-amber-200' : 'text-rose-600'
                        }`}
                      >
                        {BOMB_COUNT_BY_BET[b]}💣
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Panel: Payout Multiplier Chart & Records */}
        <div className="flex-1 min-h-0 flex flex-col px-3 pt-1 pb-1.5 overflow-hidden">
          <div className="flex items-center justify-between gap-2 mb-1.5 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setBottomTab('chart');
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-black cursor-pointer transition ${
                  bottomTab === 'chart'
                    ? 'bg-[#0a5c3a] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                Chance Payout
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setBottomTab('records');
                }}
                className={`px-3 py-1 rounded-full text-[12px] font-black cursor-pointer transition ${
                  bottomTab === 'records'
                    ? 'bg-[#0d9ca8] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                Records
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="flex items-center text-[12px] font-black text-slate-800 cursor-pointer"
            >
              more <ChevronRight className="w-4 h-4 -ml-0.5" />
            </button>
          </div>

          {bottomTab === 'chart' ? (
            <div className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70">
              <table className="w-full border-collapse text-right text-[11px] tabular-nums">
                <thead className="sticky top-0 z-10 bg-[#0a5c3a] text-white">
                  <tr>
                    <th className="py-1.5 px-1.5 text-center font-black border-b border-emerald-700">
                      Chance
                    </th>
                    {BET_OPTIONS.map((b) => (
                      <th
                        key={b}
                        className={`py-1 px-1 font-black border-b border-emerald-700 leading-tight ${
                          betAmount === b ? 'bg-[#f59e0b] text-[#451a03]' : ''
                        }`}
                      >
                        <div>₹{b}</div>
                        <div
                          className={`text-[9px] font-bold ${
                            betAmount === b ? 'text-[#78350f]' : 'text-emerald-200'
                          }`}
                        >
                          {BOMB_COUNT_BY_BET[b]} Bomb{BOMB_COUNT_BY_BET[b] > 1 ? 's' : ''}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/90">
                  {OPEN_ROWS.map((openNum) => {
                    const isCurrentRow = passCount === openNum;
                    const isNextRow = status === 'playing' && passCount + 1 === openNum;
                    return (
                      <tr
                        key={openNum}
                        className={
                          isCurrentRow
                            ? 'bg-emerald-100 font-black'
                            : isNextRow
                            ? 'bg-amber-50'
                            : 'bg-white'
                        }
                      >
                        <td
                          className={`py-1 px-1.5 text-center font-extrabold border-r border-slate-200 ${
                            isCurrentRow ? 'text-emerald-800' : 'text-slate-700'
                          }`}
                        >
                          {openNum}
                        </td>
                        {BET_OPTIONS.map((b) => {
                          const val = PAYOUT_TABLE[b][openNum - 1];
                          const isActiveCell = betAmount === b && isCurrentRow;
                          const isBetCol = betAmount === b;
                          return (
                            <td
                              key={b}
                              className={`py-1 px-1 ${
                                isActiveCell
                                  ? 'bg-emerald-600 text-white font-black'
                                  : isBetCol
                                  ? 'bg-amber-50/80 text-slate-900 font-bold'
                                  : 'text-slate-600 font-medium'
                              }`}
                            >
                              {val === undefined ? (
                                <span className="text-slate-400">—</span>
                              ) : val === 3 ? (
                                <strong className={isActiveCell ? 'text-white' : 'text-emerald-700'}>
                                  {formatXAmount(b, val)}
                                </strong>
                              ) : (
                                formatXAmount(b, val)
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="grid grid-cols-[1.35fr_1.5fr_0.5fr_0.95fr] text-[12px] font-semibold text-slate-400 pb-1.5 border-b border-slate-200 shrink-0">
                <span>Time</span>
                <span className="pl-3">User</span>
                <span className="text-center">Open</span>
                <span className="text-right">Bonus</span>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-200/80">
                {records.map((rec) => (
                  <div
                    key={rec.id}
                    className="grid grid-cols-[1.35fr_1.5fr_0.5fr_0.95fr] items-center py-2 text-[12.5px] text-slate-800"
                  >
                    <span className="text-[11.5px] font-medium text-slate-700 tabular-nums whitespace-nowrap">
                      {rec.time}
                    </span>
                    <div className="flex items-center gap-1 min-w-0 pl-1">
                      <img
                        src={rec.avatar}
                        alt=""
                        className="w-7 h-7 rounded-full object-contain shrink-0"
                      />
                      <span className="truncate font-semibold text-slate-800">{rec.user}</span>
                    </div>
                    <span className="text-center font-bold text-slate-800 tabular-nums">{rec.pass}</span>
                    <span className="text-right font-bold text-slate-900 tabular-nums">
                      ₹{rec.bonus.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Toast */}
        {toast && (
          <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-slate-900/90 text-[11px] font-bold text-amber-200 whitespace-nowrap shadow-xl">
            {toast}
          </div>
        )}

        {/* Menu Drawer */}
        {menuOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/65 flex items-start justify-start p-3"
            onClick={() => setMenuOpen(false)}
          >
            <div
              className="w-52 rounded-2xl bg-[#0b4b32] border border-emerald-400/50 p-3 space-y-2 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-white/15 pb-2">
                <span className="text-xs font-black text-amber-300">BOMB BLAST</span>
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
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white/10 text-xs font-bold text-white cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  {player.soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-emerald-300" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-rose-300" />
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
                className="w-full py-2 rounded-lg bg-red-600 text-xs font-black text-white cursor-pointer"
              >
                Back to Lobby
              </button>
            </div>
          </div>
        )}

        {/* More Records Modal */}
        {moreOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/65 flex items-center justify-center p-3"
            onClick={() => setMoreOpen(false)}
          >
            <div
              className="w-full max-w-[360px] rounded-2xl bg-white border-2 border-[#0d9ca8] p-3.5 max-h-[75vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-black text-[#0d9ca8]">All Bomb Blast Winners</span>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  className="text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
                {records.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between py-2 text-xs text-slate-800"
                  >
                    <span className="text-slate-500 tabular-nums">{rec.time}</span>
                    <span className="font-bold">{rec.user}</span>
                    <span className="font-black text-emerald-700 tabular-nums">
                      {rec.pass} Open · ₹{rec.bonus.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
