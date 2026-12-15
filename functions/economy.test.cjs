const test = require('node:test');
const assert = require('node:assert/strict');
const { applyCommand, WAIT_MS } = require('./economy.cjs');
const NOW = 1700000000000;
const seed = () => ({ wallets: Object.fromEntries(['a','b','c','d'].map(uid => [uid, { total: 10000, withdrawable: 6000 }])) });
const ctx = (uid, more = {}) => ({ uid, name: uid, now: NOW, die: 6, candidate: '123456', ...more });
const cmd = (e, c, u, more) => applyCommand(e, c, ctx(u, more)).economy;
const create = (e, mode = '1v1', stake = 10) => cmd(e, { action: 'create', mode, stake, requestId: 'request_0000000001' }, 'a');
test('create/join hold main wallet funds and retries do not charge twice', () => {
  let e = create(seed());
  assert.equal(e.wallets.a.total, 9000);
  assert.equal(e.wallets.a.withdrawable, 6000);
  e = create(e);
  assert.equal(e.wallets.a.total, 9000);
  e = cmd(e, { action: 'join', code: '123456', mode: '1v1', stake: 10 }, 'b');
  assert.equal(e.rooms['123456'].status, 'playing');
  assert.equal(e.wallets.b.total, 9000);
  e = cmd(e, { action: 'join', code: '123456', mode: '1v1', stake: 10 }, 'b');
  assert.equal(e.wallets.b.total, 9000);
  assert.throws(() => cmd(e, { action: 'close', code: '123456' }, 'a'));
});
test('refund restores the original normal/winnings split exactly once', () => {
  let e = create(seed(), '1v1', 50);
  assert.equal(e.wallets.a.withdrawable, 5000);
  e = cmd(e, { action: 'close', code: '123456' }, 'a');
  assert.equal(e.wallets.a.total, 10000);
  assert.equal(e.wallets.a.withdrawable, 6000);
  e = cmd(e, { action: 'close', code: '123456' }, 'a');
  assert.equal(e.wallets.a.total, 10000);
});
test('insufficient funds and invalid actions do not mutate input', () => {
  const original = seed(); original.wallets.b.total = 0; original.wallets.b.withdrawable = 0;
  const e = create(original); const before = structuredClone(e);
  assert.throws(() => cmd(e, { action: 'join', code: '123456', mode: '1v1', stake: 10 }, 'b'), /Insufficient/);
  assert.deepEqual(e, before);
  assert.throws(() => cmd(e, { action: 'join', code: '123456', mode: '1v1', stake: 10 }, 'x'), /wallet/);
});
test('server roll, turn validation and team payout are atomic', () => {
  let e = create(seed(), '2v2', 50);
  for (const uid of ['b','c','d']) e = cmd(e, { action: 'join', code: '123456', mode: '2v2', stake: 50 }, uid);
  assert.throws(() => cmd(e, { action: 'roll', code: '123456', revision: 0 }, 'b'), /turn/);
  e = cmd(e, { action: 'roll', code: '123456', revision: 0, die: 1 }, 'a', { die: 6 });
  assert.equal(e.rooms['123456'].state.roll, 6);
  assert.throws(() => cmd(e, { action: 'move', code: '123456', revision: 0, tokenId: 0 }, 'a'), /changed/);
  // Arrange a near-finished game to test the final atomic settlement.
  const g = e.rooms['123456'].state;
  g.tokens[0] = [56,56,56,55]; g.tokens[2] = [56,56,56,56]; g.roll = 1;
  e = cmd(e, { action: 'move', code: '123456', revision: 1, tokenId: 3 }, 'a');
  assert.equal(e.rooms['123456'].status, 'finished');
  assert.equal(e.wallets.a.total, 15000); assert.equal(e.wallets.c.total, 15000);
  assert.equal(e.wallets.b.total, 5000); assert.equal(e.wallets.d.total, 5000);
  assert.equal(e.wallets.a.withdrawable, 15000);
  assert.throws(() => cmd(e, { action: 'move', code: '123456', revision: 1, tokenId: 3 }, 'a'), /active/);
});
test('expired waiting rooms refund; public callers cannot sweep', () => {
  let e = create(seed());
  assert.throws(() => cmd(e, { action: 'sweep', code: '123456' }, 'a'), /Invalid action/);
  e = applyCommand(e, { action: 'sweep', code: '123456' }, { internal: true, now: NOW + WAIT_MS }).economy;
  assert.equal(e.rooms['123456'].status, 'closed'); assert.equal(e.wallets.a.total, 10000);
});
test('three missed turns forfeit and settle once', () => {
  let e = create(seed());
  e = cmd(e, { action: 'join', code: '123456', mode: '1v1', stake: 10 }, 'b');
  e.rooms['123456'].misses[0] = 2;
  e = cmd(e, { action: 'timeout', code: '123456', revision: 0 }, 'b', { now: NOW + 60000 });
  assert.equal(e.rooms['123456'].winner, 1);
  assert.equal(e.wallets.b.total, 11000); assert.equal(e.wallets.a.total, 9000);
});
test('free rooms never modify wallets and stakes are allowlisted', () => {
  const initial = seed(); let e = create(initial, '1v1', 0);
  e = cmd(e, { action: 'join', code: '123456', mode: '1v1', stake: 0 }, 'b');
  assert.deepEqual(e.wallets, initial.wallets);
  assert.throws(() => create(initial, '1v1', 999), /Invalid mode or entry/);
});

test('joining requires confirmed terms and reused create IDs cannot change stakes', () => {
  const e = create(seed());
  assert.throws(() => cmd(e, { action: 'join', code: '123456', mode: '1v1', stake: 50 }, 'b'), /Entry amount/);
  assert.throws(() => create(e, '1v1', 20), /Request ID reused/);
  assert.equal(e.wallets.b.total, 10000);
});
