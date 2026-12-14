import { useCallback, useEffect, useRef, useState } from 'react';
import { signOut, type User } from 'firebase/auth';
import { onValue, ref, update } from 'firebase/database';
import { auth, db, playerPath, requirePrivateDatabase } from './firebase';
import { INITIAL_PLAYER_STATE } from './data/lobbyData';
import { openAccount, playerChanges, readPlayer } from './playerStore';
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
  const pending = useRef(new Set<Promise<void>>());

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

  const setPlayer = useCallback((apply: (prev: PlayerState) => PlayerState) => {
    if (guest) {
      if (auth.currentUser) return;
      const next = apply(latest.current);
      latest.current = next;
      renderPlayer(next);
      setTemporary(!saveGuest(next));
      return;
    }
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
