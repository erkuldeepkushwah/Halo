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

/** 3D Glossy Pawn SVG matching Ludo & Snakes-Ladders reference tokens (Yellow, Red, Blue, Purple) */
export const SnakePawnSvg: React.FC<{
  color: SnakeColor;
  size?: number;
  highlight?: boolean;
  countBadge?: number;
  uid?: string;
}> = ({ color, size = 24, highlight = false, countBadge, uid = '0' }) => {
  const p = SNAKE_COLOR_THEME[color];
  const gradId = `spawn-${color}-${uid}`;

  return (
    <div
      className={`relative inline-flex items-center justify-center transition-transform duration-150 ${
        highlight ? 'scale-115' : ''
      }`}
      style={{ width: size, height: size * 1.24 }}
    >
      {highlight && (
        <span className="absolute -bottom-0.5 w-[94%] h-[38%] rounded-full border-2 border-white bg-amber-300/65 animate-ping pointer-events-none" />
      )}
      <svg
        viewBox="0 0 36 45"
        className="w-full h-full drop-shadow-[0_2.5px_2.5px_rgba(0,0,0,0.55)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={gradId} cx="34%" cy="26%" r="72%">
            <stop offset="0%" stopColor={p.light} />
            <stop offset="48%" stopColor={p.mid} />
            <stop offset="100%" stopColor={p.dark} />
          </radialGradient>
        </defs>
        <ellipse cx="18" cy="41.5" rx="12" ry="3.1" fill="rgba(0,0,0,0.4)" />
        <path
          d="M18 3.5 C11.4 3.5 7.4 8.6 7.4 14.5 C7.4 18.8 10 22.3 11.4 25.5 L7.6 36.2 C6.8 38.6 9.2 40.4 18 40.4 C26.8 40.4 29.2 38.6 28.4 36.2 L24.6 25.5 C26 22.3 28.6 18.8 28.6 14.5 C28.6 8.6 24.6 3.5 18 3.5 Z"
          fill={`url(#${gradId})`}
          stroke={highlight ? '#ffffff' : p.rim}
          strokeWidth={highlight ? '2.4' : '1.3'}
        />
        <ellipse cx="18" cy="24.5" rx="6.4" ry="1.6" fill="rgba(255,255,255,0.48)" />
        <ellipse
          cx="13.8"
          cy="11"
          rx="3.1"
          ry="4.3"
          transform="rotate(-18 13.8 11)"
          fill="rgba(255,255,255,0.75)"
        />
        <path
          d="M10.4 37 Q18 39.2 25.6 37"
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

/** Build smooth SVG cubic/quadratic spline through head -> intermediate points -> tail */
function buildSnakePathPoints(
  head: { x: number; y: number },
  tail: { x: number; y: number },
  offsets: [number, number][]
): { d: string; spots: { x: number; y: number; r: number }[]; headAngle: number } {
  const n = offsets.length;
  const pts: { x: number; y: number }[] = [head];
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / (n + 1);
    const bx = head.x + (tail.x - head.x) * t;
    const by = head.y + (tail.y - head.y) * t;
    pts.push({ x: bx + offsets[i][0], y: by + offsets[i][1] });
  }
  pts.push(tail);

  // Catmull-Rom-like smooth quadratic midpoint chain
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  if (pts.length === 2) {
    d += ` L ${pts[1].x.toFixed(2)} ${pts[1].y.toFixed(2)}`;
  } else {
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      const my = (pts[i].y + pts[i + 1].y) / 2;
      d += ` Q ${pts[i].x.toFixed(2)} ${pts[i].y.toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`;
    }
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    d += ` Q ${prev.x.toFixed(2)} ${prev.y.toFixed(2)} ${last.x.toFixed(2)} ${last.y.toFixed(2)}`;
  }

  // Sample spots along segments
  const spots: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const steps = i === 0 ? 1 : 2;
    for (let s = 1; s <= steps; s++) {
      const f = s / (steps + 1);
      const progress = (i + f) / (pts.length - 1);
      if (progress > 0.12 && progress < 0.88) {
        spots.push({
          x: a.x + (b.x - a.x) * f,
          y: a.y + (b.y - a.y) * f,
          r: Math.max(0.65, 1.35 - progress * 0.65),
        });
      }
    }
  }

  const dx = pts[1].x - head.x;
  const dy = pts[1].y - head.y;
  const headAngle = (Math.atan2(dy, dx) * 180) / Math.PI + 180;
  return { d, spots, headAngle };
}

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

  // Group tokens placed on squares 1..100, and collect off-board (pos === 0) tokens on square 1 start area
  const tokenGroups = useMemo(() => {
    const groups = new Map<
      number,
      {
        sq: number;
        items: { token: SnakeToken; isAtStartStaging: boolean }[];
      }
    >();

    for (const seat of seats) {
      for (const token of seat.tokens) {
        const displaySq = token.pos === 0 ? 1 : token.pos;
        let group = groups.get(displaySq);
        if (!group) {
          group = { sq: displaySq, items: [] };
          groups.set(displaySq, group);
        }
        group.items.push({ token, isAtStartStaging: token.pos === 0 });
      }
    }

    return Array.from(groups.values());
  }, [seats]);

  // Precompute ladder SVG geometry
  const ladderGeom = useMemo(() => {
    return LADDERS.map((ladder, idx) => {
      const a = getSquareCenterPct(ladder.from);
      const b = getSquareCenterPct(ladder.to);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      // Perpendicular half-width of ladder rails
      const halfW = 2.4;
      const nx = (-dy / len) * halfW;
      const ny = (dx / len) * halfW;
      const rungCount = Math.max(4, Math.round(len / 4.8));
      const rungs: { x1: number; y1: number; x2: number; y2: number }[] = [];
      for (let i = 1; i < rungCount; i++) {
        const t = i / rungCount;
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

  // Precompute curvy cartoon snakes SVG geometry
  const snakeGeom = useMemo(() => {
    return SNAKES.map((snake, idx) => {
      const head = getSquareCenterPct(snake.head);
      const tail = getSquareCenterPct(snake.tail);
      const { d, spots, headAngle } = buildSnakePathPoints(head, tail, snake.curveOffsets);
      const isGiant = snake.head - snake.tail > 50;
      return {
        id: idx,
        head,
        tail,
        d,
        spots,
        headAngle,
        bodyWidth: isGiant ? 4.3 : 3.2,
      };
    });
  }, []);

  return (
    <div className="relative w-[min(100cqw,calc(100cqh*0.9),406px)] mx-auto shrink-0 rounded-[18px] p-[6px] bg-gradient-to-b from-[#13329c] via-[#0b1f6e] to-[#08154f] border border-[#3a6dff]/60 shadow-[0_14px_38px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(147,197,253,0.4)] select-none flex flex-col">
      {/* 10 x 10 Square Board Area */}
      <div className="relative w-full aspect-square rounded-[10px] overflow-hidden bg-[#0c1b59] p-[2px]">
        <div
          className="grid w-full h-full gap-[1.5px]"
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
                className={`relative rounded-[5px] flex items-start justify-end p-[2px] sm:p-[3px] border ${
                  isFinish
                    ? 'bg-gradient-to-br from-[#fff9db] via-white to-[#f3e8ff] border-[#a855f7]/70 shadow-[inset_0_0_6px_rgba(168,85,247,0.3)]'
                    : 'bg-white border-[#1b2e73]/85 shadow-[inset_0_-1px_1.5px_rgba(15,23,42,0.12)]'
                }`}
              >
                {isStart ? (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="w-[74%] h-[74%] rounded-full bg-gradient-to-b from-[#3464e8] to-[#1a3aa8] flex items-center justify-center shadow-[0_1.5px_3px_rgba(0,0,0,0.35)]">
                      <svg viewBox="0 0 20 20" className="w-[65%] h-[65%]" aria-hidden="true">
                        <path
                          d="M4 10 H15 M11 5.5 L15.5 10 L11 14.5"
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="2.4"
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
                        ? 'text-[9.5px] sm:text-[11px] text-[#7c3aed]'
                        : 'text-[9.5px] sm:text-[11px] text-[#0b132b]'
                    }`}
                  >
                    {sq}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* SVG Overlay: 3D Metallic Blue Ladders + Vivid Spotted Cartoon Green Snakes */}
        <svg
          viewBox="0 0 100 100"
          className="pointer-events-none absolute inset-[2px] w-[calc(100%-4px)] h-[calc(100%-4px)] z-10 overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <filter id="snl-shadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0.4" dy="0.7" stdDeviation="0.55" floodColor="#020617" floodOpacity="0.42" />
            </filter>
            <linearGradient id="snake-body-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6cf21d" />
              <stop offset="50%" stopColor="#22c55e" />
              <stop offset="100%" stopColor="#15803d" />
            </linearGradient>
          </defs>

          {/* 1. Ladders */}
          <g filter="url(#snl-shadow)">
            {ladderGeom.map((l) => (
              <g key={`ladder-${l.id}`}>
                {/* Rungs dark outline + blue fill + top specular highlight */}
                {l.rungs.map((rg, rIdx) => (
                  <g key={rIdx}>
                    <line
                      x1={rg.x1}
                      y1={rg.y1}
                      x2={rg.x2}
                      y2={rg.y2}
                      stroke="#0b1b59"
                      strokeWidth="1.25"
                      strokeLinecap="round"
                    />
                    <line
                      x1={rg.x1}
                      y1={rg.y1}
                      x2={rg.x2}
                      y2={rg.y2}
                      stroke="#60a5fa"
                      strokeWidth="0.65"
                      strokeLinecap="round"
                    />
                  </g>
                ))}
                {/* Left & Right Rails */}
                {[l.rail1, l.rail2].map((rail, rIdx) => (
                  <g key={rIdx}>
                    <line
                      x1={rail.x1}
                      y1={rail.y1}
                      x2={rail.x2}
                      y2={rail.y2}
                      stroke="#0a1954"
                      strokeWidth="1.55"
                      strokeLinecap="round"
                    />
                    <line
                      x1={rail.x1}
                      y1={rail.y1}
                      x2={rail.x2}
                      y2={rail.y2}
                      stroke="#3b82f6"
                      strokeWidth="0.9"
                      strokeLinecap="round"
                    />
                    <line
                      x1={rail.x1}
                      y1={rail.y1}
                      x2={rail.x2}
                      y2={rail.y2}
                      stroke="#bfdbfe"
                      strokeWidth="0.32"
                      strokeLinecap="round"
                    />
                  </g>
                ))}
              </g>
            ))}
          </g>

          {/* 2. Cartoon Green Snakes */}
          <g filter="url(#snl-shadow)">
            {snakeGeom.map((s) => (
              <g key={`snake-${s.id}`}>
                {/* Outer dark-green outline */}
                <path
                  d={s.d}
                  fill="none"
                  stroke="#0d5922"
                  strokeWidth={s.bodyWidth + 0.9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Main bright lime-emerald body */}
                <path
                  d={s.d}
                  fill="none"
                  stroke="url(#snake-body-grad)"
                  strokeWidth={s.bodyWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Gloss highlight ridge */}
                <path
                  d={s.d}
                  fill="none"
                  stroke="#bef264"
                  strokeWidth={s.bodyWidth * 0.28}
                  strokeLinecap="round"
                  opacity="0.7"
                />
                {/* Dark green spots along the snake body */}
                {s.spots.map((sp, spIdx) => (
                  <circle
                    key={spIdx}
                    cx={sp.x}
                    cy={sp.y}
                    r={sp.r}
                    fill="#14532d"
                    opacity="0.72"
                  />
                ))}

                {/* Expressive Cartoon Snake Head */}
                <g transform={`translate(${s.head.x}, ${s.head.y}) rotate(${s.headAngle - 90})`}>
                  {/* Forked pink-red tongue */}
                  <path
                    d="M0 -3.2 L0 -5.6 M0 -5.6 L-1.1 -6.8 M0 -5.6 L1.1 -6.8"
                    fill="none"
                    stroke="#f43f5e"
                    strokeWidth="0.55"
                    strokeLinecap="round"
                  />
                  {/* Rounded head */}
                  <ellipse
                    cx="0"
                    cy="0"
                    rx={s.bodyWidth * 0.85}
                    ry={s.bodyWidth * 0.95}
                    fill="#34d336"
                    stroke="#0d5922"
                    strokeWidth="0.55"
                  />
                  {/* Big Cartoon Eyes */}
                  <circle cx={-s.bodyWidth * 0.34} cy={-0.7} r={s.bodyWidth * 0.27} fill="#ffffff" stroke="#0d5922" strokeWidth="0.25" />
                  <circle cx={s.bodyWidth * 0.34} cy={-0.7} r={s.bodyWidth * 0.27} fill="#ffffff" stroke="#0d5922" strokeWidth="0.25" />
                  <circle cx={-s.bodyWidth * 0.34} cy={-0.9} r={s.bodyWidth * 0.14} fill="#1e1b4b" />
                  <circle cx={s.bodyWidth * 0.34} cy={-0.9} r={s.bodyWidth * 0.14} fill="#1e1b4b" />
                  {/* Cute nostrils */}
                  <circle cx="-0.55" cy="-2.2" r="0.22" fill="#0d5922" />
                  <circle cx="0.55" cy="-2.2" r="0.22" fill="#0d5922" />
                </g>
              </g>
            ))}
          </g>
        </svg>

        {/* Active Board Pawns Layer */}
        {tokenGroups.map((group) => {
          const center = getSquareCenterPct(group.sq);
          const count = group.items.length;

          // Group same-color tokens on the same cell so stacks look neat (and human can tap movable ones)
          const byColor = new Map<SnakeColor, SnakeToken[]>();
          for (const item of group.items) {
            const arr = byColor.get(item.token.color) || [];
            arr.push(item.token);
            byColor.set(item.token.color, arr);
          }
          const colorsPresent = Array.from(byColor.keys());
          const offsets: [number, number][] =
            colorsPresent.length === 1
              ? [[0, 0]]
              : colorsPresent.length === 2
              ? [
                  [-26, 4],
                  [26, -6],
                ]
              : colorsPresent.length === 3
              ? [
                  [-26, -16],
                  [26, -16],
                  [0, 18],
                ]
              : [
                  [-24, -18],
                  [24, -18],
                  [-24, 18],
                  [24, 18],
                ];

          return (
            <div
              key={`sq-${group.sq}`}
              style={{
                left: `${center.x}%`,
                top: `${center.y}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex items-center justify-center transition-all duration-150"
            >
              {colorsPresent.map((color, idx) => {
                const tokensOfColor = byColor.get(color) || [];
                const movableToken = tokensOfColor.find((t) =>
                  movableTokenKeys.has(`${t.color}-${t.id}`)
                );
                const isClickable = canHumanPick && Boolean(movableToken);
                const [ox, oy] = offsets[idx % offsets.length];
                const pawnSize = colorsPresent.length > 1 || count > 2 ? 19 : 24;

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
                      transform: `translate(${ox}%, ${oy}%)`,
                    }}
                    className={`relative flex items-center justify-center transition-transform duration-150 ${
                      isClickable
                        ? 'cursor-pointer z-40 hover:scale-115 active:scale-95'
                        : 'pointer-events-none z-20'
                    }`}
                  >
                    {isClickable && (
                      <span className="absolute -inset-2 rounded-full bg-amber-300/30 border-2 border-white shadow-[0_0_12px_rgba(253,224,71,0.95)] animate-pulse" />
                    )}
                    <SnakePawnSvg
                      color={color}
                      size={pawnSize}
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

      {/* Bottom Royal-Blue Gift Tray Bar inside Board Frame (matching reference screenshot) */}
      <button
        type="button"
        onClick={onGiftClick}
        aria-label="View prize pool and bonus rewards"
        className="mt-1 h-[36px] w-full rounded-b-[12px] rounded-t-[6px] bg-gradient-to-b from-[#1335a6] to-[#0a1d6e] border-t border-[#3b6eff]/50 flex items-center justify-center cursor-pointer active:scale-[0.99] transition"
      >
        <GiftBoxSvg />
      </button>
    </div>
  );
};
