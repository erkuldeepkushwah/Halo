import type { DemoBankVerification, DemoWithdrawalRequest, PlayerState } from './types/app';
import { validAmount, withdrawWallet } from './wallet';

export const MIN_WITHDRAWAL = 5000;
const DAY = 86_400_000;
export const BANK_REVIEW_DAYS = 6;
export const WITHDRAW_REVIEW_DAYS = 10;

/** Fictional bank examples, never real bank account credentials. */
export const SAMPLE_ACCOUNTS = {
  'example-1': { name: 'Demo Beneficiary A', bank: 'Example Bank A', ifsc: 'DEMO0000001', last4: '0001' },
  'example-2': { name: 'Demo Beneficiary B', bank: 'Example Bank B', ifsc: 'DEMO0000002', last4: '0002' },
} as const;

export function startDemoBankReview(player: PlayerState, account: DemoBankVerification['sampleAccount'], now: number): PlayerState {
  if (player.demoBankVerification || !Object.hasOwn(SAMPLE_ACCOUNTS, account)) return player;
  return { ...player, demoBankVerification: {
    sampleAccount: account, submittedAt: now, reviewAt: now + BANK_REVIEW_DAYS * DAY, status: 'pending',
  } };
}

/** Advance only persisted simulated reviews, never initiate a payment. */
export function advanceDemoReviews(player: PlayerState, now: number): PlayerState {
  const bank = player.demoBankVerification;
  const requests = player.demoWithdrawalRequests ?? [];
  const bankDue = bank?.status === 'pending' && now >= bank.reviewAt;
  const requestDue = requests.some(request => request.status === 'pending' && now >= request.reviewAt);
  if (!bankDue && !requestDue) return player;
  return {
    ...player,
    demoBankVerification: bankDue ? { ...bank!, status: 'verified' } : bank,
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
  if (bank?.status !== 'verified' || now < bank.reviewAt || requests.some(request => request.id === id)) return player;
  const wallet = withdrawWallet(current, amount);
  if (!wallet) return player;
  const request: DemoWithdrawalRequest = {
    id, amount, sampleAccount: bank.sampleAccount, submittedAt: now, reviewAt: now + WITHDRAW_REVIEW_DAYS * DAY, status: 'pending',
  };
  return { ...current, ...wallet, demoWithdrawalRequests: [request, ...requests] };
}
