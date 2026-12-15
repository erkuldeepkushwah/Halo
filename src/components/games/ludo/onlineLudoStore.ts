import { get, onValue, ref, runTransaction } from 'firebase/database';
import { auth, db, playerPath } from '../../../firebase';
import type { LudoColor } from './ludoTypes';
import { playerAt, initialState, updateGame } from './onlineLudoEngine.js';

export type Mode = '1v1' | '2v2';
export type RoomPlayer = { uid: string; name: string; color: LudoColor; team: number };
export type Game = { tokens: number[][]; turn: number; phase: 'roll' | 'move' | 'finished'; roll: number; revision: number; deadline: number; winner: number };
export type Room = { mode: Mode; owner: string; createdAt: number; status: 'waiting' | 'playing' | 'finished' | 'closed'; players: RoomPlayer[]; state?: Game };

let offset = 0;
onValue(ref(db, '.info/serverTimeOffset'), s => { offset = Number(s.val()) || 0; });
const now = () => Date.now() + offset;
function randomInt(max: number) {
  const limit = Math.floor(0x100000000 / max) * max;
  const a = new Uint32Array(1);
  do { crypto.getRandomValues(a); } while (a[0] >= limit);
  return a[0] % max;
}
export async function callRoom(data: Record<string, unknown>): Promise<{ data: { code: string } }> {
  const user = auth.currentUser;
  if (!user || user.isAnonymous) throw Error('Sign in with your Halo account.');
  const nameSnap = await get(ref(db, playerPath(user.uid) + '/profile/playerName'));
  const name = nameSnap.val();
  if (typeof name !== 'string' || !name.trim()) throw Error('Complete your Halo profile first.');
  const { action, mode, code, revision, tokenId } = data;
  if (action === 'create') {
    if (mode !== '1v1' && mode !== '2v2') throw Error('Invalid mode.');
    for (let i = 0; i < 15; i++) {
      const c = String(100000 + randomInt(900000));
      const room: Room = { mode, owner: user.uid, createdAt: now(), status: 'waiting',
        players: [playerAt(user.uid, name, mode, 0) as RoomPlayer] };
      const result = await runTransaction(ref(db, 'haloLudoRooms/' + c), old => old === null ? room : undefined, { applyLocally: false });
      if (result.committed) return { data: { code: c } };
    }
    throw Error('Could not allocate a room. Try again.');
  }
  if (typeof code !== 'string' || !/^[1-9]\d{5}$/.test(code)) throw Error('Enter a valid 6-digit code.');
  if (!['join', 'leave', 'roll', 'move', 'timeout'].includes(String(action))) throw Error('Invalid action.');
  const roomRef = ref(db, 'haloLudoRooms/' + code);
  if (!(await get(roomRef)).exists()) throw Error('Room not found.');
  const die = action === 'roll' ? randomInt(6) + 1 : 0;
  let problem = '';
  const result = await runTransaction(roomRef, value => {
    if (!value) return null;
    const room = value as Room;
    const index = room.players.findIndex(p => p.uid === user.uid);
    try {
      if (action === 'join') {
        if (room.status === 'closed') throw Error('Room is closed.');
        if (mode && mode !== room.mode) throw Error('This code belongs to a different mode.');
        if (index >= 0) return undefined; // already joined; no write needed
        if (room.status !== 'waiting' || now() - room.createdAt > 1800000) throw Error('Room closed or expired.');
        const count = room.mode === '1v1' ? 2 : 4;
        if (room.players.length >= count) throw Error('Room is full.');
        const players = [...room.players, playerAt(user.uid, name, room.mode, room.players.length) as RoomPlayer];
        return players.length === count ? { ...room, players, status: 'playing', state: initialState(count, now()) } : { ...room, players };
      }
      if (index < 0) throw Error('Not a room member.');
      if (action === 'leave') {
        if (room.status !== 'waiting' || room.owner !== user.uid) throw Error('Only the host can close a waiting room.');
        return { ...room, status: 'closed' };
      }
      if (typeof revision !== 'number' || !Number.isSafeInteger(revision)) throw Error('Invalid revision.');
      return updateGame(room, String(action), user.uid, revision, tokenId, die, now());
    } catch (e) { problem = e instanceof Error ? e.message : 'Invalid action.'; return undefined; }
  }, { applyLocally: false });
  if (problem) throw Error(problem);
  if (!result.committed && action !== 'join') throw Error('Room changed. Try again.');
  return { data: { code } };
}
