export type LobbyCategory = 'ludo' | 'multipayer' | 'competition' | 'slots' | 'lottery';

export type ModalType =
  | null
  | 'free_gift'
  | 'scratch_card'
  | 'daily_bonus'
  | 'bonus_pot'
  | 'vip'
  | 'more'
  | 'lucky_spin'
  | 'ranking'
  | 'tiger_king'
  | 'gift_code'
  | 'free_cash'
  | 'add_cash'
  | 'withdraw'
  | 'refer'
  | 'mail'
  | 'records'
  | 'support'
  | 'settings';

export type GameBadge = 'NEW' | 'HOT' | null;

export interface GameItem {
  id: string;
  title: string;
  category: LobbyCategory;
  sprite: string;
  badge?: GameBadge;
  engine:
    | 'ludo'
    | 'duel'
    | 'crash'
    | 'roulette'
    | 'slots'
    | 'wingo'
    | 'mines'
    | 'plinko'
    | 'cards'
    | 'coming_soon';
  accentColor: string;
  subtitle?: string;
}

export interface TransactionRecord {
  id: string;
  type: 'win' | 'bet' | 'recharge' | 'withdraw' | 'bonus';
  title: string;
  amount: number;
  timestamp: string;
}

export interface LuckySpinRecord {
  id: string;
  mode: 'Free' | 'Ticket' | '₹100' | '₹300';
  prizeLabel: string;
  rewardType: 'cash' | 'puzzle' | 'phone';
  amount: number;
  timestamp: string;
}

export interface MailMessage {
  id: string;
  title: string;
  body: string;
  date: string;
  read: boolean;
  reward?: number;
  claimed?: boolean;
}

export interface PlayerState {
  playerName: string;
  playerId: string;
  balance: number;
  vipLevel: number;
  vipPoints: number;
  totalRecharged: number;
  bonusPotAvailable: number;
  bonusPotProgress: number;
  bonusPotGoal: number;
  bonusPotCollected: number;
  bonusPotWelcomeTotal: number;
  scratchReloadProgress: number;
  scratchCardsUnlocked: number;
  scratchCardsUsed: number;
  activeDailyCard: 'silver' | 'gold' | 'diamond' | null;
  dailyCardDaysLeft: number;
  dailyCardClaimedToday: boolean;
  freeGiftShares: number;
  freeGiftPacksBought: string[];
  vipClaimedDays: number[];
  vipCashbackAvailable: number;
  luckySpinTickets: number;
  luckySpinPuzzles: number;
  luckySpinPhones: number;
  luckySpinStreak: number;
  luckySpinLastFreeDate: string | null;
  luckySpinWagerTotal: number;
  luckySpinClaimedChallenges: string[];
  luckySpinRecords: LuckySpinRecord[];
  soundEnabled: boolean;
  musicEnabled: boolean;
  totalMatches: number;
  totalWins: number;
  totalLosses: number;
  transactions: TransactionRecord[];
  mails: MailMessage[];
}
