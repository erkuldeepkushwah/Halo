import React, { useMemo } from 'react';
import {
  LADDERS,
  SNAKES,
  SNAKE_COLOR_THEME,
  SNAKE_HOME_POS,
  SnakeColor,
  SnakeSeat,
  SnakeToken,
  getBoardCellsInRenderOrder,
  getSquareCenterPct,
} from './snakesTypes';

interface SnakesLaddersBoardProps {
  seats: SnakeSeat[];
  movableTokenKeys: Set<string>;
  canHumanPick: boolean;
  onSelectToken: (color: SnakeColor, tokenId: number) => void;
  onGiftClick?: () => void;
  boardEffect: {
    sq: number;
    kind: 'ladder' | 'snake' | 'cut' | 'home';
    label: string;
    id: number;
  } | null;
}

/** 3D Glossy Pawn SVG matching Snakes & Ladders reference tokens (Yellow, Red, Blue, Purple) */
export const SnakePawnSvg: React.FC<{
  color: SnakeColor;
  size?: number;
  fluid?: boolean;
  highlight?: boolean;
  countBadge?: number;
  uid?: string;
}> = ({ color, size = 23, fluid = false, highlight = false, countBadge, uid = '0' }) => {
  const p = SNAKE_COLOR_THEME[color];
  const gradId = `spawn-${color}-${uid}`;

  return (
    <div
      className={`relative inline-flex items-center justify-center transition-transform duration-150 ${
        fluid ? 'w-full h-full' : ''
      } ${highlight ? 'scale-110' : ''}`}
      style={fluid ? undefined : { width: size, height: size * 1.24 }}
    >
      {highlight && (
        <span className="absolute -bottom-0.5 w-[94%] h-[38%] rounded-full border-2 border-white bg-amber-300/65 animate-ping pointer-events-none" />
      )}
      <svg
        viewBox="0 0 36 45"
        className="w-full h-full drop-shadow-[0_2px_2.5px_rgba(0,0,0,0.52)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={gradId} cx="34%" cy="24%" r="74%">
            <stop offset="0%" stopColor={p.light} />
            <stop offset="46%" stopColor={p.mid} />
            <stop offset="100%" stopColor={p.dark} />
          </radialGradient>
        </defs>
        <ellipse cx="18" cy="41.5" rx="11.8" ry="3" fill="rgba(0,0,0,0.42)" />
        <path
          d="M18 3.2 C11.4 3.2 7.5 8.3 7.5 14.2 C7.5 18.5 10 22 11.4 25.3 L7.4 36.2 C6.6 38.7 9.2 40.5 18 40.5 C26.8 40.5 29.4 38.7 28.6 36.2 L24.6 25.3 C26 22 28.5 18.5 28.5 14.2 C28.5 8.3 24.6 3.2 18 3.2 Z"
          fill={`url(#${gradId})`}
          stroke={highlight ? '#ffffff' : p.rim}
          strokeWidth={highlight ? '2.4' : '1.3'}
        />
        <ellipse cx="18" cy="24.2" rx="6.2" ry="1.5" fill="rgba(255,255,255,0.48)" />
        <ellipse
          cx="13.6"
          cy="10.6"
          rx="3.1"
          ry="4.2"
          transform="rotate(-18 13.6 10.6)"
          fill="rgba(255,255,255,0.78)"
        />
        <path
          d="M10.4 37 Q18 39.3 25.6 37"
          fill="none"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="1.35"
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

interface Vec2 {
  x: number;
  y: number;
}

/** Centripetal Catmull-Rom spline evaluation for smooth, kink-free S-curves */
function evalCatmullRom(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, u: number): Vec2 {
  const dist = (a: Vec2, b: Vec2) => Math.max(0.001, Math.hypot(b.x - a.x, b.y - a.y));
  const t0 = 0;
  const t1 = t0 + Math.sqrt(dist(p0, p1));
  const t2 = t1 + Math.sqrt(dist(p1, p2));
  const t3 = t2 + Math.sqrt(dist(p2, p3));
  const t = t1 + (t2 - t1) * u;

  const lerpPt = (a: Vec2, b: Vec2, ta: number, tb: number): Vec2 => {
    const f = (t - ta) / (tb - ta);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  };

  const A1 = lerpPt(p0, p1, t0, t1);
  const A2 = lerpPt(p1, p2, t1, t2);
  const A3 = lerpPt(p2, p3, t2, t3);
  const B1 = lerpPt(A1, A2, t0, t2);
  const B2 = lerpPt(A2, A3, t1, t3);
  return lerpPt(B1, B2, t1, t2);
}

interface SnakeSpot {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
  isDark: boolean;
}

interface TaperedSnakeGeom {
  bodyPath: string;
  highlightPath: string;
  bellyShadowPath: string;
  spots: SnakeSpot[];
}

/** Build a true variable-width 3D tapered snake body polygon, cylindrical highlight/shadow ribbons, and aligned spots */
function buildTaperedSnakeGeometry(
  waypoints: [number, number][],
  maxHalfW: number
): TaperedSnakeGeom {
  const pts: Vec2[] = waypoints.map(([x, y]) => ({ x, y }));
  const n = pts.length;
  const sampled: Vec2[] = [];
  const samplesPerSeg = 10;

  for (let i = 0; i < n - 1; i++) {
    const p0 = i === 0 ? { x: 2 * pts[0].x - pts[1].x, y: 2 * pts[0].y - pts[1].y } : pts[i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 =
      i === n - 2
        ? { x: 2 * pts[n - 1].x - pts[n - 2].x, y: 2 * pts[n - 1].y - pts[n - 2].y }
        : pts[i + 2];

    const steps = i === n - 2 ? samplesPerSeg : samplesPerSeg;
    for (let s = 0; s < steps; s++) {
      sampled.push(evalCatmullRom(p0, p1, p2, p3, s / steps));
    }
  }
  sampled.push(pts[n - 1]);

  // Compute cumulative arc length
  const cumLen: number[] = [0];
  for (let i = 1; i < sampled.length; i++) {
    cumLen.push(
      cumLen[i - 1] + Math.hypot(sampled[i].x - sampled[i - 1].x, sampled[i].y - sampled[i - 1].y)
    );
  }
  const totalLen = Math.max(0.01, cumLen[cumLen.length - 1]);

  // Compute tangent, normal, and tapered half-width at each sample
  const frames = sampled.map((pt, i) => {
    const prev = sampled[Math.max(0, i - 1)];
    const next = sampled[Math.min(sampled.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    const nx = -ty;
    const ny = tx;
    const t = cumLen[i] / totalLen;

    // Smooth neck -> plump torso -> sleek sharp pointed tail
    let widthFactor = 1;
    if (t < 0.08) {
      widthFactor = 0.72 + (t / 0.08) * 0.24;
    } else if (t <= 0.5) {
      widthFactor = 0.96 + Math.sin(((t - 0.08) / 0.42) * Math.PI) * 0.06;
    } else {
      const tailT = (t - 0.5) / 0.5;
      widthFactor = Math.max(0.03, Math.pow(1 - tailT, 0.88) * 0.96);
    }

    return {
      pt,
      tx,
      ty,
      nx,
      ny,
      t,
      w: maxHalfW * widthFactor,
      angle: (Math.atan2(ty, tx) * 180) / Math.PI,
    };
  });

  const buildRibbonPath = (offsetScale: number, halfWidthScale: number): string => {
    const leftPts: Vec2[] = [];
    const rightPts: Vec2[] = [];
    for (const f of frames) {
      const cx = f.pt.x + f.nx * (f.w * offsetScale);
      const cy = f.pt.y + f.ny * (f.w * offsetScale);
      const hw = f.w * halfWidthScale;
      leftPts.push({ x: cx + f.nx * hw, y: cy + f.ny * hw });
      rightPts.push({ x: cx - f.nx * hw, y: cy - f.ny * hw });
    }
    const start = leftPts[0];
    let d = `M ${start.x.toFixed(2)} ${start.y.toFixed(2)}`;
    for (let i = 1; i < leftPts.length; i++) {
      d += ` L ${leftPts[i].x.toFixed(2)} ${leftPts[i].y.toFixed(2)}`;
    }
    for (let i = rightPts.length - 1; i >= 0; i--) {
      d += ` L ${rightPts[i].x.toFixed(2)} ${rightPts[i].y.toFixed(2)}`;
    }
    return `${d} Z`;
  };

  const bodyPath = buildRibbonPath(0, 1);
  // Bright sunlit lime highlight band shifted slightly upper-left along body
  const highlightPath = buildRibbonPath(-0.26, 0.34);
  // Deep forest-emerald ventral shadow band along lower-right edge
  const bellyShadowPath = buildRibbonPath(0.55, 0.38);

  // Place natural mottled emerald-green leopard spots along the snake body
  const spots: SnakeSpot[] = [];
  const spotSpacing = Math.max(2.6, maxHalfW * 1.95);
  const lateralPattern = [-0.36, 0.24, -0.1, 0.36, -0.32, 0.14];
  let nextDist = spotSpacing * 0.85;
  let patternIdx = 0;

  for (let i = 1; i < frames.length - 2; i++) {
    const f = frames[i];
    if (f.t > 0.89) break;
    if (cumLen[i] >= nextDist) {
      const lat = lateralPattern[patternIdx % lateralPattern.length];
      const rx = Math.max(0.32, f.w * (0.44 + (patternIdx % 3 === 0 ? 0.1 : 0)));
      const ry = Math.max(0.24, f.w * 0.32);
      spots.push({
        x: f.pt.x + f.nx * (f.w * lat),
        y: f.pt.y + f.ny * (f.w * lat),
        rx,
        ry,
        angle: f.angle,
        isDark: patternIdx % 4 !== 2,
      });
      // Add an occasional companion small dot on opposite side for rich dappled texture (on thicker sections)
      if (f.w > 1.35 && patternIdx % 2 === 0) {
        const oppLat = lat > 0 ? -0.4 : 0.4;
        spots.push({
          x: f.pt.x + f.nx * (f.w * oppLat) + f.tx * (f.w * 0.35),
          y: f.pt.y + f.ny * (f.w * oppLat) + f.ty * (f.w * 0.35),
          rx: Math.max(0.25, f.w * 0.26),
          ry: Math.max(0.2, f.w * 0.22),
          angle: f.angle,
          isDark: true,
        });
      }
      patternIdx++;
      nextDist = cumLen[i] + spotSpacing * (0.8 + (1 - f.t) * 0.32);
    }
  }

  return { bodyPath, highlightPath, bellyShadowPath, spots };
}

/** Expressive 3/4 Side-Profile Cartoon Snake Head matching the photo's exact snake face */
const SnakeHeadSvg: React.FC<{
  x: number;
  y: number;
  facing: 'left' | 'right';
  tilt: number;
  scale: number;
  uid: number;
}> = ({ x, y, facing, tilt, scale, uid }) => {
  const sx = facing === 'left' ? -scale : scale;
  const headGradId = `snl-head-grad-${uid}`;
  const chinGradId = `snl-chin-grad-${uid}`;

  return (
    <g transform={`translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${tilt}) scale(${sx}, ${scale})`}>
      <defs>
        <radialGradient id={headGradId} cx="42%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#9cff2e" />
          <stop offset="48%" stopColor="#2ed63e" />
          <stop offset="88%" stopColor="#169c34" />
          <stop offset="100%" stopColor="#0f6c25" />
        </radialGradient>
        <linearGradient id={chinGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#d9ff80" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#4ade80" stopOpacity="0.35" />
        </linearGradient>
      </defs>

      {/* Forked Pink-Red Tongue curving gracefully from front of smiling mouth */}
      <path
        d="M 3.25 0.55 Q 4.4 0.9 5.25 1.48 M 5.25 1.48 L 6.08 1.32 M 5.25 1.48 L 5.65 2.16"
        fill="none"
        stroke="#e11d48"
        strokeWidth="0.42"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 3.35 0.52 Q 4.35 0.86 5.15 1.42"
        fill="none"
        stroke="#fda4af"
        strokeWidth="0.14"
        strokeLinecap="round"
      />

      {/* Far Bulging Cartoon Eye peeking up over snout bridge */}
      <g>
        <ellipse
          cx="1.52"
          cy="-1.58"
          rx="1.02"
          ry="1.05"
          fill="#26c43a"
          stroke="#0b511e"
          strokeWidth="0.34"
        />
        <ellipse
          cx="1.66"
          cy="-1.55"
          rx="0.72"
          ry="0.82"
          fill="#ffffff"
          stroke="#0d5922"
          strokeWidth="0.22"
        />
        <ellipse cx="1.88" cy="-1.46" rx="0.36" ry="0.46" fill="#090d16" />
        <circle cx="1.68" cy="-1.75" r="0.16" fill="#ffffff" />
      </g>

      {/* Main 3D Rounded Cartoon Snake Head & Snout */}
      <path
        d="M -2.35 -0.35 C -2.15 -1.45 -1.1 -2.1 0.15 -1.85 C 1.1 -1.65 1.65 -1.02 2.45 -0.78 C 3.45 -0.48 4.15 0.02 3.92 0.72 C 3.7 1.32 2.45 1.56 1.1 1.55 C -0.45 1.54 -1.65 1.42 -2.25 0.78 C -2.5 0.45 -2.45 0.05 -2.35 -0.35 Z"
        fill={`url(#${headGradId})`}
        stroke="#0b511e"
        strokeWidth="0.4"
        strokeLinejoin="round"
      />

      {/* Soft Pale Lime-Yellow Lower Jaw / Cheek Highlight */}
      <path
        d="M 3.55 0.68 C 2.9 1.24 1.6 1.38 0.3 1.34 C -0.75 1.3 -1.45 1.05 -1.85 0.65 C -0.8 0.95 1.15 1.02 2.75 0.68 Z"
        fill={`url(#${chinGradId})`}
      />

      {/* Glossy Nose Bridge Highlight */}
      <ellipse
        cx="2.45"
        cy="-0.36"
        rx="0.86"
        ry="0.28"
        transform="rotate(14 2.45 -0.36)"
        fill="#d9ff70"
        opacity="0.75"
      />

      {/* Cute Curved Smiling Mouth Line */}
      <path
        d="M 3.74 0.56 C 2.7 0.92 1.4 0.95 0.42 0.68"
        fill="none"
        stroke="#0b4e1d"
        strokeWidth="0.3"
        strokeLinecap="round"
      />
      {/* Tiny Smile Dimple */}
      <path
        d="M 0.5 0.54 Q 0.32 0.68 0.46 0.84"
        fill="none"
        stroke="#0b4e1d"
        strokeWidth="0.24"
        strokeLinecap="round"
      />

      {/* Cute Dark Nostril Dot */}
      <ellipse
        cx="3.12"
        cy="-0.06"
        rx="0.21"
        ry="0.14"
        transform="rotate(-18 3.12 -0.06)"
        fill="#0b4a1b"
      />

      {/* Subtle Dark-Green Cheek Spot linking head into spotted body */}
      <ellipse
        cx="-1.32"
        cy="0.05"
        rx="0.52"
        ry="0.34"
        transform="rotate(-15 -1.32 0.05)"
        fill="#136c2c"
        opacity="0.62"
      />

      {/* Near Prominent Bulging Cartoon Eye */}
      <g>
        {/* Green upper eye ridge socket */}
        <path
          d="M -0.85 -1.18 C -0.72 -2.32 0.95 -2.42 1.25 -1.22"
          fill="#2bd43d"
          stroke="#0b511e"
          strokeWidth="0.34"
          strokeLinecap="round"
        />
        {/* Crisp white glossy eyeball */}
        <ellipse
          cx="0.24"
          cy="-1.24"
          rx="0.88"
          ry="0.98"
          fill="#ffffff"
          stroke="#0d5922"
          strokeWidth="0.24"
        />
        {/* Subtle top-eyelid shadow inside eyeball */}
        <path
          d="M -0.54 -1.62 Q 0.25 -2.1 1.02 -1.56"
          fill="none"
          stroke="#86efac"
          strokeWidth="0.22"
          strokeLinecap="round"
          opacity="0.7"
        />
        {/* Expressive glossy dark pupil */}
        <ellipse cx="0.52" cy="-1.16" rx="0.45" ry="0.54" fill="#090d16" />
        {/* Primary & secondary bright catchlights */}
        <circle cx="0.32" cy="-1.48" r="0.21" fill="#ffffff" />
        <circle cx="0.68" cy="-0.94" r="0.09" fill="#ffffff" opacity="0.88" />
      </g>
    </g>
  );
};

/** 3D Pink & Gold Gift Box SVG matching bottom bar of reference screenshot */
const GiftBoxSvg: React.FC = () => (
  <svg viewBox="0 0 44 44" className="w-7 h-7 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]" aria-hidden="true">
    {/* Bow loops */}
    <path
      d="M22 14 C16 5 9 8 13 14 C15 16 20 15 22 14 Z"
      fill="#fde047"
      stroke="#ca8a04"
      strokeWidth="1.2"
    />
    <path
      d="M22 14 C28 5 35 8 31 14 C29 16 24 15 22 14 Z"
      fill="#facc15"
      stroke="#ca8a04"
      strokeWidth="1.2"
    />
    <circle cx="22" cy="14" r="2.6" fill="#fef08a" stroke="#ca8a04" strokeWidth="1" />
    {/* Lid */}
    <rect x="6" y="14" width="32" height="7.5" rx="2.5" fill="#ff3b9a" stroke="#9d174d" strokeWidth="1.2" />
    <rect x="7.5" y="15.2" width="29" height="2" rx="1" fill="rgba(255,255,255,0.35)" />
    {/* Box Body */}
    <rect x="8.5" y="21.5" width="27" height="17.5" rx="2.5" fill="#ec1d84" stroke="#831843" strokeWidth="1.2" />
    {/* Vertical Gold Ribbon */}
    <rect x="19" y="14" width="6" height="25" fill="#facc15" stroke="#b45309" strokeWidth="0.9" />
    <rect x="20.2" y="15" width="1.6" height="23" fill="#fef9c3" opacity="0.65" />
    {/* Horizontal Gold Ribbon */}
    <rect x="8.5" y="28" width="27" height="4.2" fill="#facc15" stroke="#b45309" strokeWidth="0.8" />
  </svg>
);

export const SnakesLaddersBoard: React.FC<SnakesLaddersBoardProps> = ({
  seats,
  movableTokenKeys,
  canHumanPick,
  onSelectToken,
  onGiftClick,
  boardEffect,
}) => {
  const cells = useMemo(() => getBoardCellsInRenderOrder(), []);

  // Active on-board tokens (pos 1..100) grouped by square, and unentered staging tokens (pos === 0) for the bottom dock
  const { boardGroups, stagedByColor } = useMemo(() => {
    const groups = new Map<number, SnakeToken[]>();
    const staged = new Map<SnakeColor, SnakeToken[]>();

    for (const seat of seats) {
      for (const token of seat.tokens) {
        if (token.pos === 0) {
          const arr = staged.get(token.color) || [];
          arr.push(token);
          staged.set(token.color, arr);
        } else {
          const arr = groups.get(token.pos) || [];
          arr.push(token);
          groups.set(token.pos, arr);
        }
      }
    }

    return {
      boardGroups: Array.from(groups.entries()).map(([sq, tokens]) => ({ sq, tokens })),
      stagedByColor: staged,
    };
  }, [seats]);

  // Exact 5 ladders geometry matching photo anchors and dense metallic royal-blue rungs
  const ladderGeom = useMemo(() => {
    return LADDERS.map((ladder, idx) => {
      const a = { x: ladder.fromAnchor[0], y: ladder.fromAnchor[1] };
      const b = { x: ladder.toAnchor[0], y: ladder.toAnchor[1] };
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const halfW = ladder.halfWidth ?? 2.3;
      const nx = (-dy / len) * halfW;
      const ny = (dx / len) * halfW;

      // Leave crisp rail end stubs past first/last rungs just like the photo
      const endStub = Math.min(2.1, len * 0.06);
      const usableLen = Math.max(4, len - endStub * 2);
      const rungCount = Math.max(5, Math.round(usableLen / 3.85));
      const rungs: { x1: number; y1: number; x2: number; y2: number }[] = [];
      for (let i = 0; i <= rungCount; i++) {
        const dist = endStub + (usableLen * i) / rungCount;
        const t = dist / len;
        const cx = a.x + dx * t;
        const cy = a.y + dy * t;
        rungs.push({
          x1: cx - nx,
          y1: cy - ny,
          x2: cx + nx,
          y2: cy + ny,
        });
      }
      return {
        id: idx,
        rail1: { x1: a.x - nx, y1: a.y - ny, x2: b.x - nx, y2: b.y - ny },
        rail2: { x1: a.x + nx, y1: a.y + ny, x2: b.x + nx, y2: b.y + ny },
        rungs,
      };
    });
  }, []);

  // Exact 5 tapered 3D cartoon snakes matching the photo
  const snakeGeom = useMemo(() => {
    return SNAKES.map((snake, idx) => {
      const { bodyPath, highlightPath, bellyShadowPath, spots } = buildTaperedSnakeGeometry(
        snake.waypoints,
        snake.maxHalfWidth
      );
      return {
        id: idx,
        headX: snake.headPos[0],
        headY: snake.headPos[1],
        facing: snake.facing,
        headTilt: snake.headTilt,
        headScale: snake.headScale,
        bodyPath,
        highlightPath,
        bellyShadowPath,
        spots,
      };
    });
  }, []);

  const leftDockColors: SnakeColor[] = ['yellow', 'red'];
  const rightDockColors: SnakeColor[] = ['blue', 'purple'];

  const renderDockColor = (color: SnakeColor) => {
    const tokens = stagedByColor.get(color);
    if (!tokens || tokens.length === 0) return null;
    const movableToken = tokens.find((t) => movableTokenKeys.has(`${t.color}-${t.id}`));
    const isClickable = canHumanPick && Boolean(movableToken);

    return (
      <button
        key={`dock-${color}`}
        type="button"
        disabled={!isClickable}
        onClick={() => {
          if (isClickable && movableToken) {
            onSelectToken(movableToken.color, movableToken.id);
          }
        }}
        aria-label={isClickable ? `Bring ${color} pawn onto board` : `${color} pawns ready`}
        className={`relative flex items-center justify-center rounded-full px-1 py-0.5 transition-transform duration-150 ${
          isClickable
            ? 'cursor-pointer scale-110 z-30 hover:scale-120 active:scale-95'
            : 'pointer-events-none opacity-90'
        }`}
      >
        {isClickable && (
          <span className="absolute -inset-1 rounded-full bg-amber-300/35 border-2 border-white shadow-[0_0_12px_rgba(253,224,71,0.95)] animate-pulse" />
        )}
        <SnakePawnSvg
          color={color}
          size={24}
          highlight={isClickable}
          countBadge={tokens.length > 1 ? tokens.length : undefined}
          uid={`dock-${color}`}
        />
      </button>
    );
  };

  return (
    <div className="relative w-[min(100cqw,calc(100cqh*0.98),430px)] mx-auto shrink-0 rounded-[18px] p-[4px] bg-gradient-to-b from-[#13329c] via-[#0b1f6e] to-[#08154f] border border-[#3a6dff]/60 shadow-[0_14px_38px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(147,197,253,0.4)] select-none flex flex-col">
      {/* User-supplied 10 x 10 playing board; transparent cells preserve exact token coordinates. */}
      <div className="relative w-full aspect-square rounded-[10px] overflow-hidden bg-[#0a174d] p-[2px]">
        <img
          src="/assets/snakes-ladders/snakes-board-250.jpg"
          alt="Snakes and Ladders board"
          draggable={false}
          className="pointer-events-none absolute inset-[2px] z-0 h-[calc(100%-4px)] w-[calc(100%-4px)] rounded-[8px] object-fill select-none"
        />
        <div
          aria-hidden="true"
          className="grid w-full h-full gap-[1.5px] opacity-0 pointer-events-none"

          style={{
            gridTemplateColumns: 'repeat(10, minmax(0, 1fr))',
            gridTemplateRows: 'repeat(10, minmax(0, 1fr))',
          }}
        >
          {cells.map(({ sq }) => {
            const isStart = sq === 1;
            const isFinish = sq === SNAKE_HOME_POS;
            return (
              <div
                key={sq}
                className="relative rounded-[5px] flex items-start justify-end p-[2px] sm:p-[3px] bg-white border border-[#14276d]/85 shadow-[inset_0_-1px_1.5px_rgba(15,23,42,0.1)]"
              >
                {isStart ? (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="w-[74%] h-[74%] rounded-full bg-gradient-to-b from-[#3464e8] to-[#1a3aa8] flex items-center justify-center shadow-[0_1.5px_3px_rgba(0,0,0,0.35)]">
                      <svg viewBox="0 0 20 20" className="w-[66%] h-[66%]" aria-hidden="true">
                        <path
                          d="M4 10 H15 M11 5.5 L15.5 10 L11 14.5"
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  </div>
                ) : (
                  <span
                    className={`font-extrabold leading-none tabular-nums select-none ${
                      isFinish
                        ? 'text-[9.5px] sm:text-[11px] text-[#7c2ae8]'
                        : 'text-[9.5px] sm:text-[11px] text-[#070d1f]'
                    }`}
                  >
                    {sq}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* SVG Overlay: Exact 3D Metallic Blue Ladders + Tapered Spotted Cartoon Green Snakes */}
        <svg
          viewBox="0 0 100 100"
          className="hidden pointer-events-none absolute inset-[2px] w-[calc(100%-4px)] h-[calc(100%-4px)] z-10 overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <filter id="snl-shadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0.35" dy="0.65" stdDeviation="0.5" floodColor="#020617" floodOpacity="0.4" />
            </filter>
            <linearGradient id="snake-body-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7cf51d" />
              <stop offset="45%" stopColor="#26ce3f" />
              <stop offset="100%" stopColor="#148630" />
            </linearGradient>
          </defs>

          {/* 1. Ladders (underneath snakes, matching photo z-order) */}
          <g filter="url(#snl-shadow)">
            {ladderGeom.map((l) => (
              <g key={`ladder-${l.id}`}>
                {/* Dense metallic rungs */}
                {l.rungs.map((rg, rIdx) => (
                  <g key={rIdx}>
                    <line
                      x1={rg.x1}
                      y1={rg.y1}
                      x2={rg.x2}
                      y2={rg.y2}
                      stroke="#08174f"
                      strokeWidth="1.05"
                      strokeLinecap="round"
                    />
                    <line
                      x1={rg.x1}
                      y1={rg.y1}
                      x2={rg.x2}
                      y2={rg.y2}
                      stroke="#4f8ef7"
                      strokeWidth="0.56"
                      strokeLinecap="round"
                    />
                    <line
                      x1={rg.x1}
                      y1={rg.y1}
                      x2={rg.x2}
                      y2={rg.y2}
                      stroke="#dbeafe"
                      strokeWidth="0.18"
                      strokeLinecap="round"
                    />
                  </g>
                ))}
                {/* Left & Right 3D Rails */}
                {[l.rail1, l.rail2].map((rail, rIdx) => (
                  <g key={rIdx}>
                    <line
                      x1={rail.x1}
                      y1={rail.y1}
                      x2={rail.x2}
                      y2={rail.y2}
                      stroke="#07164a"
                      strokeWidth="1.38"
                      strokeLinecap="round"
                    />
                    <line
                      x1={rail.x1}
                      y1={rail.y1}
                      x2={rail.x2}
                      y2={rail.y2}
                      stroke="#2a5de0"
                      strokeWidth="0.82"
                      strokeLinecap="round"
                    />
                    <line
                      x1={rail.x1}
                      y1={rail.y1}
                      x2={rail.x2}
                      y2={rail.y2}
                      stroke="#bfdbfe"
                      strokeWidth="0.28"
                      strokeLinecap="round"
                    />
                  </g>
                ))}
              </g>
            ))}
          </g>

          {/* 2. Tapered 3D Spotted Cartoon Snakes + Photo-Faithful 3/4 Heads */}
          <g filter="url(#snl-shadow)">
            {snakeGeom.map((s) => (
              <g key={`snake-${s.id}`}>
                {/* Main tapered green body with dark-green outline */}
                <path
                  d={s.bodyPath}
                  fill="url(#snake-body-grad)"
                  stroke="#0b541e"
                  strokeWidth="0.48"
                  strokeLinejoin="round"
                />
                {/* Deep emerald underside shadow ribbon for 3D cylindrical volume */}
                <path d={s.bellyShadowPath} fill="#0c6b27" opacity="0.48" />
                {/* Bright sunlit lime-yellow dorsal gloss ridge */}
                <path d={s.highlightPath} fill="#b8ff42" opacity="0.62" />
                {/* Natural dappled dark-emerald leopard spots aligned along curve */}
                {s.spots.map((sp, spIdx) => (
                  <ellipse
                    key={spIdx}
                    cx={sp.x}
                    cy={sp.y}
                    rx={sp.rx}
                    ry={sp.ry}
                    transform={`rotate(${sp.angle.toFixed(1)} ${sp.x.toFixed(2)} ${sp.y.toFixed(2)})`}
                    fill={sp.isDark ? '#116d2b' : '#4ade80'}
                    opacity={sp.isDark ? '0.68' : '0.45'}
                  />
                ))}
                {/* Expressive 3/4 Side-Profile Cartoon Snake Head */}
                <SnakeHeadSvg
                  x={s.headX}
                  y={s.headY}
                  facing={s.facing}
                  tilt={s.headTilt}
                  scale={s.headScale}
                  uid={s.id}
                />
              </g>
            ))}
          </g>
        </svg>

        {/* Active Board Pawns Layer (squares 1..100, aligned to inset-[2px] board image) */}
        <div className="pointer-events-none absolute inset-[2px] z-20">
          {boardGroups.map((group) => {
            const center = getSquareCenterPct(group.sq);

            const byColor = new Map<SnakeColor, SnakeToken[]>();
            for (const token of group.tokens) {
              const arr = byColor.get(token.color) || [];
              arr.push(token);
              byColor.set(token.color, arr);
            }
            const colorsPresent = Array.from(byColor.keys());
            const slots: { left: number; top: number; w: number; h: number }[] =
              colorsPresent.length === 1
                ? [{ left: 50, top: 52, w: 62, h: 78 }]
                : colorsPresent.length === 2
                ? [
                    { left: 28, top: 52, w: 46, h: 60 },
                    { left: 72, top: 52, w: 46, h: 60 },
                  ]
                : colorsPresent.length === 3
                ? [
                    { left: 50, top: 30, w: 42, h: 52 },
                    { left: 28, top: 70, w: 42, h: 52 },
                    { left: 72, top: 70, w: 42, h: 52 },
                  ]
                : [
                    { left: 28, top: 30, w: 40, h: 50 },
                    { left: 72, top: 30, w: 40, h: 50 },
                    { left: 28, top: 70, w: 40, h: 50 },
                    { left: 72, top: 70, w: 40, h: 50 },
                  ];

            return (
              <div
                key={`sq-${group.sq}`}
                style={{
                  left: `${center.x - 5}%`,
                  top: `${center.y - 5}%`,
                  width: '10%',
                  height: '10%',
                }}
                className="absolute transition-[left,top] duration-150"
              >
                {colorsPresent.map((color, idx) => {
                  const tokensOfColor = byColor.get(color) || [];
                  const movableToken = tokensOfColor.find((t) =>
                    movableTokenKeys.has(`${t.color}-${t.id}`)
                  );
                  const isClickable = canHumanPick && Boolean(movableToken);
                  const slot = slots[idx % slots.length];

                  return (
                    <button
                      key={`${color}-${group.sq}`}
                      type="button"
                      disabled={!isClickable}
                      onClick={() => {
                        if (isClickable && movableToken) {
                          onSelectToken(movableToken.color, movableToken.id);
                        }
                      }}
                      aria-label={
                        isClickable
                          ? `Move ${color} pawn from square ${group.sq}`
                          : `${color} pawn at square ${group.sq}`
                      }
                      style={{
                        left: `${slot.left}%`,
                        top: `${slot.top}%`,
                        width: `${slot.w}%`,
                        height: `${slot.h}%`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center transition-transform duration-150 ${
                        isClickable
                          ? 'pointer-events-auto cursor-pointer z-40 hover:scale-110 active:scale-95'
                          : 'pointer-events-none z-20'
                      }`}
                    >
                      {isClickable && (
                        <span className="absolute -inset-1.5 rounded-full bg-amber-300/30 border-2 border-white shadow-[0_0_12px_rgba(253,224,71,0.95)] animate-pulse" />
                      )}
                      <SnakePawnSvg
                        color={color}
                        fluid
                        highlight={isClickable}
                        countBadge={tokensOfColor.length > 1 ? tokensOfColor.length : undefined}
                        uid={`${group.sq}-${color}`}
                      />
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Floating Board Effect Popups (LADDER!, SNAKE!, CUT!, HOME +100!) */}
        {boardEffect && (() => {
          const c = getSquareCenterPct(boardEffect.sq);
          const badgeCls =
            boardEffect.kind === 'ladder'
              ? 'bg-emerald-600 border-lime-200 text-white'
              : boardEffect.kind === 'snake'
              ? 'bg-rose-600 border-amber-200 text-white'
              : boardEffect.kind === 'home'
              ? 'bg-amber-400 border-white text-amber-950'
              : 'bg-red-600 border-amber-200 text-white';

          return (
            <div
              key={boardEffect.id}
              style={{ left: `${c.x}%`, top: `${c.y}%` }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-50 flex flex-col items-center"
            >
              <span className="w-11 h-11 rounded-full bg-amber-400/60 border-2 border-white animate-ping" />
              <span
                className={`absolute -top-5 px-2.5 py-0.5 rounded-full border text-[9.5px] font-black whitespace-nowrap shadow-lg uppercase tracking-wide ${badgeCls}`}
              >
                {boardEffect.label}
              </span>
            </div>
          );
        })()}
      </div>

      {/* Bottom Royal-Blue Gift Tray & Off-Board Pawn Staging Dock */}
      <div className="mt-1 h-[36px] w-full rounded-b-[12px] rounded-t-[6px] bg-gradient-to-b from-[#1335a6] to-[#0a1d6e] border-t border-[#3b6eff]/50 px-2.5 grid grid-cols-3 items-center">
        {/* Left staging dock (Yellow & Red off-board pawns) */}
        <div className="flex items-center justify-start gap-2 min-w-0">
          {leftDockColors.map((color) => renderDockColor(color))}
        </div>

        {/* Center Pink & Gold Gift Box */}
        <button
          type="button"
          onClick={onGiftClick}
          aria-label="View prize pool and bonus rewards"
          className="mx-auto flex items-center justify-center cursor-pointer active:scale-95 transition"
        >
          <GiftBoxSvg />
        </button>

        {/* Right staging dock (Blue & Purple off-board pawns) */}
        <div className="flex items-center justify-end gap-2 min-w-0">
          {rightDockColors.map((color) => renderDockColor(color))}
        </div>
      </div>
    </div>
  );
};
