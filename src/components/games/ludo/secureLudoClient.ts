import { getFunctions, httpsCallable } from 'firebase/functions';
import { auth } from '../../../firebase';

export type SecureMode = '1v1' | '2v2';
export const SECURE_STAKES = [0, 10, 20, 50, 100] as const;
export type RoomQuote = { code: string; mode: SecureMode; stake: number; joined: number; capacity: number };
type Reply = { code: string; mode?: SecureMode; stake?: number; joined?: number; capacity?: number };

// Requires a configured App Check provider and an enabled, audited backend.
export async function secureRoomCall(data: Record<string, unknown>): Promise<Reply> {
  if (!auth.currentUser || auth.currentUser.isAnonymous) throw Error('Sign in to your Halo account.');
  const call = httpsCallable<Record<string, unknown>, Reply>(getFunctions(auth.app, 'us-central1'), 'secureLudo');
  return (await call(data)).data;
}
