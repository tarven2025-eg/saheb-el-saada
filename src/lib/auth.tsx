import { isRestaurantStyle, type RestaurantStyle } from '@shared/uiStyle';
import { normalizeCycleStart, setCycleStartResolver } from '@shared/dates';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut as fbSignOut, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendEmailVerification, sendPasswordResetEmail, updateProfile, type User,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, call, googleProvider, errorMessage, setCurrentRid, setCurrentBranch, tp } from './firebase';
import { atLeast, familyOfPosition, DEFAULT_BRANCH, type AccessRole, type RoleFamily } from '@shared/roles';
import type { EmployeeDoc } from '@shared/types';
import { loadTenantMenu } from './tenantMenu';
import type { RestaurantPlan } from '@shared/plans';
import { cleanTheme, type PlatformTheme } from '@shared/platformConfig';
import type { LogoTone } from '@shared/brand';

type Status = 'loading' | 'signed_out' | 'verify' | 'onboarding' | 'pending' | 'active' | 'suspended' | 'review' | 'blocked' | 'error';
interface AuthState {
  status: Status;
  user: User | null;
  role: AccessRole | null;
  eid: string | null;
  rid: string | null;
  /** The one branch this manager is limited to (null = all branches). */
  branchScope: string | null;
  employee: (EmployeeDoc & { id: string }) | null;
  family: RoleFamily;
  error: string | null;
  signIn: () => Promise<void>;
  /** Email + password: sign in to an existing account. Throws an Arabic message. */
  emailSignIn: (email: string, password: string) => Promise<void>;
  /** Email + password: new account; a verification link is emailed. Throws an Arabic message. */
  emailSignUp: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  can: (min: AccessRole) => boolean;
  /** The signed-in user's restaurant (name shown in the header, reports, assistant). */
  restaurant: RestaurantInfo | null;
  /** Staff: their own branch's record (null = main branch or none, undefined = still loading). Managers: always null, they pick a branch. */
  myBranch: BranchInfo | null | undefined;
}
export interface BranchInfo { id: string; nameAr?: string; logo?: string | null; logoTone?: LogoTone }
export interface RestaurantInfo { id: string; name: string; isSaada: boolean; setupDone: boolean; plan: RestaurantPlan | null; /** Duty → employee ids the GM gave it to (shared/duties.ts). */ dutyHolders: Record<string, string[]>; /** Default look picked by the manager (shared/uiStyle.ts). */ uiStyle: RestaurantStyle | null; /** Logo the manager uploaded (data URL); null = none. */ logo: string | null; logoTone?: LogoTone; /** Set by the platform owner: this restaurant's own theme / feature switches. */ platformTheme: PlatformTheme | null; platformFeatures: Record<string, boolean> }
const Ctx = createContext<AuthState>(null as never);
const features = (v: unknown): Record<string, boolean> => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'boolean')) as Record<string, boolean> : {});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AccessRole | null>(null);
  const [eid, setEid] = useState<string | null>(null);
  const [rid, setRid] = useState<string | null>(null);
  const [branchScope, setBranchScopeState] = useState<string | null>(null);
  const [employee, setEmployee] = useState<AuthState['employee']>(null);
  const [error, setError] = useState<string | null>(null);
  const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(null);
  const [branchDoc, setBranchDoc] = useState<BranchInfo | null>(null);

  const sync = useCallback(async (u: User) => {
    try {
      const r = await call<{ status: 'active' | 'pending' | 'suspended' | 'onboarding' | 'review' | 'blocked'; claimsChanged: boolean }>('syncAccount');
      let tok = await u.getIdTokenResult(r.claimsChanged);
      // claims may have been set by another call (e.g. createRestaurant) — refresh if the token is behind
      if (r.status !== 'onboarding' && !tok.claims.rid) tok = await u.getIdTokenResult(true);
      const claimRid = (tok.claims.rid as string) ?? null;
      setCurrentRid(claimRid);
      setRid(claimRid);
      if (r.status === 'active') await loadTenantMenu(claimRid);
      setRole((tok.claims.role as AccessRole) ?? null);
      setEid((tok.claims.eid as string) ?? null);
      const br = tok.claims.role === 'manager' && typeof tok.claims.br === 'string' && tok.claims.br ? tok.claims.br : null;
      setCurrentBranch(br);
      setBranchScopeState(br);
      setStatus(r.status === 'active' && tok.claims.role && claimRid ? 'active' : r.status === 'review' || r.status === 'blocked' || r.status === 'suspended' || r.status === 'onboarding' ? r.status : 'pending');
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
      setStatus('error');
    }
  }, []);

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    setUser(u);
    if (!u) { setStatus('signed_out'); setRole(null); setEid(null); setRid(null); setCurrentRid(null); setCurrentBranch(null); setBranchScopeState(null); setEmployee(null); return; }
    // an email/password account must confirm its email first (Google accounts are verified already)
    if (!u.emailVerified && u.providerData.some((p) => p.providerId === 'password')) { setStatus('verify'); return; }
    setStatus('loading');
    await sync(u);
  }), [sync]);

  useEffect(() => {
    if (!eid || status !== 'active') return;
    return onSnapshot(doc(db, tp('employees'), eid), (s) => { const e = s.exists() ? ({ id: s.id, ...(s.data() as EmployeeDoc) }) : null; document.documentElement.classList.toggle('easy-read', (e as { easyRead?: boolean } | null)?.easyRead === true); setEmployee(e); }, () => setEmployee(null));
  }, [eid, status]);

  // Staff of a branch that goes by its own name and logo see those (src/lib/brand.tsx).
  const staffBranch = status === 'active' && role && !atLeast(role, 'manager') && employee?.branchId && employee.branchId !== DEFAULT_BRANCH.id ? employee.branchId : null;
  useEffect(() => {
    if (!staffBranch) return;
    return onSnapshot(doc(db, tp('branches'), staffBranch), (s) => setBranchDoc({ ...(s.data() ?? {}), id: staffBranch }), () => setBranchDoc({ id: staffBranch }));
  }, [staffBranch]);
  const myBranch = !staffBranch ? null : branchDoc?.id === staffBranch ? branchDoc : undefined;

  // The GM changed this manager's branch: get a fresh token (new `br`) and reload so every list follows it.
  useEffect(() => {
    if (role !== 'manager' || !employee || !user) return;
    const want = employee.branchScope ?? null;
    if (want === branchScope) return;
    const k = `ivra_br_refresh_${want}`;
    if (sessionStorage.getItem(k)) return; // once per change, never a reload loop
    sessionStorage.setItem(k, '1');
    void user.getIdTokenResult(true).then(() => window.location.reload());
  }, [role, employee, branchScope, user]);

  // The brand look (Saada's own, the owner's theme) is applied by <ThemeApplier/> (src/lib/platformConfig.tsx).

  useEffect(() => {
    if (!rid || status !== 'active') { setRestaurant(null); setCycleStartResolver(() => 1); return; }
    const isSaada = rid === 'saada' || rid === 'demo';
    const fallback = isSaada ? 'صاحب السعادة' : 'مطعمي';
    return onSnapshot(doc(db, 'restaurants', rid),
      (s) => {
        const d = (s.data?.() ?? {}) as { uiStyle?: string; name?: string; setup?: { status?: string }; plan?: RestaurantPlan; payCycleStartDay?: number; dutyHolders?: Record<string, string[]>; logo?: unknown };
        const cs = normalizeCycleStart(d.payCycleStartDay);
        setCycleStartResolver(() => cs);
        setRestaurant({ id: rid, name: d.name || fallback, isSaada, setupDone: isSaada || d.setup?.status === 'done', plan: d.plan ?? null, dutyHolders: d.dutyHolders && typeof d.dutyHolders === 'object' ? d.dutyHolders : {}, uiStyle: isRestaurantStyle(d.uiStyle) ? d.uiStyle : null, logo: !isSaada && typeof d.logo === 'string' && d.logo.startsWith('data:image/') ? d.logo : null, logoTone: (d as { logoTone?: LogoTone }).logoTone ?? null, platformTheme: cleanTheme((d as { platformTheme?: unknown }).platformTheme), platformFeatures: features((d as { platformFeatures?: unknown }).platformFeatures) });
      },
      () => setRestaurant({ id: rid, name: fallback, isSaada, setupDone: true, plan: null, dutyHolders: {}, uiStyle: null, logo: null, platformTheme: null, platformFeatures: {} }));
  }, [rid, status]);

  const signIn = useCallback(async () => {
    setError(null);
    try { await signInWithPopup(auth, googleProvider); }
    catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') await signInWithRedirect(auth, googleProvider);
      else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') setError(errorMessage(e));
    }
  }, []);

  const emailSignIn = useCallback(async (email: string, password: string) => {
    try { await signInWithEmailAndPassword(auth, email.trim(), password); } catch (e) { throw new Error(authMsg(e)); }
  }, []);
  const emailSignUp = useCallback(async (name: string, email: string, password: string) => {
    try {
      const c = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (name.trim()) await updateProfile(c.user, { displayName: name.trim() });
      auth.languageCode = 'ar';
      await sendEmailVerification(c.user, { url: window.location.origin });
      setStatus('verify');
    } catch (e) { throw new Error(authMsg(e)); }
  }, []);
  const resetPassword = useCallback(async (email: string) => {
    try { auth.languageCode = 'ar'; await sendPasswordResetEmail(auth, email.trim(), { url: window.location.origin }); } catch (e) { throw new Error(authMsg(e)); }
  }, []);
  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    try { auth.languageCode = 'ar'; await sendEmailVerification(auth.currentUser, { url: window.location.origin }); } catch (e) { throw new Error(authMsg(e)); }
  }, []);
  const refresh = useCallback(async () => {
    const u = auth.currentUser;
    if (!u) return;
    await u.reload();
    if (!u.emailVerified && u.providerData.some((p) => p.providerId === 'password')) { setStatus('verify'); return; }
    await u.getIdToken(true);
    setStatus('loading');
    await sync(u);
  }, [sync]);

  const value: AuthState = {
    status, user, role, eid, rid, branchScope, employee, error,
    family: familyOfPosition(employee?.positionId),
    signIn, emailSignIn, emailSignUp, resetPassword, resendVerification, signOut: () => fbSignOut(auth), refresh,
    can: (min) => atLeast(role, min),
    restaurant, myBranch,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);

function authMsg(e: unknown): string {
  const code = (e as { code?: string }).code ?? '';
  const m: Record<string, string> = {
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
