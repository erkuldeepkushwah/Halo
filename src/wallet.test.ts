import assert from 'node:assert/strict';
import { test } from 'node:test';
import { creditWallet, normalBalance, refundEntryWallet, spendWallet, walletValues, withdrawWallet } from './wallet';
import type { TransactionRecord } from './types/app';

test('welcome, referrals and claims remain normal; paid game winnings can be withdrawn', () => {
  let wallet = walletValues(50, undefined);
  wallet = creditWallet(wallet, 100);
  wallet = creditWallet(wallet, 5);
  assert.deepEqual(wallet, { balance: 155, withdrawableBalance: 0 });
  assert.equal(withdrawWallet(wallet, 1), null);
  wallet = spendWallet(wallet, 10)!;
  wallet = creditWallet(wallet, 20, 20);
  assert.deepEqual(wallet, { balance: 165, withdrawableBalance: 20 });
  assert.equal(normalBalance(wallet), 145);
  assert.equal(withdrawWallet(wallet, 21), null);
  assert.deepEqual(withdrawWallet(wallet, 10), { balance: 155, withdrawableBalance: 10 });
});

test('bets and purchases spend normal funds first, including paise precision', () => {
  assert.deepEqual(spendWallet({ balance: 8.23, withdrawableBalance: 4.12 }, 5.25), { balance: 2.98, withdrawableBalance: 2.98 });
  assert.equal(spendWallet({ balance: 1, withdrawableBalance: 1 }, 1.01), null);
});

test('entry refunds restore funding and cannot turn a bonus stake into winnings', () => {
  const start = { balance: 30, withdrawableBalance: 20 };
  const debited = spendWallet(start, 15)!;
  const entry: TransactionRecord = { id: 'entry-tx', entryId: 'abc', type: 'bet', title: 'Ludo Entry', amount: -15, timestamp: '', withdrawableDelta: -5 };
  assert.deepEqual(refundEntryWallet(debited, [entry], 'abc', 15), start);
  assert.equal(refundEntryWallet(debited, [entry], 'abc', 20), null);
  const refund: TransactionRecord = { ...entry, id: 'refund-tx', type: 'refund', amount: 15, withdrawableDelta: 5 };
  assert.equal(refundEntryWallet(start, [refund, entry], 'abc', 15), null);
  assert.deepEqual(refundEntryWallet({ balance: 0, withdrawableBalance: 0 }, [{ ...entry, withdrawableDelta: 0 }], 'abc', 15), { balance: 15, withdrawableBalance: 0 });
});

test('invalid withdrawal amounts are rejected and old total balance is retained', () => {
  const wallet = walletValues(246.68, undefined);
  assert.deepEqual(wallet, { balance: 246.68, withdrawableBalance: 0 });
  assert.equal(withdrawWallet({ balance: 10, withdrawableBalance: 5 }, -1), null);
  assert.equal(withdrawWallet({ balance: 10, withdrawableBalance: 5 }, 0.001), null);
  assert.equal(withdrawWallet({ balance: 10, withdrawableBalance: 5 }, Number.NaN), null);
});
