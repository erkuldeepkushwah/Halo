export type LudoColor = 'yellow' | 'blue' | 'red' | 'green';

export type ContestFilter = 'all' | 'magic' | '1v1' | '1winner' | '2winners' | '3winners';

export interface LudoContest {
  id: string;
  tag:
    | '1V1 BATTLE'
    | '1 WINNER'
    | '2 WINNERS'
    | '3 WINNERS'
    | 'MAGIC · 3 WINNERS'
    | 'MAGIC · 2 WINNERS'
    | 'MAGIC · 1 WINNER';
  tagColor: 'sky' | 'emerald' | 'blue' | 'amber';
  filterKey: Exclude<ContestFilter, 'all'>;
  isMagic?: boolean;
  playerCount: 2 | 4;
  entry: number;
  prizePool: number;
  payouts: { rank: string; amount: number }[];
}

export interface LudoToken {
  id: number; // 0..3
  color: LudoColor;
  /**
   * -1 = Inside corner Yard (Magic Mode: exits to 0 on rolling 6)
   * 0 = Starting colored square
   * 1..50 = Outer perimeter path steps
   * 51..55 = Colored Home Stretch (5 safe squares)
   * 56 = Reached Center Home (+56 bonus!)
   */
  step: number;
}

export interface LudoSeat {
  color: LudoColor;
  name: string;
  avatarIndex: number;
  isHuman: boolean;
  moverLabel: string;
  tokens: LudoToken[];
  score: number;
  /** Number of regular 24-step moves consumed (0..24) */
  movesUsed: number;
  /** Number of timeouts/skips (at 3 -> hasLeft = true) */
  skips: number;
  hasLeft: boolean;
  cutsMade: number;
  homesReached: number;
}

export interface Coord {
  r: number;
  c: number;
}

/**
 * Exact 52-cell clockwise outer perimeter on the 15x15 Ludo board,
 * starting at index 0 = Yellow's start square (r=13, c=6).
 * Matches reference screenshots cell-for-cell:
 * - Blue Yard: Top-Left (0..5, 0..5), Start = idx 13 (6,1)
 * - Red Yard: Top-Right (0..5, 9..14), Start = idx 26 (1,8)
 * - Green Yard: Bottom-Right (9..14, 9..14), Start = idx 39 (8,13)
 * - Yellow Yard: Bottom-Left (9..14, 0..5), Start = idx 0 (13,6)
 */
export const OUTER_TRACK: Coord[] = [
  // 0..4: Up left side of bottom arm (Yellow start at 0)
  { r: 13, c: 6 },
  { r: 12, c: 6 },
  { r: 11, c: 6 },
  { r: 10, c: 6 },
  { r: 9, c: 6 },
  // 5..10: Left along bottom of left arm (Star at idx 8 -> 8,2)
  { r: 8, c: 5 },
  { r: 8, c: 4 },
  { r: 8, c: 3 },
  { r: 8, c: 2 },
  { r: 8, c: 1 },
  { r: 8, c: 0 },
  // 11: Blue home entry arrow cell
  { r: 7, c: 0 },
  // 12..17: Right along top of left arm (Blue start at idx 13 -> 6,1)
  { r: 6, c: 0 },
  { r: 6, c: 1 },
  { r: 6, c: 2 },
  { r: 6, c: 3 },
  { r: 6, c: 4 },
  { r: 6, c: 5 },
  // 18..23: Up left side of top arm (Star at idx 21 -> 2,6)
  { r: 5, c: 6 },
  { r: 4, c: 6 },
  { r: 3, c: 6 },
  { r: 2, c: 6 },
  { r: 1, c: 6 },
  { r: 0, c: 6 },
  // 24: Red home entry arrow cell
  { r: 0, c: 7 },
  // 25..30: Down right side of top arm (Red start at idx 26 -> 1,8)
  { r: 0, c: 8 },
  { r: 1, c: 8 },
  { r: 2, c: 8 },
  { r: 3, c: 8 },
  { r: 4, c: 8 },
  { r: 5, c: 8 },
  // 31..36: Right along top of right arm (Star at idx 34 -> 6,12)
  { r: 6, c: 9 },
  { r: 6, c: 10 },
  { r: 6, c: 11 },
  { r: 6, c: 12 },
  { r: 6, c: 13 },
  { r: 6, c: 14 },
  // 37: Green home entry arrow cell
  { r: 7, c: 14 },
  // 38..43: Left along bottom of right arm (Green start at idx 39 -> 8,13)
  { r: 8, c: 14 },
  { r: 8, c: 13 },
  { r: 8, c: 12 },
  { r: 8, c: 11 },
  { r: 8, c: 10 },
  { r: 8, c: 9 },
  // 44..49: Down right side of bottom arm (Star at idx 47 -> 12,8)
  { r: 9, c: 8 },
  { r: 10, c: 8 },
  { r: 11, c: 8 },
  { r: 12, c: 8 },
  { r: 13, c: 8 },
  { r: 14, c: 8 },
  // 50: Yellow home entry arrow cell
  { r: 14, c: 7 },
  // 51: Bottom-left corner before Yellow start
  { r: 14, c: 6 },
];

export const START_OFFSET: Record<LudoColor, number> = {
  yellow: 0,
  blue: 13,
  red: 26,
  green: 39,
};

/** 5 colored home-stretch cells (steps 51..55) for each color */
export const HOME_STRETCH: Record<LudoColor, Coord[]> = {
  yellow: [
    { r: 13, c: 7 },
    { r: 12, c: 7 },
    { r: 11, c: 7 },
    { r: 10, c: 7 },
    { r: 9, c: 7 },
  ],
  blue: [
    { r: 7, c: 1 },
    { r: 7, c: 2 },
    { r: 7, c: 3 },
    { r: 7, c: 4 },
    { r: 7, c: 5 },
  ],
  red: [
    { r: 1, c: 7 },
    { r: 2, c: 7 },
    { r: 3, c: 7 },
    { r: 4, c: 7 },
    { r: 5, c: 7 },
  ],
  green: [
    { r: 7, c: 13 },
    { r: 7, c: 12 },
    { r: 7, c: 11 },
    { r: 7, c: 10 },
    { r: 7, c: 9 },
  ],
};

/** Center triangle finish anchor coordinates (step 56) */
export const HOME_CENTER_POS: Record<LudoColor, { xPct: number; yPct: number }> = {
  yellow: { xPct: 50, yPct: 55.2 },
  blue: { xPct: 44.8, yPct: 50 },
  red: { xPct: 50, yPct: 44.8 },
  green: { xPct: 55.2, yPct: 50 },
};

/** Perimeter indices that are safe (4 colored start squares + 4 star squares) */
export const SAFE_PERIMETER_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_PERIMETER_INDICES = new Set<number>([8, 21, 34, 47]);

export { TOTAL_MOVES } from './matchDice.js';
export const MAX_SKIPS = 3;
export const TURN_SECONDS = 30;
export const HOME_STEP = 56;
export const HOME_BONUS_POINTS = 56;

export const COLOR_THEME: Record<
  LudoColor,
  {
    label: string;
    yardBg: string;
    yardBorder: string;
    scoreText: string;
    cellBg: string;
    glow: string;
    ringColor: string;
  }
> = {
  yellow: {
    label: 'Yellow',
    yardBg: 'from-[#f4c830] via-[#e2b31c] to-[#cc9c10]',
    yardBorder: '#c29208',
    scoreText: '#b58400',
    cellBg: '#f0c42a',
    glow: 'rgba(253, 224, 71, 0.9)',
    ringColor: '#fde047',
  },
  blue: {
    label: 'Blue',
    yardBg: 'from-[#4472eb] via-[#345ed6] to-[#274bb8]',
    yardBorder: '#1f3fa3',
    scoreText: '#2349b8',
    cellBg: '#3b68e0',
    glow: 'rgba(96, 165, 250, 0.9)',
    ringColor: '#60a5fa',
  },
  red: {
    label: 'Red',
    yardBg: 'from-[#ea3838] via-[#d92626] to-[#ba1a1a]',
    yardBorder: '#9e1313',
    scoreText: '#c81e1e',
    cellBg: '#e02c2c',
    glow: 'rgba(248, 113, 113, 0.9)',
    ringColor: '#f87171',
  },
  green: {
    label: 'Green',
    yardBg: 'from-[#2ec459] via-[#21a849] to-[#178a39]',
    yardBorder: '#12732f',
    scoreText: '#178736',
    cellBg: '#27b550',
    glow: 'rgba(74, 222, 128, 0.9)',
    ringColor: '#4ade80',
  },
};

/** Get global outer perimeter index (0..51) for a token on steps 0..50, or null if in home stretch / home */
export function getPerimeterIndex(color: LudoColor, step: number): number | null {
  if (step < 0 || step > 50) return null;
  return (START_OFFSET[color] + step) % 52;
}

/** Get exact 15x15 grid coordinate for a token at step 0..55 (null if step < 0 Yard or step === 56 Home) */
export function getTokenGridCoord(color: LudoColor, step: number): Coord | null {
  if (step < 0 || step >= HOME_STEP) return null;
  if (step <= 50) {
    const idx = (START_OFFSET[color] + step) % 52;
    return OUTER_TRACK[idx];
  }
  return HOME_STRETCH[color][step - 51];
}

/** Clockwise 90-degree rotation count needed to place `perspective` color at Bottom-Left */
export function getPerspectiveSteps(perspective: LudoColor): 0 | 1 | 2 | 3 {
  switch (perspective) {
    case 'green':
      return 1;
    case 'red':
      return 2;
    case 'blue':
      return 3;
    case 'yellow':
    default:
      return 0;
  }
}

/** Visual corner color assignments so `perspective` color always sits at Bottom-Left */
export function getBoardCorners(perspective: LudoColor): {
  tl: LudoColor;
  tr: LudoColor;
  bl: LudoColor;
  br: LudoColor;
} {
  switch (perspective) {
    case 'green':
      return { tl: 'yellow', tr: 'blue', bl: 'green', br: 'red' };
    case 'red':
      return { tl: 'green', tr: 'yellow', bl: 'red', br: 'blue' };
    case 'blue':
      return { tl: 'red', tr: 'green', bl: 'blue', br: 'yellow' };
    case 'yellow':
    default:
      return { tl: 'blue', tr: 'red', bl: 'yellow', br: 'green' };
  }
}

/** Rotate a 15x15 logical grid coordinate clockwise so `perspective` color sits at Bottom-Left */
export function rotateBoardCoord(coord: Coord, perspective: LudoColor): Coord {
  const steps = getPerspectiveSteps(perspective);
  if (steps === 1) return { r: coord.c, c: 14 - coord.r };
  if (steps === 2) return { r: 14 - coord.r, c: 14 - coord.c };
  if (steps === 3) return { r: 14 - coord.c, c: coord.r };
  return coord;
}

/** Compute exact total score for a player from their 4 tokens */
export function calculateSeatScore(tokens: LudoToken[]): number {
  return tokens.reduce((sum, t) => {
    if (t.step <= 0) return sum;
    if (t.step >= HOME_STEP) {
      return sum + HOME_STEP + HOME_BONUS_POINTS; // 56 walked + 56 home bonus = 112
    }
    return sum + t.step;
  }, 0);
}

/** Check if a token can legally move by `diceValue` steps */
export function canTokenMove(
  token: LudoToken,
  diceValue: number,
  requireSixToExitYard = false
): boolean {
  if (token.step < 0) {
    return requireSixToExitYard ? diceValue === 6 : false;
  }
  return token.step < HOME_STEP && token.step + diceValue <= HOME_STEP;
}

export type LudoBotGender = 'male' | 'female';

export const BOT_PLAYERS: { name: string; gender: LudoBotGender }[] = [
  { name: 'Aarav', gender: 'male' },
  { name: 'Rohan', gender: 'male' },
  { name: 'Vivaan', gender: 'male' },
  { name: 'Arjun', gender: 'male' },
  { name: 'Kabir', gender: 'male' },
  { name: 'Liam', gender: 'male' },
  { name: 'Noah', gender: 'male' },
  { name: 'Ethan', gender: 'male' },
  { name: 'Lucas', gender: 'male' },
  { name: 'Oliver', gender: 'male' },
  { name: 'Ananya', gender: 'female' },
  { name: 'Diya', gender: 'female' },
  { name: 'Aadhya', gender: 'female' },
  { name: 'Myra', gender: 'female' },
  { name: 'Saanvi', gender: 'female' },
  { name: 'Emma', gender: 'female' },
  { name: 'Olivia', gender: 'female' },
  { name: 'Sophia', gender: 'female' },
  { name: 'Ava', gender: 'female' },
];

export const BOT_NAMES = BOT_PLAYERS.map((bot) => bot.name);

export const LUDO_CONTESTS: LudoContest[] = [
  {
    id: 'c-1v1-1',
    tag: '1V1 BATTLE',
    tagColor: 'sky',
    filterKey: '1v1',
    playerCount: 2,
    entry: 1,
    prizePool: 2,
    payouts: [{ rank: '1st', amount: 2 }],
  },
  {
    id: 'c-1v1-2',
    tag: '1V1 BATTLE',
    tagColor: 'sky',
    filterKey: '1v1',
    playerCount: 2,
    entry: 2,
    prizePool: 4,
    payouts: [{ rank: '1st', amount: 4 }],
  },
  {
    id: 'c-2w-5',
    tag: '2 WINNERS',
    tagColor: 'blue',
    filterKey: '2winners',
    playerCount: 4,
    entry: 5,
    prizePool: 20,
    payouts: [
      { rank: '1st', amount: 12 },
      { rank: '2nd', amount: 8 },
    ],
  },
  {
    id: 'c-1v1-10',
    tag: '1V1 BATTLE',
    tagColor: 'sky',
    filterKey: '1v1',
    playerCount: 2,
    entry: 10,
    prizePool: 20,
    payouts: [{ rank: '1st', amount: 20 }],
  },
  {
    id: 'c-2w-25',
    tag: '2 WINNERS',
    tagColor: 'blue',
    filterKey: '2winners',
    playerCount: 4,
    entry: 25,
    prizePool: 100,
    payouts: [
      { rank: '1st', amount: 65 },
      { rank: '2nd', amount: 35 },
    ],
  },
  {
    id: 'c-1v1-25',
    tag: '1V1 BATTLE',
    tagColor: 'sky',
    filterKey: '1v1',
    playerCount: 2,
    entry: 25,
    prizePool: 50,
    payouts: [{ rank: '1st', amount: 50 }],
  },
  {
    id: 'c-1w-10',
    tag: '1 WINNER',
    tagColor: 'amber',
    filterKey: '1winner',
    playerCount: 4,
    entry: 10,
    prizePool: 40,
    payouts: [{ rank: '1st', amount: 40 }],
  },
  {
    id: 'c-3w-5',
    tag: '3 WINNERS',
    tagColor: 'emerald',
    filterKey: '3winners',
    playerCount: 4,
    entry: 5,
    prizePool: 20,
    payouts: [
      { rank: '1st', amount: 10 },
      { rank: '2nd', amount: 6 },
      { rank: '3rd', amount: 4 },
    ],
  },
  {
    id: 'c-magic-3w-5',
    tag: 'MAGIC · 3 WINNERS',
    tagColor: 'emerald',
    filterKey: 'magic',
    isMagic: true,
    playerCount: 4,
    entry: 5,
    prizePool: 20,
    payouts: [
      { rank: '1st', amount: 10 },
      { rank: '2nd', amount: 6 },
      { rank: '3rd', amount: 4 },
    ],
  },
  {
    id: 'c-magic-2w-5',
    tag: 'MAGIC · 2 WINNERS',
    tagColor: 'blue',
    filterKey: 'magic',
    isMagic: true,
    playerCount: 4,
    entry: 5,
    prizePool: 20,
    payouts: [
      { rank: '1st', amount: 12 },
      { rank: '2nd', amount: 8 },
    ],
  },
  {
    id: 'c-magic-1w-10',
    tag: 'MAGIC · 1 WINNER',
    tagColor: 'amber',
    filterKey: 'magic',
    isMagic: true,
    playerCount: 4,
    entry: 10,
    prizePool: 40,
    payouts: [{ rank: '1st', amount: 40 }],
  },
  {
    id: 'c-magic-3w-25',
    tag: 'MAGIC · 3 WINNERS',
    tagColor: 'emerald',
    filterKey: 'magic',
    isMagic: true,
    playerCount: 4,
    entry: 25,
    prizePool: 100,
    payouts: [
      { rank: '1st', amount: 50 },
      { rank: '2nd', amount: 30 },
      { rank: '3rd', amount: 20 },
    ],
  },
  {
    id: 'c-magic-2w-25',
    tag: 'MAGIC · 2 WINNERS',
    tagColor: 'blue',
    filterKey: 'magic',
    isMagic: true,
    playerCount: 4,
    entry: 25,
    prizePool: 100,
    payouts: [
      { rank: '1st', amount: 65 },
      { rank: '2nd', amount: 35 },
    ],
  },
  {
    id: 'c-magic-1w-50',
    tag: 'MAGIC · 1 WINNER',
    tagColor: 'amber',
    filterKey: 'magic',
    isMagic: true,
    playerCount: 4,
    entry: 50,
    prizePool: 200,
    payouts: [{ rank: '1st', amount: 200 }],
  },
];
