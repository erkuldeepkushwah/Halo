import { get, onValue, ref, runTransaction } from 'firebase/database';
import { auth, db, playerPath } from '../../../firebase';
import { randomInt } from './matchDice.js';
import type { LudoColor } from './ludoTypes';
import type { MagicBarrier, MagicInventory, MagicPickup } from './magicLudo';
import { playerAt, initialState, updateGame } from './onlineLudoEngine.js';
import { saveOnlineMatchStats } from './ludoStatsStore';

export type Mode = '1v1' | '2v2' | '4p-1w' | '4p-2w' | '4p-3w';
export type Variant = 'classic' | 'magic';
export type EntryAmount = 0 | 10 | 20 | 50 | 100;
export type RoomPlayer = { uid: string; name: string; color: LudoColor; team: number };
export type OnlineMagicBarrier = MagicBarrier & { ownerTeam?: number };
export type OnlineMagicState = {
  pickups?: MagicPickup[];
  barriers?: OnlineMagicBarrier[];
  inventory?: MagicInventory[] | Record<string, MagicInventory>;
  extraArmed?: boolean;
  lastEvent?: string;
};
export type Game = {
  tokens: number[][];
  deck: (number | number[])[];
  movesUsed: number[];
  skips: number[];
  bonus: boolean;
  streak: number;
  turn: number;
  phase: 'roll' | 'move' | 'finished';
  roll: number;
  revision: number;
  deadline: number;
  winner: number;
  finishOrder?: number[];
  magic?: OnlineMagicState;
};
export type Room = {
  mode: Mode;
  variant?: Variant;
  entryAmount: number;
  owner: string;
  createdAt: number;
  status: 'waiting' | 'playing' | 'finished' | 'closed';
  players: RoomPlayer[];
  state?: Game;
};

let offset = 0;
onValue(ref(db, '.info/serverTimeOffset'), s => { offset = Number(s.val()) || 0; });
const now = () => Date.now() + offset;

export async function peekRoom(code: string): Promise<Room | null> {
  if (typeof code !== 'string' || !/^[1-9]\d{5}$/.test(code)) {
    throw Error('Enter a valid 6-digit code.');
  }
  const snap = await get(ref(db, 'haloLudoRooms/' + code));
  return snap.exists() ? (snap.val() as Room) : null;
}

export async function callRoom(data: Record<string, unknown>): Promise<{
  data: {
    code: string;
    entryAmount: number;
    createdAt: number;
    alreadyMember?: boolean;
    mode: Mode;
    variant: Variant;
  };
}> {
  const user = auth.currentUser;
  if (!user || user.isAnonymous) throw Error('Sign in with your Halo account.');
  const nameSnap = await get(ref(db, playerPath(user.uid) + '/profile/playerName'));
  const name = nameSnap.val();
  if (typeof name !== 'string' || !name.trim()) throw Error('Complete your Halo profile first.');
  const { action, mode, variant, code, revision, tokenId, face, entryAmount, balance } = data;
  if (action === 'create') {
    const validModes: Mode[] = ['1v1', '2v2', '4p-1w', '4p-2w', '4p-3w'];
    if (!validModes.includes(mode as Mode)) throw Error('Invalid mode.');
    const safeMode = mode as Mode;
    const safeVariant: Variant = variant === 'magic' ? 'magic' : 'classic';
    const safeEntry = [0, 10, 20, 50, 100].includes(Number(entryAmount)) ? Number(entryAmount) : 0;
    const createdAt = now();
    for (let i = 0; i < 15; i++) {
      const c = String(100000 + randomInt(900000));
      const room: Room = {
        mode: safeMode,
        ...(safeVariant === 'magic' ? { variant: 'magic' as const } : {}),
        entryAmount: safeEntry,
        owner: user.uid,
        createdAt,
        status: 'waiting',
        players: [playerAt(user.uid, name, safeMode, 0) as RoomPlayer],
      };
      const result = await runTransaction(ref(db, 'haloLudoRooms/' + c), old => old === null ? room : undefined, { applyLocally: false });
      if (result.committed) return { data: { code: c, entryAmount: safeEntry, createdAt, mode: safeMode, variant: safeVariant } };
    }
    throw Error('Could not allocate a room. Try again.');
  }
  if (typeof code !== 'string' || !/^[1-9]\d{5}$/.test(code)) throw Error('Enter a valid 6-digit code.');
  if (!['join', 'leave', 'roll', 'move', 'timeout', 'plus1', 'magicDice', 'breaker'].includes(String(action))) {
    throw Error('Invalid action.');
  }
  const roomRef = ref(db, 'haloLudoRooms/' + code);
  const existingSnap = await get(roomRef);
  if (!existingSnap.exists()) throw Error('Room not found.');
  const existingRoom = existingSnap.val() as Room;

  // Enforce join entry check BEFORE running transaction so insufficient-balance users never join
  if (action === 'join') {
    const alreadyInRoom = existingRoom.players?.some(p => p.uid === user.uid);
    const roomEntry = Number(existingRoom.entryAmount) || 0;
    if (!alreadyInRoom && roomEntry > 0 && typeof balance === 'number' && balance < roomEntry) {
      throw Error(`Insufficient balance for ₹${roomEntry} entry. Add cash to join this room.`);
    }
  }

  const die =
    action === 'roll'
      ? randomInt(6) + 1
      : action === 'magicDice'
      ? Number(face ?? tokenId ?? 0)
      : 0;
  let problem = '';
  let alreadyMember = false;
  let joinedRoomMeta = {
    entryAmount: Number(existingRoom.entryAmount) || 0,
    createdAt: Number(existingRoom.createdAt) || 0,
    mode: existingRoom.mode,
    variant: (existingRoom.variant === 'magic' ? 'magic' : 'classic') as Variant,
  };

  const result = await runTransaction(roomRef, value => {
    if (!value) return null;
    const room = value as Room;
    const index = room.players.findIndex(p => p.uid === user.uid);
    try {
      if (action === 'join') {
        if (room.status === 'closed') throw Error('Room is closed.');
        if (mode && mode !== room.mode) throw Error('This code belongs to a different mode.');
        const roomEntry = Number(room.entryAmount) || 0;
        const roomVariant: Variant = room.variant === 'magic' ? 'magic' : 'classic';
        joinedRoomMeta = {
          entryAmount: roomEntry,
          createdAt: Number(room.createdAt) || 0,
          mode: room.mode,
          variant: roomVariant,
        };
        if (index >= 0) {
          alreadyMember = true;
          return undefined; // already joined; no write needed
        }
        if (roomEntry > 0 && typeof balance === 'number' && balance < roomEntry) {
          throw Error(`Insufficient balance for ₹${roomEntry} entry. Add cash to join this room.`);
        }
        if (room.status !== 'waiting' || now() - room.createdAt > 1800000) throw Error('Room closed or expired.');
        const count = room.mode === '1v1' ? 2 : 4;
        if (room.players.length >= count) throw Error('Room is full.');
        const players = [...room.players, playerAt(user.uid, name, room.mode, room.players.length) as RoomPlayer];
        if (players.length === count) {
          return {
            ...room,
            players,
            status: 'playing',
            state: initialState(count, now(), undefined, roomVariant === 'magic', room.mode),
          };
        }
        return { ...room, players };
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
  const finalRoom = result.snapshot.val() as Room | null;
  if (result.committed && finalRoom?.status === 'finished') {
    // All players are recorded by the client that commits the final move,
    // even when the other participants have already left.
    void saveOnlineMatchStats(code as string, finalRoom).catch(() => {
      console.warn('Unable to sync finished Ludo match stats.');
    });
  }
  return {
    data: {
      code,
      entryAmount: joinedRoomMeta.entryAmount,
      createdAt: joinedRoomMeta.createdAt,
      mode: joinedRoomMeta.mode,
      variant: joinedRoomMeta.variant,
      alreadyMember,
    },
  };
}
