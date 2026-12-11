import React, { useMemo } from 'react';
import {
  COLOR_THEME,
  Coord,
  HOME_CENTER_POS,
  HOME_STEP,
  HOME_STRETCH,
  LudoColor,
  LudoSeat,
  LudoToken,
  OUTER_TRACK,
  STAR_PERIMETER_INDICES,
  START_OFFSET,
  getTokenGridCoord,
} from './ludoTypes';
import { LudoPawnSvg } from './LudoPieces';

interface LudoBoardProps {
  seats: LudoSeat[];
  activeColor: LudoColor;
  movableTokenKeys: Set<string>;
  canHumanPick: boolean;
  onSelectToken: (color: LudoColor, tokenId: number) => void;
  captureFlash: { coord: Coord; id: number } | null;
  highlightDestCoord: Coord | null;
}

/** Determine cell background and decorative marker for any (r, c) in the 15x15 grid */
function getTrackCellStyle(r: number, c: number): {
  bg: string;
  marker?: 'star' | 'up' | 'down' | 'left' | 'right';
  markerColor?: string;
} {
  // Colored Start squares (safe)
  if (r === 13 && c === 6) return { bg: COLOR_THEME.yellow.cellBg };
  if (r === 6 && c === 1) return { bg: COLOR_THEME.blue.cellBg };
  if (r === 1 && c === 8) return { bg: COLOR_THEME.red.cellBg };
  if (r === 8 && c === 13) return { bg: COLOR_THEME.green.cellBg };

  // Colored Home stretches
  if (HOME_STRETCH.yellow.some((p) => p.r === r && p.c === c)) {
    return { bg: COLOR_THEME.yellow.cellBg };
  }
  if (HOME_STRETCH.blue.some((p) => p.r === r && p.c === c)) {
    return { bg: COLOR_THEME.blue.cellBg };
  }
  if (HOME_STRETCH.red.some((p) => p.r === r && p.c === c)) {
    return { bg: COLOR_THEME.red.cellBg };
  }
  if (HOME_STRETCH.green.some((p) => p.r === r && p.c === c)) {
    return { bg: COLOR_THEME.green.cellBg };
  }

  // Entry directional arrow squares
  if (r === 14 && c === 7) return { bg: '#f8fafc', marker: 'up', markerColor: '#eab308' };
  if (r === 7 && c === 0) return { bg: '#f8fafc', marker: 'right', markerColor: '#2563eb' };
  if (r === 0 && c === 7) return { bg: '#f8fafc', marker: 'down', markerColor: '#dc2626' };
  if (r === 7 && c === 14) return { bg: '#f8fafc', marker: 'left', markerColor: '#16a34a' };

  // Star safe squares
  const outerIdx = OUTER_TRACK.findIndex((p) => p.r === r && p.c === c);
  if (outerIdx !== -1 && STAR_PERIMETER_INDICES.has(outerIdx)) {
    return { bg: '#f8fafc', marker: 'star', markerColor: '#d4a72c' };
  }

  return { bg: '#f8fafc' };
}

function isCornerYard(r: number, c: number): boolean {
  return (r <= 5 && c <= 5) || (r <= 5 && c >= 9) || (r >= 9 && c <= 5) || (r >= 9 && c >= 9);
}

function isCenterHome(r: number, c: number): boolean {
  return r >= 6 && r <= 8 && c >= 6 && c <= 8;
}

const CornerYard: React.FC<{
  color: LudoColor;
  seat?: LudoSeat;
  isActive: boolean;
  gridArea: string;
}> = ({ color, seat, isActive, gridArea }) => {
  const theme = COLOR_THEME[color];

  return (
    <div
      style={{ gridArea, borderColor: theme.yardBorder }}
      className={`relative bg-gradient-to-br ${theme.yardBg} border flex flex-col items-center justify-center p-1.5 overflow-hidden select-none`}
    >
      {/* Subtle diagonal sheen */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/10 via-transparent to-white/15" />

      {seat ? (
        <>
          {/* White Score Circle with active concentric glow ring (exact match to screenshots 2 & 3) */}
          <div className="relative flex items-center justify-center">
            {isActive && !seat.hasLeft && (
              <>
                <span className="absolute -inset-2 rounded-full border-[2.5px] border-white/90 animate-pulse shadow-[0_0_14px_rgba(255,255,255,0.85)]" />
                <span className="absolute -inset-3.5 rounded-full border border-white/45" />
              </>
            )}
            <div
              className={`relative w-[62px] h-[62px] sm:w-[68px] sm:h-[68px] rounded-full bg-white shadow-[0_4px_12px_rgba(0,0,0,0.28),inset_0_-3px_6px_rgba(0,0,0,0.08)] flex flex-col items-center justify-center ${
                seat.hasLeft ? 'opacity-60 grayscale' : ''
              }`}
            >
              <span className="text-[10px] font-bold text-[#1e293b] leading-none">Score</span>
              <span
                className="text-[22px] font-extrabold leading-tight tabular-nums mt-0.5"
                style={{ color: theme.scoreText }}
              >
                {seat.score}
              </span>
            </div>
          </div>

          {/* Mover Label Pill */}
          <div className="mt-2 px-2.5 py-[2px] rounded-full bg-black/30 backdrop-blur-[1px] max-w-[92%] truncate">
            <span className="text-[9px] font-bold text-white/95 tracking-wide whitespace-nowrap">
              {seat.hasLeft ? 'LEFT (3 Skips)' : seat.moverLabel}
            </span>
          </div>
        </>
      ) : (
        /* Inactive corner in 2-player mode */
        <div className="w-[54px] h-[54px] rounded-full bg-white/15 border border-white/25 flex items-center justify-center">
          <span className="text-[10px] font-extrabold text-white/60 uppercase tracking-wider">
            Open
          </span>
        </div>
      )}
    </div>
  );
};

export const LudoBoard: React.FC<LudoBoardProps> = ({
  seats,
  activeColor,
  movableTokenKeys,
  canHumanPick,
  onSelectToken,
  captureFlash,
  highlightDestCoord,
}) => {
  const seatByColor = useMemo(() => {
    const map: Partial<Record<LudoColor, LudoSeat>> = {};
    for (const s of seats) map[s.color] = s;
    return map;
  }, [seats]);

  // Precompute track cells (everything outside 4 yards and 3x3 center)
  const trackCells = useMemo(() => {
    const cells: { r: number; c: number }[] = [];
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        if (!isCornerYard(r, c) && !isCenterHome(r, c)) {
          cells.push({ r, c });
        }
      }
    }
    return cells;
  }, []);

  // Group active tokens by cell so stacked tokens render crisply without overlapping unreadably
  const { boardTokenGroups, homeFinishedByColor } = useMemo(() => {
    const groups = new Map<
      string,
      {
        r: number;
        c: number;
        byColor: Partial<Record<LudoColor, LudoToken[]>>;
      }
    >();
    const finished: Record<LudoColor, LudoToken[]> = {
      yellow: [],
      blue: [],
      red: [],
      green: [],
    };

    for (const seat of seats) {
      for (const token of seat.tokens) {
        if (token.step >= HOME_STEP) {
          finished[seat.color].push(token);
          continue;
        }
        const coord = getTokenGridCoord(seat.color, token.step);
        if (!coord) continue;
        const key = `${coord.r},${coord.c}`;
        let group = groups.get(key);
        if (!group) {
          group = { r: coord.r, c: coord.c, byColor: {} };
          groups.set(key, group);
        }
        const arr = group.byColor[seat.color] || [];
        arr.push(token);
        group.byColor[seat.color] = arr;
      }
    }

    return {
      boardTokenGroups: Array.from(groups.values()),
      homeFinishedByColor: finished,
    };
  }, [seats]);

  return (
    <div className="relative w-full max-w-[366px] mx-auto aspect-square rounded-[16px] p-[5px] bg-gradient-to-b from-[#2b49b5] via-[#1c2f87] to-[#111b59] shadow-[0_12px_32px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(255,255,255,0.3)] select-none">
      <div className="relative w-full h-full rounded-[11px] overflow-hidden bg-[#cbd5e1] border border-[#1e293b]/40">
        {/* 15 x 15 Grid */}
        <div
          className="grid w-full h-full"
          style={{
            gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
            gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
          }}
        >
          {/* 4 Corner Yards */}
          <CornerYard
            color="blue"
            seat={seatByColor.blue}
            isActive={activeColor === 'blue'}
            gridArea="1 / 1 / 7 / 7"
          />
          <CornerYard
            color="red"
            seat={seatByColor.red}
            isActive={activeColor === 'red'}
            gridArea="1 / 10 / 7 / 16"
          />
          <CornerYard
            color="yellow"
            seat={seatByColor.yellow}
            isActive={activeColor === 'yellow'}
            gridArea="10 / 1 / 16 / 7"
          />
          <CornerYard
            color="green"
            seat={seatByColor.green}
            isActive={activeColor === 'green'}
            gridArea="10 / 10 / 16 / 16"
          />

          {/* Center 3x3 Home Finish Triangles */}
          <div
            style={{ gridArea: '7 / 7 / 10 / 10' }}
            className="relative w-full h-full border border-[#334155]/40 overflow-hidden"
          >
            <svg viewBox="0 0 100 100" className="w-full h-full block">
              {/* Top = Red */}
              <polygon points="0,0 100,0 50,50" fill="#e02c2c" stroke="#1e293b" strokeWidth="1.2" />
              {/* Right = Green */}
              <polygon
                points="100,0 100,100 50,50"
                fill="#27b550"
                stroke="#1e293b"
                strokeWidth="1.2"
              />
              {/* Bottom = Yellow */}
              <polygon
                points="0,100 100,100 50,50"
                fill="#f0c42a"
                stroke="#1e293b"
                strokeWidth="1.2"
              />
              {/* Left = Blue */}
              <polygon points="0,0 0,100 50,50" fill="#3b68e0" stroke="#1e293b" strokeWidth="1.2" />
            </svg>
          </div>

          {/* All 72 Track Cells */}
          {trackCells.map(({ r, c }) => {
            const style = getTrackCellStyle(r, c);
            const isDest =
              highlightDestCoord && highlightDestCoord.r === r && highlightDestCoord.c === c;

            return (
              <div
                key={`${r}-${c}`}
                style={{
                  gridRow: r + 1,
                  gridColumn: c + 1,
                  backgroundColor: style.bg,
                }}
                className="relative border-[0.5px] border-[#94a3b8]/75 flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.7)]"
              >
                {style.marker === 'star' && (
                  <svg viewBox="0 0 24 24" className="w-[72%] h-[72%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.2)]">
                    <path
                      d="M12 2.5 L14.9 8.6 L21.6 9.5 L16.7 14.2 L17.9 20.8 L12 17.6 L6.1 20.8 L7.3 14.2 L2.4 9.5 L9.1 8.6 Z"
                      fill="#e5c158"
                      stroke="#a16207"
                      strokeWidth="1.4"
                    />
                  </svg>
                )}
                {style.marker === 'up' && (
                  <svg viewBox="0 0 20 20" className="w-[64%] h-[64%]">
                    <polygon points="10,3 17,15 3,15" fill={style.markerColor} />
                  </svg>
                )}
                {style.marker === 'down' && (
                  <svg viewBox="0 0 20 20" className="w-[64%] h-[64%]">
                    <polygon points="10,17 17,5 3,5" fill={style.markerColor} />
                  </svg>
                )}
                {style.marker === 'right' && (
                  <svg viewBox="0 0 20 20" className="w-[64%] h-[64%]">
                    <polygon points="17,10 5,3 5,17" fill={style.markerColor} />
                  </svg>
                )}
                {style.marker === 'left' && (
                  <svg viewBox="0 0 20 20" className="w-[64%] h-[64%]">
                    <polygon points="3,10 15,3 15,17" fill={style.markerColor} />
                  </svg>
                )}
                {isDest && (
                  <span className="absolute inset-0.5 rounded-sm border-2 border-amber-400 bg-amber-300/35 animate-pulse pointer-events-none" />
                )}
              </div>
            );
          })}
        </div>

        {/* Finished Tokens inside Center Home Triangles */}
        {(Object.keys(homeFinishedByColor) as LudoColor[]).map((color) => {
          const list = homeFinishedByColor[color];
          if (list.length === 0) return null;
          const pos = HOME_CENTER_POS[color];
          return (
            <div
              key={`home-${color}`}
              style={{
                left: `${pos.xPct}%`,
                top: `${pos.yPct}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none"
            >
              <LudoPawnSvg color={color} size={17} countBadge={list.length} />
            </div>
          );
        })}

        {/* Active Board Tokens Layer */}
        {boardTokenGroups.map((group) => {
          const colorsPresent = Object.keys(group.byColor) as LudoColor[];
          const multiColor = colorsPresent.length > 1;
          const leftPct = ((group.c + 0.5) / 15) * 100;
          const topPct = ((group.r + 0.5) / 15) * 100;

          // Sub-cell offsets when multiple colors share a safe tile
          const subOffsets: [number, number][] =
            colorsPresent.length === 2
              ? [
                  [-28, -10],
                  [28, 10],
                ]
              : colorsPresent.length === 3
              ? [
                  [-28, -20],
                  [28, -20],
                  [0, 22],
                ]
              : [
                  [-26, -22],
                  [26, -22],
                  [-26, 20],
                  [26, 20],
                ];

          return (
            <div
              key={`cell-${group.r}-${group.c}`}
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex items-center justify-center"
            >
              {colorsPresent.map((color, idx) => {
                const tokensOfColor = group.byColor[color] || [];
                // Find if any token in this color stack is movable
                const movableToken = tokensOfColor.find((t) =>
                  movableTokenKeys.has(`${t.color}-${t.id}`)
                );
                const isClickable = canHumanPick && Boolean(movableToken);
                const [ox, oy] = multiColor ? subOffsets[idx % subOffsets.length] : [0, 0];

                return (
                  <button
                    key={`${color}-${group.r}-${group.c}`}
                    type="button"
                    disabled={!isClickable}
                    onClick={() => {
                      if (isClickable && movableToken) {
                        onSelectToken(movableToken.color, movableToken.id);
                      }
                    }}
                    aria-label={
                      isClickable
                        ? `Move ${color} token`
                        : `${color} token group (${tokensOfColor.length})`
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
                    {/* Generous touch target when selectable */}
                    {isClickable && (
                      <span className="absolute -inset-2.5 rounded-full bg-amber-300/25 border-2 border-white shadow-[0_0_12px_rgba(253,224,71,0.95)] animate-pulse" />
                    )}
                    <LudoPawnSvg
                      color={color}
                      size={multiColor ? 18 : 22}
                      highlight={isClickable}
                      countBadge={tokensOfColor.length}
                    />
                  </button>
                );
              })}
            </div>
          );
        })}

        {/* Capture Starburst Effect */}
        {captureFlash && (
          <div
            key={captureFlash.id}
            style={{
              left: `${((captureFlash.coord.c + 0.5) / 15) * 100}%`,
              top: `${((captureFlash.coord.r + 0.5) / 15) * 100}%`,
            }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-50 flex flex-col items-center"
          >
            <span className="w-12 h-12 rounded-full bg-amber-400/70 border-2 border-white animate-ping" />
            <span className="absolute -top-6 px-2 py-0.5 rounded-full bg-red-600 border border-amber-200 text-[9px] font-black text-white whitespace-nowrap shadow-lg">
              CUT! +BONUS SPIN
            </span>
          </div>
        )}
      </div>

      {/* Hidden accessibility hint verifying start offsets remain referenced */}
      <span className="sr-only">
        Board start offsets: {START_OFFSET.yellow},{START_OFFSET.blue},{START_OFFSET.red},
        {START_OFFSET.green}
      </span>
    </div>
  );
};
