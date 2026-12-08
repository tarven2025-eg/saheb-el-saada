import { demoIdentity, loadStore } from './store';
const KEY = 'saada.demo.as';
const listeners = new Set();
let current = null;
function read() { try {
    const v = localStorage.getItem(KEY);
    return v === 'none' ? null : (v || 'gm');
}
catch {
    return 'gm';
} }
function make(key) {
    const id = demoIdentity(key);
    return { uid: id.uid, email: id.email, displayName: id.name, photoURL: null, getIdToken: async () => 'demo', getIdTokenResult: async () => ({ claims: { role: id.role, eid: id.eid, rid: 'demo', email: id.email } }) };
}
async function apply(key) {
    await loadStore();
    current = key ? make(key) : null;
    try {
        localStorage.setItem(KEY, key ?? 'none');
    }
    catch { /* ignore */ }
    listeners.forEach((l) => l(current));
}
export const getAuth = () => ({ demo: true });
export const connectAuthEmulator = () => undefined;
export class GoogleAuthProvider {
    setCustomParameters() { return this; }
    static credential() { return {}; }
}
export function onAuthStateChanged(_a, cb) { listeners.add(cb); apply(read()); return () => { listeners.delete(cb); }; }
export async function signInWithPopup() { await apply('gm'); }
export const signInWithRedirect = signInWithPopup;
export const signInWithCredential = signInWithPopup;
export async function signOut() { await apply(null); }
/** Preview-only: switch the signed-in sample identity. */
export async function demoSwitchUser(key) { await apply(key); }
export const demoCurrent = () => current;
