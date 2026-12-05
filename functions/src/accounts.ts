/**
 * Accounts, invitations, access requests and employee management.
 * Roles are ONLY assigned here (custom claims) — never from client writes.
 */
import { callable, callerOf, db, auth, FieldValue, HttpsError, audit, notify, notifyRole, getEmployee, addHistory, str, req, type Caller } from './common';
import { BOOTSTRAP_ADMIN_EMAIL, DEFAULT_BRANCH, positionById, isAccessRole, atLeast, type AccessRole } from '../../shared/roles';
import { CAREER_LEVELS } from '../../shared/career';
import { DEFAULT_SHIFTS } from '../../shared/attendance';
import { namesMatch, normCode } from '../../shared/dailySheet';

const lower = (e: unknown) => (typeof e === 'string' ? e.trim().toLowerCase() : '');

async function setClaims(uid: string, role: AccessRole | null, eid: string | null) {
  const u = await auth.getUser(uid);
  const cur = (u.customClaims ?? {}) as Record<string, unknown>;
  if (cur.role === role && cur.eid === eid) return false;
  await auth.setCustomUserClaims(uid, role && eid ? { role, eid } : {});
  await db.collection('users').doc(uid).set({ role: role ?? null, employeeId: eid ?? null, claimsUpdatedAt: FieldValue.serverTimestamp() }, { merge: true });
  return true;
}

async function nextEmployeeCode(): Promise<string> {
  const ref = db.collection('counters').doc('employees');
  const n = await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const v = (s.exists ? (s.get('value') as number) : 0) + 1;
    tx.set(ref, { value: v });
    return v;
  });
  return `SS-${String(n).padStart(4, '0')}`;
}

/** Called by the client after every sign-in. Bootstraps the main admin, accepts invites, refreshes claims. */
export const syncAccount = callable<void, { status: 'active' | 'pending' | 'suspended'; role: AccessRole | null; eid: string | null; claimsChanged: boolean }>(async (r) => {
  if (!r.auth) throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول.');
  const uid = r.auth.uid;
  const tok = r.auth.token;
  const email = lower(tok.email);
  if (!email || tok.email_verified !== true) throw new HttpsError('permission-denied', 'يجب استخدام حساب Google ببريد مُوثَّق.');
  const provider = (tok.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider;
  const userRef = db.collection('users').doc(uid);
  await userRef.set({ uid, email, displayName: tok.name ?? email, photoURL: tok.picture ?? null, lastLoginAt: FieldValue.serverTimestamp() }, { merge: true });

  // 1) Already linked employee?
  const linked = await db.collection('employees').where('uid', '==', uid).limit(1).get();
  let emp = linked.docs[0];

  // 2) Bootstrap main administrator (verified Google email only).
  if (!emp && email === BOOTSTRAP_ADMIN_EMAIL && provider === 'google.com') {
    const byEmail = await db.collection('employees').where('email', '==', email).limit(1).get();
    if (byEmail.docs[0]) emp = byEmail.docs[0];
    else {
      const ref = db.collection('employees').doc();
      await ref.set({
        employeeCode: await nextEmployeeCode(), fullName: tok.name ?? 'الإدارة العليا', email, photoURL: tok.picture ?? null,
        positionId: 'general_manager', department: 'management', family: 'management', accessRole: 'gm', branchId: DEFAULT_BRANCH.id,
        employmentDate: null, supervisorId: null, shiftId: null, weeklyOffDays: [], deviceUserId: null, status: 'active', uid, careerLevel: 'team_leader',
        createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
      });
      emp = await ref.get() as any;
    }
    await emp.ref.update({ uid, status: 'active', accessRole: 'gm', updatedAt: FieldValue.serverTimestamp() });
    await db.collection('branches').doc(DEFAULT_BRANCH.id).set({ code: DEFAULT_BRANCH.code, nameAr: DEFAULT_BRANCH.nameAr, active: true }, { merge: true });
    const shifts = await db.collection('shifts').limit(1).get();
    if (shifts.empty) for (const { id, ...sh } of DEFAULT_SHIFTS) await db.collection('shifts').doc(id).set({ ...sh, updatedAt: FieldValue.serverTimestamp() });
    await audit({ uid, email, role: 'gm' }, 'admin.bootstrap', 'employee', emp.id);
    emp = await emp.ref.get() as any;
  }

  // 3) Pending invitation for this verified email?
  if (!emp) {
    const inv = await db.collection('invites').where('email', '==', email).where('status', '==', 'pending').limit(5).get();
    const valid = inv.docs.find((d) => (d.get('expiresAtMs') as number) > Date.now());
    if (valid) {
      const eRef = db.collection('employees').doc(valid.get('employeeId'));
      await db.runTransaction(async (tx) => {
        const es = await tx.get(eRef);
        if (!es.exists) throw new HttpsError('not-found', 'سجل الموظف المرتبط بالدعوة غير موجود.');
        if (es.get('uid') && es.get('uid') !== uid) throw new HttpsError('already-exists', 'هذا الموظف مرتبط بحساب آخر.');
        tx.update(eRef, { uid, email, status: 'active', photoURL: es.get('photoURL') ?? tok.picture ?? null, updatedAt: FieldValue.serverTimestamp() });
        tx.update(valid.ref, { status: 'accepted', acceptedBy: uid, acceptedAt: FieldValue.serverTimestamp() });
      });
      await audit({ uid, email }, 'invite.accepted', 'employee', eRef.id, { inviteId: valid.id });
      await addHistory(eRef.id, 'system', 'account_linked', `تم ربط الحساب ${email} عبر دعوة`);
      emp = await eRef.get() as any;
    }
  }

  if (!emp) {
    await userRef.set({ status: 'pending', role: null, employeeId: null }, { merge: true });
    const changed = await setClaims(uid, null, null);
    return { status: 'pending', role: null, eid: null, claimsChanged: changed };
  }

  const status = emp.get('status') === 'suspended' ? 'suspended' : 'active';
  const role = status === 'active' ? (emp.get('accessRole') as AccessRole) : null;
  await userRef.set({ status, employeeId: emp.id, role }, { merge: true });
  const changed = await setClaims(uid, role, status === 'active' ? emp.id : null);
  return { status, role, eid: status === 'active' ? emp.id : null, claimsChanged: changed };
});

/**
 * First sign-in: the employee types his code (from the file the manager imported) and his name.
 * The record is found by code and pre-selected for the manager, who only presses "approve".
 * A wrong code is refused right away; a name that doesn't match the file is flagged for the manager.
 * After approval the Google account stays linked, so the code is never asked again.
 */
export const requestAccess = callable<{ employeeCode?: string; fullName: string; phone?: string; note?: string; branchCode?: string; positionId?: string }, { ok: true; match: JoinMatch; matchedName: string | null; linked?: boolean }>(async (r) => {
  if (!r.auth) throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول.');
  if (r.auth.token.email_verified !== true) throw new HttpsError('permission-denied', 'البريد غير موثّق.');
  const fullName = req(str(r.data.fullName, 120), 'الاسم مطلوب');
  let branchId = DEFAULT_BRANCH.id;
  const bc = str(r.data.branchCode, 40).toUpperCase();
  if (bc) {
    const branches = await db.collection('branches').where('code', '==', bc).where('active', '==', true).limit(1).get();
    const b = branches.docs[0] ?? (bc === DEFAULT_BRANCH.code ? { id: DEFAULT_BRANCH.id } : null);
    if (!b) throw new HttpsError('invalid-argument', 'كود الفرع غير صحيح.');
    branchId = b.id;
  }
  const code = str(r.data.employeeCode, 30);
  if (!code) throw new HttpsError('invalid-argument', 'اكتب كودك في المطعم.');
  const found = await findByCode(code);
  if (!found) throw new HttpsError('not-found', 'الكود ده مش موجود عندنا. اتأكد منه من المشرف.');
  if (found.get('uid') && found.get('uid') !== r.auth.uid) throw new HttpsError('already-exists', 'الكود ده متسجل بحساب تاني. كلّم المشرف.');
  if (found.get('status') === 'suspended') throw new HttpsError('permission-denied', 'الحساب ده موقوف. كلّم الإدارة.');
  // Another account already asked for the same record: nobody is approved automatically, the manager decides.
  const others = (await db.collection('accessRequests').where('matchedEmployeeId', '==', found.id).where('status', '==', 'pending').get()).docs.filter((d) => d.id !== r.auth!.uid);
  const match: JoinMatch = others.length ? 'conflict' : namesMatch(fullName, found.get('fullName')) ? 'ok' : 'name_mismatch';
  for (const o of others) await o.ref.update({ match: 'conflict' });
  const positionId = positionById(found.get('positionId'))?.id ?? (positionById(r.data.positionId)?.id ?? 'waiter');
  // Code + name match the roster, nobody else claimed it, and it is a staff/supervisor record: link at once, no waiting.
  // Management records (manager / owner) still go to a manager by hand.
  const fileRole = (found.get('accessRole') as AccessRole | undefined) ?? 'staff';
  if (match === 'ok' && !['gm', 'manager'].includes(fileRole)) {
    const uid = r.auth.uid;
    const email = lower(r.auth.token.email);
    const linked = await db.runTransaction(async (tx) => {
      const e = await tx.get(found.ref);
      if (e.get('uid')) return false;
      tx.update(found.ref, { uid, email, status: 'active', accessRole: fileRole, ...(!e.get('phone') && str(r.data.phone, 30) ? { phone: str(r.data.phone, 30) } : {}), updatedAt: FieldValue.serverTimestamp() });
      tx.set(db.collection('accessRequests').doc(uid), { uid, email, fullName, employeeCode: code, matchedEmployeeId: found.id, matchedName: found.get('fullName'), match, positionId, branchId, status: 'approved', reviewedBy: 'auto', employeeId: found.id, createdAt: FieldValue.serverTimestamp(), reviewedAt: FieldValue.serverTimestamp() });
      return true;
    });
    if (linked) {
      await setClaims(uid, fileRole, found.id);
      await db.collection('users').doc(uid).set({ status: 'active' }, { merge: true });
      await addHistory(found.id, 'system', 'account_linked', `دخل بنفسه بالكود ${code} والاسم مطابق للكشف (${email})`);
      await audit('system', 'access.auto_link', 'employee', found.id, { uid, email, code });
      return { ok: true, match, matchedName: found.get('fullName'), linked: true };
    }
    throw new HttpsError('already-exists', 'الكود ده لسه متسجل بحساب تاني. كلّم المشرف.');
  }
  await db.collection('accessRequests').doc(r.auth.uid).set({
    uid: r.auth.uid, email: lower(r.auth.token.email), fullName, employeeCode: code, matchedEmployeeId: found.id, matchedName: found.get('fullName'), match,
    positionId, phone: str(r.data.phone, 30) || null, note: str(r.data.note, 500), branchId,
    status: 'pending', createdAt: FieldValue.serverTimestamp(),
  });
  await notifyRole('manager', match === 'conflict' ? '⚠️ أكتر من حساب كتب نفس الكود' : 'طلب انضمام جديد', `${fullName} (كود ${code})${match === 'ok' ? ' — مطابق للملف' : match === 'conflict' ? ' — فيه حساب تاني كتب نفس الكود، راجعهم بنفسك' : ' — الاسم مختلف عن الملف'}`, '/employees?tab=requests', 'access_request');
  return { ok: true, match, matchedName: match === 'ok' ? found.get('fullName') : null };
});

type JoinMatch = 'ok' | 'name_mismatch' | 'conflict';

async function findByCode(code: string) {
  const want = normCode(code);
  const s = await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked', 'suspended']).get();
  return s.docs.find((e) => [e.get('employeeCode'), e.get('deviceUserId')].some((k) => k && normCode(k) === want));
}

function assertRoleGrant(c: Caller, role: AccessRole) {
  if (role === 'gm' && c.role !== 'gm') throw new HttpsError('permission-denied', 'فقط الإدارة العليا يمنح صلاحية الإدارة العليا.');
  if (role === 'manager' && c.role !== 'gm') throw new HttpsError('permission-denied', 'فقط الإدارة العليا يمنح صلاحية مدير.');
}

interface EmployeeInput {
  fullName: string; email?: string | null; positionId: string; accessRole: AccessRole; employmentDate?: string | null;
  supervisorId?: string | null; shiftId?: string | null; weeklyOffDays?: number[]; deviceUserId?: string | null; branchId?: string;
  phone?: string | null; notes?: string | null; careerLevel?: string; employeeCode?: string; photoURL?: string | null;
}

function cleanEmployee(d: Partial<EmployeeInput>) {
  const out: Record<string, unknown> = {};
  if (d.fullName !== undefined) out.fullName = req(str(d.fullName, 120), 'الاسم مطلوب');
  if (d.email !== undefined) out.email = d.email ? lower(d.email) : null;
  if (d.positionId !== undefined) {
    const p = positionById(d.positionId);
    if (!p) throw new HttpsError('invalid-argument', 'الوظيفة غير صحيحة');
    out.positionId = p.id; out.department = p.department; out.family = p.family;
  }
  if (d.accessRole !== undefined) { if (!isAccessRole(d.accessRole)) throw new HttpsError('invalid-argument', 'الصلاحية غير صحيحة'); out.accessRole = d.accessRole; }
  if (d.employmentDate !== undefined) out.employmentDate = d.employmentDate || null;
  if (d.supervisorId !== undefined) out.supervisorId = d.supervisorId || null;
  if (d.shiftId !== undefined) out.shiftId = d.shiftId || null;
  if (d.weeklyOffDays !== undefined) out.weeklyOffDays = (d.weeklyOffDays ?? []).filter((x) => Number.isInteger(x) && x >= 0 && x <= 6);
  if (d.deviceUserId !== undefined) out.deviceUserId = d.deviceUserId ? str(d.deviceUserId, 20) : null;
  if (d.branchId !== undefined) out.branchId = str(d.branchId, 60) || DEFAULT_BRANCH.id;
  if (d.phone !== undefined) out.phone = str(d.phone, 30) || null;
  if (d.notes !== undefined) out.notes = str(d.notes, 1000) || null;
  if (d.photoURL !== undefined) out.photoURL = str(d.photoURL, 500) || null;
  if (d.careerLevel !== undefined) {
    if (!CAREER_LEVELS.some((l) => l.id === d.careerLevel)) throw new HttpsError('invalid-argument', 'المستوى الوظيفي غير صحيح');
    out.careerLevel = d.careerLevel;
  }
  return out;
}

async function assertUniqueDeviceUser(deviceUserId: unknown, exceptId?: string) {
  if (!deviceUserId) return;
  const s = await db.collection('employees').where('deviceUserId', '==', deviceUserId).limit(2).get();
  if (s.docs.some((d) => d.id !== exceptId)) throw new HttpsError('already-exists', 'رقم الموظف على جهاز البصمة مستخدم لموظف آخر.');
}

export const createEmployee = callable<EmployeeInput & { invite?: boolean; isDemo?: boolean }, { id: string; employeeCode: string; inviteId?: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const data = cleanEmployee(r.data);
  req(data.positionId, 'الوظيفة مطلوبة');
  const role = (data.accessRole as AccessRole) ?? 'staff';
  assertRoleGrant(c, role);
  await assertUniqueDeviceUser(data.deviceUserId);
  const code = str(r.data.employeeCode, 20) || (await nextEmployeeCode());
  const dup = await db.collection('employees').where('employeeCode', '==', code).limit(1).get();
  if (!dup.empty) throw new HttpsError('already-exists', 'كود الموظف مستخدم بالفعل.');
  const ref = db.collection('employees').doc();
  await ref.set({
    employeeCode: code, photoURL: null, email: null, employmentDate: null, supervisorId: null, shiftId: null, weeklyOffDays: [],
    deviceUserId: null, branchId: DEFAULT_BRANCH.id, careerLevel: 'trainee', phone: null, notes: null,
    ...data, accessRole: role, status: 'unlinked', uid: null,
    // demo flag can only be set when running on the local emulator
    isDemo: process.env.FUNCTIONS_EMULATOR === 'true' && r.data.isDemo === true,
    createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: c.uid,
  });
  await addHistory(ref.id, c, 'created', `إضافة الموظف بوظيفة ${positionById(data.positionId as string)?.titleAr}`);
  await audit(c, 'employee.create', 'employee', ref.id, { code, role });
  let inviteId: string | undefined;
  if (r.data.invite && data.email) inviteId = await createInvite(c, ref.id, data.email as string);
  return { id: ref.id, employeeCode: code, inviteId };
});

async function createInvite(c: Caller, employeeId: string, email: string) {
  const old = await db.collection('invites').where('employeeId', '==', employeeId).where('status', '==', 'pending').get();
  await Promise.all(old.docs.map((d) => d.ref.update({ status: 'revoked', revokedBy: c.uid })));
  const ref = await db.collection('invites').add({
    email: lower(email), employeeId, status: 'pending', createdBy: c.uid, createdByName: c.name,
    createdAt: FieldValue.serverTimestamp(), expiresAtMs: Date.now() + 14 * 86400000,
  });
  await db.collection('employees').doc(employeeId).update({ email: lower(email), status: 'invited', updatedAt: FieldValue.serverTimestamp() });
  await audit(c, 'invite.create', 'employee', employeeId, { email: lower(email), inviteId: ref.id });
  return ref.id;
}

export const inviteEmployee = callable<{ employeeId: string; email: string }, { inviteId: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const emp = await getEmployee(req(r.data.employeeId, 'الموظف مطلوب'));
  if (emp.uid) throw new HttpsError('failed-precondition', 'الموظف مرتبط بحساب بالفعل.');
  assertRoleGrant(c, emp.accessRole);
  const email = lower(req(r.data.email, 'البريد مطلوب'));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpsError('invalid-argument', 'بريد غير صالح');
  return { inviteId: await createInvite(c, emp.id, email) };
});

export const revokeInvite = callable<{ inviteId: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ref = db.collection('invites').doc(req(r.data.inviteId, 'الدعوة مطلوبة'));
  await ref.update({ status: 'revoked', revokedBy: c.uid, revokedAt: FieldValue.serverTimestamp() });
  await audit(c, 'invite.revoke', 'invite', ref.id);
  return { ok: true };
});

export const reviewAccessRequest = callable<{ uid: string; approve: boolean; positionId?: string; accessRole?: AccessRole; supervisorId?: string | null; linkEmployeeId?: string | null; reason?: string; confirmConflict?: boolean }, { employeeId?: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ref = db.collection('accessRequests').doc(req(r.data.uid, 'الطلب مطلوب'));
  const s = await ref.get();
  if (!s.exists || s.get('status') !== 'pending') throw new HttpsError('failed-precondition', 'الطلب غير موجود أو تمت مراجعته.');
  if (!r.data.approve) {
    await ref.update({ status: 'rejected', reviewedBy: c.uid, reason: str(r.data.reason, 500), reviewedAt: FieldValue.serverTimestamp() });
    await audit(c, 'access.reject', 'accessRequest', ref.id, { reason: str(r.data.reason, 500) });
    return {};
  }
  const role: AccessRole = r.data.accessRole ?? 'staff';
  assertRoleGrant(c, role);
  let eRef;
  if (r.data.linkEmployeeId) {
    eRef = db.collection('employees').doc(r.data.linkEmployeeId);
    const e = await eRef.get();
    if (!e.exists || e.get('uid')) throw new HttpsError('failed-precondition', 'سجل الموظف ده متربط بحساب تاني خلاص.');
    // Two accounts typed the same code: only a manager looking at both (confirmConflict) may link one of them.
    const rivals = (await db.collection('accessRequests').where('matchedEmployeeId', '==', eRef.id).where('status', '==', 'pending').get()).docs.filter((d) => d.id !== ref.id);
    if (rivals.length && !r.data.confirmConflict) throw new HttpsError('failed-precondition', `فيه ${rivals.length === 1 ? 'حساب تاني' : `${rivals.length} حسابات تانية`} كتب نفس الكود (${rivals.map((d) => d.get('email')).join('، ')}). راجع الطلبات بنفسك من صفحة الموظفين واقبل الصح بس.`);
    await eRef.update({
      uid: s.get('uid'), email: s.get('email'), status: 'active', accessRole: role,
      ...(r.data.supervisorId ? { supervisorId: r.data.supervisorId } : {}),
      ...(!e.get('phone') && s.get('phone') ? { phone: s.get('phone') } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else {
    const p = positionById(r.data.positionId ?? s.get('positionId'));
    if (!p) throw new HttpsError('invalid-argument', 'الوظيفة غير صحيحة');
    eRef = db.collection('employees').doc();
    await eRef.set({
      employeeCode: await nextEmployeeCode(), fullName: s.get('fullName'), email: s.get('email'), photoURL: null, positionId: p.id, department: p.department, family: p.family,
      accessRole: role, branchId: s.get('branchId') ?? DEFAULT_BRANCH.id, employmentDate: null, supervisorId: r.data.supervisorId ?? null, shiftId: null, weeklyOffDays: [],
      deviceUserId: null, status: 'active', uid: s.get('uid'), careerLevel: 'trainee', phone: s.get('phone') ?? null, notes: null, isDemo: false,
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: c.uid,
    });
  }
  await ref.update({ status: 'approved', reviewedBy: c.uid, employeeId: eRef.id, reviewedAt: FieldValue.serverTimestamp() });
  await setClaims(s.get('uid'), role, eRef.id);
  await db.collection('users').doc(s.get('uid')).set({ status: 'active' }, { merge: true });
  await addHistory(eRef.id, c, 'access_approved', `قبول طلب الانضمام وربط الحساب ${s.get('email')}`);
  await audit(c, 'access.approve', 'employee', eRef.id, { uid: s.get('uid'), role });
  await notify(s.get('uid'), 'تم قبول طلبك', 'مرحبًا بك في نظام صاحب السعادة. أعد تحميل الصفحة للمتابعة.', '/');
  return { employeeId: eRef.id };
});

export const updateEmployee = callable<{ id: string; patch: Partial<EmployeeInput> }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const emp = await getEmployee(req(r.data.id, 'الموظف مطلوب'));
  if (c.role !== 'gm' && (emp.accessRole === 'gm' || emp.accessRole === 'manager') && emp.id !== c.eid) throw new HttpsError('permission-denied', 'فقط الإدارة العليا يعدل سجلات المديرين.');
  const patch = cleanEmployee(r.data.patch ?? {});
  delete patch.careerLevel; // career level only through setCareerLevel (audited, with reason)
  if (patch.accessRole && patch.accessRole !== emp.accessRole) {
    assertRoleGrant(c, patch.accessRole as AccessRole);
    if (emp.id === c.eid) throw new HttpsError('permission-denied', 'لا يمكنك تغيير صلاحيتك بنفسك.');
  }
  if (patch.supervisorId && patch.supervisorId === emp.id) throw new HttpsError('invalid-argument', 'لا يمكن أن يكون الموظف مشرفًا على نفسه.');
  if (patch.deviceUserId !== undefined) await assertUniqueDeviceUser(patch.deviceUserId, emp.id);
  const before: Record<string, unknown> = {};
  for (const k of Object.keys(patch)) before[k] = emp[k] ?? null;
  await db.collection('employees').doc(emp.id).update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
  if (patch.accessRole && emp.uid && emp.status === 'active') await setClaims(emp.uid, patch.accessRole as AccessRole, emp.id);
  await addHistory(emp.id, c, 'updated', 'تعديل بيانات الموظف', { before, after: patch });
  await audit(c, 'employee.update', 'employee', emp.id, { before, after: patch });
  return { ok: true };
});

/**
 * Undo a wrong link (for example the wrong person was approved for a code): the Google account loses access
 * right away and the employee record goes back to "بدون حساب", so the right person can request it again.
 * Nothing in the employee's history, KPI or attendance is touched.
 */
export const unlinkAccount = callable<{ id: string; reason: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const emp = await getEmployee(req(r.data.id, 'الموظف مطلوب'));
  const reason = req(str(r.data.reason, 500), 'السبب مطلوب');
  if (!emp.uid) throw new HttpsError('failed-precondition', 'الموظف ده مش مربوط بحساب.');
  if (emp.id === c.eid) throw new HttpsError('permission-denied', 'مينفعش تفك ربط حسابك.');
  if (c.role !== 'gm' && ['gm', 'manager'].includes(emp.accessRole)) throw new HttpsError('permission-denied', 'فك ربط حساب مدير للمدير العام بس.');
  const oldUid = emp.uid as string;
  const oldEmail = (emp.email as string | null) ?? null;
  await db.collection('employees').doc(emp.id).update({ uid: null, email: null, status: emp.status === 'suspended' ? 'suspended' : 'unlinked', updatedAt: FieldValue.serverTimestamp() });
  if (oldEmail) for (const d of (await db.collection('invites').where('email', '==', oldEmail).where('status', '==', 'pending').get()).docs) await d.ref.update({ status: 'revoked' });
  const rq = db.collection('accessRequests').doc(oldUid);
  if ((await rq.get()).exists) await rq.update({ status: 'rejected', reason: `اتفك ربط الحساب: ${reason}`, reviewedBy: c.uid, reviewedAt: FieldValue.serverTimestamp() });
  await setClaims(oldUid, null, null);
  await auth.revokeRefreshTokens(oldUid);
  await db.collection('users').doc(oldUid).set({ status: 'pending' }, { merge: true });
  await addHistory(emp.id, c, 'account_unlinked', `فك ربط الحساب ${oldEmail ?? ''}: ${reason}`);
  await audit(c, 'employee.unlink', 'employee', emp.id, { uid: oldUid, email: oldEmail, reason });
  return { ok: true };
});

export const setEmployeeStatus = callable<{ id: string; status: 'active' | 'suspended'; reason: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const emp = await getEmployee(req(r.data.id, 'الموظف مطلوب'));
  const reason = req(str(r.data.reason, 500), 'السبب مطلوب');
  if (emp.id === c.eid) throw new HttpsError('permission-denied', 'لا يمكنك إيقاف حسابك.');
  if (c.role !== 'gm' && ['gm', 'manager'].includes(emp.accessRole)) throw new HttpsError('permission-denied', 'فقط الإدارة العليا يوقف المديرين.');
  if (!['active', 'suspended'].includes(r.data.status)) throw new HttpsError('invalid-argument', 'حالة غير صحيحة');
  const newStatus = r.data.status === 'active' ? (emp.uid ? 'active' : emp.email ? 'invited' : 'unlinked') : 'suspended';
  await db.collection('employees').doc(emp.id).update({ status: newStatus, updatedAt: FieldValue.serverTimestamp() });
  if (emp.uid) {
    if (r.data.status === 'suspended') {
      await setClaims(emp.uid, null, null);
      await auth.updateUser(emp.uid, { disabled: true });
      await auth.revokeRefreshTokens(emp.uid);
      await db.collection('users').doc(emp.uid).set({ status: 'suspended' }, { merge: true });
    } else {
      await auth.updateUser(emp.uid, { disabled: false });
      await setClaims(emp.uid, emp.accessRole, emp.id);
      await db.collection('users').doc(emp.uid).set({ status: 'active' }, { merge: true });
    }
  }
  await addHistory(emp.id, c, r.data.status === 'suspended' ? 'suspended' : 'reactivated', `${r.data.status === 'suspended' ? 'إيقاف' : 'إعادة تفعيل'} الحساب: ${reason}`);
  await audit(c, `employee.${r.data.status}`, 'employee', emp.id, { reason });
  return { ok: true };
});

export const transferEmployee = callable<{ id: string; positionId?: string; branchId?: string; supervisorId?: string | null; reason: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const emp = await getEmployee(req(r.data.id, 'الموظف مطلوب'));
  const reason = req(str(r.data.reason, 500), 'سبب النقل مطلوب');
  const patch = cleanEmployee({ positionId: r.data.positionId ?? emp.positionId, branchId: r.data.branchId ?? emp.branchId, supervisorId: r.data.supervisorId === undefined ? emp.supervisorId : r.data.supervisorId });
  const before = { positionId: emp.positionId, branchId: emp.branchId, supervisorId: emp.supervisorId ?? null };
  await db.collection('employees').doc(emp.id).update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
  // keep open items visible to the new supervisor
  if (patch.supervisorId !== before.supervisorId) {
    for (const col of ['developmentPlans', 'trainingAssignments']) {
      const s = await db.collection(col).where('employeeId', '==', emp.id).get();
      await Promise.all(s.docs.filter((d) => !['completed', 'cancelled'].includes(d.get('status'))).map((d) => d.ref.update({ supervisorId: patch.supervisorId ?? null })));
    }
  }
  await addHistory(emp.id, c, 'transfer', `نقل: ${reason}`, { before, after: patch });
  await audit(c, 'employee.transfer', 'employee', emp.id, { before, after: patch, reason });
  return { ok: true };
});

export const setCareerLevel = callable<{ id: string; level: string; reason: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const emp = await getEmployee(req(r.data.id, 'الموظف مطلوب'));
  if (emp.id === c.eid) throw new HttpsError('permission-denied', 'لا يمكنك تغيير مستواك الوظيفي بنفسك.');
  const reason = req(str(r.data.reason, 1000), 'مبررات القرار مطلوبة');
  const { careerLevel } = cleanEmployee({ careerLevel: r.data.level }) as { careerLevel: string };
  await db.collection('employees').doc(emp.id).update({ careerLevel, updatedAt: FieldValue.serverTimestamp() });
  await addHistory(emp.id, c, 'career_level', `تغيير المستوى الوظيفي من ${emp.careerLevel} إلى ${careerLevel} (قرار إداري): ${reason}`, { from: emp.careerLevel, to: careerLevel });
  await audit(c, 'employee.career_level', 'employee', emp.id, { from: emp.careerLevel, to: careerLevel, reason });
  if (emp.uid) await notify(emp.uid, 'تحديث المسار الوظيفي', 'تم تحديث مستواك الوظيفي. راجع ملفك الشخصي.', '/profile');
  return { ok: true };
});

export const markNotificationsRead = callable<{ ids?: string[] }, { ok: true }>(async (r) => {
  if (!r.auth) throw new HttpsError('unauthenticated', '');
  const s = await db.collection('notifications').where('uid', '==', r.auth.uid).where('read', '==', false).limit(200).get();
  const batch = db.batch();
  s.docs.filter((d) => !r.data?.ids || r.data.ids.includes(d.id)).forEach((d) => batch.update(d.ref, { read: true }));
  await batch.commit();
  return { ok: true };
});

export { atLeast };

/** Employees may update a small set of their own profile fields. */
export const updateMyProfile = callable<{ photoURL?: string | null; phone?: string | null }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'staff');
  const patch: Record<string, unknown> = {};
  if (r.data.photoURL !== undefined) {
    const u = str(r.data.photoURL, 500);
    if (u && !/^https:\/\//.test(u)) throw new HttpsError('invalid-argument', 'رابط الصورة غير صالح');
    patch.photoURL = u || null;
  }
  if (r.data.phone !== undefined) patch.phone = str(r.data.phone, 30) || null;
  await db.collection('employees').doc(c.eid).update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
  await addHistory(c.eid, c, 'profile_self_update', 'تحديث الملف الشخصي بواسطة الموظف', patch);
  return { ok: true };
});
