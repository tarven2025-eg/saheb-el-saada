import { careerLabel } from '../../shared/career';
import { payOf, rateFor, type PayDoc, type PayRate } from '../../shared/pay';
import { monthKey, nextMonthKey, prevMonthKey } from '../../shared/dates';
import { refreshDutyHolders } from './duties';
import { issuePromotionCert } from './promotionCert';
import { isPositionUp, isLevelUp } from '../../shared/promotionCert';
/**
 * Accounts, invitations, access requests and employee management.
 * Roles are ONLY assigned here (custom claims) — never from client writes.
 */
import { callable, callerOf, db, gdb, auth, currentRid, tenantRoot, withTenant, FieldValue, HttpsError, audit, notify, notifyRole, getEmployee, addHistory, str, req, today, type Caller, assertInCallerBranch, callerBranch, allEmployees, branchOfData } from './common';
import { DEFAULT_BRANCH, positionById, isSaadaRules, isAccessRole, atLeast, isStewardSection, isStewardArea, STEWARD_AREAS, isGeneralManager, type AccessRole } from '../../shared/roles';
import { CAREER_LEVELS } from '../../shared/career';
import { loadShifts } from './attendanceSheet';
import { namesMatch, normCode } from '../../shared/dailySheet';
import { codeHolder, findJoiner, isFullName } from '../../shared/staffCodes';
import { allCoded, assertCodesFree, codedPerson } from './staffCodes';
import type { CallableRequest } from 'firebase-functions/v2/https';
import { ensureLegacyMigrated } from './legacyMigration';
import { platformBlock } from '../../shared/platform';
import { normPhone } from '../../shared/phone';
import { mirrorEmail } from './account';
import { seedSharedContent, SEED_VERSION } from './seed';
import { assertJoinAllowed, recordJoinFail } from './joinGuard';

const lower = (e: unknown) => (typeof e === 'string' ? e.trim().toLowerCase() : '');

export async function setClaims(uid: string, role: AccessRole | null, eid: string | null, pendingRid?: string) {
  const rid = currentRid();
  const u = await auth.getUser(uid);
  const cur = (u.customClaims ?? {}) as Record<string, unknown>;
  const want: Record<string, unknown> = role && eid && rid ? { role, eid, rid } : {};
  // A manager tied to one branch carries it in his token, so the database rules can hold him to it.
  if (role === 'manager' && eid && rid) {
    const br = (await db.collection('employees').doc(eid).get()).get('branchScope');
    if (typeof br === 'string' && br) want.br = br;
  }
  // membership = which restaurant this Google account belongs to (one restaurant per account)
  if (role && eid && rid) await gdb.collection('memberships').doc(uid).set({ rid, status: 'active', role, eid, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  else if (pendingRid) await gdb.collection('memberships').doc(uid).set({ rid: pendingRid, status: 'pending', role: null, eid: null, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  else if (rid) { const m = await gdb.collection('memberships').doc(uid).get(); if (m.exists && m.get('rid') === rid) await m.ref.delete(); }
  if (cur.role === want.role && cur.eid === want.eid && cur.rid === want.rid && (cur.br ?? null) === (want.br ?? null)) return false;
  await auth.setCustomUserClaims(uid, want);
  if (rid) await db.collection('users').doc(uid).set({ role: role ?? null, employeeId: eid ?? null, claimsUpdatedAt: FieldValue.serverTimestamp() }, { merge: true });
  return true;
}

export async function nextEmployeeCode(): Promise<string> {
  const ref = db.collection('counters').doc('employees');
  const n = await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const v = (s.exists ? (s.get('value') as number) : 0) + 1;
    tx.set(ref, { value: v });
    return v;
  });
  const prefix = ((await tenantRoot().get()).get('codePrefix') as string | undefined) || 'E';
  return `${prefix}-${String(n).padStart(4, '0')}`;
}

/**
 * Extra Google accounts that sign in AS an existing record (e.g. a second email for a restaurant's manager).
 * Stored server-side only: servioMeta/altLogins.emails = { "<email>": { rid, eid } }. The record keeps its own uid/email.
 */
export async function altLoginOf(email: string): Promise<{ rid: string; eid: string } | null> {
  if (!email) return null;
  const a = (await gdb.collection('servioMeta').doc('altLogins').get()).get('emails') as Record<string, { rid: string; eid: string }> | undefined;
  const v = a?.[email.toLowerCase()];
  return v?.rid && v?.eid ? v : null;
}

type SyncResult = { status: 'active' | 'pending' | 'suspended' | 'onboarding' | 'review' | 'blocked'; role: AccessRole | null; eid: string | null; rid: string | null; claimsChanged: boolean };

/** Inside one restaurant: linked employee, or a pending email invitation → activate. */
async function syncInRestaurant(uid: string, email: string, tok: Record<string, any>): Promise<SyncResult> {
  const rid = currentRid()!;
  const userRef = db.collection('users').doc(uid);
  await userRef.set({ uid, email, displayName: tok.name ?? email, photoURL: tok.picture ?? null, lastLoginAt: FieldValue.serverTimestamp() }, { merge: true });
  const linked = await allEmployees().where('uid', '==', uid).limit(1).get();
  let emp: any = linked.docs[0];
  let alt = false;
  if (!emp) {
    const a = await altLoginOf(email);
    if (a && a.rid === rid) {
      const eRef = db.collection('employees').doc(a.eid);
      const e = await eRef.get();
      if (e.exists && !e.get('uid')) {
        // The record has no account any more: this email becomes its only login.
        await eRef.update({ uid, email, status: 'active', updatedAt: FieldValue.serverTimestamp() });
        const rest = tenantRoot();
        if (!(await rest.get()).get('ownerUid')) await rest.set({ ownerUid: uid, ownerEmail: email }, { merge: true });
        await addHistory(eRef.id, 'system', 'account_linked', `تم ربط الحساب ${email}`);
        emp = await eRef.get();
      } else if (e.exists) { emp = e; alt = true; }
    }
  }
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
      emp = await eRef.get();
    }
  }
  if (!emp) {
    const reqDoc = await db.collection('accessRequests').doc(uid).get();
    await userRef.set({ status: 'pending', role: null, employeeId: null }, { merge: true });
    const changed = await setClaims(uid, null, null, reqDoc.exists && reqDoc.get('status') === 'pending' ? rid : undefined);
    return reqDoc.exists && reqDoc.get('status') === 'pending'
      ? { status: 'pending', role: null, eid: null, rid, claimsChanged: changed }
      : { status: 'onboarding', role: null, eid: null, rid: null, claimsChanged: changed };
  }
  const status = emp.get('status') === 'suspended' ? 'suspended' : 'active';
  if (status === 'active' && email && !alt) await mirrorEmail(uid, emp.id, email);
  const role = status === 'active' ? (emp.get('accessRole') as AccessRole) : null;
  await userRef.set({ status, employeeId: emp.id, role }, { merge: true });
  const changed = await setClaims(uid, role, status === 'active' ? emp.id : null);
  return { status, role, eid: status === 'active' ? emp.id : null, rid, claimsChanged: changed };
}

/** Called by the client after every sign-in. Finds the account's restaurant (membership or email invitation) and refreshes claims.
 *  No restaurant yet → 'onboarding' (the app asks once: manager → create restaurant, employee → restaurant code). */
export const syncAccount = callable<void, SyncResult>(async (r) => {
  if (!r.auth) throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول.');
  const uid = r.auth.uid;
  const tok = r.auth.token as Record<string, any>;
  const email = lower(tok.email);
  if (!email || tok.email_verified !== true) throw new HttpsError('permission-denied', 'يجب استخدام حساب Google ببريد مُوثَّق.');
  await ensureLegacyMigrated();
  const m = await gdb.collection('memberships').doc(uid).get();
  let rid: string | null = m.exists && m.get('status') !== 'rejected' ? (m.get('rid') as string) : null;
  if (!rid) rid = (await altLoginOf(email))?.rid ?? null;
  if (!rid) {
    // a manager/employee the restaurant added by email: found in any restaurant's invitations
    let inv: FirebaseFirestore.QuerySnapshot | { docs: FirebaseFirestore.QueryDocumentSnapshot[] } = { docs: [] };
    try { inv = await gdb.collectionGroup('invites').where('email', '==', email).where('status', '==', 'pending').limit(5).get(); } catch (e) { console.warn('invites index not ready', e); }
    const valid = inv.docs.find((d) => (d.get('expiresAtMs') as number) > Date.now() && d.ref.parent.parent?.parent.id === 'restaurants');
    rid = valid?.ref.parent.parent?.id ?? null;
  }
  if (!rid) {
    if (tok.rid) await auth.setCustomUserClaims(uid, {});
    return { status: 'onboarding', role: null, eid: null, rid: null, claimsChanged: !!tok.rid };
  }
  const res0 = await withTenant(rid, () => syncInRestaurant(uid, email, tok));
  // the caller's token can be behind the stored claims (set earlier by another call, e.g. a role change by the manager)
  const stale = res0.status === 'active' && (tok.role !== res0.role || tok.eid !== res0.eid || tok.rid !== res0.rid);
  const res = stale ? { ...res0, claimsChanged: true } : res0;
  if (res.status === 'active') {
    // the platform owner can hold a new restaurant for review or stop one
    const rdoc = await gdb.collection('restaurants').doc(rid).get();
    const block = platformBlock(rdoc.data());
    if (block) return { ...res, status: block === 'review' ? 'review' : 'blocked' };
    // restaurants made before a content update get the new shared lessons / exams / questions
    if (rdoc.exists && (Number(rdoc.get('seedVersion')) || 0) < SEED_VERSION) {
      try {
        const n = await seedSharedContent(rid);
        await rdoc.ref.set({ seedVersion: SEED_VERSION, seededItems: FieldValue.increment(n) }, { merge: true });
      } catch (e) { console.warn('seed failed', rid, e); }
    }
  }
  return res;
}, { always: true, timeoutSeconds: 300 });

/**
 * First sign-in: the employee types his code (from the file the manager imported) and his name.
 * The record is found by code and pre-selected for the manager, who only presses "approve".
 * A wrong code is refused right away; a name that doesn't match the file is flagged for the manager.
 * After approval the Google account stays linked, so the code is never asked again.
 */
type JoinInput = { restaurantCode?: string; employeeCode?: string; fullName: string; phone?: string; shiftId?: string; note?: string; branchCode?: string; positionId?: string };
/** Employee joins: restaurant code (or join link) + his code from the manager's staff file. */
export const requestAccess = callable<JoinInput, { ok: true; match: JoinMatch; matchedName: string | null; linked?: boolean }>(async (r) => {
  if (!r.auth) throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول.');
  await assertJoinAllowed(r.auth.uid);
  let rid = currentRid();
  if (!rid) {
    const rc = str(r.data.restaurantCode, 20).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!rc) throw new HttpsError('invalid-argument', 'اكتب كود المطعم (خده من المدير أو من لينك الانضمام).');
    const j = await gdb.collection('joinCodes').doc(rc).get();
    if (!j.exists) { await recordJoinFail(r.auth.uid); throw new HttpsError('not-found', 'كود المطعم ده مش موجود. اتأكد منه من المدير.'); }
    rid = j.get('rid') as string;
    if ((await gdb.collection('restaurants').doc(rid).get()).get('deleted') === true) { await recordJoinFail(r.auth.uid); throw new HttpsError('not-found', 'كود المطعم ده مش موجود. اتأكد منه من المدير.'); }
    if (!r.data.branchCode) r.data.branchCode = rc;
    const m = await gdb.collection('memberships').doc(r.auth.uid).get();
    if (m.exists && m.get('status') === 'active' && m.get('rid') !== rid) throw new HttpsError('already-exists', 'الحساب ده مربوط بمطعم تاني بالفعل.');
  }
  return withTenant(rid, () => requestAccessIn(r));
}, { always: true });

async function requestAccessIn(r: CallableRequest<JoinInput>): Promise<{ ok: true; match: JoinMatch; matchedName: string | null; linked?: boolean }> {
  if (!r.auth) throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول.');
  if (!r.auth) throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول.');
  if (r.auth.token.email_verified !== true) throw new HttpsError('permission-denied', 'البريد غير موثّق.');
  const fullName = req(str(r.data.fullName, 120), 'الاسم مطلوب');
  // The name is what confirms him (another branch can have the same code), and a first name alone confirms nobody.
  if (!isFullName(fullName)) throw new HttpsError('invalid-argument', 'اكتب اسمك بالكامل، مش الاسم الأول بس.');
  const phone = normPhone(r.data.phone);
  if (!phone) throw new HttpsError('invalid-argument', 'اكتب رقم موبايل صحيح (مثال: 01xxxxxxxxx).');
  let branchId = DEFAULT_BRANCH.id;
  const bc = str(r.data.branchCode, 40).toUpperCase();
  if (bc) {
    const branches = await db.collection('branches').where('code', '==', bc).where('active', '==', true).limit(1).get();
    const b = branches.docs[0] ?? (bc === DEFAULT_BRANCH.code ? { id: DEFAULT_BRANCH.id } : null);
    if (!b) throw new HttpsError('invalid-argument', 'كود الفرع غير صحيح.');
    branchId = b.id;
  }
  const shiftId = await joinShift(r.data.shiftId, branchId);
  const code = str(r.data.employeeCode, 30);
  // A restaurant whose staff have no codes: the employee sends his details and a manager approves him (a new record).
  const bStaffCodes = (await db.collection('branches').doc(branchId).get()).get('staffCodes');
  const noCodes = typeof bStaffCodes === 'boolean' ? !bStaffCodes : (await tenantRoot().get()).get('joinPolicy.codes') === false;
  if (!code && noCodes) {
    const pos = positionById(r.data.positionId);
    // Managers are added by the owner (by email), never by picking a manager's job here.
    if (!pos || pos.defaultAccess !== 'staff') throw new HttpsError('invalid-argument', 'اختار وظيفتك.');
    const uid = r.auth.uid;
    // No code vouches for this request, so it must never touch an account that already works here.
    if ((await gdb.collection('memberships').doc(uid).get()).get('status') === 'active') throw new HttpsError('already-exists', 'حسابك شغال في المطعم خلاص. حدّث الصفحة.');
    const reqRef = db.collection('accessRequests').doc(uid);
    const waiting = (await reqRef.get()).get('status') === 'pending'; // the managers were told already
    await reqRef.set({
      uid, email: lower(r.auth.token.email), fullName, employeeCode: null, matchedEmployeeId: null, matchedName: null, match: 'new',
      positionId: pos.id, phone, shiftId, note: str(r.data.note, 500), branchId, status: 'pending', createdAt: FieldValue.serverTimestamp(),
    });
    if (!waiting) await notifyRole('manager', 'طلب انضمام جديد', `${fullName} (${pos.titleAr}) عاوز ينضم — وافق عليه عشان يبدأ يتدرب`, '/employees?tab=requests', 'access_request', branchId);
    await gdb.collection('memberships').doc(uid).set({ rid: currentRid(), status: 'pending', role: null, eid: null, match: 'new', matchedName: null, reason: null, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { ok: true, match: 'new', matchedName: null };
  }
  if (!code) throw new HttpsError('invalid-argument', 'اكتب كودك في المطعم.');
  const hit = await findByCode(code, fullName, branchId);
  if (!hit) { await recordJoinFail(r.auth.uid); throw new HttpsError('not-found', 'الكود ده مش موجود عندنا. اتأكد منه من المشرف.'); }
  const found = hit.doc;
  if (found.get('uid') && found.get('uid') !== r.auth.uid) throw new HttpsError('already-exists', 'الكود ده متسجل بحساب تاني. كلّم المشرف.');
  if (found.get('status') === 'suspended') throw new HttpsError('permission-denied', 'الحساب ده موقوف. كلّم الإدارة.');
  // Another account already asked for the same record: nobody is approved automatically, the manager decides.
  const others = (await db.collection('accessRequests').where('matchedEmployeeId', '==', found.id).where('status', '==', 'pending').get()).docs.filter((d) => d.id !== r.auth!.uid);
  const match: JoinMatch = others.length || hit.ambiguous ? 'conflict' : namesMatch(fullName, found.get('fullName')) ? 'ok' : 'name_mismatch';
  for (const o of others) await o.ref.update({ match: 'conflict' });
  // The code belongs to somebody else on the roster: refuse right away, without naming the real owner.
  if (match === 'name_mismatch') {
    await recordJoinFail(r.auth.uid);
    await audit('system', 'access.name_mismatch', 'employee', found.id, { uid: r.auth.uid, email: lower(r.auth.token.email), typedName: fullName, code });
    throw new HttpsError('permission-denied', 'الكود ده متسجل باسم موظف تاني، ومينفعش تدخل بيه. اتأكد من كودك واسمك زي ما هما في كشف المطعم، أو كلّم المشرف.');
  }
  const positionId = positionById(found.get('positionId'))?.id ?? (positionById(r.data.positionId)?.id ?? 'waiter');
  // He opened another branch's link: his own branch is the one in his record, and the shift he picked there isn't his.
  const ownBranch = branchOfData(found.data());
  const ownShift = ownBranch === branchId ? shiftId : null;
  // Code + name match the roster, nobody else claimed it, and it is a staff/supervisor record: link at once, no waiting.
  // Management records (manager / owner) still go to a manager by hand.
  const fileRole = (found.get('accessRole') as AccessRole | undefined) ?? 'staff';
  const autoLink = (await tenantRoot().get()).get('joinPolicy.autoLink') !== false;
  if (autoLink && match === 'ok' && !['gm', 'manager'].includes(fileRole)) {
    const uid = r.auth.uid;
    const email = lower(r.auth.token.email);
    // A "possible" code becomes his device code only if it isn't somebody else's own code.
    const takenByOther = hit.viaAlt && !!codeHolder(await allCoded(), code, ownBranch, found.id);
    const linked = await db.runTransaction(async (tx) => {
      const e = await tx.get(found.ref);
      if (e.get('uid')) return false;
      tx.update(found.ref, { uid, email, status: 'active', accessRole: fileRole, ...(hit.viaAlt ? (takenByOther ? { altCodes: FieldValue.arrayRemove(code) } : { deviceUserId: normCode(code), altCodes: [] }) : {}), phone, ...(!e.get('shiftId') && ownShift ? { shiftId: ownShift } : {}), updatedAt: FieldValue.serverTimestamp() });
      tx.set(db.collection('accessRequests').doc(uid), { uid, email, fullName, employeeCode: code, matchedEmployeeId: found.id, matchedName: found.get('fullName'), match, positionId, branchId: ownBranch, phone, shiftId: ownShift, status: 'approved', reviewedBy: 'auto', employeeId: found.id, createdAt: FieldValue.serverTimestamp(), reviewedAt: FieldValue.serverTimestamp() });
      return true;
    });
    if (linked) {
      // The code is now known to be his: it stops being a "possible code" for anybody else in his branch.
      if (hit.viaAlt && !takenByOther) for (const o of (await allEmployees().where('altCodes', 'array-contains', normCode(code)).get()).docs) if (branchOfData(o.data()) === ownBranch) await o.ref.update({ altCodes: FieldValue.arrayRemove(normCode(code)) });
      await setClaims(uid, fileRole, found.id);
      await db.collection('users').doc(uid).set({ status: 'active' }, { merge: true });
      await addHistory(found.id, 'system', 'account_linked', `دخل بنفسه بالكود ${code} والاسم مطابق للكشف (${email})`);
      await audit('system', 'access.auto_link', 'employee', found.id, { uid, email, code });
      await notifyRole('manager', 'موظف دخل بنفسه', `${found.get('fullName')} (كود ${code}) دخل بحساب ${email}. لو مش هو، افصل الحساب من ملفه.`, `/employees/${found.id}`, 'access_request', ownBranch);
      return { ok: true, match, matchedName: found.get('fullName'), linked: true };
    }
    throw new HttpsError('already-exists', 'الكود ده لسه متسجل بحساب تاني. كلّم المشرف.');
  }
  await db.collection('accessRequests').doc(r.auth.uid).set({
    uid: r.auth.uid, email: lower(r.auth.token.email), fullName, employeeCode: code, matchedEmployeeId: found.id, matchedName: found.get('fullName'), match,
    positionId, phone, shiftId: ownShift, note: str(r.data.note, 500), branchId: ownBranch,
    status: 'pending', createdAt: FieldValue.serverTimestamp(),
  });
  await notifyRole('manager', match === 'conflict' ? '⚠️ أكتر من حساب كتب نفس الكود' : 'طلب انضمام جديد', `${fullName} (كود ${code})${match === 'ok' ? ' — مطابق للملف' : match === 'conflict' ? ' — فيه حساب تاني كتب نفس الكود، راجعهم بنفسك' : ' — الاسم مختلف عن الملف'}`, '/employees?tab=requests', 'access_request', ownBranch);
  await gdb.collection('memberships').doc(r.auth.uid).set({ rid: currentRid(), status: 'pending', role: null, eid: null, match, matchedName: match === 'ok' ? found.get('fullName') : null, reason: null, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  return { ok: true, match, matchedName: match === 'ok' ? found.get('fullName') : null };
}

type JoinMatch = 'ok' | 'name_mismatch' | 'conflict' | 'new';

/** The shift the new employee picked: one of his branch's (or the defaults when the restaurant has none). */
async function joinShift(v: unknown, branchId: string): Promise<string> {
  const id = str(v, 60);
  if (!id || !(await loadShifts())(branchId).some((s) => s.id === id)) throw new HttpsError('invalid-argument', 'اختار الشيفت بتاعك (صباحي ولا مسائي).');
  return id;
}

/**
 * The record for a code. Besides the record's own code, a record can carry "possible codes" (altCodes) when the staff
 * file wasn't sure which fingerprint code is whose, and another branch can use the same code: the typed name decides.
 * ambiguous = more than one record fits equally well (the manager decides; nobody is linked automatically).
 */
async function findByCode(code: string, fullName: string, branchId: string): Promise<{ doc: FirebaseFirestore.QueryDocumentSnapshot; ambiguous: boolean; viaAlt: boolean } | undefined> {
  const { docs } = await allEmployees().where('status', 'in', ['active', 'invited', 'unlinked', 'suspended']).get();
  const hit = findJoiner(docs.map(codedPerson), code, fullName, branchId);
  return hit && { doc: docs.find((d) => d.id === hit.person.id)!, ambiguous: hit.ambiguous, viaAlt: hit.viaAlt };
}

/** True for top management and for the person whose job is المدير العام. */
async function isGeneralManagerCaller(c: Caller) {
  if (c.role === 'gm') return true;
  const me = c.eid ? await db.collection('employees').doc(c.eid).get() : null;
  return isGeneralManager(c.role, me?.get('positionId'));
}
/** The general manager and the branch manager may change the job of anyone in the place (not top management's). */
async function canEditAnyJob(c: Caller) {
  if (await isGeneralManagerCaller(c)) return true;
  const me = c.eid ? await db.collection('employees').doc(c.eid).get() : null;
  return me?.get('positionId') === 'branch_manager';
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

/** A profile photo is an https link or a small inline JPEG/PNG/WebP (what the profile page uploads). */
function cleanPhoto(v: unknown): string | null {
  const raw = typeof v === 'string' ? v.trim() : '';
  if (!raw) return null;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(raw) && raw.length <= 150000) return raw;
  if (raw.startsWith('data:')) throw new HttpsError('invalid-argument', 'الصورة كبيرة أو نوعها مش مدعوم.');
  return str(raw, 500) || null;
}

function cleanEmployee(d: Partial<EmployeeInput>) {
  const out: Record<string, unknown> = {};
  if (d.fullName !== undefined) out.fullName = req(str(d.fullName, 120), 'الاسم مطلوب');
  if (d.email !== undefined) out.email = d.email ? lower(d.email) : null;
  if (d.positionId !== undefined) {
    const p = positionById(d.positionId);
    if (!p) throw new HttpsError('invalid-argument', 'الوظيفة غير صحيحة');
    if (p.id === 'security' && isSaadaRules(currentRid())) throw new HttpsError('invalid-argument', 'الوظيفة غير صحيحة');
    if (p.id === 'kitchen' && !isSaadaRules(currentRid())) throw new HttpsError('invalid-argument', 'الوظيفة غير صحيحة');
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
  if (d.photoURL !== undefined) out.photoURL = cleanPhoto(d.photoURL);
  if (d.careerLevel !== undefined) {
    if (!CAREER_LEVELS.some((l) => l.id === d.careerLevel)) throw new HttpsError('invalid-argument', 'المستوى الوظيفي غير صحيح');
    out.careerLevel = d.careerLevel;
  }
  return out;
}

export const createEmployee = callable<EmployeeInput & { invite?: boolean; isDemo?: boolean }, { id: string; employeeCode: string; inviteId?: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const data = cleanEmployee(r.data);
  if (callerBranch()) data.branchId = callerBranch()!; // a branch manager adds people to his branch only
  req(data.positionId, 'الوظيفة مطلوبة');
  const role = (data.accessRole as AccessRole) ?? 'staff';
  assertRoleGrant(c, role);
  const branchId = branchOfData(data), people = await allCoded();
  const typed = str(r.data.employeeCode, 20);
  await assertCodesFree(branchId, { code: typed, device: data.deviceUserId }, undefined, people);
  let code = typed || (await nextEmployeeCode());
  while (!typed && codeHolder(people, code, branchId)) code = await nextEmployeeCode();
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
  const inv = await ref.get();
  if (!inv.exists) throw new HttpsError('not-found', 'الدعوة دي مش موجودة.');
  if (callerBranch()) await getEmployee(String(inv.get('employeeId')));
  await ref.update({ status: 'revoked', revokedBy: c.uid, revokedAt: FieldValue.serverTimestamp() });
  await audit(c, 'invite.revoke', 'invite', ref.id, { employeeId: inv.get('employeeId') ?? null });
  return { ok: true };
});

export const reviewAccessRequest = callable<{ uid: string; approve: boolean; positionId?: string; accessRole?: AccessRole; supervisorId?: string | null; linkEmployeeId?: string | null; reason?: string; confirmConflict?: boolean }, { employeeId?: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ref = db.collection('accessRequests').doc(req(r.data.uid, 'الطلب مطلوب'));
  const s = await ref.get();
  if (!s.exists || s.get('status') !== 'pending') throw new HttpsError('failed-precondition', 'الطلب غير موجود أو تمت مراجعته.');
  assertInCallerBranch('', s.data());
  if (!r.data.approve) {
    await ref.update({ status: 'rejected', reviewedBy: c.uid, reason: str(r.data.reason, 500), reviewedAt: FieldValue.serverTimestamp() });
    await gdb.collection('memberships').doc(ref.id).set({ status: 'rejected', reason: str(r.data.reason, 500), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    await audit(c, 'access.reject', 'accessRequest', ref.id, { branchId: branchOfData(s.data()), reason: str(r.data.reason, 500) });
    return {};
  }
  const role: AccessRole = r.data.accessRole ?? 'staff';
  assertRoleGrant(c, role);
  let eRef;
  if (r.data.linkEmployeeId) {
    eRef = db.collection('employees').doc(r.data.linkEmployeeId);
    const e = await eRef.get();
    if (e.exists) assertInCallerBranch(e.id, e.data());
    if (!e.exists || e.get('uid')) throw new HttpsError('failed-precondition', 'سجل الموظف ده متربط بحساب تاني خلاص.');
    // Two accounts typed the same code: only a manager looking at both (confirmConflict) may link one of them.
    const rivals = (await db.collection('accessRequests').where('matchedEmployeeId', '==', eRef.id).where('status', '==', 'pending').get()).docs.filter((d) => d.id !== ref.id);
    if (rivals.length && !r.data.confirmConflict) throw new HttpsError('failed-precondition', `فيه ${rivals.length === 1 ? 'حساب تاني' : `${rivals.length} حسابات تانية`} كتب نفس الكود (${rivals.map((d) => d.get('email')).join('، ')}). راجع الطلبات بنفسك من صفحة الموظفين واقبل الصح بس.`);
    await eRef.update({
      uid: s.get('uid'), email: s.get('email'), status: 'active', accessRole: role,
      ...(r.data.supervisorId ? { supervisorId: r.data.supervisorId } : {}),
      ...(s.get('phone') ? { phone: s.get('phone') } : {}),
      ...(!e.get('shiftId') && s.get('shiftId') ? { shiftId: s.get('shiftId') } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else {
    const p = positionById(r.data.positionId ?? s.get('positionId'));
    if (!p) throw new HttpsError('invalid-argument', 'الوظيفة غير صحيحة');
    eRef = db.collection('employees').doc();
    await eRef.set({
      employeeCode: await nextEmployeeCode(), fullName: s.get('fullName'), email: s.get('email'), photoURL: null, positionId: p.id, department: p.department, family: p.family,
      accessRole: role, branchId: s.get('branchId') ?? DEFAULT_BRANCH.id, employmentDate: null, supervisorId: r.data.supervisorId ?? null, shiftId: s.get('shiftId') ?? null, weeklyOffDays: [],
      deviceUserId: null, status: 'active', uid: s.get('uid'), careerLevel: 'trainee', phone: s.get('phone') ?? null, notes: null, isDemo: false,
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: c.uid,
    });
  }
  await ref.update({ status: 'approved', reviewedBy: c.uid, employeeId: eRef.id, reviewedAt: FieldValue.serverTimestamp() });
  await setClaims(s.get('uid'), role, eRef.id);
  await db.collection('users').doc(s.get('uid')).set({ status: 'active' }, { merge: true });
  await addHistory(eRef.id, c, 'access_approved', `قبول طلب الانضمام وربط الحساب ${s.get('email')}`);
  await audit(c, 'access.approve', 'employee', eRef.id, { uid: s.get('uid'), role });
  await notify(s.get('uid'), 'تم قبول طلبك', 'مرحبًا بك في IVRA. أعد تحميل الصفحة للمتابعة.', '/');
  return { employeeId: eRef.id };
});

export const updateEmployee = callable<{ id: string; patch: Partial<EmployeeInput> }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const emp = await getEmployee(req(r.data.id, 'الموظف مطلوب'));
  // The general manager (top management, or whoever's job is المدير العام) edits anyone's job and file;
  // only top management touches a top-management record.
  // The branch manager may change another manager's job only (not the rest of his file).
  const otherManager = emp.id !== c.eid && c.role !== 'gm' && emp.accessRole === 'manager';
  const gmLike = otherManager ? await isGeneralManagerCaller(c) : true;
  if (emp.id !== c.eid && c.role !== 'gm' && (emp.accessRole === 'gm' || (otherManager && !gmLike && !(await canEditAnyJob(c))))) {
    throw new HttpsError('permission-denied', 'فقط المدير العام يعدل سجلات المديرين.');
  }
  const patch = cleanEmployee(r.data.patch ?? {});
  // Changing the branch goes through transferEmployee (salary, fingerprint, supervisor, duties).
  delete patch.branchId;
  if (otherManager && !gmLike) {
    for (const k of Object.keys(patch)) if (k !== 'positionId' && JSON.stringify(patch[k as keyof typeof patch] ?? null) !== JSON.stringify(emp[k] ?? null)) throw new HttpsError('permission-denied', 'مدير الفرع يغيّر وظيفة المديرين بس — باقي بياناتهم للمدير العام.');
  }
  delete patch.careerLevel; // career level only through setCareerLevel (audited, with reason)
  if (patch.accessRole && patch.accessRole !== emp.accessRole) {
    assertRoleGrant(c, patch.accessRole as AccessRole);
    if (emp.id === c.eid) throw new HttpsError('permission-denied', 'لا يمكنك تغيير صلاحيتك بنفسك.');
  }
  if (patch.supervisorId && patch.supervisorId === emp.id) throw new HttpsError('invalid-argument', 'لا يمكن أن يكون الموظف مشرفًا على نفسه.');
  if (patch.deviceUserId && patch.deviceUserId !== emp.deviceUserId) await assertCodesFree(branchOfData(emp), { device: patch.deviceUserId }, emp.id);
  const before: Record<string, unknown> = {};
  for (const k of Object.keys(patch)) before[k] = emp[k] ?? null;
  await db.collection('employees').doc(emp.id).update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
  if (patch.accessRole && emp.uid && emp.status === 'active') await setClaims(emp.uid, patch.accessRole as AccessRole, emp.id);
  if (isPositionUp(emp.positionId, patch.positionId as string | undefined)) {
    await issuePromotionCert({ ...emp, ...patch }, c, 'position', positionById(emp.positionId)?.titleAr ?? String(emp.positionId), positionById(patch.positionId as string)?.titleAr ?? String(patch.positionId));
  }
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
  await gdb.collection('memberships').doc(oldUid).set({ rid: currentRid(), status: 'rejected', role: null, eid: null, reason: `اتفك ربط الحساب: ${reason}`, updatedAt: FieldValue.serverTimestamp() });
  await auth.revokeRefreshTokens(oldUid);
  await db.collection('users').doc(oldUid).set({ status: 'pending' }, { merge: true });
  await addHistory(emp.id, c, 'account_unlinked', `فك ربط الحساب ${oldEmail ?? ''}: ${reason}`);
  await audit(c, 'employee.unlink', 'employee', emp.id, { uid: oldUid, email: oldEmail, reason });
  return { ok: true };
});

export const setEmployeeStatus = callable<{ id: string; status: 'active' | 'suspended'; reason: string; leftOn?: string | null }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const emp = await getEmployee(req(r.data.id, 'الموظف مطلوب'));
  const reason = req(str(r.data.reason, 500), 'السبب مطلوب');
  if (emp.id === c.eid) throw new HttpsError('permission-denied', 'لا يمكنك إيقاف حسابك.');
  if (c.role !== 'gm' && ['gm', 'manager'].includes(emp.accessRole)) throw new HttpsError('permission-denied', 'فقط الإدارة العليا يوقف المديرين.');
  if (!['active', 'suspended'].includes(r.data.status)) throw new HttpsError('invalid-argument', 'حالة غير صحيحة');
  const newStatus = r.data.status === 'active' ? (emp.uid ? 'active' : emp.email ? 'invited' : 'unlinked') : 'suspended';
  // Left the restaurant: keep his last working day so this month's pay is settled up to it (تصفية).
  const leftOn = r.data.status === 'suspended' && r.data.leftOn ? String(r.data.leftOn) : null;
  if (leftOn && !/^\d{4}-\d{2}-\d{2}$/.test(leftOn)) throw new HttpsError('invalid-argument', 'آخر يوم شغل غلط');
  await db.collection('employees').doc(emp.id).update({ status: newStatus, leftOn: leftOn ?? FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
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
  await addHistory(emp.id, c, r.data.status === 'suspended' ? 'suspended' : 'reactivated', leftOn ? `ساب المطعم — آخر يوم شغل ${leftOn}: ${reason}` : `${r.data.status === 'suspended' ? 'إيقاف' : 'إعادة تفعيل'} الحساب: ${reason}`);
  await audit(c, `employee.${r.data.status}`, 'employee', emp.id, { reason, leftOn });
  return { ok: true };
});

/** Moves a removed employee's monthly KPI records under removedEmployees/{id}/monthlyKPI (kept, never shown). */
export async function archiveKpis(id: string) {
  const ks = await db.collection('monthlyKPI').where('employeeId', '==', id).get();
  for (const d of ks.docs) {
    await db.collection('removedEmployees').doc(id).collection('monthlyKPI').doc(d.id).set({ ...d.data(), archivedAt: FieldValue.serverTimestamp() });
    await d.ref.delete();
  }
  return ks.size;
}

/** Manager: remove an employee from the restaurant. The record moves to removedEmployees (kept for history, never shown),
 *  the linked Google account loses access at once, and the codes are free again. */
export const deleteEmployee = callable<{ id: string; reason: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const id = req(str(r.data.id, 80), 'الموظف مطلوب');
  const reason = req(str(r.data.reason, 500), 'السبب مطلوب');
  const ref = db.collection('employees').doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'الموظف مش موجود.');
  const emp = snap.data()!;
  assertInCallerBranch(id, emp);
  if (id === c.eid) throw new HttpsError('permission-denied', 'مينفعش تحذف نفسك.');
  if (emp.accessRole === 'gm') throw new HttpsError('permission-denied', 'مينفعش تحذف الإدارة العليا.');
  if (c.role !== 'gm' && emp.accessRole === 'manager') throw new HttpsError('permission-denied', 'فقط الإدارة العليا تحذف المديرين.');
  await db.collection('removedEmployees').doc(id).set({ ...emp, removedAt: FieldValue.serverTimestamp(), removedBy: c.uid, removedByName: c.name ?? null, removedReason: reason });
  await ref.delete();
  // His KPI records go with him (kept under removedEmployees) so team averages, reports and rankings don't count him.
  await archiveKpis(id);
  const uid = emp.uid as string | null;
  if (uid) {
    await setClaims(uid, null, null);
    await gdb.collection('memberships').doc(uid).set({ rid: currentRid(), status: 'rejected', role: null, eid: null, reason: `اتشال من المطعم: ${reason}`, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    await auth.revokeRefreshTokens(uid).catch(() => undefined);
    await db.collection('users').doc(uid).set({ status: 'pending', employeeId: null }, { merge: true });
  }
  for (const d of (await db.collection('invites').where('employeeId', '==', id).where('status', '==', 'pending').get()).docs) await d.ref.update({ status: 'revoked' });
  for (const d of (await db.collection('accessRequests').where('matchedEmployeeId', '==', id).where('status', '==', 'pending').get()).docs) await d.ref.update({ status: 'rejected', reason: 'الموظف اتشال من المطعم', reviewedBy: c.uid, reviewedAt: FieldValue.serverTimestamp() });
  await audit(c, 'employee.delete', 'employee', id, { name: emp.fullName, code: emp.employeeCode, branchId: branchOfData(emp as { branchId?: unknown }), reason });
  return { ok: true };
});

type TransferIn = {
  id: string; positionId?: string; branchId?: string; supervisorId?: string | null; shiftId?: string | null; reason: string;
  /** New monthly salary (and full KPI bonus) — optional. */
  newBase?: number | null; newKpiBonus?: number | null; payFrom?: 'thisMonth' | 'nextMonth';
  /** His ID on the new branch's fingerprint device (the old branch's ID doesn't work there). */
  deviceUserId?: string | null;
  /** His code in the new branch, when it isn't the one he has (somebody there may have it already). */
  employeeCode?: string | null;
  /** Drop his duties / section roles from the old branch. */
  clearDuties?: boolean;
  /** Who takes over the people he supervised in the old branch (null = leave them with no supervisor, undefined = keep). */
  teamTo?: string | null;
};

export const transferEmployee = callable<TransferIn, { ok: true; payFrom: string | null }>(async (r) => {
  const c = callerOf(r, 'manager');
  const emp = await getEmployee(req(r.data.id, 'الموظف مطلوب'));
  const reason = req(str(r.data.reason, 500), 'سبب النقل مطلوب');
  if (emp.accessRole === 'gm') throw new HttpsError('permission-denied', 'المدير العام مش بيتنقل.');
  if (emp.accessRole === 'manager' && c.role !== 'gm') throw new HttpsError('permission-denied', 'نقل المديرين من المدير العام بس.');
  const oldBranch = emp.branchId || DEFAULT_BRANCH.id;
  let branchId = oldBranch;
  if (r.data.branchId && r.data.branchId !== oldBranch) {
    const b = await db.collection('branches').doc(str(r.data.branchId, 60)).get();
    if (!(b.exists && b.get('active') !== false) && r.data.branchId !== DEFAULT_BRANCH.id) throw new HttpsError('not-found', 'الفرع ده مش موجود.');
    branchId = b.exists ? b.id : DEFAULT_BRANCH.id;
  }
  const moved = branchId !== oldBranch;
  if (moved && callerBranch()) throw new HttpsError('permission-denied', 'النقل بين الفروع من المدير العام أو مدير كل الفروع.');
  // The old supervisor works in the other branch: unless a new one is picked, he has none until one is set.
  const supervisorId = r.data.supervisorId !== undefined ? (r.data.supervisorId || null) : moved ? null : emp.supervisorId ?? null;
  if (supervisorId && supervisorId === emp.id) throw new HttpsError('invalid-argument', 'الموظف ميبقاش مشرف على نفسه.');
  const patch: Record<string, unknown> = cleanEmployee({ positionId: r.data.positionId ?? emp.positionId, branchId, supervisorId });
  if (r.data.shiftId !== undefined) patch.shiftId = str(r.data.shiftId ?? '', 60) || null;
  if (moved) {
    patch.deviceUserId = str(r.data.deviceUserId ?? '', 40) || null;
    const code = str(r.data.employeeCode ?? '', 20) || String(emp.employeeCode ?? '');
    const who = codeHolder(await allCoded(), code, branchId, emp.id);
    if (who) throw new HttpsError('already-exists', `كود ${code} مع ${who.name} في الفرع الجديد. اكتبله كود تاني هناك.`);
    await assertCodesFree(branchId, { device: patch.deviceUserId }, emp.id);
    if (code !== emp.employeeCode) patch.employeeCode = code;
  }
  const dutiesBefore = { duties: (emp as unknown as { duties?: string[] }).duties ?? [], managesSection: (emp as { managesSection?: string | null }).managesSection ?? null, sectionDuty: (emp as { sectionDuty?: string | null }).sectionDuty ?? null };
  const dropDuties = moved && r.data.clearDuties === true;
  if (dropDuties) Object.assign(patch, { duties: [], managesSection: null, sectionDuty: null, canUploadOffSchedule: false });
  const before = { positionId: emp.positionId, branchId: oldBranch, supervisorId: emp.supervisorId ?? null, shiftId: emp.shiftId ?? null, deviceUserId: emp.deviceUserId ?? null, employeeCode: emp.employeeCode ?? null };

  // Salary change (optional): from this pay month or the next one; months before keep the old rate.
  let payNote: { before: PayRate | null; after: PayRate; fromMonth: string } | null = null;
  if (r.data.newBase !== undefined && r.data.newBase !== null && String(r.data.newBase) !== '') {
    const base = Math.round(Number(r.data.newBase));
    if (!Number.isFinite(base) || base < 0 || base > 1_000_000) throw new HttpsError('invalid-argument', 'المرتب الجديد غير صحيح.');
    const payRef = db.collection('systemSettings').doc('pay');
    const cfg = payOf((await payRef.get()).data() as PayDoc | undefined, oldBranch, isSaadaRules(currentRid()));
    const nowMonth = monthKey(today());
    const fromMonth = r.data.payFrom === 'nextMonth' ? nextMonthKey(nowMonth) : nowMonth;
    const cur = rateFor(cfg, emp.id, emp.positionId, fromMonth > nowMonth ? nowMonth : prevMonthKey(fromMonth));
    const kb = r.data.newKpiBonus !== undefined && r.data.newKpiBonus !== null && String(r.data.newKpiBonus) !== '' ? Math.round(Number(r.data.newKpiBonus)) : (cur?.kpiBonus ?? 0);
    if (!Number.isFinite(kb) || kb < 0 || kb > 1_000_000) throw new HttpsError('invalid-argument', 'حافز الـ KPI غير صحيح.');
    const after = { base, kpiBonus: kb };
    await payRef.set({ employeeRates: { [emp.id]: { ...after, fromMonth, prev: cur ? { base: cur.base, kpiBonus: cur.kpiBonus } : null } } }, { merge: true });
    payNote = { before: cur, after, fromMonth };
  } else if (moved && patch.positionId === emp.positionId) {
    // Same job in another branch, and nobody touched his salary: he keeps the one he has, whatever that branch pays.
    const payRef = db.collection('systemSettings').doc('pay');
    const d = (await payRef.get()).data() as PayDoc | undefined, saada = isSaadaRules(currentRid());
    const was = rateFor(payOf(d, oldBranch, saada), emp.id, emp.positionId), there = rateFor(payOf(d, branchId, saada), emp.id, emp.positionId);
    if (was && (was.base !== there?.base || was.kpiBonus !== there?.kpiBonus)) await payRef.set({ employeeRates: { [emp.id]: { base: was.base, kpiBonus: was.kpiBonus } } }, { merge: true });
  }

  await db.collection('employees').doc(emp.id).update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
  if (dropDuties && (dutiesBefore.duties.length || dutiesBefore.managesSection || dutiesBefore.sectionDuty)) await refreshDutyHolders();
  // keep open items visible to the new supervisor
  if (supervisorId !== before.supervisorId) {
    for (const col of ['developmentPlans', 'trainingAssignments']) {
      const s = await db.collection(col).where('employeeId', '==', emp.id).get();
      await Promise.all(s.docs.filter((d) => !['completed', 'cancelled'].includes(d.get('status'))).map((d) => d.ref.update({ supervisorId })));
    }
  }
  // The people he supervised stay in the old branch: hand them to someone there (or leave them with no supervisor).
  let teamMoved = 0;
  if (moved && r.data.teamTo !== undefined) {
    const to = r.data.teamTo ? (await getEmployee(str(r.data.teamTo, 60))).id : null;
    if (to === emp.id) throw new HttpsError('invalid-argument', 'اختار مشرف تاني للفريق.');
    const team = await db.collection('employees').where('supervisorId', '==', emp.id).get();
    await Promise.all(team.docs.map((d) => d.ref.update({ supervisorId: to, updatedAt: FieldValue.serverTimestamp() })));
    teamMoved = team.size;
  }
  const branchName = async (id: string) => id === DEFAULT_BRANCH.id ? 'الفرع الرئيسي' : String((await db.collection('branches').doc(id).get()).get('nameAr') ?? id);
  const what = [moved ? `من ${await branchName(oldBranch)} لـ ${await branchName(branchId)}` : '', patch.positionId !== emp.positionId ? `الوظيفة: ${positionById(String(patch.positionId))?.titleAr ?? patch.positionId}` : '', patch.employeeCode ? `الكود بقى ${patch.employeeCode}` : '', payNote ? `المرتب ${payNote.before?.base ?? '—'} ← ${payNote.after.base} ج من شهر ${payNote.fromMonth}` : ''].filter(Boolean).join(' · ');
  await addHistory(emp.id, c, 'transfer', `نقل${what ? ` (${what})` : ''}: ${reason}`, { before, after: patch, pay: payNote, dutiesBefore: dropDuties ? dutiesBefore : null, teamMoved });
  if (moved) {
    // His records move with him; a branch manager moved to another branch now manages that one.
    const { restampEmployee } = await import('./branchScope');
    await restampEmployee(emp.id, branchId);
    if (emp.branchScope) {
      await db.collection('employees').doc(emp.id).update({ branchScope: branchId });
      if (emp.uid) await setClaims(String(emp.uid), 'manager', emp.id);
    }
  }
  await audit(c, 'employee.transfer', 'employee', emp.id, { before, after: patch, reason, pay: payNote, teamMoved });
  if (emp.uid && (moved || payNote)) await notify(emp.uid, moved ? 'اتنقلت لفرع جديد' : 'تحديث في بياناتك', moved ? `اتنقلت ${what}. لو فيه جهاز بصمة جديد، سجّل بصمتك عليه.` : what, '/profile');
  return { ok: true, payFrom: payNote?.fromMonth ?? null };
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
  if (isLevelUp(emp.careerLevel, careerLevel)) await issuePromotionCert(emp, c, 'level', careerLabel(emp.careerLevel), careerLabel(careerLevel));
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

/** A steward picks where he works (floor / kitchen / bar); his training follows it. Only he sets it. */
export const setMyStewardArea = callable<{ area: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'staff');
  const me = await getEmployee(c.eid);
  if (!isStewardSection(me.positionId as string)) throw new HttpsError('failed-precondition', 'الاختيار ده للستيوارد بس.');
  if (!isStewardArea(r.data.area)) throw new HttpsError('invalid-argument', 'اختار صالة أو مطبخ أو بار.');
  await db.collection('employees').doc(c.eid).update({ stewardArea: r.data.area, updatedAt: FieldValue.serverTimestamp() });
  await addHistory(c.eid, c, 'steward_area', `اختار نوع الشغل: ${STEWARD_AREAS[r.data.area]}`, { stewardArea: r.data.area });
  return { ok: true };
});

/** Employees may update a small set of their own profile fields. */
export const updateMyProfile = callable<{ photoURL?: string | null; phone?: string | null }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'staff');
  const patch: Record<string, unknown> = {};
  if (r.data.photoURL !== undefined) {
    const u = cleanPhoto(r.data.photoURL);
    if (u && !u.startsWith('data:') && !/^https:\/\//.test(u)) throw new HttpsError('invalid-argument', 'رابط الصورة غير صالح');
    patch.photoURL = u || null;
  }
  if (r.data.phone !== undefined) patch.phone = str(r.data.phone, 30) || null;
  await db.collection('employees').doc(c.eid).update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
  await addHistory(c.eid, c, 'profile_self_update', 'تحديث الملف الشخصي بواسطة الموظف', { ...patch, ...(typeof patch.photoURL === 'string' && patch.photoURL.startsWith('data:') ? { photoURL: '(صورة جديدة)' } : {}) });
  return { ok: true };
});
