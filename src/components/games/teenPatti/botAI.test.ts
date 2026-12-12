import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBotWinEmojiSends,
  decideBotAction,
  getInitialBotChips,
} from './botAI';

test('Teen Patti bot requests Show when balance gets low in heads-up', () => {
  const decision = decideBotAction({
    botId: 0,
    botName: 'Arjun',
    chips: 45,
    startingHandChips: 280,
    handInvested: 60,
    seen: true,
    personality: 'cautious',
    handEval: { category: 2, label: 'Pair', score: 2_004_000, strengthPct: 44 },
    currentStake: 10,
    bootAmt: 10,
    activeCount: 2,
    roundsPlayed: 1,
    rng: () => 0.5,
  });

  assert.equal(decision.action, 'show');
  assert.ok(decision.payAmount <= 45);
});

test('Teen Patti bot packs weak hand under stop-loss pressure instead of losing entire stack', () => {
  const decision = decideBotAction({
    botId: 1,
    botName: 'Meera',
    chips: 220,
    startingHandChips: 280,
    handInvested: 60,
    seen: true,
    personality: 'cautious',
    handEval: { category: 1, label: 'High card', score: 1_003_200, strengthPct: 18 },
    currentStake: 20,
    bootAmt: 10,
    activeCount: 3,
    roundsPlayed: 1,
    rng: () => 0.9,
  });

  assert.equal(decision.action, 'pack');
  assert.equal(decision.payAmount, 0);
});

test('Teen Patti bot plays strong hand confidently without overspending chips', () => {
  const start = getInitialBotChips(10, 'bold');
  const decision = decideBotAction({
    botId: 3,
    botName: 'Rohan',
    chips: start,
    startingHandChips: start,
    handInvested: 10,
    seen: true,
    personality: 'bold',
    handEval: { category: 6, label: 'Trail', score: 6_014_000, strengthPct: 98 },
    currentStake: 10,
    bootAmt: 10,
    activeCount: 3,
    roundsPlayed: 1,
    rng: () => 0.1,
  });

  assert.equal(decision.action, 'raise');
  assert.equal(decision.payAmount, 40);
  assert.ok(decision.payAmount < start);
});

test('Winning Teen Patti bot sends celebratory emojis to all other seated players', () => {
  const sends = buildBotWinEmojiSends({
    winnerSeatId: 0,
    winnerName: 'Arjun',
    otherSeatIds: [0, 1, 3, 4],
    rng: () => 0.25,
  });

  assert.equal(sends.length, 3);
  assert.deepEqual(
    sends.map((s) => s.toSeatId),
    [1, 3, 4]
  );
  assert.ok(sends.every((s) => s.fromSeatId === 0 && s.emoji.length > 0));
});
