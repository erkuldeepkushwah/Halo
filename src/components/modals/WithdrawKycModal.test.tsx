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
const render = (player: PlayerState, initialStep?: 'prompt' | 'kyc') =>
  renderToStaticMarkup(
    <WithdrawKycModal
      player={player}
      initialStep={initialStep}
      onClose={() => {}}
      onBankReview={async () => false}
      onWithdraw={async () => false}
    />
  );

test('new account shows Prompt modal first before opening KYC', () => {
  const html = render(state);
  for (const text of ['Prompt', 'beneficiary name', 'IFSC', 'Confirm']) {
    assert.ok(html.includes(text));
  }
  assert.ok(!html.includes('Withdrawable Winning Balance'));
  assert.ok(!html.includes('Enter withdrawal amount'));
});

test('KYC screen shows Mobile/Documents tabs, bank fields, what is KYC, and Submit without balance', () => {
  const html = render(state, 'kyc');
  for (const label of [
    'KYC',
    'Mobile',
    'Documents',
    'ifsc',
    'IFSC0XXXXXXX',
    'Account Holder Name',
    'Account Number',
    'Payee Email',
    'what is KYC',
    'Submit',
    'Fill sample details',
    'No bank transfer',
  ]) {
    assert.ok(html.includes(label), `Expected KYC markup to include "${label}"`);
  }
  assert.ok(!html.includes('Withdrawable Winning Balance'));
  assert.ok(!html.includes('Enter withdrawal amount'));
});

test('bank submission shows winning balance and locked account selection during review', () => {
  const html = render(startDemoBankReview(state, 'example-1', now));
  for (const label of [
    'Withdrawable Winning Balance',
    'Select Bank Account',
    'Bank Verification Pending',
    '5–7 days',
    '****0001',
  ]) {
    assert.ok(html.includes(label));
  }
  assert.match(html, /<select[^>]*disabled=""/);
  assert.ok(!html.includes('Enter withdrawal amount'));
});

test('review complete enables bank selection and requires selection plus valid amount before submit', () => {
  const html = render(
    advanceDemoReviews(
      startDemoBankReview(state, 'example-1', now),
      now + BANK_REVIEW_DAYS * 86_400_000
    )
  );
  assert.ok(html.includes('Bank Verification Complete'));
  assert.ok(html.includes('Enter withdrawal amount'));
  assert.ok(html.includes('7–14 days'));
  assert.match(html, /<select(?![^>]*disabled="")[^>]*required=""/);
  assert.match(html, /<button type="submit" disabled=""[^>]*>SUBMIT WITHDRAWAL/);
  assert.ok(html.includes('no real bank transfers'));
});
