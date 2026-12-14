import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WithdrawKycModal } from './WithdrawKycModal';
import { INITIAL_PLAYER_STATE } from '../../data/lobbyData';
import { MIN_WITHDRAWAL, startDemoBankReview, submitDemoWithdrawal } from '../../withdrawals';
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

test('after KYC submission, shows winning balance, linked bank, and ₹5,000 minimum withdrawal form', () => {
  const linked = startDemoBankReview(state, 'example-1', now);
  const html = render(linked);
  for (const label of [
    'Withdrawable Winning Balance',
    'Linked Bank Account',
    '****0001',
    'Enter withdrawal amount',
    'Min ₹5,000',
    '7–14 days',
    'Submit Withdrawal',
    'no real bank transfers',
  ]) {
    assert.ok(html.includes(label), `Expected Withdraw markup to include "${label}"`);
  }
  assert.match(html, /<select(?![^>]*disabled="")[^>]*required=""/);
  assert.match(html, /<button type="submit" disabled=""[^>]*>Submit Withdrawal/);
});

test('after submitting ₹5,000 withdrawal, shows Pending (7–14 Days) banner and history entry', () => {
  const linked = startDemoBankReview(state, 'example-1', now);
  const submitted = submitDemoWithdrawal(linked, MIN_WITHDRAWAL, 'wd-1', now);
  const html = render(submitted);
  for (const label of [
    'Withdrawal Pending (7–14 Days)',
    'Pending (7–14 days)',
    'Estimated processing: 7–14 days',
    'Withdrawal History',
    '₹5,000.00',
  ]) {
    assert.ok(html.includes(label), `Expected pending markup to include "${label}"`);
  }
});
