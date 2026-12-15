const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getDatabase } = require('firebase-admin/database');
const { randomInt } = require('node:crypto');
const { playerAt, initialState, updateGame } = require('./engine.cjs');
initializeApp({ databaseURL: 'https://arena-5eae8-default-rtdb.firebaseio.com' });
const db = getDatabase();
const WAIT_MS = 30 * 60 * 1000;
const fail = message => { throw new HttpsError('failed-precondition', message); };

exports.ludoRoom = onCall({ region: 'us-central1' }, async request => {
  const uid = request.auth?.uid;
  if (!uid || request.auth.token.firebase?.sign_in_provider !== 'password')
    throw new HttpsError('unauthenticated', 'Sign in with your Halo account.');
  const profile = (await db.ref('haloPlayers/' + uid + '/profile/playerName').get()).val();
  if (typeof profile !== 'string' || !profile.trim()) fail('Complete your Halo profile first.');
  const name = profile.slice(0, 18);
  const { action, mode, code, revision, tokenId } = request.data || {};
  const rooms = db.ref('haloLudoRooms');
  if (action === 'create') {
    if (!['1v1', '2v2'].includes(mode)) fail('Invalid mode.');
    for (let attempt = 0; attempt < 12; attempt++) {
      const roomCode = String(randomInt(100000, 1000000));
      const now = Date.now();
      const room = { mode, owner: uid, createdAt: now, status: 'waiting',
        players: [playerAt(uid, name, mode, 0)] };
      const result = await rooms.child(roomCode).transaction(current => current === null ? room : undefined, undefined, false);
      if (result.committed) return { code: roomCode };
    }
    throw new HttpsError('resource-exhausted', 'Could not allocate a room. Try again.');
  }
  if (typeof code !== 'string' || !/^[1-9][0-9]{5}$/.test(code)) fail('Enter a valid 6-digit room code.');
  if (!['join', 'leave', 'roll', 'move', 'timeout'].includes(action)) fail('Invalid action.');
  const ref = rooms.child(code);
  const now = Date.now();
  const die = action === 'roll' ? randomInt(1, 7) : 0;
  let problem = '';
  const result = await ref.transaction(room => {
    if (!room) return null;
    const players = room.players || [];
    const index = players.findIndex(p => p.uid === uid);
    try {
      if (action === 'join') {
        if (room.status === 'closed') throw Error('Room is closed.');
        if (mode && mode !== room.mode) throw Error('This code belongs to a different game mode.');
        if (index >= 0) return room; // reconnect
        if (room.status !== 'waiting' || now - room.createdAt > WAIT_MS) throw Error('Room is closed or expired.');
        const count = room.mode === '1v1' ? 2 : 4;
        if (players.length >= count) throw Error('Room is full.');
        const next = [...players, playerAt(uid, name, room.mode, players.length)];
        return next.length === count
          ? { ...room, players: next, status: 'playing', state: initialState(count, now) }
          : { ...room, players: next };
      }
      if (index < 0) throw Error('Not a room member.');
      if (action === 'leave') {
        if (room.status !== 'waiting') throw Error('Match already started.');
        const next = players.filter(p => p.uid !== uid).map((p, i) => playerAt(p.uid, p.name, room.mode, i));
        // Keep a closed tombstone so an old code cannot refer to a new room.
        return next.length ? { ...room, players: next, owner: next[0].uid }
          : { ...room, status: 'closed', players };
      }
      if (!Number.isSafeInteger(revision)) throw Error('Invalid revision.');
      return updateGame(room, action, uid, revision, tokenId, die, now);
    } catch (e) { problem = e.message; return undefined; }
  }, undefined, false);
  if (!result.committed || !result.snapshot.exists()) fail(problem || 'Room not found.');
  return { code };
});

