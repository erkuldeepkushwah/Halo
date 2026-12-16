import assert from 'node:assert/strict';
import test from 'node:test';
import { createJackpotDraw, evaluate3Patti } from '../src/components/games/dragonTiger/jackpot.ts';

test('each cycle awards every side once and deals three distinct matching cards', () => {
  const suits = ['♠', '♥', '♦', '♣'];
  const deck = Array.from({ length: 52 }, (_, i) => ({
    rank: Math.floor(i / 4) + 1,
    suit: suits[i % 4],
  }));
  const draw = createJackpotDraw(deck);
  const sides = new Set(['SET', 'PURE SEQ', 'SEQ', 'COLOR', 'PAIR', 'HIGH']);
  let previous;
  for (let cycle = 0; cycle < 100; cycle++) {
    const seen = new Set();
    for (let round = 0; round < sides.size; round++) {
      const { cards, hand } = draw();
      assert.equal(cards.length, 3);
      assert.equal(new Set(cards.map(c => c.rank + c.suit)).size, 3);
      assert.equal(evaluate3Patti(cards), hand);
      assert.notEqual(hand, previous);
      seen.add(hand);
      previous = hand;
    }
    assert.deepEqual(seen, sides);
  }
});
