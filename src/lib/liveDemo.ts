import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth, call } from '@/lib/firebase';

/** Sign in to the live demo restaurant as one position (replaces whoever is signed in on this browser). */
export async function liveDemoSignIn(key: string) {
  const c = await call<{ email: string; password: string }>('liveDemoLogin', { key });
  if (auth.currentUser?.email === c.email) return;
  if (auth.currentUser) await signOut(auth);
  await signInWithEmailAndPassword(auth, c.email, c.password);
}
