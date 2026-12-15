const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { initializeApp } = require('firebase-admin/app');
const { getDatabase } = require('firebase-admin/database');
const { randomInt } = require('node:crypto');
const { applyCommand, DomainError, validUid, validCode, WAIT_MS } = require('./economy.cjs');

initializeApp({ databaseURL: 'https://arena-5eae8-default-rtdb.firebaseio.com' });
const db = getDatabase();
const economy = db.ref('haloEconomy');
// A separate, deliberate cutover is required. Never enable on an unmigrated project.
const enabled = () => process.env.ENABLE_SECURE_ECONOMY === 'true';

async function transact(command, context) {
  let problem;
  const result = await economy.transaction(current => {
    problem = undefined;
    // Returning null on an empty local cache lets the server retry with its value.
    if (current === null) return null;
    try { return applyCommand(current, command, context).economy; }
    catch (e) { problem = e; return undefined; }
  }, undefined, false);
  if (problem) throw problem;
  if (!result.committed || !result.snapshot.exists()) throw new Error('Economy not provisioned.');
  const value = result.snapshot.val();
  const code = command.action === 'create'
    ? value.requests[context.uid + '_' + command.requestId]
    : command.code;
  if (!code) throw new Error('Missing room receipt.');
  return code;
}

exports.secureLudo = onCall({ region: 'us-central1', enforceAppCheck: true }, async request => {
  if (!enabled()) throw new HttpsError('failed-precondition', 'Secure economy is not enabled.');
  const uid = request.auth?.uid;
  if (!validUid(uid) || request.auth.token.firebase?.sign_in_provider !== 'password')
    throw new HttpsError('unauthenticated', 'Sign in with a Halo account.');
  const data = request.data || {};
  if (data.action === 'quote') {
    if (!validCode(data.code)) throw new HttpsError('invalid-argument', 'Invalid room code.');
    const room = (await db.ref('haloEconomy/rooms/' + data.code).get()).val();
    if (!room || room.status !== 'waiting' || room.createdAt + WAIT_MS <= Date.now())
      throw new HttpsError('not-found', 'Room closed or expired.');
    return { code: data.code, mode: room.mode, stake: room.stake / 100,
      joined: room.players.length, capacity: room.mode === '1v1' ? 2 : 4 };
  }
  if (!['create', 'join', 'close', 'roll', 'move', 'timeout'].includes(data.action))
    throw new HttpsError('invalid-argument', 'Invalid action.');
  // Do not accept balances, payouts, dice, identity, timestamps or internal flags from clients.
  const command = { action: data.action, code: data.code, mode: data.mode, stake: data.stake,
    requestId: data.requestId, revision: data.revision, tokenId: data.tokenId };
  const name = (await db.ref('haloPlayers/' + uid + '/profile/playerName').get()).val();
  if (typeof name !== 'string' || !name.trim())
    throw new HttpsError('failed-precondition', 'Complete your profile first.');
  for (let i = 0; i < 12; i++) {
    try {
      const code = await transact(command, { uid, name, now: Date.now(),
        die: randomInt(1, 7), candidate: String(randomInt(100000, 1000000)) });
      return { code };
    } catch (e) {
      if (e instanceof DomainError && e.message === 'Room code collision.' && data.action === 'create') continue;
      if (e instanceof DomainError) throw new HttpsError('failed-precondition', e.message);
      console.error('Secure Ludo transaction failed', e);
      throw new HttpsError('internal', 'Could not complete the operation. Retry with the same request ID.');
    }
  }
  throw new HttpsError('resource-exhausted', 'Could not allocate a room.');
});

exports.sweepSecureLudo = onSchedule({ schedule: 'every 1 minutes', region: 'us-central1' }, async () => {
  if (!enabled()) return;
  // Prototype scan; production should use a bounded, indexed expiry queue.
  const rooms = (await db.ref('haloEconomy/rooms').get()).val() || {};
  const now = Date.now();
  for (const [code, room] of Object.entries(rooms)) {
    if ((room.status === 'waiting' && room.createdAt + WAIT_MS <= now) ||
        (room.status === 'playing' && room.state.deadline <= now)) {
      try { await transact({ action: 'sweep', code }, { internal: true, now }); }
      catch (e) { console.error('Secure Ludo sweep failed', code, e); }
    }
  }
});
