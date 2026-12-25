import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithCredential, type Auth } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator, httpsCallable, type Functions } from 'firebase/functions';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { VIEW_CALLS } from '@shared/branchScope';

const env = import.meta.env;
export const USE_EMULATORS = env.VITE_USE_EMULATORS === 'true';
export const FUNCTIONS_REGION = env.VITE_FUNCTIONS_REGION || 'europe-west1';

const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

/** True when the app has enough configuration to talk to Firebase (real project or emulators). */
export const IS_DEMO = env.VITE_DEMO === 'true';
export const firebaseConfigured = IS_DEMO || USE_EMULATORS || Boolean(config.apiKey && config.projectId && config.appId);

let app: FirebaseApp, auth: Auth, db: Firestore, functions: Functions;

if (firebaseConfigured) {
  app = initializeApp(USE_EMULATORS ? { apiKey: 'demo-key', authDomain: 'demo-saheb.firebaseapp.com', projectId: env.VITE_FIREBASE_PROJECT_ID || 'demo-saheb', appId: 'demo-app', storageBucket: 'demo-saheb.appspot.com' } : config);
  if (!USE_EMULATORS && env.VITE_APPCHECK_SITE_KEY) {
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(env.VITE_APPCHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
  }
  auth = getAuth(app);
  db = getFirestore(app);
  functions = getFunctions(app, FUNCTIONS_REGION);
  if (USE_EMULATORS) {
    const host = env.VITE_EMULATOR_HOST || '127.0.0.1';
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
    connectFunctionsEmulator(functions, host, 5001);
    // Emulator-only helper for automated UI tests (the Auth emulator accepts unsigned test tokens; production never does).
    (window as unknown as Record<string, unknown>).__saadaEmulatorSignIn = (email: string, name: string) =>
      signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: `sub-${email}`, email, email_verified: true, name })));
  }
}

export { app, auth, db, functions };

/** Current restaurant (custom claim `rid`). Every restaurant's data lives under restaurants/{rid}/… */
let currentRid: string | null = null;
export const setCurrentRid = (rid: string | null) => { currentRid = rid; };
export const getCurrentRid = () => currentRid;
/** A branch manager's branch (token claim `br`): his lists are limited to it, as the database rules require. */
let currentBranch: string | null = null;
export const setCurrentBranch = (br: string | null) => { currentBranch = br; };
export const getCurrentBranch = () => currentBranch;
/** The branch a manager is looking at (switcher): calls carry it so the server answers with that branch's menu. */
let contentBranch: string | null = null;
export const setCurrentContentBranch = (b: string | null) => { contentBranch = b; };
/** The same branch, for the calls that list people or save a sheet of them (null = every branch): the server answers about that branch only. */
let viewBranch: string | null = null;
export const setCurrentViewBranch = (b: string | null) => { viewBranch = b; };
/** Tenant path: 'employees' → 'restaurants/{rid}/employees'. */
export const tp = (path: string) => (currentRid ? `restaurants/${currentRid}/${path.replace(/^\/+/, '')}` : path);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

/** Typed wrapper around callable Cloud Functions. */
export async function call<T = unknown>(name: string, data?: unknown): Promise<T> {
  // The browser's default wait is 70 s; AI answers and file readers can take longer when the models are busy.
  let payload: unknown = data ?? {};
  if (typeof payload === 'object' && !Array.isArray(payload)) {
    payload = {
      ...(viewBranch && VIEW_CALLS.has(name) ? { _vb: viewBranch } : {}), // first: a form may name its own branch
      ...payload,
      ...(contentBranch ? { _cb: contentBranch } : {}),
    };
  }
  const res = await httpsCallable(functions, name, { timeout: 300_000 })(payload);
  return res.data as T;
}

export function errorMessage(e: unknown): string {
  const anyE = e as { message?: string; code?: string };
  const msg = anyE?.message ?? '';
  if (anyE?.code === 'functions/unavailable' || /network/i.test(msg)) return 'تعذر الاتصال بالخادم. تحقق من الاتصال بالإنترنت.';
  if (anyE?.code === 'permission-denied' || anyE?.code === 'firestore/permission-denied') return 'ليست لديك صلاحية للوصول إلى هذه البيانات.';
  return msg.replace(/^FirebaseError:\s*/, '').replace(/\s*\[\d{3}\]\s*$/, '') || 'حدث خطأ غير متوقع.';
}
