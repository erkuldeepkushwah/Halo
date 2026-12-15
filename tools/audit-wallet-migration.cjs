#!/usr/bin/env node
'use strict';
// Offline only. Never writes to Firebase or trusts a client balance as verified.
const fs = require('node:fs');
function paise(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  const n = Math.round(value * 100);
  return Number.isSafeInteger(n) && Math.abs(value * 100 - n) < 1e-6 ? n : null;
}
function validPair(total, wins) {
  return Number.isSafeInteger(total) && Number.isSafeInteger(wins) &&
    total >= 0 && wins >= 0 && wins <= total && total <= 1_000_000_000_000;
}
// verified is an independently reconciled, operator-reviewed map in integer paise.
// Matching values alone do not authenticate the source of this file.
function audit(players, verified) {
  if (!players || typeof players !== 'object' || Array.isArray(players) ||
      !verified || typeof verified !== 'object' || Array.isArray(verified))
    throw new Error('Expected UID-keyed player and verified maps.');
  const rows = [];
  for (const uid of new Set([...Object.keys(players), ...Object.keys(verified)])) {
    const p = Object.hasOwn(players, uid) ? players[uid]?.playerState : undefined;
    const v = Object.hasOwn(verified, uid) ? verified[uid] : undefined;
    const total = paise(p?.balance), wins = paise(p?.withdrawableBalance);
    let status;
    if (!p) status = 'missing_legacy';
    else if (!validPair(total, wins)) status = 'invalid_legacy';
    else if (!v) status = 'missing_verified';
    else if (!validPair(v.total, v.withdrawable)) status = 'invalid_verified';
    else if (total !== v.total || wins !== v.withdrawable) status = 'mismatch';
    else status = 'matched_review_required';
    rows.push({ uid, status });
  }
  return { count: rows.length, reviewRequired: rows.filter(r => r.status !== 'matched_review_required').length, rows };
}
if (require.main === module) {
  try {
    const [legacyPath, verifiedPath] = process.argv.slice(2);
    if (!legacyPath || !verifiedPath) throw new Error('Usage: node tools/audit-wallet-migration.cjs legacy.json verified.json');
    const legacy = JSON.parse(fs.readFileSync(legacyPath, 'utf8'));
    const verified = JSON.parse(fs.readFileSync(verifiedPath, 'utf8'));
    const result = audit(legacy.haloPlayers ?? legacy, verified);
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    if (result.reviewRequired) process.exitCode = 2;
  } catch (e) { process.stderr.write(e.message + '\n'); process.exitCode = 1; }
}
module.exports = { audit, paise };
