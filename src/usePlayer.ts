import { useCallback, useEffect, useRef, useState } from 'react';
import { signOut, type User } from 'firebase/auth';
import { onValue, ref, update } from 'firebase/database';
import { auth, db, playerPath, requirePrivateDatabase } from './firebase';
import { INITIAL_PLAYER_STATE } from './data/lobbyData';
import { openAccount, playerChanges, readPlayer } from './playerStore';
import type { PlayerState } from './types/app';

// The parent remounts this hook on UID changes so timers and pending edits stay with their owner.
export function usePlayer(user: User | null) {
  const [player, renderPlayer] = useState(INITIAL_PLAYER_STATE);
  const latest = useRef(player);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const pending = useRef(new Set<Promise<void>>());

  useEffect(() => {
    if (!user) return;
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    const slow = window.setTimeout(() => {
      if (!disposed) setError('Connection is taking longer than expected. Check your network.');
    }, 25000);
    const fail = () => {
      clearTimeout(slow);
      if (!disposed) setError('Unable to load your player account. Please retry.');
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
  }, [user]);

  const setPlayer = useCallback((apply: (prev: PlayerState) => PlayerState) => {
    if (!user || !ready || auth.currentUser?.uid !== user.uid) return;
    const previous = latest.current;
    const next = apply(previous);
    const patch = playerChanges(previous, next);
    if (!Object.keys(patch).length) return;
    // onValue delivers local writes immediately and reverts them on a rejected write.
    const request = update(ref(db, playerPath(user.uid)), patch);
    pending.current.add(request);
    setSaving(true);
    void request.catch(() => {
      setError('A change could not be saved. Reload your saved balance and profile.');
    }).finally(() => {
      pending.current.delete(request);
      setSaving(pending.current.size > 0);
    });
  }, [user, ready]);

  const logout = async () => {
    try {
      await Promise.all(pending.current);
      if (auth.currentUser?.uid === user?.uid) await signOut(auth);
    } catch { setError('Could not finish signing out. Please retry.'); }
  };
  return { player, setPlayer, ready, saving, error, logout };
}
