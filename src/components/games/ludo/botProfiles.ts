import profileData from '../../../data/ludoBotProfiles.json';

export type BotMode = 'Ludo 2 Players' | 'Ludo 4 Players' | 'Snakes & Ladders';
export type BotStats = { total: number; win: number; lose: number; winRate: number };
export type BotProfile = {
  id: string;
  name: string;
  gender: 'male' | 'female';
  avatarIndex: number;
  avatarUrl: string;
  vipLevel: number;
  demoBalance: number;
  stats: Record<BotMode, BotStats>;
};

const profiles = profileData as BotProfile[];
const male = profiles.filter(p => p.gender === 'male');
const female = profiles.filter(p => p.gender === 'female');

/** Random, distinct bot identities, mixing both gender pools in four-player matches. */
export function chooseBotProfiles(count: number): BotProfile[] {
  const selected: BotProfile[] = [];
  const firstGender = Math.random() < 0.5 ? 'male' : 'female';
  for (let i = 0; i < count; i++) {
    const gender = i % 2 === 0 ? firstGender : firstGender === 'male' ? 'female' : 'male';
    const candidates = (gender === 'male' ? male : female).filter(p => !selected.some(s => s.id === p.id));
    selected.push(candidates[Math.floor(Math.random() * candidates.length)]);
  }
  return selected;
}

type Delta = { win: number; lose: number; balance: number };
type BotHistory = Record<string, Partial<Record<BotMode, Delta>>>;
const STORE_KEY = 'halo-practice-bot-stats-v2';

function readHistory(): BotHistory {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

export function getBotStats(profile: BotProfile, mode: BotMode): BotStats & { balance: number } {
  const history = readHistory()[profile.id] || {};
  const record = history[mode];
  const base = profile.stats[mode];
  const win = base.win + (record?.win ?? 0);
  const lose = base.lose + (record?.lose ?? 0);
  const total = win + lose;
  const balance = profile.demoBalance + Object.values(history).reduce((sum, entry) => sum + (entry?.balance ?? 0), 0);
  return { total, win, lose, winRate: total ? Number((100 * win / total).toFixed(2)) : 0, balance: Math.max(0, balance) };
}

/** Simulated opponent statistics are local; never modify a human player's wallet or match history. */
export function recordBotMatch(profile: BotProfile, mode: BotMode, won: boolean, entry: number, payout: number) {
  const history = readHistory();
  const records = history[profile.id] || {};
  const old = records[mode] || { win: 0, lose: 0, balance: 0 };
  records[mode] = {
    win: old.win + (won ? 1 : 0),
    lose: old.lose + (won ? 0 : 1),
    balance: old.balance + payout - entry,
  };
  history[profile.id] = records;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(history)); } catch { /* Local storage may be unavailable. */ }
}
