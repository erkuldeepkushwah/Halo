import { useCallback, useEffect, useRef, useState } from 'react';
import { signOut, type User } from 'firebase/auth';
import { onValue, ref, runTransaction, update } from 'firebase/database';
import { auth, db, playerPath, requirePrivateDatabase } from './firebase';
import { INITIAL_PLAYER_STATE } from './data/lobbyData';
import { openAccount, playerChanges, playerStateChanges, readPlayer } from './playerStore';
import { loadGuest, saveGuest } from './guest';
import type { PlayerState } from './types/app';

// The parent remounts this hook on UID changes so timers and pending edits stay with their owner.
export function usePlayer(user: User | null, guest: boolean) {
  const [player, renderPlayer] = useState(() => guest ? loadGuest() : INITIAL_PLAYER_STATE);
  const [temporary, setTemporary] = useState(false);
  const latest = useRef(player);
  const [ready, setReady] = useState(guest);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const pending = useRef(new Set<Promise<boolean>>());

  useEffect(() => {
    if (guest) {
      setTemporary(!saveGuest(latest.current));
      return;
    }
    if (!user) return;
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    const slow = window.setTimeout(() => {
      if (!disposed) setError('Connection is taking longer than expected. Check your network.');
    }, 25000);
    const fail = (reason?: unknown) => {
      clearTimeout(slow);
      if (!disposed) setError(reason instanceof Error && reason.message.startsWith('Player data protection')
        ? 'Signed in. Your online wallet and profile are paused until the database is private.'
        : 'Unable to load your player account. Please retry.');
    };
    async function connect() {
      await requirePrivateDatabase();
      if (disposed) return;
      const account = await openAccount(user!);
      if (disposed) return;
      unsubscribe = onValue(account, snapshot => {
        if (disposed) return;
        try {
          latest.current = readPlayer(snapshot.val());
          clearTimeout(slow);
          renderPlayer(latest.current);
          setReady(true);
          setError('');
        } catch { fail(); }
      }, fail);
    }
    void connect().catch(fail);
    return () => {
      disposed = true;
      clearTimeout(slow);
      unsubscribe?.();
    };
  }, [user, guest]);

  const setPlayer = useCallback((apply: (prev: PlayerState) => PlayerState): Promise<boolean> => {
    if (guest) {
      if (auth.currentUser) return Promise.resolve(false);
      const next = apply(latest.current);
      if (!Object.keys(playerChanges(latest.current, next)).length) return Promise.resolve(false);
      latest.current = next;
      renderPlayer(next);
      setTemporary(!saveGuest(next));
      return Promise.resolve(true);
    }
    if (!user || !ready || auth.currentUser?.uid !== user.uid) return Promise.resolve(false);
    const previous = latest.current;
    const preview = apply(previous);
    const changes = playerChanges(previous, preview);
    if (!Object.keys(changes).length) return Promise.resolve(false);
    const profilePatch = Object.fromEntries(Object.entries(changes)
      .filter(([key]) => key.startsWith('profile/'))
      .map(([key, value]) => [key.slice('profile/'.length), value]));
    const needsState = Object.keys(playerStateChanges(previous, preview)).length > 0;
    const requests: Promise<boolean>[] = [];
    if (needsState) {
      // Recalculate the split against the latest committed wallet on each transaction retry.
      // This serializes simultaneous bets, wins, bonus claims, referral increments and withdrawals.
      requests.push(runTransaction(ref(db, playerPath(user.uid) + '/playerState'), current => {
        if (!current || auth.currentUser?.uid !== user.uid) return;
        const snapshot = readPlayer({
          profile: { playerName: latest.current.playerName, avatarUrl: latest.current.avatarUrl || INITIAL_PLAYER_STATE.avatarUrl!, mobile: latest.current.boundPhone || undefined },
          playerState: current, welcomeBonusClaimed: true,
        });
        const next = apply(snapshot);
        const patch = playerStateChanges(snapshot, next);
        if (!Object.keys(patch).length) return;
        return { ...current, ...patch };
      }).then(result => result.committed));
    }
    if (Object.keys(profilePatch).length) {
      requests.push(update(ref(db, playerPath(user.uid) + '/profile'), profilePatch).then(() => true));
    }
    const request = Promise.all(requests).then(results => results.every(Boolean));
    pending.current.add(request);
    setSaving(true);
    return request.catch(() => {
      setError('A change could not be saved. Reload your saved balance and profile.');
      return false;
    }).finally(() => {
      pending.current.delete(request);
      setSaving(pending.current.size > 0);
    });
  }, [user, ready, guest]);

  const logout = async () => {
    try {
      await Promise.all(pending.current);
      if (!user || auth.currentUser?.uid !== user.uid) return false;
      await signOut(auth);
      return true;
    } catch {
      setError('Could not finish signing out. Please retry.');
      return false;
    }
  };
  return { player, setPlayer, ready, saving, error, logout, temporary };
}
