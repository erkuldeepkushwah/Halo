import test from 'node:test';
import assert from 'node:assert/strict';
import { playerAt, initialState, legalMoves, updateGame, TURN_MS } from '../src/components/games/ludo/onlineLudoEngine.js';
function room(mode = '2v2') {
  const n = mode === '1v1' ? 2 : 4;
  return { mode, status: 'playing', players: Array.from({length:n}, (_,i) => playerAt('u'+i, 'Player '+i, mode, i)), state: initialState(n, 1000) };
}
test('teams alternate and six enters a pawn', () => {
  let r = room();
  assert.deepEqual(r.players.map(p => p.team), [0,1,0,1]);
  assert.deepEqual(legalMoves([-1,-1,55,56], 6), [0,1]);
  r = updateGame(r, 'roll', 'u0', 0, null, 6, 1100);
  assert.equal(r.state.phase, 'move');
  r = updateGame(r, 'move', 'u0', 1, 0, 0, 1200);
  assert.equal(r.state.tokens[0][0], 0);
  assert.equal(r.state.turn, 0);
});
test('capture opponents but never teammates or safe squares', () => {
  let r = room();
  r.state.tokens[0][0] = 4; // global 4, roll 1 -> global 5
  r.state.tokens[1][0] = 44; // blue global 5
  r.state.tokens[2][0] = 31; // red global 5, teammate
  r = updateGame(r, 'roll', 'u0', 0, null, 1, 1100);
  r = updateGame(r, 'move', 'u0', 1, 0, 0, 1200);
  assert.equal(r.state.tokens[1][0], -1);
  assert.equal(r.state.tokens[2][0], 31);
  assert.equal(r.state.turn, 0);
  r = room(); r.state.tokens[0][0] = 7; r.state.tokens[1][0] = 47; // global 8 safe
  r = updateGame(r, 'roll', 'u0', 0, null, 1, 1100);
  r = updateGame(r, 'move', 'u0', 1, 0, 0, 1200);
  assert.equal(r.state.tokens[1][0], 47);
});
test('reject out of turn, stale actions and invalid moves', () => {
  const r = room('1v1');
  assert.throws(() => updateGame(r, 'roll', 'u1', 0, null, 6, 1100));
  assert.throws(() => updateGame(r, 'roll', 'u0', 1, null, 6, 1100));
  const next = updateGame(r, 'roll', 'u0', 0, null, 6, 1100);
  assert.throws(() => updateGame(next, 'move', 'u0', 1, 9, 0, 1200));
});
test('no legal move and timeout advance turns', () => {
  let r = room('1v1');
  r = updateGame(r, 'roll', 'u0', 0, null, 2, 1100);
  assert.equal(r.state.turn, 1);
  assert.throws(() => updateGame(r, 'timeout', 'u0', 1, null, 0, 1200));
  r = updateGame(r, 'timeout', 'u0', 1, null, 0, 1100 + TURN_MS);
  assert.equal(r.state.turn, 0);
});
test('team wins only when both teammates finish', () => {
  let r = room();
  r.state.tokens[0] = [56,56,56,55]; r.state.tokens[2] = [56,56,56,56];
  r = updateGame(r, 'roll', 'u0', 0, null, 1, 1100);
  r = updateGame(r, 'move', 'u0', 1, 3, 0, 1200);
  assert.equal(r.status, 'finished'); assert.equal(r.state.winner, 0);
});
