import { onValue, ref, set, update } from 'firebase/database';
import { auth, db } from '../../../firebase';
import type { Room } from './onlineLudoStore';
import { onlineStatRecords, summarizeLudoStats } from './ludoStatsEngine.js';

export type LudoStats = ReturnType<typeof summarizeLudoStats>;

export async function saveOnlineMatchStats(code: string, room: Room): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || auth.currentUser?.isAnonymous || !/^[1-9][0-9]{5}$/.test(code)
      || !room.players.some(p => p.uid === uid)) return;
  const records = onlineStatRecords(room);
  const changes = Object.fromEntries(Object.entries(records).map(([playerUid, result]) =>
    ['haloLudoStats/' + playerUid + '/online/' + code, result]));
  // One atomic update, one key per room: refreshes and multiple participants
  // can retry without increasing the match count.
  if (Object.keys(changes).length) await update(ref(db), changes);
}

export async function savePracticeMatchStats(id: string, won: boolean, score: number,
  variant: 'classic' | 'magic', playerCount: number): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.isAnonymous) return;
  await set(ref(db, 'haloLudoStats/' + user.uid + '/practice/' + id), {
    won, score, variant, playerCount,
  });
}

export function subscribeLudoStats(uid: string, onStats: (stats: LudoStats) => void,
  onError: () => void): () => void {
  return onValue(ref(db, 'haloLudoStats/' + uid),
    snap => onStats(summarizeLudoStats(snap.val())), onError);
}
