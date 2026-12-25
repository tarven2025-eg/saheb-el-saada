import { isRestaurantStyle } from '../../shared/uiStyle';
/**
 * "My account": a signed-in person changes their own details. Email and password changes happen in Firebase Auth on the
 * device after re-entering the password (or re-confirming Google); the server only mirrors the verified email.
 */
import { callable, callerOf, callerBranch, db, gdb, auth, tenantRoot, currentRid, FieldValue, HttpsError, audit, addHistory, notify, str, assertAllBranches } from './common';
import { atLeast, DEFAULT_BRANCH } from '../../shared/roles';
import { logoFields, type LogoInput } from './brand';
import { normPhone } from '../../shared/phone';

export const updateMyAccount = callable<{ fullName?: string; phone?: string; easyRead?: boolean; employmentDate?: string | null }, { ok: true }>(async (r) => {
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
  if (typeof r.data.easyRead === 'boolean') patch.easyRead = r.data.easyRead;
  if (r.data.employmentDate !== undefined) {
    const d = r.data.employmentDate ? String(r.data.employmentDate).slice(0, 10) : '';
    if (d) {
      const today = new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d)) || d < '1970-01-01' || d > today) throw new HttpsError('invalid-argument', 'تاريخ التعيين مش صحيح.');
    }
    patch.employmentDate = d || null;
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
  assertAllBranches();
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

/** The manager's extra sign-in email (a second Google account that opens the same manager record). */
const ALT_MAX = 1;
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
type AltMap = Record<string, { rid: string; eid: string; addedAt?: number }>;

async function altFor(rid: string, eid: string) {
  const a = ((await gdb.collection('servioMeta').doc('altLogins').get()).get('emails') ?? {}) as AltMap;
  return Object.entries(a).filter(([, v]) => v.rid === rid && v.eid === eid).map(([email]) => email);
}

export const getMyLoginEmails = callable<void, { primary: string | null; extra: string[]; max: number }>(async (r) => {
  const c = callerOf(r, 'gm');
  const primary = ((await db.collection('employees').doc(c.eid).get()).get('email') as string | null) ?? null;
  return { primary, extra: await altFor(c.rid, c.eid), max: ALT_MAX };
});

export const setMyLoginEmail = callable<{ email: string; remove?: boolean }, { ok: true; extra: string[] }>(async (r) => {
  const c = callerOf(r, 'gm');
  const email = str(r.data.email, 120).toLowerCase();
  if (!emailOk(email)) throw new HttpsError('invalid-argument', 'الإيميل مكتوب غلط.');
  const rec = await db.collection('employees').doc(c.eid).get();
  const ref = gdb.collection('servioMeta').doc('altLogins');
  if (r.data.remove) {
    if (email === c.email.toLowerCase()) throw new HttpsError('failed-precondition', 'مش هينفع تشيل الإيميل اللي إنت داخل بيه دلوقتي — ادخل بالإيميل التاني وشيله منه.');
    await gdb.runTransaction(async (tx) => {
      const a = ((await tx.get(ref)).get('emails') ?? {}) as AltMap;
      if (a[email]?.rid !== c.rid || a[email]?.eid !== c.eid) throw new HttpsError('not-found', 'الإيميل ده مش مضاف.');
      delete a[email];
      tx.set(ref, { emails: a }, { merge: false });
    });
    // sign that Google account out of this record (unless it is the record's own account)
    try {
      const u = await auth.getUserByEmail(email);
      if (u.uid !== rec.get('uid')) {
        const m = await gdb.collection('memberships').doc(u.uid).get();
        if (m.exists && m.get('rid') === c.rid && m.get('eid') === c.eid) await m.ref.delete();
        if ((u.customClaims as any)?.eid === c.eid) await auth.setCustomUserClaims(u.uid, {});
        await auth.revokeRefreshTokens(u.uid);
      }
    } catch { /* no account for that email yet */ }
    await audit(c, 'account.alt_email_removed', 'employee', c.eid, { email });
  } else {
    if (email === String(rec.get('email') ?? '').toLowerCase() || email === c.email.toLowerCase()) throw new HttpsError('already-exists', 'ده الإيميل الأساسي بتاعك بالفعل.');
    try {
      const u = await auth.getUserByEmail(email);
      const m = await gdb.collection('memberships').doc(u.uid).get();
      if (m.exists && m.get('status') === 'active' && !(m.get('rid') === c.rid && m.get('eid') === c.eid)) throw new HttpsError('already-exists', 'الإيميل ده مربوط بحساب تاني في الموقع — استخدم إيميل مش متسجل.');
    } catch (e) { if (e instanceof HttpsError) throw e; }
    await gdb.runTransaction(async (tx) => {
      const a = ((await tx.get(ref)).get('emails') ?? {}) as AltMap;
      if (a[email] && (a[email].rid !== c.rid || a[email].eid !== c.eid)) throw new HttpsError('already-exists', 'الإيميل ده مربوط بحساب تاني.');
      const mine = Object.entries(a).filter(([k, v]) => v.rid === c.rid && v.eid === c.eid && k !== email);
      if (mine.length >= ALT_MAX) throw new HttpsError('resource-exhausted', `مسموح بإيميل إضافي واحد بس — شيل ${mine[0][0]} الأول.`);
      a[email] = { rid: c.rid, eid: c.eid, addedAt: Date.now() };
      tx.set(ref, { emails: a }, { merge: false });
    });
    await notify(c.uid, 'تنبيه أمان 🔒', `اتضاف ${email} كإيميل دخول تاني لحسابك. لو مش إنت، شيله فورًا.`, '/account', 'security');
    await audit(c, 'account.alt_email_added', 'employee', c.eid, { email });
  }
  return { ok: true, extra: await altFor(c.rid, c.eid) };
});

/** The restaurant's logo, or (branchId) one branch's own: its people then see the branch's name and logo. null removes it. */
export const setRestaurantLogo = callable<LogoInput & { logo: string | null; branchId?: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const rid = currentRid()!, logo = r.data.logo, branchId = str(r.data.branchId, 60);
  const fields = logo === null ? { logo: FieldValue.delete(), logoTone: FieldValue.delete() } : logoFields(r.data);
  if (branchId && branchId !== DEFAULT_BRANCH.id) {
    if (callerBranch() && callerBranch() !== branchId) throw new HttpsError('permission-denied', 'تقدر تغيّر لوجو فرعك بس.');
    const ref = db.collection('branches').doc(branchId);
    if (!(await ref.get()).exists) throw new HttpsError('not-found', 'الفرع مش موجود.');
    await ref.set(fields, { merge: true });
    await audit(c, logo ? 'branch.logo_set' : 'branch.logo_removed', 'branch', branchId, { size: logo?.length ?? 0 });
    return { ok: true };
  }
  assertAllBranches();
  if (rid === 'saada' || rid === 'demo') throw new HttpsError('failed-precondition', 'صاحب السعادة ليه اللوجو بتاعه.');
  await tenantRoot().set({ ...fields, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  await audit(c, logo ? 'restaurant.logo_set' : 'restaurant.logo_removed', 'restaurant', rid, { size: logo?.length ?? 0 });
  return { ok: true };
});

/** The restaurant's default look for everyone (each person can still pick their own). */
export const setRestaurantStyle = callable<{ style: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  assertAllBranches();
  if (!isRestaurantStyle(r.data.style)) throw new HttpsError('invalid-argument', 'الشكل غير معروف.');
  await tenantRoot().set({ uiStyle: r.data.style, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  await audit(c, 'restaurant.style', 'restaurant', currentRid()!, { style: r.data.style });
  return { ok: true };
});
