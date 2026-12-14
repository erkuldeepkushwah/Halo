import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INITIAL_PLAYER_STATE } from './data/lobbyData';
import { advanceDemoReviews, startDemoBankReview, submitDemoWithdrawal, MIN_WITHDRAWAL, WITHDRAW_REVIEW_DAYS } from './withdrawals';
import { normalBalance } from './wallet';

const now = 1_800_000_000_000;
const day = 86_400_000;
const state = { ...INITIAL_PLAYER_STATE, balance: 13000, withdrawableBalance: 10000 };

test('demo KYC links sample account immediately and unlocks min ₹5,000 withdrawal', () => {
  assert.equal(submitDemoWithdrawal(state, MIN_WITHDRAWAL, 'a', now), state);
  const linked = startDemoBankReview(state, 'example-1', now);
  assert.equal(linked.demoBankVerification?.status, 'verified');
  assert.equal(startDemoBankReview(linked, 'example-2', now + day), linked);

  // Legacy pending bank state is automatically upgraded so withdrawals are not blocked
  const legacyPending = {
    ...linked,
    demoBankVerification: { ...linked.demoBankVerification!, status: 'pending' as const },
  };
  assert.equal(advanceDemoReviews(legacyPending, now).demoBankVerification?.status, 'verified');
});

test('withdrawal enforces ₹5,000 minimum, winnings limit, and 7-14 day pending status; duplicates ignored', () => {
  const verified = startDemoBankReview(state, 'example-1', now);
  for (const amount of [0, 4999.99, 10000.01, 5000.001, NaN, Infinity]) {
    assert.equal(submitDemoWithdrawal(verified, amount, 'bad', now), verified);
  }
  const submitted = submitDemoWithdrawal(verified, MIN_WITHDRAWAL, 'one', now);
  assert.equal(submitted.balance, 8000);
  assert.equal(submitted.withdrawableBalance, 5000);
  assert.equal(normalBalance(submitted), 3000);
  assert.equal(submitted.demoWithdrawalRequests[0].status, 'pending');
  assert.equal(submitted.demoWithdrawalRequests[0].reviewAt, now + WITHDRAW_REVIEW_DAYS * day);
  assert.equal(submitDemoWithdrawal(submitted, MIN_WITHDRAWAL, 'one', now), submitted);

  const second = submitDemoWithdrawal(submitted, MIN_WITHDRAWAL, 'two', now);
  assert.equal(second.balance, 3000);
  assert.equal(second.withdrawableBalance, 0);
  assert.equal(submitDemoWithdrawal(second, MIN_WITHDRAWAL, 'three', now), second);
});

test('persisted withdrawal requests stay pending for 7-14 days and complete only when due without another deduction', () => {
  const linked = startDemoBankReview(state, 'example-2', now);
  const submitted = submitDemoWithdrawal(linked, MIN_WITHDRAWAL, 'one', now);
  const restored = JSON.parse(JSON.stringify(submitted));
  const due = restored.demoWithdrawalRequests[0].reviewAt;
  assert.equal(advanceDemoReviews(restored, due - 1), restored);
  const complete = advanceDemoReviews(restored, due);
  assert.equal(complete.demoWithdrawalRequests[0].status, 'demo-complete');
  assert.equal(complete.balance, submitted.balance);
  assert.equal(complete.withdrawableBalance, submitted.withdrawableBalance);
  assert.equal(advanceDemoReviews(complete, due + day), complete);
});

test('manual bank form accepts fictional fixtures only and ignores optional blank email', async () => {
  const { SAMPLE_ACCOUNTS, matchSampleAccount } = await import('./withdrawals');
  const sample = SAMPLE_ACCOUNTS['example-1'];
  const form = { ifsc: sample.ifsc.toLowerCase(), name: ' ' + sample.name + ' ', account: sample.account, email: '' };
  assert.equal(matchSampleAccount(form), 'example-1');
  assert.equal(matchSampleAccount({ ...form, email: sample.email }), 'example-1');
  assert.equal(matchSampleAccount({ ...form, ifsc: 'ABCD0123456' }), null);
  assert.equal(matchSampleAccount({ ...form, name: 'Other name' }), null);
  assert.equal(matchSampleAccount({ ...form, account: '1234567890' }), null);
  assert.equal(matchSampleAccount({ ...form, email: 'other@example.com' }), null);
});
