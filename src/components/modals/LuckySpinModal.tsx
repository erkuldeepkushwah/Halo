import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, Gift, Headphones, Info, Sparkles, Trophy, X } from 'lucide-react';
import { LuckySpinRecord, ModalType, PlayerState } from '../../types/app';
import { soundFX } from '../../utils/sound';

interface LuckySpinModalProps {
  player: PlayerState;
  onClose: () => void;
  onOpenModal: (modal: ModalType) => void;
  onCompleteSpin: (result: {
    mode: 'Free' | 'Ticket' | '₹100' | '₹300';
    cost: number;
    prizeLabel: string;
    rewardType: 'cash' | 'puzzle' | 'phone';
    amount: number;
    usedDailyFree: boolean;
    usedTicket: boolean;
  }) => void;
  onClaimChallenge: (challengeId: string, ticketReward: number) => void;
  onConvertItems: (
    action: 'puzzle_to_phone' | 'puzzle_to_cash' | 'phone_to_cash',
    count: number
  ) => void;
}

interface WheelSlice {
  id: string;
  label: string;
  topText: string;
  subText: string;
  rewardType: 'cash' | 'puzzle' | 'phone';
  amount: number;
  lightSlice: boolean;
}

const WHEEL_SLICES: WheelSlice[] = [
  {
    id: 'iphone-17',
    label: 'iPhone 17 Pro Max',
    topText: 'iPhone 17',
    subText: 'Pro Max',
    rewardType: 'phone',
    amount: 1,
    lightSlice: true,
  },
  {
    id: 'cash-200',
    label: '₹200 Cash',
    topText: '₹200',
    subText: 'Cash',
    rewardType: 'cash',
    amount: 200,
    lightSlice: false,
  },
  {
    id: 'puzzle-1',
    label: 'x1 iPhone Puzzle',
    topText: 'x1',
    subText: 'iPhone',
    rewardType: 'puzzle',
    amount: 1,
    lightSlice: true,
  },
  {
    id: 'cash-2',
    label: '₹2 Cash',
    topText: '₹2',
    subText: 'Cash',
    rewardType: 'cash',
    amount: 2,
    lightSlice: false,
  },
  {
    id: 'cash-10',
    label: '₹10 Cash',
    topText: '₹10',
    subText: 'Cash',
    rewardType: 'cash',
    amount: 10,
    lightSlice: true,
  },
  {
    id: 'cash-50',
    label: '₹50 Cash',
    topText: '₹50',
    subText: 'Cash',
    rewardType: 'cash',
    amount: 50,
    lightSlice: false,
  },
  {
    id: 'cash-3',
    label: '₹3 Cash',
    topText: '₹3',
    subText: 'Cash',
    rewardType: 'cash',
    amount: 3,
    lightSlice: true,
  },
  {
    id: 'cash-1',
    label: '₹1 Cash',
    topText: '₹1',
    subText: 'Cash',
    rewardType: 'cash',
    amount: 1,
    lightSlice: false,
  },
];

const TICKER_ITEMS = [
  { user: 'Vanajakshi Vanashree', prize: '₹500 Cash' },
  { user: 'Phone_4627310', prize: '₹2 Cash' },
  { user: 'Player_4169852', prize: '₹5 Cash' },
  { user: 'Aniket_8842', prize: '₹50 Cash' },
  { user: 'Priya_3091', prize: '₹200 Cash' },
  { user: 'Rahul_7714', prize: '₹10 Cash' },
];

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function pickWeightedIndex(mode: 'Free' | 'Ticket' | '₹100' | '₹300'): number {
  // Weights correspond to WHEEL_SLICES 0..7
  const weights =
    mode === '₹300'
      ? [1, 14, 22, 10, 26, 22, 4, 1] // High-roller boost
      : mode === '₹100'
      ? [0.5, 6, 18, 22, 18, 12, 16, 7.5]
      : [0.2, 2, 14, 24, 12, 4, 22, 21.8]; // Free / Ticket

  const total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < weights.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return i;
  }
  return 7;
}

const TicketIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-5' }) => (
  <svg viewBox="0 0 36 26" className={className} fill="none">
    <defs>
      <linearGradient id="lsTicketGrad" x1="0" y1="0" x2="36" y2="26" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffd75a" />
        <stop offset="100%" stopColor="#e67e00" />
      </linearGradient>
    </defs>
    <path
      d="M4 5C4 3.9 4.9 3 6 3H30C31.1 3 32 3.9 32 5V9.2C30.4 9.5 29.2 10.9 29.2 12.6C29.2 14.3 30.4 15.7 32 16V21C32 22.1 31.1 23 30 23H6C4.9 23 4 22.1 4 21V16C5.6 15.7 6.8 14.3 6.8 12.6C6.8 10.9 5.6 9.5 4 9.2V5Z"
      fill="url(#lsTicketGrad)"
      stroke="#fff3b0"
      strokeWidth="1.5"
    />
    <line x1="12" y1="5.5" x2="12" y2="20.5" stroke="#fff3b0" strokeDasharray="2.5 2.5" strokeWidth="1.3" />
    <circle cx="21.5" cy="13" r="4.5" fill="#fff4c4" opacity="0.9" />
    <text x="21.5" y="15.2" textAnchor="middle" fill="#a84900" fontSize="6.5" fontWeight="900">
      ★
    </text>
  </svg>
);

const PuzzleIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none">
    <defs>
      <linearGradient id="lsPuzzleGrad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#6ed5ff" />
        <stop offset="100%" stopColor="#0f6fe6" />
      </linearGradient>
    </defs>
    <path
      d="M8 9H13.2C13 7.1 14.4 5.5 16 5.5C17.6 5.5 19 7.1 18.8 9H24V14.2C25.9 14 27.5 15.4 27.5 17C27.5 18.6 25.9 20 24 19.8V25H18.8C19 23.1 17.6 21.7 16 21.7C14.4 21.7 13 23.1 13.2 25H8V19.8C6.1 20 4.5 18.6 4.5 17C4.5 15.4 6.1 14 8 14.2V9Z"
      fill="url(#lsPuzzleGrad)"
      stroke="#d6f4ff"
      strokeWidth="1.4"
    />
  </svg>
);

const PhoneIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-7' }) => (
  <svg viewBox="0 0 26 36" className={className} fill="none">
    <rect x="4" y="2" width="18" height="32" rx="3.5" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
    <rect x="6" y="4.5" width="14" height="27" rx="2" fill="#0f172a" />
    <rect x="9.5" y="5.5" width="7" height="1.8" rx="0.9" fill="#334155" />
    <rect x="6.6" y="8" width="12.8" height="21" rx="1.2" fill="url(#lsPhoneScreen)" />
    <defs>
      <linearGradient id="lsPhoneScreen" x1="6.6" y1="8" x2="19.4" y2="29" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#38bdf8" />
        <stop offset="55%" stopColor="#6366f1" />
        <stop offset="100%" stopColor="#1e1b4b" />
      </linearGradient>
    </defs>
  </svg>
);

const HostessMascot: React.FC = () => (
  <svg
    viewBox="0 0 185 305"
    className="w-[144px] sm:w-[156px] h-auto select-none pointer-events-none drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)] animate-mascot-breathe"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="skinTone" x1="55" y1="30" x2="120" y2="250" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffd7ba" />
        <stop offset="55%" stopColor="#f2b28a" />
        <stop offset="100%" stopColor="#d4895f" />
      </linearGradient>
      <linearGradient id="hairDark" x1="40" y1="14" x2="135" y2="175" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#3c2319" />
        <stop offset="55%" stopColor="#26140d" />
        <stop offset="100%" stopColor="#170b07" />
      </linearGradient>
      <linearGradient id="hatDark" x1="34" y1="8" x2="136" y2="68" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2a2421" />
        <stop offset="100%" stopColor="#0f0c0a" />
      </linearGradient>
      <linearGradient id="blueTop" x1="56" y1="108" x2="120" y2="188" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#3ea2ff" />
        <stop offset="50%" stopColor="#1a6ad4" />
        <stop offset="100%" stopColor="#0f3e8c" />
      </linearGradient>
      <linearGradient id="blueSkirt" x1="36" y1="196" x2="138" y2="294" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#5cc0ff" />
        <stop offset="55%" stopColor="#2787e8" />
        <stop offset="100%" stopColor="#1456b3" />
      </linearGradient>
    </defs>

    {/* Back hair mass */}
    <path
      d="M42 54 C24 84 20 132 32 172 C42 186 58 176 62 152 L118 156 C126 176 138 172 138 142 C140 100 134 62 114 44 Z"
      fill="url(#hairDark)"
    />

    {/* Wide sun hat brim behind head */}
    <ellipse cx="86" cy="36" rx="52" ry="20" transform="rotate(-14 86 36)" fill="url(#hatDark)" stroke="#4c4039" strokeWidth="1.4" />
    <path d="M54 30 C58 10 108 6 116 26 Z" fill="#1b1613" />

    {/* Neck & shoulders */}
    <path d="M74 86 L72 108 L100 108 L96 86 Z" fill="url(#skinTone)" />
    <path
      d="M48 118 C62 104 108 104 122 120 L132 162 L114 166 L108 136 L104 196 L60 196 L56 144 L44 176 L32 168 Z"
      fill="url(#skinTone)"
    />

    {/* Right arm bent to hip */}
    <path
      d="M52 122 C36 146 30 176 46 196 L56 192 C44 176 48 152 60 134 Z"
      fill="url(#skinTone)"
    />
    {/* Left arm relaxed along side */}
    <path
      d="M116 122 C132 152 138 188 132 222 L120 220 C124 190 120 156 108 134 Z"
      fill="url(#skinTone)"
    />

    {/* Midriff & thighs */}
    <path d="M62 178 L104 178 L112 204 L52 204 Z" fill="url(#skinTone)" />
    <path d="M48 268 L130 268 L126 305 L54 305 Z" fill="url(#skinTone)" />

    {/* Blue patterned corset top */}
    <path
      d="M56 118 C64 114 78 124 85 130 C92 122 106 114 112 118 L108 176 C92 182 72 182 58 176 Z"
      fill="url(#blueTop)"
      stroke="#8ed3ff"
      strokeWidth="1.2"
    />
    {/* Top pattern accents */}
    <path d="M62 130 C74 142 96 140 108 128" stroke="#0d2a5c" strokeWidth="2.4" opacity="0.55" />
    <path d="M60 148 C76 156 96 156 108 148" stroke="#0d2a5c" strokeWidth="2.4" opacity="0.55" />
    <path d="M60 165 C76 172 94 172 106 164" stroke="#7dd3fc" strokeWidth="1.6" opacity="0.6" />

    {/* Ruffled blue mini skirt */}
    <path
      d="M52 194 Q83 200 114 194 L144 268 Q128 282 112 272 Q96 286 80 274 Q64 286 48 272 Q34 278 24 266 Z"
      fill="url(#blueSkirt)"
      stroke="#b6e3ff"
      strokeWidth="1.3"
    />
    {/* Skirt pleats */}
    <path d="M64 202 L50 270 M80 202 L78 272 M96 202 L106 270 M108 200 L128 268" stroke="#0e428f" strokeWidth="1.5" opacity="0.5" />

    {/* Head & face */}
    <ellipse cx="86" cy="60" rx="22" ry="27" fill="url(#skinTone)" />
    {/* Soft cheek blush */}
    <ellipse cx="75" cy="66" rx="5.5" ry="3" fill="#ff7d7d" opacity="0.28" />
    <ellipse cx="99" cy="66" rx="5.5" ry="3" fill="#ff7d7d" opacity="0.28" />

    {/* Eyes & eyebrows */}
    <path d="M70 52 Q76 48 82 52" stroke="#2a160e" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M91 52 Q97 48 103 52" stroke="#2a160e" strokeWidth="2.2" strokeLinecap="round" />
    <ellipse cx="76" cy="57.5" rx="4.2" ry="2.7" fill="#fff" />
    <ellipse cx="97" cy="57.5" rx="4.2" ry="2.7" fill="#fff" />
    <circle cx="76.5" cy="57.5" r="2.2" fill="#2c1910" />
    <circle cx="97.5" cy="57.5" r="2.2" fill="#2c1910" />
    <circle cx="77.2" cy="56.8" r="0.8" fill="#fff" />
    <circle cx="98.2" cy="56.8" r="0.8" fill="#fff" />

    {/* Nose & warm smile */}
    <path d="M87 58 L85.5 66 L89 67" stroke="#c87a52" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M79 74 Q87 80 95 74" stroke="#b93e3e" strokeWidth="2.3" strokeLinecap="round" fill="#e56363" />

    {/* Front wavy bangs framing face */}
    <path
      d="M64 42 C72 28 102 28 110 46 C114 68 116 98 106 122 C106 96 106 62 96 48 C82 40 70 46 62 62 C58 84 58 108 50 124 C46 94 52 58 64 42 Z"
      fill="url(#hairDark)"
    />

    {/* White tropical flower tucked in hair */}
    <g transform="translate(65, 43)">
      <circle cx="0" cy="-7" r="5" fill="#fffdf6" />
      <circle cx="6.8" cy="-2.2" r="5" fill="#fffdf6" />
      <circle cx="4.2" cy="5.8" r="5" fill="#fffdf6" />
      <circle cx="-4.2" cy="5.8" r="5" fill="#fffdf6" />
      <circle cx="-6.8" cy="-2.2" r="5" fill="#fffdf6" />
      <circle cx="0" cy="0" r="3.4" fill="#fbbf24" />
    </g>

    {/* Pearl drop earrings */}
    <circle cx="63" cy="70" r="2.6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.6" />
    <circle cx="110" cy="70" r="2.6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.6" />
  </svg>
);

const WheelSliceArt: React.FC<{ slice: WheelSlice }> = ({ slice }) => {
  if (slice.id === 'iphone-17') {
    return (
      <g>
        <text
          x="150"
          y="40"
          textAnchor="middle"
          fill="#4c1d95"
          fontSize="9.5"
          fontWeight="900"
          letterSpacing="-0.2"
        >
          iPhone 17
        </text>
        <text x="150" y="50" textAnchor="middle" fill="#4c1d95" fontSize="9.2" fontWeight="900">
          Pro Max
        </text>
        {/* Sleek dual phone back + front illustration */}
        <g transform="translate(133, 54)">
          <rect x="0" y="2" width="18" height="32" rx="3.2" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
          <rect x="2.2" y="4.2" width="7.5" height="7.5" rx="1.6" fill="#94a3b8" />
          <circle cx="4.4" cy="6.4" r="1.4" fill="#0f172a" />
          <circle cx="7.5" cy="8" r="1.4" fill="#0f172a" />
          <circle cx="4.4" cy="9.7" r="1.4" fill="#0f172a" />
          <rect x="13" y="0" width="19" height="34" rx="3.2" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1" />
          <rect x="14.5" y="2" width="16" height="30" rx="2" fill="#38bdf8" />
          <path d="M14.5 22 L30.5 10 L30.5 32 L14.5 32 Z" fill="#1e3a8a" opacity="0.65" />
          <rect x="19.5" y="2.6" width="6" height="1.5" rx="0.7" fill="#0f172a" />
        </g>
      </g>
    );
  }

  if (slice.rewardType === 'puzzle') {
    return (
      <g>
        <text
          x="150"
          y="42"
          textAnchor="middle"
          fill="#ffe44d"
          stroke="#6b2e00"
          strokeWidth="1.2"
          paintOrder="stroke"
          fontSize="13.5"
          fontWeight="900"
        >
          x1
        </text>
        <text
          x="150"
          y="54"
          textAnchor="middle"
          fill="#ffe44d"
          stroke="#6b2e00"
          strokeWidth="1"
          paintOrder="stroke"
          fontSize="10.5"
          fontWeight="800"
        >
          iPhone
        </text>
        <path
          d="M141 60 H147.2 C147 57.6 148.6 55.8 150.2 55.8 C151.8 55.8 153.4 57.6 153.2 60 H159 V66.2 C161.3 66 163.1 67.6 163.1 69.2 C163.1 70.8 161.3 72.4 159 72.2 V78.5 H153.2 C153.4 76.2 151.8 74.5 150.2 74.5 C148.6 74.5 147 76.2 147.2 78.5 H141 V72.2 C138.8 72.4 137 70.8 137 69.2 C137 67.6 138.8 66 141 66.2 Z"
          fill="#4cc3ff"
          stroke="#e0f7ff"
          strokeWidth="1.4"
        />
      </g>
    );
  }

  // Cash Slices (₹200, ₹50, ₹10, ₹3, ₹2, ₹1)
  const coinCount = slice.amount >= 50 ? 5 : slice.amount >= 3 ? 3 : 2;
  return (
    <g>
      <text
        x="150"
        y="46"
        textAnchor="middle"
        fill="#ffe84d"
        stroke="#632700"
        strokeWidth="1.8"
        paintOrder="stroke"
        fontSize={slice.amount >= 100 ? '14' : '15.5'}
        fontWeight="900"
      >
        {slice.topText}
      </text>
      {/* Gold coin cluster */}
      <g transform="translate(150, 68)">
        {coinCount >= 5 && (
          <>
            <circle cx="-10" cy="4" r="6.5" fill="#fbbf24" stroke="#b45309" strokeWidth="1" />
            <circle cx="10" cy="4" r="6.5" fill="#f59e0b" stroke="#b45309" strokeWidth="1" />
          </>
        )}
        {coinCount >= 3 && (
          <circle cx="7" cy="-2" r="7" fill="#fcd34d" stroke="#b45309" strokeWidth="1" />
        )}
        <circle cx="-5" cy="-1" r="7.2" fill="#f59e0b" stroke="#92400e" strokeWidth="1.1" />
        <circle cx="2" cy="4" r="7.5" fill="#fde047" stroke="#92400e" strokeWidth="1.1" />
        <circle cx="2" cy="4" r="5" fill="none" stroke="#b45309" strokeWidth="0.9" />
      </g>
      <text
        x="150"
        y="86"
        textAnchor="middle"
        fill="#fff38a"
        stroke="#632700"
        strokeWidth="1.4"
        paintOrder="stroke"
        fontSize="10.5"
        fontWeight="900"
      >
        Cash
      </text>
    </g>
  );
};

export const LuckySpinModal: React.FC<LuckySpinModalProps> = ({
  player,
  onClose,
  onOpenModal,
  onCompleteSpin,
  onClaimChallenge,
  onConvertItems,
}) => {
  const [activeTab, setActiveTab] = useState<'spin' | 'challenge' | 'convert' | 'record'>('spin');
  const [rulesOpen, setRulesOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [lightStep, setLightStep] = useState(0);
  const [wonSlice, setWonSlice] = useState<{
    slice: WheelSlice;
    mode: 'Free' | 'Ticket' | '₹100' | '₹300';
  } | null>(null);
  const [notice, setNotice] = useState<{ text: string; needsCash?: boolean } | null>(null);
  const [winningIndex, setWinningIndex] = useState<number | null>(null);

  const wheelRef = useRef<HTMLDivElement | null>(null);
  const angleRef = useRef<number>(0);
  const spinAnimRef = useRef<{
    active: boolean;
    startAngle: number;
    endAngle: number;
    startTime: number;
    duration: number;
    lastTickSector: number;
    mode: 'Free' | 'Ticket' | '₹100' | '₹300';
    cost: number;
    winnerIdx: number;
    usedDailyFree: boolean;
    usedTicket: boolean;
  } | null>(null);
  const pauseIdleUntilRef = useRef<number>(0);
  const onCompleteSpinRef = useRef(onCompleteSpin);
  onCompleteSpinRef.current = onCompleteSpin;

  const todayKey = getTodayDateKey();
  const hasDailyFree =
    player.luckySpinLastFreeDate !== todayKey && player.luckySpinStreak < 7;
  const canUseFreeBtn = hasDailyFree || player.luckySpinTickets > 0;

  // Chasing lights on purple rim
  useEffect(() => {
    const interval = window.setInterval(
      () => setLightStep((s) => (s + 1) % 2),
      spinning ? 90 : 450
    );
    return () => window.clearInterval(interval);
  }, [spinning]);

  // Smooth 60fps wheel rotation loop (idle clockwise glide + seamless active spin deceleration)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const anim = spinAnimRef.current;
      if (anim && anim.active) {
        const elapsed = now - anim.startTime;
        const t = Math.min(1, elapsed / anim.duration);
        // Fast acceleration into smooth long deceleration
        const eased = 1 - Math.pow(1 - t, 3.8);
        const currentAngle = anim.startAngle + (anim.endAngle - anim.startAngle) * eased;
        angleRef.current = currentAngle;

        if (wheelRef.current) {
          wheelRef.current.style.transform = `rotate(${currentAngle}deg)`;
        }

        const sector = Math.floor((currentAngle + 22.5) / 45);
        if (sector !== anim.lastTickSector) {
          anim.lastTickSector = sector;
          if (t < 0.96) {
            soundFX.playWheelTick();
          }
        }

        if (t >= 1) {
          anim.active = false;
          spinAnimRef.current = null;
          angleRef.current = ((currentAngle % 360) + 360) % 360;
          pauseIdleUntilRef.current = now + 2600;

          const slice = WHEEL_SLICES[anim.winnerIdx];
          setSpinning(false);
          setWinningIndex(anim.winnerIdx);
          setWonSlice({ slice, mode: anim.mode });

          if (slice.rewardType === 'phone' || slice.amount >= 50) {
            soundFX.playWin();
          } else {
            soundFX.playCoin();
          }

          onCompleteSpinRef.current({
            mode: anim.mode,
            cost: anim.cost,
            prizeLabel: slice.label,
            rewardType: slice.rewardType,
            amount: slice.amount,
            usedDailyFree: anim.usedDailyFree,
            usedTicket: anim.usedTicket,
          });
        }
      } else if (activeTab === 'spin' && now >= pauseIdleUntilRef.current && !wonSlice) {
        // Gentle continuous clockwise rotation matching reference video (~14 deg/sec)
        angleRef.current = (angleRef.current + dt * 14) % 360;
        if (wheelRef.current) {
          wheelRef.current.style.transform = `rotate(${angleRef.current}deg)`;
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeTab, wonSlice]);

  const showNotice = (text: string, needsCash = false) => {
    setNotice({ text, needsCash });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 2800);
  };

  const triggerSpin = (requestedMode: 'free' | '100' | '300') => {
    if (spinning) return;

    let mode: 'Free' | 'Ticket' | '₹100' | '₹300' = 'Free';
    let cost = 0;
    let usedDailyFree = false;
    let usedTicket = false;

    if (requestedMode === 'free') {
      if (hasDailyFree) {
        mode = 'Free';
        usedDailyFree = true;
      } else if (player.luckySpinTickets > 0) {
        mode = 'Ticket';
        usedTicket = true;
      } else {
        soundFX.playLoss();
        showNotice('Today’s Free Spin used! Earn Tickets in Challenge or spin ₹100 / ₹300.');
        return;
      }
    } else if (requestedMode === '100') {
      if (player.balance < 100) {
        soundFX.playLoss();
        showNotice('Need ₹100 balance to spin. Tap Add Cash to top up!', true);
        return;
      }
      mode = '₹100';
      cost = 100;
    } else {
      if (player.balance < 300) {
        soundFX.playLoss();
        showNotice('Need ₹300 balance to spin. Tap Add Cash to top up!', true);
        return;
      }
      mode = '₹300';
      cost = 300;
    }

    soundFX.playClick();
    setWonSlice(null);
    setWinningIndex(null);
    setNotice(null);

    const winnerIdx = pickWeightedIndex(mode);
    const startAngle = angleRef.current;
    // Slice i is centered at i*45 deg clockwise from 12 o'clock; targetAngleMod brings it to 12 o'clock
    const targetMod = (360 - winnerIdx * 45) % 360;
    const jitter = (Math.random() - 0.5) * 18; // keeps pointer clearly inside ±22.5° wedge
    const currentMod = ((startAngle % 360) + 360) % 360;
    const deltaMod = (targetMod - currentMod + 360) % 360;
    const extraSpins = (6 + Math.floor(Math.random() * 2)) * 360;
    const endAngle = startAngle + extraSpins + deltaMod + jitter;

    setSpinning(true);
    spinAnimRef.current = {
      active: true,
      startAngle,
      endAngle,
      startTime: performance.now(),
      duration: 4250,
      lastTickSector: Math.floor((startAngle + 22.5) / 45),
      mode,
      cost,
      winnerIdx,
      usedDailyFree,
      usedTicket,
    };
  };

  const handleCenterSpinClick = () => {
    if (canUseFreeBtn) {
      triggerSpin('free');
    } else {
      triggerSpin('100');
    }
  };

  // Challenge definitions tied to real player actions
  const challenges = useMemo(
    () => [
      {
        id: 'daily-streak-3',
        title: '3-Day Lucky Streak',
        desc: 'Use your Free Daily Spin for 3 days',
        progress: Math.min(3, player.luckySpinStreak),
        goal: 3,
        rewardTickets: 1,
      },
      {
        id: 'wager-100',
        title: 'Lobby Table Play (₹100)',
        desc: 'Wager ₹100 total across any lobby games',
        progress: Math.min(100, Math.floor(player.luckySpinWagerTotal)),
        goal: 100,
        rewardTickets: 1,
      },
      {
        id: 'wager-500',
        title: 'High Roller Play (₹500)',
        desc: 'Wager ₹500 total across any lobby games',
        progress: Math.min(500, Math.floor(player.luckySpinWagerTotal)),
        goal: 500,
        rewardTickets: 2,
      },
      {
        id: 'vip-member',
        title: 'Reach VIP Level 1',
        desc: 'Upgrade your account to VIP 1 or higher',
        progress: Math.min(1, player.vipLevel),
        goal: 1,
        rewardTickets: 2,
      },
    ],
    [player.luckySpinStreak, player.luckySpinWagerTotal, player.vipLevel]
  );

  // 16 outer rim bulbs
  const rimLights = useMemo(() => {
    return Array.from({ length: 16 }).map((_, idx) => {
      const deg = idx * 22.5;
      const rad = ((deg - 90) * Math.PI) / 180;
      const r = 140;
      const x = 150 + Math.cos(rad) * r;
      const y = 150 + Math.sin(rad) * r;
      const lit = idx % 2 === lightStep;
      return { idx, x, y, lit };
    });
  }, [lightStep]);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-label="Lucky Spin"
    >
      <div className="relative w-full sm:max-w-[420px] h-screen sm:h-[850px] sm:max-h-[95vh] bg-[#073b2f] flex flex-col overflow-hidden select-none sm:rounded-[22px] sm:border-2 sm:border-amber-400/40 shadow-2xl">
        {/* Top Dark Header Bar (Exact match to video) */}
        <header className="shrink-0 h-[48px] bg-[#19201e] px-3 flex items-center justify-between border-b border-black/35">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Back to lobby"
            className="w-8 h-8 flex items-center justify-center text-[#f1f3ed] hover:text-amber-300 active:scale-90 transition cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2.4]" />
          </button>

          <h1 className="text-[18px] font-semibold text-[#f3f4ef] tracking-tight">Lucky Spin</h1>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
              onOpenModal('support');
            }}
            aria-label="Customer support"
            className="w-8 h-8 flex items-center justify-center text-[#f1f3ed] hover:text-amber-300 active:scale-90 transition cursor-pointer"
          >
            <Headphones className="w-5 h-5 stroke-[2.2]" />
          </button>
        </header>

        {/* 4 Segmented Navigation Tabs */}
        <div className="shrink-0 grid grid-cols-4 gap-2 px-2.5 pt-2.5 pb-1">
          {[
            { id: 'spin' as const, label: 'Spin' },
            { id: 'challenge' as const, label: 'Challenge' },
            { id: 'convert' as const, label: 'Convert' },
            { id: 'record' as const, label: 'Record' },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setActiveTab(tab.id);
                }}
                className={`h-[34px] rounded-[6px] text-[13px] whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-b from-[#f6b83b] to-[#d97f0c] border border-[#ffd878] text-[#1f1606] font-bold shadow-sm'
                    : 'bg-[#0b5645] border border-[#348572] text-[#e8f6f2] font-medium hover:bg-[#106652]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Live Scrolling Winner Ticker */}
        <div className="shrink-0 py-1.5 px-2 overflow-hidden">
          <div className="animate-marquee text-[11.5px] font-medium tracking-tight text-[#ebf7f3]">
            {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
              <span key={idx} className="inline-flex items-center mr-14">
                <span>Congrats </span>
                <span className="mx-1 font-semibold text-white">{item.user}</span>
                <span>for getting </span>
                <span className="mx-1 font-bold text-[#ffd538] tabular-nums">{item.prize}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Main Content Area */}
        {activeTab === 'spin' && (
          <div className="flex-1 flex flex-col justify-between overflow-hidden pb-1">
            {/* Golden Desert Stage Card matching video 00:00 - 00:12 */}
            <div className="relative mx-2.5 flex-1 min-h-[375px] max-h-[470px] my-auto overflow-hidden flex flex-col justify-between border border-amber-300/20 shadow-[0_12px_30px_rgba(0,0,0,0.45)]">
              {/* Warm Golden Radial & Desert Dunes Backdrop */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 63% 50%, #ffe67a 0%, #f59e0b 32%, #7d3c08 70%, #2a1204 100%)',
                }}
              />
              {/* Subtle Rotating Sunburst Beams behind wheel */}
              <div
                className="pointer-events-none absolute right-[-40px] top-[12%] w-[380px] h-[380px] opacity-30 animate-sunburst"
                style={{
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(255,244,179,0.5) 0deg 10deg, transparent 10deg 22.5deg)',
                  maskImage: 'radial-gradient(circle, #000 15%, transparent 68%)',
                  WebkitMaskImage: 'radial-gradient(circle, #000 15%, transparent 68%)',
                }}
              />
              {/* Desert Sand Dunes Silhouette at bottom */}
              <svg
                viewBox="0 0 400 120"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[108px] w-full"
              >
                <path d="M0 54 Q110 24 225 56 T400 44 L400 120 L0 120 Z" fill="#b45309" opacity="0.55" />
                <path d="M0 72 Q140 44 260 76 T400 66 L400 120 L0 120 Z" fill="#78350f" opacity="0.72" />
                <path d="M0 90 Q120 76 260 94 T400 84 L400 120 L0 120 Z" fill="#451a03" opacity="0.88" />
              </svg>

              {/* Top-right (i) Info Button */}
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setRulesOpen(true);
                }}
                aria-label="Lucky Spin rules"
                className="absolute top-2.5 right-2.5 z-30 w-7 h-7 rounded-full bg-black/55 border border-white/80 text-white flex items-center justify-center hover:bg-black/75 active:scale-90 transition cursor-pointer"
              >
                <Info className="w-4 h-4" />
              </button>

              {/* Speech Bubble */}
              <div className="relative z-20 pt-3 pl-[108px] pr-11 pointer-events-none">
                <div className="relative inline-block max-w-[178px] rounded-xl bg-white px-2.5 py-2 text-[10.5px] leading-[1.32] font-medium text-slate-800 shadow-[0_6px_16px_rgba(0,0,0,0.35)] animate-speech-float">
                  New users can get one free spin every day for 7 consecutive days.
                  <span className="absolute -bottom-1.5 left-5 w-3 h-3 bg-white rotate-45 rounded-[2px]" />
                </div>
              </div>

              {/* Center Stage: Left Hostess + Right Spinning Fortune Wheel */}
              <div className="relative flex-1 flex items-end justify-end">
                {/* Left Hostess Mascot */}
                <div className="absolute left-0 bottom-[-6px] z-10">
                  <HostessMascot />
                </div>

                {/* Right-Aligned Fortune Wheel */}
                <div className="relative z-20 mr-1.5 sm:mr-2.5 mb-2 w-[246px] h-[246px] sm:w-[260px] sm:h-[260px] shrink-0 flex items-center justify-center">
                  {/* Subtle top pointer gem indicating winning 12 o'clock slot */}
                  <div
                    className="pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2 z-40 drop-shadow-[0_3px_4px_rgba(0,0,0,0.65)]"
                    aria-hidden="true"
                  >
                    <svg viewBox="0 0 28 24" className="w-6 h-5">
                      <path
                        d="M14 23 L2 4 Q14 0 26 4 Z"
                        fill="#ffd646"
                        stroke="#7c2d12"
                        strokeWidth="1.8"
                      />
                    </svg>
                  </div>

                  {/* Outer Stationary Purple Bezel + 16 Twinkling Rim Lights */}
                  <svg
                    viewBox="0 0 300 300"
                    className="pointer-events-none absolute inset-0 w-full h-full drop-shadow-[0_10px_22px_rgba(0,0,0,0.65)]"
                  >
                    <defs>
                      <linearGradient id="purpleRim" x1="0" y1="0" x2="300" y2="300" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#9333ea" />
                        <stop offset="50%" stopColor="#6b21a8" />
                        <stop offset="100%" stopColor="#4c1d95" />
                      </linearGradient>
                      <linearGradient id="goldBezel" x1="0" y1="0" x2="300" y2="300" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#fff3a1" />
                        <stop offset="50%" stopColor="#f59e0b" />
                        <stop offset="100%" stopColor="#92400e" />
                      </linearGradient>
                    </defs>
                    <circle cx="150" cy="150" r="147" fill="url(#goldBezel)" />
                    <circle cx="150" cy="150" r="144" fill="url(#purpleRim)" />
                    <circle cx="150" cy="150" r="131" fill="url(#goldBezel)" />

                    {/* 16 Chasing Rim Bulbs */}
                    {rimLights.map((b) => (
                      <g key={b.idx}>
                        <circle
                          cx={b.x}
                          cy={b.y}
                          r={b.lit ? 5.2 : 3.8}
                          fill={b.lit ? '#fffbeb' : '#f59e0b'}
                          opacity={b.lit ? 0.98 : 0.72}
                        />
                        {b.lit && (
                          <circle cx={b.x} cy={b.y} r="8.2" fill="#fde047" opacity="0.28" />
                        )}
                      </g>
                    ))}
                  </svg>

                  {/* Rotating 8-Slice Wheel Disc */}
                  <div
                    ref={wheelRef}
                    className="absolute inset-[13px] rounded-full overflow-hidden will-change-transform"
                  >
                    <svg viewBox="0 0 300 300" className="w-full h-full">
                      <defs>
                        <radialGradient id="sliceLight" cx="50%" cy="50%" r="55%">
                          <stop offset="0%" stopColor="#7dd3fc" />
                          <stop offset="65%" stopColor="#38bdf8" />
                          <stop offset="100%" stopColor="#0284c7" />
                        </radialGradient>
                        <radialGradient id="sliceDark" cx="50%" cy="50%" r="55%">
                          <stop offset="0%" stopColor="#3b82f6" />
                          <stop offset="65%" stopColor="#1d4ed8" />
                          <stop offset="100%" stopColor="#1e3a8a" />
                        </radialGradient>
                        <linearGradient id="spokeGold" x1="150" y1="0" x2="150" y2="150" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor="#fef08a" />
                          <stop offset="50%" stopColor="#f59e0b" />
                          <stop offset="100%" stopColor="#b45309" />
                        </linearGradient>
                      </defs>

                      {WHEEL_SLICES.map((slice, i) => {
                        const startAngleDeg = i * 45 - 22.5 - 90;
                        const endAngleDeg = i * 45 + 22.5 - 90;
                        const a1 = (startAngleDeg * Math.PI) / 180;
                        const a2 = (endAngleDeg * Math.PI) / 180;
                        const r = 148;
                        const x1 = 150 + r * Math.cos(a1);
                        const y1 = 150 + r * Math.sin(a1);
                        const x2 = 150 + r * Math.cos(a2);
                        const y2 = 150 + r * Math.sin(a2);
                        const d = `M 150 150 L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
                        const isWinner = winningIndex === i;

                        return (
                          <g key={slice.id}>
                            <path
                              d={d}
                              fill={slice.lightSlice ? 'url(#sliceLight)' : 'url(#sliceDark)'}
                            />
                            {isWinner && (
                              <path
                                d={d}
                                fill="#fef08a"
                                className="animate-wheel-win-flash"
                              />
                            )}
                          </g>
                        );
                      })}

                      {/* Raised Golden Radial Dividers */}
                      {WHEEL_SLICES.map((_, i) => (
                        <line
                          key={i}
                          x1="150"
                          y1="150"
                          x2="150"
                          y2="2"
                          stroke="url(#spokeGold)"
                          strokeWidth="3.2"
                          transform={`rotate(${i * 45 - 22.5} 150 150)`}
                        />
                      ))}

                      {/* Slice Labels & Icons */}
                      {WHEEL_SLICES.map((slice, i) => (
                        <g key={slice.id} transform={`rotate(${i * 45} 150 150)`}>
                          <WheelSliceArt slice={slice} />
                        </g>
                      ))}
                    </svg>
                  </div>

                  {/* Center Stationary Crimson SPIN Button */}
                  <button
                    type="button"
                    disabled={spinning}
                    onClick={handleCenterSpinClick}
                    aria-label="Spin the wheel"
                    className={`relative z-30 w-[58px] h-[58px] rounded-full p-[3.5px] bg-gradient-to-b from-[#f1f5f9] via-[#94a3b8] to-[#475569] shadow-[0_4px_12px_rgba(0,0,0,0.65)] transition ${
                      spinning ? 'cursor-wait' : 'active:scale-92 hover:scale-105 cursor-pointer'
                    }`}
                  >
                    <div className="w-full h-full rounded-full bg-gradient-to-b from-[#ff714d] via-[#e62e1b] to-[#9b1006] border border-[#ffb499] shadow-[inset_0_2px_4px_rgba(255,255,255,0.45)] flex items-center justify-center">
                      <span className="text-[13.5px] font-black text-white tracking-wide drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.6)]">
                        SPIN
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Bottom 3 Glossy Action Buttons (Free | ₹100 | ₹300) */}
              <div className="relative z-30 grid grid-cols-3 gap-2 px-2.5 pb-2.5 pt-1">
                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => triggerSpin('free')}
                  className={`h-[34px] rounded-lg border text-[13.5px] font-bold tracking-tight whitespace-nowrap flex items-center justify-center gap-1 transition cursor-pointer ${
                    canUseFreeBtn
                      ? 'bg-gradient-to-b from-[#ffb433] via-[#f5930c] to-[#cc6b00] border-[#ffe08a] text-white shadow-[0_3px_0_#7c3d00,0_5px_10px_rgba(0,0,0,0.35)] active:translate-y-[1px]'
                      : 'bg-gradient-to-b from-[#94a3b8] to-[#64748b] border-slate-300/60 text-slate-100 opacity-85'
                  }`}
                >
                  <span>
                    {hasDailyFree
                      ? 'Free'
                      : player.luckySpinTickets > 0
                      ? `Ticket (${player.luckySpinTickets})`
                      : 'Free'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => triggerSpin('100')}
                  className="h-[34px] rounded-lg bg-gradient-to-b from-[#3ea6ff] via-[#1c7ee8] to-[#0f52ba] border border-[#96d2ff] text-[13.5px] font-bold text-white whitespace-nowrap shadow-[0_3px_0_#09327a,0_5px_10px_rgba(0,0,0,0.35)] active:translate-y-[1px] transition cursor-pointer tabular-nums"
                >
                  ₹100
                </button>

                <button
                  type="button"
                  disabled={spinning}
                  onClick={() => triggerSpin('300')}
                  className="h-[34px] rounded-lg bg-gradient-to-b from-[#3ea6ff] via-[#1c7ee8] to-[#0f52ba] border border-[#96d2ff] text-[13.5px] font-bold text-white whitespace-nowrap shadow-[0_3px_0_#09327a,0_5px_10px_rgba(0,0,0,0.35)] active:translate-y-[1px] transition cursor-pointer tabular-nums"
                >
                  ₹300
                </button>
              </div>

              {/* Inline Toast / Insufficient Balance Notice */}
              {notice && (
                <div className="absolute top-12 left-1/2 -translate-x-1/2 z-40 w-[90%] max-w-[330px] rounded-xl bg-black/90 border border-amber-300/75 px-3 py-2 text-center shadow-2xl animate-victory-pop">
                  <div className="text-[11.5px] font-bold text-amber-100">{notice.text}</div>
                  {notice.needsCash && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        onClose();
                        onOpenModal('add_cash');
                      }}
                      className="mt-1.5 px-3 py-1 rounded-md bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 text-[11px] font-black cursor-pointer"
                    >
                      ADD CASH NOW
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Inventory Bar (Tickets | Puzzle Pieces | Phones) */}
            <div className="shrink-0 px-5 py-3 flex items-center gap-12 bg-[#073b2f]">
              <div className="flex items-center gap-2" title="Spin Tickets">
                <TicketIcon className="w-6 h-5" />
                <span className="text-[15px] font-semibold text-white tabular-nums">
                  {player.luckySpinTickets}
                </span>
              </div>

              <div className="flex items-center gap-2" title="iPhone Puzzle Pieces">
                <PuzzleIcon className="w-6 h-6" />
                <span className="text-[15px] font-semibold text-white tabular-nums">
                  {player.luckySpinPuzzles}
                </span>
              </div>

              <div className="flex items-center gap-2" title="iPhone 17 Pro Max">
                <PhoneIcon className="w-5 h-6" />
                <span className="text-[15px] font-semibold text-white tabular-nums">
                  {player.luckySpinPhones}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CHALLENGE */}
        {activeTab === 'challenge' && (
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-3 modal-scroll">
            {/* 7-Day Free Spin Check-in Card */}
            <div className="rounded-xl bg-[#0b4f3f] border border-emerald-300/25 p-3 shadow-md">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <div className="text-xs font-extrabold text-amber-300">
                    7-Day Free Spin Journey
                  </div>
                  <div className="text-[10.5px] text-emerald-100/80">
                    Day {Math.min(7, player.luckySpinStreak + (hasDailyFree ? 1 : 0))} of 7 ·{' '}
                    {hasDailyFree ? 'Today’s Free Spin ready!' : 'Come back tomorrow'}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-300/50 text-[11px] font-black text-amber-200 tabular-nums">
                  {player.luckySpinStreak}/7 Days
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                  const done = day <= player.luckySpinStreak;
                  const nextUp = day === player.luckySpinStreak + 1 && hasDailyFree;
                  return (
                    <div
                      key={day}
                      className={`rounded-lg py-2 flex flex-col items-center justify-center border text-center ${
                        done
                          ? 'bg-emerald-600/50 border-lime-300/70 text-lime-200'
                          : nextUp
                          ? 'bg-amber-500/30 border-amber-300 text-amber-200'
                          : 'bg-black/25 border-emerald-300/15 text-emerald-200/60'
                      }`}
                    >
                      <span className="text-[9px] font-bold">D{day}</span>
                      <span className="mt-1 text-[11px] font-black">
                        {done ? <Check className="w-3.5 h-3.5" /> : '1x'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Earn Extra Tickets Challenges */}
            <div className="space-y-2">
              {challenges.map((ch) => {
                const claimed = player.luckySpinClaimedChallenges.includes(ch.id);
                const ready = ch.progress >= ch.goal && !claimed;
                const pct = Math.min(100, Math.round((ch.progress / ch.goal) * 100));
                return (
                  <div
                    key={ch.id}
                    className="rounded-xl bg-[#0a4839] border border-emerald-300/20 p-3 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                        <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span className="truncate">{ch.title}</span>
                      </div>
                      <p className="text-[10.5px] text-emerald-100/75 mt-0.5">{ch.desc}</p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-black/35 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-amber-300 to-orange-400 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-amber-200 tabular-nums">
                          {ch.progress}/{ch.goal}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => {
                        if (!ready) return;
                        soundFX.playCoin();
                        onClaimChallenge(ch.id, ch.rewardTickets);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-black whitespace-nowrap shrink-0 transition ${
                        claimed
                          ? 'bg-emerald-900/60 border border-emerald-500/30 text-emerald-300/70'
                          : ready
                          ? 'bg-gradient-to-b from-[#ffb433] to-[#d97706] border border-amber-200 text-white shadow cursor-pointer active:scale-95'
                          : 'bg-black/30 border border-emerald-300/20 text-emerald-200/70'
                      }`}
                    >
                      {claimed ? 'Claimed' : `+${ch.rewardTickets} Ticket`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: CONVERT */}
        {activeTab === 'convert' && (
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2.5 modal-scroll">
            <div className="rounded-xl bg-[#0b4f3f] border border-emerald-300/25 p-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PuzzleIcon className="w-7 h-7" />
                <div>
                  <div className="text-xs font-extrabold text-white">Your Puzzle Pieces</div>
                  <div className="text-[10.5px] text-emerald-100/75">
                    Collect 10 shards for an iPhone or convert directly to cash
                  </div>
                </div>
              </div>
              <span className="text-xl font-black text-sky-300 tabular-nums">
                {player.luckySpinPuzzles}
              </span>
            </div>

            <div className="rounded-xl bg-[#0a4839] border border-emerald-300/20 p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <PhoneIcon className="w-7 h-9 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold text-amber-200">
                    Assemble iPhone 17 Pro Max
                  </div>
                  <div className="text-[10.5px] text-emerald-100/75">
                    Requires 10 iPhone Puzzle Pieces
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={player.luckySpinPuzzles < 10}
                onClick={() => {
                  soundFX.playWin();
                  onConvertItems('puzzle_to_phone', 10);
                }}
                className={`px-3 py-2 rounded-lg text-[11px] font-black whitespace-nowrap ${
                  player.luckySpinPuzzles >= 10
                    ? 'bg-gradient-to-b from-[#ffb433] to-[#d97706] border border-amber-200 text-white cursor-pointer active:scale-95'
                    : 'bg-black/30 border border-emerald-400/20 text-emerald-200/60'
                }`}
              >
                Convert (10)
              </button>
            </div>

            <div className="rounded-xl bg-[#0a4839] border border-emerald-300/20 p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <PuzzleIcon className="w-7 h-7 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold text-white">
                    Puzzle Shard → ₹15 Cash
                  </div>
                  <div className="text-[10.5px] text-emerald-100/75">
                    Instant wallet credit per puzzle piece
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={player.luckySpinPuzzles < 1}
                onClick={() => {
                  soundFX.playCoin();
                  onConvertItems('puzzle_to_cash', 1);
                }}
                className={`px-3 py-2 rounded-lg text-[11px] font-black whitespace-nowrap ${
                  player.luckySpinPuzzles >= 1
                    ? 'bg-gradient-to-b from-[#3ea6ff] to-[#0f52ba] border border-sky-200 text-white cursor-pointer active:scale-95'
                    : 'bg-black/30 border border-emerald-400/20 text-emerald-200/60'
                }`}
              >
                Convert 1 (₹15)
              </button>
            </div>

            <div className="rounded-xl bg-[#0a4839] border border-emerald-300/20 p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Gift className="w-7 h-7 text-amber-300 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold text-amber-200">
                    iPhone 17 Pro Max → ₹1,20,000 Cash
                  </div>
                  <div className="text-[10.5px] text-emerald-100/75">
                    Owned: {player.luckySpinPhones} · Convert to wallet balance
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={player.luckySpinPhones < 1}
                onClick={() => {
                  soundFX.playWin();
                  onConvertItems('phone_to_cash', 1);
                }}
                className={`px-3 py-2 rounded-lg text-[11px] font-black whitespace-nowrap ${
                  player.luckySpinPhones >= 1
                    ? 'bg-gradient-to-b from-[#ffb433] to-[#d97706] border border-amber-200 text-white cursor-pointer active:scale-95'
                    : 'bg-black/30 border border-emerald-400/20 text-emerald-200/60'
                }`}
              >
                Redeem Cash
              </button>
            </div>
          </div>
        )}

        {/* TAB 4: RECORD */}
        {activeTab === 'record' && (
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2 modal-scroll">
            {player.luckySpinRecords.length === 0 ? (
              <div className="rounded-xl bg-[#0a4839] border border-emerald-300/20 p-8 text-center">
                <Sparkles className="w-8 h-8 text-amber-300 mx-auto mb-2 opacity-80" />
                <div className="text-xs font-bold text-white">No Spin Records Yet</div>
                <p className="text-[11px] text-emerald-100/70 mt-1">
                  Spin the Lucky Wheel to record your real cash, puzzle, and iPhone wins!
                </p>
              </div>
            ) : (
              player.luckySpinRecords.map((rec: LuckySpinRecord) => (
                <div
                  key={rec.id}
                  className="rounded-xl bg-[#0a4839] border border-emerald-300/20 px-3 py-2.5 flex items-center justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/40 text-[9.5px] font-black text-amber-200">
                        {rec.mode}
                      </span>
                      <span className="text-xs font-bold text-white">{rec.prizeLabel}</span>
                    </div>
                    <div className="text-[10px] text-emerald-100/65 mt-0.5">{rec.timestamp}</div>
                  </div>
                  <span
                    className={`text-xs font-black tabular-nums ${
                      rec.rewardType === 'cash' ? 'text-lime-300' : 'text-sky-300'
                    }`}
                  >
                    {rec.rewardType === 'cash'
                      ? `+₹${rec.amount}`
                      : rec.rewardType === 'puzzle'
                      ? `+${rec.amount} Shard`
                      : `+${rec.amount} Phone`}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Winning Prize Pop-Up Celebration */}
        {wonSlice && (
          <div
            className="absolute inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setWonSlice(null)}
          >
            <div
              className="w-full max-w-[300px] rounded-2xl border-2 border-amber-300 bg-gradient-to-b from-[#0f5c44] via-[#093d2d] to-[#05241b] p-5 text-center shadow-[0_20px_50px_rgba(0,0,0,0.85)] animate-victory-pop"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-[10px] font-black text-amber-200 mb-2">
                <Sparkles className="w-3 h-3" />
                <span>{wonSlice.mode} SPIN WIN</span>
              </div>
              <div className="font-arcade text-[28px] text-[#ffe259] leading-tight drop-shadow">
                {wonSlice.slice.label}
              </div>
              <p className="text-xs text-emerald-100/85 mt-1.5 mb-4">
                {wonSlice.slice.rewardType === 'cash'
                  ? `₹${wonSlice.slice.amount} has been credited to your wallet!`
                  : wonSlice.slice.rewardType === 'puzzle'
                  ? 'Added 1 iPhone Puzzle Piece to your inventory!'
                  : 'Congratulations! iPhone 17 Pro Max added to your inventory!'}
              </p>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setWonSlice(null);
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#ffb433] to-[#d97706] border border-amber-200 text-sm font-black text-white shadow cursor-pointer active:scale-95 transition"
              >
                COLLECT &amp; CONTINUE
              </button>
            </div>
          </div>
        )}

        {/* Info (i) Rules Modal */}
        {rulesOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
            onClick={() => setRulesOpen(false)}
          >
            <div
              className="w-full max-w-[328px] rounded-2xl border-2 border-amber-300/70 bg-[#084434] p-4 text-emerald-50 shadow-2xl space-y-2.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-emerald-300/20 pb-2">
                <span className="text-sm font-black text-amber-300">Lucky Spin Rules</span>
                <button
                  type="button"
                  onClick={() => setRulesOpen(false)}
                  aria-label="Close rules"
                  className="text-emerald-100 hover:text-amber-300 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ul className="text-[11.5px] space-y-1.5 text-emerald-100/90 leading-relaxed">
                <li>1. New players receive 1 Free Spin daily for 7 consecutive days.</li>
                <li>2. Earn extra Spin Tickets by completing tasks in the Challenge tab.</li>
                <li>3. ₹100 and ₹300 spins offer boosted chances for ₹50, ₹200, and iPhone shards.</li>
                <li>4. Collect 10 iPhone Puzzle Pieces in Convert to assemble an iPhone 17 Pro Max or cash out anytime.</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
