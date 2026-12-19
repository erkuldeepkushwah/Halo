import test from 'node:test';
import assert from 'node:assert/strict';
import { onlineStatRecords, summarizeLudoStats } from '../src/components/games/ludo/ludoStatsEngine.js';

const room = (mode, winner, tokens, finishOrder = [], skips = []) => ({
  status: 'finished', mode, createdAt: 1234,
  players: tokens.map((_, i) => ({ uid: 'p' + i })),
  state: { phase: 'finished', winner, tokens, finishOrder, skips: tokens.map((_, i) => skips[i] || 0) },
});
test('Only finished rooms count, score is derived from the final board', () => {
  const r = room('1v1', 0, [[56, 10, -1, 2], [0, 0, 0, 0]]);
  assert.deepEqual(onlineStatRecords({ ...r, status: 'playing' }), {});
  assert.deepEqual(onlineStatRecords({ ...r, state: { ...r.state, phase: 'move' } }), {});
  const records = onlineStatRecords(r);
  assert.equal(records.p0.score, 124);
  assert.equal(summarizeLudoStats({ online: { 123456: records.p0 } }).win, 1);
  assert.equal(summarizeLudoStats({ online: { 123456: records.p1 } }).lose, 1);
});
test('2v2 gives both teammates the same outcome; replay is idempotent', () => {
  const r = room('2v2', 1, Array.from({length: 4}, () => [56, 0, 0, 0]));
  const records = onlineStatRecords(r);
  const history = { online: {} };
  history.online[123456] = records.p3;
  history.online[123456] = records.p3;
  assert.equal(summarizeLudoStats(history).total, 1);
  assert.equal(summarizeLudoStats(history).win, 1);
  assert.equal(summarizeLudoStats({ online: { 123456: records.p1 } }).win, 1);
  assert.equal(summarizeLudoStats({ online: { 123456: records.p2 } }).lose, 1);
});
test('FFA winner counts follow finish order, score, and skips', () => {
  for (const n of [1, 2, 3]) {
    const r = room('4p-' + n + 'w', 2, [[50, 50, 50, 50], [56, 56, 56, 56], [56, 56, 56, 56], [0, 0, 0, 0]], [2, 1], [0, 0, 0, 3]);
    const records = onlineStatRecords(r);
    const won = Object.values(records).map((record) => summarizeLudoStats({ online: { 123456: record } }).win);
    assert.deepEqual(won, [n >= 3 ? 1 : 0, n >= 2 ? 1 : 0, 1, 0]);
  }
});
test('Online and bot play are reported separately and score totals match', () => {
  const r = room('1v1', 1, [[0, 0, 0, 20], [56, 0, 0, 0]]);
  const stats = summarizeLudoStats({ online: { 123456: onlineStatRecords(r).p0 }, practice: { a: { won: true, score: 44 } } });
  assert.deepEqual([stats.total, stats.win, stats.lose, stats.score, stats.best], [2, 1, 1, 64, 44]);
  assert.equal(stats.online.lose, 1);
  assert.equal(stats.practice.win, 1);
});
