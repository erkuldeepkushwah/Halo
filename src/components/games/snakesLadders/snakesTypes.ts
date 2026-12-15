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
}

export interface SnakeLink {
  head: number;
  tail: number;
  /** Control points for natural curvy SVG snake body (percentage 0..100) */
  curveOffsets: [number, number][];
}

export const SNAKE_TOTAL_MOVES = 18;
export const SNAKE_MAX_SKIPS = 3;
export const SNAKE_TURN_SECONDS = 30;
export const SNAKE_HOME_POS = 100;
export const SNAKE_HOME_BONUS = 100;
export const SNAKE_TOKENS_PER_PLAYER = 3;

/** Exact 5 ladders matching the reference Snakes & Ladders board */
export const LADDERS: LadderLink[] = [
  { from: 21, to: 98 },
  { from: 3, to: 84 },
  { from: 15, to: 96 },
  { from: 7, to: 48 },
  { from: 54, to: 93 },
];

/** Exact 5 snakes matching the reference Snakes & Ladders board */
export const SNAKES: SnakeLink[] = [
  {
    head: 99,
    tail: 4,
    curveOffsets: [
      [10, -2],
      [-5, 3],
      [9, 1],
      [-5, 2],
      [8, -1],
    ],
  },
  {
    head: 94,
    tail: 75,
    curveOffsets: [
      [3, -1],
      [-4, 2],
    ],
  },
  {
    head: 70,
    tail: 51,
    curveOffsets: [
      [-6, 0],
      [4, 2],
    ],
  },
  {
    head: 52,
    tail: 29,
    curveOffsets: [
      [-5, 0],
      [5, 1],
    ],
  },
  {
    head: 30,
    tail: 11,
    curveOffsets: [
      [-6, 0],
      [4, 2],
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
