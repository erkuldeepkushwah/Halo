const test = require('node:test');
const assert = require('node:assert/strict');
const { audit, paise } = require('./audit-wallet-migration.cjs');
test('reject invalid currency and sub-paise values', () => {
  assert.equal(paise(12.34), 1234);
  for (const n of [-1, NaN, Infinity, 1.001, '1', null]) assert.equal(paise(n), null);
});
test('never approves missing, invalid or mismatched balances', () => {
  const result = audit({
    a: { playerState: { balance: 50, withdrawableBalance: 10 } },
    b: { playerState: { balance: 50, withdrawableBalance: 60 } },
    c: { playerState: { balance: 20, withdrawableBalance: 0 } },
    d: { playerState: { balance: 20, withdrawableBalance: 0 } },
    e: { playerState: { balance: 20, withdrawableBalance: 0 } }
  }, { a: { total: 5000, withdrawable: 1000 }, b: { total: 5000, withdrawable: 6000 },
    d: { total: 2100, withdrawable: 0 }, e: { total: 1, withdrawable: 2 },
    f: { total: 100, withdrawable: 0 } });
  assert.deepEqual(result.rows.map(r => r.status), ['matched_review_required','invalid_legacy','missing_verified','mismatch','invalid_verified','missing_legacy']);
  assert.equal(result.reviewRequired, 5);
});
