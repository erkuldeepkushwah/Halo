const { playerAt, initialState, updateGame } = require('./ludo.cjs');
const STAKES = new Set([0, 10, 20, 50, 100]);
const MAX = 1_000_000_000_000;
const WAIT_MS = 30 * 60_000;
class DomainError extends Error {}
const fail = message => { throw new DomainError(message); };
const validUid = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(x) &&
  !['__proto__', 'constructor', 'prototype'].includes(x);
const validCode = x => typeof x === 'string' && /^[1-9][0-9]{5}$/.test(x);
function wallet(e, uid) {
  const w = e.wallets && Object.hasOwn(e.wallets, uid) && e.wallets[uid];
  if (!w || !Number.isSafeInteger(w.total) || !Number.isSafeInteger(w.withdrawable) ||
      w.total < 0 || w.total > MAX || w.withdrawable < 0 || w.withdrawable > w.total)
    fail('Secure wallet is not provisioned.');
  return w;
}
function record(w, key, entry) {
  w.entries ||= {};
  if (Object.hasOwn(w.entries, key)) fail('Duplicate wallet operation.');
  w.entries[key] = entry;
}
function hold(e, uid, code, amount, now) {
  if (!amount) return { normal: 0, winnings: 0 };
  const w = wallet(e, uid);
  if (w.total < amount) fail('Insufficient main wallet balance.');
  // Same spend order as the main wallet: normal balance before winnings.
  const normal = Math.min(amount, w.total - w.withdrawable);
  const winnings = amount - normal;
  w.total -= amount; w.withdrawable -= winnings;
  record(w, 'ludo_' + code + '_hold', { kind: 'hold', amount: -amount, withdrawableDelta: -winnings, at: now });
  return { normal, winnings };
}
function refund(e, room, now) {
  if (!room.stake) return;
  room.players.forEach((p, i) => {
    const w = wallet(e, p.uid), h = room.holds[i];
    w.total += h.normal + h.winnings; w.withdrawable += h.winnings;
    if (w.total > MAX) fail('Wallet limit exceeded.');
    record(w, 'ludo_' + room.code + '_refund', { kind: 'refund', amount: room.stake,
      withdrawableDelta: h.winnings, at: now });
  });
}
function settle(e, room, winner, now) {
  if (![0, 1].includes(winner)) fail('Invalid winning team.');
  if (room.stake) {
    const winners = room.players.filter(p => p.team === winner);
    const payout = room.stake * room.players.length / winners.length;
    if (!Number.isSafeInteger(payout)) fail('Invalid payout.');
    for (const p of winners) {
      const w = wallet(e, p.uid);
      if (w.total + payout > MAX) fail('Wallet limit exceeded.');
      w.total += payout; w.withdrawable += payout;
      record(w, 'ludo_' + room.code + '_win', { kind: 'win', amount: payout, withdrawableDelta: payout, at: now });
    }
  }
  room.status = 'finished'; room.winner = winner; room.settledAt = now;
}
function close(e, room, now) {
  refund(e, room, now); room.status = 'closed'; room.settledAt = now;
}
function advanceTimeout(e, room, now) {
  if (room.status !== 'playing' || now < room.state.deadline) return;
  const turn = room.state.turn;
  room.misses[turn]++;
  if (room.misses[turn] >= 3) {
    room.state.phase = 'finished'; room.state.winner = 1 - room.players[turn].team;
    room.state.deadline = 0; room.state.revision++;
    settle(e, room, room.state.winner, now); return;
  }
  const next = updateGame(room, 'timeout', room.players[turn].uid, room.state.revision, null, 0, now);
  room.state = next.state;
}
function applyCommand(input, command, ctx) {
  const { uid, name, now, die, candidate, internal = false } = ctx;
  if (!Number.isSafeInteger(now) || now <= 0) fail('Invalid clock.');
  if (!internal && !validUid(uid)) fail('Sign in required.');
  const e = structuredClone(input || {});
  e.rooms ||= {}; e.requests ||= {};
  const { action, code, mode, stake, requestId, revision, tokenId } = command || {};
  if (action === 'create') {
    if (!['1v1', '2v2'].includes(mode) || !STAKES.has(stake)) fail('Invalid mode or entry.');
    if (typeof requestId !== 'string' || !/^[A-Za-z0-9_-]{16,80}$/.test(requestId)) fail('Invalid request ID.');
    const key = uid + '_' + requestId;
    if (Object.hasOwn(e.requests, key)) {
      const prior = e.rooms[e.requests[key]];
      if (!prior || prior.owner !== uid || prior.mode !== mode || prior.stake !== stake * 100)
        fail('Request ID reused with different parameters.');
      return { economy: e, code: e.requests[key] };
    }
    if (!validCode(candidate) || Object.hasOwn(e.rooms, candidate)) fail('Room code collision.');
    const room = { code: candidate, mode, stake: stake * 100, owner: uid, createdAt: now, status: 'waiting',
      players: [playerAt(uid, String(name || 'Player').slice(0, 18), mode, 0)], holds: [], misses: [0] };
    room.holds.push(hold(e, uid, candidate, room.stake, now));
    e.rooms[candidate] = room; e.requests[key] = candidate;
    return { economy: e, code: candidate };
  }
  if (!validCode(code) || !Object.hasOwn(e.rooms, code)) fail('Room not found.');
  const room = e.rooms[code];
  const index = room.players.findIndex(p => p.uid === uid);
  if (action === 'join') {
    if (mode !== room.mode) fail('Wrong game mode.');
    if (!STAKES.has(stake) || stake * 100 !== room.stake) fail('Entry amount changed. Review room terms.');
    if (index >= 0) return { economy: e, code };
    if (room.status !== 'waiting' || now >= room.createdAt + WAIT_MS) fail('Room closed or expired.');
    const capacity = room.mode === '1v1' ? 2 : 4;
    if (room.players.length >= capacity) fail('Room is full.');
    const funding = hold(e, uid, code, room.stake, now);
    room.players.push(playerAt(uid, String(name || 'Player').slice(0, 18), room.mode, room.players.length));
    room.holds.push(funding); room.misses.push(0);
    if (room.players.length === capacity) { room.status = 'playing'; room.state = initialState(capacity, now); }
  } else if (action === 'close') {
    if (room.status === 'closed' && room.owner === uid) return { economy: e, code };
    if (room.status !== 'waiting' || room.owner !== uid) fail('Only the host can close a waiting room.');
    close(e, room, now);
  } else if (action === 'sweep' && internal) {
    if (room.status === 'waiting' && now >= room.createdAt + WAIT_MS) close(e, room, now);
    else advanceTimeout(e, room, now);
  } else if (['roll', 'move', 'timeout'].includes(action)) {
    if (index < 0) fail('Not a room member.');
    if (room.status !== 'playing' || !room.state) fail('Match is not active.');
    if (!Number.isSafeInteger(revision) || revision !== room.state.revision) fail('Game changed. Refresh and retry.');
    if (action === 'timeout') { if (now < room.state.deadline) fail('Turn has not expired.'); advanceTimeout(e, room, now); }
    else {
      let next;
      try { next = updateGame(room, action, uid, revision, tokenId, die, now); }
      catch (error) { fail(error.message); }
      room.state = next.state; room.status = next.status;
      if (action === 'move' || (action === 'roll' && room.state.phase === 'roll'))
        room.misses[index] = 0;
      if (room.status === 'finished') settle(e, room, room.state.winner, now);
    }
  } else fail('Invalid action.');
  return { economy: e, code };
}
module.exports = { applyCommand, DomainError, validUid, validCode, WAIT_MS };

