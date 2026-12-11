import React from 'react';
import { LudoColor, MAX_SKIPS, TURN_SECONDS } from './ludoTypes';

/** Gold 3D LUDO + Rupee Coin header logo matching reference screenshots */
export const LudoGoldLogo: React.FC = () => (
  <div className="flex items-center justify-center gap-0.5 select-none">
    <span
      className="font-arcade text-[34px] leading-none tracking-wide"
      style={{
        background: 'linear-gradient(180deg, #fffde2 0%, #ffe45e 45%, #f59e0b 85%, #b45309 100%)',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        filter: 'drop-shadow(0 3px 0 #78350f) drop-shadow(0 5px 10px rgba(0,0,0,0.55))',
      }}
    >
      LUD
    </span>
    <span className="relative inline-flex items-center justify-center w-[31px] h-[31px] rounded-full bg-gradient-to-b from-[#fff7b2] via-[#fbbf24] to-[#b45309] border-[2px] border-[#fef08a] shadow-[0_3px_0_#78350f,0_5px_12px_rgba(0,0,0,0.5)] -ml-0.5 mt-0.5">
      <span className="w-[23px] h-[23px] rounded-full bg-gradient-to-b from-[#fcd34d] to-[#d97706] flex items-center justify-center border border-[#fef9c3]/70">
        <span className="font-extrabold text-[15px] text-[#78350f] leading-none">₹</span>
      </span>
    </span>
  </div>
);

/** Crisp 3D glossy Ludo Pawn SVG (teardrop/chess-pin silhouette like Screenshots 2 & 3) */
export const LudoPawnSvg: React.FC<{
  color: LudoColor;
  size?: number;
  highlight?: boolean;
  countBadge?: number;
}> = ({ color, size = 24, highlight = false, countBadge }) => {
  const palette: Record<
    LudoColor,
    { light: string; mid: string; dark: string; rim: string }
  > = {
    yellow: { light: '#fff49c', mid: '#facc15', dark: '#a16207', rim: '#713f12' },
    blue: { light: '#93c5fd', mid: '#2563eb', dark: '#1e3a8a', rim: '#172554' },
    red: { light: '#fca5a5', mid: '#ef4444', dark: '#991b1b', rim: '#7f1d1d' },
    green: { light: '#86efac', mid: '#22c55e', dark: '#166534', rim: '#14532d' },
  };
  const p = palette[color];
  const gradId = `pawn-${color}`;

  return (
    <div
      className={`relative inline-flex items-center justify-center transition-transform duration-150 ${
        highlight ? 'scale-115' : ''
      }`}
      style={{ width: size, height: size * 1.2 }}
    >
      {highlight && (
        <span className="absolute -bottom-0.5 w-[90%] h-[36%] rounded-full border-2 border-white bg-amber-300/60 animate-ping pointer-events-none" />
      )}
      <svg
        viewBox="0 0 36 44"
        className="w-full h-full drop-shadow-[0_3px_2px_rgba(0,0,0,0.45)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={gradId} cx="35%" cy="28%" r="70%">
            <stop offset="0%" stopColor={p.light} />
            <stop offset="48%" stopColor={p.mid} />
            <stop offset="100%" stopColor={p.dark} />
          </radialGradient>
        </defs>
        {/* Ground shadow */}
        <ellipse cx="18" cy="40" rx="12" ry="3.2" fill="rgba(0,0,0,0.35)" />
        {/* Pawn body (classic glossy pin silhouette) */}
        <path
          d="M18 4 C11.5 4 7.5 9 7.5 14.8 C7.5 19 10 22.5 11.4 25.6 L7.8 35.6 C7 37.8 9.2 39.5 18 39.5 C26.8 39.5 29 37.8 28.2 35.6 L24.6 25.6 C26 22.5 28.5 19 28.5 14.8 C28.5 9 24.5 4 18 4 Z"
          fill={`url(#${gradId})`}
          stroke={highlight ? '#ffffff' : p.rim}
          strokeWidth={highlight ? '2.2' : '1.4'}
        />
        {/* Neck collar ring */}
        <ellipse cx="18" cy="24.5" rx="6.6" ry="1.8" fill="rgba(255,255,255,0.45)" />
        {/* Gloss specular highlight on head */}
        <ellipse
          cx="14.2"
          cy="11.5"
          rx="3.2"
          ry="4.4"
          transform="rotate(-18 14.2 11.5)"
          fill="rgba(255,255,255,0.65)"
        />
        {/* Base rim highlight */}
        <path
          d="M10.5 36.2 Q18 38.4 25.5 36.2"
          fill="none"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
      {countBadge && countBadge > 1 && (
        <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-slate-950/90 border border-white text-[9px] font-black text-amber-300 flex items-center justify-center leading-none shadow">
          {countBadge}
        </span>
      )}
    </div>
  );
};

/** 3D White Dice Face with classic black pips (1..6) */
export const DiceFace: React.FC<{
  value: number;
  rolling?: boolean;
  size?: number;
}> = ({ value, rolling = false, size = 34 }) => {
  const pipsMap: Record<number, [number, number][]> = {
    1: [[50, 50]],
    2: [
      [26, 26],
      [74, 74],
    ],
    3: [
      [25, 25],
      [50, 50],
      [75, 75],
    ],
    4: [
      [26, 26],
      [74, 26],
      [26, 74],
      [74, 74],
    ],
    5: [
      [25, 25],
      [75, 25],
      [50, 50],
      [25, 75],
      [75, 75],
    ],
    6: [
      [26, 22],
      [74, 22],
      [26, 50],
      [74, 50],
      [26, 78],
      [74, 78],
    ],
  };

  const pips = pipsMap[Math.min(6, Math.max(1, value))] || pipsMap[1];

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative rounded-[8px] bg-gradient-to-br from-white via-[#f8fafc] to-[#cbd5e1] border-[1.5px] border-white shadow-[0_3px_0_#64748b,0_5px_10px_rgba(0,0,0,0.45)] flex items-center justify-center transition-transform ${
        rolling ? 'animate-spin' : ''
      }`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={value === 1 ? 13 : 9.5}
            fill={value === 1 || value === 6 ? '#dc2626' : '#0f172a'}
          />
        ))}
      </svg>
    </div>
  );
};

/** Circular Avatar with real 30-second radial countdown progress ring */
export const CountdownAvatar: React.FC<{
  avatarIndex: number;
  isActive: boolean;
  timeLeft: number;
  hasLeft: boolean;
  color: LudoColor;
  size?: number;
}> = ({ avatarIndex, isActive, timeLeft, hasLeft, color, size = 54 }) => {
  const radius = size / 2 - 4;
  const circumference = 2 * Math.PI * radius;
  const progress = isActive ? Math.max(0, Math.min(1, timeLeft / TURN_SECONDS)) : 0;
  const dashOffset = circumference * (1 - progress);

  const ringStroke = !isActive
    ? 'rgba(255,255,255,0.22)'
    : timeLeft <= 7
    ? '#ef4444'
    : timeLeft <= 15
    ? '#facc15'
    : '#4ade80';

  const avatarSrc =
    avatarIndex === 0
      ? '/assets/sprites/avatar.png'
      : `/assets/sprites/dvt/seat_${((avatarIndex - 1) % 6) + 1}.png`;

  const colorDot: Record<LudoColor, string> = {
    yellow: 'bg-yellow-400',
    blue: 'bg-blue-500',
    red: 'bg-red-500',
    green: 'bg-emerald-500',
  };

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        className="-rotate-90 absolute inset-0 pointer-events-none"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth={4}
        />
        {isActive && !hasLeft && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={ringStroke}
            strokeWidth={4.5}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 0.9s linear, stroke 0.3s ease' }}
          />
        )}
      </svg>

      <div
        className={`rounded-full overflow-hidden border-2 border-white/80 bg-[#1e1b4b] ${
          hasLeft ? 'grayscale opacity-50' : ''
        }`}
        style={{ width: size - 10, height: size - 10 }}
      >
        <img
          src={avatarSrc}
          alt="Player Avatar"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>

      {/* Color indicator badge */}
      <span
        className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-[#121258] ${colorDot[color]}`}
      />

      {/* Live 30s numeric badge when active */}
      {isActive && !hasLeft && (
        <span
          className={`absolute -top-1.5 -right-1 min-w-[24px] px-1 py-0.5 rounded-full text-[9px] font-black tabular-nums border border-white/70 shadow ${
            timeLeft <= 7
              ? 'bg-red-600 text-white animate-pulse'
              : 'bg-[#0b1136] text-amber-300'
          }`}
        >
          {timeLeft}s
        </span>
      )}

      {hasLeft && (
        <span className="absolute inset-x-0 bottom-0 bg-red-700/95 text-[8px] font-black text-white text-center rounded py-0.5 uppercase tracking-wider">
          LEFT
        </span>
      )}
    </div>
  );
};

/** 3 Skip-life indicator dots (3 skips -> player left) */
export const SkipDots: React.FC<{ skips: number }> = ({ skips }) => {
  const remaining = Math.max(0, MAX_SKIPS - skips);
  return (
    <div
      className="flex items-center justify-center gap-1.5"
      title={`${remaining} of ${MAX_SKIPS} skip lives left`}
    >
      {Array.from({ length: MAX_SKIPS }, (_, i) => {
        const active = i < remaining;
        return (
          <span
            key={i}
            className={`w-2 h-2 rounded-full transition-colors ${
              active
                ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]'
                : 'bg-slate-600/80 ring-1 ring-red-400/50'
            }`}
          />
        );
      })}
    </div>
  );
};
