import type { PlayerState, TransactionRecord } from './types/app';

export type Wallet = Pick<PlayerState, 'balance' | 'withdrawableBalance'>;
export type GameBalanceOptions = { kind?: 'bonus' | 'refund'; entryId?: string };
export type GameBalanceAdjuster = (delta: number, label: string, wagered: number, options?: GameBalanceOptions) => void;

const cents = (amount: number) => Math.round(amount * 100);
const rupees = (amount: number) => amount / 100;

export function validAmount(amount: number): boolean {
  return Number.isFinite(amount) && amount > 0 && Number.isSafeInteger(cents(amount)) && Math.abs(amount * 100 - cents(amount)) < 1e-6;
}

/** Balance is the playable total. Withdrawal balance is its winnings-only subset. */
export function walletValues(balance: number, withdrawableBalance: unknown): Wallet {
  const total = Number.isFinite(balance) ? Math.max(0, cents(balance)) : 0;
  const winnings = typeof withdrawableBalance === 'number' && Number.isFinite(withdrawableBalance) ? cents(withdrawableBalance) : 0;
  return { balance: rupees(total), withdrawableBalance: rupees(Math.min(total, Math.max(0, winnings))) };
}

export function normalBalance(wallet: Wallet): number {
  const { balance, withdrawableBalance } = walletValues(wallet.balance, wallet.withdrawableBalance);
  return rupees(cents(balance) - cents(withdrawableBalance));
}

/** Paid play and purchases consume normal funds first and then winnings. */
export function spendWallet(wallet: Wallet, amount: number): Wallet | null {
  if (!validAmount(amount)) return null;
  const current = walletValues(wallet.balance, wallet.withdrawableBalance);
  const total = cents(current.balance), wins = cents(current.withdrawableBalance), cost = cents(amount);
  if (cost > total) return null;
  return { balance: rupees(total - cost), withdrawableBalance: rupees(Math.min(wins, total - cost)) };
}

/** A game payout credits winnings. A promotion credits normal balance only. */
export function creditWallet(wallet: Wallet, amount: number, winningAmount = 0): Wallet {
  const current = walletValues(wallet.balance, wallet.withdrawableBalance);
  if (!validAmount(amount)) return current;
  const credit = cents(amount);
  const eligible = Math.max(0, Math.min(credit, Number.isFinite(winningAmount) ? cents(winningAmount) : 0));
  return walletValues(rupees(cents(current.balance) + credit), rupees(cents(current.withdrawableBalance) + eligible));
}

/** Withdrawal never spends promotional funds. */
export function withdrawWallet(wallet: Wallet, amount: number): Wallet | null {
  if (!validAmount(amount)) return null;
  const current = walletValues(wallet.balance, wallet.withdrawableBalance);
  if (cents(amount) > cents(current.withdrawableBalance)) return null;
  return { balance: rupees(cents(current.balance) - cents(amount)), withdrawableBalance: rupees(cents(current.withdrawableBalance) - cents(amount)) };
}

/** A canceled entry restores its original funding, and a recorded refund cannot be repeated. */
export function refundEntryWallet(wallet: Wallet, transactions: readonly TransactionRecord[], entryId: string, amount: number): Wallet | null {
  if (!validAmount(amount)) return null;
  const original = transactions.find(tx => tx.entryId === entryId);
  if (!original || original.type !== 'bet' || cents(original.amount) !== -cents(amount)) return null;
  return creditWallet(wallet, amount, Math.min(amount, Math.max(0, -(original.withdrawableDelta || 0))));
}
