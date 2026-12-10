import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Gift, Headphones, Info, Sparkles, Trophy, X } from 'lucide-react';
import { PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';

type SpinTab = 'spin' | 'challenge' | 'convert' | 'record';
type SpinTier = 'free' | '100' | '300';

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

const SPIN_STATE_KEY = 'royal_ludo_lucky_spin_v1';

interface SavedSpinState {
  tickets: number;
  puzzles: number;
  iphones: number;
  freeSpinsLeft: number;
  claimedChallenges: string[];
  records: SpinRecordEntry[];
}

function loadSpinState(): SavedSpinState {
  try {
    const raw = localStorage.getItem(SPIN_STATE_KEY);
    if (raw) {
      return JSON.parse(raw) as SavedSpinState;
    }
  } catch {
    // ignore
  }
  return {
    tickets: 0,
    puzzles: 0,
    iphones: 0,
    freeSpinsLeft: 1,
    claimedChallenges: [],
    records: [],
  };
}

interface LuckySpinPageProps {
  player: PlayerState;
  onClose: () => void;
  onOpenSupport: () => void;
  onOpenAddCash: () => void;
  onAdjustBalance: (delta: number, label: string, wagered: number) => void;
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
  const [wheelAngle, setWheelAngle] = useState<number>(0);
  const [spinning, setSpinning] = useState(false);
  const [bulbPhase, setBulbPhase] = useState(0);
  const [winPopup, setWinPopup] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const tickTimeoutsRef = useRef<number[]>([]);

  useEffect(() => {
    const iv = setInterval(
      () => setBulbPhase((p) => (p + 1) % 2),
      spinning ? 140 : 650
    );
    return () => clearInterval(iv);
  }, [spinning]);

  useEffect(() => {
    return () => {
      tickTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const saveState = (updater: (prev: SavedSpinState) => SavedSpinState) => {
    setSpinState((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(SPIN_STATE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 2500);
  };

  const cashMult = tier === 'free' ? 1 : tier === '100' ? 5 : 15;
  const puzzleCount = tier === '300' ? 3 : tier === '100' ? 2 : 1;
  const tierCost = tier === 'free' ? 0 : tier === '100' ? 100 : 300;
  const availableFreeCount = spinState.freeSpinsLeft + spinState.tickets;

  const scheduleWheelTicks = () => {
    tickTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    tickTimeoutsRef.current = [];
    // Realistic decelerating peg clicks over 4.1s
    const delays = [
      90, 180, 275, 375, 485, 605, 735, 880, 1040, 1220, 1420, 1650, 1910, 2210, 2560, 2980, 3480,
    ];
    delays.forEach((ms) => {
      const id = window.setTimeout(() => soundFX.playClick(), ms);
      tickTimeoutsRef.current.push(id);
    });
  };

  const handleSpin = () => {
    if (spinning) return;

    if (tier === 'free') {
      if (availableFreeCount <= 0) {
        soundFX.playLoss();
        flash('No free spins left! Claim tickets in Challange tab.');
        return;
      }
      saveState((prev) => ({
        ...prev,
        freeSpinsLeft: prev.freeSpinsLeft > 0 ? prev.freeSpinsLeft - 1 : prev.freeSpinsLeft,
        tickets: prev.freeSpinsLeft > 0 ? prev.tickets : Math.max(0, prev.tickets - 1),
      }));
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
    setWinPopup(null);
    scheduleWheelTicks();

    // Weighted prize selection across the 8 slices
    const weights = [
      { idx: 1, w: 24 }, // ₹3
      { idx: 2, w: 22 }, // ₹1
      { idx: 6, w: 22 }, // ₹2
      { idx: 7, w: 14 }, // ₹10
      { idx: 5, w: 10 }, // x1 Phone Puzzle
      { idx: 0, w: 6 },  // ₹50
      { idx: 4, w: 2 },  // ₹200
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
    // Rotate clockwise so chosen slice center aligns directly beneath the top golden pyramid pointer (0 deg)
    const targetMod = (360 - slice.centerAngle) % 360;
    const currentMod = ((wheelAngle % 360) + 360) % 360;
    const delta = ((targetMod - currentMod + 360) % 360) + 360 * 6;
    setWheelAngle((prev) => prev + delta);

    setTimeout(() => {
      setSpinning(false);
      soundFX.playWin();

      let rewardLabel = 'iPhone 15 Pro Max';
      if (slice.type === 'cash') {
        const cashWon = slice.baseAmount * cashMult;
        rewardLabel = `₹${cashWon} Cash`;
        onAdjustBalance(cashWon, `Lucky Spin Win (${tier.toUpperCase()})`, 0);
      } else if (slice.type === 'puzzle') {
        rewardLabel = `x${puzzleCount} Phone Puzzle`;
        saveState((prev) => ({ ...prev, puzzles: prev.puzzles + puzzleCount }));
      } else {
        saveState((prev) => ({ ...prev, iphones: prev.iphones + 1 }));
      }

      const now = new Date();
      const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now
        .getMinutes()
        .toString()
        .padStart(2, '0')}`;

      saveState((prev) => ({
        ...prev,
        records: [
          {
            id: `sp-${Date.now()}`,
            tier: tier === 'free' ? 'FREE' : `₹${tier}`,
            prize: rewardLabel,
            time: `Today ${timeStr}`,
          },
          ...prev.records.slice(0, 24),
        ],
      }));

      setWinPopup(rewardLabel);
    }, 4300);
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
      onAdjustBalance(cashReward, 'Lucky Spin Puzzle Convert', 0);
      flash(`Converted ${cost} puzzles into ₹${cashReward} Cash!`);
    } else {
      flash('Redeemed 1x iPhone 15 Pro Max voucher!');
    }
  };

  return (
    <div className="fixed inset-0 z-[72] bg-[#080d0e] flex items-center justify-center sm:py-3 select-none">
      <div className="relative w-full sm:max-w-[420px] h-screen sm:h-[850px] sm:max-h-[94vh] min-h-[600px] sm:rounded-[26px] sm:border-[3px] sm:border-teal-400/30 sm:shadow-[0_24px_70px_rgba(0,0,0,0.85)] bg-[#063a35] overflow-hidden flex flex-col">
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
        <main className="flex-1 overflow-y-auto modal-scroll px-2.5 py-2 flex flex-col justify-center">
          {tab === 'spin' && (
            <div className="relative w-full max-w-[396px] aspect-[1024/1165] mx-auto rounded-md overflow-hidden shadow-[0_14px_38px_rgba(0,0,0,0.6)] bg-[#140e0b]">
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
                className="absolute z-20"
                style={{
                  left: '24.22%',
                  top: '23.09%',
                  width: '74.41%',
                  height: '65.41%',
                }}
              >
                {/* LAYER 1: Rotating Exact 8-Slice Wheel Disc (inset 6.3% matches inner gold ring diameter 666/762) */}
                <div
                  className="absolute inset-[6.3%] rounded-full overflow-hidden"
                  style={{
                    transform: `rotate(${wheelAngle}deg)`,
                    transition: spinning
                      ? 'transform 4.2s cubic-bezier(0.12, 0.88, 0.18, 1)'
                      : 'none',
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
                    const lit = (idx + bulbPhase) % 2 === 0;
                    return (
                      <span
                        key={idx}
                        className="absolute rounded-full -translate-x-1/2 -translate-y-1/2 transition-opacity duration-150"
                        style={{
                          left: `${lx}%`,
                          top: `${ly}%`,
                          width: isBig ? '14px' : '8px',
                          height: isBig ? '14px' : '8px',
                          background: isBig
                            ? 'radial-gradient(circle, rgba(255,255,255,0.95) 28%, rgba(255,110,255,0.75) 65%, transparent 100%)'
                            : 'radial-gradient(circle, rgba(255,255,255,0.95) 35%, rgba(190,150,255,0.6) 75%, transparent 100%)',
                          opacity: spinning ? (lit ? 1 : 0.15) : lit ? 0.85 : 0.2,
                        }}
                      />
                    );
                  })}
                </div>

                {/* LAYER 3: Exact Cropped 3D Glossy Bronze-Orange SPIN Hub + 3D Faceted Golden Pointer */}
                <button
                  type="button"
                  disabled={spinning}
                  onClick={handleSpin}
                  aria-label="Spin Lucky Wheel"
                  className="absolute z-30 cursor-pointer active:scale-95 transition-transform disabled:cursor-wait focus-visible:outline-none"
                  style={{
                    left: '32.87%',
                    top: '26.38%',
                    width: '34.12%',
                    height: '39.37%',
                  }}
                >
                  <img
                    src="/assets/sprites/events/wheel_center_hub.png"
                    alt="SPIN"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain pointer-events-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
                  />
                  {/* Dynamic Live Count Directly Underneath Baked 3D "SPIN" Text */}
                  <span
                    className="pointer-events-none absolute inset-x-0 text-center text-[10.5px] sm:text-[11.5px] font-bold text-white tracking-tight tabular-nums leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]"
                    style={{ top: '66.5%' }}
                  >
                    {spinning
                      ? 'Good luck'
                      : tier === 'free'
                        ? `${availableFreeCount} times`
                        : `₹${tierCost}`}
                  </span>
                </button>
              </div>

              {/* Bottom 3 Tier Buttons Aligned Precisely Over Baked Tier Pills */}
              <div
                className="absolute inset-x-[3.2%] z-30 grid grid-cols-3 gap-2"
                style={{ bottom: '2%', height: '7.5%' }}
              >
                {(
                  [
                    { id: 'free', label: 'free' },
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
                      <li>• New users receive 1 Free Spin daily for 7 consecutive days.</li>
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
