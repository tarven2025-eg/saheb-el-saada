/**
 * IVRA tenants: a Google account creates a restaurant (14-day trial), managers add branches.
 * Every new restaurant starts with the shared training content from the first restaurant.
 */
import { SIGNUP_CHOICES, cleanLink } from '../../shared/signup';
import { callable, callerOf, gdb, db, withTenant, currentRid, tenantRoot, FieldValue, HttpsError, audit, str, assertAllBranches, callerBranch, forgetBranchContent } from './common';
import { setClaims } from './accounts';
import { seedSharedContent, SEED_VERSION } from './seed';
import { normPhone } from '../../shared/phone';
import { assertJoinAllowed, recordJoinFail } from './joinGuard';
import { DEFAULT_BRANCH, isSaadaRules } from '../../shared/roles';
import { branchPay, emptyBranchPay, payOf, type PayDoc } from '../../shared/pay';
import { brandOf, type LogoTone } from '../../shared/brand';
import { logoFields, type LogoInput } from './brand';
import { DEFAULT_SHIFTS, branchShifts } from '../../shared/attendance';
import { TRIAL_DAYS, PLANS, branchesAllowed, freeBranchesOf, type RestaurantPlan } from '../../shared/plans';
import { isDiningType, validateProfile, withProfileDefaults, type DiningType, type RestaurantProfile } from '../../shared/profile';
import { featureOn } from '../../shared/platformConfig';
import { publicConfig } from './publicConfig';

/** Restaurant whose shared content (lessons, exams, general questions) seeds new restaurants. */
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
export const createRestaurant = callable<{ name: string; city?: string; address?: string; phone?: string; branchName?: string; managerName: string; ownerRole?: string; venueType?: string; staffCount?: string; branches?: string; whatsapp?: boolean; staffCodes?: boolean; link?: string; agreedToPolicies?: boolean; profile?: Partial<RestaurantProfile> }, { rid: string; joinCode: string; approval: string }>(async (r) => {
  if (!r.auth) throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول.');
  if (r.auth.token.email_verified !== true) throw new HttpsError('permission-denied', 'البريد غير موثّق.');
  const uid = r.auth.uid;
  const name = str(r.data.name, 80); const managerName = str(r.data.managerName, 80);
  if (name.length < 2) throw new HttpsError('invalid-argument', 'اكتب اسم المطعم.');
  if (managerName.length < 2) throw new HttpsError('invalid-argument', 'اكتب اسمك.');
  const phone = normPhone(r.data.phone);
  if (!phone) throw new HttpsError('invalid-argument', 'اكتب رقم موبايل صحيح.');
  const city = str(r.data.city, 60); const address = str(r.data.address, 200);
  if (city.length < 2) throw new HttpsError('invalid-argument', 'اكتب المدينة.');
  if (address.length < 5) throw new HttpsError('invalid-argument', 'اكتب عنوان المطعم.');
  // Who is signing up and how big the place is: tells real restaurants from curious visitors.
  const pick = <K extends keyof typeof SIGNUP_CHOICES>(k: K, v: unknown, msg: string) => {
    if (!(SIGNUP_CHOICES[k] as readonly (readonly [string, string])[]).some(([id]) => id === v)) throw new HttpsError('invalid-argument', msg);
    return v as string;
  };
  const signup = {
    ownerRole: pick('ownerRole', r.data.ownerRole, 'اختار إنت مين في المطعم.'),
    venueType: pick('venueType', r.data.venueType, 'اختار نوع المكان.'),
    staffCount: pick('staffCount', r.data.staffCount, 'اختار عدد الموظفين.'),
    branches: pick('branches', r.data.branches, 'اختار عدد الفروع.'),
    whatsapp: r.data.whatsapp !== false,
    link: cleanLink(r.data.link) || null,
    agreedToPoliciesAtMs: Date.now(),
  };
  if (r.data.agreedToPolicies !== true) throw new HttpsError('invalid-argument', 'لازم توافق على شروط الاستخدام وسياسة الخصوصية.');
  // «ظبّط إيفرا على مطعمك» picked in the signup form (only while the feature is on).
  let profile: Record<string, unknown> | null = null;
  if (r.data.profile && featureOn('restaurantProfile', (await publicConfig()).features, null)) {
    // The exact kind of place comes from the form; older clients only sent the venue type.
    const venueDining: Record<string, DiningType> = { restaurant: 'casual', cafe: 'cafe', both: 'casual', other: 'casual' };
    const p = { ...r.data.profile, diningType: isDiningType(r.data.profile.diningType) ? r.data.profile.diningType : venueDining[signup.venueType] ?? 'casual' };
    const errs = validateProfile(p);
    if (errs.length) throw new HttpsError('invalid-argument', errs.join('، '));
    profile = { ...withProfileDefaults(p), setAtMs: Date.now(), setByName: managerName };
  }
  const m = await gdb.collection('memberships').doc(uid).get();
  if (m.exists && m.get('status') === 'active') throw new HttpsError('already-exists', 'الحساب ده مربوط بمطعم بالفعل.');
  const owned = await gdb.collection('restaurants').where('ownerUid', '==', uid).limit(1).get();
  if (!owned.empty) throw new HttpsError('already-exists', 'إنت عامل مطعم بالحساب ده قبل كده.');

  const ref = gdb.collection('restaurants').doc();
  const rid = ref.id;
  const branchId = DEFAULT_BRANCH.id;
  const joinCode = await reserveJoinCode(rid, branchId);
  const meta = await gdb.collection('servioMeta').doc('platform').get();
  const requireApproval = meta.get('requireApproval') === true;
  const trialDays = Number(meta.get('trialDays')) >= 1 ? Math.min(90, Number(meta.get('trialDays'))) : TRIAL_DAYS;
  if (meta.get('signupsOpen') === false) throw new HttpsError('failed-precondition', 'التسجيل مقفول مؤقتًا. جرب تاني بعدين.');
  const plan: RestaurantPlan = { tier: 'trial', status: 'trial', trialEndsAtMs: Date.now() + trialDays * 86400000, paidThroughMs: null, extraBranches: 0 };
  await ref.set({
    name, city, address, phone, signup, ownerName: managerName, ownerUid: uid, ownerEmail: r.auth.token.email ?? null,
    joinCode, codePrefix: 'E', plan, branchCount: 1, setup: { status: 'pending' }, joinPolicy: { autoLink: true, codes: r.data.staffCodes !== false }, approval: requireApproval ? 'pending' : 'approved', suspended: false, createdAt: FieldValue.serverTimestamp(),
  });

  return withTenant(rid, async () => {
    const batch = db.batch();
    batch.set(db.collection('branches').doc(branchId), { nameAr: str(r.data.branchName, 80) || `${name} – الفرع الرئيسي`, code: joinCode, active: true, createdAt: FieldValue.serverTimestamp() });
    for (const s of DEFAULT_SHIFTS) { const { id, ...rest } = s as typeof s & { id: string }; batch.set(db.collection('shifts').doc(id), rest); }
    batch.set(db.collection('counters').doc('employees'), { value: 1 });
    if (profile) batch.set(db.collection('systemSettings').doc('profile'), { ...profile, updatedAt: FieldValue.serverTimestamp(), updatedBy: uid });
    const eRef = db.collection('employees').doc();
    batch.set(eRef, {
      employeeCode: 'E-0001', fullName: managerName, email: r.auth!.token.email ?? null, photoURL: null, positionId: 'general_manager', department: 'management', family: 'management',
      accessRole: 'gm', branchId, employmentDate: null, supervisorId: null, shiftId: null, weeklyOffDays: [], deviceUserId: null, status: 'active', uid,
      careerLevel: 'trainee', phone, notes: null, isDemo: false, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: uid,
    });
    batch.set(db.collection('users').doc(uid), { email: r.auth!.token.email ?? null, displayName: managerName, status: 'active', createdAt: FieldValue.serverTimestamp() }, { merge: true });
    await batch.commit();
    await setClaims(uid, 'gm', eRef.id);
    const seeded = await seedSharedContent(rid);
    await ref.update({ seededItems: seeded, seedVersion: SEED_VERSION });
    await audit({ uid, email: String(r.auth!.token.email ?? ''), role: 'gm', eid: eRef.id, name: managerName, rid }, 'restaurant.create', 'restaurant', rid, { name, seeded });
    return { rid, joinCode, approval: requireApproval ? 'pending' : 'approved' };
  });
}, { always: true, timeoutSeconds: 300, memory: '512MiB' });

export const addBranch = callable<{ nameAr: string; city?: string; address?: string; phone?: string; sameAsMain?: boolean; staffCodes?: boolean } & LogoInput, { branchId: string; joinCode: string }>(async (r) => {
  const c = callerOf(r, 'gm');
  assertAllBranches();
  const nameAr = str(r.data.nameAr, 80);
  if (nameAr.length < 2) throw new HttpsError('invalid-argument', 'اكتب اسم الفرع.');
  const logo = r.data.logo ? logoFields(r.data) : {}; // checked before anything is created
  const rest = await tenantRoot().get();
  const plan = rest.get('plan') as RestaurantPlan;
  // the main branch always counts, even for older restaurants that have no branch document for it
  const count = 1 + (await db.collection('branches').where('active', '==', true).select().get()).docs.filter((d) => d.id !== DEFAULT_BRANCH.id).length;
  // trial = try freely; paid plans and lifetime (first branch free) pay for each extra branch
  if (plan.tier !== 'trial') {
    const allowed = branchesAllowed(plan);
    const free = 1 + freeBranchesOf(plan);
    if (count >= allowed) throw new HttpsError('failed-precondition', plan.tier === 'lifetime'
      ? `${free > 1 ? `أول ${free} فروع مجانًا` : 'الفرع الأول مجاني'} — كل فرع زيادة باشتراك شهري. اشترك في الفروع الزيادة من صفحة الاشتراك.`
      : 'عدد الفروع وصل للحد في خطتك. زوّد فرع من صفحة الاشتراك.');
  }
  const bRef = db.collection('branches').doc();
  const joinCode = await reserveJoinCode(currentRid()!, bRef.id);
  // sameAsMain: the branch follows the main branch's menu and service; otherwise it is set up on its own from scratch.
  const own = r.data.sameAsMain !== true;
  const phone = r.data.phone ? normPhone(r.data.phone) : null;
  if (r.data.phone && !phone) throw new HttpsError('invalid-argument', 'رقم تليفون الفرع مش صحيح.');
  await bRef.set({
    nameAr, code: joinCode, active: true, createdAt: FieldValue.serverTimestamp(),
    city: str(r.data.city, 60) || null, address: str(r.data.address, 200) || null, phone,
    content: own ? 'own' : 'main', ...(own ? { setup: { status: 'pending' } } : {}),
    // Every branch keeps its own answer (its staff have codes or not); not asked = like the main branch today.
    staffCodes: typeof r.data.staffCodes === 'boolean' ? r.data.staffCodes : rest.get('joinPolicy.codes') !== false, ...logo,
  });
  // Its salaries are its own from day one: like the main branch's if it was asked to be the same, none otherwise.
  const payRef = db.collection('systemSettings').doc('pay');
  const payDoc = (await payRef.get()).data() as PayDoc | undefined, saada = isSaadaRules(currentRid());
  await payRef.set({ branches: { [bRef.id]: own ? emptyBranchPay(payDoc, saada) : branchPay(payOf(payDoc, null, saada)) } }, { merge: true });
  await tenantRoot().update({ branchCount: count + 1 });
  await audit(c, 'branch.create', 'branch', bRef.id, { nameAr });
  return { branchId: bRef.id, joinCode };
});

/** GM: a branch follows the main branch's menu and service ('main'), or has its own ('own', set up from scratch). */
export const setBranchContent = callable<{ branchId: string; content: 'main' | 'own' }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'gm');
  assertAllBranches();
  const id = str(r.data.branchId, 60);
  if (!id || id === DEFAULT_BRANCH.id) throw new HttpsError('invalid-argument', 'الفرع الرئيسي ليه منيو المطعم نفسه.');
  const ref = db.collection('branches').doc(id);
  if (!(await ref.get()).exists) throw new HttpsError('not-found', 'الفرع مش موجود.');
  const content = r.data.content === 'main' ? 'main' : 'own';
  await ref.set({ content }, { merge: true });
  forgetBranchContent(id);
  await audit(c, 'branch.content', 'branch', id, { content });
  return { ok: true };
});

/* ───────────── Joining safely ───────────── */

/** Employee typed a restaurant code: show the restaurant + branch name so he confirms it's his (a branch with its own logo shows only its own). */
export const lookupJoinCode = callable<{ code: string }, { restaurantName: string; logo: string | null; logoTone: LogoTone; branchName: string | null; codes: boolean; shifts: { id: string; nameAr: string; start: string; end: string }[] }>(async (r) => {
  if (!r.auth) throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول.');
  await assertJoinAllowed(r.auth.uid);
  const code = str(r.data.code, 20).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const j = code.length >= 4 ? await gdb.collection('joinCodes').doc(code).get() : null;
  if (!j?.exists) {
    await recordJoinFail(r.auth.uid);
    throw new HttpsError('not-found', 'كود المطعم ده مش موجود. اتأكد منه من المدير.');
  }
  const rid = j.get('rid') as string;
  const rest = await gdb.collection('restaurants').doc(rid).get();
  if (!rest.exists || rest.get('deleted') === true) { await recordJoinFail(r.auth.uid); throw new HttpsError('not-found', 'كود المطعم ده مش موجود. اتأكد منه من المدير.'); }
  const b = j.get('branchId') ? await rest.ref.collection('branches').doc(j.get('branchId')).get() : null;
  const sh = await rest.ref.collection('shifts').get();
  const all = sh.docs.map((d) => ({ ...(d.data() as any), id: d.id }));
  const shifts = branchShifts<any>(all.some((s) => !s.branchId) ? all : [...DEFAULT_SHIFTS, ...all], b?.id ?? DEFAULT_BRANCH.id)
    .filter((x: any) => x.active !== false)
    .map((x: any) => ({ id: x.id as string, nameAr: String(x.nameAr ?? x.id), start: String(x.start ?? ''), end: String(x.end ?? '') }));
  const brand = brandOf(rest.data(), b?.id, b?.data());
  // A branch can have its own rule (its staff have codes or not); otherwise the restaurant's.
  const codes = typeof b?.get('staffCodes') === 'boolean' ? (b.get('staffCodes') as boolean) : rest.get('joinPolicy.codes') !== false;
  return { restaurantName: brand.name, logo: brand.logo, logoTone: brand.tone, branchName: b?.exists && !brand.own ? (b.get('nameAr') as string) : null, codes, shifts };
}, { always: true });

/** Manager: new join code (the old one stops working at once) — for a leaked code. */
export const rotateJoinCode = callable<{ branchId?: string }, { joinCode: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const rid = currentRid()!;
  const rest = await tenantRoot().get();
  const mainCode = rest.get('joinCode') as string;
  const branchId = str(r.data.branchId, 60);
  const bRef = branchId ? db.collection('branches').doc(branchId) : null;
  const b = bRef ? await bRef.get() : null;
  if (bRef && !b?.exists) throw new HttpsError('not-found', 'الفرع مش موجود.');
  const oldCode = (b?.get('code') as string | undefined) ?? mainCode;
  const isMain = !b || oldCode === mainCode;
  const targetBranch = b?.id ?? (await db.collection('branches').where('code', '==', mainCode).limit(1).get()).docs[0]?.id ?? DEFAULT_BRANCH.id;
  if (callerBranch() && callerBranch() !== targetBranch) throw new HttpsError('permission-denied', 'تقدر تغيّر كود فرعك بس.');
  const code = await reserveJoinCode(rid, targetBranch);
  if (oldCode) await gdb.collection('joinCodes').doc(oldCode).delete();
  if (isMain) await tenantRoot().update({ joinCode: code, legacyJoinOff: true });
  const branchRef = db.collection('branches').doc(targetBranch);
  if ((await branchRef.get()).exists) await branchRef.update({ code });
  await audit(c, 'joincode.rotate', 'restaurant', rid, { branchId: targetBranch, main: isMain });
  return { joinCode: code };
});

/**
 * Manager: let staff whose code + name match the roster in at once, or approve every join by hand (the whole restaurant), and whether
 * the staff have codes (`codes`): each branch has its own answer, and the main branch's is kept on the restaurant.
 */
export const setJoinPolicy = callable<{ autoLink?: boolean; codes?: boolean; branchId?: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  assertAllBranches();
  const branchId = str(r.data.branchId, 60);
  if (branchId && branchId !== DEFAULT_BRANCH.id) {
    if (typeof r.data.codes !== 'boolean') throw new HttpsError('invalid-argument', 'مفيش تغيير.');
    const bRef = db.collection('branches').doc(branchId);
    if (!(await bRef.get()).exists) throw new HttpsError('not-found', 'الفرع مش موجود.');
    await bRef.set({ staffCodes: r.data.codes }, { merge: true });
    await audit(c, 'joinpolicy.update', 'branch', branchId, { codes: r.data.codes });
    return { ok: true };
  }
  // codes = the staff have codes in the restaurant (false: they join with their details and a manager approves them).
  const p: Record<string, boolean> = {};
  if (typeof r.data.autoLink === 'boolean') p.autoLink = r.data.autoLink;
  if (typeof r.data.codes === 'boolean') p.codes = r.data.codes;
  if (!Object.keys(p).length) throw new HttpsError('invalid-argument', 'مفيش تغيير.');
  const batch = db.batch();
  if ('codes' in p) {
    // A branch that never had its own answer was following this one: it keeps what it has now, so the main branch changes only itself.
    const now = (await tenantRoot().get()).get('joinPolicy.codes') !== false;
    if (now !== p.codes) for (const b of (await db.collection('branches').get()).docs) if (b.id !== DEFAULT_BRANCH.id && typeof b.get('staffCodes') !== 'boolean') batch.set(b.ref, { staffCodes: now }, { merge: true });
  }
  batch.set(tenantRoot(), { joinPolicy: p }, { merge: true });
  await batch.commit();
  await audit(c, 'joinpolicy.update', 'restaurant', currentRid()!, p);
  return { ok: true };
});
