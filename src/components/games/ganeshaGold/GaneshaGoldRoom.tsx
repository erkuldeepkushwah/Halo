import React, { useCallback, useEffect, useRef, useState } from 'react';
import { List, RefreshCw, Volume2, VolumeX, Wallet, X } from 'lucide-react';
import { ModalType, PlayerState } from '../../../types/app';
import { soundFX } from '../../../utils/sound';
import { PlayerInfoModal } from '../dragonTiger/DvtSubModals';

interface GaneshaGoldRoomProps {
  player: PlayerState;
  onExit: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
  onOpenLobbyModal: (modal: ModalType) => void;
  onToggleSound: () => void;
}

type SymbolId =
  | 'wild'
  | 'scatter'
  | 'lady'
  | 'diya'
  | 'flowers'
  | 'haldi'
  | 'A'
  | 'K'
  | 'Q'
  | 'J';

interface SymbolDef {
  id: SymbolId;
  sprite: string;
  weight: number;
  pay3: number;
  pay4: number;
  pay5: number;
}

const SYMBOLS: Record<SymbolId, SymbolDef> = {
  wild: { id: 'wild', sprite: '/assets/sprites/ganesha/sym_wild.png', weight: 6, pay3: 0, pay4: 0, pay5: 0 },
  scatter: { id: 'scatter', sprite: '/assets/sprites/ganesha/sym_scatter.png', weight: 4, pay3: 0, pay4: 0, pay5: 0 },
  lady: { id: 'lady', sprite: '/assets/sprites/ganesha/sym_lady.png', weight: 9, pay3: 2.5, pay4: 6, pay5: 15 },
  diya: { id: 'diya', sprite: '/assets/sprites/ganesha/sym_diya.png', weight: 11, pay3: 1.8, pay4: 4.5, pay5: 10 },
  flowers: { id: 'flowers', sprite: '/assets/sprites/ganesha/sym_flowers.png', weight: 12, pay3: 1.5, pay4: 3.5, pay5: 8 },
  haldi: { id: 'haldi', sprite: '/assets/sprites/ganesha/sym_haldi.png', weight: 14, pay3: 1.2, pay4: 2.8, pay5: 6 },
  A: { id: 'A', sprite: '/assets/sprites/ganesha/sym_A.png', weight: 16, pay3: 0.8, pay4: 1.8, pay5: 4 },
  K: { id: 'K', sprite: '/assets/sprites/ganesha/sym_K.png', weight: 17, pay3: 0.7, pay4: 1.5, pay5: 3.2 },
  Q: { id: 'Q', sprite: '/assets/sprites/ganesha/sym_Q.png', weight: 18, pay3: 0.6, pay4: 1.2, pay5: 2.5 },
  J: { id: 'J', sprite: '/assets/sprites/ganesha/sym_J.png', weight: 18, pay3: 0.5, pay4: 1.0, pay5: 2.0 },
};

const SYMBOL_LIST = Object.values(SYMBOLS);
const BET_STEPS = [0.3, 0.6, 1.5, 3, 6, 15, 30];

const INITIAL_GRID: SymbolId[][] = [
  ['haldi', 'haldi', 'wild', 'lady', 'flowers'],
  ['flowers', 'diya', 'J', 'Q', 'haldi'],
  ['diya', 'wild', 'lady', 'A', 'haldi'],
];

function pickSymbol(col: number): SymbolId {
  // Wild only on reels 2, 3, 4 (indices 1, 2, 3) like authentic 243-ways slots
  const pool = col === 0 || col === 4 ? SYMBOL_LIST.filter((s) => s.id !== 'wild') : SYMBOL_LIST;
  const total = pool.reduce((sum, s) => sum + s.weight, 0);
  let r = Math.random() * total;
  for (const s of pool) {
    r -= s.weight;
    if (r <= 0) return s.id;
  }
  return 'A';
}

function generateGrid(): SymbolId[][] {
  return [0, 1, 2].map(() => [0, 1, 2, 3, 4].map((col) => pickSymbol(col)));
}

function evaluate243Ways(
  grid: SymbolId[][],
  bet: number,
  freeSpinMult: number
): { win: number; winCells: Set<string>; scatters: number } {
  const winCells = new Set<string>();
  let totalWin = 0;

  // Count scatters
  let scatters = 0;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 5; c++) {
      if (grid[r][c] === 'scatter') scatters += 1;
    }
  }
  if (scatters >= 3) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        if (grid[r][c] === 'scatter') winCells.add(`${r}-${c}`);
      }
    }
  }

  // Unique symbols on reel 0 (excluding scatter)
  const reel0Syms = Array.from(
    new Set([grid[0][0], grid[1][0], grid[2][0]].filter((s) => s !== 'scatter' && s !== 'wild'))
  );

  for (const sym of reel0Syms) {
    let ways = 1;
    let streak = 0;
    const matchedPerCol: number[][] = [];

    for (let c = 0; c < 5; c++) {
      const rows: number[] = [];
      for (let r = 0; r < 3; r++) {
        if (grid[r][c] === sym || grid[r][c] === 'wild') rows.push(r);
      }
      if (rows.length === 0) break;
      streak += 1;
      ways *= rows.length;
      matchedPerCol.push(rows);
    }

    if (streak >= 3) {
      const def = SYMBOLS[sym];
      const baseMult = streak === 3 ? def.pay3 : streak === 4 ? def.pay4 : def.pay5;
      totalWin += bet * baseMult * (ways * 0.45) * freeSpinMult;
      matchedPerCol.forEach((rows, c) => {
        rows.forEach((r) => winCells.add(`${r}-${c}`));
      });
    }
  }

  return { win: Number(totalWin.toFixed(2)), winCells, scatters };
}

export const GaneshaGoldRoom: React.FC<GaneshaGoldRoomProps> = ({
  player,
  onExit,
  onAdjustBalance,
  onOpenLobbyModal,
  onToggleSound,
}) => {
  const [grid, setGrid] = useState<SymbolId[][]>(INITIAL_GRID);
  const [spinningCols, setSpinningCols] = useState<boolean[]>([false, false, false, false, false]);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [betIdx, setBetIdx] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [freeSpins, setFreeSpins] = useState(0);
  const [autoSpin, setAutoSpin] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [bannerMode, setBannerMode] = useState<'ways' | 'scatter' | 'win'>('ways');
  const [sideBalances, setSideBalances] = useState([0.82, 1530.62, 537.95, 1523.74, 1177.61]);
  const [sideWinFloat, setSideWinFloat] = useState<number | null>(5.3);

  const [menuOpen, setMenuOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [betPickerOpen, setBetPickerOpen] = useState(false);
  const [selectedSideBotIdx, setSelectedSideBotIdx] = useState<number | null>(null);
  const [magicFx, setMagicFx] = useState<{ icon: string; seatIdx: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isSpinning = spinningCols.some(Boolean);
  const bet = BET_STEPS[betIdx];

  const holdTimerRef = useRef<number | null>(null);
  const autoRef = useRef(autoSpin);
  autoRef.current = autoSpin;
  const balanceRef = useRef(player.balance);
  balanceRef.current = player.balance;
  const freeSpinsRef = useRef(freeSpins);
  freeSpinsRef.current = freeSpins;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2200);
  }, []);

  // Cycle idle banner text between 243 Ways and Scatter info
  useEffect(() => {
    if (lastWin > 0) {
      setBannerMode('win');
      return;
    }
    const t = window.setInterval(() => {
      setBannerMode((m) => (m === 'ways' ? 'scatter' : 'ways'));
    }, 3500);
    return () => window.clearInterval(t);
  }, [lastWin]);

  // Subtle side VIP live activity
  useEffect(() => {
    const t = window.setInterval(() => {
      const winBonus = Number((1.2 + Math.random() * 8.4).toFixed(1));
      setSideWinFloat(winBonus);
      setSideBalances((prev) =>
        prev.map((b, i) => (i === 3 ? Number((b + winBonus).toFixed(2)) : Number((b + (Math.random() - 0.45) * 1.5).toFixed(2))))
      );
      window.setTimeout(() => setSideWinFloat(null), 2200);
    }, 5500);
    return () => window.clearInterval(t);
  }, []);

  const triggerSpin = useCallback(() => {
    if (isSpinning) return;
    const usingFree = freeSpinsRef.current > 0;
    if (!usingFree && balanceRef.current < bet) {
      setAutoSpin(false);
      soundFX.playLoss();
      showToast('Insufficient balance! Tap Add Cash.');
      return;
    }

    soundFX.playClick();
    setWinCells(new Set());
    setLastWin(0);
    if (usingFree) {
      setFreeSpins((f) => Math.max(0, f - 1));
    } else {
      onAdjustBalance(-bet, `Ganesha Gold Spin`, bet);
    }

    const nextGrid = generateGrid();
    setSpinningCols([true, true, true, true, true]);

    const baseDelay = turbo ? 220 : 460;
    const stepDelay = turbo ? 90 : 175;

    // Flicker symbols while spinning
    const flicker = window.setInterval(() => {
      setGrid((curr) =>
        curr.map((row) => row.map((sym, c) => (Math.random() > 0.3 ? pickSymbol(c) : sym)))
      );
    }, 85);

    [0, 1, 2, 3, 4].forEach((col) => {
      window.setTimeout(() => {
        setSpinningCols((prev) => {
          const copy = [...prev];
          copy[col] = false;
          return copy;
        });
        setGrid((curr) =>
          curr.map((row, r) => row.map((cell, c) => (c === col ? nextGrid[r][c] : cell)))
        );
        soundFX.playChip();

        if (col === 4) {
          window.clearInterval(flicker);
          setGrid(nextGrid);
          const result = evaluate243Ways(nextGrid, bet, usingFree ? 2 : 1);
          setWinCells(result.winCells);
          if (result.scatters >= 3) {
            const addedSpins = result.scatters >= 4 ? 15 : 8;
            setFreeSpins((f) => f + addedSpins);
            showToast(`🎉 ${addedSpins} FREE SPINS TRIGGERED!`);
            soundFX.playWin();
          }
          if (result.win > 0) {
            setLastWin(result.win);
            setBannerMode('win');
            soundFX.playWin();
            onAdjustBalance(result.win, `Ganesha Gold Win`, 0);
          }
        }
      }, baseDelay + col * stepDelay);
    });
  }, [bet, isSpinning, onAdjustBalance, showToast, turbo]);

  // Auto-spin loop
  useEffect(() => {
    if (!autoSpin || isSpinning) return;
    const t = window.setTimeout(() => {
      if (autoRef.current) triggerSpin();
    }, turbo ? 550 : 1150);
    return () => window.clearTimeout(t);
  }, [autoSpin, isSpinning, triggerSpin, turbo]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#120718]">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] bg-gradient-to-b from-[#2b1428] via-[#210c1c] to-[#12070f] flex flex-col overflow-hidden select-none sm:rounded-[22px] sm:border-2 sm:border-amber-500/40 shadow-2xl">
        {/* Top Floating Controls */}
        <div className="absolute top-2.5 inset-x-3 z-30 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setMenuOpen(true);
            }}
            className="w-9 h-9 rounded-full bg-black/50 border border-white/40 flex items-center justify-center text-white active:scale-90 transition cursor-pointer"
          >
            <List className="w-5 h-5" />
          </button>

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

        {/* Upper Ganesha Sanctuary Hero + 6 Live Side VIP Avatars */}
        <div className="relative h-[38dvh] min-h-[185px] max-h-[340px] shrink-0 w-full flex items-end justify-center overflow-hidden bg-gradient-to-b from-[#3d1c2e] via-[#8f6c5f] to-[#2c1522]">
          {/* Sunlit Temple Arch Glow Behind Ganesha */}
          <div className="absolute inset-x-8 top-4 bottom-0 rounded-t-[180px] bg-gradient-to-b from-[#d8e8f8] via-[#f6e6d0] to-[#3a1a28] overflow-hidden shadow-[inset_0_0_24px_rgba(40,12,24,0.85)]">
            <img
              src="/assets/sprites/ganesha/ganesha_hero.jpg"
              alt="Lord Ganesha"
              className={`w-full h-full object-cover object-top transition-transform duration-700 ${
                lastWin > 0 ? 'scale-105 brightness-110' : 'scale-100'
              }`}
            />
          </div>

          {/* Left 3 Live VIP Seats (bottom-left is YOU) */}
          <div className="absolute left-1.5 bottom-3 z-20 flex flex-col gap-2">
            {[
              { botIdx: 0, sprite: '/assets/sprites/dvt/seat_frame_1.png', name: 'Vikram', isMe: false },
              { botIdx: 1, sprite: '/assets/sprites/dvt/seat_frame_5.png', name: 'Ananya', isMe: false },
              { botIdx: -1, sprite: '/assets/sprites/avatar.png', name: 'You', isMe: true },
            ].map((s, idx) =>
              s.isMe ? (
                <div key={idx} className="flex flex-col items-center">
                  <div className="relative w-11 h-11 rounded-full p-[2px] bg-gradient-to-b from-slate-200 to-slate-500 shadow-lg">
                    <img
                      src={s.sprite}
                      alt="You"
                      className="w-full h-full rounded-full object-cover"
                    />
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-slate-600 border border-white text-[9px] font-black text-white flex items-center justify-center">
                      {player.vipLevel}
                    </span>
                  </div>
                  <span className="mt-0.5 px-2 py-0.2 rounded-full bg-black/75 text-[9px] font-black text-amber-200 tabular-nums">
                    ₹{player.balance.toFixed(2)}
                  </span>
                </div>
              ) : (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setSelectedSideBotIdx(s.botIdx);
                  }}
                  aria-label={`View ${s.name} profile`}
                  className="relative flex flex-col items-center cursor-pointer active:scale-95 transition"
                >
                  {magicFx && magicFx.seatIdx === s.botIdx && (
                    <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-40 text-[22px] animate-bounce">
                      {magicFx.icon}
                    </span>
                  )}
                  <img src={s.sprite} alt={s.name} className="w-12 h-12 object-contain drop-shadow" />
                  <span className="-mt-1 px-1.5 py-[0.5px] rounded-full bg-black/75 text-[7.5px] font-bold text-[#ffdc9c]">
                    {s.name}
                  </span>
                </button>
              )
            )}
          </div>

          {/* Right 3 Live VIP Seats */}
          <div className="absolute right-1.5 bottom-3 z-20 flex flex-col gap-2">
            {[
              { botIdx: 2, sprite: '/assets/sprites/dvt/seat_frame_4.png', name: 'Kabir', float: false },
              { botIdx: 3, sprite: '/assets/sprites/dvt/seat_frame_3.png', name: 'Neha', float: true },
              { botIdx: 4, sprite: '/assets/sprites/dvt/seat_frame_2.png', name: 'Siddharth', float: false },
            ].map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setSelectedSideBotIdx(s.botIdx);
                }}
                aria-label={`View ${s.name} profile`}
                className="relative flex flex-col items-center cursor-pointer active:scale-95 transition"
              >
                {magicFx && magicFx.seatIdx === s.botIdx && (
                  <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-40 text-[22px] animate-bounce">
                    {magicFx.icon}
                  </span>
                )}
                <img src={s.sprite} alt={s.name} className="w-12 h-12 object-contain drop-shadow" />
                {s.float && sideWinFloat !== null && (
                  <span className="pointer-events-none absolute -top-1 text-[15px] font-black text-amber-300 drop-shadow-[0_2px_2px_#7c2d12] animate-bounce">
                    +{sideWinFloat}
                  </span>
                )}
                <span className="-mt-1 px-1.5 py-[0.5px] rounded-full bg-black/75 text-[7.5px] font-bold text-[#ffdc9c]">
                  {s.name}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Ornate Purple & Gold Center Marquee Banner */}
        <div className="relative z-20 px-3 py-1 bg-[#1e0b1a]">
          <div className="h-[36px] rounded-full bg-gradient-to-b from-[#45175e] via-[#341049] to-[#240a33] border-[2px] border-[#e6b54b] shadow-[0_0_16px_rgba(230,181,75,0.4)] flex items-center justify-center gap-1.5 px-3">
            {freeSpins > 0 ? (
              <span className="font-arcade text-[16px] text-amber-300 tracking-wide">
                FREE SPINS LEFT: {freeSpins} (x2 WIN)
              </span>
            ) : bannerMode === 'win' && lastWin > 0 ? (
              <div className="flex items-center gap-2">
                <span className="font-arcade text-[18px] text-amber-300 tracking-wider">WIN</span>
                <span className="w-4 h-4 rounded-full bg-yellow-300 shadow-[0_0_14px_#fde047]" />
                <span className="font-arcade text-[22px] text-[#ffe873] tabular-nums">
                  {lastWin.toFixed(2)}
                </span>
              </div>
            ) : bannerMode === 'scatter' ? (
              <div className="flex items-center gap-1.5">
                <span className="font-arcade text-[17px] text-[#ffcf40]">4</span>
                <img
                  src="/assets/sprites/ganesha/sym_scatter.png"
                  alt="Scatter"
                  className="w-7 h-7 object-contain"
                />
                <span className="font-arcade text-[14px] text-[#ffcf40] tracking-wide">
                  TRIGGERS 15 FREE SPINS
                </span>
              </div>
            ) : (
              <span className="font-arcade text-[17px] text-[#ffcf40] tracking-wider">
                WIN UP TO 243 WAYS!
              </span>
            )}
          </div>
        </div>

        {/* 5x3 Golden-Framed Slot Reel Grid */}
        <div className="relative flex-1 min-h-0 bg-gradient-to-b from-[#170914] via-[#12060f] to-[#1a0a16] border-y-2 border-[#b58732] px-1.5 py-1.5 flex flex-col justify-center">
          <div className="grid grid-cols-5 grid-rows-3 h-full max-h-[260px] divide-x divide-[#8f6823]/70">
            {[0, 1, 2].map((r) =>
              [0, 1, 2, 3, 4].map((c) => {
                const sym = grid[r][c];
                const colSpinning = spinningCols[c];
                const isWinning = winCells.has(`${r}-${c}`);
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`relative flex items-center justify-center p-1 overflow-hidden transition-all ${
                      isWinning
                        ? 'bg-amber-400/20 ring-2 ring-inset ring-amber-300 shadow-[inset_0_0_18px_rgba(251,191,36,0.7)]'
                        : ''
                    }`}
                  >
                    <img
                      src={SYMBOLS[sym].sprite}
                      alt={sym}
                      className={`w-[88%] h-[88%] object-contain transition-all duration-100 ${
                        colSpinning
                          ? 'blur-[2.5px] scale-y-115 opacity-80'
                          : isWinning
                          ? 'scale-110 drop-shadow-[0_0_10px_rgba(253,224,71,0.95)]'
                          : 'drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]'
                      }`}
                    />
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Bottom Spin Control Console */}
        <div className="relative z-20 bg-gradient-to-b from-[#21101d] to-[#10060d] px-4 pt-2 pb-1.5">
          <div className="flex items-center justify-between">
            {/* Left: Spin Options */}
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setOptionsOpen(true);
              }}
              className="flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition w-20"
            >
              <div
                className={`w-10 h-10 rounded-full border-2 flex items-center justify-center ${
                  autoSpin || turbo
                    ? 'border-amber-300 bg-amber-500/20 text-amber-300'
                    : 'border-[#c85a17] text-[#e06a1f]'
                }`}
              >
                <RefreshCw className={`w-5 h-5 ${autoSpin ? 'animate-spin' : ''}`} />
              </div>
              <span className="text-[10px] font-semibold text-slate-400">
                {autoSpin ? 'AUTO ON' : 'Spin Options'}
              </span>
            </button>

            {/* Center: Ornate Golden Lotus SPIN Button */}
            <div className="flex flex-col items-center -mt-6">
              <button
                type="button"
                onClick={() => {
                  if (autoSpin) {
                    setAutoSpin(false);
                    showToast('Auto-Spin Stopped');
                  } else {
                    triggerSpin();
                  }
                }}
                onMouseDown={() => {
                  holdTimerRef.current = window.setTimeout(() => {
                    setAutoSpin(true);
                    showToast('Auto-Spin Activated!');
                  }, 600);
                }}
                onMouseUp={() => {
                  if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
                }}
                onMouseLeave={() => {
                  if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
                }}
                onTouchStart={() => {
                  holdTimerRef.current = window.setTimeout(() => {
                    setAutoSpin(true);
                    showToast('Auto-Spin Activated!');
                  }, 600);
                }}
                onTouchEnd={() => {
                  if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
                }}
                className={`relative w-[70px] h-[70px] min-[380px]:w-[82px] min-[380px]:h-[82px] cursor-pointer active:scale-92 transition ${
                  isSpinning ? 'brightness-125' : ''
                }`}
              >
                <img
                  src="/assets/sprites/ganesha/spin_btn.png"
                  alt="SPIN"
                  className={`w-full h-full object-contain drop-shadow-[0_4px_14px_rgba(245,158,11,0.6)] ${
                    isSpinning ? 'animate-spin' : ''
                  }`}
                />
              </button>
              <span className="text-[9px] font-black text-amber-500 tracking-wide -mt-0.5">
                {autoSpin ? 'TAP TO STOP' : 'HOLD FOR AUTO'}
              </span>
            </div>

            {/* Right: Bet Selector */}
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setBetPickerOpen(true);
              }}
              className="flex flex-col items-center gap-1 cursor-pointer active:scale-90 transition w-20"
            >
              <div className="w-10 h-10 rounded-full border-[3px] border-dashed border-[#d9671c] flex items-center justify-center text-[#f59e0b] font-black text-lg">
                $
              </div>
              <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                Bet <span className="text-[#f59e0b] font-black">₹{bet.toFixed(2)}</span>
              </span>
            </button>
          </div>

          {/* Bottom Wallet & Win Row */}
          <div className="flex items-center justify-between mt-1.5 pt-1 border-t border-white/10">
            <div className="flex items-center gap-1.5 text-[#f59e0b]">
              <Wallet className="w-4 h-4" />
              <span className="text-[15px] font-black tabular-nums">
                ₹{player.balance.toFixed(2)}
              </span>
            </div>
            <div className="text-[12px] font-bold text-slate-400 tabular-nums">
              Win{' '}
              <span className="text-[15px] font-black text-[#f59e0b]">₹{lastWin.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-black/85 border border-amber-300/70 text-[11px] font-bold text-amber-200 whitespace-nowrap">
            {toast}
          </div>
        )}

        {/* Spin Options Sheet */}
        {optionsOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
            onClick={() => setOptionsOpen(false)}
          >
            <div
              className="w-full max-w-[310px] rounded-2xl bg-[#241024] border-2 border-amber-400/60 p-4 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-amber-300">SPIN OPTIONS</span>
                <button
                  type="button"
                  onClick={() => setOptionsOpen(false)}
                  className="text-white/70 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTurbo((t) => !t);
                  soundFX.playClick();
                }}
                className={`w-full py-2.5 rounded-xl text-xs font-black border cursor-pointer ${
                  turbo
                    ? 'bg-amber-400 text-amber-950 border-white'
                    : 'bg-white/5 text-white border-white/15'
                }`}
              >
                TURBO SPIN: {turbo ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoSpin((a) => !a);
                  setOptionsOpen(false);
                }}
                className={`w-full py-2.5 rounded-xl text-xs font-black border cursor-pointer ${
                  autoSpin
                    ? 'bg-rose-600 text-white border-rose-300'
                    : 'bg-emerald-600 text-white border-emerald-300'
                }`}
              >
                {autoSpin ? 'STOP AUTO SPIN' : 'START AUTO SPIN'}
              </button>
            </div>
          </div>
        )}

        {/* Bet Picker Modal */}
        {betPickerOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
            onClick={() => setBetPickerOpen(false)}
          >
            <div
              className="w-full max-w-[320px] rounded-2xl bg-[#241024] border-2 border-amber-400/60 p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-black text-amber-300">SELECT BET AMOUNT</span>
                <button
                  type="button"
                  onClick={() => setBetPickerOpen(false)}
                  className="text-white/70 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {BET_STEPS.map((val, idx) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setBetIdx(idx);
                      setBetPickerOpen(false);
                    }}
                    className={`py-2.5 rounded-xl text-sm font-black border cursor-pointer tabular-nums ${
                      idx === betIdx
                        ? 'bg-amber-400 text-amber-950 border-white'
                        : 'bg-white/5 text-amber-200 border-amber-400/30'
                    }`}
                  >
                    ₹{val.toFixed(2)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Menu Modal */}
        {menuOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/70 flex items-start justify-start p-3"
            onClick={() => setMenuOpen(false)}
          >
            <div
              className="w-52 rounded-2xl bg-[#231024] border border-amber-400/40 p-3 space-y-2 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-xs font-black text-amber-300">GANESHA GOLD</span>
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
        {/* Side VIP Bot Live Profile Popup */}
        {selectedSideBotIdx !== null && (() => {
          const profiles = [
            {
              id: 'gg-0',
              name: 'Vikram S.',
              region: 'Maharashtra',
              vip: 5,
              sprite: '/assets/sprites/dvt/seat_frame_1.png',
              ringClass: 'from-amber-200 via-yellow-400 to-amber-600',
              badgeBg: 'bg-amber-600',
            },
            {
              id: 'gg-1',
              name: 'Ananya R.',
              region: 'Karnataka',
              vip: 7,
              sprite: '/assets/sprites/dvt/seat_frame_5.png',
              ringClass: 'from-emerald-300 via-teal-400 to-emerald-700',
              badgeBg: 'bg-emerald-600',
            },
            {
              id: 'gg-2',
              name: 'Kabir M.',
              region: 'Gujarat',
              vip: 6,
              sprite: '/assets/sprites/dvt/seat_frame_4.png',
              ringClass: 'from-rose-300 via-red-400 to-rose-700',
              badgeBg: 'bg-rose-600',
            },
            {
              id: 'gg-3',
              name: 'Neha K.',
              region: 'Delhi',
              vip: 8,
              sprite: '/assets/sprites/dvt/seat_frame_3.png',
              ringClass: 'from-sky-300 via-blue-400 to-indigo-600',
              badgeBg: 'bg-sky-600',
            },
            {
              id: 'gg-4',
              name: 'Siddharth P.',
              region: 'Punjab',
              vip: 4,
              sprite: '/assets/sprites/dvt/seat_frame_2.png',
              ringClass: 'from-purple-300 via-violet-400 to-purple-700',
              badgeBg: 'bg-purple-600',
            },
          ];
          const prof = profiles[selectedSideBotIdx];
          if (!prof) return null;
          const liveBal = sideBalances[selectedSideBotIdx] ?? 0;
          return (
            <PlayerInfoModal
              target={{
                ...prof,
                balance: liveBal,
                balanceDisplay: `₹ ${liveBal.toFixed(2)}`,
              }}
              onSendMagic={(icon, label, targetName) => {
                setMagicFx({ icon, seatIdx: selectedSideBotIdx });
                showToast(`Sent ${icon} ${label} to ${targetName}!`);
                window.setTimeout(() => setMagicFx(null), 2200);
              }}
              onClose={() => setSelectedSideBotIdx(null)}
            />
          );
        })()}
      </div>
    </div>
  );
};
