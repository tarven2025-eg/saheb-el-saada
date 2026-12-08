import { jsx as _jsx } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut as fbSignOut, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, updateProfile, } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, call, googleProvider, errorMessage, setCurrentRid, tp } from './firebase';
import { atLeast, familyOfPosition } from '@shared/roles';
import { loadTenantMenu } from './tenantMenu';
const Ctx = createContext(null);
export function AuthProvider({ children }) {
    const [status, setStatus] = useState('loading');
    const [user, setUser] = useState(null);
    const [role, setRole] = useState(null);
    const [eid, setEid] = useState(null);
    const [rid, setRid] = useState(null);
    const [employee, setEmployee] = useState(null);
    const [error, setError] = useState(null);
    const [restaurant, setRestaurant] = useState(null);
    const sync = useCallback(async (u) => {
        try {
            const r = await call('syncAccount');
            let tok = await u.getIdTokenResult(r.claimsChanged);
            // claims may have been set by another call (e.g. createRestaurant) — refresh if the token is behind
            if (r.status !== 'onboarding' && !tok.claims.rid)
                tok = await u.getIdTokenResult(true);
            const claimRid = tok.claims.rid ?? null;
            setCurrentRid(claimRid);
            setRid(claimRid);
            if (r.status === 'active')
                await loadTenantMenu(claimRid);
            setRole(tok.claims.role ?? null);
            setEid(tok.claims.eid ?? null);
            setStatus(r.status === 'active' && tok.claims.role && claimRid ? 'active' : r.status === 'review' || r.status === 'blocked' || r.status === 'suspended' || r.status === 'onboarding' ? r.status : 'pending');
            setError(null);
        }
        catch (e) {
            setError(errorMessage(e));
            setStatus('error');
        }
    }, []);
    useEffect(() => onAuthStateChanged(auth, async (u) => {
        setUser(u);
        if (!u) {
            setStatus('signed_out');
            setRole(null);
            setEid(null);
            setRid(null);
            setCurrentRid(null);
            setEmployee(null);
            return;
        }
        // an email/password account must confirm its email first (Google accounts are verified already)
        if (!u.emailVerified && u.providerData.some((p) => p.providerId === 'password')) {
            setStatus('verify');
            return;
        }
        setStatus('loading');
        await sync(u);
    }), [sync]);
    useEffect(() => {
        if (!eid || status !== 'active')
            return;
        return onSnapshot(doc(db, tp('employees'), eid), (s) => setEmployee(s.exists() ? ({ id: s.id, ...s.data() }) : null), () => setEmployee(null));
    }, [eid, status]);
    useEffect(() => {
        if (!rid || status !== 'active') {
            setRestaurant(null);
            return;
        }
        const isSaada = rid === 'saada' || rid === 'demo';
        const fallback = isSaada ? 'صاحب السعادة' : 'مطعمي';
        return onSnapshot(doc(db, 'restaurants', rid), (s) => {
            const d = (s.data?.() ?? {});
            setRestaurant({ id: rid, name: d.name || fallback, isSaada, setupDone: isSaada || d.setup?.status === 'done', plan: d.plan ?? null });
        }, () => setRestaurant({ id: rid, name: fallback, isSaada, setupDone: true, plan: null }));
    }, [rid, status]);
    const signIn = useCallback(async () => {
        setError(null);
        try {
            await signInWithPopup(auth, googleProvider);
        }
        catch (e) {
            const code = e.code;
            if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
                await signInWithRedirect(auth, googleProvider);
            else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request')
                setError(errorMessage(e));
        }
    }, []);
    const emailSignIn = useCallback(async (email, password) => {
        try {
            await signInWithEmailAndPassword(auth, email.trim(), password);
        }
        catch (e) {
            throw new Error(authMsg(e));
        }
    }, []);
    const emailSignUp = useCallback(async (name, email, password) => {
        try {
            const c = await createUserWithEmailAndPassword(auth, email.trim(), password);
            if (name.trim())
                await updateProfile(c.user, { displayName: name.trim() });
            auth.languageCode = 'ar';
            await sendEmailVerification(c.user, { url: window.location.origin });
            setStatus('verify');
        }
        catch (e) {
            throw new Error(authMsg(e));
        }
    }, []);
    const resetPassword = useCallback(async (email) => {
        try {
            auth.languageCode = 'ar';
            await sendPasswordResetEmail(auth, email.trim(), { url: window.location.origin });
        }
        catch (e) {
            throw new Error(authMsg(e));
        }
    }, []);
    const resendVerification = useCallback(async () => {
        if (!auth.currentUser)
            return;
        try {
            auth.languageCode = 'ar';
            await sendEmailVerification(auth.currentUser, { url: window.location.origin });
        }
        catch (e) {
            throw new Error(authMsg(e));
        }
    }, []);
    const refresh = useCallback(async () => {
        const u = auth.currentUser;
        if (!u)
            return;
        await u.reload();
        if (!u.emailVerified && u.providerData.some((p) => p.providerId === 'password')) {
            setStatus('verify');
            return;
        }
        await u.getIdToken(true);
        setStatus('loading');
        await sync(u);
    }, [sync]);
    const value = {
        status, user, role, eid, rid, employee, error,
        family: familyOfPosition(employee?.positionId),
        signIn, emailSignIn, emailSignUp, resetPassword, resendVerification, signOut: () => fbSignOut(auth), refresh,
        can: (min) => atLeast(role, min),
        restaurant,
    };
    return _jsx(Ctx.Provider, { value: value, children: children });
}
export const useAuth = () => useContext(Ctx);
function authMsg(e) {
    const code = e.code ?? '';
    const m = {
        'auth/invalid-email': 'الإيميل مكتوب غلط.',
        'auth/missing-password': 'اكتب الباسورد.',
        'auth/weak-password': 'الباسورد ضعيف — لازم 6 حروف أو أرقام على الأقل.',
        'auth/email-already-in-use': 'الإيميل ده عامل حساب قبل كده — ادخل من "تسجيل الدخول".',
        'auth/invalid-credential': 'الإيميل أو الباسورد غلط.',
        'auth/wrong-password': 'الإيميل أو الباسورد غلط.',
        'auth/user-not-found': 'مفيش حساب بالإيميل ده — اعمل حساب جديد.',
        'auth/too-many-requests': 'محاولات كتير — استنى شوية وجرب تاني.',
        'auth/network-request-failed': 'مفيش إنترنت — اتأكد من الاتصال.',
        'auth/user-disabled': 'الحساب ده موقوف.',
    };
    return m[code] ?? errorMessage(e);
}
