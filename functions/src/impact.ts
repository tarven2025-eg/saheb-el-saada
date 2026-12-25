import { createHash, randomBytes } from 'node:crypto';
import { callable, callerOf, db, gdb, tenantRoot, currentRid, getEmployee, isMonth, audit, FieldValue, HttpsError, str, today, assertRate, branchOfData, callerBranch } from './common';
import { tenantMenu } from './menu';
import { brandFor } from './brand';
import { prevMonths } from '../../shared/dates';
import { familyOfPosition } from '../../shared/roles';
import { withFloor, practicalBySkill, skillMap, skillsForFamily, type SkillStats } from '../../shared/skills';
import { onboardingStatus } from '../../shared/onboarding';
import { STAGES } from '../../shared/skills';
import { DEFAULT_BRANCH } from '../../shared/roles';
import { branchDocId } from '../../shared/branchScope';

/* ───────────── Training ↔ operations ───────────── */

const num = (v: unknown, max = 1e7) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v) : null);

/** The manager types the month's real operations numbers (from his POS / complaints book), each branch its own. */
export const saveOpsMetrics = callable<{ month: string; orders?: number; orderErrors?: number; complaints?: number; note?: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!isMonth(r.data.month)) throw new HttpsError('invalid-argument', 'الشهر غلط.');
  const doc = { month: r.data.month, orders: num(r.data.orders), orderErrors: num(r.data.orderErrors), complaints: num(r.data.complaints), note: str(r.data.note, 300) || null };
  if (doc.orders != null && doc.orderErrors != null && doc.orderErrors > doc.orders) throw new HttpsError('invalid-argument', 'الأخطاء أكتر من الطلبات؟ راجع الأرقام.');
  const branchId = callerBranch() ?? DEFAULT_BRANCH.id;
  const ref = db.collection('opsMetrics').doc(branchDocId(r.data.month, branchId));
  await ref.set({ ...doc, branchId, updatedBy: c.eid, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  await audit(c, 'ops.save', 'opsMetrics', ref.id, doc);
  return { ok: true };
});

export interface ImpactRow { month: string; trainees: number; trainingDays: number; accuracy: number | null; orders: number | null; orderErrors: number | null; complaints: number | null; errorRate: number | null; note: string | null }

/** Last 6 months side by side: training (server data) next to the numbers the manager entered (the branch on screen, or all of them together). */
export const getImpact = callable<Record<string, never>, { rows: ImpactRow[]; staff: number }>(async (r) => {
  callerOf(r, 'manager');
  const months = prevMonths(today().slice(0, 7), 6).sort();
  const [stats, ops, emps] = await Promise.all([
    db.collection('dailyStats').where('month', 'in', months).get(),
    db.collection('opsMetrics').get(),
    db.collection('employees').where('status', '==', 'active').get(),
  ]);
  const here = callerBranch();
  const typed = ops.docs.map((d) => ({ month: d.id.slice(0, 7), ...d.data() }) as { month: string; branchId?: string; orders?: number | null; orderErrors?: number | null; complaints?: number | null; note?: string | null })
    .filter((x) => !here || branchOfData(x) === here);
  const sum = (m: string, k: 'orders' | 'orderErrors' | 'complaints') => {
    const v = typed.filter((x) => x.month === m).map((x) => x[k]).filter((x): x is number => typeof x === 'number');
    return v.length ? v.reduce((a, b) => a + b, 0) : null;
  };
  const rows = months.map((m): ImpactRow => {
    const s = stats.docs.filter((d) => d.get('month') === m);
    const correct = s.reduce((a, d) => a + ((d.get('correct') as number) ?? 0), 0);
    const total = s.reduce((a, d) => a + ((d.get('total') as number) ?? 0), 0);
    const orders = sum(m, 'orders'), orderErrors = sum(m, 'orderErrors');
    return {
      month: m, trainees: s.length, trainingDays: s.reduce((a, d) => a + ((d.get('days') as number) ?? 0), 0),
      accuracy: total ? Math.round((correct / total) * 100) : null,
      orders, orderErrors, complaints: sum(m, 'complaints'),
      errorRate: orders && orderErrors != null ? Math.round((orderErrors / orders) * 10000) / 100 : null,
      note: typed.filter((x) => x.month === m && x.note).map((x) => x.note).join(' — ') || null,
    };
  });
  return { rows, staff: emps.size };
});

/* ───────────── Setup in 10 minutes ───────────── */

export interface SetupStep { id: string; titleAr: string; done: boolean; link: string; hint: string }

/** What is left to get the restaurant running, computed from its real data. */
export const getSetupProgress = callable<Record<string, never>, { steps: SetupStep[] }>(async (r) => {
  callerOf(r, 'manager');
  const here = callerBranch(); // one branch on screen: its own staff, training and attendance
  const [root, menu, emps, drill, att] = await Promise.all([
    tenantRoot().get(),
    tenantMenu(),
    db.collection('employees').get(),
    (here ? db.collection('dailyDrills').where('branchId', '==', here) : db.collection('dailyDrills')).where('status', '==', 'done').limit(1).get(),
    (here ? db.collection('attendanceDays').where('branchId', '==', here) : db.collection('attendanceUploads')).limit(1).get(),
  ]);
  const staff = emps.docs.filter((d) => !['gm', 'manager'].includes(d.get('accessRole')));
  const steps: SetupStep[] = [
    { id: 'info', titleAr: 'بيانات المطعم', done: !!root.get('name'), link: '/setup', hint: 'الاسم والتليفون والعنوان' },
    { id: 'menu', titleAr: 'المنيو بتاعك', done: menu.items.length > 0, link: '/setup', hint: 'ارفع صورة أو PDF المنيو والموقع يعمل الأسئلة لوحده' },
    { id: 'staff', titleAr: 'ضيف الموظفين', done: staff.length >= 1, link: '/employees', hint: 'واحد واحد أو من شيت إكسيل' },
    { id: 'join', titleAr: 'الموظفين يدخلوا', done: staff.some((d) => !!d.get('uid')), link: '/setup', hint: 'ابعتلهم لينك الانضمام على الواتساب' },
    { id: 'super', titleAr: 'حدد مشرف لكل موظف', done: staff.length > 0 && staff.every((d) => !!d.get('supervisorId')), link: '/employees', hint: 'المشرف هو اللي بيأكد التحديات ويقيّم عملي' },
    { id: 'drill', titleAr: 'أول تدريب يومي يخلص', done: !drill.empty, link: '/manager', hint: 'بيحصل لوحده لما أول موظف يدخل' },
    { id: 'attendance', titleAr: 'ارفع شيت الحضور', done: !att.empty, link: '/attendance', hint: 'ملف الإكسيل بتاع الشهر' },
  ];
  return { steps };
});

/* ───────────── Shareable certificate ───────────── */

/** The employee publishes his "ready for the floor" certificate (only if the server says he earned it). */
export const issueCertificate = callable<Record<string, never>, { code: string }>(async (r) => {
  const c = callerOf(r, 'staff');
  const emp = (await getEmployee(c.eid)) as unknown as { fullName: string; positionId: string; branchId?: string; employmentDate?: string | null; certificateCode?: string };
  if (emp.certificateCode) return { code: emp.certificateCode };
  const [sk, pa, totals, fc, brand] = await Promise.all([
    db.collection('skillStats').doc(c.eid).get(),
    db.collection('practicalAssessments').where('employeeId', '==', c.eid).get(),
    db.collection('dailyTotals').doc(c.eid).get(),
    db.collection('floorChallenges').where('employeeId', '==', c.eid).get(),
    brandFor(emp.branchId),
  ]);
  const assessments = pa.docs.map((d) => d.data() as Parameters<typeof practicalBySkill>[0][number]).filter((a) => a.status !== 'voided');
  const o = onboardingStatus({
    start: emp.employmentDate ?? null, today: today(),
    days: (totals.get('days') as number) ?? 0, correct: (totals.get('correct') as number) ?? 0, total: (totals.get('total') as number) ?? 0,
    practical: assessments.length, floorConfirmed: fc.docs.filter((d) => d.get('status') === 'confirmed').length,
  });
  if (!o.certified) throw new HttpsError('failed-precondition', 'الشهادة لسه مقفولة — كمّل الخطوات الأول.');
  const rows = skillMap(sk.get('skills') as SkillStats | undefined, withFloor(practicalBySkill(assessments), sk.get('floor') as Record<string, number> | undefined), skillsForFamily(familyOfPosition(emp.positionId), emp.positionId));
  const code = randomBytes(6).toString('base64url');
  const cert = {
    name: emp.fullName, restaurant: brand.name, issued: today(),
    days: (totals.get('days') as number) ?? 0, accuracy: o.accuracy,
    skills: rows.filter((x) => ['mastered', 'applies', 'understands'].includes(x.stage)).map((x) => `${x.labelAr} (${STAGES[x.stage].ar})`),
    rid: currentRid(), eidHash: createHash('sha256').update(String(c.eid)).digest('hex').slice(0, 16), revoked: false,
  };
  await gdb.collection('certificates').doc(code).set({ ...cert, createdAt: FieldValue.serverTimestamp() });
  await db.collection('employees').doc(c.eid).update({ certificateCode: code });
  await audit(c, 'certificate.issue', 'certificate', code);
  return { code };
});

/** Public check of a certificate link (no sign-in). Shows only what is printed on the certificate. */
export const getCertificate = callable<{ code: string }, { name: string; restaurant: string; issued: string; days: number; accuracy: number | null; skills: string[] }>(async (r) => {
  assertRate(r, 'getCertificate', 30, 60_000);
  const code = str(r.data?.code, 20);
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(code)) throw new HttpsError('not-found', 'الشهادة مش موجودة.');
  const d = await gdb.collection('certificates').doc(code).get();
  if (!d.exists || d.get('revoked')) throw new HttpsError('not-found', 'الشهادة مش موجودة.');
  return { name: d.get('name'), restaurant: d.get('restaurant'), issued: d.get('issued'), days: d.get('days'), accuracy: d.get('accuracy') ?? null, skills: d.get('skills') ?? [] };
}, { always: true });
