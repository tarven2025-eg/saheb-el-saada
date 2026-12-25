/** A signed-in person against the emulators, for the integration tests. */
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithCredential, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';

export const PROJECT = 'demo-saheb';
const cfg = { apiKey: 'demo-key', authDomain: `${PROJECT}.firebaseapp.com`, projectId: PROJECT, appId: 'demo-app' };
let n = 0;

export interface Client { app: FirebaseApp; auth: Auth; db: Firestore; call: <T = any>(name: string, data?: unknown) => Promise<T> }

export async function login(email: string, name: string): Promise<Client> {
  const app = initializeApp(cfg, `app${n++}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const fns = getFunctions(app, 'europe-west1');
  connectFunctionsEmulator(fns, '127.0.0.1', 5001);
  const idToken = JSON.stringify({ sub: `sub-${email}`, email, email_verified: true, name });
  await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  const call = async <T,>(fn: string, data?: unknown) => (await httpsCallable(fns, fn)(data ?? {})).data as T;
  const sync = await call<{ claimsChanged: boolean }>('syncAccount');
  if (sync.claimsChanged) await auth.currentUser!.getIdToken(true);
  return { app, auth, db, call };
}

export const errCode = async (p: Promise<unknown>) => {
  try { await p; return 'ok'; } catch (e: any) { return String(e.code ?? e.message); }
};
