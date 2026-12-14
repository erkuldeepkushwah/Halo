import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WithdrawKycModal } from './WithdrawKycModal';
import { INITIAL_PLAYER_STATE } from '../../data/lobbyData';
import { advanceDemoReviews, BANK_REVIEW_DAYS, startDemoBankReview } from '../../withdrawals';
import type { PlayerState } from '../../types/app';

const now = 1_800_000_000_000;
const state = { ...INITIAL_PLAYER_STATE, balance: 7000, withdrawableBalance: 6000 };
const render = (player: PlayerState) => renderToStaticMarkup(<WithdrawKycModal player={player} onClose={() => {}} onBankReview={async () => false} onWithdraw={async () => false} />);
test('new account shows original bank fields first and no withdrawal amount or balance', () => {
  const html = render(state);
  for (const label of ['IFSC Code', 'Account Holder Name', 'Account Number', 'Payee Email', 'Fill sample details', 'No bank transfer']) assert.ok(html.includes(label));
  assert.ok(!html.includes('Withdrawable Winning Balance'));
  assert.ok(!html.includes('Enter withdrawal amount'));
});
test('bank submission shows winning balance and locked account selection during review', () => {
  const html = render(startDemoBankReview(state, 'example-1', now));
  for (const label of ['Withdrawable Winning Balance', 'Select Bank Account', 'Bank Verification Pending', '5–7 days', '****0001']) assert.ok(html.includes(label));
  assert.match(html, /<select[^>]*disabled=""/);
  assert.ok(!html.includes('Enter withdrawal amount'));
});
test('review complete enables bank selection and requires selection plus valid amount before submit', () => {
  const html = render(advanceDemoReviews(startDemoBankReview(state, 'example-1', now), now + BANK_REVIEW_DAYS * 86_400_000));
  assert.ok(html.includes('Bank Verification Complete'));
  assert.ok(html.includes('Enter withdrawal amount'));
  assert.ok(html.includes('7–14 days'));
  assert.match(html, /<select(?![^>]*disabled="")[^>]*required=""/);
  assert.match(html, /<button type="submit" disabled=""[^>]*>SUBMIT WITHDRAWAL/);
  assert.ok(html.includes('no real bank transfers'));
});
