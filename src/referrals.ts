import type { User } from 'firebase/auth';
import { equalTo, get, increment, onValue, orderByChild, query, ref, serverTimestamp, update } from 'firebase/database';
import { auth, db, playerPath } from './firebase';

export const REFERRAL_BONUS = 100;
export const APK_URL = 'https://raw.githubusercontent.com/erkuldeepkushwah/Halo/main/public/assets/Halo%20Ludo.apk';
export const REFERRAL_CODE = /^[A-Z]{4}[0-9]{2}$/;
export interface ReferralClaim { referrerUid: string; code: string; amount: number; createdAt: number }
export interface SignupIntent { name: string; code: string; referrerUid?: string }
const pending = new Map<string, SignupIntent>();
const intentKey = (email: string) => `halo_signup_intent:${email}`;

export async function prepareSignup(email: string, name: string, rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  const intent: SignupIntent = { name: name.trim().slice(0, 18), code };
  if (code) {
    if (!REFERRAL_CODE.test(code)) throw new Error('Referral: Enter four letters and two digits, e.g. HALO24.');
    try {
      const owner = (await get(ref(db, `haloReferralCodes/${code}`))).val();
      if (typeof owner !== 'string') throw new Error('Referral: Invalid referral code.');
      intent.referrerUid = owner;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Referral:')) throw error;
      throw new Error('Referral: Service unavailable. Try again or leave the code blank.');
    }
  }
  pending.set(email, intent);
  try { localStorage.setItem(intentKey(email), JSON.stringify(intent)); } catch { /* In-memory fallback. */ }
}

export function signupIntent(email: string | null): SignupIntent | undefined {
  if (!email) return;
  if (pending.has(email)) return pending.get(email);
  try {
    const value = JSON.parse(localStorage.getItem(intentKey(email)) || 'null');
    if (value && typeof value.name === 'string' && typeof value.code === 'string') return value;
  } catch { /* No saved intent. */ }
}

export function clearSignupIntent(email: string | null) {
  if (!email) return;
  pending.delete(email);
  try { localStorage.removeItem(intentKey(email)); } catch { /* Optional browser storage. */ }
}

// Both the immutable claim and the referrer's wallet increment must commit together.
export async function grantSignupReferral(user: User, intent: SignupIntent) {
  if (!intent.code || !intent.referrerUid) return;
  if (user.uid === intent.referrerUid) throw new Error('Referral: You cannot use your own code.');
  const claim = ref(db, `haloReferralClaims/${user.uid}`);
  if ((await get(claim)).exists()) return;
  try {
    await update(ref(db), {
      [`haloReferralClaims/${user.uid}`]: {
        referrerUid: intent.referrerUid, code: intent.code, amount: REFERRAL_BONUS, createdAt: serverTimestamp(),
      },
      [`${playerPath(intent.referrerUid)}/playerState/balance`]: increment(REFERRAL_BONUS),
    });
  } catch (error) {
    // Another device may have successfully committed the same signup while we were waiting.
    if (!(await get(claim)).exists()) throw error;
  }
}

function randomCode() {
  const values = crypto.getRandomValues(new Uint32Array(6));
  return Array.from(values, (n, i) => i < 4 ? String.fromCharCode(65 + n % 26) : String(n % 10)).join('');
}

// The security rules enforce both sides of this mapping and reject collisions and replacements.
export async function ensureReferralCode(uid: string): Promise<string> {
  const own = ref(db, `haloReferralProfiles/${uid}`);
  const current = (await get(own)).val();
  if (typeof current === 'string' && REFERRAL_CODE.test(current)) return current;
  for (let attempt = 0; attempt < 12; attempt++) {
    if (auth.currentUser?.uid !== uid) throw new Error('Session changed');
    const code = randomCode();
    if ((await get(ref(db, `haloReferralCodes/${code}`))).exists()) continue;
    try {
      await update(ref(db), { [`haloReferralCodes/${code}`]: uid, [`haloReferralProfiles/${uid}`]: code });
      return code;
    } catch (error) {
      const existing = (await get(own)).val();
      if (typeof existing === 'string' && REFERRAL_CODE.test(existing)) return existing;
      if (!(await get(ref(db, `haloReferralCodes/${code}`))).exists()) throw error;
    }
  }
  throw new Error('Unable to reserve a referral code. Please retry.');
}

export function watchReferrals(uid: string, receive: (claims: Record<string, ReferralClaim>) => void, fail: () => void) {
  return onValue(query(ref(db, 'haloReferralClaims'), orderByChild('referrerUid'), equalTo(uid)),
    snapshot => receive(snapshot.val() || {}), fail);
}

export function referralShareText(code?: string | null) {
  return `Join Halo Ludo!\nDownload APK: ${APK_URL}${code ? `\nReferral code: ${code}` : ''}`;
}

export async function copyShareText(text: string) {
  if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return; }
  const input = document.createElement('textarea');
  input.value = text;
  input.style.position = 'fixed';
  input.style.opacity = '0';
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand('copy');
  input.remove();
  if (!copied) throw new Error('Copy unavailable');
}

export function shareOnPlatform(platform: string, code?: string | null) {
  const message = referralShareText(code);
  const encoded = encodeURIComponent(message);
  const url = platform.toLowerCase() === 'telegram'
    ? `https://t.me/share/url?url=${encodeURIComponent(APK_URL)}&text=${encodeURIComponent(code ? `Join Halo Ludo! Referral code: ${code}` : 'Join Halo Ludo!')}`
    : platform.toLowerCase() === 'facebook'
      ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(APK_URL)}&quote=${encoded}`
      : `https://wa.me/?text=${encoded}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}
