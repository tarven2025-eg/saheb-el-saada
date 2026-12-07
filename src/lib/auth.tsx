import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut as fbSignOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, call, googleProvider, errorMessage, setCurrentRid, tp } from './firebase';
import { atLeast, familyOfPosition, type AccessRole, type RoleFamily } from '@shared/roles';
import type { EmployeeDoc } from '@shared/types';
import { loadTenantMenu } from './tenantMenu';
import type { RestaurantPlan } from '@shared/plans';

type Status = 'loading' | 'signed_out' | 'onboarding' | 'pending' | 'active' | 'suspended' | 'review' | 'blocked' | 'error';
interface AuthState {
  status: Status;
  user: User | null;
  role: AccessRole | null;
  eid: string | null;
  rid: string | null;
  employee: (EmployeeDoc & { id: string }) | null;
  family: RoleFamily;
  error: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  can: (min: AccessRole) => boolean;
  /** The signed-in user's restaurant (name shown in the header, reports, assistant). */
  restaurant: RestaurantInfo | null;
}
export interface RestaurantInfo { id: string; name: string; isSaada: boolean; setupDone: boolean; plan: RestaurantPlan | null }
const Ctx = createContext<AuthState>(null as never);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AccessRole | null>(null);
  const [eid, setEid] = useState<string | null>(null);
  const [rid, setRid] = useState<string | null>(null);
  const [employee, setEmployee] = useState<AuthState['employee']>(null);
  const [error, setError] = useState<string | null>(null);
  const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(null);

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
      setStatus(r.status === 'active' && tok.claims.role && claimRid ? 'active' : r.status === 'review' || r.status === 'blocked' || r.status === 'suspended' || r.status === 'onboarding' ? r.status : 'pending');
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
      setStatus('error');
    }
  }, []);

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    setUser(u);
    if (!u) { setStatus('signed_out'); setRole(null); setEid(null); setRid(null); setCurrentRid(null); setEmployee(null); return; }
    setStatus('loading');
    await sync(u);
  }), [sync]);

  useEffect(() => {
    if (!eid || status !== 'active') return;
    return onSnapshot(doc(db, tp('employees'), eid), (s) => setEmployee(s.exists() ? ({ id: s.id, ...(s.data() as EmployeeDoc) }) : null), () => setEmployee(null));
  }, [eid, status]);

  useEffect(() => {
    if (!rid || status !== 'active') { setRestaurant(null); return; }
    const isSaada = rid === 'saada' || rid === 'demo';
    const fallback = isSaada ? 'صاحب السعادة' : 'مطعمي';
    return onSnapshot(doc(db, 'restaurants', rid),
      (s) => {
        const d = (s.data?.() ?? {}) as { name?: string; setup?: { status?: string }; plan?: RestaurantPlan };
        setRestaurant({ id: rid, name: d.name || fallback, isSaada, setupDone: isSaada || d.setup?.status === 'done', plan: d.plan ?? null });
      },
      () => setRestaurant({ id: rid, name: fallback, isSaada, setupDone: true, plan: null }));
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

  const value: AuthState = {
    status, user, role, eid, rid, employee, error,
    family: familyOfPosition(employee?.positionId),
    signIn, signOut: () => fbSignOut(auth), refresh: async () => { if (user) await sync(user); },
    can: (min) => atLeast(role, min),
    restaurant,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
