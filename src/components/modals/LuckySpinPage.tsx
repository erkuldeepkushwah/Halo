import { accountKey } from '../../firebase';
import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Gift, Headphones, Info, Sparkles, Trophy, X } from 'lucide-react';
import { PlayerState } from '../../types/app';
import type { GameBalanceAdjuster } from '../../wallet';
import { soundFX } from '../../utils/sound';

type SpinTab = 'spin' | 'challenge' | 'convert' | 'record';
type SpinTier = 'free' | 'ticket' | '100' | '300';

interface WheelSlice {
  id: string;
  type: 'cash' | 'puzzle' | 'iphone';
  baseAmount: number;
  centerAngle: number; // clockwise degrees from top (0 = ₹50)
}

interface SpinRecordEntry {
  id: string;
  tier: string;
  prize: string;
  time: string;
}

// Exact 8-slice clockwise order matching Screenshot 19-49-13 starting at 12 o'clock
const WHEEL_SLICES: WheelSlice[] = [
  { id: 's50', type: 'cash', baseAmount: 50, centerAngle: 0 },
  { id: 's3', type: 'cash', baseAmount: 3, centerAngle: 45 },
  { id: 's1', type: 'cash', baseAmount: 1, centerAngle: 90 },
  { id: 'sphone', type: 'iphone', baseAmount: 1, centerAngle: 135 },
  { id: 's200', type: 'cash', baseAmount: 200, centerAngle: 180 },
  { id: 'spuzzle', type: 'puzzle', baseAmount: 1, centerAngle: 225 },
  { id: 's2', type: 'cash', baseAmount: 2, centerAngle: 270 },
  { id: 's10', type: 'cash', baseAmount: 10, centerAngle: 315 },
];

const TICKER_WINS = [
  { user: 'Phone_3757272', prize: '₹2 Cash' },
  { user: 'Phone_4628100', prize: '₹10 Cash' },
  { user: 'Player_892114', prize: '₹50 Cash' },
  { user: 'Phone_7190421', prize: 'x1 Phone Puzzle' },
  { user: 'VIP5 Aniket', prize: '₹200 Cash' },
];

const CHALLENGES = [
  { id: 'ch-login', title: 'Daily Check-In Bonus', desc: 'Log in today to get a free spin ticket', reward: 1 },
  { id: 'ch-play', title: 'Play Any 3 Rounds', desc: 'Wager in Dragon VS Tiger, Crash or Slots', reward: 2 },
  { id: 'ch-share', title: 'Invite 1 New Friend', desc: 'Share your Lucky Spin invite link', reward: 2 },
];

const SPIN_STATE_KEY = 'royal_ludo_lucky_spin_v2';
const LEGACY_SPIN_STATE_KEY = 'royal_ludo_lucky_spin_v1';

interface SavedSpinState {
  tickets: number;
  puzzles: number;
  iphones: number;
  lastFreeSpinDay: string | null;
  claimedChallenges: string[];
  records: SpinRecordEntry[];
}

// Daily reset at midnight in India, independent of the device timezone.
function spinDay(): string {
  return new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
}

function loadSpinState(): SavedSpinState {
  try {
    const raw = localStorage.getItem(accountKey(SPIN_STATE_KEY));
    if (raw) {
      const saved = JSON.parse(raw) as Partial<SavedSpinState>;
      return { tickets: saved.tickets ?? 0, puzzles: saved.puzzles ?? 0, iphones: saved.iphones ?? 0, lastFreeSpinDay: saved.lastFreeSpinDay ?? null, claimedChallenges: saved.claimedChallenges ?? [], records: saved.records ?? [] };
    }
    const legacyRaw = localStorage.getItem(accountKey(LEGACY_SPIN_STATE_KEY));
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<SavedSpinState>;
      return {
        tickets: legacy.tickets ?? 0,
        puzzles: legacy.puzzles ?? 0,
        iphones: legacy.iphones ?? 0,
        lastFreeSpinDay: null,
        claimedChallenges: legacy.claimedChallenges ?? [],
        records: legacy.records ?? [],
      };
    }
  } catch {
    // ignore
  }
  return {
    tickets: 0,
    puzzles: 0,
    iphones: 0,
    lastFreeSpinDay: null,
    claimedChallenges: [],
    records: [],
  };
}

interface LuckySpinPageProps {
  player: PlayerState;
  onClose: () => void;
  onOpenSupport: () => void;
  onOpenAddCash: () => void;
  onAdjustBalance: GameBalanceAdjuster;
}

export const LuckySpinPage: React.FC<LuckySpinPageProps> = ({
  player,
  onClose,
  onOpenSupport,
  onOpenAddCash,
  onAdjustBalance,
}) => {
  const [tab, setTab] = useState<SpinTab>('spin');
  const [tier, setTier] = useState<SpinTier>('free');
  const [spinState, setSpinState] = useState<SavedSpinState>(loadSpinState);
  const [spinning, setSpinning] = useState(false);
  const [today, setToday] = useState(spinDay);
  const freeSpinLock = useRef(false);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(spinDay()), 15_000);
    const refresh = () => setToday(spinDay());
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);
  const [bulbStep, setBulbStep] = useState(0);
  const [winFlash, setWinFlash] = useState(false);
  const [winPopup, setWinPopup] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const wheelDiscRef = useRef<HTMLDivElement | null>(null);
  const hubRef = useRef<HTMLButtonElement | null>(null);
  const angleRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const kickTimerRef = useRef<number | null>(null);

  // Keep chasing rim bulbs alive (fast chase while spinning, gentle alternate while idle)
  useEffect(() => {
    const iv = window.setInterval(
      () => setBulbStep((s) => (s + 1) % 16),
      spinning ? 75 : 520
    );
    return () => window.clearInterval(iv);
  }, [spinning]);

  // Re-apply current wheel rotation angle whenever Spin tab mounts
  useEffect(() => {
    if (tab === 'spin' && wheelDiscRef.current) {
      wheelDiscRef.current.style.transform = `rotate(${angleRef.current.toFixed(3)}deg)`;
    }
  }, [tab]);

  // Clean up running animation frames / timers on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
      if (kickTimerRef.current !== null) window.clearTimeout(kickTimerRef.current);
    };
  }, []);

  const saveState = (updater: (prev: SavedSpinState) => SavedSpinState) => {
    setSpinState((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(accountKey(SPIN_STATE_KEY), JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((c) => (c === msg ? null : c)), 2500);
  };

  const cashMult = tier === 'free' || tier === 'ticket' ? 1 : tier === '100' ? 5 : 15;
  const puzzleCount = tier === '300' ? 3 : tier === '100' ? 2 : 1;
  const tierCost = tier === 'free' || tier === 'ticket' ? 0 : tier === '100' ? 100 : 300;
  const availableFreeCount = spinState.lastFreeSpinDay === today ? 0 : 1;

  const triggerPointerKick = () => {
    const el = hubRef.current;
    if (!el) return;
    el.style.transform = 'rotate(-7deg)';
    if (kickTimerRef.current !== null) window.clearTimeout(kickTimerRef.current);
    kickTimerRef.current = window.setTimeout(() => {
      if (hubRef.current) {
        hubRef.current.style.transform = 'rotate(0deg)';
      }
    }, 65);
  };

  const handleSpin = () => {
    if (spinning) return;

    if (tier === 'free') {
      const day = spinDay();
      if (spinState.lastFreeSpinDay === day || freeSpinLock.current) {
        soundFX.playLoss();
        flash('Daily free spin used. Next spin at 12 AM IST.');
        return;
      }
      freeSpinLock.current = true;
      setToday(day);
      saveState((prev) => ({ ...prev, lastFreeSpinDay: day }));
      window.setTimeout(() => { freeSpinLock.current = false; }, 500);
    } else if (tier === 'ticket') {
      if (spinState.tickets <= 0) {
        flash('No earned tickets available.');
        return;
      }
      saveState((prev) => ({ ...prev, tickets: Math.max(0, prev.tickets - 1) }));
    } else {
      if (player.balance < tierCost) {
        soundFX.playLoss();
        flash(`Insufficient balance! Need ₹${tierCost} for this tier.`);
        onOpenAddCash();
        return;
      }
      onAdjustBalance(-tierCost, `Lucky Spin ₹${tierCost} Tier`, tierCost);
    }

    soundFX.playClick();
    setSpinning(true);
    setWinFlash(false);
    setWinPopup(null);

    // Weighted prize selection across the 8 slices
    const weights = [
      { idx: 1, w: 24 }, // ₹3
      { idx: 2, w: 22 }, // ₹1
      { idx: 6, w: 22 }, // ₹2
      { idx: 7, w: 14 }, // ₹10
      { idx: 5, w: 10 }, // x1 Phone Puzzle
      { idx: 0, w: 6 }, // ₹50
      { idx: 4, w: 2 }, // ₹200
    ];
    const totalW = weights.reduce((s, item) => s + item.w, 0);
    let r = Math.random() * totalW;
    let chosenIdx = 1;
    for (const item of weights) {
      r -= item.w;
      if (r <= 0) {
        chosenIdx = item.idx;
        break;
      }
    }

    const slice = WHEEL_SLICES[chosenIdx];
    const activeTier = tier;
    const activeMult = cashMult;
    const activePuzzleCount = puzzleCount;

    // Rotate clockwise 7-8 full turns so chosen slice lands directly beneath top golden pointer (0 deg)
    const startAngle = angleRef.current;
    const targetMod = (360 - slice.centerAngle) % 360;
    const currentMod = ((startAngle % 360) + 360) % 360;
    const extraTurns = 360 * (7 + Math.floor(Math.random() * 2));
    // Tiny organic offset inside the 45° wedge (±5°) so it feels like a real physical wheel
    const organicOffset = (Math.random() - 0.5) * 10;
    const totalDelta = ((targetMod - currentMod + 360) % 360) + extraTurns + organicOffset;
    const endAngle = startAngle + totalDelta;

    const duration = 4600;
    const startTime = performance.now();
    let lastSpoke = Math.floor((startAngle + 22.5) / 45);
    let lastTickMs = 0;

    // Smooth real-wheel velocity curve: slight quick launch -> long smooth quartic deceleration
    const easeWheel = (t: number): number => {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      return 1 - Math.pow(1 - t, 4.2);
    };

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = easeWheel(t);
      const currentAngle = startAngle + totalDelta * eased;

      angleRef.current = currentAngle;
      if (wheelDiscRef.current) {
        wheelDiscRef.current.style.transform = `rotate(${currentAngle.toFixed(3)}deg)`;
      }

      // Trigger frame-accurate tick sound & subtle pointer kick on every 45° golden spoke pass
      const currentSpoke = Math.floor((currentAngle + 22.5) / 45);
      if (currentSpoke !== lastSpoke) {
        lastSpoke = currentSpoke;
        if (now - lastTickMs >= 42) {
          lastTickMs = now;
          soundFX.playWheelTick();
          triggerPointerKick();
        }
      }

      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(step);
        return;
      }

      // Spin finished: lock final angle & flash the winning top wedge
      rafRef.current = null;
      angleRef.current = endAngle;
      if (wheelDiscRef.current) {
        wheelDiscRef.current.style.transform = `rotate(${endAngle.toFixed(3)}deg)`;
      }
      if (hubRef.current) {
        hubRef.current.style.transform = 'rotate(0deg)';
      }

      setWinFlash(true);
      soundFX.playWin();

      let rewardLabel = 'iPhone 15 Pro Max';
      if (slice.type === 'cash') {
        const cashWon = slice.baseAmount * activeMult;
        rewardLabel = `₹${cashWon} Cash`;
        onAdjustBalance(cashWon, `Lucky Spin Win (${activeTier.toUpperCase()})`, 0, (activeTier === 'free' || activeTier === 'ticket') ? { kind: 'bonus' } : undefined);
      } else if (slice.type === 'puzzle') {
        rewardLabel = `x${activePuzzleCount} Phone Puzzle`;
        saveState((prev) => ({ ...prev, puzzles: prev.puzzles + activePuzzleCount }));
      } else {
        saveState((prev) => ({ ...prev, iphones: prev.iphones + 1 }));
      }

      const nowDate = new Date();
      const timeStr = `${nowDate.getHours().toString().padStart(2, '0')}:${nowDate
        .getMinutes()
        .toString()
        .padStart(2, '0')}`;

      saveState((prev) => ({
        ...prev,
        records: [
          {
            id: `sp-${Date.now()}`,
            tier: activeTier === 'free' ? 'FREE' : activeTier === 'ticket' ? 'TICKET' : `₹${activeTier}`,
            prize: rewardLabel,
            time: `Today ${timeStr}`,
          },
          ...prev.records.slice(0, 24),
        ],
      }));

      finishTimerRef.current = window.setTimeout(() => {
        setSpinning(false);
        setWinFlash(false);
        setWinPopup(rewardLabel);
      }, 650);
    };

    if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    rafRef.current = window.requestAnimationFrame(step);
  };

  const handleClaimChallenge = (id: string, rewardTickets: number) => {
    if (spinState.claimedChallenges.includes(id)) return;
    soundFX.playCoin();
    saveState((prev) => ({
      ...prev,
      tickets: prev.tickets + rewardTickets,
      claimedChallenges: [...prev.claimedChallenges, id],
    }));
    flash(`+${rewardTickets} Spin Ticket(s) added!`);
  };

  const handleConvertPuzzles = (cost: number, cashReward: number, isIphone?: boolean) => {
    if (spinState.puzzles < cost) {
      soundFX.playLoss();
      flash(`Need ${cost} Phone Puzzle pieces (you have ${spinState.puzzles}).`);
      return;
    }
    soundFX.playWin();
    saveState((prev) => ({
      ...prev,
      puzzles: prev.puzzles - cost,
      iphones: isIphone ? prev.iphones + 1 : prev.iphones,
    }));
    if (cashReward > 0) {
      onAdjustBalance(cashReward, 'Lucky Spin Puzzle Convert', 0, { kind: 'bonus' });
      flash(`Converted ${cost} puzzles into ₹${cashReward} Cash!`);
    } else {
      flash('Redeemed 1x iPhone 15 Pro Max voucher!');
    }
  };

  return (
    <div className="fixed inset-0 z-[72] bg-[#080d0e] flex items-center justify-center sm:py-3 select-none">
      <div className="relative w-full sm:max-w-[420px] h-[100dvh] max-h-[100dvh] sm:h-[850px] sm:max-h-[94dvh] sm:rounded-[26px] sm:border-[3px] sm:border-teal-400/30 sm:shadow-[0_24px_70px_rgba(0,0,0,0.85)] bg-[#063a35] overflow-hidden flex flex-col">
        {/* ================= DARK CHARCOAL TOP BAR ================= */}
        <header className="shrink-0 h-[56px] bg-[#14161a] px-3 flex items-center justify-between border-b border-white/5">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Back to lobby"
            className="w-9 h-9 flex items-center justify-center text-white active:scale-90 transition cursor-pointer"
          >
            <ChevronLeft className="w-7 h-7 stroke-[2.2]" />
          </button>

          <h1 className="text-[20px] font-semibold text-white tracking-wide">Lucky Spin</h1>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onOpenSupport();
            }}
            aria-label="Support"
            className="w-9 h-9 flex items-center justify-center text-white/90 active:scale-90 transition cursor-pointer"
          >
            <Headphones className="w-6 h-6" />
          </button>
        </header>

        {/* ================= 4 TOP TABS (Spin | Challange | Convert | Record) ================= */}
        <div className="shrink-0 grid grid-cols-4 gap-2 px-2.5 pt-2.5 pb-1.5">
          {(
            [
              { id: 'spin', label: 'Spin' },
              { id: 'challenge', label: 'Challange' },
              { id: 'convert', label: 'Convert' },
              { id: 'record', label: 'Record' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setTab(item.id);
                }}
                className={`h-[38px] rounded-[6px] text-[13.5px] font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#fdb940] text-[#7a3f00] font-bold shadow-[0_3px_10px_rgba(253,185,64,0.35)]'
                    : 'bg-[#08302c] border border-[#5f9c96]/65 text-[#88bab5] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* ================= LIVE WINNER TICKER STRIP ================= */}
        <div className="shrink-0 h-6 px-2 flex items-center overflow-hidden">
          <div className="animate-marquee text-[11.5px] font-medium whitespace-nowrap">
            {[...TICKER_WINS, ...TICKER_WINS].map((w, idx) => (
              <span key={idx} className="inline-flex items-center mr-8">
                <span className="text-white/90">Congrats&nbsp;</span>
                <span className="text-[#8ed1cb]">{w.user}</span>
                <span className="text-white/90">&nbsp;for getting&nbsp;</span>
                <span className="text-[#ffe459] font-bold">{w.prize}</span>
              </span>
            ))}
          </div>
        </div>

        {/* ================= MAIN TAB CONTENT ================= */}
        <main className="flex-1 min-h-0 overflow-y-auto modal-scroll px-2.5 py-1.5 flex flex-col justify-center">
          {tab === 'spin' && (
            <div className="relative w-full max-w-[min(396px,calc((100dvh-150px)*0.879))] aspect-[1024/1165] mx-auto rounded-md overflow-hidden shadow-[0_14px_38px_rgba(0,0,0,0.6)] bg-[#140e0b]">
              {/* Exact Lucky Spin Scene Background (Woman + Speech Bubble + Coins Floor) */}
              <img
                src="/assets/sprites/events/lucky_bg_scene.jpg"
                alt="Lucky Spin Stage"
                referrerPolicy="no-referrer"
                className="w-full h-full object-fill pointer-events-none select-none"
              />

              {/* Top-Right Info Button Hitbox */}
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setShowRules((v) => !v);
                }}
                aria-label="Spin Rules"
                className="absolute right-[2.2%] top-[2%] w-[9%] h-[8%] rounded-full flex items-center justify-center cursor-pointer z-30"
              />

              {/* ================= PIXEL-EXACT 3D LUCKY SPIN WHEEL ================= */}
              {/* Exact pixel lock: left=248/1024 (24.22%), top=269/1165 (23.09%), w=762/1024 (74.41%), h=762/1165 (65.41%) */}
              <div
                onClick={handleSpin}
                className="absolute z-20 cursor-pointer"
                style={{
                  left: '24.22%',
                  top: '23.09%',
                  width: '74.41%',
                  height: '65.41%',
                }}
              >
                {/* LAYER 1: Rotating Exact 8-Slice Wheel Disc (60fps requestAnimationFrame direct GPU rotation) */}
                <div
                  ref={wheelDiscRef}
                  className="absolute inset-[6.3%] rounded-full overflow-hidden"
                  style={{
                    transformOrigin: '50% 50%',
                    willChange: 'transform',
                  }}
                >
                  <svg
                    viewBox="0 0 500 500"
                    className="w-full h-full block"
                    aria-label="Lucky Spin Wheel"
                  >
                    <defs>
                      {/* Exact multi-stop radial sky-cyan to royal-violet gradient sampled from reference screenshot */}
                      <radialGradient id="lsWheelGrad" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#9af8ff" />
                        <stop offset="28%" stopColor="#58defa" />
                        <stop offset="56%" stopColor="#45aef0" />
                        <stop offset="78%" stopColor="#515beb" />
                        <stop offset="100%" stopColor="#6531e6" />
                      </radialGradient>

                      <linearGradient id="lsGoldSpoke" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#ffae14" />
                        <stop offset="50%" stopColor="#ffdc42" />
                        <stop offset="100%" stopColor="#f09a0c" />
                      </linearGradient>
                    </defs>

                    {/* Base Glowing Gradient Disc */}
                    <circle cx="250" cy="250" r="248" fill="url(#lsWheelGrad)" />

                    {/* 8 Crisp Golden Divider Spokes (at 22.5°, 67.5°, ..., 337.5°) */}
                    {Array.from({ length: 8 }, (_, idx) => {
                      const angle = 22.5 + idx * 45;
                      return (
                        <line
                          key={angle}
                          x1="250"
                          y1="250"
                          x2="250"
                          y2="6"
                          stroke="url(#lsGoldSpoke)"
                          strokeWidth="5.2"
                          transform={`rotate(${angle} 250 250)`}
                        />
                      );
                    })}

                    {/* Outer Golden Rim Ring Inside Purple Border */}
                    <circle
                      cx="250"
                      cy="250"
                      r="244"
                      fill="none"
                      stroke="#ffab14"
                      strokeWidth="12"
                    />

                    {/* 8 Exact Prize Wedges with Real Cropped Sprites */}
                    {WHEEL_SLICES.map((slice) => {
                      const amt = slice.baseAmount * cashMult;
                      return (
                        <g
                          key={slice.id}
                          transform={`rotate(${slice.centerAngle} 250 250)`}
                        >
                          {slice.type === 'cash' && (
                            <>
                              <text
                                x="250"
                                y="56"
                                textAnchor="middle"
                                fill="#f7e672"
                                fontSize="34"
                                fontWeight="700"
                                fontFamily="system-ui, -apple-system, sans-serif"
                              >
                                ₹{amt}
                              </text>
                              <image
                                href="/assets/sprites/events/wheel_coins_cash.png"
                                x="206"
                                y="70"
                                width="88"
                                height="86"
                                preserveAspectRatio="xMidYMid meet"
                              />
                            </>
                          )}

                          {slice.type === 'iphone' && (
                            <>
                              <text
                                x="250"
                                y="44"
                                textAnchor="middle"
                                fill="#ffffff"
                                stroke="#6e0e0e"
                                strokeWidth="6"
                                paintOrder="stroke"
                                fontSize="22"
                                fontWeight="900"
                                fontFamily="system-ui, -apple-system, sans-serif"
                              >
                                iPhone
                              </text>
                              <text
                                x="250"
                                y="68"
                                textAnchor="middle"
                                fill="#ffffff"
                                stroke="#6e0e0e"
                                strokeWidth="6"
                                paintOrder="stroke"
                                fontSize="20"
                                fontWeight="900"
                                fontFamily="system-ui, -apple-system, sans-serif"
                              >
                                15 Pro Max
                              </text>
                              <image
                                href="/assets/sprites/events/icon_iphone.png"
                                x="206"
                                y="76"
                                width="88"
                                height="90"
                                preserveAspectRatio="xMidYMid meet"
                              />
                            </>
                          )}

                          {slice.type === 'puzzle' && (
                            <>
                              <text
                                x="250"
                                y="56"
                                textAnchor="middle"
                                fill="#f7e672"
                                fontSize="34"
                                fontWeight="700"
                                fontFamily="system-ui, -apple-system, sans-serif"
                              >
                                x{puzzleCount}
                              </text>
                              <image
                                href="/assets/sprites/events/icon_puzzle.png"
                                x="204"
                                y="72"
                                width="92"
                                height="92"
                                preserveAspectRatio="xMidYMid meet"
                              />
                            </>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Golden Winning Wedge Highlight at 12 o'clock when wheel stops */}
                {winFlash && (
                  <svg
                    viewBox="0 0 500 500"
                    className="pointer-events-none absolute inset-[6.3%] w-[87.4%] h-[87.4%] z-15 animate-wheel-win-flash"
                  >
                    <path
                      d="M250,250 L156,22 A246,246 0 0,1 344,22 Z"
                      fill="rgba(255, 240, 120, 0.42)"
                      stroke="#fff7a8"
                      strokeWidth="5"
                    />
                  </svg>
                )}

                {/* LAYER 2: Exact Cropped 3D Glossy Purple Rim + Alternating Big Pink-Glow & Small White Bulbs */}
                <img
                  src="/assets/sprites/events/wheel_outer_rim.png"
                  alt=""
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 w-full h-full object-contain z-20"
                />

                {/* Animated Chasing Glow Overlay synced to the 16 Rim Bulbs */}
                <div className="pointer-events-none absolute inset-0 z-25">
                  {Array.from({ length: 16 }, (_, idx) => {
                    const deg = idx * 22.5;
                    const rad = (deg * Math.PI) / 180;
                    const lx = 50 + 46.5 * Math.sin(rad);
                    const ly = 50 - 46.5 * Math.cos(rad);
                    const isBig = idx % 2 === 0;
                    const lit = spinning
                      ? idx === bulbStep || idx === (bulbStep + 8) % 16 || idx === (bulbStep + 4) % 16 || idx === (bulbStep + 12) % 16
                      : (idx + bulbStep) % 2 === 0;
                    return (
                      <span
                        key={idx}
                        className="absolute rounded-full -translate-x-1/2 -translate-y-1/2 transition-opacity duration-100"
                        style={{
                          left: `${lx}%`,
                          top: `${ly}%`,
                          width: isBig ? '15px' : '9px',
                          height: isBig ? '15px' : '9px',
                          background: isBig
                            ? 'radial-gradient(circle, rgba(255,255,255,0.98) 30%, rgba(255,110,255,0.82) 65%, transparent 100%)'
                            : 'radial-gradient(circle, rgba(255,255,255,0.95) 35%, rgba(190,150,255,0.65) 75%, transparent 100%)',
                          opacity: spinning ? (lit ? 1 : 0.12) : lit ? 0.9 : 0.18,
                        }}
                      />
                    );
                  })}
                </div>

                {/* LAYER 3: Exact Cropped 3D Glossy Bronze-Orange SPIN Hub + 3D Faceted Golden Pointer */}
                <button
                  ref={hubRef}
                  type="button"
                  disabled={spinning}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSpin();
                  }}
                  aria-label="Spin Lucky Wheel"
                  className="absolute z-30 cursor-pointer active:scale-95 transition-transform duration-75 disabled:cursor-wait focus-visible:outline-none"
                  style={{
                    left: '32.87%',
                    top: '26.38%',
                    width: '34.12%',
                    height: '39.37%',
                    transformOrigin: '50% 60%',
                  }}
                >
                  <img
                    src="/assets/sprites/events/wheel_center_hub.png"
                    alt="SPIN"
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-contain pointer-events-none ${
                      spinning
                        ? 'drop-shadow-[0_0_16px_rgba(255,210,70,0.8)]'
                        : 'drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]'
                    }`}
                  />
                  {/* Dynamic Live Count Directly Underneath Baked 3D "SPIN" Text */}
                  <span
                    className="pointer-events-none absolute inset-x-0 text-center text-[10.5px] sm:text-[11.5px] font-bold text-white tracking-tight tabular-nums leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]"
                    style={{ top: '66.5%' }}
                  >
                    {spinning
                      ? 'Spinning...'
                      : tier === 'free'
                        ? (availableFreeCount ? '1 daily free' : 'Tomorrow')
                        : tier === 'ticket' ? `${spinState.tickets} tickets` : `₹${tierCost}`}
                  </span>
                </button>
              </div>

              {/* Bottom 3 Tier Buttons Aligned Precisely Over Baked Tier Pills */}
              <div
                className="absolute inset-x-[3.2%] z-30 grid grid-cols-4 gap-1"
                style={{ bottom: '2%', height: '7.5%' }}
              >
                {(
                  [
                    { id: 'free', label: 'free' },
                    { id: 'ticket', label: 'Ticket' },
                    { id: '100', label: '₹100' },
                    { id: '300', label: '₹300' },
                  ] as const
                ).map((b) => {
                  const active = tier === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={spinning}
                      onClick={() => {
                        soundFX.playClick();
                        setTier(b.id);
                      }}
                      className={`h-full rounded-full text-[14px] font-black shadow-[0_4px_10px_rgba(0,0,0,0.5)] transition active:scale-95 cursor-pointer border-2 ${
                        active
                          ? 'bg-gradient-to-b from-[#fff28a] via-[#ffb824] to-[#e07900] border-[#fff7b8] text-[#2b1000]'
                          : 'bg-gradient-to-b from-[#7cb9ff] via-[#3e85f5] to-[#235bc4] border-[#b0d4ff] text-[#091c45]'
                      }`}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>

              {/* Rules Overlay */}
              {showRules && (
                <div className="absolute inset-3 z-40 rounded-xl bg-[#072624]/96 border border-teal-300/50 p-4 flex flex-col justify-between text-teal-50 shadow-2xl">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="flex items-center gap-1.5 text-sm font-black text-amber-300">
                        <Info className="w-4 h-4" /> Lucky Spin Rules
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowRules(false)}
                        className="text-teal-200 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <ul className="space-y-1.5 text-xs text-teal-100/90 leading-relaxed">
                      <li>• Every account gets 1 free spin per day. Resets at 12 AM IST.</li>
                      <li>• Earn extra Free Spin Tickets inside the Challange tab.</li>
                      <li>• Switch to ₹100 (5x) or ₹300 (15x) tiers for higher Cash prizes!</li>
                      <li>• Collect Phone Puzzle pieces and exchange them in Convert tab.</li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRules(false)}
                    className="w-full py-2 rounded-lg bg-[#fdb940] text-[#592b00] font-black text-xs cursor-pointer"
                  >
                    Got It
                  </button>
                </div>
              )}

              {/* Spin Win Celebration Banner */}
              {winPopup && (
                <div className="absolute inset-0 z-40 bg-black/70 flex items-center justify-center p-5">
                  <div className="w-full max-w-[270px] rounded-2xl bg-gradient-to-b from-[#0d4d47] to-[#062926] border-2 border-[#ffd84d] p-4 text-center shadow-[0_0_30px_rgba(255,216,77,0.45)]">
                    <Sparkles className="w-10 h-10 text-[#ffe359] mx-auto mb-1.5 animate-bounce" />
                    <div className="text-xs font-bold text-teal-200 uppercase tracking-wider">
                      Congratulations!
                    </div>
                    <div className="mt-1 font-arcade text-[26px] text-[#ffe452] leading-tight">
                      {winPopup}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setWinPopup(null);
                      }}
                      className="mt-3 w-full py-2 rounded-full bg-gradient-to-b from-[#ffe269] to-[#e09314] text-[#451d00] font-black text-sm cursor-pointer"
                    >
                      Collect
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'challenge' && (
            <div className="space-y-2.5 py-2">
              <div className="rounded-xl bg-[#082d29] border border-teal-400/30 p-3 text-center">
                <Trophy className="w-7 h-7 text-amber-300 mx-auto mb-1" />
                <div className="text-sm font-black text-amber-200">Daily Spin Challange</div>
                <div className="text-[11px] text-teal-200/80">
                  Complete tasks to earn free Lucky Spin tickets!
                </div>
              </div>
              {CHALLENGES.map((ch) => {
                const done = spinState.claimedChallenges.includes(ch.id);
                return (
                  <div
                    key={ch.id}
                    className="rounded-xl bg-[#0b4741] border border-teal-300/25 p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">{ch.title}</div>
                      <div className="text-[11px] text-teal-200/80 mt-0.5">{ch.desc}</div>
                      <div className="text-[11px] font-black text-amber-300 mt-1">
                        Reward: +{ch.reward} Ticket{ch.reward > 1 ? 's' : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={done}
                      onClick={() => handleClaimChallenge(ch.id, ch.reward)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-black shrink-0 cursor-pointer transition ${
                        done
                          ? 'bg-teal-950 text-teal-400 cursor-default'
                          : 'bg-[#fdb940] text-[#5e2d00] active:scale-95 shadow'
                      }`}
                    >
                      {done ? 'Claimed' : 'Claim'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'convert' && (
            <div className="space-y-3 py-2">
              <div className="rounded-xl bg-[#082d29] border border-teal-400/30 p-3.5 text-center">
                <Gift className="w-7 h-7 text-amber-300 mx-auto mb-1" />
                <div className="text-sm font-black text-white">Convert Phone Puzzles</div>
                <div className="text-xs text-teal-200/85 mt-0.5">
                  You have{' '}
                  <span className="text-amber-300 font-black">{spinState.puzzles}</span> Phone
                  Puzzle pieces
                </div>
              </div>

              <div className="rounded-xl bg-[#0b4741] border border-teal-300/25 p-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/sprites/events/icon_puzzle.png"
                    alt="Puzzle"
                    className="w-10 h-10 object-contain"
                  />
                  <div>
                    <div className="text-xs font-black text-white">₹50 Instant Cash</div>
                    <div className="text-[11px] text-teal-200/80">Cost: 2 Phone Puzzles</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleConvertPuzzles(2, 50)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#fdb940] text-[#592900] text-xs font-black cursor-pointer active:scale-95"
                >
                  Convert
                </button>
              </div>

              <div className="rounded-xl bg-[#0b4741] border border-teal-300/25 p-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/sprites/events/icon_iphone.png"
                    alt="iPhone 15 Pro Max"
                    className="w-10 h-10 object-contain"
                  />
                  <div>
                    <div className="text-xs font-black text-amber-200">iPhone 15 Pro Max</div>
                    <div className="text-[11px] text-teal-200/80">Cost: 10 Phone Puzzles</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleConvertPuzzles(10, 0, true)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#fdb940] text-[#592900] text-xs font-black cursor-pointer active:scale-95"
                >
                  Redeem
                </button>
              </div>
            </div>
          )}

          {tab === 'record' && (
            <div className="space-y-2 py-2">
              {spinState.records.length === 0 ? (
                <div className="rounded-xl bg-[#082d29] border border-teal-400/25 py-10 px-4 text-center text-xs font-semibold text-teal-200/75">
                  No spin records yet. Try your free spin in the Spin tab!
                </div>
              ) : (
                spinState.records.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-lg bg-[#0b4741] border border-teal-300/20 px-3 py-2.5 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-amber-200">{rec.prize}</div>
                      <div className="text-[10.5px] text-teal-200/75">{rec.time}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#072b28] text-[10.5px] font-bold text-teal-200">
                      {rec.tier}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </main>

        {/* ================= BOTTOM INVENTORY BAR (Tickets | Phone Puzzle | iPhone) ================= */}
        <footer className="shrink-0 h-[58px] bg-[#06322f] border-t border-teal-300/20 px-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/sprites/events/icon_ticket.png"
              alt="Spin Tickets"
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-contain"
            />
            <span className="text-[18px] font-bold text-white tabular-nums">
              {spinState.tickets}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <img
              src="/assets/sprites/events/icon_puzzle.png"
              alt="Phone Puzzles"
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-contain"
            />
            <span className="text-[18px] font-bold text-white tabular-nums">
              {spinState.puzzles}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <img
              src="/assets/sprites/events/icon_iphone.png"
              alt="iPhone 15 Pro Max"
              referrerPolicy="no-referrer"
              className="w-8 h-9 object-contain"
            />
            <span className="text-[18px] font-bold text-white tabular-nums">
              {spinState.iphones}
            </span>
          </div>
        </footer>

        {/* Floating Toast */}
        {toast && (
          <div className="pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full bg-black/85 border border-amber-300/80 text-xs font-extrabold text-amber-200 shadow-xl whitespace-nowrap">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
};
