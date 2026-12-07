/**
 * "My account": a signed-in person changes their own details. Email and password changes happen in Firebase Auth on the
 * device after re-entering the password (or re-confirming Google); the server only mirrors the verified email.
 */
import { callable, callerOf, db, gdb, auth, tenantRoot, currentRid, FieldValue, HttpsError, audit, addHistory, notify, str } from './common';
import { atLeast } from '../../shared/roles';
import { normPhone } from '../../shared/phone';

export const updateMyAccount = callable<{ fullName?: string; phone?: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'staff');
  const patch: Record<string, unknown> = {};
  if (r.data.fullName !== undefined) {
    // staff names are matched against the manager's staff file, so only management renames itself
    if (!atLeast(c.role, 'manager')) throw new HttpsError('permission-denied', 'الاسم بيتغير من المدير بس.');
    const n = str(r.data.fullName, 120);
    if (n.length < 2) throw new HttpsError('invalid-argument', 'اكتب اسمك.');
    patch.fullName = n;
  }
  if (r.data.phone !== undefined) {
    const p = normPhone(r.data.phone);
    if (r.data.phone && !p) throw new HttpsError('invalid-argument', 'رقم الموبايل مش صحيح.');
    patch.phone = p || null;
  }
  if (!Object.keys(patch).length) return { ok: true };
  await db.collection('employees').doc(c.eid).update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
  if (patch.fullName) {
    await auth.updateUser(c.uid, { displayName: patch.fullName as string });
    await db.collection('users').doc(c.uid).set({ displayName: patch.fullName }, { merge: true });
  }
  await addHistory(c.eid, c, 'profile_self_update', 'تعديل بيانات الحساب', patch);
  await audit(c, 'account.update', 'employee', c.eid, { fields: Object.keys(patch) });
  return { ok: true };
});

export const updateRestaurantInfo = callable<{ name?: string; city?: string; address?: string; phone?: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'gm');
  const patch: Record<string, unknown> = {};
  if (r.data.name !== undefined) { const v = str(r.data.name, 80); if (v.length < 2) throw new HttpsError('invalid-argument', 'اكتب اسم المطعم.'); patch.name = v; }
  if (r.data.city !== undefined) { const v = str(r.data.city, 60); if (v.length < 2) throw new HttpsError('invalid-argument', 'اكتب المدينة.'); patch.city = v; }
  if (r.data.address !== undefined) { const v = str(r.data.address, 200); if (v.length < 5) throw new HttpsError('invalid-argument', 'اكتب العنوان.'); patch.address = v; }
  if (r.data.phone !== undefined) { const v = normPhone(r.data.phone); if (!v) throw new HttpsError('invalid-argument', 'رقم الموبايل مش صحيح.'); patch.phone = v; }
  if (!Object.keys(patch).length) return { ok: true };
  await tenantRoot().set({ ...patch, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  await audit(c, 'restaurant.update', 'restaurant', currentRid()!, patch);
  return { ok: true };
});

/** Security: sign this account out everywhere (other phones / computers must sign in again). */
export const revokeMySessions = callable<void, { ok: true }>(async (r) => {
  if (!r.auth) throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول.');
  await auth.revokeRefreshTokens(r.auth.uid);
  const rid = currentRid();
  if (rid) await audit(callerOf(r, 'staff'), 'account.revoke_sessions', 'user', r.auth.uid);
  return { ok: true };
}, { always: true });

/** Called from the device right after a password / sign-in method change, so the person gets an in-app record of it. */
export const noteSecurityEvent = callable<{ kind: 'password' | 'email_requested' | 'password_added' }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'staff');
  const msg = { password: 'باسورد حسابك اتغير.', email_requested: 'اتطلب تغيير إيميل حسابك — هيتغير بعد ما تأكده من الإيميل الجديد.', password_added: 'اتضاف دخول بالإيميل والباسورد لحسابك.' }[r.data.kind];
  if (!msg) throw new HttpsError('invalid-argument', '');
  await notify(c.uid, 'تنبيه أمان 🔒', `${msg} لو مش إنت اللي عملت كده، غيّر الباسورد فورًا ودوس "خروج من كل الأجهزة".`, '/account', 'security');
  await audit(c, `account.${r.data.kind}`, 'user', c.uid);
  return { ok: true };
});

/** Keeps the employee record (and the restaurant owner email) in step with the verified sign-in email. */
export async function mirrorEmail(uid: string, eid: string, email: string) {
  const ref = db.collection('employees').doc(eid);
  const cur = (await ref.get()).get('email');
  if (cur === email) return;
  await ref.update({ email, updatedAt: FieldValue.serverTimestamp() });
  const rest = tenantRoot();
  if ((await rest.get()).get('ownerUid') === uid) await rest.set({ ownerEmail: email }, { merge: true });
  if (cur) await gdb.collection('servioMeta').doc('platform').collection('log').add({ rid: currentRid(), action: 'email_changed', details: { from: cur ?? null, to: email }, byEmail: email, at: FieldValue.serverTimestamp() });
}
