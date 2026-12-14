import type { DemoBankVerification, DemoWithdrawalRequest, PlayerState } from './types/app';
import { validAmount, withdrawWallet } from './wallet';

export const MIN_WITHDRAWAL = 5000;
const DAY = 86_400_000;
export const BANK_REVIEW_DAYS = 0;
export const WITHDRAW_REVIEW_DAYS = 10;

/** Fictional bank examples, never real bank account credentials. */
export const SAMPLE_ACCOUNTS = {
  'example-1': { name: 'Example Beneficiary A', bank: 'Example Bank A', ifsc: 'DEMO0000001', account: '000000000001', last4: '0001', email: 'beneficiary-a@example.invalid' },
  'example-2': { name: 'Example Beneficiary B', bank: 'Example Bank B', ifsc: 'DEMO0000002', account: '000000000002', last4: '0002', email: 'beneficiary-b@example.invalid' },
} as const;

export type BankForm = { ifsc: string; name: string; account: string; email: string };

/** Only recognized fictional account values are accepted; free-text inputs are never persisted. */
export function matchSampleAccount(form: BankForm): DemoBankVerification['sampleAccount'] | null {
  const keys = Object.keys(SAMPLE_ACCOUNTS) as DemoBankVerification['sampleAccount'][];
  return keys.find(key => {
    const sample = SAMPLE_ACCOUNTS[key];
    return form.ifsc.trim().toUpperCase() === sample.ifsc
      && form.name.trim().toLowerCase() === sample.name.toLowerCase()
      && form.account.trim() === sample.account
      && (!form.email.trim() || form.email.trim().toLowerCase() === sample.email);
  }) ?? null;
}

export function startDemoBankReview(player: PlayerState, account: DemoBankVerification['sampleAccount'], now: number): PlayerState {
  if (player.demoBankVerification || !Object.hasOwn(SAMPLE_ACCOUNTS, account)) return player;
  return {
    ...player,
    demoBankVerification: {
      sampleAccount: account,
      submittedAt: now,
      reviewAt: now,
      status: 'verified',
    },
  };
}

/** Advance only persisted simulated reviews, never initiate a payment. */
export function advanceDemoReviews(player: PlayerState, now: number): PlayerState {
  const bank = player.demoBankVerification;
  const requests = player.demoWithdrawalRequests ?? [];
  const bankUpgrade = bank?.status === 'pending';
  const requestDue = requests.some(request => request.status === 'pending' && now >= request.reviewAt);
  if (!bankUpgrade && !requestDue) return player;
  return {
    ...player,
    demoBankVerification: bankUpgrade ? { ...bank!, status: 'verified', reviewAt: Math.min(bank!.reviewAt, now) } : bank,
    demoWithdrawalRequests: requestDue
      ? requests.map(request => request.status === 'pending' && now >= request.reviewAt
        ? { ...request, status: 'demo-complete' } : request)
      : requests,
  };
}

export function submitDemoWithdrawal(player: PlayerState, amount: number, id: string, now: number): PlayerState {
  if (!validAmount(amount) || amount < MIN_WITHDRAWAL) return player;
  const current = advanceDemoReviews(player, now);
  const bank = current.demoBankVerification;
  const requests = current.demoWithdrawalRequests ?? [];
  if (bank?.status !== 'verified' || requests.some(request => request.id === id)) return player;
  const wallet = withdrawWallet(current, amount);
  if (!wallet) return player;
  const request: DemoWithdrawalRequest = {
    id,
    amount,
    sampleAccount: bank.sampleAccount,
    submittedAt: now,
    reviewAt: now + WITHDRAW_REVIEW_DAYS * DAY,
    status: 'pending',
  };
  return { ...current, ...wallet, demoWithdrawalRequests: [request, ...requests] };
}
