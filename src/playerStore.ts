import type { User } from 'firebase/auth';
import { get, increment, ref, runTransaction, serverTimestamp, update } from 'firebase/database';
import { INITIAL_PLAYER_STATE } from './data/lobbyData';
import type { PlayerState, TransactionRecord } from './types/app';
import { auth, db, playerPath } from './firebase';
import { clearSignupIntent, grantSignupReferral, signupIntent } from './referrals';
import { walletValues } from './wallet';

export interface PlayerRecord {
  profile: { playerName: string; avatarUrl: string; mobile?: string; emailAlias?: string };
  playerState: Partial<PlayerState>;
  welcomeBonusClaimed: boolean;
}

function identity(user: User) {
  const email = user.email;
  const mobile = email?.match(/^mobile(91[0-9]{10})@arena-5eae8\.firebaseapp\.com$/)?.[1];
  return mobile ? { mobile, emailAlias: email } : {};
}

export function initializePlayer(user: User, current: PlayerRecord | null, name?: string) {
  const existing = current?.playerState;
  const id = existing?.playerId ?? user.uid.slice(0, 10);
  const oldBalance = existing?.balance ?? 0;
  if (!Number.isFinite(oldBalance) || oldBalance < 0) throw new Error('Invalid account balance');
  const bonus: TransactionRecord = {
    id: 'welcome-' + user.uid, type: 'bonus', title: 'Welcome Bonus', amount: 50,
    timestamp: new Date().toLocaleDateString('en-IN'),
  };
  const history = existing?.transactions ?? [];
  const credited = current?.welcomeBonusClaimed || history.some(tx => tx.id === bonus.id);
  const { playerName, avatarUrl, boundPhone, ...state } = { ...INITIAL_PLAYER_STATE, ...existing };
  return {
    ...current,
    profile: {
      createdAt: serverTimestamp(),
      playerName: name || existing?.playerName || 'Player_' + id.slice(-6),
      avatarUrl, ...current?.profile, ...identity(user),
    },
    playerState: {
      ...state, playerId: id,
      ...walletValues(credited ? oldBalance : oldBalance + 50, existing?.withdrawableBalance),
      transactions: credited ? history : [bonus, ...history].slice(0, 50),
    },
    welcomeBonusClaimed: true,
  };
}

export async function openAccount(user: User) {
  const account = ref(db, playerPath(user.uid));
  const initial = (await get(account)).val() as PlayerRecord | null;
  if (auth.currentUser?.uid !== user.uid) throw new Error('Session changed');
  if (!initial?.welcomeBonusClaimed) {
    const intent = signupIntent(user.email);
    if (!initial && intent?.code) await grantSignupReferral(user, intent);
    await runTransaction(account, current => {
      if (current?.welcomeBonusClaimed) return;
      return initializePlayer(user, current, intent?.name);
    }, { applyLocally: false });
  } else if (user.email && initial.profile?.emailAlias !== user.email) {
    await update(ref(db, playerPath(user.uid) + '/profile'), identity(user));
  }
  // Existing totals predate the winnings ledger. Preserve the total and start unclassified funds as normal balance.
  if (initial?.welcomeBonusClaimed && typeof initial.playerState?.withdrawableBalance !== 'number') {
    await runTransaction(ref(db, playerPath(user.uid) + '/playerState/withdrawableBalance'), current => current == null ? 0 : undefined, { applyLocally: false });
  }
  clearSignupIntent(user.email);
  return account;
}

export function readPlayer(record: PlayerRecord): PlayerState {
  const state = record?.playerState;
  if (!record?.profile || typeof state?.balance !== 'number' || state.balance < 0) {
    throw new Error('Incomplete player record');
  }
  return {
    ...INITIAL_PLAYER_STATE, ...state,
    activeDailyCards: { ...INITIAL_PLAYER_STATE.activeDailyCards, ...state.activeDailyCards },
    ...walletValues(state.balance, state.withdrawableBalance),
    transactions: state.transactions ?? [],
    playerName: record.profile.playerName,
    avatarUrl: record.profile.avatarUrl || INITIAL_PLAYER_STATE.avatarUrl,
    boundPhone: record.profile.mobile ?? null,
  };
}

// Send only changed fields. An avatar edit must never overwrite a concurrent game payout.
export function playerChanges(before: PlayerState, after: PlayerState) {
  const patch: Record<string, unknown> = {};
  for (const k of Object.keys(after) as (keyof PlayerState)[]) {
    if (Object.is(before[k], after[k]) || k === 'boundPhone') continue;
    if (k === 'balance') {
      const amount = Number((after.balance - before.balance).toFixed(2));
      if (amount) patch['playerState/balance'] = increment(amount);
    } else {
      const section = k === 'playerName' || k === 'avatarUrl' ? 'profile' : 'playerState';
      patch[section + '/' + k] = after[k] ?? null;
    }
  }
  return patch;
}

// Build a patch for a transaction against the latest Firebase state, preserving unknown stored fields.
export function playerStateChanges(before: PlayerState, after: PlayerState) {
  const patch: Record<string, unknown> = {};
  for (const k of Object.keys(after) as (keyof PlayerState)[]) {
    if (k === 'boundPhone' || k === 'playerName' || k === 'avatarUrl' || Object.is(before[k], after[k])) continue;
    patch[k] = after[k] ?? null;
  }
  return patch;
}
