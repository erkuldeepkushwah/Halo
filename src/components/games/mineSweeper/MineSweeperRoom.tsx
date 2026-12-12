import React, { useEffect, useState } from 'react';
import { Bomb, ChevronRight, List, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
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

const BET_OPTIONS = [1, 2, 5, 10, 20];
const MINE_COUNT = 3; // 3 mines in 16 boxes

function multiplierForPass(pass: number): number {
  if (pass <= 0) return 1;
  // Fair progressive multiplier for 3 mines out of 16 tiles
  let prob = 1;
  for (let i = 0; i < pass; i++) {
    prob *= (16 - MINE_COUNT - i) / (16 - i);
  }
  return Number((0.96 / prob).toFixed(2));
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
  const [betAmount, setBetAmount] = useState(1);
  const [mines, setMines] = useState<Set<number>>(new Set());
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [explodedTile, setExplodedTile] = useState<number | null>(null);
  const [records, setRecords] = useState<MineRecord[]>(INITIAL_RECORDS);
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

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
      const pass = 2 + Math.floor(Math.random() * 6);
      const bet = [2, 5, 10, 20][Math.floor(Math.random() * 4)];
      const bonus = Number((bet * multiplierForPass(pass)).toFixed(2));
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
    onAdjustBalance(-betAmount, 'MineSweeper Entry', betAmount);

    const mineSet = new Set<number>();
    while (mineSet.size < MINE_COUNT) {
      mineSet.add(Math.floor(Math.random() * 16));
    }
    setMines(mineSet);
    setRevealed(new Set());
    setExplodedTile(null);
    setStatus('playing');
  };

  const passCount = revealed.size;
  const currentMult = multiplierForPass(passCount);
  const currentPayout = Number((betAmount * currentMult).toFixed(2));

  const cashOut = (overridePass?: number) => {
    const p = overridePass ?? passCount;
    if (p <= 0) return;
    const winVal = Number((betAmount * multiplierForPass(p)).toFixed(2));
    soundFX.playWin();
    onAdjustBalance(winVal, `MineSweeper Cash Out (${p} Pass)`, 0);
    setStatus('cashed');
    showToast(`Cashed Out ₹${winVal.toFixed(2)}!`);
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
    if (status !== 'playing' || revealed.has(idx)) return;
    if (mines.has(idx)) {
      soundFX.playLoss();
      setExplodedTile(idx);
      setStatus('boom');
      showToast('BOOM! You hit a mine.');
      return;
    }
    soundFX.playCoin();
    const next = new Set(revealed);
    next.add(idx);
    setRevealed(next);
    if (next.size === 16 - MINE_COUNT) {
      cashOut(next.size);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0f1714]">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-white flex flex-col overflow-hidden select-none sm:rounded-[22px] sm:border-2 sm:border-emerald-700/60 shadow-2xl">
        {/* Top Emerald Curved Header (exact screenshot 22-51-12) */}
        <div className="relative z-20 bg-gradient-to-r from-[#0a5c3a] via-[#10804e] to-[#0a5c3a] px-3 py-2.5 flex items-center justify-between shadow-md">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setMenuOpen(true);
            }}
            className="w-9 h-9 rounded-full bg-black/20 border border-white/50 flex items-center justify-center text-white active:scale-90 transition cursor-pointer"
          >
            <List className="w-5 h-5" />
          </button>

          {/* Dark Green Balance Pill */}
          <div className="px-6 py-1 rounded-full bg-[#094a22] border border-emerald-400/25 text-[16px] font-bold text-white tabular-nums shadow-inner">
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

        {/* 4x4 MineSweeper Board with Centered Sky-Blue Start Button */}
        <div className="shrink-0 px-3.5 pt-2.5 pb-1.5">
          <div className="relative grid grid-cols-4 gap-1.5 w-full max-h-[38dvh] aspect-[1.22/1] mx-auto">
            {Array.from({ length: 16 }).map((_, idx) => {
              const isSafe = revealed.has(idx);
              const isMine = mines.has(idx);
              const showAll = status === 'boom' || status === 'cashed';
              const isExploded = explodedTile === idx;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleTileTap(idx)}
                  className={`relative rounded-[4px] flex flex-col items-center justify-center transition cursor-pointer ${
                    isExploded
                      ? 'bg-red-600 text-white shadow-inner'
                      : isSafe
                      ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 text-white shadow-inner'
                      : showAll && isMine
                      ? 'bg-rose-200 text-rose-700 border border-rose-400'
                      : 'bg-[#a3a3a3] hover:bg-[#969696] active:scale-96'
                  }`}
                >
                  {isSafe && (
                    <>
                      <Sparkles className="w-5 h-5 text-amber-200" />
                      <span className="text-[10px] font-black text-amber-100">SAFE</span>
                    </>
                  )}
                  {(isExploded || (showAll && isMine)) && (
                    <Bomb className="w-6 h-6 text-slate-900" />
                  )}
                </button>
              );
            })}

            {/* Center Glowing Blue Circular Start Button (Idle / After round ends) */}
            {status !== 'playing' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <button
                  type="button"
                  onClick={startRound}
                  className="pointer-events-auto w-[86px] h-[86px] rounded-full bg-[#0d7df8] text-white font-black text-[18px] shadow-[0_0_0_10px_rgba(56,152,255,0.35),0_8px_20px_rgba(13,125,248,0.5)] active:scale-92 transition cursor-pointer flex items-center justify-center"
                >
                  {status === 'idle' ? 'Start' : 'Again'}
                </button>
              </div>
            )}
          </div>

          {/* Authentic Bold Orange Tagline */}
          <div className="text-center mt-2.5 px-2">
            {status === 'playing' ? (
              <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-300 rounded-xl px-3 py-2">
                <div className="text-left">
                  <div className="text-[11px] font-bold text-slate-600">
                    Pass: <span className="font-black text-emerald-700">{passCount}</span> · Next:{' '}
                    <span className="font-black text-amber-700">
                      {multiplierForPass(passCount + 1)}x
                    </span>
                  </div>
                  <div className="text-[15px] font-black text-emerald-600 tabular-nums">
                    Bonus: ₹{currentPayout.toFixed(2)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={passCount === 0}
                  onClick={() => cashOut()}
                  className={`px-4 py-2 rounded-lg text-xs font-black text-white shadow cursor-pointer ${
                    passCount > 0
                      ? 'bg-emerald-600 hover:bg-emerald-500 active:scale-95'
                      : 'bg-slate-400 cursor-not-allowed'
                  }`}
                >
                  Cash Out
                </button>
              </div>
            ) : (
              <>
                <p className="text-[15px] font-black leading-snug text-[#f2a01d] drop-shadow-[0_1px_0_rgba(255,255,255,0.8)]">
                  Check the boxes that you thonk have no mines to get a bonus!
                </p>
                {/* Compact Bet Selector Row */}
                <div className="flex items-center justify-center gap-1.5 mt-2">
                  <span className="text-[11px] font-bold text-slate-500">Bet:</span>
                  {BET_OPTIONS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setBetAmount(b);
                      }}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border cursor-pointer tabular-nums ${
                        betAmount === b
                          ? 'bg-[#0d7df8] text-white border-[#0d7df8]'
                          : 'bg-slate-100 text-slate-600 border-slate-300'
                      }`}
                    >
                      ₹{b}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* MineSweeper Record Section */}
        <div className="flex-1 min-h-0 flex flex-col px-3 pt-1.5 overflow-hidden">
          <div className="flex items-center justify-between mb-1.5">
            <h3 className="text-[16px] font-black text-[#0d9ca8]">MineSweeper Record</h3>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="flex items-center text-[13px] font-black text-slate-900 cursor-pointer"
            >
              more <ChevronRight className="w-4 h-4 -ml-0.5" />
            </button>
          </div>

          <div className="grid grid-cols-[1.35fr_1.5fr_0.5fr_0.95fr] text-[12px] font-semibold text-slate-400 pb-1.5 border-b border-slate-200">
            <span>Time</span>
            <span className="pl-3">User</span>
            <span className="text-center">Pass</span>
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

        {/* Toast */}
        {toast && (
          <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-slate-900/90 text-[11px] font-bold text-amber-200 whitespace-nowrap shadow-xl">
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
                <span className="text-xs font-black text-amber-300">MINE SWEEPER</span>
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
                <span className="text-sm font-black text-[#0d9ca8]">All MineSweeper Winners</span>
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
                      {rec.pass} Pass · ₹{rec.bonus.toFixed(2)}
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
