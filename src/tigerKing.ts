import { useCallback, useEffect, useRef, useState } from 'react';
import { onValue, ref, runTransaction, serverTimestamp, set } from 'firebase/database';
import { db } from './firebase';
import type { PlayerState, TigerKingEntry } from './types/app';

const ROUND_DURATION = 24 * 60 * 60 * 1000;

interface TigerKingTimer {
  startAt: number;
  endAt: number;
}

export type TigerKingRoundEntry = TigerKingEntry & { totalBet: number };

function roundTimer(time: number): TigerKingTimer {
  const startAt = Math.floor(time / ROUND_DURATION) * ROUND_DURATION;
  return { startAt, endAt: startAt + ROUND_DURATION };
}

async function ensureRound(timer: TigerKingTimer) {
  const result = await runTransaction(
    ref(db, `tigerKingEvents/${timer.startAt}/timer`),
    current => current ? undefined : timer,
    { applyLocally: false }
  );
  if (result.snapshot.child('endAt').val() !== timer.endAt) {
    throw new Error('Tiger King event timer is unavailable.');
  }
}

export function useTigerKing(uid: string | undefined, player: PlayerState, ready: boolean) {
  const [serverOffset, setServerOffset] = useState<number | null>(null);
  const [roundId, setRoundId] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [error, setError] = useState('');
  const offsetRef = useRef<number | null>(null);
  const initializedRound = useRef<number | null>(null);

  useEffect(() => {
    if (!uid || !ready) return;
    const unsubscribe = onValue(ref(db, '.info/serverTimeOffset'), snapshot => {
      if (typeof snapshot.val() !== 'number') return;
      offsetRef.current = snapshot.val();
      setServerOffset(snapshot.val());
      setRoundId(String(roundTimer(Date.now() + snapshot.val()).startAt));
    });
    const tick = window.setInterval(() => {
      if (offsetRef.current !== null) setRoundId(String(roundTimer(Date.now() + offsetRef.current).startAt));
    }, 1000);
    return () => {
      unsubscribe();
      window.clearInterval(tick);
      offsetRef.current = null;
    };
  }, [uid, ready]);

  useEffect(() => {
    if (!uid || !ready || !roundId) return;
    const timer = roundTimer(Number(roundId));
    let disposed = false;
    ensureRound(timer).then(() => {
      if (!disposed) {
        initializedRound.current = timer.startAt;
        setError('');
      }
    }).catch(() => {
      if (!disposed) setError('Tiger King event could not sync. Check RTDB rules and connection.');
    });
    return () => { disposed = true; };
  }, [uid, ready, roundId]);

  useEffect(() => {
    if (!uid || !ready) return;
    return onValue(ref(db, `tigerKingPlayerEvents/${uid}`), snapshot => {
      setHistory(Object.keys(snapshot.val() ?? {}).sort((a, b) => Number(b) - Number(a)));
    }, () => setHistory([]));
  }, [uid, ready]);

  const recordRound = useCallback(async (totalBet: number, totalWon: number) => {
    if (!uid || !ready || offsetRef.current === null || !Number.isFinite(totalBet) || totalBet <= 0 || !Number.isFinite(totalWon) || totalWon < 0) return;
    const timer = roundTimer(Date.now() + offsetRef.current);
    const id = String(timer.startAt);
    try {
      if (initializedRound.current !== timer.startAt) {
        await ensureRound(timer);
        initializedRound.current = timer.startAt;
      }
      await runTransaction(ref(db, `tigerKingEvents/${id}/entries/${uid}`), current => ({
        name: player.playerName,
        totalWon: Number((Math.max(0, Number(current?.totalWon) || 0) + totalWon).toFixed(2)),
        totalBet: Number((Math.max(0, Number(current?.totalBet) || 0) + totalBet).toFixed(2)),
        vip: player.vipLevel,
        avatar: player.avatarUrl || '/assets/sprites/avatar.png',
        ringClass: 'from-slate-100 via-slate-300 to-slate-500',
        badgeBg: 'bg-slate-600',
        updatedAt: serverTimestamp(),
      }), { applyLocally: false });
      await set(ref(db, `tigerKingPlayerEvents/${uid}/${id}`), true);
      setError('');
    } catch {
      setError('Tiger King round could not be saved. Check RTDB rules and connection.');
    }
  }, [uid, ready, player.playerName, player.vipLevel, player.avatarUrl]);

  const previousRoundId = roundId ? String(Number(roundId) - ROUND_DURATION) : null;
  return { roundId, previousRoundId, serverOffset, history, error, recordRound };
}

export function useTigerKingEvent(uid: string | undefined, roundId: string | null) {
  const [event, setEvent] = useState<{ id: string; timer: TigerKingTimer; entries: TigerKingRoundEntry[] } | null>(null);
  const [error, setError] = useState('');
  const [loadedRoundId, setLoadedRoundId] = useState<string | null>(null);
  useEffect(() => {
    setEvent(null);
    setLoadedRoundId(null);
    setError('');
    if (!uid || !roundId) return;
    return onValue(ref(db, `tigerKingEvents/${roundId}`), snapshot => {
      setLoadedRoundId(roundId);
      const timer = snapshot.child('timer').val() as TigerKingTimer | null;
      if (!timer) return;
      const stored = (snapshot.child('entries').val() ?? {}) as Record<string, Omit<TigerKingRoundEntry, 'id' | 'isSelf'>>;
      const entries = Object.entries(stored)
        .map(([id, row]) => ({ ...row, id, isSelf: id === uid }))
        .filter(row => Number.isFinite(row.totalWon) && Number.isFinite(row.totalBet) && row.totalBet > 0)
        .sort((a, b) => b.totalWon - a.totalWon || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      setEvent({ id: roundId, timer, entries });
    }, () => setError('Tiger King ranking could not load.'));
  }, [uid, roundId]);
  return { event: event?.id === roundId ? event : null, loaded: !!roundId && loadedRoundId === roundId, error };
}

export function tigerKingPrize(rank: number, row: TigerKingRoundEntry | undefined): number {
  if (!row || row.totalBet <= 0 || rank < 1) return 0;
  if (rank === 1) return row.totalWon > 0 ? 10000 : 0;
  return 30;
}
