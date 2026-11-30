import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut as fbSignOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, call, googleProvider, errorMessage } from './firebase';
import { atLeast, familyOfPosition, type AccessRole, type RoleFamily } from '@shared/roles';
import type { EmployeeDoc } from '@shared/types';

type Status = 'loading' | 'signed_out' | 'pending' | 'active' | 'suspended' | 'error';
interface AuthState {
  status: Status;
  user: User | null;
  role: AccessRole | null;
  eid: string | null;
  employee: (EmployeeDoc & { id: string }) | null;
  family: RoleFamily;
  error: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  can: (min: AccessRole) => boolean;
}
const Ctx = createContext<AuthState>(null as never);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AccessRole | null>(null);
  const [eid, setEid] = useState<string | null>(null);
  const [employee, setEmployee] = useState<AuthState['employee']>(null);
  const [error, setError] = useState<string | null>(null);

  const sync = useCallback(async (u: User) => {
    try {
      const r = await call<{ status: 'active' | 'pending' | 'suspended'; claimsChanged: boolean }>('syncAccount');
      const tok = await u.getIdTokenResult(r.claimsChanged);
      setRole((tok.claims.role as AccessRole) ?? null);
      setEid((tok.claims.eid as string) ?? null);
      setStatus(r.status === 'active' && tok.claims.role ? 'active' : r.status === 'suspended' ? 'suspended' : 'pending');
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
      setStatus('error');
    }
  }, []);

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    setUser(u);
    if (!u) { setStatus('signed_out'); setRole(null); setEid(null); setEmployee(null); return; }
    setStatus('loading');
    await sync(u);
  }), [sync]);

  useEffect(() => {
    if (!eid || status !== 'active') return;
    return onSnapshot(doc(db, 'employees', eid), (s) => setEmployee(s.exists() ? ({ id: s.id, ...(s.data() as EmployeeDoc) }) : null), () => setEmployee(null));
  }, [eid, status]);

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
    status, user, role, eid, employee, error,
    family: familyOfPosition(employee?.positionId),
    signIn, signOut: () => fbSignOut(auth), refresh: async () => { if (user) await sync(user); },
    can: (min) => atLeast(role, min),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
