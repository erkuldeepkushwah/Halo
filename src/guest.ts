import { INITIAL_PLAYER_STATE } from './data/lobbyData';
import type { PlayerState } from './types/app';
import { walletValues } from './wallet';

export const GUEST_SESSION = 'halo_guest_active_v1';
const GUEST_PLAYER = 'halo_guest_player_v1';

export function guestActive() {
  try { return localStorage.getItem(GUEST_SESSION) === '1'; }
  catch { return false; }
}

export function saveGuest(player: PlayerState) {
  try {
    localStorage.setItem(GUEST_PLAYER, JSON.stringify(player));
    return true;
  } catch { return false; }
}

export function loadGuest(): PlayerState {
  try {
    const saved = JSON.parse(localStorage.getItem(GUEST_PLAYER) || 'null');
    if (saved?.playerId?.startsWith('guest-') && Number.isFinite(saved.balance) &&
        saved.balance >= 0 && Array.isArray(saved.transactions) && Array.isArray(saved.mails)) {
      return { ...INITIAL_PLAYER_STATE, ...saved, ...walletValues(saved.balance, saved.withdrawableBalance), boundPhone: null };
    }
  } catch { /* Storage may be unavailable in private browsing. */ }
  const id = 'guest-' + Math.random().toString(36).slice(2, 10);
  return {
    ...INITIAL_PLAYER_STATE, playerId: id, playerName: 'Guest', balance: 50,
    transactions: [{
      id: 'welcome-' + id, type: 'bonus', title: 'Guest Welcome Bonus', amount: 50,
      timestamp: new Date().toLocaleDateString('en-IN'),
    }],
  };
}

export function selectGuest(active: boolean) {
  try {
    if (active) localStorage.setItem(GUEST_SESSION, '1');
    else localStorage.removeItem(GUEST_SESSION);
  } catch { /* Guest play can continue in memory. */ }
}
