import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Clock, Sparkles, X } from 'lucide-react';
import { PlayerState } from '../../types/app';
import {
  getScratchDateKey,
  getScratchCardStatus,
  pickDailyScratchReward,
} from '../../utils/rewardsLogic';
import { soundFX } from '../../utils/sound';

interface ScratchCardModalProps {
  player: PlayerState;
  onClose: () => void;
  onScratchComplete: (amount: number, dateKey: string) => void;
}

const CANVAS_W = 240;
const CANVAS_H = 108;
const REVEAL_THRESHOLD = 0.45;

const SCRATCH_ODDS_TIERS = [
  { icon: '🪙', label: 'CASH · 70%', range: '₹1~₹10', pct: '70%' },
  { icon: '💰', label: 'CASH · 22%', range: '₹20~₹50', pct: '22%' },
  { icon: '🧰', label: 'CASH · 7.5%', range: '₹100~₹200', pct: '7.5%' },
  { icon: '🐃', label: 'CASH · 0.5%', range: '₹10,000', pct: '0.5%' },
] as const;

export const ScratchCardModal: React.FC<ScratchCardModalProps> = (props) => {
  const [day, setDay] = useState(getScratchDateKey);
  useEffect(() => {
    const timer = window.setInterval(() => setDay(getScratchDateKey()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  return <DailyScratchCard key={day} {...props} />;
};

const DailyScratchCard: React.FC<ScratchCardModalProps> = ({
  player,
  onClose,
  onScratchComplete,
}) => {
  const todayKey = getScratchDateKey();
  const status = useMemo(() => getScratchCardStatus(player, todayKey), [player, todayKey]);

  const [showRules, setShowRules] = useState(true);
  const [scratchPct, setScratchPct] = useState(0);
  const [isFullyRevealed, setIsFullyRevealed] = useState(status.claimedToday);
  const [autoScratching, setAutoScratching] = useState(false);

  // Determine today's card reward once per day (if already claimed today, show saved reward)
  const [cardAmount] = useState<number>(() => {
    if (player.scratchTodayReward && player.scratchTodayReward.date === todayKey) {
      return player.scratchTodayReward.amount;
    }
    return pickDailyScratchReward();
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const hasCreditedRef = useRef(status.claimedToday);
  const sampleTickRef = useRef(0);

  const cardsLeft = status.canScratchToday ? 1 : 0;

  // Paint shimmering golden-silver metallic scratch foil inside the LUCKY ticket
  const drawFoilSurface = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // Metallic silver-gold foil gradient
    const grad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
    grad.addColorStop(0, '#e5e7eb');
    grad.addColorStop(0.28, '#cbd5e1');
    grad.addColorStop(0.5, '#f8fafc');
    grad.addColorStop(0.75, '#94a3b8');
    grad.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Diagonal metallic shimmer bands
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 8;
    for (let x = -CANVAS_H; x < CANVAS_W + CANVAS_H; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + CANVAS_H, CANVAS_H);
      ctx.stroke();
    }
    ctx.restore();

    // Inner dashed border
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(6, 6, CANVAS_W - 12, CANVAS_H - 12);
    ctx.setLineDash([]);

    // Foil prompt text
    ctx.fillStyle = '#334155';
    ctx.font = '900 15px "Fredoka", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★ SCRATCH HERE ★', CANVAS_W / 2, CANVAS_H / 2 - 9);

    ctx.fillStyle = '#475569';
    ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Swipe foil to win cash', CANVAS_W / 2, CANVAS_H / 2 + 12);
  }, []);

  useEffect(() => {
    if (status.canScratchToday && !isFullyRevealed) {
      drawFoilSurface();
    }
  }, [drawFoilSurface, isFullyRevealed, status.canScratchToday]);

  const finishScratchAndCredit = useCallback(() => {
    if (hasCreditedRef.current) return;
    hasCreditedRef.current = true;
    setScratchPct(100);
    setIsFullyRevealed(true);
    setAutoScratching(false);

    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx?.clearRect(0, 0, CANVAS_W, CANVAS_H);
    }

    soundFX.playWin();
    onScratchComplete(cardAmount, todayKey);
  }, [cardAmount, onScratchComplete, todayKey]);

  const measureScratchedFraction = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return 0;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return 0;

    const img = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
    let cleared = 0;
    let total = 0;
    for (let y = 0; y < CANVAS_H; y += 5) {
      for (let x = 0; x < CANVAS_W; x += 5) {
        total += 1;
        const alpha = img[(y * CANVAS_W + x) * 4 + 3];
        if (alpha < 64) cleared += 1;
      }
    }
    return total > 0 ? cleared / total : 0;
  }, []);

  const scratchAtClientCoords = useCallback(
    (clientX: number, clientY: number) => {
      if (hasCreditedRef.current || !status.canScratchToday) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const x = ((clientX - rect.left) / rect.width) * CANVAS_W;
      const y = ((clientY - rect.top) / rect.height) * CANVAS_H;

      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 30;

      if (lastPointRef.current) {
        ctx.beginPath();
        ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
        ctx.lineTo(x, y);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, 17, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      lastPointRef.current = { x, y };

      sampleTickRef.current += 1;
      if (sampleTickRef.current % 3 === 0) {
        const frac = measureScratchedFraction();
        const pct = Math.min(100, Math.round((frac / REVEAL_THRESHOLD) * 100));
        setScratchPct(pct);
        if (frac >= REVEAL_THRESHOLD) {
          finishScratchAndCredit();
        }
      }
    },
    [finishScratchAndCredit, measureScratchedFraction, status.canScratchToday]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!status.canScratchToday || isFullyRevealed) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    lastPointRef.current = null;
    soundFX.playClick();
    scratchAtClientCoords(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !status.canScratchToday || isFullyRevealed) return;
    scratchAtClientCoords(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    if (!hasCreditedRef.current) {
      const frac = measureScratchedFraction();
      const pct = Math.min(100, Math.round((frac / REVEAL_THRESHOLD) * 100));
      setScratchPct(pct);
      if (frac >= REVEAL_THRESHOLD) {
        finishScratchAndCredit();
      }
    }
  };

  const handleQuickScratch = () => {
    if (!status.canScratchToday || isFullyRevealed || autoScratching) return;
    setAutoScratching(true);
    soundFX.playClick();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) {
      finishScratchAndCredit();
      return;
    }

    let step = 0;
    const totalSteps = 9;
    const interval = window.setInterval(() => {
      step += 1;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      const sx = (step / totalSteps) * CANVAS_W;
      ctx.arc(sx, step % 2 === 0 ? 34 : 74, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      setScratchPct(Math.min(98, Math.round((step / totalSteps) * 100)));

      if (step >= totalSteps) {
        window.clearInterval(interval);
        finishScratchAndCredit();
      }
    }, 35);
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-3"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[376px] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onClose();
          }}
          aria-label="Close Scratch Card"
          className="absolute right-1 -top-7 z-30 w-8 h-8 rounded-full border-2 border-white/80 bg-black/50 text-white flex items-center justify-center active:scale-90 transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Top Title Overlapping Green Arch */}
        <div className="relative z-30 -mb-4 text-center pointer-events-none">
          <h2
            className="font-arcade text-[32px] leading-none tracking-wide"
            style={{
              background: 'linear-gradient(180deg, #fffdf0 0%, #ffe64d 50%, #ff9900 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              WebkitTextStroke: '1.6px #8f1404',
              filter: 'drop-shadow(0 3px 0 #5b0900) drop-shadow(0 5px 8px rgba(0,0,0,0.6))',
            }}
          >
            SCRATCH CARD
          </h2>
        </div>

        {/* Green Arched Panel */}
        <div className="relative z-20 rounded-t-[26px] bg-gradient-to-b from-[#2ca468] via-[#1f7d52] to-[#175e42] border-x-2 border-t-2 border-[#6ee09e] pt-5 px-3 pb-4 shadow-xl">
          {/* Daily availability bar */}
          <div className="rounded-lg bg-[#0d4a2d]/90 border border-emerald-300/25 px-3 py-1.5 mb-3 flex items-center justify-between gap-2 text-[11px] font-bold text-white/95">
            <span className="flex items-center gap-1.5 min-w-0 truncate">
              <CalendarDays className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">1 Free Card / Day</span>
            </span>
            <span className="text-[#ffe45e] font-extrabold whitespace-nowrap tabular-nums">
              {cardsLeft}/1 Left Today
            </span>
          </div>

          {/* Hero Row: Left Scratch Box + Right Golden LUCKY Ticket Card */}
          <div className="flex items-stretch gap-2.5">
            {/* Left: Scratch Card Box Sprite + Purple Count Badge */}
            <div className="relative w-[92px] shrink-0 flex flex-col items-center justify-center pb-2">
              <div className="w-[88px] h-[86px] rounded-xl bg-[#0b2a42] border border-sky-300/35 overflow-hidden shadow-[0_6px_14px_rgba(0,0,0,0.45)] flex items-center justify-center">
                <img
                  src="/assets/sprites/modal_scratch_box.png"
                  alt="Scratch Card Box"
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <span
                data-testid="scratch-cards-left"
                className="-mt-2.5 z-10 px-3 py-0.5 rounded-md bg-gradient-to-b from-[#a855f7] to-[#6d28d9] border border-purple-200/75 text-[10.5px] font-black text-white shadow tabular-nums whitespace-nowrap"
              >
                {cardsLeft} Left
              </span>
            </div>

            {/* Right: Golden LUCKY Perforated Ticket with Interactive Scratch Area */}
            <div
              data-testid="scratch-lucky-ticket"
              className="relative flex-1 min-w-0 rounded-xl bg-gradient-to-b from-[#ffeb99] via-[#f9d776] to-[#efb952] border-2 border-[#fff3be] shadow-[0_8px_18px_rgba(0,0,0,0.38)] flex overflow-hidden min-h-[112px]"
            >
              {/* Main Ticket Content (kept strictly left of perforated LUCKY stub) */}
              <div className="flex-1 min-w-0 p-2 flex flex-col items-center justify-center text-center">
                {status.isExpired ? (
                  <div className="px-1">
                    <div className="text-[13px] font-black text-[#0f5132]">Daily card unavailable</div>
                    <p className="mt-0.5 text-[10px] font-bold text-[#7c3f09]">
                      Come back tomorrow for a free card.
                    </p>
                  </div>
                ) : status.canScratchToday && !isFullyRevealed ? (
                  <div className="w-full flex flex-col gap-1.5">
                    {/* Interactive Scratch Foil Pad inside the Golden Ticket */}
                    <div className="relative w-full h-[76px] rounded-lg overflow-hidden bg-gradient-to-b from-[#0e4a31] to-[#072a1c] border border-amber-700/50 flex flex-col items-center justify-center shadow-inner">
                      <span className="text-[9px] font-black uppercase tracking-wider text-emerald-300">
                        Today&apos;s Win
                      </span>
                      <span
                        data-testid="scratch-prize-amount"
                        className="font-arcade text-[24px] leading-none text-[#ffe65c] tabular-nums drop-shadow-[0_1.5px_0_#5e2200]"
                      >
                        +₹{Number.isInteger(cardAmount) ? cardAmount : cardAmount.toFixed(2)}
                      </span>
                      <canvas
                        ref={canvasRef}
                        data-testid="scratch-canvas"
                        width={CANVAS_W}
                        height={CANVAS_H}
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerUp}
                        className="absolute inset-0 w-full h-full touch-none cursor-crosshair"
                      />
                    </div>

                    {/* Quick Scratch / Progress Bar Row */}
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[9.5px] font-extrabold text-[#7a3b08] truncate tabular-nums">
                        {scratchPct > 0 ? `Scratched ${scratchPct}%` : 'Rub foil or tap →'}
                      </span>
                      <button
                        type="button"
                        onClick={handleQuickScratch}
                        disabled={autoScratching}
                        className="btn-green-pill-3d px-2.5 py-0.5 rounded-full text-[10px] font-black text-white flex items-center gap-1 active:scale-95 transition cursor-pointer shrink-0"
                      >
                        <Sparkles className="w-2.5 h-2.5" />
                        <span>{autoScratching ? 'Scratching...' : 'Scratch'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="w-full px-1 flex flex-col items-center justify-center gap-1">
                    <div
                      data-testid="scratch-prize-amount"
                      className="text-[14px] font-black text-[#0f5132] leading-tight tabular-nums"
                    >
                      Today&apos;s Win: +₹
                      {Number.isInteger(cardAmount) ? cardAmount : cardAmount.toFixed(2)}
                    </div>
                    <div className="text-[10.5px] font-bold text-[#8a4308] leading-tight">
                      Limit 1 scratch card per day.
                    </div>
                    <div className="mt-1 w-full max-w-[178px] py-1.5 px-2.5 rounded-full bg-[#475569]/90 border border-slate-300/30 text-[10.5px] font-extrabold text-white flex items-center justify-center gap-1.5 shadow-inner whitespace-nowrap">
                      <Clock className="w-3.5 h-3.5 text-slate-200 shrink-0" />
                      <span>Come back tomorrow</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Perforated ★ LUCKY ★ Stub (dedicated column — never overlapped!) */}
              <div className="w-[24px] shrink-0 border-l-[1.5px] border-dashed border-[#c7862c]/70 flex items-center justify-center bg-[#f6cf66]/55">
                <span
                  className="text-[8.5px] font-black tracking-[0.12em] text-[#b45309] whitespace-nowrap"
                  style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
                >
                  ★ LUCKY ★
                </span>
              </div>
            </div>
          </div>

          {/* Green REWARD RULES Tag */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setShowRules((v) => !v);
            }}
            className="absolute right-2 -bottom-3.5 z-30 px-2.5 py-1 rounded-md bg-gradient-to-b from-[#9af02c] to-[#56b80d] border border-lime-200 text-[9px] font-black text-[#124d02] leading-tight text-center shadow cursor-pointer"
          >
            REWARD
            <br />
            RULES
          </button>
        </div>

        {/* Bottom Burgundy Rules & 4-Card Prize Shelf */}
        <div className="relative z-10 rounded-b-xl bg-gradient-to-b from-[#a83853] via-[#7c1f3a] to-[#5a1228] border-x-2 border-b-2 border-[#cf5b77] px-2.5 pt-4 pb-3 shadow-[0_14px_30px_rgba(0,0,0,0.8)]">
          {/* Daily Scratch Rules & Odds Card */}
          {showRules && (
            <div className="mb-2.5 rounded-lg bg-[#420c1d]/85 border border-rose-300/20 px-2.5 py-2 text-left">
              <div className="text-[11px] font-black text-[#ffe066]">
                Daily Scratch Rules &amp; Odds
              </div>
              <p className="mt-1 text-[10px] font-semibold text-rose-100/95 leading-snug">
                • 1 free scratch card per day. Resets at 12 AM IST. Swipe to scratch off the
                foil and auto-credit cash to your wallet.
              </p>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {SCRATCH_ODDS_TIERS.map((tier) => (
                  <div
                    key={tier.range}
                    className="rounded bg-[#2b0713]/85 border border-rose-300/15 px-2 py-1 flex items-center justify-between text-[10px]"
                  >
                    <span className="font-bold text-white flex items-center gap-1 truncate">
                      <span>{tier.icon}</span>
                      <span className="tabular-nums">{tier.range}</span>
                    </span>
                    <span className="font-black text-[#ffd84d] tabular-nums">{tier.pct}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4 Prize Pedestal Cards */}
          <div className="grid grid-cols-4 gap-1.5">
            {SCRATCH_ODDS_TIERS.map((tier) => (
              <div
                key={tier.label}
                className="rounded-lg bg-[#5b1429]/85 border border-rose-300/25 px-1 py-2 flex flex-col items-center text-center shadow-inner"
              >
                <div className="text-[22px] leading-none mb-1.5 drop-shadow">{tier.icon}</div>
                <div className="w-full py-0.5 rounded-full bg-[#360c13] border border-amber-400/50 text-[7.5px] font-black text-[#ffe066] whitespace-nowrap">
                  {tier.label}
                </div>
                <div className="mt-1.5 text-[10px] font-extrabold text-amber-100 tabular-nums whitespace-nowrap">
                  {tier.range}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
