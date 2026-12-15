export type SnakeColor = 'yellow' | 'red' | 'blue' | 'purple';

export interface SnakeToken {
  id: number; // 0..2 (3 tokens per player, matching Snakes & Ladders Plus)
  color: SnakeColor;
  /** 0 = off-board start, 1..99 = board squares, 100 = Home (+100 bonus!) */
  pos: number;
}

export interface SnakeSeat {
  color: SnakeColor;
  name: string;
  avatarIndex: number;
  isHuman: boolean;
  tokens: SnakeToken[];
  score: number;
  movesUsed: number;
  skips: number;
  hasLeft: boolean;
  laddersClimbed: number;
  snakesBitten: number;
  cutsMade: number;
  homesReached: number;
}

export interface LadderLink {
  from: number;
  to: number;
  /** Exact visual bottom & top anchor centers in 0..100 board SVG space */
  fromAnchor: [number, number];
  toAnchor: [number, number];
  halfWidth?: number;
}

export interface SnakeLink {
  head: number;
  tail: number;
  /** Exact visual head center in 0..100 board SVG space */
  headPos: [number, number];
  /** Direction the 3/4 cartoon head faces */
  facing: 'left' | 'right';
  /** Subtle head tilt in degrees */
  headTilt: number;
  /** Relative head scale (1.0 = giant snake) */
  headScale: number;
  /** Max body half-width in SVG units (tapers smoothly to a pointed tail tip) */
  maxHalfWidth: number;
  /** Exact spine waypoints from neck behind head -> pointed tail tip in 0..100 SVG space */
  waypoints: [number, number][];
}

export const SNAKE_TOTAL_MOVES = 18;
export const SNAKE_MAX_SKIPS = 3;
export const SNAKE_TURN_SECONDS = 30;
export const SNAKE_HOME_POS = 100;
export const SNAKE_HOME_BONUS = 100;
export const SNAKE_TOKENS_PER_PLAYER = 3;

/** Exact 5 ladders matching the reference Snakes & Ladders board photo */
export const LADDERS: LadderLink[] = [
  { from: 21, to: 98, fromAnchor: [4.6, 78.2], toAnchor: [24.2, 5.8], halfWidth: 2.35 },
  { from: 3, to: 84, fromAnchor: [25.0, 96.5], toAnchor: [35.4, 14.2], halfWidth: 2.3 },
  { from: 15, to: 96, fromAnchor: [54.8, 86.8], toAnchor: [44.2, 5.4], halfWidth: 2.3 },
  { from: 7, to: 48, fromAnchor: [64.8, 96.6], toAnchor: [74.6, 48.2], halfWidth: 2.3 },
  { from: 54, to: 93, fromAnchor: [64.6, 47.0], toAnchor: [74.4, 5.2], halfWidth: 2.3 },
];

/** Exact 5 snakes matching the reference Snakes & Ladders board photo */
export const SNAKES: SnakeLink[] = [
  // Giant Snake: 99 -> 4 (head in 99 facing left-down, S-coiling through 83, 78/63, 58/44, 38, 24/17, pointed tail in 4)
  {
    head: 99,
    tail: 4,
    headPos: [18.4, 6.2],
    facing: 'left',
    headTilt: -10,
    headScale: 1.08,
    maxHalfWidth: 2.35,
    waypoints: [
      [19.2, 6.8],
      [23.6, 11.4],
      [25.4, 17.6],
      [23.5, 26.8],
      [24.4, 35.0],
      [29.8, 43.0],
      [33.2, 51.4],
      [30.0, 62.2],
      [31.4, 69.8],
      [36.8, 77.6],
      [37.8, 85.4],
      [35.4, 92.2],
      [33.2, 96.5],
    ],
  },
  // Top-Middle Snake: 94 -> 75 (head in 94 facing right, curving through 86/87 into pointed tail at bottom of 75)
  {
    head: 94,
    tail: 75,
    headPos: [61.6, 6.2],
    facing: 'right',
    headTilt: 5,
    headScale: 0.9,
    maxHalfWidth: 1.75,
    waypoints: [
      [60.8, 6.9],
      [60.2, 11.2],
      [61.2, 15.8],
      [57.8, 19.6],
      [53.8, 24.0],
      [53.4, 27.8],
      [55.3, 30.8],
    ],
  },
  // Right-Upper Snake: 70 -> 51 (compact S-coil, head in 70 facing right, pointed tail in 51)
  {
    head: 70,
    tail: 51,
    headPos: [91.2, 35.8],
    facing: 'right',
    headTilt: 8,
    headScale: 0.82,
    maxHalfWidth: 1.55,
    waypoints: [
      [90.2, 36.4],
      [88.1, 39.2],
      [89.4, 42.4],
      [92.5, 45.4],
      [92.1, 48.2],
      [90.4, 50.6],
    ],
  },
  // Right-Middle Snake: 52 -> 29 (head in 52 facing left, S-coiling through 49 & 32, pointed tail in 29)
  {
    head: 52,
    tail: 29,
    headPos: [83.2, 46.0],
    facing: 'left',
    headTilt: 10,
    headScale: 0.84,
    maxHalfWidth: 1.65,
    waypoints: [
      [83.8, 46.8],
      [83.4, 51.0],
      [81.1, 56.2],
      [82.8, 61.5],
      [84.6, 66.2],
      [83.0, 71.2],
      [80.2, 75.6],
    ],
  },
  // Bottom-Right Snake: 30 -> 11 (compact S-coil, head in 30 facing right, pointed tail in 11)
  {
    head: 30,
    tail: 11,
    headPos: [91.2, 75.2],
    facing: 'right',
    headTilt: 8,
    headScale: 0.82,
    maxHalfWidth: 1.55,
    waypoints: [
      [90.2, 75.8],
      [88.1, 78.6],
      [89.4, 81.8],
      [92.5, 84.8],
      [92.1, 87.6],
      [90.4, 90.0],
    ],
  },
];

export const LADDER_MAP: Record<number, number> = Object.fromEntries(
  LADDERS.map((l) => [l.from, l.to])
);

export const SNAKE_MAP: Record<number, number> = Object.fromEntries(
  SNAKES.map((s) => [s.head, s.tail])
);

export const SNAKE_SAFE_SQUARES = new Set<number>([1, 100]);

export const SNAKE_COLOR_THEME: Record<
  SnakeColor,
  {
    label: string;
    scoreColor: string;
    ringColor: string;
    light: string;
    mid: string;
    dark: string;
    rim: string;
  }
> = {
  yellow: {
    label: 'Yellow',
    scoreColor: '#ffe01b',
    ringColor: '#4ae52a',
    light: '#fff8ad',
    mid: '#facc15',
    dark: '#b47804',
    rim: '#6b4400',
  },
  red: {
    label: 'Red',
    scoreColor: '#ff3b3b',
    ringColor: '#ef4444',
    light: '#fca5a5',
    mid: '#ef2b2b',
    dark: '#991b1b',
    rim: '#690f0f',
  },
  blue: {
    label: 'Blue',
    scoreColor: '#218bff',
    ringColor: '#3b82f6',
    light: '#93c5fd',
    mid: '#2563eb',
    dark: '#17368f',
    rim: '#0f2366',
  },
  purple: {
    label: 'Purple',
    scoreColor: '#ffffff',
    ringColor: '#c026d3',
    light: '#f5b8ff',
    mid: '#c026d3',
    dark: '#701a75',
    rim: '#4a044e',
  },
};

/**
 * Convert square number 1..100 to exact 10x10 grid row (0=top .. 9=bottom) & col (0=left .. 9=right).
 * Classic boustrophedon layout:
 * - Row 9 (bottom): 1..10 left-to-right
 * - Row 8: 20..11 left-to-right
 * - ...
 * - Row 0 (top): 100..91 left-to-right
 */
export function getSquareGridCoord(sq: number): { r: number; c: number } {
  const clamped = Math.max(1, Math.min(100, sq));
  const zeroBased = clamped - 1;
  const rowFromBottom = Math.floor(zeroBased / 10); // 0..9
  const posInRow = zeroBased % 10; // 0..9
  const c = rowFromBottom % 2 === 0 ? posInRow : 9 - posInRow;
  const r = 9 - rowFromBottom;
  return { r, c };
}

/** Center coordinates (0..100 percentage space) for any square 1..100 */
export function getSquareCenterPct(sq: number): { x: number; y: number } {
  const { r, c } = getSquareGridCoord(sq);
  return {
    x: c * 10 + 5,
    y: r * 10 + 5,
  };
}

/** Generate all 100 cells in top-to-bottom, left-to-right render order */
export function getBoardCellsInRenderOrder(): { sq: number; r: number; c: number }[] {
  const cells: { sq: number; r: number; c: number }[] = [];
  for (let r = 0; r < 10; r++) {
    const rowFromBottom = 9 - r;
    for (let c = 0; c < 10; c++) {
      const posInRow = rowFromBottom % 2 === 0 ? c : 9 - c;
      const sq = rowFromBottom * 10 + posInRow + 1;
      cells.push({ sq, r, c });
    }
  }
  return cells;
}

/** Check if a token can legally move by diceVal */
export function canSnakeTokenMove(token: SnakeToken, diceVal: number): boolean {
  return token.pos < SNAKE_HOME_POS && token.pos + diceVal <= SNAKE_HOME_POS;
}

/** Calculate total player score: sum of pawn positions + 100 bonus per pawn at 100 */
export function calculateSnakeSeatScore(tokens: SnakeToken[]): number {
  return tokens.reduce((sum, t) => {
    if (t.pos >= SNAKE_HOME_POS) {
      return sum + SNAKE_HOME_POS + SNAKE_HOME_BONUS;
    }
    return sum + t.pos;
  }, 0);
}

/** Balanced shared dice deck (every face 1..6 appears 3 times = 18 moves) */
export function generateSnakeSharedDeck(): number[] {
  const deck: number[] = [];
  for (let face = 1; face <= 6; face++) {
    for (let k = 0; k < 3; k++) {
      deck.push(face);
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
