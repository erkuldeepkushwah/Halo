import { PlayerState } from '../types/app';

// Daily scratch cards reset at midnight IST without a pass expiry.
export function getScratchDateKey(date: Date = new Date()): string {
  return new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}
export const GULLAK_CASHBACK_RATE = 0.005; // 0.5% of every bet
const GULLAK_SCALE = 10000; // 4-decimal fixed-point precision (0.0001)

/**
 * Returns local calendar date string in YYYY-MM-DD format.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Whole calendar days elapsed from startDateKey to currentDateKey.
 */
export function diffCalendarDays(startDateKey: string, currentDateKey: string): number {
  const [sy, sm, sd] = startDateKey.split('-').map(Number);
  const [cy, cm, cd] = currentDateKey.split('-').map(Number);
  if (!sy || !sm || !sd || !cy || !cm || !cd) return 0;
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const currUtc = Date.UTC(cy, cm - 1, cd);
  return Math.max(0, Math.floor((currUtc - startUtc) / 86_400_000));
}

export interface ScratchCardStatus {
  validityStartDate: string;
  dayNumber: number; // 1..30 (or 31+ when expired)
  daysRemaining: number; // 0..30
  cardsClaimed: number;
  claimedToday: boolean;
  isExpired: boolean;
  canScratchToday: boolean;
}

/**
 * Computes the user's daily Scratch Card eligibility under the
 * one free card per day rule.
 */
export function getScratchCardStatus(
  state: Pick<
    PlayerState,
    'scratchValidityStartDate' | 'scratchLastClaimedDate' | 'scratchDaysClaimed'
  >,
  todayKey: string = getScratchDateKey()
): ScratchCardStatus {
  const validityStartDate = state.scratchValidityStartDate || todayKey;
  const daysElapsed = diffCalendarDays(validityStartDate, todayKey);
  const dayNumber = daysElapsed + 1;
  const cardsClaimed = Math.max(0, state.scratchDaysClaimed || 0);
  const isExpired = false; // Daily cards do not expire permanently.
  const daysRemaining = 1;
  const claimedToday = state.scratchLastClaimedDate === todayKey;
  const canScratchToday = !isExpired && !claimedToday;

  return {
    validityStartDate,
    dayNumber,
    daysRemaining,
    cardsClaimed,
    claimedToday,
    isExpired,
    canScratchToday,
  };
}

/**
 * Deterministically picks a weighted cash reward for a daily scratch card.
 */
export function pickDailyScratchReward(rng: () => number = Math.random): number {
  const roll = rng();
  if (roll < 0.7) return Number((1 + Math.floor(rng() * 10)).toFixed(2)); // ₹1..₹10 (70%)
  if (roll < 0.92) return Number((20 + Math.floor(rng() * 31)).toFixed(2)); // ₹20..₹50 (22%)
  if (roll < 0.995) return Number((100 + Math.floor(rng() * 101)).toFixed(2)); // ₹100..₹200 (7.5%)
  return 10000; // ₹10,000 (0.5%)
}

/**
 * Applies a completed daily scratch card reveal to PlayerState:
 * enforces 1-per-day and credits cash directly to main wallet.
 */
export function applyDailyScratchClaim(
  state: Pick<
    PlayerState,
    | 'balance'
    | 'scratchValidityStartDate'
    | 'scratchLastClaimedDate'
    | 'scratchDaysClaimed'
    | 'scratchCardsUsed'
    | 'scratchTodayReward'
  >,
  amount: number,
  todayKey: string = getLocalDateKey()
): {
  ok: boolean;
  reason?: string;
  creditedAmount: number;
  nextBalance: number;
  validityStartDate: string;
  scratchLastClaimedDate: string | null;
  scratchDaysClaimed: number;
  scratchCardsUsed: number;
} {
  const status = getScratchCardStatus(state, todayKey);
  if (status.isExpired) {
    return {
      ok: false,
      reason: '30-day scratch card validity has ended.',
      creditedAmount: 0,
      nextBalance: state.balance,
      validityStartDate: status.validityStartDate,
      scratchLastClaimedDate: state.scratchLastClaimedDate,
      scratchDaysClaimed: status.cardsClaimed,
      scratchCardsUsed: state.scratchCardsUsed,
    };
  }
  if (status.claimedToday) {
    return {
      ok: false,
      reason: 'Daily scratch card already claimed today. Come back tomorrow!',
      creditedAmount: 0,
      nextBalance: state.balance,
      validityStartDate: status.validityStartDate,
      scratchLastClaimedDate: state.scratchLastClaimedDate,
      scratchDaysClaimed: status.cardsClaimed,
      scratchCardsUsed: state.scratchCardsUsed,
    };
  }

  const safeAmount = Math.max(0, Number(amount.toFixed(2)));
  return {
    ok: true,
    creditedAmount: safeAmount,
    nextBalance: Number((state.balance + safeAmount).toFixed(2)),
    validityStartDate: status.validityStartDate,
    scratchLastClaimedDate: todayKey,
    scratchDaysClaimed: status.cardsClaimed + 1,
    scratchCardsUsed: (state.scratchCardsUsed || 0) + 1,
  };
}

/**
 * Calculates exact 0.5% Gullak (Piggy Bank) cashback for any bet amount
 * using 4-decimal fixed-point math so small bets never lose fractional value.
 */
export function calculateGullakCashback(betAmount: number): number {
  if (!Number.isFinite(betAmount) || betAmount <= 0) return 0;
  const units = Math.round(betAmount * GULLAK_CASHBACK_RATE * GULLAK_SCALE);
  return units / GULLAK_SCALE;
}

/**
 * Adds 0.5% of a bet amount to the existing Gullak balance without floating-point drift.
 */
export function accumulateGullakBalance(currentGullak: number, betAmount: number): {
  added: number;
  nextGullakBalance: number;
} {
  const safeCurrent = Number.isFinite(currentGullak) && currentGullak > 0 ? currentGullak : 0;
  const currentUnits = Math.round(safeCurrent * GULLAK_SCALE);
  const addedUnits =
    Number.isFinite(betAmount) && betAmount > 0
      ? Math.round(betAmount * GULLAK_CASHBACK_RATE * GULLAK_SCALE)
      : 0;
  return {
    added: addedUnits / GULLAK_SCALE,
    nextGullakBalance: (currentUnits + addedUnits) / GULLAK_SCALE,
  };
}

/**
 * Collects whole paisa (>= ₹0.01) from Gullak into main wallet while keeping
 * any sub-paisa fraction (e.g. ₹0.005) safely inside the Gullak.
 */
export function collectGullakToWallet(
  walletBalance: number,
  gullakBalance: number
): {
  ok: boolean;
  collected: number;
  remainingGullak: number;
  nextWalletBalance: number;
} {
  const currentUnits = Math.round(Math.max(0, gullakBalance) * GULLAK_SCALE);
  const collectiblePaisa = Math.floor(currentUnits / 100); // 100 units = ₹0.01
  if (collectiblePaisa <= 0) {
    return {
      ok: false,
      collected: 0,
      remainingGullak: currentUnits / GULLAK_SCALE,
      nextWalletBalance: walletBalance,
    };
  }
  const collectedUnits = collectiblePaisa * 100;
  const collected = collectiblePaisa / 100;
  const remainingUnits = currentUnits - collectedUnits;

  return {
    ok: true,
    collected,
    remainingGullak: remainingUnits / GULLAK_SCALE,
    nextWalletBalance: Number((walletBalance + collected).toFixed(2)),
  };
}

/**
 * Formats Gullak balance showing 2 decimals normally, or 3-4 decimals when
 * sub-paisa fractions (e.g. ₹0.005 from a ₹1 bet) are present.
 */
export function formatGullakAmount(amount: number): string {
  const safe = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const units = Math.round(safe * GULLAK_SCALE);
  if (units % 100 === 0) {
    return (units / GULLAK_SCALE).toFixed(2);
  }
  if (units % 10 === 0) {
    return (units / GULLAK_SCALE).toFixed(3);
  }
  return (units / GULLAK_SCALE).toFixed(4);
}

/**
 * Validates and calculates wallet deduction for purchasing a Gift Card pack.
 */
export function validateGiftPackPurchase(params: {
  walletBalance: number;
  packId: string;
  price: number;
  alreadyBoughtIds: string[];
}): {
  ok: boolean;
  code: 'OK' | 'ALREADY_BOUGHT' | 'INSUFFICIENT_BALANCE' | 'INVALID_PRICE';
  message: string;
  nextWalletBalance: number;
} {
  const { walletBalance, packId, price, alreadyBoughtIds } = params;
  if (!Number.isFinite(price) || price <= 0) {
    return {
      ok: false,
      code: 'INVALID_PRICE',
      message: 'Invalid Gift Card pack price.',
      nextWalletBalance: walletBalance,
    };
  }
  if (alreadyBoughtIds.includes(packId)) {
    return {
      ok: false,
      code: 'ALREADY_BOUGHT',
      message: 'This Gift Card pack has already been purchased.',
      nextWalletBalance: walletBalance,
    };
  }
  if (walletBalance < price) {
    return {
      ok: false,
      code: 'INSUFFICIENT_BALANCE',
      message: `Insufficient Balance! Need ₹${price.toLocaleString('en-IN')}, wallet has ₹${walletBalance.toFixed(2)}.`,
      nextWalletBalance: walletBalance,
    };
  }

  const nextWalletBalance = Number((walletBalance - price).toFixed(2));
  return {
    ok: true,
    code: 'OK',
    message: `Gift Card pack purchased! ₹${price.toLocaleString('en-IN')} deducted from wallet.`,
    nextWalletBalance,
  };
}

export const TIGER_KING_BET_MILESTONE = 1000;
export const TIGER_KING_BET_REWARD = 20;

/**
 * Returns the Tiger King leaderboard rank bonus:
 * Top 1 -> ₹10,000, Top 2 -> ₹5,000, Top 3 -> ₹1,000, Top 4-10 -> ₹100.
 */
export function getTigerKingRankBonus(rank: number): number {
  if (rank === 1) return 10000;
  if (rank === 2) return 5000;
  if (rank === 3) return 1000;
  if (rank >= 4 && rank <= 10) return 100;
  return 0;
}

/**
 * Formats the Tiger King Bonus column value for a leaderboard row.
 */
export function formatTigerKingRowBonus(rank: number, qualifiesBetBonus: boolean = false): string {
  const rankBonus = getTigerKingRankBonus(rank);
  if (rankBonus > 0) {
    return `₹ ${rankBonus.toLocaleString('en-IN')}`;
  }
  if (qualifiesBetBonus) {
    return `₹ ${TIGER_KING_BET_REWARD}`;
  }
  return '—';
}

/**
 * Calculates ₹20 universal bonus awarded to every player for every ₹1,000 wagered.
 */
export function applyTigerKingBetMilestone(
  prevTotalBet: number,
  addedBet: number,
  claimedMilestones: number
): {
  nextTotalBet: number;
  completedMilestones: number;
  newlyEarnedMilestones: number;
  bonusAwarded: number;
  nextClaimedMilestones: number;
  progressInCurrentCycle: number;
  remainingForNextBonus: number;
} {
  const safePrev = Number.isFinite(prevTotalBet) && prevTotalBet > 0 ? prevTotalBet : 0;
  const safeAdded = Number.isFinite(addedBet) && addedBet > 0 ? addedBet : 0;
  const safeClaimed = Math.max(0, Math.floor(claimedMilestones || 0));

  const nextTotalBet = Number((safePrev + safeAdded).toFixed(2));
  const completedMilestones = Math.floor(nextTotalBet / TIGER_KING_BET_MILESTONE);
  const newlyEarnedMilestones = Math.max(0, completedMilestones - safeClaimed);
  const bonusAwarded = newlyEarnedMilestones * TIGER_KING_BET_REWARD;
  const nextClaimedMilestones = Math.max(safeClaimed, completedMilestones);
  const progressInCurrentCycle = Number((nextTotalBet % TIGER_KING_BET_MILESTONE).toFixed(2));
  const remainingForNextBonus = Number(
    (TIGER_KING_BET_MILESTONE - progressInCurrentCycle).toFixed(2)
  );

  return {
    nextTotalBet,
    completedMilestones,
    newlyEarnedMilestones,
    bonusAwarded,
    nextClaimedMilestones,
    progressInCurrentCycle,
    remainingForNextBonus,
  };
}

