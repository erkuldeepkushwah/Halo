import React from 'react';

export type DvtOutcome = 'D' | 'T' | 'Tie';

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
  size?: 'xs' | 'sm' | 'md' | 'lg';
  selected?: boolean;
  dimmed?: boolean;
  className?: string;
}> = ({ value, size = 'md', selected = false, dimmed = false, className = '' }) => {
  const chip = CHIP_MAP[value] || ALL_DVT_CHIPS[0];
  const dims =
    size === 'xs'
      ? 'w-6 h-6 text-[7px]'
      : size === 'sm'
      ? 'w-8 h-8 text-[9px]'
      : size === 'md'
      ? 'w-[50px] h-[50px] text-[13px]'
      : 'w-[58px] h-[58px] text-[15px]';

  return (
    <div
      className={`relative rounded-full flex flex-col items-center justify-center font-black select-none shrink-0 transition-transform ${dims} ${
        selected
          ? '-translate-y-1.5 scale-108 shadow-[0_0_16px_rgba(255,222,89,0.95)] ring-2 ring-amber-300'
          : 'shadow-[0_3px_6px_rgba(0,0,0,0.55)]'
      } ${dimmed ? 'opacity-50' : ''} ${className}`}
      style={{
        background: `repeating-conic-gradient(${chip.outer} 0deg 30deg, ${chip.stripe} 30deg 45deg)`,
        padding: size === 'xs' ? '2px' : size === 'sm' ? '2.5px' : '4px',
      }}
    >
      <div
        className="w-full h-full rounded-full flex flex-col items-center justify-center border border-white/50 shadow-inner leading-none"
        style={{
          background: `radial-gradient(circle at 35% 30%, ${chip.inner}, ${chip.outer})`,
          color: chip.text,
        }}
      >
        <span className="font-arcade tracking-tight drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]">
          {chip.label}
        </span>
        {size !== 'xs' && (
          <span
            className={`${
              size === 'sm' ? 'text-[5.5px]' : 'text-[7.5px]'
            } font-extrabold opacity-90 tracking-wider`}
          >
            CHIP
          </span>
        )}
      </div>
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
    <div className="relative inline-flex items-center justify-center shrink-0">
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
    side: 'right',
    ringClass: 'from-amber-200 via-yellow-400 to-orange-600',
    badgeBg: 'bg-amber-600',
  },
  {
    id: 'seat-6',
    name: 'Kamala B..',
    fullName: 'Kamala B..',
    region: 'India Karnataka',
    balance: 14780,
    vip: 3,
    sprite: '/assets/sprites/dvt/seat_6.png',
    side: 'right',
    ringClass: 'from-sky-200 via-blue-400 to-indigo-700',
    badgeBg: 'bg-blue-600',
  },
];

export interface OnlinePlayerEntry {
  id: string;
  name: string;
  region: string;
  vip: number;
  balance: number;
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
    balance: 324410.92,
    sprite: '/assets/sprites/dvt/seat_1.png',
    ringClass: 'from-fuchsia-200 via-purple-400 to-indigo-700',
    badgeBg: 'bg-purple-700',
  },
  {
    id: 'on-2',
    name: 'Vinay Ja..',
    region: 'India Uttar Pradesh',
    vip: 8,
    balance: 26445.02,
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
    balance: 15537.81,
    sprite: '/assets/sprites/dvt/seat_3.png',
    ringClass: 'from-amber-200 via-orange-400 to-red-600',
    badgeBg: 'bg-red-600',
  },
  {
    id: 'on-4',
    name: 'Vruttu S..',
    region: 'India Gujarat',
    vip: 6,
    balance: 60485.08,
    sprite: '/assets/sprites/dvt/seat_4.png',
    ringClass: 'from-amber-200 via-orange-400 to-red-600',
    badgeBg: 'bg-red-600',
  },
  {
    id: 'on-5',
    name: 'dog love..',
    region: 'India Rajasthan',
    vip: 8,
    balance: 83683.72,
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
    balance: 45681.16,
    sprite: '/assets/sprites/dvt/seat_2.png',
    ringClass: 'from-rose-200 via-amber-300 to-red-600',
    badgeBg: 'bg-red-600',
    crown: true,
  },
];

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

export function drawRandomCard(): PlayingCard {
  const idx = Math.floor(Math.random() * 13);
  const suit = SUITS[Math.floor(Math.random() * 4)];
  return {
    rank: idx + 1,
    label: RANKS[idx],
    suit,
    isRed: suit === '♥' || suit === '♦',
  };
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
