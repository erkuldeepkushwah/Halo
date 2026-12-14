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
  | 'settings'
  | 'profile';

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
  type: 'win' | 'bet' | 'recharge' | 'withdraw' | 'bonus' | 'purchase' | 'refund';
  title: string;
  amount: number;
  timestamp: string;
  withdrawableDelta?: number;
  entryId?: string;
}

export interface GamePlayRecord {
  id: string;
  gameName: string;
  detail: string;
  betAmount: number;
  netAmount: number;
  result: 'win' | 'loss';
  timestamp: string;
}

export type DailyCardId = 'silver' | 'gold' | 'diamond';

export interface ActiveDailyCardInfo {
  daysLeft: number;
  claimedToday: boolean;
}

export type ActiveDailyCardsMap = Record<DailyCardId, ActiveDailyCardInfo | null>;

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

export interface DemoBankVerification {
  sampleAccount: 'example-1' | 'example-2';
  submittedAt: number;
  reviewAt: number;
  status: 'pending' | 'verified';
}

export interface DemoWithdrawalRequest {
  id: string;
  amount: number;
  sampleAccount: DemoBankVerification['sampleAccount'];
  submittedAt: number;
  reviewAt: number;
  status: 'pending' | 'demo-complete';
}

export interface PlayerState {
  playerName: string;
  playerId: string;
  boundPhone?: string | null;
  language?: string;
  avatarUrl?: string;
  balance: number;
  withdrawableBalance: number;
  demoBankVerification: DemoBankVerification | null;
  demoWithdrawalRequests: DemoWithdrawalRequest[];
  vipLevel: number;
  vipPoints: number;
  totalRecharged: number;
  bonusPotAvailable: number;
  bonusPotProgress: number;
  bonusPotGoal: number;
  bonusPotCollected: number;
  bonusPotWelcomeTotal: number;
  gullakBalance: number;
  gullakTotalWagered: number;
  gullakTotalCollected: number;
  scratchReloadProgress: number;
  scratchCardsUnlocked: number;
  scratchCardsUsed: number;
  scratchValidityStartDate: string | null;
  scratchLastClaimedDate: string | null;
  scratchDaysClaimed: number;
  scratchTodayReward: { date: string; amount: number } | null;
  activeDailyCard: DailyCardId | null;
  dailyCardDaysLeft: number;
  dailyCardClaimedToday: boolean;
  activeDailyCards: ActiveDailyCardsMap;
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
  tigerKingBetMilestonesClaimed?: number;
  luckySpinClaimedChallenges: string[];
  luckySpinRecords: LuckySpinRecord[];
  soundEnabled: boolean;
  musicEnabled: boolean;
  totalMatches: number;
  totalWins: number;
  totalLosses: number;
  gameHistory: GamePlayRecord[];
  transactions: TransactionRecord[];
  mails: MailMessage[];
}

export interface TigerKingEntry {
  id: string;
  name: string;
  totalWon: number;
  vip: number;
  avatar: string;
  ringClass: string;
  badgeBg: string;
  isSelf?: boolean;
}
