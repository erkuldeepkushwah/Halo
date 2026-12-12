import test from 'node:test';
import assert from 'node:assert/strict';
import {
  accumulateGullakBalance,
  applyDailyScratchClaim,
  applyTigerKingBetMilestone,
  calculateGullakCashback,
  collectGullakToWallet,
  formatGullakAmount,
  formatTigerKingRowBonus,
  getScratchCardStatus,
  getTigerKingRankBonus,
  validateGiftPackPurchase,
} from './rewardsLogic';

test('Scratch Card: dispenses 1 card per day within 30-day validity and blocks 2nd card same day', () => {
  const initial = {
    balance: 10,
    scratchValidityStartDate: null,
    scratchLastClaimedDate: null,
    scratchDaysClaimed: 0,
    scratchCardsUsed: 0,
    scratchTodayReward: null,
  };

  const day1Status = getScratchCardStatus(initial, '2026-12-01');
  assert.equal(day1Status.canScratchToday, true);
  assert.equal(day1Status.dayNumber, 1);
  assert.equal(day1Status.daysRemaining, 30);

  const claim1 = applyDailyScratchClaim(initial, 15, '2026-12-01');
  assert.equal(claim1.ok, true);
  assert.equal(claim1.nextBalance, 25);
  assert.equal(claim1.scratchDaysClaimed, 1);
  assert.equal(claim1.validityStartDate, '2026-12-01');

  const afterDay1 = {
    ...initial,
    balance: claim1.nextBalance,
    scratchValidityStartDate: claim1.validityStartDate,
    scratchLastClaimedDate: claim1.scratchLastClaimedDate,
    scratchDaysClaimed: claim1.scratchDaysClaimed,
    scratchCardsUsed: claim1.scratchCardsUsed,
  };

  // Same day 2nd attempt must be blocked
  const sameDayRetry = applyDailyScratchClaim(afterDay1, 20, '2026-12-01');
  assert.equal(sameDayRetry.ok, false);
  assert.equal(sameDayRetry.nextBalance, 25);

  // Next day (Day 2) allows 1 new card
  const day2Status = getScratchCardStatus(afterDay1, '2026-12-02');
  assert.equal(day2Status.canScratchToday, true);
  assert.equal(day2Status.dayNumber, 2);
  assert.equal(day2Status.daysRemaining, 29);

  // Day 30 (29 days elapsed) is still valid
  const day30Status = getScratchCardStatus(afterDay1, '2026-12-30');
  assert.equal(day30Status.isExpired, false);
  assert.equal(day30Status.daysRemaining, 1);
  assert.equal(day30Status.canScratchToday, true);

  // Day 31 (30 days elapsed) is expired
  const day31Status = getScratchCardStatus(afterDay1, '2026-12-31');
  assert.equal(day31Status.isExpired, true);
  assert.equal(day31Status.daysRemaining, 0);
  assert.equal(day31Status.canScratchToday, false);
});

test('Gullak (Piggy Bank): accurately calculates 0.5% cashback for small and decimal bets without float drift', () => {
  assert.equal(calculateGullakCashback(100), 0.5);
  assert.equal(calculateGullakCashback(10), 0.05);
  assert.equal(calculateGullakCashback(1), 0.005);
  assert.equal(calculateGullakCashback(0.5), 0.0025);

  // Repeated ₹1 bets accumulate smoothly: 0.005 + 0.005 + 0.005 = 0.015
  let gullak = 0;
  for (let i = 0; i < 3; i++) {
    gullak = accumulateGullakBalance(gullak, 1).nextGullakBalance;
  }
  assert.equal(gullak, 0.015);
  assert.equal(formatGullakAmount(gullak), '0.015');

  // Collecting moves whole paisa (₹0.01) to main wallet and preserves ₹0.005 remainder in Gullak
  const collected = collectGullakToWallet(100, gullak);
  assert.equal(collected.ok, true);
  assert.equal(collected.collected, 0.01);
  assert.equal(collected.nextWalletBalance, 100.01);
  assert.equal(collected.remainingGullak, 0.005);
});

test('Gift Card Pack purchase validates wallet balance and deducts exact pack price', () => {
  // Insufficient balance
  const fail = validateGiftPackPurchase({
    walletBalance: 150,
    packId: 'pack-199',
    price: 199,
    alreadyBoughtIds: [],
  });
  assert.equal(fail.ok, false);
  assert.equal(fail.code, 'INSUFFICIENT_BALANCE');
  assert.match(fail.message, /Insufficient Balance/i);
  assert.equal(fail.nextWalletBalance, 150);

  // Exact balance succeeds and deducts exact price
  const exact = validateGiftPackPurchase({
    walletBalance: 199,
    packId: 'pack-199',
    price: 199,
    alreadyBoughtIds: [],
  });
  assert.equal(exact.ok, true);
  assert.equal(exact.nextWalletBalance, 0);

  // Surplus balance deducts exact price
  const surplus = validateGiftPackPurchase({
    walletBalance: 500.75,
    packId: 'pack-199',
    price: 199,
    alreadyBoughtIds: [],
  });
  assert.equal(surplus.ok, true);
  assert.equal(surplus.nextWalletBalance, 301.75);

  // Already bought pack cannot be purchased again
  const duplicate = validateGiftPackPurchase({
    walletBalance: 1000,
    packId: 'pack-199',
    price: 199,
    alreadyBoughtIds: ['pack-199'],
  });
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.code, 'ALREADY_BOUGHT');
});

test('Tiger King: awards exact Top 1-10 bonuses and ₹20 universal bonus per ₹1,000 bet', () => {
  assert.equal(getTigerKingRankBonus(1), 10000);
  assert.equal(getTigerKingRankBonus(2), 5000);
  assert.equal(getTigerKingRankBonus(3), 1000);
  for (let r = 4; r <= 10; r++) {
    assert.equal(getTigerKingRankBonus(r), 100);
    assert.equal(formatTigerKingRowBonus(r), '₹ 100');
  }
  assert.equal(getTigerKingRankBonus(11), 0);
  assert.equal(formatTigerKingRowBonus(1), '₹ 10,000');
  assert.equal(formatTigerKingRowBonus(2), '₹ 5,000');
  assert.equal(formatTigerKingRowBonus(3), '₹ 1,000');
  assert.equal(formatTigerKingRowBonus(11, true), '₹ 20');
  assert.equal(formatTigerKingRowBonus(11, false), '—');

  // ₹600 bet: no milestone yet
  const step1 = applyTigerKingBetMilestone(0, 600, 0);
  assert.equal(step1.bonusAwarded, 0);
  assert.equal(step1.remainingForNextBonus, 400);

  // Additional ₹400 bet -> crosses ₹1,000 -> earns ₹20
  const step2 = applyTigerKingBetMilestone(step1.nextTotalBet, 400, step1.nextClaimedMilestones);
  assert.equal(step2.bonusAwarded, 20);
  assert.equal(step2.nextClaimedMilestones, 1);

  // Big ₹2,500 bet -> crosses ₹2,000 and ₹3,000 -> earns ₹40 (2 milestones)
  const step3 = applyTigerKingBetMilestone(step2.nextTotalBet, 2500, step2.nextClaimedMilestones);
  assert.equal(step3.bonusAwarded, 40);
  assert.equal(step3.nextClaimedMilestones, 3);
  assert.equal(step3.progressInCurrentCycle, 500);
});

