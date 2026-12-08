import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { getStorage, connectStorageEmulator } from 'firebase/storage';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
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
let app, auth, db, functions, storage;
if (firebaseConfigured) {
    app = initializeApp(USE_EMULATORS ? { apiKey: 'demo-key', authDomain: 'demo-saheb.firebaseapp.com', projectId: env.VITE_FIREBASE_PROJECT_ID || 'demo-saheb', appId: 'demo-app', storageBucket: 'demo-saheb.appspot.com' } : config);
    if (!USE_EMULATORS && env.VITE_APPCHECK_SITE_KEY) {
        initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(env.VITE_APPCHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
    }
    auth = getAuth(app);
    db = getFirestore(app);
    functions = getFunctions(app, FUNCTIONS_REGION);
    storage = getStorage(app);
    if (USE_EMULATORS) {
        const host = env.VITE_EMULATOR_HOST || '127.0.0.1';
        connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
        connectFirestoreEmulator(db, host, 8080);
        connectFunctionsEmulator(functions, host, 5001);
        connectStorageEmulator(storage, host, 9199);
        // Emulator-only helper for automated UI tests (the Auth emulator accepts unsigned test tokens; production never does).
        window.__saadaEmulatorSignIn = (email, name) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: `sub-${email}`, email, email_verified: true, name })));
    }
}
export { app, auth, db, functions, storage };
/** Current restaurant (custom claim `rid`). Every restaurant's data lives under restaurants/{rid}/… */
let currentRid = null;
export const setCurrentRid = (rid) => { currentRid = rid; };
export const getCurrentRid = () => currentRid;
/** Tenant path: 'employees' → 'restaurants/{rid}/employees'. */
export const tp = (path) => (currentRid ? `restaurants/${currentRid}/${path.replace(/^\/+/, '')}` : path);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
/** Typed wrapper around callable Cloud Functions. */
export async function call(name, data) {
    const res = await httpsCallable(functions, name)(data ?? {});
    return res.data;
}
export function errorMessage(e) {
    const anyE = e;
    const msg = anyE?.message ?? '';
    if (anyE?.code === 'functions/unavailable' || /network/i.test(msg))
        return 'تعذر الاتصال بالخادم. تحقق من الاتصال بالإنترنت.';
    if (anyE?.code === 'permission-denied' || anyE?.code === 'firestore/permission-denied')
        return 'ليست لديك صلاحية للوصول إلى هذه البيانات.';
    return msg.replace(/^FirebaseError:\s*/, '').replace(/\s*\[\d{3}\]\s*$/, '') || 'حدث خطأ غير متوقع.';
}
