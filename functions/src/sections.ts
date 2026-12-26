/**
 * Sections (أقسام): section managers, their ratings, surprise inspections and the inspection plan.
 * See shared/sections.ts for the rules. Everything is checked here on the server:
 * a section manager only ever sees and acts on the people of his own section.
 */
import { randomInt } from 'node:crypto';
import type { DocumentSnapshot, DocumentData } from 'firebase-admin/firestore';
import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, notifyRole, tellEmployee, str, isDate, isMonth, today, getSetting, scheduled, currentRid, type Caller, assertInCallerBranch, assertRecordInBranch, assertAllBranches, branchOfData, callerBranch, contentBranch, stayInOwnBranch } from './common';
import { atLeast, positionById, isSaadaRules } from '../../shared/roles';
import {
  SECTIONS, MANAGED_SECTIONS, managerDuties, INSPECTED_SECTIONS, SECTION_RATING_CRITERIA, INSPECTION_CRITERIA,
  isSectionId, sectionOf, sectionJobs, isPowerJob, trackOf, isStewardWork, needsSection, scorePercent, cleanScores, planInspections, penaltySectionOf, type SectionId,
} from '../../shared/sections';
import { monthKey, monthDays } from '../../shared/dates';
import { addDays } from '../../shared/srs';
import { withKpiDefaults, validateKpiConfig, type KpiConfig } from '../../shared/kpi';
import { computeOne, tracksOn } from './kpi';
import { profileOf } from './profile';
import { kpiOn } from '../../shared/profile';
import { payOf, rateFor, type PayDoc } from '../../shared/pay';

const ACTIVE = ['active', 'invited', 'unlinked'];

export interface Scope { c: Caller; all: boolean; section: SectionId | null }

/** Management sees every section; a section manager only his own, in his own branch. Anyone else is refused. */
export async function sectionScope(r: Parameters<typeof callerOf>[0]): Promise<Scope> {
  const c = callerOf(r);
  if (atLeast(c.role, 'manager')) return { c, all: true, section: null };
  const me = c.eid ? await db.collection('employees').doc(c.eid).get() : null;
  const ms = me?.get('managesSection');
  if (me?.exists && ACTIVE.includes(me.get('status')) && isSectionId(ms)) { await stayInOwnBranch(c); return { c, all: false, section: ms }; }
  throw new HttpsError('permission-denied', 'الصفحة دي لمديرين الأقسام والإدارة بس.');
}

/**
 * Who may give penalties in one section only: a section manager (his section), or — where sections are on — a
 * supervisor (his own section, usually the floor). Anyone else is refused.
 */
export async function penaltyScope(r: Parameters<typeof callerOf>[0]): Promise<Scope> {
  try { return await sectionScope(r); } catch (e) {
    const c = callerOf(r);
    const me = c.eid && isSaadaRules(currentRid()) ? await db.collection('employees').doc(c.eid).get() : null;
    const s = me?.exists && ACTIVE.includes(me.get('status')) ? penaltySectionOf({ ...me.data(), accessRole: c.role }) : null;
    if (s) { await stayInOwnBranch(c); return { c, all: false, section: s }; }
    throw e;
  }
}

/** Why this caller can't act on this employee (null = he can). */
export function refuseOn(s: Scope, emp: DocumentSnapshot): string | null {
  if (!emp.exists) return 'الموظف غير موجود';
  if (emp.id === s.c.eid) return 'متقدرش تعمل ده على نفسك.';
  if (!ACTIVE.includes(emp.get('status'))) return 'الموظف ده مش شغال حاليًا.';
  const role = emp.get('accessRole');
  if (role === 'gm' || (role === 'manager' && s.c.role !== 'gm')) return 'ده من الإدارة — الإدارة العليا بس.';
  if (s.all) return null;
  if (sectionOf(emp.data() ?? {}) !== s.section) return `الموظف ده مش من قسم ${SECTIONS[s.section!].ar}.`;
  if (isSectionId(emp.get('managesSection'))) return 'ده مدير قسم زيك — تقييمه وجزاه من الإدارة.';
  return null;
}

async function activeEmployees() {
  return (await db.collection('employees').where('status', 'in', ACTIVE).get()).docs.filter((d) => d.get('accessRole') !== 'gm');
}
const membersOf = (all: DocumentSnapshot[], section: SectionId) => all.filter((d) => sectionOf(d.data() ?? {}) === section && d.get('accessRole') !== 'manager');
/** Everyone in one branch: an inspection of its kitchen says nothing about another branch's kitchen. */
const peopleOf = async (branch: string) => (await activeEmployees()).filter((d) => branchOfData(d.data()) === branch);

const kpiCfg = async () => withKpiDefaults(await getSetting<Partial<KpiConfig>>('kpi', {}));
async function recompute(c: Caller, ids: string[], month: string) {
  const cfg = await kpiCfg();
  if (validateKpiConfig(cfg).length) return 0;
  let n = 0;
  for (const id of ids) { const r = await computeOne(c, id, month, cfg).catch(() => null); if (r && !('skipped' in r)) n++; }
  return n;
}
const okDate = (d: unknown) => {
  const t = today();
  const date = isDate(d) ? (d as string) : t;
  if (date > t || date < addDays(t, -1)) throw new HttpsError('invalid-argument', 'التقييم بيبقى للنهارده أو امبارح بس.');
  return date;
};
const posAr = (d: DocumentSnapshot) => positionById(d.get('positionId'))?.titleAr ?? '';
async function lockedMonth(empId: string, month: string) {
  const k = await db.collection('monthlyKPI').doc(`${empId}_${month}`).get();
  return k.exists && !!k.get('locked');
}

/* ───────── The section page (section manager: his section; management: any section) ───────── */

export const sectionBoard = callable<{ section?: string; date?: string }, unknown>(async (r) => {
  const s = await sectionScope(r);
  const section: SectionId = s.all ? (isSectionId(r.data.section) ? r.data.section : 'bar') : s.section!;
  const date = okDate(r.data.date);
  const month = monthKey(date);
  const all = await activeEmployees();
  const members = membersOf(all, section).filter((d) => d.id !== s.c.eid);
  const [ratings, inspections] = await Promise.all([
    db.collection('sectionRatings').where('month', '==', month).get(),
    db.collection('sectionInspections').where('section', '==', section).where('month', '==', month).get(),
  ]);
  const byEmp = new Map<string, DocumentData[]>();
  for (const d of ratings.docs) { const k = d.get('employeeId'); byEmp.set(k, [...(byEmp.get(k) ?? []), d.data()]); }
  const rated = (id: string, steward: boolean) => {
    const xs = byEmp.get(id) ?? [];
    const cur = steward ? xs.find((x) => x.kind === 'daily' && x.date === date) : xs.find((x) => x.kind === 'monthly');
    const n = xs.length;
    const avg = n ? Math.round((xs.reduce((a, x) => a + Number(x.percent), 0) / n) * 10) / 10 : null;
    return { current: cur ? { scores: cur.scores, percent: cur.percent, note: cur.note ?? '', byName: cur.byName } : null, count: n, avg };
  };
  const managers = all.filter((d) => d.get('managesSection') === section).map((d) => ({ id: d.id, name: d.get('fullName'), linked: !!d.get('uid') }));
  return {
    section, date, month, all: s.all,
    sections: s.all ? (Object.keys(SECTIONS) as SectionId[]).map((id) => ({ id, ar: SECTIONS[id].ar })) : [{ id: section, ar: SECTIONS[section].ar }],
    track: tracksOn() ? trackOf(section) : 'standard',
    managers,
    jobs: sectionJobs(section, currentRid(), s.all).map((p) => ({ id: p.id, ar: p.titleAr })),
    members: members.map((d) => {
      const steward = isStewardWork(d.data() ?? {});
      const blocked = refuseOn(s, d) || (!tracksOn() || trackOf(section) === 'standard' ? 'standard' : null);
      return { id: d.id, name: d.get('fullName'), code: d.get('employeeCode') ?? '', position: posAr(d), positionId: d.get('positionId') ?? null, canFixJob: !refuseFix(s, d), steward, isManager: isSectionId(d.get('managesSection')), canAct: !blocked, ...rated(d.id, steward) };
    }).sort((a, b) => Number(a.isManager) - Number(b.isManager) || Number(!!a.current) - Number(!!b.current) || String(a.name).localeCompare(String(b.name), 'ar')),
    inspections: inspections.docs.filter((d) => !d.get('voided')).map((d) => ({ id: d.id, branchId: branchOfData(d.data()), date: d.get('date'), percent: d.get('percent'), issues: d.get('issues') ?? '', byName: d.get('byName') }))
      .sort((a, b) => String(a.date).localeCompare(String(b.date))),
  };
});

/** Why this caller can't correct this employee's job (null = he can). */
function refuseFix(s: Scope, emp: DocumentSnapshot): string | null {
  const no = refuseOn(s, emp);
  if (no) return no;
  if ((emp.get('accessRole') ?? 'staff') !== 'staff' && !s.all) return 'الموظف ده ليه صلاحية إدارية — وظيفته من الإدارة.';
  if (!s.all && isPowerJob(emp.get('positionId'))) return 'الوظيفة دي ليها صلاحيات — تغييرها من الإدارة.';
  return null;
}

/**
 * «صحّح الوظيفة»: somebody is written under the wrong job (a waiter entered as a captain). It is a correction, not a
 * promotion: no certificate, and he stays in the section. Salaries follow the job, so the one he has is pinned to him
 * until management changes it.
 */
export const correctPosition = callable<{ employeeId: string; positionId: string; note?: string }, { ok: true; payKept: boolean }>(async (r) => {
  const s = await sectionScope(r);
  const emp = await db.collection('employees').doc(str(r.data.employeeId, 60)).get();
  if (emp.exists) assertInCallerBranch(emp.id, emp.data());
  const why = refuseFix(s, emp);
  if (why) throw new HttpsError('permission-denied', why);
  const data = emp.data() ?? {};
  const section = sectionOf(data);
  if (!section) throw new HttpsError('failed-precondition', 'الموظف ده لسه مالوش قسم — حدّد قسمه الأول.');
  const to = sectionJobs(section, currentRid(), s.all).find((p) => p.id === r.data.positionId);
  if (!to) throw new HttpsError('invalid-argument', `اختار وظيفة من قسم ${SECTIONS[section].ar}.`);
  const from = String(data.positionId ?? '');
  if (from === to.id) throw new HttpsError('failed-precondition', 'دي وظيفته المسجلة أصلًا.');
  const patch: Record<string, unknown> = { positionId: to.id, department: to.department, family: to.family };
  if (sectionOf({ ...data, ...patch }) !== section) patch.section = section;
  if (data.promotionOpen) patch.promotionOpen = FieldValue.delete(); // an open exam was for the job he was wrongly in

  const payRef = db.collection('systemSettings').doc('pay');
  const cfg = payOf((await payRef.get()).data() as PayDoc | undefined, branchOfData(data), isSaadaRules(currentRid()));
  const was = rateFor(cfg, emp.id, from), then = rateFor(cfg, emp.id, to.id);
  const payKept = !!was && (was.base !== then?.base || was.kpiBonus !== then?.kpiBonus);
  if (payKept) await payRef.set({ employeeRates: { [emp.id]: { base: was!.base, kpiBonus: was!.kpiBonus } } }, { merge: true });

  await emp.ref.update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
  const was_ = positionById(from)?.titleAr ?? from, note = str(r.data.note, 200);
  await audit(s.c, 'employee.position_fix', 'employee', emp.id, { from, to: to.id, section, payKept, note });
  await tellEmployee(emp, s.c, 'position_fix', 'وظيفتك اتصحّحت على الموقع ✏️', `كانت «${was_}» وبقت «${to.titleAr}». ده تصحيح للمكتوب، ومرتبك زي ما هو.${note ? ` ملاحظة: ${note}` : ''}`, '/profile');
  if (!s.all) await notifyRole('manager', 'تصحيح وظيفة ✏️', `${s.c.name} (مدير ${SECTIONS[section].ar}) صحّح وظيفة ${data.fullName} من «${was_}» لـ «${to.titleAr}». المرتب متغيّرش.${note ? ` ملاحظة: ${note}` : ''}`, `/employees/${emp.id}`, 'info', branchOfData(data));
  return { ok: true, payKept };
});

export const saveSectionRating = callable<{ employeeId: string; date?: string; scores: Record<string, number>; note?: string }, { percent: number; kind: 'daily' | 'monthly' }>(async (r) => {
  const s = await sectionScope(r);
  if (!tracksOn()) throw new HttpsError('failed-precondition', 'تقييم الأقسام مش مفعّل في المطعم ده.');
  const emp = await db.collection('employees').doc(str(r.data.employeeId, 60)).get();
  if (emp.exists) assertInCallerBranch(emp.id, emp.data());
  const why = refuseOn(s, emp);
  if (why) throw new HttpsError('permission-denied', why);
  const data = emp.data() ?? {};
  const section = sectionOf(data);
  if (!section || trackOf(section) === 'standard') throw new HttpsError('failed-precondition', needsSection(data) ? 'الموظف ده لسه مالوش قسم — الإدارة تحدده الأول.' : 'التقييم ده لأقسام البار والمطبخ والفطير والشيشة بس.');
  const date = okDate(r.data.date);
  const month = monthKey(date);
  const scores = cleanScores(SECTION_RATING_CRITERIA, r.data.scores);
  const percent = scorePercent(SECTION_RATING_CRITERIA, scores);
  if (percent === null) throw new HttpsError('invalid-argument', 'قيّم كل النقط من 1 لـ 5.');
  if (await lockedMonth(emp.id, month)) throw new HttpsError('failed-precondition', 'تقييم الشهر ده اتقفل.');
  const kind: 'daily' | 'monthly' = isStewardWork(data) ? 'daily' : 'monthly';
  const id = kind === 'daily' ? `${emp.id}_${date}` : `${emp.id}_${month}_m`;
  const ref = db.collection('sectionRatings').doc(id);
  const before = (await ref.get()).data() ?? null;
  const note = str(r.data.note, 300);
  await ref.set({ employeeId: emp.id, employeeName: emp.get('fullName'), section, kind, date, month, scores, percent, note, byUid: s.c.uid, byEid: s.c.eid, byName: s.c.name, updatedAt: FieldValue.serverTimestamp() });
  await audit(s.c, 'section.rating', 'sectionRating', id, { employeeId: emp.id, section, kind, percent, before: before ? { percent: before.percent, byName: before.byName } : null });
  const stars = Math.round((1 + (percent / 100) * 4) * 10) / 10;
  await tellEmployee(emp, s.c, 'section_rating', kind === 'daily' ? `تقييمك يوم ${date} ⭐ ${stars} من 5` : `تقييم الشهر من مدير القسم ⭐ ${stars} من 5`, note ? `ملاحظة: ${note}` : kpiOn(await profileOf(emp.data())) ? 'التقييم ده داخل في الـKPI بتاعك.' : 'شكرًا على شغلك — كمّل كده.', '/profile', 'info');
  await recompute(s.c, [emp.id], month);
  return { percent, kind };
});

/* ───────── His team's attendance (section manager: his section; management: any section) ───────── */

/**
 * The attendance of a section's people for one month, read on the server so a section manager sees his own
 * team only (Firestore rules keep attendance to management). Uploading the attendance file stays with whoever
 * the GM named for it; a section manager only sees his team and can fix one day (permission, leave…).
 */
export const sectionAttendance = callable<{ section?: string; month?: string }, unknown>(async (r) => {
  const s = await sectionScope(r);
  const section: SectionId = s.all ? (isSectionId(r.data.section) ? r.data.section : 'floor') : s.section!;
  const month = isMonth(r.data.month) ? r.data.month : monthKey(today());
  const members = membersOf(await activeEmployees(), section).filter((d) => !refuseOn(s, d));
  const ids = members.map((d) => d.id);
  const days: DocumentData[] = [];
  for (let i = 0; i < ids.length; i += 30) {
    const snap = await db.collection('attendanceDays').where('employeeId', 'in', ids.slice(i, i + 30)).where('month', '==', month).get();
    snap.docs.forEach((d) => days.push({ id: d.id, ...d.data() }));
  }
  const byEmp = new Map<string, DocumentData[]>();
  for (const d of days) byEmp.set(d.employeeId, [...(byEmp.get(d.employeeId) ?? []), d]);
  return {
    section, month, all: s.all,
    sections: s.all ? (Object.keys(SECTIONS) as SectionId[]).map((id) => ({ id, ar: SECTIONS[id].ar })) : [{ id: section, ar: SECTIONS[section].ar }],
    members: members.map((d) => ({
      id: d.id, name: d.get('fullName'), code: d.get('employeeCode') ?? '', position: posAr(d),
      days: (byEmp.get(d.id) ?? []).map((x) => ({
        id: x.id, employeeId: d.id, employeeName: d.get('fullName'), date: x.date, status: x.status, firstIn: x.firstIn ?? null,
        lateMinutes: Number(x.lateMinutes ?? 0), excused: !!x.excused, note: x.note ?? null,
      })).sort((a, b) => String(a.date).localeCompare(String(b.date))),
    })).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar')),
  };
});

/* ───────── Surprise inspections (GM / branch manager) ───────── */

export const saveInspection = callable<{ section: string; date?: string; scores: Record<string, number>; issues?: string }, { id: string; percent: number; updated: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!tracksOn()) throw new HttpsError('failed-precondition', 'التشييك على الأقسام مش مفعّل في المطعم ده.');
  const section = r.data.section;
  if (!isSectionId(section) || !INSPECTED_SECTIONS.includes(section)) throw new HttpsError('invalid-argument', 'التشييك على البار أو المطبخ أو الفطير.');
  const date = okDate(r.data.date);
  const month = monthKey(date);
  const scores = cleanScores(INSPECTION_CRITERIA, r.data.scores);
  const percent = scorePercent(INSPECTION_CRITERIA, scores);
  if (percent === null) throw new HttpsError('invalid-argument', 'قيّم كل النقط من 1 لـ 5.');
  const issues = str(r.data.issues, 1000);
  if (percent < 100 && !issues) throw new HttpsError('invalid-argument', 'اكتب الغلطات اللي لقيتها — القسم كله هيشوفها.');
  const branchId = callerBranch() ?? contentBranch(); // the branch on screen; with every branch on screen, the main one
  const all = await peopleOf(branchId);
  const members = membersOf(all, section);
  if (!members.length) throw new HttpsError('failed-precondition', `مفيش موظفين في قسم ${SECTIONS[section].ar} في الفرع ده.`);
  const ref = await db.collection('sectionInspections').add({ section, branchId, date, month, scores, percent, issues, members: members.length, byUid: c.uid, byEid: c.eid, byName: c.name, voided: false, createdAt: FieldValue.serverTimestamp() });
  await audit(c, 'section.inspection', 'sectionInspection', ref.id, { section, branchId, date, percent, members: members.length });
  const updated = await recompute(c, members.map((d) => d.id), month);
  const head = `تشييك مفاجئ على قسم ${SECTIONS[section].ar}: ${percent}%`;
  const body = issues ? `الملاحظات: ${issues.slice(0, 160)}` : 'القسم كله نضيف ومظبوط 👏';
  await Promise.all(members.map((d) => notify(d.get('uid'), head, `${body} — الدرجة دي بتنزل على كل القسم.`, '/profile', 'manager').catch(() => 0)));
  await Promise.all(all.filter((d) => d.get('managesSection') === section).map((d) => notify(d.get('uid'), head, body, '/my-section', 'manager').catch(() => 0)));
  return { id: ref.id, percent, updated };
});

export const voidInspection = callable<{ id: string; reason: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const reason = str(r.data.reason, 500);
  if (!reason) throw new HttpsError('invalid-argument', 'اكتب سبب الإلغاء.');
  const ref = db.collection('sectionInspections').doc(str(r.data.id, 60));
  const s = await ref.get();
  if (!s.exists || s.get('voided')) throw new HttpsError('not-found', 'التشييك ده مش موجود أو اتلغى قبل كده.');
  assertRecordInBranch(s.data());
  await ref.update({ voided: true, voidReason: reason, voidedBy: c.name, voidedAt: FieldValue.serverTimestamp() });
  await audit(c, 'section.inspection_void', 'sectionInspection', ref.id, { reason, section: s.get('section'), branchId: branchOfData(s.data()), percent: s.get('percent') });
  const members = membersOf(await peopleOf(branchOfData(s.data())), s.get('section'));
  await recompute(c, members.map((d) => d.id), s.get('month'));
  return { ok: true };
});

/* ───────── Setup: who is in which section, who manages it ───────── */

export const setEmployeeSection = callable<{ employeeId: string; section: string | null }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ref = db.collection('employees').doc(str(r.data.employeeId, 60));
  const emp = await ref.get();
  if (emp.exists) assertInCallerBranch(emp.id, emp.data());
  if (!emp.exists) throw new HttpsError('not-found', 'الموظف غير موجود');
  const next = r.data.section == null || r.data.section === '' ? null : r.data.section;
  if (next !== null && !isSectionId(next)) throw new HttpsError('invalid-argument', 'القسم غير صحيح.');
  const prev = emp.get('section') ?? null;
  await ref.update({ section: next ?? FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
  const now = sectionOf({ ...emp.data(), section: next });
  await ref.collection('history').add({ type: 'updated', detailsAr: `القسم: ${now ? SECTIONS[now].ar : 'من غير قسم'}`, data: { section: next, prev }, byUid: c.uid, byName: c.name, at: FieldValue.serverTimestamp() });
  await audit(c, 'employee.section', 'employee', emp.id, { section: next, prev });
  await recompute(c, [emp.id], monthKey(today()));
  return { ok: true };
});

export const setSectionManager = callable<{ employeeId: string; section: string | null }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  assertAllBranches();
  const ref = db.collection('employees').doc(str(r.data.employeeId, 60));
  const emp = await ref.get();
  if (emp.exists) assertInCallerBranch(emp.id, emp.data());
  if (!emp.exists || !ACTIVE.includes(emp.get('status'))) throw new HttpsError('not-found', 'الموظف غير موجود أو مش شغال');
  const next = r.data.section == null || r.data.section === '' ? null : r.data.section;
  if (next !== null && (!isSectionId(next) || !MANAGED_SECTIONS.includes(next))) throw new HttpsError('invalid-argument', 'مدير قسم للصالة أو البار أو المطبخ أو الفطير أو الشيشة.');
  if (next && ['gm', 'manager'].includes(emp.get('accessRole'))) throw new HttpsError('failed-precondition', 'ده من الإدارة وبيشوف كل الأقسام أصلًا.');
  const prev = emp.get('managesSection') ?? null;
  await ref.update({ managesSection: next ?? FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
  await ref.collection('history').add({ type: 'updated', detailsAr: next ? `بقى مدير قسم ${SECTIONS[next].ar}` : `اتشال من إدارة قسم ${prev && isSectionId(prev) ? SECTIONS[prev].ar : ''}`, data: { managesSection: next, prev }, byUid: c.uid, byName: c.name, at: FieldValue.serverTimestamp() });
  await audit(c, 'employee.section_manager', 'employee', emp.id, { managesSection: next, prev });
  if (next) await notify(emp.get('uid'), `بقيت مدير قسم ${SECTIONS[next].ar} 🎖️`, `مسؤوليتك: ${managerDuties(next).slice(0, 3).join(' — ')} التفاصيل في صفحة «قسمي».`, '/my-section', 'manager').catch(() => 0);
  return { ok: true };
});

/* ───────── The inspection plan (two hidden random days per section each pay month) ───────── */

async function ensurePlan(month: string) {
  const ref = db.collection('inspectionPlans').doc(month);
  const s = await ref.get();
  if (s.exists) return s.data() as { sections: Record<string, string[]> };
  const plan = { sections: planInspections(monthDays(month), today(), INSPECTED_SECTIONS, () => randomInt(0, 1_000_000) / 1_000_000), month, createdAt: FieldValue.serverTimestamp() };
  await ref.set(plan);
  await audit('system', 'section.inspection_plan', 'inspectionPlan', month, { sections: plan.sections });
  return plan;
}

/** Management overview of every section for the month: managers, people, ratings done, inspections, plan. */
export const sectionsOverview = callable<{ month?: string }, unknown>(async (r) => {
  callerOf(r, 'manager');
  const month = typeof r.data.month === 'string' && /^\d{4}-\d{2}$/.test(r.data.month) ? r.data.month : monthKey(today());
  const all = await activeEmployees();
  const [ratings, inspections, kpis] = await Promise.all([
    db.collection('sectionRatings').where('month', '==', month).get(),
    db.collection('sectionInspections').where('month', '==', month).get(),
    db.collection('monthlyKPI').where('month', '==', month).get(),
  ]);
  const plan = tracksOn() && month === monthKey(today()) ? await ensurePlan(month) : ((await db.collection('inspectionPlans').doc(month).get()).data() as { sections: Record<string, string[]> } | undefined);
  const ratedIds = new Set(ratings.docs.map((d) => d.get('employeeId') as string));
  const kpiBy = new Map(kpis.docs.map((d) => [d.get('employeeId') as string, Number(d.get('result.total'))]));
  const t = today();
  const sections = (Object.keys(SECTIONS) as SectionId[]).map((id) => {
    const m = membersOf(all, id);
    const ins = inspections.docs.filter((d) => d.get('section') === id).map((d) => ({ id: d.id, branchId: branchOfData(d.data()), date: d.get('date'), percent: d.get('percent'), issues: d.get('issues') ?? '', byName: d.get('byName'), voided: !!d.get('voided'), voidReason: d.get('voidReason') ?? '' })).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const live = ins.filter((x) => !x.voided);
    const ks = m.map((d) => kpiBy.get(d.id)).filter((x): x is number => Number.isFinite(x));
    const planned = (plan?.sections?.[id] ?? []).map((d) => ({ date: d, done: live.some((x) => x.date === d), past: d < t, today: d === t }));
    return {
      id, ar: SECTIONS[id].ar, icon: SECTIONS[id].icon, track: tracksOn() ? trackOf(id) : 'standard',
      managers: all.filter((d) => d.get('managesSection') === id).map((d) => ({ id: d.id, name: d.get('fullName'), linked: !!d.get('uid') })),
      members: m.map((d) => ({ id: d.id, branchId: branchOfData(d.data()), name: d.get('fullName'), position: posAr(d), steward: isStewardWork(d.data() ?? {}), rated: ratedIds.has(d.id), kpi: kpiBy.get(d.id) ?? null, manual: isSectionId(d.get('section')) })),
      ratedCount: m.filter((d) => ratedIds.has(d.id)).length,
      avgKpi: ks.length ? Math.round((ks.reduce((a, b) => a + b, 0) / ks.length) * 10) / 10 : null,
      inspections: ins,
      inspectionAvg: live.length ? Math.round((live.reduce((a, x) => a + Number(x.percent), 0) / live.length) * 10) / 10 : null,
      plan: planned,
    };
  });
  const unplaced = all.filter((d) => d.get('accessRole') !== 'manager' && needsSection(d.data() ?? {})).map((d) => ({ id: d.id, name: d.get('fullName'), position: posAr(d) }));
  return { month, today: t, tracksOn: tracksOn(), sections, unplaced, employees: all.filter((d) => d.get('accessRole') !== 'manager').map((d) => ({ id: d.id, name: d.get('fullName'), position: posAr(d), section: sectionOf(d.data() ?? {}), manual: isSectionId(d.get('section')), managesSection: d.get('managesSection') ?? null })) };
});

/** Every morning: make the month's plan, and remind management on a planned inspection day. */
export const inspectionReminders = scheduled({ schedule: '30 11 * * *', timeZone: 'Africa/Cairo' }, async () => {
  if (!tracksOn()) return;
  const t = today();
  const plan = await ensurePlan(monthKey(t));
  const all = await activeEmployees();
  const due = INSPECTED_SECTIONS.filter((s) => (plan.sections?.[s] ?? []).includes(t) && membersOf(all, s).length > 0);
  if (!due.length) return;
  const names = due.map((s) => SECTIONS[s].ar).join(' و');
  await notifyRole('manager', 'النهارده تشييك مفاجئ 🔍', `ميعاد التشييك المفاجئ على قسم ${names}. ادخل شيّك بنفسك من غير ما تبلّغ حد، وسجّل الدرجة من صفحة الأقسام.`, '/sections', 'manager');
  await audit('system', 'section.inspection_reminder', 'inspectionPlan', monthKey(t), { date: t, sections: due });
});
