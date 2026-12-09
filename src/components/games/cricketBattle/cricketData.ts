export type CricketTeamId = 'mi' | 'dc' | 'lsg' | 'rcb' | 'srh' | 'pbks' | 'kkr' | 'csk';

export interface CricketTeam {
  id: CricketTeamId;
  shortName: string;
  fullName: string;
  bannerTitle: string;
  multiplier: number;
  logo: string;
  weight: number; // probability weight
}

// Exact 4x2 order from Cricket Battle screenshots
export const CRICKET_TEAMS: CricketTeam[] = [
  {
    id: 'mi',
    shortName: 'MI',
    fullName: 'Mumbai Indians',
    bannerTitle: 'MUMBAI INDIANS',
    multiplier: 40,
    logo: '/assets/sprites/cricket/team_mi.png',
    weight: 2.2,
  },
  {
    id: 'dc',
    shortName: 'DC',
    fullName: 'Delhi Capitals',
    bannerTitle: 'DELHI CAPITALS',
    multiplier: 30,
    logo: '/assets/sprites/cricket/team_dc.png',
    weight: 3.0,
  },
  {
    id: 'lsg',
    shortName: 'LSG',
    fullName: 'Lucknow Super Giants',
    bannerTitle: 'SUPER GIANTS',
    multiplier: 25,
    logo: '/assets/sprites/cricket/team_lsg.png',
    weight: 3.8,
  },
  {
    id: 'rcb',
    shortName: 'RCB',
    fullName: 'Royal Challengers',
    bannerTitle: 'CHALLENGERS',
    multiplier: 20,
    logo: '/assets/sprites/cricket/team_rcb.png',
    weight: 4.8,
  },
  {
    id: 'srh',
    shortName: 'SRH',
    fullName: 'Sunrisers Hyderabad',
    bannerTitle: 'SUNRISERS',
    multiplier: 15,
    logo: '/assets/sprites/cricket/team_srh.png',
    weight: 6.4,
  },
  {
    id: 'pbks',
    shortName: 'PBKS',
    fullName: 'Punjab Kings',
    bannerTitle: 'PUNJAB KINGS',
    multiplier: 10,
    logo: '/assets/sprites/cricket/team_pbks.png',
    weight: 9.8,
  },
  {
    id: 'kkr',
    shortName: 'KKR',
    fullName: 'Kolkata Knight Riders',
    bannerTitle: 'KNIGHT RIDERS',
    multiplier: 5,
    logo: '/assets/sprites/cricket/team_kkr.png',
    weight: 22.0,
  },
  {
    id: 'csk',
    shortName: 'CSK',
    fullName: 'Chennai Super Kings',
    bannerTitle: 'SUPER KINGZ',
    multiplier: 2,
    logo: '/assets/sprites/cricket/team_csk.png',
    weight: 48.0,
  },
];

export const CRICKET_TEAM_MAP: Record<CricketTeamId, CricketTeam> = Object.fromEntries(
  CRICKET_TEAMS.map((t) => [t.id, t])
) as Record<CricketTeamId, CricketTeam>;

export interface BoardSlot {
  index: number; // 0..23 clockwise
  row: number; // 1..7 CSS Grid row
  col: number; // 1..7 CSS Grid col
  teamId: CricketTeamId;
}

// Exact 24-slot clockwise perimeter track verified directly from reference screenshots
export const BOARD_TRACK_24: BoardSlot[] = [
  // Top row (left -> right)
  { index: 0, row: 1, col: 1, teamId: 'pbks' },
  { index: 1, row: 1, col: 2, teamId: 'kkr' },
  { index: 2, row: 1, col: 3, teamId: 'csk' },
  { index: 3, row: 1, col: 4, teamId: 'mi' },
  { index: 4, row: 1, col: 5, teamId: 'csk' },
  { index: 5, row: 1, col: 6, teamId: 'kkr' },
  { index: 6, row: 1, col: 7, teamId: 'pbks' },
  // Right column (top -> bottom)
  { index: 7, row: 2, col: 7, teamId: 'rcb' },
  { index: 8, row: 3, col: 7, teamId: 'csk' },
  { index: 9, row: 4, col: 7, teamId: 'srh' },
  { index: 10, row: 5, col: 7, teamId: 'kkr' },
  { index: 11, row: 6, col: 7, teamId: 'lsg' },
  // Bottom row (right -> left)
  { index: 12, row: 7, col: 7, teamId: 'pbks' },
  { index: 13, row: 7, col: 6, teamId: 'kkr' },
  { index: 14, row: 7, col: 5, teamId: 'csk' },
  { index: 15, row: 7, col: 4, teamId: 'dc' },
  { index: 16, row: 7, col: 3, teamId: 'csk' },
  { index: 17, row: 7, col: 2, teamId: 'kkr' },
  { index: 18, row: 7, col: 1, teamId: 'pbks' },
  // Left column (bottom -> top)
  { index: 19, row: 6, col: 1, teamId: 'rcb' },
  { index: 20, row: 5, col: 1, teamId: 'csk' },
  { index: 21, row: 4, col: 1, teamId: 'srh' },
  { index: 22, row: 3, col: 1, teamId: 'kkr' },
  { index: 23, row: 2, col: 1, teamId: 'lsg' },
];

export function pickWeightedSlotIndex(): number {
  const totalWeight = CRICKET_TEAMS.reduce((acc, t) => acc + t.weight, 0);
  let r = Math.random() * totalWeight;
  let chosenTeam: CricketTeamId = 'csk';
  for (const team of CRICKET_TEAMS) {
    r -= team.weight;
    if (r <= 0) {
      chosenTeam = team.id;
      break;
    }
  }
  const matchingSlots = BOARD_TRACK_24.filter((s) => s.teamId === chosenTeam);
  return matchingSlots[Math.floor(Math.random() * matchingSlots.length)].index;
}

export interface CricketSeat {
  id: string;
  name: string;
  fullName: string;
  region: string;
  balance: number;
  vip: number;
  sprite: string;
  frameSprite: string;
  side: 'left' | 'right';
  ringClass: string;
  badgeBg: string;
}

// Exact 6 VIP players flanking the Cricket Battle board (from reference screenshot ab667c42.jpg)
export const CRICKET_SEATS: CricketSeat[] = [
  {
    id: 'cb-seat-1',
    name: 'Parmatma..',
    fullName: 'Parmatma Kumar',
    region: 'India Uttar Pradesh',
    balance: 28410,
    vip: 4,
    sprite: '/assets/sprites/dvt/seat_1.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_1.png',
    side: 'left',
    ringClass: 'from-amber-200 via-amber-400 to-orange-600',
    badgeBg: 'bg-amber-600',
  },
  {
    id: 'cb-seat-2',
    name: 'Not Tacs..',
    fullName: 'Not Tacs Pro',
    region: 'India Maharashtra',
    balance: 94210,
    vip: 8,
    sprite: '/assets/sprites/dvt/seat_6.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_6.png',
    side: 'left',
    ringClass: 'from-yellow-200 via-amber-400 to-red-600',
    badgeBg: 'bg-red-600',
  },
  {
    id: 'cb-seat-3',
    name: 'Kuchh Bh..',
    fullName: 'Kuchh Bhi Gaming',
    region: 'India Rajasthan',
    balance: 34890,
    vip: 5,
    sprite: '/assets/sprites/dvt/seat_4.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_4.png',
    side: 'left',
    ringClass: 'from-cyan-200 via-indigo-400 to-purple-700',
    badgeBg: 'bg-indigo-700',
  },
  {
    id: 'cb-seat-4',
    name: 'CA_GAMIN..',
    fullName: 'CA GAMING 99',
    region: 'India Delhi',
    balance: 41620,
    vip: 4,
    sprite: '/assets/sprites/dvt/seat_3.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_5.png',
    side: 'right',
    ringClass: 'from-amber-200 via-yellow-400 to-orange-600',
    badgeBg: 'bg-amber-600',
  },
  {
    id: 'cb-seat-5',
    name: 'Khushpre..',
    fullName: 'Khushpreet Kaur',
    region: 'India Punjab',
    balance: 19840,
    vip: 3,
    sprite: '/assets/sprites/dvt/seat_2.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_3.png',
    side: 'right',
    ringClass: 'from-sky-200 via-cyan-400 to-blue-700',
    badgeBg: 'bg-sky-600',
  },
  {
    id: 'cb-seat-6',
    name: 'bigil mu..',
    fullName: 'bigil murugan',
    region: 'India Tamil Nadu',
    balance: 52300,
    vip: 4,
    sprite: '/assets/sprites/dvt/seat_5.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_2.png',
    side: 'right',
    ringClass: 'from-fuchsia-200 via-purple-400 to-indigo-700',
    badgeBg: 'bg-purple-700',
  },
];

// Initial 24-round history matching the exact bottom road icons in screenshots
export const INITIAL_CRICKET_HISTORY: CricketTeamId[] = [
  'csk', 'kkr', 'csk', 'pbks', 'csk', 'kkr',
  'srh', 'csk', 'kkr', 'rcb', 'csk', 'pbks',
  'csk', 'csk', 'kkr', 'csk', 'lsg', 'csk',
  'kkr', 'csk', 'dc', 'kkr', 'rcb', 'srh',
];
