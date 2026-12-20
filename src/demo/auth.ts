import { demoIdentity, loadStore, type DemoUserKey } from './store';

export type Auth = { demo: true };
export type User = { uid: string; email: string; displayName: string; photoURL: null; emailVerified: boolean; providerData: { providerId: string }[]; getIdTokenResult: (f?: boolean) => Promise<{ claims: Record<string, string> }>; getIdToken: () => Promise<string> };
const KEY = 'saada.demo.as';
const listeners = new Set<(u: User | null) => void>();
let current: User | null = null;

function read(): DemoUserKey | null { try { const v = localStorage.getItem(KEY); return v === 'none' ? null : ((v as DemoUserKey) || 'gm'); } catch { return 'gm'; } }
function make(key: DemoUserKey): User {
  const id = demoIdentity(key);
  return { uid: id.uid, email: id.email, displayName: id.name, photoURL: null, emailVerified: true, providerData: [{ providerId: 'google.com' }], getIdToken: async () => 'demo', getIdTokenResult: async () => ({ claims: { role: id.role, eid: id.eid, rid: 'demo', email: id.email } }) };
}
async function apply(key: DemoUserKey | null) {
  await loadStore();
  current = key ? make(key) : null;
  try { localStorage.setItem(KEY, key ?? 'none'); } catch { /* ignore */ }
  listeners.forEach((l) => l(current));
}
export const getAuth = (): Auth => ({ demo: true });
export const connectAuthEmulator = () => undefined;
export class GoogleAuthProvider { setCustomParameters() { return this; } static credential() { return {}; } }
export function onAuthStateChanged(_a: Auth, cb: (u: User | null) => void) { listeners.add(cb); apply(read()); return () => { listeners.delete(cb); }; }
export async function signInWithPopup() { await apply('gm'); }
export const signInWithRedirect = signInWithPopup;
export const signInWithCredential = signInWithPopup;
export async function signOut() { await apply(null); }
/** Preview-only: switch the signed-in sample identity. */
export async function demoSwitchUser(key: DemoUserKey) { await apply(key); }
export const demoCurrent = () => current;
// Preview build only: email/password and account APIs are no-ops that sign in as the GM sample.
export const signInWithEmailAndPassword = signInWithPopup;
export const createUserWithEmailAndPassword = signInWithPopup;
export async function sendEmailVerification() { /* preview */ }
export async function sendPasswordResetEmail() { /* preview */ }
export async function updateProfile() { /* preview */ }
export async function linkWithCredential() { /* preview */ }
export async function reauthenticateWithCredential() { /* preview */ }
export async function reauthenticateWithPopup() { /* preview */ }
export async function updatePassword() { /* preview */ }
export async function verifyBeforeUpdateEmail() { /* preview */ }
export class EmailAuthProvider { static credential() { return {}; } }
