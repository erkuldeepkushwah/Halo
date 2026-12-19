import test from 'node:test';
import { createMatchDeck, dieForSeat } from '../src/components/games/ludo/matchDice.js';
import assert from 'node:assert/strict';
import {
  resolveOnlineDeck,
  playerAt,
  initialState,
  legalMoves,
  updateGame,
  seatScore,
  payoutsForRoom,
  rankFfaSeats,
  TURN_MS,
  TOTAL_MOVES,
} from '../src/components/games/ludo/onlineLudoEngine.js';

function makeDeck(prefix = [], suffix = []) {
  const counts = [0, 4, 4, 4, 4, 4, 4];
  for (const n of [...prefix, ...suffix]) counts[n]--;
  const middle = [];
  for (let n = 1; n <= 6; n++) {
    for (let k = 0; k < counts[n]; k++) middle.push(n);
  }
  return [...prefix, ...middle, ...suffix];
}

function room(mode = '2v2', deck) {
  const n = mode === '1v1' ? 2 : 4;
  return {
    mode,
    entryAmount: 50,
    status: 'playing',
    players: Array.from({ length: n }, (_, i) => playerAt('u' + i, 'Player ' + i, mode, i)),
    state: initialState(n, 1000, deck, false, mode),
  };
}

test('all pawns start open at step 0 and a six grants a free bonus roll', () => {
  const r0 = room('1v1');
  assert.deepEqual(r0.state.tokens[0], [0, 0, 0, 0]);
  assert.equal(r0.state.deck.length, 24);
  assert.deepEqual(legalMoves([0, 0, 55, 56], 6), [0, 1]);
  assert.deepEqual(legalMoves([0, 0, 0, 0], 3), [0, 1, 2, 3]);

  let r = room('2v2', makeDeck([6, 3]));
  assert.deepEqual(r.players.map(p => p.team), [0, 1, 0, 1]);
  // Regular move 0 uses deck[0] = 6
  r = updateGame(r, 'roll', 'u0', 0, null, 2, 1100);
  assert.equal(r.state.roll, 6);
  assert.equal(r.state.phase, 'move');
  r = updateGame(r, 'move', 'u0', 1, 0, 0, 1200);
  assert.equal(r.state.tokens[0][0], 6);
  assert.equal(r.state.movesUsed[0], 1);
  assert.equal(r.state.turn, 0);
  assert.equal(r.state.bonus, true);

  // Bonus roll is FREE (uses die=4 and does NOT consume movesUsed)
  r = updateGame(r, 'roll', 'u0', 2, null, 4, 1300);
  assert.equal(r.state.roll, 4);
  r = updateGame(r, 'move', 'u0', 3, 0, 0, 1400);
  assert.equal(r.state.tokens[0][0], 10);
  assert.equal(r.state.movesUsed[0], 1);
  assert.equal(r.state.turn, 1);
  assert.equal(r.state.bonus, false);
});

test('capture resets opponent to start 0 and grants free bonus roll, never teammates or safe squares', () => {
  let r = room('2v2', makeDeck([1]));
  r.state.tokens[0][0] = 4; // global 4, roll 1 -> global 5
  r.state.tokens[1][0] = 44; // blue global 5
  r.state.tokens[2][0] = 31; // red global 5, teammate
  r = updateGame(r, 'roll', 'u0', 0, null, 5, 1100);
  assert.equal(r.state.roll, 1);
  r = updateGame(r, 'move', 'u0', 1, 0, 0, 1200);
  assert.equal(r.state.tokens[1][0], 0);
  assert.equal(r.state.tokens[2][0], 31);
  assert.equal(r.state.turn, 0);
  assert.equal(r.state.bonus, true);

  r = room('2v2', makeDeck([1]));
  r.state.tokens[0][0] = 7;
  r.state.tokens[1][0] = 47; // global 8 safe star
  r = updateGame(r, 'roll', 'u0', 0, null, 1, 1100);
  r = updateGame(r, 'move', 'u0', 1, 0, 0, 1200);
  assert.equal(r.state.tokens[1][0], 47);
  assert.equal(r.state.turn, 1);
});

test('reject out of turn, stale actions and invalid moves', () => {
  const r = room('1v1', makeDeck([2]));
  assert.throws(() => updateGame(r, 'roll', 'u1', 0, null, 6, 1100));
  assert.throws(() => updateGame(r, 'roll', 'u0', 1, null, 6, 1100));
  const next = updateGame(r, 'roll', 'u0', 0, null, 2, 1100);
  assert.throws(() => updateGame(next, 'move', 'u0', 1, 9, 0, 1200));
});

test('no legal move and timeout advance turns and 3 skips forfeits', () => {
  let r = room('1v1', makeDeck([5]));
  r.state.tokens[0] = [54, 54, 54, 54]; // needs 2, deck[0] = 5 -> no legal move
  r = updateGame(r, 'roll', 'u0', 0, null, 2, 1100);
  assert.equal(r.state.turn, 1);
  assert.equal(r.state.movesUsed[0], 1);
  assert.throws(() => updateGame(r, 'timeout', 'u0', 1, null, 0, 1200));
  r = updateGame(r, 'timeout', 'u0', 1, null, 0, 1100 + TURN_MS);
  assert.equal(r.state.skips[1], 1);
  assert.equal(r.state.turn, 0);
  // 2 more timeouts for u1 -> 3 skips -> u0 wins
  r.state.skips[1] = 2;
  r.state.turn = 1;
  r = updateGame(r, 'timeout', 'u0', 2, null, 0, 1100 + TURN_MS * 3);
  assert.equal(r.status, 'finished');
  assert.equal(r.state.winner, 0);
});

test('24 moves completion decides winner by highest score', () => {
  let r = room('1v1', makeDeck([], [2]));
  r.state.movesUsed = [TOTAL_MOVES, TOTAL_MOVES - 1];
  r.state.turn = 1;
  r.state.tokens[0] = [20, 0, 0, 0]; // 20 pts
  r.state.tokens[1] = [30, 0, 0, 0]; // 30 + 2 = 32 pts
  r = updateGame(r, 'roll', 'u1', 0, null, 2, 1100);
  r = updateGame(r, 'move', 'u1', 1, 0, 0, 1200);
  assert.equal(r.status, 'finished');
  assert.equal(r.state.winner, 1);
  assert.equal(seatScore(r.state.tokens[1]), 32);
});

test('team wins immediately when both teammates reach home', () => {
  let r = room('2v2', makeDeck([1]));
  r.state.tokens[0] = [56, 56, 56, 55];
  r.state.tokens[2] = [56, 56, 56, 56];
  r = updateGame(r, 'roll', 'u0', 0, null, 1, 1100);
  r = updateGame(r, 'move', 'u0', 1, 3, 0, 1200);
  assert.equal(r.status, 'finished');
  assert.equal(r.state.winner, 0);
});

for (const mode of ['1v1', '2v2']) {
  for (const mixedRollsMatch of [true, false]) {
    test(`${mode} plays all 24 moves when mixed rolls ${mixedRollsMatch ? 'match' : 'differ'}`, t => {
      // Exercise both branches of the per-move coin flip deterministically.
      t.mock.method(crypto, 'getRandomValues', values => values.fill(mixedRollsMatch ? 0 : 1));
      const r = room(mode, createMatchDeck(mode === '1v1' ? 2 : 4));
      const rolls = r.players.map((player, seat) => {
        const restored = JSON.parse(JSON.stringify(r));
        restored.state.turn = seat;
        return Array.from({ length: TOTAL_MOVES }, (_, i) => {
          restored.state.movesUsed[seat] = i;
          return updateGame(restored, 'roll', player.uid, 0, null, 1, 1100).state.roll;
        });
      });
      for (let move = 1; move <= 24; move++) {
        const values = rolls.map(row => row[move - 1]);
        assert.ok(values.every(n => Number.isInteger(n) && n >= 1 && n <= 6));
        let expected = mixedRollsMatch ? 1 : r.players.length;
        if (move <= 6 || move >= 23) expected = r.players.length;
        if (move >= 13 && move <= 16) expected = 1;
        assert.equal(new Set(values).size, expected, `move ${move}`);
      }
    });
  }
}

for (const mode of ['1v1', '2v2']) {
  test(mode + ' restores per-player previews and rolls from the original 24-number room format', () => {
    const r = room(mode);
    const count = r.players.length;
    const stored = r.state.deck;
    assert.equal(stored.length, 24);
    assert.ok(stored.every(n => Number.isInteger(n) && n >= 1 && n <= 6));
    const preview = resolveOnlineDeck(stored, count);
    assert.equal(preview.length, 24);
    const restored = JSON.parse(JSON.stringify(r));
    for (let i = 0; i < 24; i++) {
      const rolls = r.players.map((player, seat) => {
        restored.state.turn = seat;
        restored.state.movesUsed[seat] = i;
        const next = updateGame(restored, 'roll', player.uid, 0, null, 1, 1100);
        assert.deepEqual(next.state.deck, stored);
        assert.equal(next.state.roll, dieForSeat(preview, seat, i));
        return next.state.roll;
      });
      const distinct = new Set(rolls).size;
      if (i < 6 || i >= 22) assert.equal(distinct, count);
      else if (i >= 12 && i < 16) assert.equal(distinct, 1);
      else assert.ok(distinct === 1 || distinct === count);
    }
    const legacy = makeDeck([3]);
    assert.deepEqual(resolveOnlineDeck(legacy, count), legacy);
  });
}

function magicRoom(mode = '2v2') {
  const n = mode === '1v1' ? 2 : 4;
  return {
    mode,
    variant: 'magic',
    entryAmount: 50,
    status: 'playing',
    players: Array.from({ length: n }, (_, i) => playerAt('u' + i, 'Player ' + i, mode, i)),
    state: initialState(n, 1000, undefined, true),
  };
}

test('online magic mode: yard start -1, opens on 6, random roll ignores 24-move deck, 3 sixes pass turn', () => {
  let r = magicRoom('1v1');
  assert.deepEqual(r.state.tokens[0], [-1, -1, -1, -1]);
  assert.equal(r.state.magic.pickups.length, 9);
  assert.deepEqual(legalMoves([-1, -1, -1, -1], 4, true), []);
  assert.deepEqual(legalMoves([-1, -1, -1, -1], 6, true), [0, 1, 2, 3]);
  assert.equal(seatScore([-1, -1, 0, 5]), 5);

  // Rolling a 4 with all tokens in yard advances turn cleanly
  r = updateGame(r, 'roll', 'u0', 0, null, 4, 1100);
  assert.equal(r.state.roll, 4);
  assert.equal(r.state.turn, 1);
  assert.equal(r.state.movesUsed[0], 0);

  // Player 1 rolls three consecutive 6s -> third 6 caps extra move and ends turn
  r = updateGame(r, 'roll', 'u1', 1, null, 6, 1200);
  assert.equal(r.state.phase, 'move');
  r = updateGame(r, 'move', 'u1', 2, 0, 0, 1300);
  assert.equal(r.state.tokens[1][0], 0);
  assert.equal(r.state.turn, 1);
  assert.equal(r.state.streak, 1);

  r = updateGame(r, 'roll', 'u1', 3, null, 6, 1400);
  r = updateGame(r, 'move', 'u1', 4, 0, 0, 1500);
  assert.equal(r.state.tokens[1][0], 6);
  assert.equal(r.state.turn, 1);
  assert.equal(r.state.streak, 2);

  r = updateGame(r, 'roll', 'u1', 5, null, 6, 1600);
  r = updateGame(r, 'move', 'u1', 6, 0, 0, 1700);
  assert.equal(r.state.tokens[1][0], 12);
  assert.equal(r.state.turn, 0);
  assert.equal(r.state.streak, 0);
  assert.ok(r.state.magic.lastEvent.includes('threesix:1'));
});

test('online magic mode: shifting pickups, Breaker wall block & smash, +1 extra move, Magic Dice, and yard capture', () => {
  let r = magicRoom('2v2');
  r.state.tokens[0] = [3, -1, -1, -1];
  r.state.tokens[1] = [44, -1, -1, -1]; // Blue global 5
  r.state.magic.pickups = [
    { id: 'p-plus1', kind: 'plus1', perimIndex: 4 },
    { id: 'p-dice', kind: 'dice', perimIndex: 6 },
    { id: 'p-breaker', kind: 'breaker', perimIndex: 7 },
  ];

  // Player 0 moves 1 to global 4 -> collects +1 pickup and relocates it
  r = updateGame(r, 'roll', 'u0', 0, null, 1, 1100);
  r = updateGame(r, 'move', 'u0', 1, 0, 0, 1200);
  assert.equal(r.state.magic.inventory[0].plus1, 1);
  const movedPickup = r.state.magic.pickups[0];
  assert.notEqual(movedPickup.perimIndex, 4);
  assert.equal(r.state.turn, 1);

  // Player 1 lands on Blue global 4 (step 42 -> step 43) and captures Yellow back to -1
  r.state.tokens[1][0] = 42; // global 3
  r = updateGame(r, 'roll', 'u1', 2, null, 1, 1300);
  r = updateGame(r, 'move', 'u1', 3, 0, 0, 1400);
  assert.equal(r.state.tokens[0][0], -1);
  assert.equal(r.state.turn, 1);
  assert.equal(r.state.bonus, true);

  // Player 1 gives turn back with small roll; jump back to Player 0 testing +1, Magic Dice, and Breaker
  r = updateGame(r, 'roll', 'u1', 4, null, 2, 1500);
  r = updateGame(r, 'move', 'u1', 5, 0, 0, 1600);
  // Seat 2 (red) has all tokens in yard -> roll 2 auto-passes to seat 3 -> roll 2 auto-passes to seat 0
  r = updateGame(r, 'roll', 'u2', 6, null, 2, 1700);
  r = updateGame(r, 'roll', 'u3', 7, null, 2, 1800);
  assert.equal(r.state.turn, 0);

  // Player 0 has +1 and uses it + gets extra roll even when rolling a 3 with all tokens in yard!
  r = updateGame(r, 'plus1', 'u0', 8, null, 0, 1900);
  assert.equal(r.state.magic.inventory[0].plus1, 0);
  assert.equal(r.state.magic.extraArmed, true);
  r = updateGame(r, 'roll', 'u0', 9, null, 3, 2000);
  assert.equal(r.state.turn, 0);
  assert.equal(r.state.bonus, true);
  assert.equal(r.state.magic.extraArmed, false);

  // Player 0 uses Magic Dice (face 6) to open token 0 from yard, and places Breaker to block enemy Blue
  r.state.magic.inventory[0].dice = 1;
  r.state.magic.inventory[0].breaker = 1;
  r = updateGame(r, 'breaker', 'u0', 10, 16, 0, 2100); // global 16 (Blue step 3)
  assert.equal(r.state.magic.barriers.length, 1);
  assert.equal(r.state.magic.barriers[0].perimIndex, 16);
  r = updateGame(r, 'magicDice', 'u0', 11, 6, 6, 2200);
  assert.equal(r.state.phase, 'move');
  assert.equal(r.state.roll, 6);
  r = updateGame(r, 'move', 'u0', 12, 0, 0, 2300); // bonus roll on 6
  r = updateGame(r, 'roll', 'u0', 13, null, 2, 2400);
  r = updateGame(r, 'move', 'u0', 14, 0, 0, 2500);
  assert.equal(r.state.turn, 1);

  // Enemy Blue (seat 1) at step 1 (global 14) rolls 5 -> would reach step 6 (global 19), halted at step 3 (global 16)!
  r.state.tokens[1][1] = 1;
  r = updateGame(r, 'roll', 'u1', 15, null, 5, 2600);
  r = updateGame(r, 'move', 'u1', 16, 1, 0, 2700);
  assert.equal(r.state.tokens[1][1], 3);
  assert.equal(r.state.magic.barriers.length, 0);
});

test('2v2 magic mode: player with all 4 tokens home gets no bonus roll and is skipped on future turns', () => {
  let r = magicRoom('2v2');
  // Seat 0 (team 0) has 3 tokens home and 1 token 1 step from home; teammate seat 2 still has tokens in play
  r.state.tokens[0] = [56, 56, 56, 55];
  r.state.tokens[2] = [10, -1, -1, -1];
  r.state.tokens[1] = [10, -1, -1, -1];
  r.state.tokens[3] = [10, -1, -1, -1];
  r.state.magic.inventory[0].plus1 = 1;

  // Even with +1 armed, sending the 4th token home passes the turn straight to seat 1 (no bonus roll)
  r = updateGame(r, 'plus1', 'u0', 0, null, 0, 1100);
  r = updateGame(r, 'roll', 'u0', 1, null, 1, 1200);
  r = updateGame(r, 'move', 'u0', 2, 3, 0, 1300);
  assert.deepEqual(r.state.tokens[0], [56, 56, 56, 56]);
  assert.equal(r.status, 'playing');
  assert.equal(r.state.turn, 1);
  assert.equal(r.state.bonus, false);
  assert.equal(r.state.magic.extraArmed, false);

  // Rotate seats 1 -> 2 -> 3 -> must skip seat 0 and go straight to seat 1
  r = updateGame(r, 'roll', 'u1', 3, null, 2, 1400);
  r = updateGame(r, 'move', 'u1', 4, 0, 0, 1500);
  assert.equal(r.state.turn, 2);

  r = updateGame(r, 'roll', 'u2', 5, null, 2, 1600);
  r = updateGame(r, 'move', 'u2', 6, 0, 0, 1700);
  assert.equal(r.state.turn, 3);

  r = updateGame(r, 'roll', 'u3', 7, null, 2, 1800);
  r = updateGame(r, 'move', 'u3', 8, 0, 0, 1900);
  assert.equal(r.state.turn, 1);
});

test('2v2 classic mode: player with all 4 tokens home is skipped on future turns', () => {
  let r = room('2v2', makeDeck([1, 2, 2, 2]));
  r.state.tokens[0] = [56, 56, 56, 55];
  r.state.tokens[2] = [10, 0, 0, 0];
  r = updateGame(r, 'roll', 'u0', 0, null, 1, 1100);
  r = updateGame(r, 'move', 'u0', 1, 3, 0, 1200);
  assert.equal(r.status, 'playing');
  assert.equal(r.state.turn, 1);
  assert.equal(r.state.bonus, false);

  r = updateGame(r, 'roll', 'u1', 2, null, 2, 1300);
  r = updateGame(r, 'move', 'u1', 3, 0, 0, 1400);
  r = updateGame(r, 'roll', 'u2', 4, null, 2, 1500);
  r = updateGame(r, 'move', 'u2', 5, 0, 0, 1600);
  r = updateGame(r, 'roll', 'u3', 6, null, 2, 1700);
  r = updateGame(r, 'move', 'u3', 7, 0, 0, 1800);
  assert.equal(r.state.turn, 1);
});

function magicFfaRoom(mode) {
  return {
    mode,
    variant: 'magic',
    entryAmount: 50,
    status: 'playing',
    players: Array.from({ length: 4 }, (_, i) => playerAt('u' + i, 'Player ' + i, mode, i)),
    state: initialState(4, 1000, undefined, true, mode),
  };
}

test('4p-1w magic mode: individual teams, seat 0 captures & blocks seat 2, ends on 1st finisher', () => {
  let r = magicFfaRoom('4p-1w');
  assert.deepEqual(r.players.map(p => p.team), [0, 1, 2, 3]);
  assert.deepEqual(r.state.finishOrder, []);
  assert.deepEqual(payoutsForRoom('4p-1w', 50), [200]);

  // Seat 0 (yellow) captures seat 2 (red) on global 5 — NOT blocked by 2v2 teammate rule
  r.state.tokens[0] = [4, -1, -1, -1]; // yellow global 4, roll 1 -> global 5
  r.state.tokens[2] = [31, -1, -1, -1]; // red global 5 (26 + 31 = 57 % 52 = 5)
  r = updateGame(r, 'roll', 'u0', 0, null, 1, 1100);
  r = updateGame(r, 'move', 'u0', 1, 0, 0, 1200);
  assert.equal(r.state.tokens[2][0], -1);
  assert.equal(r.state.turn, 0);
  assert.equal(r.state.bonus, true);

  // Seat 0 places a Breaker wall that halts seat 2 (red)
  r.state.magic.inventory[0].breaker = 1;
  r = updateGame(r, 'breaker', 'u0', 2, 29, 0, 1300); // global 29 (red step 3)
  r.state.tokens[2][0] = 1; // red global 27
  r.state.turn = 2;
  r.state.bonus = false;
  r = updateGame(r, 'roll', 'u2', 3, null, 5, 1400);
  r = updateGame(r, 'move', 'u2', 4, 0, 0, 1500);
  assert.equal(r.state.tokens[2][0], 3);
  assert.equal(r.state.magic.barriers.length, 0);

  // Seat 2 brings all 4 tokens home -> 4p-1w ends immediately with winner = 2
  r.state.tokens[2] = [56, 56, 56, 55];
  r.state.turn = 2;
  r = updateGame(r, 'roll', 'u2', 5, null, 1, 1600);
  r = updateGame(r, 'move', 'u2', 6, 3, 0, 1700);
  assert.equal(r.status, 'finished');
  assert.equal(r.state.winner, 2);
  assert.deepEqual(r.state.finishOrder, [2]);
});

test('4p-2w magic mode: continues after 1st finisher (skipping them), ends on 2nd finisher, exact payouts', () => {
  assert.deepEqual(payoutsForRoom('4p-2w', 10), [26, 14]);
  assert.deepEqual(payoutsForRoom('4p-2w', 50), [130, 70]);
  assert.deepEqual(payoutsForRoom('4p-2w', 100), [260, 140]);

  let r = magicFfaRoom('4p-2w');
  r.state.tokens[0] = [56, 56, 56, 55];
  r.state.tokens[1] = [10, -1, -1, -1];
  r.state.tokens[2] = [56, 56, 56, 55];
  r.state.tokens[3] = [10, -1, -1, -1];
  r.state.magic.inventory[0].plus1 = 1;

  // Seat 0 finishes first even with +1 armed -> no bonus roll, advances to seat 1
  r = updateGame(r, 'plus1', 'u0', 0, null, 0, 1100);
  r = updateGame(r, 'roll', 'u0', 1, null, 1, 1200);
  r = updateGame(r, 'move', 'u0', 2, 3, 0, 1300);
  assert.equal(r.status, 'playing');
  assert.deepEqual(r.state.finishOrder, [0]);
  assert.equal(r.state.turn, 1);
  assert.equal(r.state.bonus, false);

  // Seat 1 moves, then seat 2 finishes 2nd -> match ends with finishOrder [0, 2]
  r = updateGame(r, 'roll', 'u1', 3, null, 2, 1400);
  r = updateGame(r, 'move', 'u1', 4, 0, 0, 1500);
  assert.equal(r.state.turn, 2);

  r = updateGame(r, 'roll', 'u2', 5, null, 1, 1600);
  r = updateGame(r, 'move', 'u2', 6, 3, 0, 1700);
  assert.equal(r.status, 'finished');
  assert.deepEqual(r.state.finishOrder, [0, 2]);
  assert.equal(r.state.winner, 0);
  const ranked = rankFfaSeats(r.players, r.state);
  assert.deepEqual(ranked.slice(0, 2), [0, 2]);
});

test('4p-3w magic mode: tracks 3 finishers in exact order, skips finished seats, exact payouts', () => {
  assert.deepEqual(payoutsForRoom('4p-3w', 10), [20, 12, 8]);
  assert.deepEqual(payoutsForRoom('4p-3w', 50), [100, 60, 40]);
  assert.deepEqual(payoutsForRoom('4p-3w', 100), [200, 120, 80]);

  let r = magicFfaRoom('4p-3w');
  r.state.tokens[0] = [56, 56, 56, 55];
  r.state.tokens[1] = [10, -1, -1, -1];
  r.state.tokens[2] = [56, 56, 56, 55];
  r.state.tokens[3] = [56, 56, 56, 55];

  // Seat 0 finishes 1st
  r = updateGame(r, 'roll', 'u0', 0, null, 1, 1100);
  r = updateGame(r, 'move', 'u0', 1, 3, 0, 1200);
  assert.equal(r.status, 'playing');
  assert.deepEqual(r.state.finishOrder, [0]);
  assert.equal(r.state.turn, 1);

  // Seat 1 moves
  r = updateGame(r, 'roll', 'u1', 2, null, 2, 1300);
  r = updateGame(r, 'move', 'u1', 3, 0, 0, 1400);
  assert.equal(r.state.turn, 2);

  // Seat 2 finishes 2nd
  r = updateGame(r, 'roll', 'u2', 4, null, 1, 1500);
  r = updateGame(r, 'move', 'u2', 5, 3, 0, 1600);
  assert.equal(r.status, 'playing');
  assert.deepEqual(r.state.finishOrder, [0, 2]);
  assert.equal(r.state.turn, 3);

  // Seat 3 finishes 3rd -> match ends with [0, 2, 3]
  r = updateGame(r, 'roll', 'u3', 6, null, 1, 1700);
  r = updateGame(r, 'move', 'u3', 7, 3, 0, 1800);
  assert.equal(r.status, 'finished');
  assert.deepEqual(r.state.finishOrder, [0, 2, 3]);
  assert.equal(r.state.winner, 0);
  assert.deepEqual(rankFfaSeats(r.players, r.state), [0, 2, 3, 1]);
});

test('4p-3w magic mode: finishes early when skips leave at most 1 active unfinished player', () => {
  let r = magicFfaRoom('4p-3w');
  r.state.tokens[0] = [56, 56, 56, 56];
  r.state.finishOrder = [0];
  r.state.skips = [0, 0, 3, 2];
  r.state.turn = 3;
  r.state.deadline = 1000 + TURN_MS;

  r = updateGame(r, 'timeout', 'u1', 0, null, 0, 1000 + TURN_MS);
  assert.equal(r.status, 'finished');
  assert.equal(r.state.winner, 0);
  assert.deepEqual(rankFfaSeats(r.players, r.state).slice(0, 2), [0, 1]);
});

test('classic 4p-1w mode: individual teams, seat 0 captures seat 2 to step 0, ends on 1st finisher', () => {
  let r = room('4p-1w', makeDeck([1, 1]));
  assert.deepEqual(r.players.map(p => p.team), [0, 1, 2, 3]);
  assert.deepEqual(r.state.tokens[0], [0, 0, 0, 0]);
  assert.deepEqual(r.state.finishOrder, []);

  // Seat 0 (yellow) captures seat 2 (red) on global 5 -> resets seat 2 back to 0 and grants bonus roll
  r.state.tokens[0] = [4, 0, 0, 0];
  r.state.tokens[2] = [31, 0, 0, 0];
  r = updateGame(r, 'roll', 'u0', 0, null, 1, 1100);
  r = updateGame(r, 'move', 'u0', 1, 0, 0, 1200);
  assert.equal(r.state.tokens[2][0], 0);
  assert.equal(r.state.turn, 0);
  assert.equal(r.state.bonus, true);

  // Seat 2 brings all 4 tokens home -> classic 4p-1w ends immediately with winner = 2
  r.state.tokens[2] = [56, 56, 56, 55];
  r.state.turn = 2;
  r.state.bonus = false;
  r.state.movesUsed = [1, 0, 0, 0];
  r = updateGame(r, 'roll', 'u2', 2, null, 1, 1300);
  r = updateGame(r, 'move', 'u2', 3, 3, 0, 1400);
  assert.equal(r.status, 'finished');
  assert.equal(r.state.winner, 2);
  assert.deepEqual(r.state.finishOrder, [2]);
});

test('classic 4p-2w and 4p-3w: skip finished seats, track finish order, and rank remaining players after 24 moves', () => {
  // 4p-2w: finishes once 2 players bring all 4 home
  let r2 = room('4p-2w', makeDeck([1, 2, 1]));
  r2.state.tokens[0] = [56, 56, 56, 55];
  r2.state.tokens[1] = [10, 0, 0, 0];
  r2.state.tokens[2] = [56, 56, 56, 55];
  r2.state.tokens[3] = [5, 0, 0, 0];

  r2 = updateGame(r2, 'roll', 'u0', 0, null, 1, 1100);
  r2 = updateGame(r2, 'move', 'u0', 1, 3, 0, 1200);
  assert.equal(r2.status, 'playing');
  assert.deepEqual(r2.state.finishOrder, [0]);
  assert.equal(r2.state.turn, 1);

  r2 = updateGame(r2, 'roll', 'u1', 2, null, 2, 1300);
  r2 = updateGame(r2, 'move', 'u1', 3, 0, 0, 1400);
  assert.equal(r2.state.turn, 2);

  r2 = updateGame(r2, 'roll', 'u2', 4, null, 1, 1500);
  r2 = updateGame(r2, 'move', 'u2', 5, 3, 0, 1600);
  assert.equal(r2.status, 'finished');
  assert.deepEqual(r2.state.finishOrder, [0, 2]);
  assert.deepEqual(rankFfaSeats(r2.players, r2.state).slice(0, 2), [0, 2]);

  // 4p-3w: finishes by score when all 24 moves are used before 3 players reach home
  let r3 = room('4p-3w', makeDeck([], [2]));
  r3.state.tokens[0] = [56, 56, 56, 56]; // finished 1st
  r3.state.finishOrder = [0];
  r3.state.tokens[1] = [15, 0, 0, 0]; // 15 pts
  r3.state.tokens[2] = [40, 0, 0, 0]; // 40 pts
  r3.state.tokens[3] = [28, 0, 0, 0]; // 28 + 2 = 30 pts
  r3.state.movesUsed = [10, TOTAL_MOVES, TOTAL_MOVES, TOTAL_MOVES - 1];
  r3.state.turn = 3;

  r3 = updateGame(r3, 'roll', 'u3', 0, null, 2, 1100);
  r3 = updateGame(r3, 'move', 'u3', 1, 0, 0, 1200);
  assert.equal(r3.status, 'finished');
  assert.equal(r3.state.winner, 0);
  assert.deepEqual(rankFfaSeats(r3.players, r3.state), [0, 2, 3, 1]);
});
