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

/** Crisp 3D glossy Ludo Pawn SVG (teardrop/chess-pin silhouette matching reference screenshot) */
export const LudoPawnSvg: React.FC<{
  color: LudoColor;
  size?: number;
  fluid?: boolean;
  highlight?: boolean;
  countBadge?: number;
  uid?: string;
}> = ({ color, size = 24, fluid = false, highlight = false, countBadge, uid = '0' }) => {
  const palette: Record<
    LudoColor,
    { light: string; mid: string; dark: string; rim: string }
  > = {
    yellow: { light: '#fff7a8', mid: '#f5c418', dark: '#9e6c04', rim: '#6b4700' },
    blue: { light: '#93c5fd', mid: '#2563eb', dark: '#17368f', rim: '#0f2366' },
    red: { light: '#fca5a5', mid: '#ef2b2b', dark: '#991b1b', rim: '#690f0f' },
    green: { light: '#86efac', mid: '#22b84c', dark: '#136b2c', rim: '#0a471b' },
  };
  const p = palette[color];
  const gradId = `pawn-${color}-${uid}`;

  return (
    <div
      className={`relative inline-flex items-center justify-center transition-transform duration-150 ${
        fluid ? 'w-full h-full' : ''
      } ${highlight ? 'scale-110' : ''}`}
      style={fluid ? undefined : { width: size, height: size * 1.24 }}
    >
      {highlight && (
        <span className="absolute -bottom-0.5 w-[88%] h-[34%] rounded-full border-2 border-white bg-amber-300/60 animate-ping pointer-events-none" />
      )}
      <svg
        viewBox="0 0 36 45"
        className="w-full h-full drop-shadow-[0_1.5px_1.5px_rgba(0,0,0,0.48)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={gradId} cx="34%" cy="26%" r="72%">
            <stop offset="0%" stopColor={p.light} />
            <stop offset="46%" stopColor={p.mid} />
            <stop offset="100%" stopColor={p.dark} />
          </radialGradient>
        </defs>
        {/* Ground shadow */}
        <ellipse cx="18" cy="41.5" rx="12" ry="3.1" fill="rgba(0,0,0,0.38)" />
        {/* Pawn body (classic glossy pin silhouette) */}
        <path
          d="M18 3.5 C11.4 3.5 7.4 8.6 7.4 14.5 C7.4 18.8 10 22.3 11.4 25.5 L7.6 36.2 C6.8 38.6 9.2 40.4 18 40.4 C26.8 40.4 29.2 38.6 28.4 36.2 L24.6 25.5 C26 22.3 28.6 18.8 28.6 14.5 C28.6 8.6 24.6 3.5 18 3.5 Z"
          fill={`url(#${gradId})`}
          stroke={highlight ? '#ffffff' : p.rim}
          strokeWidth={highlight ? '2.2' : '1.25'}
        />
        {/* Neck collar ring */}
        <ellipse cx="18" cy="24.5" rx="6.4" ry="1.6" fill="rgba(255,255,255,0.48)" />
        {/* Gloss specular highlight on head */}
        <ellipse
          cx="13.8"
          cy="11"
          rx="3.1"
          ry="4.3"
          transform="rotate(-18 13.8 11)"
          fill="rgba(255,255,255,0.72)"
        />
        {/* Base rim highlight */}
        <path
          d="M10.4 37 Q18 39.2 25.6 37"
          fill="none"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
      {countBadge && countBadge > 1 && (
        <span className="absolute -top-1 -right-1 min-w-[12px] h-[12px] px-0.5 rounded-full bg-slate-950/95 border border-white text-[8px] font-black text-amber-300 flex items-center justify-center leading-none shadow">
          {countBadge}
        </span>
      )}
    </div>
  );
};

/** Renders 1..4 overlapping 3D pawns strictly fitted inside their cell box */
export const LudoPawnCluster: React.FC<{
  color: LudoColor;
  count: number;
  size?: number;
  fluid?: boolean;
  compactBadge?: boolean;
  highlight?: boolean;
}> = ({ color, count, size = 22, fluid = false, compactBadge = false, highlight = false }) => {
  if (fluid) {
    if (count <= 1 || compactBadge) {
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="w-[74%] h-[92%]">
            <LudoPawnSvg
              color={color}
              fluid
              highlight={highlight}
              countBadge={compactBadge && count > 1 ? count : undefined}
              uid={compactBadge ? 'badge' : 'single'}
            />
          </div>
        </div>
      );
    }

    if (count === 2) {
      return (
        <div className="relative w-full h-full">
          <div className="absolute left-[4%] top-[12%] w-[56%] h-[72%] z-10">
            <LudoPawnSvg color={color} fluid highlight={highlight} uid="2a" />
          </div>
          <div className="absolute right-[4%] bottom-[8%] w-[56%] h-[72%] z-20">
            <LudoPawnSvg color={color} fluid highlight={highlight} uid="2b" />
          </div>
        </div>
      );
    }

    if (count === 3) {
      return (
        <div className="relative w-full h-full">
          <div className="absolute left-1/2 -translate-x-1/2 top-[3%] w-[48%] h-[60%] z-10">
            <LudoPawnSvg color={color} fluid highlight={highlight} uid="3a" />
          </div>
          <div className="absolute left-[4%] bottom-[4%] w-[48%] h-[60%] z-20">
            <LudoPawnSvg color={color} fluid highlight={highlight} uid="3b" />
          </div>
          <div className="absolute right-[4%] bottom-[4%] w-[48%] h-[60%] z-20">
            <LudoPawnSvg color={color} fluid highlight={highlight} uid="3c" />
          </div>
        </div>
      );
    }

    return (
      <div className="relative w-full h-full">
        <div className="absolute left-[5%] top-[4%] w-[45%] h-[56%] z-10">
          <LudoPawnSvg color={color} fluid highlight={highlight} uid="4a" />
        </div>
        <div className="absolute right-[5%] top-[4%] w-[45%] h-[56%] z-10">
          <LudoPawnSvg color={color} fluid highlight={highlight} uid="4b" />
        </div>
        <div className="absolute left-[5%] bottom-[4%] w-[45%] h-[56%] z-20">
          <LudoPawnSvg color={color} fluid highlight={highlight} uid="4c" />
        </div>
        <div className="absolute right-[5%] bottom-[4%] w-[45%] h-[56%] z-20">
          <LudoPawnSvg color={color} fluid highlight={highlight} uid="4d" />
        </div>
      </div>
    );
  }

  if (count <= 1) {
    return <LudoPawnSvg color={color} size={size} highlight={highlight} uid="single" />;
  }

  const miniSize = Math.round(size * 0.72);

  if (count === 2) {
    return (
      <div className="relative flex items-center justify-center" style={{ width: size * 1.15, height: size * 1.15 }}>
        <div className="absolute -translate-x-[26%] -translate-y-[6%]">
          <LudoPawnSvg color={color} size={miniSize} highlight={highlight} uid="2a" />
        </div>
        <div className="absolute translate-x-[26%] translate-y-[8%]">
          <LudoPawnSvg color={color} size={miniSize} highlight={highlight} uid="2b" />
        </div>
      </div>
    );
  }

  if (count === 3) {
    return (
      <div className="relative flex items-center justify-center" style={{ width: size * 1.2, height: size * 1.2 }}>
        <div className="absolute -translate-y-[26%] z-10">
          <LudoPawnSvg color={color} size={miniSize} highlight={highlight} uid="3a" />
        </div>
        <div className="absolute -translate-x-[28%] translate-y-[16%] z-20">
          <LudoPawnSvg color={color} size={miniSize} highlight={highlight} uid="3b" />
        </div>
        <div className="absolute translate-x-[28%] translate-y-[16%] z-20">
          <LudoPawnSvg color={color} size={miniSize} highlight={highlight} uid="3c" />
        </div>
      </div>
    );
  }

  // 4 tokens clustered cleanly
  const microSize = Math.round(size * 0.66);
  return (
    <div className="relative flex items-center justify-center" style={{ width: size * 1.24, height: size * 1.24 }}>
      <div className="absolute -translate-x-[26%] -translate-y-[24%] z-10">
        <LudoPawnSvg color={color} size={microSize} highlight={highlight} uid="4a" />
      </div>
      <div className="absolute translate-x-[26%] -translate-y-[24%] z-10">
        <LudoPawnSvg color={color} size={microSize} highlight={highlight} uid="4b" />
      </div>
      <div className="absolute -translate-x-[26%] translate-y-[18%] z-20">
        <LudoPawnSvg color={color} size={microSize} highlight={highlight} uid="4c" />
      </div>
      <div className="absolute translate-x-[26%] translate-y-[18%] z-20">
        <LudoPawnSvg color={color} size={microSize} highlight={highlight} uid="4d" />
      </div>
    </div>
  );
};

/** 3D White Dice Face with classic black pips (1..6) matching reference photo */
export const DiceFace: React.FC<{
  value: number;
  rolling?: boolean;
  size?: number;
}> = ({ value, rolling = false, size = 32 }) => {
  const pipsMap: Record<number, [number, number][]> = {
    1: [[50, 50]],
    2: [
      [27, 27],
      [73, 73],
    ],
    3: [
      [26, 26],
      [50, 50],
      [74, 74],
    ],
    4: [
      [27, 27],
      [73, 27],
      [27, 73],
      [73, 73],
    ],
    5: [
      [25, 25],
      [75, 25],
      [50, 50],
      [25, 75],
      [75, 75],
    ],
    6: [
      [27, 22],
      [73, 22],
      [27, 50],
      [73, 50],
      [27, 78],
      [73, 78],
    ],
  };

  const pips = pipsMap[Math.min(6, Math.max(1, value))] || pipsMap[1];

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative rounded-[7px] bg-gradient-to-b from-white via-[#f1f5f9] to-[#cbd5e1] border border-white/95 shadow-[0_2px_0_#64748b,0_4px_8px_rgba(0,0,0,0.45)] flex items-center justify-center transition-transform ${
        rolling ? 'animate-spin' : ''
      }`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={value === 1 ? 13.5 : 9.8}
            fill="#0f172a"
          />
        ))}
      </svg>
    </div>
  );
};

/** Top-left Player_01 Cartoon Boy Avatar matching reference photo */
export const Player01BoyAvatar: React.FC<{ className?: string }> = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="p01-bg" cx="50%" cy="40%" r="65%">
        <stop offset="0%" stopColor="#d0d9ff" />
        <stop offset="100%" stopColor="#9aa7f5" />
      </radialGradient>
    </defs>
    <rect width="100" height="100" fill="url(#p01-bg)" />
    {/* Yellow T-shirt shoulders */}
    <path d="M16 102 C18 76 34 69 50 69 C66 69 82 76 84 102 Z" fill="#f5b822" />
    <path d="M36 72 Q50 82 64 72" fill="none" stroke="#d97706" strokeWidth="3" strokeLinecap="round" />
    {/* Neck */}
    <rect x="42" y="57" width="16" height="16" rx="6" fill="#e89f71" />
    <path d="M42 62 Q50 67 58 62" fill="#c97a4f" opacity="0.55" />
    {/* Ears */}
    <ellipse cx="29" cy="46" rx="4.5" ry="6.5" fill="#e89f71" />
    <ellipse cx="71" cy="46" rx="4.5" ry="6.5" fill="#e89f71" />
    {/* Face */}
    <path d="M30 40 C30 23 70 23 70 40 C70 57 60 66 50 66 C40 66 30 57 30 40 Z" fill="#f5b88f" />
    {/* Dark swept hair */}
    <path
      d="M27 42 C25 22 40 13 55 15 C69 16 74 28 72 42 C70 33 65 29 57 29 C48 29 41 25 36 31 C33 35 30 39 27 42 Z"
      fill="#1b1429"
    />
    <path d="M39 17 Q52 12 63 19" fill="none" stroke="#362c4d" strokeWidth="2.5" strokeLinecap="round" />
    {/* Eyebrows & Eyes */}
    <path d="M37 38 Q41 35.5 45 38" fill="none" stroke="#1b1429" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M55 38 Q59 35.5 63 38" fill="none" stroke="#1b1429" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="41.5" cy="43.5" r="2.6" fill="#1b1429" />
    <circle cx="58.5" cy="43.5" r="2.6" fill="#1b1429" />
    {/* Nose & Smile */}
    <path d="M50 44 L48.5 50 L51.5 50.5" fill="none" stroke="#d1845a" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M44 55.5 Q50 60 56 55.5" fill="none" stroke="#9a4e32" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

/** Bottom-left Chibi Witch-Hat Girl Avatar on bright yellow background matching reference photo */
export const WitchGirlAvatar: React.FC<{ className?: string }> = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
    {/* Bright Yellow Backdrop */}
    <rect width="100" height="100" fill="#ffe600" />
    {/* Back Dark Purple-Black Hair */}
    <path d="M18 96 C15 68 20 44 50 42 C80 44 85 68 82 96 Z" fill="#190c2b" />
    {/* White Top & Gold Necklace */}
    <path d="M24 102 C28 79 38 74 50 74 C62 74 72 79 76 102 Z" fill="#ffffff" />
    <path d="M38 76 Q50 86 62 76" fill="none" stroke="#facc15" strokeWidth="3.2" strokeLinecap="round" />
    {/* Neck & Face */}
    <rect x="44" y="65" width="12" height="11" rx="4" fill="#ffe0d1" />
    <path d="M27 52 C27 36 73 36 73 52 C73 67 62 75 50 75 C38 75 27 67 27 52 Z" fill="#ffece3" />
    {/* Hair Bangs */}
    <path d="M26 51 C27 38 40 34 50 38 C60 34 73 38 74 51 C68 44 60 44 54 48 C48 43 34 43 26 51 Z" fill="#190c2b" />
    {/* Cute Rosy Cheeks */}
    <ellipse cx="35" cy="60" rx="4.5" ry="2.6" fill="#fda4af" opacity="0.7" />
    <ellipse cx="65" cy="60" rx="4.5" ry="2.6" fill="#fda4af" opacity="0.7" />
    {/* Expressive Anime Eyes */}
    <ellipse cx="39" cy="54" rx="4.2" ry="4.8" fill="#1f1135" />
    <ellipse cx="61" cy="54" rx="4.2" ry="4.8" fill="#1f1135" />
    <circle cx="37.6" cy="52.4" r="1.6" fill="#ffffff" />
    <circle cx="59.6" cy="52.4" r="1.6" fill="#ffffff" />
    <circle cx="40.5" cy="56" r="0.9" fill="#ffffff" />
    <circle cx="62.5" cy="56" r="0.9" fill="#ffffff" />
    {/* Smile */}
    <path d="M45.5 63.5 Q50 67.5 54.5 63.5" fill="none" stroke="#b91c1c" strokeWidth="2.2" strokeLinecap="round" />
    {/* Green Pointed Witch Hat */}
    <path
      d="M15 41 Q50 30 85 41 Q70 46 50 45 Q30 46 15 41 Z"
      fill="#65d415"
      stroke="#194a04"
      strokeWidth="2"
    />
    <path
      d="M31 38 L45 14 Q53 4 68 12 Q57 18 60 24 L69 38 Z"
      fill="#76e31e"
      stroke="#194a04"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Golden Hat Band */}
    <path d="M32 37 Q50 33 68 37 L69 40.5 Q50 36.5 31 40.5 Z" fill="#facc15" stroke="#854d0e" strokeWidth="1" />
  </svg>
);

/** Bottom-right Couple Portrait Avatar (Neha) matching reference photo */
export const CouplePortraitAvatar: React.FC<{ className?: string }> = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="couple-bg" cx="50%" cy="35%" r="70%">
        <stop offset="0%" stopColor="#d97b38" />
        <stop offset="60%" stopColor="#7c2d12" />
        <stop offset="100%" stopColor="#3b1206" />
      </radialGradient>
    </defs>
    <rect width="100" height="100" fill="url(#couple-bg)" />
    {/* Warm indoor bokeh lights */}
    <circle cx="20" cy="24" r="8" fill="#fbbf24" opacity="0.28" />
    <circle cx="80" cy="22" r="9" fill="#f59e0b" opacity="0.25" />
    <circle cx="52" cy="14" r="10" fill="#fde68a" opacity="0.2" />

    {/* Left Person: Man in White Shirt */}
    <path d="M8 102 C10 66 20 56 36 56 C49 56 56 66 56 102 Z" fill="#f8fafc" />
    <path d="M32 58 L36 68 L40 58" fill="#e2e8f0" />
    <rect x="30" y="45" width="11" height="13" rx="4" fill="#d4956e" />
    <ellipse cx="36" cy="34" rx="11" ry="13.5" fill="#dca17c" />
    {/* Beard & Hair */}
    <path d="M25 32 C24 18 47 17 47 32 C46 26 42 24 36 24 C30 24 27 27 25 32 Z" fill="#1c1412" />
    <path d="M26 37 C27 46 31 49 36 49 C41 49 45 46 46 37 C43 42 39 43 36 43 C33 43 29 42 26 37 Z" fill="#261b18" />
    <circle cx="32" cy="34" r="1.5" fill="#1c1412" />
    <circle cx="40" cy="34" r="1.5" fill="#1c1412" />
    <path d="M33 41 Q36 43 39 41" fill="none" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />

    {/* Right Person: Woman in Red Saree/Dress */}
    <path d="M44 102 C46 66 55 58 68 58 C82 58 91 68 92 102 Z" fill="#dc2626" />
    <path d="M52 62 L76 96" stroke="#b91c1c" strokeWidth="5" opacity="0.65" />
    <path d="M56 64 Q66 72 74 64" fill="none" stroke="#facc15" strokeWidth="1.8" />
    <rect x="61" y="48" width="10" height="12" rx="4" fill="#e0a682" />
    {/* Hair */}
    <path d="M51 42 C50 22 83 22 82 44 C82 56 79 62 76 66 L54 64 C52 58 51 50 51 42 Z" fill="#181010" />
    <ellipse cx="66" cy="39" rx="10" ry="12" fill="#e8b28e" />
    <path d="M56 35 C58 26 74 26 76 35 C71 31 61 31 56 35 Z" fill="#181010" />
    <circle cx="62" cy="39" r="1.4" fill="#181010" />
    <circle cx="70" cy="39" r="1.4" fill="#181010" />
    <circle cx="66" cy="35" r="1" fill="#dc2626" />
    <path d="M63 45 Q66 47.5 69 45" fill="none" stroke="#991b1b" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/** Circular Avatar with radial countdown progress ring */
export const CountdownAvatar: React.FC<{
  avatarIndex: number;
  avatarUrl?: string;
  isActive: boolean;
  timeLeft: number;
  maxSeconds?: number;
  hasLeft: boolean;
  color: LudoColor;
  size?: number;
  showTimerBadge?: boolean;
  timerBadgePosition?: 'top-right' | 'top-left';
}> = ({
  avatarIndex,
  avatarUrl,
  isActive,
  timeLeft,
  maxSeconds = TURN_SECONDS,
  hasLeft,
  color,
  size = 56,
  showTimerBadge = false,
  timerBadgePosition = 'top-right',
}) => {
  const radius = size / 2 - 3.5;
  const circumference = 2 * Math.PI * radius;
  const progress = isActive ? Math.max(0, Math.min(1, timeLeft / Math.max(1, maxSeconds))) : 0;
  const dashOffset = circumference * (1 - progress);

  const idleRing =
    color === 'red'
      ? '#ef4444'
      : color === 'blue'
      ? '#3b82f6'
      : color === 'green'
      ? '#22c55e'
      : '#facc15';

  const ringStroke = !isActive
    ? idleRing
    : timeLeft <= 7
    ? '#ef4444'
    : timeLeft <= 15
    ? '#facc15'
    : '#4ae52a';

  const renderAvatar = () => {
    if (avatarUrl) return <img src={avatarUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />;
    if (avatarIndex === 0) {
      return <WitchGirlAvatar />;
    }
    if (avatarIndex === 1) {
      return <CouplePortraitAvatar />;
    }
    if (avatarIndex === 2) {
      return <Player01BoyAvatar />;
    }
    return (
      <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
        <rect width="100" height="100" fill="#a7f3d0" />
        <path d="M18 102 C20 75 34 69 50 69 C66 69 80 75 82 102 Z" fill="#2563eb" />
        <rect x="43" y="57" width="14" height="15" rx="5" fill="#eab38a" />
        <ellipse cx="50" cy="44" rx="18" ry="20" fill="#f3c19d" />
        <path
          d="M31 41 C31 21 69 21 69 41 C65 32 57 30 50 30 C43 30 35 32 31 41 Z"
          fill="#311b47"
        />
        <circle cx="42.5" cy="45" r="2.5" fill="#1f1135" />
        <circle cx="57.5" cy="45" r="2.5" fill="#1f1135" />
        <path
          d="M44 55 Q50 59 56 55"
          fill="none"
          stroke="#9a3412"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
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
          stroke={isActive ? '#7f1d1d' : idleRing}
          strokeWidth={4.2}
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
        className={`rounded-full overflow-hidden border-[2px] border-[#0a1045] bg-[#1e1b4b] ${
          hasLeft ? 'grayscale opacity-50' : ''
        }`}
        style={{ width: size - 9, height: size - 9 }}
      >
        {renderAvatar()}
      </div>

      {showTimerBadge && isActive && !hasLeft && (
        <span
          className={`absolute -top-1 ${
            timerBadgePosition === 'top-left' ? '-left-1' : '-right-1'
          } min-w-[24px] px-1 py-0.5 rounded-full text-[9.5px] font-black tabular-nums border border-white/80 shadow z-10 ${
            timeLeft <= 7 ? 'bg-red-600 text-white animate-pulse' : 'bg-[#0b1136] text-amber-300'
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

/** Skip-life indicator dots inside dice speech bubble (matching reference screenshot) */
export const SkipDots: React.FC<{ skips: number }> = ({ skips }) => {
  const remaining = Math.max(0, MAX_SKIPS - skips);
  return (
    <div
      className="flex items-center justify-center gap-2 px-1"
      title={`${remaining} of ${MAX_SKIPS} skip lives left`}
    >
      {Array.from({ length: MAX_SKIPS }, (_, i) => {
        const active = i < remaining;
        return (
          <span
            key={i}
            className={`w-[10px] h-[10px] rounded-full transition-colors ${
              active
                ? 'bg-[#facc15] shadow-[0_0_6px_rgba(250,204,21,0.9)]'
                : 'bg-[#3b4778]'
            }`}
          />
        );
      })}
    </div>
  );
};
