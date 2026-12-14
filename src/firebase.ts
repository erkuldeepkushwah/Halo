import { initializeApp } from 'firebase/app';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signInAnonymously, EmailAuthProvider, linkWithCredential,
} from 'firebase/auth';
import { getDatabase, ref, update } from 'firebase/database';

const firebaseConfig = {
  apiKey: 'AIzaSyB4AuvcCqXYvXSfqVSwNNzJvqfDborf1F0',
  authDomain: 'arena-5eae8.firebaseapp.com',
  databaseURL: 'https://arena-5eae8-default-rtdb.firebaseio.com',
  projectId: 'arena-5eae8',
  storageBucket: 'arena-5eae8.firebasestorage.app',
  messagingSenderId: '918579400564',
  appId: '1:918579400564:web:83ddf3fb6cdf8c62d36621',
  measurementId: 'G-B9FPLL0C2B',
};

const app = initializeApp(firebaseConfig);
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});
export const db = getDatabase(app);

export function normalizeIndianMobile(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  if (digits.length !== 12 || !digits.startsWith('91')) {
    throw new Error('Valid 10-digit Indian mobile number enter karein.');
  }
  return digits;
}

export function mobileToFirebaseEmail(raw: string): string {
  return `mobile${normalizeIndianMobile(raw)}@arena-5eae8.firebaseapp.com`;
}

export function playerPath(uid: string) {
  return 'haloPlayers/' + uid;
}

export function authError(error: unknown) {
  if (error instanceof Error && error.message.startsWith('Player data protection')) return error.message;
  if (error instanceof Error && error.message.startsWith('Valid 10-digit')) return error.message;
  const code = (error as { code?: string }).code;
  switch (code) {
    case 'auth/email-already-in-use':
    case 'auth/credential-already-in-use': return 'Mobile number already registered. Sign in with your password.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return 'Check your mobile number and password, or tap Join Now to register.';
    case 'auth/weak-password': return 'Please choose a stronger password with at least 6 characters.';
    case 'auth/too-many-requests': return 'Too many attempts. Please try again later.';
    case 'auth/network-request-failed': return 'Check your connection and try again.';
    case 'auth/admin-restricted-operation':
    case 'auth/operation-not-allowed': return 'This login option is unavailable. Try mobile login.';
    default: return 'Sign-in failed. Please try again.';
  }
}

// Never sign in a player against a publicly readable database.
let verifiedUntil = 0;
export async function requirePrivateDatabase() {
  if (Date.now() < verifiedUntil) return;
  const response = await fetch(firebaseConfig.databaseURL + '/haloPlayers/halo-access-check.json', {
    cache: 'no-store', signal: AbortSignal.timeout(25000),
  });
  const denied = response.status === 401 || response.status === 403;
  if (!denied || (await response.json()).error !== 'Permission denied') {
    throw new Error('Player data protection is pending. Please try later.');
  }
  verifiedUntil = Date.now() + 30000;
}

export async function guestLogin() {
  await requirePrivateDatabase();
  await signInAnonymously(auth);
}

export async function mobileAuth(phone: string, password: string, mode: 'login' | 'register' | 'bind') {
  const mobile = normalizeIndianMobile(phone);
  const email = mobileToFirebaseEmail(mobile);
  await requirePrivateDatabase();
  if (mode === 'bind') {
    const guest = auth.currentUser;
    if (!guest?.isAnonymous) throw new Error('Guest session expired.');
    await linkWithCredential(guest, EmailAuthProvider.credential(email, password));
    await update(ref(db, playerPath(guest.uid) + '/profile'), { mobile, emailAlias: email });
  } else if (mode === 'register') {
    await createUserWithEmailAndPassword(auth, email, password);
  } else {
    await signInWithEmailAndPassword(auth, email, password);
  }
  return mobile;
}

export function accountKey(key: string) {
  return key + ':' + (auth.currentUser?.uid ?? 'signed-out');
}
