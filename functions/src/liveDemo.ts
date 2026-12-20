/** Live demo restaurant: hands out a one-time sign-in for one fake position account. Only accounts that belong to the demo restaurant. */
import { randomBytes } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { callable, gdb, HttpsError, str, assertRate } from './common';
import { LIVE_DEMO_ACCOUNTS, LIVE_DEMO_RID } from '../../shared/liveDemo';

export const liveDemoLogin = callable<{ key: string }, { email: string; password: string }>(async (r) => {
  assertRate(r, 'liveDemoLogin', 10, 10 * 60_000);
  const a = LIVE_DEMO_ACCOUNTS.find((x) => x.key === str(r.data?.key, 40));
  if (!a) throw new HttpsError('invalid-argument', 'بوزيشن غير معروف.');
  const auth = getAuth();
  const u = await auth.getUserByEmail(a.email).catch(() => null);
  if (!u) throw new HttpsError('failed-precondition', 'النسخة التجريبية مش جاهزة لسه.');
  const m = await gdb.collection('memberships').doc(u.uid).get();
  if (m.get('rid') !== LIVE_DEMO_RID) throw new HttpsError('permission-denied', 'الحساب ده مش تجريبي.');
  const password = randomBytes(18).toString('base64url');
  await auth.updateUser(u.uid, { password, emailVerified: true });
  return { email: a.email, password };
});
