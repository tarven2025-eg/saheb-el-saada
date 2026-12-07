/**
 * Servio tenants: a Google account creates a restaurant (14-day trial), managers add branches.
 * Every new restaurant starts with the shared training content from the first restaurant.
 */
import { callable, callerOf, gdb, db, withTenant, currentRid, tenantRoot, FieldValue, HttpsError, audit, str } from './common';
import { setClaims } from './accounts';
import { DEFAULT_BRANCH } from '../../shared/roles';
import { DEFAULT_SHIFTS } from '../../shared/attendance';
import { TRIAL_DAYS, PLANS, type RestaurantPlan } from '../../shared/plans';

/** Restaurant whose shared content (lessons, exams, general questions) seeds new restaurants. */
export const TEMPLATE_RID = 'saada';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randCode = (n: number) => Array.from({ length: n }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');

async function reserveJoinCode(rid: string, branchId: string): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = randCode(6);
    try { await gdb.collection('joinCodes').doc(code).create({ rid, branchId, createdAt: FieldValue.serverTimestamp() }); return code; } catch { /* taken */ }
  }
  throw new HttpsError('internal', 'تعذّر إنشاء كود، حاول تاني.');
}

/** Copy general (not menu-specific) content from the template restaurant. */
async function seedSharedContent(rid: string) {
  if (rid === TEMPLATE_RID) return 0;
  const src = gdb.collection('restaurants').doc(TEMPLATE_RID);
  const dst = gdb.collection('restaurants').doc(rid);
  let n = 0;
  for (const col of ['learningModules', 'examTemplates', 'questionBank']) {
    const snap = await src.collection(col).get();
    let batch = gdb.batch(); let k = 0;
    for (const d of snap.docs) {
      const v = d.data();
      if (v.menuItemId || v.source === 'menu_generator' || v.status === 'retired') continue;
      if (col === 'questionBank') { delete v.stats; }
      batch.set(dst.collection(col).doc(d.id), { ...v, seededFrom: TEMPLATE_RID });
      n++; if (++k === 400) { await batch.commit(); batch = gdb.batch(); k = 0; }
    }
    if (k) await batch.commit();
  }
  return n;
}

export const createRestaurant = callable<{ name: string; city?: string; phone?: string; branchName?: string; managerName: string }, { rid: string; joinCode: string }>(async (r) => {
  if (!r.auth) throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول.');
  if (r.auth.token.email_verified !== true) throw new HttpsError('permission-denied', 'البريد غير موثّق.');
  const uid = r.auth.uid;
  const name = str(r.data.name, 80); const managerName = str(r.data.managerName, 80);
  if (name.length < 2) throw new HttpsError('invalid-argument', 'اكتب اسم المطعم.');
  if (managerName.length < 2) throw new HttpsError('invalid-argument', 'اكتب اسمك.');
  const m = await gdb.collection('memberships').doc(uid).get();
  if (m.exists && m.get('status') === 'active') throw new HttpsError('already-exists', 'الحساب ده مربوط بمطعم بالفعل.');
  const owned = await gdb.collection('restaurants').where('ownerUid', '==', uid).limit(1).get();
  if (!owned.empty) throw new HttpsError('already-exists', 'إنت عامل مطعم بالحساب ده قبل كده.');

  const ref = gdb.collection('restaurants').doc();
  const rid = ref.id;
  const branchId = DEFAULT_BRANCH.id;
  const joinCode = await reserveJoinCode(rid, branchId);
  const requireApproval = (await gdb.collection('servioMeta').doc('platform').get()).get('requireApproval') === true;
  const plan: RestaurantPlan = { tier: 'trial', status: 'trial', trialEndsAtMs: Date.now() + TRIAL_DAYS * 86400000, paidThroughMs: null, extraBranches: 0 };
  await ref.set({
    name, city: str(r.data.city, 60), phone: str(r.data.phone, 30), ownerUid: uid, ownerEmail: r.auth.token.email ?? null,
    joinCode, codePrefix: 'E', plan, branchCount: 1, setup: { status: 'pending' }, approval: requireApproval ? 'pending' : 'approved', suspended: false, createdAt: FieldValue.serverTimestamp(),
  });

  return withTenant(rid, async () => {
    const batch = db.batch();
    batch.set(db.collection('branches').doc(branchId), { nameAr: str(r.data.branchName, 80) || `${name} – الفرع الرئيسي`, code: joinCode, active: true, createdAt: FieldValue.serverTimestamp() });
    for (const s of DEFAULT_SHIFTS) { const { id, ...rest } = s as typeof s & { id: string }; batch.set(db.collection('shifts').doc(id), rest); }
    batch.set(db.collection('counters').doc('employees'), { value: 1 });
    const eRef = db.collection('employees').doc();
    batch.set(eRef, {
      employeeCode: 'E-0001', fullName: managerName, email: r.auth!.token.email ?? null, photoURL: null, positionId: 'general_manager', department: 'management', family: 'management',
      accessRole: 'gm', branchId, employmentDate: null, supervisorId: null, shiftId: null, weeklyOffDays: [], deviceUserId: null, status: 'active', uid,
      careerLevel: 'trainee', phone: str(r.data.phone, 30) || null, notes: null, isDemo: false, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: uid,
    });
    batch.set(db.collection('users').doc(uid), { email: r.auth!.token.email ?? null, displayName: managerName, status: 'active', createdAt: FieldValue.serverTimestamp() }, { merge: true });
    await batch.commit();
    await setClaims(uid, 'gm', eRef.id);
    const seeded = await seedSharedContent(rid);
    await ref.update({ seededItems: seeded });
    await audit({ uid, email: String(r.auth!.token.email ?? ''), role: 'gm', eid: eRef.id, name: managerName, rid }, 'restaurant.create', 'restaurant', rid, { name, seeded });
    return { rid, joinCode };
  });
}, { always: true, timeoutSeconds: 300, memory: '512MiB' });

export const addBranch = callable<{ nameAr: string }, { branchId: string; joinCode: string }>(async (r) => {
  const c = callerOf(r, 'gm');
  const nameAr = str(r.data.nameAr, 80);
  if (nameAr.length < 2) throw new HttpsError('invalid-argument', 'اكتب اسم الفرع.');
  const rest = await tenantRoot().get();
  const plan = rest.get('plan') as RestaurantPlan;
  const count = (await db.collection('branches').where('active', '==', true).count().get()).data().count;
  if (plan.tier !== 'trial' && plan.tier !== 'lifetime') {
    const allowed = (PLANS[plan.tier as 'starter' | 'pro']?.branchesIncluded ?? 1) + (plan.extraBranches ?? 0);
    if (count >= allowed) throw new HttpsError('failed-precondition', 'عدد الفروع وصل للحد في خطتك. زوّد فرع من صفحة الاشتراك.');
  }
  const bRef = db.collection('branches').doc();
  const joinCode = await reserveJoinCode(currentRid()!, bRef.id);
  await bRef.set({ nameAr, code: joinCode, active: true, createdAt: FieldValue.serverTimestamp() });
  await tenantRoot().update({ branchCount: count + 1 });
  await audit(c, 'branch.create', 'branch', bRef.id, { nameAr });
  return { branchId: bRef.id, joinCode };
});
