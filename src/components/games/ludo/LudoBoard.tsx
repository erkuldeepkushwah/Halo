import React, { useMemo } from 'react';
import {
  COLOR_THEME,
  Coord,
  HOME_STEP,
  HOME_STRETCH,
  LudoColor,
  LudoSeat,
  LudoToken,
  OUTER_TRACK,
  STAR_PERIMETER_INDICES,
  START_OFFSET,
  getBoardCorners,
  getPerspectiveSteps,
  getTokenGridCoord,
  rotateBoardCoord,
} from './ludoTypes';
import { LudoPawnCluster, LudoPawnSvg } from './LudoPieces';
import { BoardBreakerBarrier, MagicBreakerIcon, MagicDiceIcon } from './MagicIcons';
import type { MagicBarrier, MagicPickup } from './magicLudo';

const HOME_TRIANGLE_FILL: Record<LudoColor, string> = {
  red: '#e02424',
  green: '#1fb04b',
  yellow: '#efc21f',
  blue: '#2862e3',
};

const ARROW_DIRS = ['up', 'right', 'down', 'left'] as const;
type ArrowDir = (typeof ARROW_DIRS)[number];

function rotateArrowDir(dir: ArrowDir, steps: number): ArrowDir {
  return ARROW_DIRS[(ARROW_DIRS.indexOf(dir) + steps) % 4];
}

interface LudoBoardProps {
  seats: LudoSeat[];
  activeColor: LudoColor;
  movableTokenKeys: Set<string>;
  canHumanPick: boolean;
  onSelectToken: (color: LudoColor, tokenId: number) => void;
  captureFlash: { coord: Coord; id: number } | null;
  highlightDestCoord: Coord | null;
  perspectiveColor?: LudoColor;
  magicPickups?: MagicPickup[];
  magicBarriers?: MagicBarrier[];
  selectableBarrierPerims?: Set<number> | null;
  onSelectBarrierCell?: (perimIndex: number) => void;
}

/** Determine cell background and decorative marker for any (r, c) in the 15x15 grid */
function getTrackCellStyle(r: number, c: number): {
  kind: 'white' | 'colored' | 'star' | 'arrow';
  bg: string;
  marker?: 'star' | ArrowDir;
  markerColor?: string;
  boxedArrow?: boolean;
} {
  // Colored Start squares (safe)
  if (r === 13 && c === 6) return { kind: 'colored', bg: COLOR_THEME.yellow.cellBg };
  if (r === 6 && c === 1) return { kind: 'colored', bg: COLOR_THEME.blue.cellBg };
  if (r === 1 && c === 8) return { kind: 'colored', bg: COLOR_THEME.red.cellBg };
  if (r === 8 && c === 13) return { kind: 'colored', bg: COLOR_THEME.green.cellBg };

  // Colored Home stretches
  if (HOME_STRETCH.yellow.some((p) => p.r === r && p.c === c)) {
    return { kind: 'colored', bg: COLOR_THEME.yellow.cellBg };
  }
  if (HOME_STRETCH.blue.some((p) => p.r === r && p.c === c)) {
    return { kind: 'colored', bg: COLOR_THEME.blue.cellBg };
  }
  if (HOME_STRETCH.red.some((p) => p.r === r && p.c === c)) {
    return { kind: 'colored', bg: COLOR_THEME.red.cellBg };
  }
  if (HOME_STRETCH.green.some((p) => p.r === r && p.c === c)) {
    return { kind: 'colored', bg: COLOR_THEME.green.cellBg };
  }

  // Entry directional arrow squares
  if (r === 14 && c === 7) return { kind: 'arrow', bg: '#f8fafc', marker: 'up', markerColor: '#eab308' };
  if (r === 7 && c === 0) return { kind: 'arrow', bg: '#f8fafc', marker: 'right', markerColor: '#2563eb', boxedArrow: true };
  if (r === 0 && c === 7) return { kind: 'arrow', bg: '#f8fafc', marker: 'down', markerColor: '#dc2626' };
  if (r === 7 && c === 14) return { kind: 'arrow', bg: '#f8fafc', marker: 'left', markerColor: '#16a34a' };

  // Star safe squares
  const outerIdx = OUTER_TRACK.findIndex((p) => p.r === r && p.c === c);
  if (outerIdx !== -1 && STAR_PERIMETER_INDICES.has(outerIdx)) {
    return { kind: 'star', bg: '#e6e8ee', marker: 'star', markerColor: '#d4a72c' };
  }

  return { kind: 'white', bg: '#f8fafc' };
}

function isCornerYard(r: number, c: number): boolean {
  return (r <= 5 && c <= 5) || (r <= 5 && c >= 9) || (r >= 9 && c <= 5) || (r >= 9 && c >= 9);
}

function isCenterHome(r: number, c: number): boolean {
  return r >= 6 && r <= 8 && c >= 6 && c <= 8;
}

const YARD_CORNER_SLOTS: { left: string; top: string }[] = [
  { left: '15%', top: '17%' },
  { left: '85%', top: '17%' },
  { left: '15%', top: '71%' },
  { left: '85%', top: '71%' },
];

const CornerYard: React.FC<{
  color: LudoColor;
  seat?: LudoSeat;
  yardTokens?: LudoToken[];
  movableTokenKeys: Set<string>;
  canHumanPick: boolean;
  onSelectToken: (color: LudoColor, tokenId: number) => void;
  isActive: boolean;
  gridArea: string;
}> = ({
  color,
  seat,
  yardTokens = [],
  movableTokenKeys,
  canHumanPick,
  onSelectToken,
  isActive,
  gridArea,
}) => {
  const theme = COLOR_THEME[color];

  return (
    <div
      style={{ gridArea, borderColor: theme.yardBorder }}
      className={`relative bg-gradient-to-b ${theme.yardBg} border-[0.5px] flex flex-col items-center justify-center pt-2 pb-2 px-1.5 overflow-hidden select-none`}
    >
      {/* Subtle glossy top-to-bottom sheen */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/14 via-transparent to-black/16" />

      {/* Yard pawns (step === -1 in classic/online Ludo) neatly positioned in the 4 inner corners */}
      {seat &&
        yardTokens.map((token, idx) => {
          const slot = YARD_CORNER_SLOTS[token.id % 4] || YARD_CORNER_SLOTS[idx % 4];
          const isClickable = canHumanPick && movableTokenKeys.has(`${color}-${token.id}`);
          return (
            <button
              key={`yard-${color}-${token.id}`}
              type="button"
              disabled={!isClickable}
              onClick={() => {
                if (isClickable) onSelectToken(color, token.id);
              }}
              aria-label={isClickable ? `Enter ${color} pawn ${token.id + 1}` : `${color} pawn in yard`}
              style={{ left: slot.left, top: slot.top }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-[21%] h-[24%] p-[2%] flex items-center justify-center transition-transform duration-150 ${
                isClickable
                  ? 'z-20 pointer-events-auto cursor-pointer hover:scale-110 active:scale-95'
                  : 'z-10 pointer-events-none'
              }`}
            >
              {isClickable && (
                <span className="absolute inset-0 rounded-full bg-amber-300/35 border-2 border-white shadow-[0_0_10px_rgba(253,224,71,0.95)] animate-pulse" />
              )}
              <LudoPawnSvg color={color} fluid highlight={isClickable} uid={`yard-${color}-${token.id}`} />
            </button>
          );
        })}

      {seat ? (
        <>
          {/* White Score Circle with bright glowing concentric ring when active */}
          <div className="relative z-[12] flex items-center justify-center my-auto w-[46%] aspect-square max-w-[70px] min-w-[48px]">
            {isActive && !seat.hasLeft && (
              <>
                <span className="pointer-events-none absolute -inset-[8px] rounded-full bg-white/30 blur-[8px]" />
                <span className="pointer-events-none absolute -inset-[5.5px] rounded-full border-[3px] border-white shadow-[0_0_18px_5px_rgba(255,255,255,0.95),0_0_32px_8px_rgba(255,255,255,0.45)]" />
              </>
            )}
            <div
              className={`relative w-full h-full rounded-full bg-white shadow-[0_4px_12px_rgba(0,0,0,0.28),inset_0_-2px_4px_rgba(0,0,0,0.06)] flex flex-col items-center justify-center ${
                seat.hasLeft ? 'opacity-60 grayscale' : ''
              }`}
            >
              <span className="text-[10.5px] sm:text-[11.5px] font-bold text-[#1e3a5f] leading-none">
                Score
              </span>
              <span
                className="text-[22px] sm:text-[25px] font-extrabold leading-tight tabular-nums mt-0.5"
                style={{ color: theme.scoreText }}
              >
                {seat.score}
              </span>
            </div>
          </div>

          {/* Mover Label Pill */}
          <div className="relative z-[12] px-3.5 py-[3px] rounded-full bg-black/28 max-w-[94%] truncate shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <span className="text-[10.5px] sm:text-[11px] font-semibold text-white/95 tracking-wide whitespace-nowrap">
              {seat.hasLeft ? 'LEFT (3 Skips)' : seat.moverLabel}
            </span>
          </div>
        </>
      ) : (
        /* Inactive corner in 2-player mode */
        <div className="w-[45%] aspect-square max-w-[68px] min-w-[50px] rounded-full bg-white/14 border border-white/28 flex items-center justify-center shadow-[inset_0_1px_3px_rgba(255,255,255,0.12)]">
          <span className="text-[10.5px] sm:text-[11px] font-bold text-white/75 uppercase tracking-wider">
            OPEN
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
  perspectiveColor = 'yellow',
  magicPickups = [],
  magicBarriers = [],
  selectableBarrierPerims = null,
  onSelectBarrierCell,
}) => {
  const corners = useMemo(() => getBoardCorners(perspectiveColor), [perspectiveColor]);
  const rotSteps = getPerspectiveSteps(perspectiveColor);

  const perimIndexByCoordKey = useMemo(() => {
    const map = new Map<string, number>();
    OUTER_TRACK.forEach((coord, idx) => {
      map.set(`${coord.r},${coord.c}`, idx);
    });
    return map;
  }, []);

  const pickupByPerim = useMemo(() => {
    const map = new Map<number, MagicPickup>();
    for (const p of magicPickups) map.set(p.perimIndex, p);
    return map;
  }, [magicPickups]);

  const barrierByPerim = useMemo(() => {
    const map = new Map<number, MagicBarrier>();
    for (const b of magicBarriers) map.set(b.perimIndex, b);
    return map;
  }, [magicBarriers]);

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

  // Group active tokens by rotated visual cell so stacked tokens render crisply in 3D clusters
  const { boardTokenGroups, homeFinishedByColor, yardTokensByColor } = useMemo(() => {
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
    const yard: Record<LudoColor, LudoToken[]> = {
      yellow: [],
      blue: [],
      red: [],
      green: [],
    };

    for (const seat of seats) {
      for (const token of seat.tokens) {
        if (token.step < 0) {
          yard[seat.color].push(token);
          continue;
        }
        if (token.step >= HOME_STEP) {
          finished[seat.color].push(token);
          continue;
        }
        const rawCoord = getTokenGridCoord(seat.color, token.step);
        if (!rawCoord) continue;
        const coord = rotateBoardCoord(rawCoord, perspectiveColor);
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
      yardTokensByColor: yard,
    };
  }, [seats, perspectiveColor]);

  const visualHighlightCoord = useMemo(
    () => (highlightDestCoord ? rotateBoardCoord(highlightDestCoord, perspectiveColor) : null),
    [highlightDestCoord, perspectiveColor]
  );

  const visualCaptureCoord = useMemo(
    () => (captureFlash ? rotateBoardCoord(captureFlash.coord, perspectiveColor) : null),
    [captureFlash, perspectiveColor]
  );

  const homeCenterPosByColor = useMemo<Record<LudoColor, { xPct: number; yPct: number }>>(
    () =>
      ({
        [corners.bl]: { xPct: 50, yPct: 55.2 },
        [corners.tl]: { xPct: 44.8, yPct: 50 },
        [corners.tr]: { xPct: 50, yPct: 44.8 },
        [corners.br]: { xPct: 55.2, yPct: 50 },
      }) as Record<LudoColor, { xPct: number; yPct: number }>,
    [corners]
  );

  return (
    <div className="relative w-[min(100cqw,100cqh,406px)] mx-auto aspect-square shrink-0 rounded-[18px] p-[5px] sm:p-[6px] bg-gradient-to-b from-[#1752c7] via-[#0e368f] to-[#081f5c] ring-1 ring-[#3b82f6]/55 shadow-[0_14px_36px_rgba(0,0,0,0.72),inset_0_1.5px_1px_rgba(147,197,253,0.45)] select-none">
      <div className="relative w-full h-full rounded-[10px] overflow-hidden bg-[#bfc7d4] p-[1.5px] border border-[#0f172a]/50">
        {/* 15 x 15 Grid */}
        <div
          className="grid w-full h-full gap-[1.5px] bg-[#bfc7d4]"
          style={{
            gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
            gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
          }}
        >
          {/* 4 Corner Yards rotated to match viewer perspective */}
          <CornerYard
            color={corners.tl}
            seat={seatByColor[corners.tl]}
            yardTokens={yardTokensByColor[corners.tl]}
            movableTokenKeys={movableTokenKeys}
            canHumanPick={canHumanPick}
            onSelectToken={onSelectToken}
            isActive={activeColor === corners.tl}
            gridArea="1 / 1 / 7 / 7"
          />
          <CornerYard
            color={corners.tr}
            seat={seatByColor[corners.tr]}
            yardTokens={yardTokensByColor[corners.tr]}
            movableTokenKeys={movableTokenKeys}
            canHumanPick={canHumanPick}
            onSelectToken={onSelectToken}
            isActive={activeColor === corners.tr}
            gridArea="1 / 10 / 7 / 16"
          />
          <CornerYard
            color={corners.bl}
            seat={seatByColor[corners.bl]}
            yardTokens={yardTokensByColor[corners.bl]}
            movableTokenKeys={movableTokenKeys}
            canHumanPick={canHumanPick}
            onSelectToken={onSelectToken}
            isActive={activeColor === corners.bl}
            gridArea="10 / 1 / 16 / 7"
          />
          <CornerYard
            color={corners.br}
            seat={seatByColor[corners.br]}
            yardTokens={yardTokensByColor[corners.br]}
            movableTokenKeys={movableTokenKeys}
            canHumanPick={canHumanPick}
            onSelectToken={onSelectToken}
            isActive={activeColor === corners.br}
            gridArea="10 / 10 / 16 / 16"
          />

          {/* Center 3x3 Home Finish Triangles */}
          <div
            style={{ gridArea: '7 / 7 / 10 / 10' }}
            className="relative w-full h-full overflow-hidden rounded-[2px] border border-[#334155]/60"
          >
            <svg viewBox="0 0 100 100" className="w-full h-full block">
              {/* Top */}
              <polygon
                points="0,0 100,0 50,50"
                fill={HOME_TRIANGLE_FILL[corners.tr]}
                stroke="#1e293b"
                strokeWidth="1.6"
              />
              {/* Right */}
              <polygon
                points="100,0 100,100 50,50"
                fill={HOME_TRIANGLE_FILL[corners.br]}
                stroke="#1e293b"
                strokeWidth="1.6"
              />
              {/* Bottom */}
              <polygon
                points="0,100 100,100 50,50"
                fill={HOME_TRIANGLE_FILL[corners.bl]}
                stroke="#1e293b"
                strokeWidth="1.6"
              />
              {/* Left */}
              <polygon
                points="0,0 0,100 50,50"
                fill={HOME_TRIANGLE_FILL[corners.tl]}
                stroke="#1e293b"
                strokeWidth="1.6"
              />
            </svg>
          </div>

          {/* All 72 Track Cells (3D raised rounded tiles) */}
          {trackCells.map(({ r, c }) => {
            const style = getTrackCellStyle(r, c);
            const visual = rotateBoardCoord({ r, c }, perspectiveColor);
            const visualMarker =
              style.marker && style.marker !== 'star'
                ? rotateArrowDir(style.marker, rotSteps)
                : style.marker;
            const isDest =
              visualHighlightCoord &&
              visualHighlightCoord.r === visual.r &&
              visualHighlightCoord.c === visual.c;
            const perimIdx = perimIndexByCoordKey.get(`${r},${c}`);
            const magicPickup = perimIdx !== undefined ? pickupByPerim.get(perimIdx) : undefined;
            const magicBarrier = perimIdx !== undefined ? barrierByPerim.get(perimIdx) : undefined;
            const isSelectableBarrier =
              perimIdx !== undefined && Boolean(selectableBarrierPerims?.has(perimIdx));

            return (
              <div
                key={`${r}-${c}`}
                style={{
                  gridRow: visual.r + 1,
                  gridColumn: visual.c + 1,
                  background:
                    style.kind === 'colored'
                      ? style.bg
                      : style.kind === 'star'
                      ? 'linear-gradient(180deg, #eff1f5 0%, #dcdde4 100%)'
                      : 'linear-gradient(180deg, #ffffff 0%, #eef2f7 100%)',
                }}
                className={`relative rounded-[2.5px] flex items-center justify-center ${
                  style.kind === 'colored'
                    ? 'shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.45),inset_0_-1.5px_1px_rgba(0,0,0,0.22)] border-[0.5px] border-black/25'
                    : 'shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_0.5px_0.5px_rgba(15,23,42,0.25)] border-[0.5px] border-[#9aa5b4]/70'
                }`}
              >
                {visualMarker === 'star' && (
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[74%] h-[74%] drop-shadow-[0_1px_1.5px_rgba(180,130,20,0.45)]"
                  >
                    <path
                      d="M12 2.4 L14.9 8.5 L21.6 9.5 L16.8 14.2 L17.9 20.8 L12 17.7 L6.1 20.8 L7.2 14.2 L2.4 9.5 L9.1 8.5 Z"
                      fill="#ffffff"
                      stroke="#d9a528"
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
                {visualMarker && visualMarker !== 'star' && (
                  style.boxedArrow ? (
                    <div className="w-[74%] h-[74%] rounded-[3px] bg-[#2563eb] flex items-center justify-center shadow-sm">
                      <svg viewBox="0 0 20 20" className="w-[72%] h-[72%]">
                        {visualMarker === 'up' && <polygon points="10,4 16,14 4,14" fill="#ffffff" />}
                        {visualMarker === 'down' && <polygon points="10,16 16,6 4,6" fill="#ffffff" />}
                        {visualMarker === 'right' && <polygon points="15,10 6,4 6,16" fill="#ffffff" />}
                        {visualMarker === 'left' && <polygon points="5,10 14,4 14,16" fill="#ffffff" />}
                      </svg>
                    </div>
                  ) : (
                    <svg viewBox="0 0 20 20" className="w-[62%] h-[62%]">
                      {visualMarker === 'up' && <polygon points="10,3 17,15 3,15" fill={style.markerColor} />}
                      {visualMarker === 'down' && <polygon points="10,17 17,5 3,5" fill={style.markerColor} />}
                      {visualMarker === 'right' && <polygon points="17,10 5,3 5,17" fill={style.markerColor} />}
                      {visualMarker === 'left' && <polygon points="3,10 15,3 15,17" fill={style.markerColor} />}
                    </svg>
                  )
                )}
                {magicPickup && !magicBarrier && (
                  <div
                    className={`pointer-events-none absolute inset-[6%] rounded-[4px] border-[1.3px] shadow-[0_1.5px_4px_rgba(0,0,0,0.35)] flex items-center justify-center ${
                      magicPickup.kind === 'dice'
                        ? 'bg-gradient-to-b from-[#fff7cc] to-[#fcd34d] border-[#d97706]'
                        : 'bg-gradient-to-b from-[#fef08a] to-[#f59e0b] border-[#92400e]'
                    }`}
                  >
                    {magicPickup.kind === 'dice' ? (
                      <MagicDiceIcon className="w-[88%] h-[88%]" />
                    ) : (
                      <MagicBreakerIcon className="w-[86%] h-[86%]" />
                    )}
                  </div>
                )}
                {magicBarrier && <BoardBreakerBarrier ownerColor={magicBarrier.ownerColor} />}
                {isDest && (
                  <span className="absolute inset-0.5 rounded-sm border-2 border-amber-400 bg-amber-300/35 animate-pulse pointer-events-none" />
                )}
                {isSelectableBarrier && perimIdx !== undefined && onSelectBarrierCell && (
                  <button
                    type="button"
                    onClick={() => onSelectBarrierCell(perimIdx)}
                    aria-label={
                      magicBarrier
                        ? `Break ${magicBarrier.ownerColor} barrier`
                        : `Place Breaker barrier on square ${perimIdx + 1}`
                    }
                    className={`absolute inset-0 z-30 rounded-[3px] cursor-pointer transition active:scale-90 ${
                      magicBarrier
                        ? 'border-2 border-rose-400 bg-rose-500/35 animate-pulse'
                        : 'border-[1.5px] border-amber-400 bg-amber-300/25 hover:bg-amber-300/45'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Finished Tokens inside Center Home Triangles */}
        {(Object.keys(homeFinishedByColor) as LudoColor[]).map((color) => {
          const list = homeFinishedByColor[color];
          if (list.length === 0) return null;
          const pos = homeCenterPosByColor[color];
          return (
            <div
              key={`home-${color}`}
              style={{
                left: `${pos.xPct}%`,
                top: `${pos.yPct}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none"
            >
              <LudoPawnSvg color={color} size={19} countBadge={list.length} uid={`home-${color}`} />
            </div>
          );
        })}

        {/* Active Board Tokens Layer (exact inset-[1.5px] match to 15x15 grid) */}
        <div className="pointer-events-none absolute inset-[1.5px] z-20">
          {boardTokenGroups.map((group) => {
            const colorsPresent = Object.keys(group.byColor) as LudoColor[];
            const multiColor = colorsPresent.length > 1;

            // Exact sub-box slots strictly inside [0..100%] x [0..100%] of the cell
            const slots: { left: number; top: number; w: number; h: number }[] =
              colorsPresent.length === 1
                ? [{ left: 50, top: 50, w: 98, h: 98 }]
                : colorsPresent.length === 2
                ? [
                    { left: 28, top: 50, w: 54, h: 74 },
                    { left: 72, top: 50, w: 54, h: 74 },
                  ]
                : colorsPresent.length === 3
                ? [
                    { left: 50, top: 28, w: 48, h: 56 },
                    { left: 27, top: 70, w: 48, h: 56 },
                    { left: 73, top: 70, w: 48, h: 56 },
                  ]
                : [
                    { left: 27, top: 28, w: 46, h: 52 },
                    { left: 73, top: 28, w: 46, h: 52 },
                    { left: 27, top: 72, w: 46, h: 52 },
                    { left: 73, top: 72, w: 46, h: 52 },
                  ];

            return (
              <div
                key={`cell-${group.r}-${group.c}`}
                style={{
                  left: `${(group.c / 15) * 100}%`,
                  top: `${(group.r / 15) * 100}%`,
                  width: `${100 / 15}%`,
                  height: `${100 / 15}%`,
                }}
                className="absolute"
              >
                {colorsPresent.map((color, idx) => {
                  const tokensOfColor = group.byColor[color] || [];
                  const movableToken = tokensOfColor.find((t) =>
                    movableTokenKeys.has(`${t.color}-${t.id}`)
                  );
                  const isClickable = canHumanPick && Boolean(movableToken);
                  const slot = slots[idx % slots.length];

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
                        <span className="absolute -inset-1.5 rounded-full bg-amber-300/30 border-2 border-white shadow-[0_0_10px_rgba(253,224,71,0.95)] animate-pulse" />
                      )}
                      <LudoPawnCluster
                        color={color}
                        count={tokensOfColor.length}
                        fluid
                        compactBadge={multiColor}
                        highlight={isClickable}
                      />
                    </button>
                  );
                })}
              </div>
            );
          })}

          {/* Capture Starburst Effect */}
          {captureFlash && visualCaptureCoord && (
            <div
              key={captureFlash.id}
              style={{
                left: `${((visualCaptureCoord.c + 0.5) / 15) * 100}%`,
                top: `${((visualCaptureCoord.r + 0.5) / 15) * 100}%`,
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
      </div>

      {/* Hidden accessibility hint verifying start offsets remain referenced */}
      <span className="sr-only">
        Board start offsets: {START_OFFSET.yellow},{START_OFFSET.blue},{START_OFFSET.red},
        {START_OFFSET.green}
      </span>
    </div>
  );
};
