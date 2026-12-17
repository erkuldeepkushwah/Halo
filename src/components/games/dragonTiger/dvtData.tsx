import React from 'react';
import GAME_BOT_PROFILES from '../../../data/gameBotProfiles.json';

export type DvtOutcome = 'D' | 'T' | 'Tie';

type GameBotProfile = { name: string; avatarIndex: number; vipLevel: number; demoBalance: number; isBot: boolean };
const BOT_AVATARS = [
  '/assets/sprites/avatar.png',
  '/assets/sprites/dvt/seat_1.png',
  '/assets/sprites/dvt/seat_2.png',
  '/assets/sprites/dvt/seat_3.png',
  '/assets/sprites/dvt/seat_4.png',
  '/assets/sprites/dvt/seat_5.png',
];
const BOT_RING_CLASSES = [
  'from-amber-200 via-amber-400 to-orange-600',
  'from-fuchsia-200 via-purple-400 to-indigo-700',
  'from-sky-200 via-cyan-400 to-blue-700',
  'from-cyan-200 via-indigo-400 to-purple-700',
  'from-amber-200 via-yellow-400 to-orange-600',
  'from-yellow-200 via-amber-400 to-red-600',
];
const BOT_BADGE_CLASSES = ['bg-amber-600', 'bg-purple-700', 'bg-sky-600', 'bg-indigo-700', 'bg-amber-600', 'bg-red-600'];
const GAME_BOT_PROFILE_POOL = GAME_BOT_PROFILES as GameBotProfile[];

function shuffledBotProfiles(): GameBotProfile[] {
  const pool = [...GAME_BOT_PROFILE_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

function availableBotProfiles(activeNames: Set<string>): GameBotProfile[] {
  const available = GAME_BOT_PROFILE_POOL.filter((profile) => !activeNames.has(profile.name));
  return available.length ? available : GAME_BOT_PROFILE_POOL;
}

function pickBotProfile(activeNames = new Set<string>()): GameBotProfile {
  const pool = availableBotProfiles(activeNames);
  return pool[Math.floor(Math.random() * pool.length)];
}

function profileAvatar(profile: GameBotProfile): string {
  return BOT_AVATARS[profile.avatarIndex] ?? BOT_AVATARS[0];
}

function profileSeatFields(profile: GameBotProfile) {
  const avatarIndex = Math.min(Math.max(profile.avatarIndex, 0), BOT_RING_CLASSES.length - 1);
  return {
    name: profile.name,
    fullName: profile.name,
    region: 'India',
    vip: profile.vipLevel,
    balance: profile.demoBalance,
    sprite: profileAvatar(profile),
    frameSprite: `/assets/sprites/dvt/seat_frame_${Math.max(1, avatarIndex)}.png`,
    ringClass: BOT_RING_CLASSES[avatarIndex],
    badgeBg: BOT_BADGE_CLASSES[avatarIndex],
  };
}

export function createRandomGameBotProfiles(count: number): Array<{ name: string; vip: number; avatar: string }> {
  return shuffledBotProfiles().slice(0, Math.max(0, count)).map((profile) => ({
    name: profile.name,
    vip: profile.vipLevel,
    avatar: profileAvatar(profile),
  }));
}


export interface ChipDef {
  value: number;
  label: string;
  outer: string;
  inner: string;
  text: string;
  stripe: string;
}

export const ALL_DVT_CHIPS: ChipDef[] = [
  { value: 1, label: '1', outer: '#d96b1f', inner: '#f38c38', text: '#ffffff', stripe: '#fff1d6' },
  { value: 5, label: '5', outer: '#c92c56', inner: '#ea5278', text: '#ffffff', stripe: '#ffdbe5' },
  { value: 10, label: '10', outer: '#1a8f41', inner: '#27ba57', text: '#ffffff', stripe: '#d4ffe0' },
  { value: 20, label: '20', outer: '#a81263', inner: '#d42484', text: '#ffffff', stripe: '#ffd6ee' },
  { value: 50, label: '50', outer: '#146bc4', inner: '#2990f2', text: '#ffffff', stripe: '#d9eeff' },
  { value: 100, label: '100', outer: '#6e22c9', inner: '#9347eb', text: '#ffffff', stripe: '#ebd9ff' },
  { value: 500, label: '500', outer: '#c91818', inner: '#eb3434', text: '#ffffff', stripe: '#ffdede' },
  { value: 2000, label: '2000', outer: '#0b93a8', inner: '#18bfd6', text: '#ffffff', stripe: '#d6fbff' },
  { value: 5000, label: '5000', outer: '#222142', inner: '#3c3a6e', text: '#ffe169', stripe: '#ffe58f' },
  { value: 10000, label: '10K', outer: '#123e7a', inner: '#1f5da8', text: '#ffe169', stripe: '#ffe58f' },
];

export const CHIP_MAP: Record<number, ChipDef> = Object.fromEntries(
  ALL_DVT_CHIPS.map((c) => [c.value, c])
);

export const CasinoChip: React.FC<{
  value: number;
  size?: 'xs' | 'board' | 'sm' | 'md' | 'lg' | 'tray';
  selected?: boolean;
  dimmed?: boolean;
  className?: string;
}> = ({ value, size = 'md', selected = false, dimmed = false, className = '' }) => {
  const validVal = CHIP_MAP[value] ? value : 1;
  const dims =
    size === 'xs'
      ? 'w-7 h-7'
      : size === 'board'
      ? 'w-[34px] h-[34px]'
      : size === 'sm'
      ? 'w-9 h-9'
      : size === 'md'
      ? 'w-[46px] h-[46px] sm:w-[54px] sm:h-[54px]'
      : size === 'tray'
      ? 'w-[52px] h-[52px] min-[375px]:w-[58px] min-[375px]:h-[58px] sm:w-[62px] sm:h-[62px]'
      : 'w-[62px] h-[62px]';

  return (
    <div
      className={`relative rounded-full flex items-center justify-center select-none shrink-0 transition-transform duration-150 ${dims} ${
        selected
          ? '-translate-y-1.5 scale-105'
          : ''
      } ${className}`}
    >
      {/* Golden glowing halo behind selected chip matching reference photo */}
      {selected && (
        <span
          className="pointer-events-none absolute -inset-1.5 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(255,220,90,0.9) 45%, rgba(255,170,20,0.45) 68%, transparent 76%)',
          }}
        />
      )}
      <img
        src={`/assets/sprites/dvt/chip_${validVal}.png`}
        alt={`${CHIP_MAP[validVal].label} Chip`}
        referrerPolicy="no-referrer"
        className={`relative z-10 w-full h-full rounded-full object-contain drop-shadow-[0_3px_5px_rgba(0,0,0,0.65)] transition ${
          dimmed ? 'brightness-[0.55] saturate-[0.85]' : 'brightness-100'
        }`}
      />
    </div>
  );
};

export const ResultOctagon: React.FC<{
  outcome: DvtOutcome;
  size?: 'xs' | 'sm' | 'md';
  isNew?: boolean;
}> = ({ outcome, size = 'md', isNew = false }) => {
  const styles =
    outcome === 'D'
      ? 'from-[#5a75ff] via-[#344ee0] to-[#1f31a8] border-[#a7b9ff] text-white'
      : outcome === 'T'
      ? 'from-[#f4b158] via-[#d97e29] to-[#9c4c0e] border-[#ffdf9e] text-white'
      : 'from-[#51d951] via-[#27a327] to-[#156915] border-[#a6ffa6] text-white';

  const dim =
    size === 'xs'
      ? 'w-[19px] h-[19px] text-[9px]'
      : size === 'sm'
      ? 'w-[22px] h-[22px] text-[10px]'
      : 'w-[25px] h-[25px] text-[11px]';

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${isNew ? 'animate-road-drop' : ''}`}>
      {isNew && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 px-1 py-[0.5px] rounded-[2px] bg-red-600 text-[7.5px] font-black text-amber-200 leading-none shadow">
          NEW
        </span>
      )}
      <div
        className={`${dim} bg-gradient-to-b ${styles} border font-black flex items-center justify-center shadow-[0_2px_4px_rgba(0,0,0,0.55)]`}
        style={{
          clipPath:
            'polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)',
        }}
      >
        <span className={outcome === 'Tie' ? 'text-[8.5px] tracking-tighter' : ''}>
          {outcome}
        </span>
      </div>
    </div>
  );
};

export interface TableSeat {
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

export const TABLE_SEATS: TableSeat[] = [
  {
    id: 'seat-1',
    name: 'That kid..',
    fullName: 'That kid 99..',
    region: 'India Maharashtra',
    balance: 18420,
    vip: 4,
    sprite: '/assets/sprites/dvt/seat_1.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_1.png',
    side: 'left',
    ringClass: 'from-amber-200 via-amber-400 to-orange-600',
    badgeBg: 'bg-amber-600',
  },
  {
    id: 'seat-2',
    name: 'Ardeep K..',
    fullName: 'Ardeep Kumar',
    region: 'India Punjab',
    balance: 64890,
    vip: 7,
    sprite: '/assets/sprites/dvt/seat_2.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_2.png',
    side: 'left',
    ringClass: 'from-fuchsia-200 via-purple-400 to-indigo-700',
    badgeBg: 'bg-purple-700',
  },
  {
    id: 'seat-3',
    name: 'Drshan D..',
    fullName: 'Drshan Desai',
    region: 'India Gujarat',
    balance: 12950,
    vip: 3,
    sprite: '/assets/sprites/dvt/seat_3.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_3.png',
    side: 'left',
    ringClass: 'from-sky-200 via-cyan-400 to-blue-700',
    badgeBg: 'bg-sky-600',
  },
  {
    id: 'seat-4',
    name: 'Main Pag..',
    fullName: 'Main Pagal H..',
    region: 'India Meghalaya',
    balance: 25557,
    vip: 5,
    sprite: '/assets/sprites/dvt/seat_4.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_4.png',
    side: 'right',
    ringClass: 'from-cyan-200 via-indigo-400 to-purple-700',
    badgeBg: 'bg-indigo-700',
  },
  {
    id: 'seat-5',
    name: 'Ro NnU',
    fullName: 'Ro NnU Singh',
    region: 'India Delhi',
    balance: 31240,
    vip: 4,
    sprite: '/assets/sprites/dvt/seat_5.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_5.png',
    side: 'right',
    ringClass: 'from-amber-200 via-yellow-400 to-orange-600',
    badgeBg: 'bg-amber-600',
  },
  {
    id: 'seat-6',
    name: 'Love Alo..',
    fullName: 'Love Alone',
    region: 'India Karnataka',
    balance: 44780,
    vip: 8,
    sprite: '/assets/sprites/dvt/seat_6.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_6.png',
    side: 'right',
    ringClass: 'from-yellow-200 via-amber-400 to-red-600',
    badgeBg: 'bg-red-600',
  },
];

export function randomSeatBalance(): number {
  return 2000 + Math.floor(Math.random() * 3001);
}

export function pickSeatChip(balance: number): ChipDenom | 0 {
  if (balance < 1) return 0;
  const r = Math.random();
  let preferred: ChipDenom[] = [500, 100, 50, 20, 10, 5, 1];
  if (balance >= 2000 && r < 0.35) {
    preferred = [2000, 500, 100, 50, 20, 10, 5, 1];
  } else if (balance >= 500 && r < 0.65) {
    preferred = [500, 100, 50, 20, 10, 5, 1];
  } else if (balance >= 100) {
    preferred = [100, 50, 20, 10, 5, 1];
  } else {
    preferred = [50, 20, 10, 5, 1];
  }
  const affordable = preferred.filter((v) => v <= balance);
  if (affordable.length === 0) return 0;
  const pickIdx = Math.min(
    affordable.length - 1,
    Math.floor(Math.pow(Math.random(), 1.35) * affordable.length)
  );
  return affordable[pickIdx];
}

export function pickCrowdChip(isHighOdds = false): ChipDenom {
  const pool: ChipDenom[] = isHighOdds ? [10, 20, 50, 100, 500] : [20, 50, 100, 500, 2000];
  return pool[Math.floor(Math.random() * pool.length)];
}

const NEW_PLAYER_POOL: Array<Omit<TableSeat, 'id' | 'side' | 'balance'>> = [
  {
    name: 'Vikash S..',
    fullName: 'Vikash Sharma',
    region: 'India Rajasthan',
    vip: 5,
    sprite: '/assets/sprites/dvt/seat_1.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_1.png',
    ringClass: 'from-amber-200 via-amber-400 to-orange-600',
    badgeBg: 'bg-amber-600',
  },
  {
    name: 'Priya R..',
    fullName: 'Priya Rajput',
    region: 'India Haryana',
    vip: 6,
    sprite: '/assets/sprites/dvt/seat_2.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_2.png',
    ringClass: 'from-fuchsia-200 via-purple-400 to-indigo-700',
    badgeBg: 'bg-purple-700',
  },
  {
    name: 'Rohan V..',
    fullName: 'Rohan Verma',
    region: 'India Madhya Pradesh',
    vip: 4,
    sprite: '/assets/sprites/dvt/seat_3.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_3.png',
    ringClass: 'from-sky-200 via-cyan-400 to-blue-700',
    badgeBg: 'bg-sky-600',
  },
  {
    name: 'Ananya K..',
    fullName: 'Ananya Kapoor',
    region: 'India Mumbai',
    vip: 7,
    sprite: '/assets/sprites/dvt/seat_4.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_4.png',
    ringClass: 'from-cyan-200 via-indigo-400 to-purple-700',
    badgeBg: 'bg-indigo-700',
  },
  {
    name: 'Sandeep M',
    fullName: 'Sandeep Maurya',
    region: 'India Uttar Pradesh',
    vip: 5,
    sprite: '/assets/sprites/dvt/seat_5.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_5.png',
    ringClass: 'from-amber-200 via-yellow-400 to-orange-600',
    badgeBg: 'bg-amber-600',
  },
  {
    name: 'Karan J..',
    fullName: 'Karan Joshi',
    region: 'India Gujarat',
    vip: 6,
    sprite: '/assets/sprites/dvt/seat_6.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_6.png',
    ringClass: 'from-yellow-200 via-amber-400 to-red-600',
    badgeBg: 'bg-red-600',
  },
  {
    name: 'Neha Sis.',
    fullName: 'Neha Sisodia',
    region: 'India Delhi',
    vip: 4,
    sprite: '/assets/sprites/dvt/seat_3.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_3.png',
    ringClass: 'from-sky-200 via-cyan-400 to-blue-700',
    badgeBg: 'bg-sky-600',
  },
  {
    name: 'Ajmal Sh..',
    fullName: 'Ajmal Sheikh',
    region: 'India Maharashtra',
    vip: 7,
    sprite: '/assets/sprites/dvt/seat_4.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_4.png',
    ringClass: 'from-fuchsia-200 via-purple-400 to-indigo-700',
    badgeBg: 'bg-purple-700',
  },
  {
    name: 'AdhEeRa',
    fullName: 'AdhEeRa Singh',
    region: 'India Punjab',
    vip: 8,
    sprite: '/assets/sprites/dvt/seat_1.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_1.png',
    ringClass: 'from-yellow-200 via-amber-400 to-red-600',
    badgeBg: 'bg-red-600',
  },
  {
    name: 'Pushkar',
    fullName: 'Pushkar Patel',
    region: 'India Bihar',
    vip: 6,
    sprite: '/assets/sprites/dvt/seat_2.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_2.png',
    ringClass: 'from-amber-200 via-orange-400 to-red-600',
    badgeBg: 'bg-amber-600',
  },
  {
    name: 'Yatharth..',
    fullName: 'Yatharth Gupta',
    region: 'India Karnataka',
    vip: 6,
    sprite: '/assets/sprites/dvt/seat_5.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_5.png',
    ringClass: 'from-amber-200 via-yellow-400 to-orange-600',
    badgeBg: 'bg-amber-600',
  },
  {
    name: 'AmAyArA',
    fullName: 'AmAyArA Khan',
    region: 'India Telangana',
    vip: 5,
    sprite: '/assets/sprites/dvt/seat_6.png',
    frameSprite: '/assets/sprites/dvt/seat_frame_6.png',
    ringClass: 'from-cyan-200 via-indigo-400 to-purple-700',
    badgeBg: 'bg-indigo-700',
  },
];

export function createInitialSeatsFrom(baseSeats: TableSeat[]): TableSeat[] {
  const profiles = shuffledBotProfiles();
  return baseSeats.map((seat, index) => ({
    ...seat,
    ...profileSeatFields(profiles[index % profiles.length]),
    id: seat.id,
    side: seat.side,
  }));
}

export function createInitialTableSeats(): TableSeat[] {
  return createInitialSeatsFrom(TABLE_SEATS);
}

export function createReplacementSeat(
  previousSeat: TableSeat,
  activeNames: Set<string>
): TableSeat {
  const profile = pickBotProfile(activeNames);
  return {
    ...previousSeat,
    ...profileSeatFields(profile),
    id: previousSeat.id,
    side: previousSeat.side,
  };
}

export interface OnlinePlayerEntry {
  id: string;
  name: string;
  region: string;
  vip: number;
  balance: number;
  totalWon?: number;
  lastWin?: number;
  sprite: string;
  ringClass: string;
  badgeBg: string;
  crown?: boolean;
}

export const ONLINE_PLAYERS: OnlinePlayerEntry[] = [
  {
    id: 'on-1',
    name: '17 6A Re..',
    region: 'India Mumbai',
    vip: 7,
    balance: 3420,
    sprite: '/assets/sprites/dvt/seat_1.png',
    ringClass: 'from-fuchsia-200 via-purple-400 to-indigo-700',
    badgeBg: 'bg-purple-700',
  },
  {
    id: 'on-2',
    name: 'Vinay Ja..',
    region: 'India Uttar Pradesh',
    vip: 8,
    balance: 4650,
    sprite: '/assets/sprites/dvt/seat_4.png',
    ringClass: 'from-yellow-200 via-amber-400 to-red-600',
    badgeBg: 'bg-red-600',
    crown: true,
  },
  {
    id: 'on-3',
    name: 'An_ aNd',
    region: 'India Bihar',
    vip: 6,
    balance: 2830,
    sprite: '/assets/sprites/dvt/seat_3.png',
    ringClass: 'from-amber-200 via-orange-400 to-red-600',
    badgeBg: 'bg-red-600',
  },
  {
    id: 'on-4',
    name: 'Vruttu S..',
    region: 'India Gujarat',
    vip: 6,
    balance: 4185,
    sprite: '/assets/sprites/dvt/seat_4.png',
    ringClass: 'from-amber-200 via-orange-400 to-red-600',
    badgeBg: 'bg-red-600',
  },
  {
    id: 'on-5',
    name: 'dog love..',
    region: 'India Rajasthan',
    vip: 8,
    balance: 4880,
    sprite: '/assets/sprites/dvt/seat_2.png',
    ringClass: 'from-yellow-200 via-amber-400 to-red-600',
    badgeBg: 'bg-red-600',
    crown: true,
  },
  {
    id: 'on-6',
    name: 'vibha',
    region: 'India Meghalaya',
    vip: 10,
    balance: 2560,
    sprite: '/assets/sprites/dvt/seat_2.png',
    ringClass: 'from-rose-200 via-amber-300 to-red-600',
    badgeBg: 'bg-red-600',
    crown: true,
  },
];

const ONLINE_REPLACEMENT_POOL: Array<Omit<OnlinePlayerEntry, 'id' | 'balance' | 'totalWon'>> = [
  {
    name: 'Manish K..',
    region: 'India Delhi',
    vip: 6,
    sprite: '/assets/sprites/dvt/seat_1.png',
    ringClass: 'from-amber-200 via-orange-400 to-red-600',
    badgeBg: 'bg-red-600',
  },
  {
    name: 'Pooja S..',
    region: 'India Punjab',
    vip: 7,
    sprite: '/assets/sprites/dvt/seat_2.png',
    ringClass: 'from-fuchsia-200 via-purple-400 to-indigo-700',
    badgeBg: 'bg-purple-700',
    crown: true,
  },
  {
    name: 'Suraj Y..',
    region: 'India Bihar',
    vip: 5,
    sprite: '/assets/sprites/dvt/seat_3.png',
    ringClass: 'from-sky-200 via-cyan-400 to-blue-700',
    badgeBg: 'bg-sky-600',
  },
  {
    name: 'Kavya R..',
    region: 'India Maharashtra',
    vip: 8,
    sprite: '/assets/sprites/dvt/seat_4.png',
    ringClass: 'from-yellow-200 via-amber-400 to-red-600',
    badgeBg: 'bg-red-600',
    crown: true,
  },
  {
    name: 'Deepak T..',
    region: 'India Haryana',
    vip: 6,
    sprite: '/assets/sprites/dvt/seat_5.png',
    ringClass: 'from-amber-200 via-yellow-400 to-orange-600',
    badgeBg: 'bg-amber-600',
  },
  {
    name: 'Nisha G..',
    region: 'India Gujarat',
    vip: 7,
    sprite: '/assets/sprites/dvt/seat_6.png',
    ringClass: 'from-rose-200 via-amber-300 to-red-600',
    badgeBg: 'bg-red-600',
  },
  {
    name: 'Harsh P..',
    region: 'India Rajasthan',
    vip: 5,
    sprite: '/assets/sprites/dvt/seat_1.png',
    ringClass: 'from-cyan-200 via-indigo-400 to-purple-700',
    badgeBg: 'bg-indigo-700',
  },
  {
    name: 'Riya V..',
    region: 'India Karnataka',
    vip: 9,
    sprite: '/assets/sprites/dvt/seat_2.png',
    ringClass: 'from-yellow-200 via-amber-400 to-red-600',
    badgeBg: 'bg-red-600',
    crown: true,
  },
];

export function createInitialOnlinePlayers(): OnlinePlayerEntry[] {
  return shuffledBotProfiles().slice(0, 6).map((profile, index) => ({
    id: `on-${index + 1}`,
    ...profileSeatFields(profile),
    totalWon: 0,
  }));
}

export function createReplacementOnlinePlayer(
  activeNames: Set<string>
): OnlinePlayerEntry {
  const profile = pickBotProfile(activeNames);
  return {
    id: `on-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ...profileSeatFields(profile),
    totalWon: 0,
  };
}

export const TOP_WINNERS: OnlinePlayerEntry[] = [
  {
    id: 'win-1',
    name: '17 6A Re..',
    region: 'India Mumbai',
    vip: 7,
    balance: 148250.0,
    sprite: '/assets/sprites/dvt/seat_1.png',
    ringClass: 'from-fuchsia-200 via-purple-400 to-indigo-700',
    badgeBg: 'bg-purple-700',
    crown: true,
  },
  {
    id: 'win-2',
    name: 'dog love..',
    region: 'India Rajasthan',
    vip: 8,
    balance: 92410.5,
    sprite: '/assets/sprites/dvt/seat_2.png',
    ringClass: 'from-yellow-200 via-amber-400 to-red-600',
    badgeBg: 'bg-red-600',
    crown: true,
  },
  {
    id: 'win-3',
    name: 'Vruttu S..',
    region: 'India Gujarat',
    vip: 6,
    balance: 68900.0,
    sprite: '/assets/sprites/dvt/seat_4.png',
    ringClass: 'from-amber-200 via-orange-400 to-red-600',
    badgeBg: 'bg-red-600',
  },
  {
    id: 'win-4',
    name: 'vibha',
    region: 'India Meghalaya',
    vip: 10,
    balance: 54320.25,
    sprite: '/assets/sprites/dvt/seat_2.png',
    ringClass: 'from-rose-200 via-amber-300 to-red-600',
    badgeBg: 'bg-red-600',
    crown: true,
  },
  {
    id: 'win-5',
    name: 'Ardeep K..',
    region: 'India Punjab',
    vip: 7,
    balance: 39180.0,
    sprite: '/assets/sprites/dvt/seat_2.png',
    ringClass: 'from-fuchsia-200 via-purple-400 to-indigo-700',
    badgeBg: 'bg-purple-700',
  },
  {
    id: 'win-6',
    name: 'Main Pagal H..',
    region: 'India Meghalaya',
    vip: 5,
    balance: 25557.0,
    sprite: '/assets/sprites/dvt/seat_4.png',
    ringClass: 'from-cyan-200 via-indigo-400 to-purple-700',
    badgeBg: 'bg-indigo-700',
  },
];

export const MAGIC_GIFTS = [
  { id: 'beer', icon: '🍺', label: 'Beer Cheers' },
  { id: 'alarm', icon: '⏰', label: 'Wake Up' },
  { id: 'slipper', icon: '🩴', label: 'Slipper' },
  { id: 'rooster', icon: '🐓', label: 'Rooster' },
  { id: 'fire', icon: '🔥', label: 'Fire Rage' },
  { id: 'bucket', icon: '🪣', label: 'Splash' },
  { id: 'thumb', icon: '👍', label: 'Nice Play' },
  { id: 'tomato', icon: '🍅', label: 'Tomato' },
  { id: 'bomb', icon: '💣', label: 'Bomb' },
  { id: 'rose', icon: '🌹', label: 'Rose' },
];

// Initial 50-round history: 20 Dragon (40%), 26 Tiger (52%), 4 Tie (8%) matching Trend screenshot!
export const INITIAL_DVT_HISTORY: DvtOutcome[] = [
  'D', 'T', 'T', 'T', 'D',
  'D', 'D', 'T', 'Tie', 'T',
  'T', 'D', 'T', 'T', 'D',
  'T', 'T', 'D', 'Tie', 'D',
  'T', 'D', 'D', 'D', 'T',
  'T', 'D', 'T', 'D', 'T',
  'T', 'T', 'D', 'T', 'T',
  'D', 'T', 'T', 'T', 'D',
  'D', 'Tie', 'Tie', 'D', 'D',
  'T', 'T', 'T', 'D', 'T',
];

export interface PlayingCard {
  rank: number; // 1 = A ... 13 = K
  label: string;
  suit: '♠' | '♥' | '♦' | '♣';
  isRed: boolean;
}

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS: Array<'♠' | '♥' | '♦' | '♣'> = ['♠', '♥', '♦', '♣'];

export const CARD_DECK: PlayingCard[] = RANKS.flatMap((label, index) =>
  SUITS.map(suit => ({ rank: index + 1, label, suit, isRed: suit === '♥' || suit === '♦' }))
);

export function drawRandomCard(): PlayingCard {
  const rankIndex = Math.floor(Math.random() * RANKS.length);
  const suitIndex = Math.floor(Math.random() * SUITS.length);
  return { ...CARD_DECK[rankIndex * SUITS.length + suitIndex] };
}

export const DVT_EMOTES = [
  { id: 'cool', emoji: '😎', label: 'Cool' },
  { id: 'shock', emoji: '😳', label: 'Whoa' },
  { id: 'love', emoji: '😍', label: 'Love' },
  { id: 'cry', emoji: '😭', label: 'Cry' },
  { id: 'shush', emoji: '🤫', label: 'Secret' },
  { id: 'angry', emoji: '😡', label: 'Angry' },
  { id: 'devil', emoji: '😈', label: 'Devil' },
  { id: 'grin', emoji: '😁', label: 'Grin' },
  { id: 'ace', emoji: '🃏', label: 'Ace!' },
  { id: 'sweat', emoji: '😅', label: 'Close!' },
  { id: 'ghost', emoji: '👀', label: 'Watch' },
  { id: 'hmm', emoji: '🤨', label: 'Hmm' },
];

export const QUICK_CHAT_LINES = [
  "I'm here, hello everyone!",
  'All in on Dragon!',
  'Tiger King streak incoming!',
  'Watch out for Tie 1:9!',
  'Nice win everyone!',
  'Let the showdown begin!',
];

export type ChipDenom = 1 | 5 | 10 | 20 | 50 | 100 | 500 | 2000 | 5000 | 10000;

export const ALL_CHIPS: ChipDenom[] = [1, 5, 10, 20, 50, 100, 500, 2000, 5000, 10000];

export const CHIP_META: Record<ChipDenom, { label: string; sprite: string }> = {
  1: { label: '1', sprite: '/assets/sprites/dvt/chip_1.png' },
  5: { label: '5', sprite: '/assets/sprites/dvt/chip_5.png' },
  10: { label: '10', sprite: '/assets/sprites/dvt/chip_10.png' },
  20: { label: '20', sprite: '/assets/sprites/dvt/chip_20.png' },
  50: { label: '50', sprite: '/assets/sprites/dvt/chip_50.png' },
  100: { label: '100', sprite: '/assets/sprites/dvt/chip_100.png' },
  500: { label: '500', sprite: '/assets/sprites/dvt/chip_500.png' },
  2000: { label: '2000', sprite: '/assets/sprites/dvt/chip_2000.png' },
  5000: { label: '5000', sprite: '/assets/sprites/dvt/chip_5000.png' },
  10000: { label: '10K', sprite: '/assets/sprites/dvt/chip_10000.png' },
};

export const DVT_SEATS = TABLE_SEATS;

export const TICKER_MESSAGES = [
  { vip: 'VIP5 Aniket Singh', amount: '₹11,003', game: 'Andar & Bahar' },
  { vip: 'VIP4 Ali', amount: '₹11,892', game: 'Dragon Vs Tiger' },
  { vip: 'VIP4 N.K.GAMING', amount: '₹1,736', game: 'Cricket Battle' },
  { vip: 'VIP4 Suvankar T...', amount: '₹4,116', game: 'Zoo Roulette' },
  { vip: 'VIP5 Physics De...', amount: '₹3,972', game: 'Andar & Bahar' },
  { vip: 'VIP3 Dulare...', amount: '₹5,589', game: 'Car Roulette' },
];

