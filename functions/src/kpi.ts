/** Monthly KPI computation, locking and audited reopening. */
import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, getSetting, str, req, isMonth, type Caller, scheduled, currentRid, assertInCallerBranch, inCallerBranch, callerBranch, branchOfData } from './common';
import { computeKpi, computeTrackKpi, withKpiDefaults, validateKpiConfig, type KpiConfig, type KpiInputs, type OfficialExamResult, type TrackInputs } from '../../shared/kpi';
import { isTrainingOnly, isSaadaRules } from '../../shared/roles';
import { sectionOf, trackOf, needsSection, type SectionId } from '../../shared/sections';
import { summarizeMonth } from '../../shared/attendance';
import { localDate, monthKey, monthDays, dayInMonth, prevMonthKey } from '../../shared/dates';
import { expectedTrainingDays } from '../../shared/daily';
import { addDays } from '../../shared/srs';
import { expectedMissionWeeks } from '../../shared/mission';
import { profilesOfTeam } from './profile';
import { kpiOn } from '../../shared/profile';

export async function gatherInputs(employeeId: string, month: string, cfg: KpiConfig): Promise<KpiInputs> {
  const [sessions, assessments, days, assignments, manual, daily, ratings] = await Promise.all([
    db.collection('examSessions').where('employeeId', '==', employeeId).where('month', '==', month).get(),
    db.collection('practicalAssessments').where('employeeId', '==', employeeId).where('month', '==', month).get(),
    db.collection('attendanceDays').where('employeeId', '==', employeeId).where('month', '==', month).get(),
    db.collection('trainingAssignments').where('employeeId', '==', employeeId).where('month', '==', month).where('kind', '==', 'exam').get(),
    db.collection('practicalScores').doc(`${employeeId}_${month}`).get(),
    db.collection('dailyStats').doc(`${employeeId}_${month}`).get(),
    db.collection('dailyRatings').where('employeeId', '==', employeeId).where('month', '==', month).get(),
  ]);
  const official = sessions.docs.filter((d) => d.get('mode') === 'official' && d.get('status') === 'graded');
  const exams: OfficialExamResult[] = official.map((d) => ({
    sessionId: d.id, kind: d.get('source') === 'paper' && d.get('kind') === 'monthly' ? 'paper' : d.get('kind'),
    percent: d.get('result.percent') ?? 0, menuCorrect: d.get('result.menuCorrect') ?? 0, menuTotal: d.get('result.menuTotal') ?? 0,
    submittedAt: String(d.get('submittedAtMs') ?? ''),
  }));
  // Academy: assigned academy exams this month; FIRST official attempt per template.
  const assignedTemplates = assignments.docs.map((d) => d.get('refId') as string);
  const academySessions = official.filter((d) => d.get('kind') === 'academy').sort((a, b) => (a.get('submittedAtMs') ?? 0) - (b.get('submittedAtMs') ?? 0));
  const firstByTpl = new Map<string, { percent: number; id: string }>();
  for (const s of academySessions) if (!firstByTpl.has(s.get('templateId'))) firstByTpl.set(s.get('templateId'), { percent: s.get('result.percent'), id: s.id });
  const academy = {
    assignedModuleIds: Array.from(new Set(assignedTemplates)),
    results: Array.from(new Set(assignedTemplates)).filter((t) => firstByTpl.has(t)).map((t) => ({ moduleId: t, firstAttemptPercent: firstByTpl.get(t)!.percent, sessionId: firstByTpl.get(t)!.id })),
  };
  const practical = assessments.docs.filter((d) => d.get('status') === 'submitted' && d.get('percent') != null).map((d) => ({
    id: d.id, percent: d.get('percent'), byCategory: d.get('byCategory') ?? {}, countsTowardKpi: d.get('countsTowardKpi') !== false, type: d.get('type'),
  }));
  const att = days.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
  const attendance = att.length ? summarizeMonth(att, cfg.attendance.monthlyOffDays) : null;
  // Days he was expected to train = days he actually worked (or, without attendance, working days so far).
  const dim = monthDays(month).length;
  const t = localDate();
  const elapsed = month < monthKey(t) ? dim : month === monthKey(t) ? dayInMonth(t).index : 0;
  const expectedDays = attendance ? attendance.presentDays : expectedTrainingDays(elapsed, dim, cfg.attendance.monthlyOffDays);
  const dailyIn = { days: (daily.get('days') as number) ?? 0, correct: (daily.get('correct') as number) ?? 0, total: (daily.get('total') as number) ?? 0, expectedDays, ids: ((daily.get('dayIds') as string[]) ?? []).slice(-40) };
  let missions: KpiInputs['missions'] = null;
  if (cfg.theoreticalSource === 'daily' && cfg.daily.mission > 0) {
    const weeks = expectedMissionWeeks(month, t);
    const docs = weeks.length ? await db.getAll(...weeks.map((w) => db.collection('missions').doc(`${employeeId}_${w}`))) : [];
    missions = weeks.map((w, i) => ({ week: w, best: (docs[i].get('best') as number | null) ?? null, id: docs[i].id }));
  }
  const manualPractical = manual.exists ? { id: manual.id, score: manual.get('score') as number, maxPoints: manual.get('maxPoints') as number, note: manual.get('note') ?? '' } : null;
  const rp = ratings.docs.map((d) => ({ id: d.id, p: Number(d.get('percent')) })).filter((x) => Number.isFinite(x.p));
  const dailyPractical = rp.length ? { percent: rp.reduce((s, x) => s + x.p, 0) / rp.length, count: rp.length, ids: rp.map((x) => x.id) } : null;
  return { exams: exams.filter((e) => e.kind !== 'academy'), academy, practical, attendance, manualPractical, dailyPractical, daily: dailyIn, missions };
}

/** Section tracks (bar / kitchen / feteer, shisha) run for Saada's rules (Saada + the demo restaurant). */
export const tracksOn = () => isSaadaRules(currentRid());

/** Inputs of the section tracks: attendance, the section manager's ratings, the surprise inspections of that section in his own branch. */
export async function gatherTrackInputs(employeeId: string, month: string, section: SectionId, cfg: KpiConfig, branch: string): Promise<TrackInputs> {
  const [days, ratings, inspections] = await Promise.all([
    db.collection('attendanceDays').where('employeeId', '==', employeeId).where('month', '==', month).get(),
    db.collection('sectionRatings').where('employeeId', '==', employeeId).where('month', '==', month).get(),
    db.collection('sectionInspections').where('section', '==', section).where('month', '==', month).get(),
  ]);
  const att = days.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
  return {
    attendance: att.length ? summarizeMonth(att, cfg.attendance.monthlyOffDays) : null,
    // Only ratings given while he was in this section count.
    ratings: ratings.docs.filter((d) => d.get('section') === section).map((d) => ({ id: d.id, percent: Number(d.get('percent')), kind: d.get('kind') === 'daily' ? 'daily' as const : 'monthly' as const })),
    inspections: inspections.docs.filter((d) => !d.get('voided') && branchOfData(d.data()) === branch).map((d) => ({ id: d.id, percent: Number(d.get('percent')), date: String(d.get('date')) })),
  };
}

export async function computeOne(c: Caller, employeeId: string, month: string, cfg: KpiConfig) {
  const ref = db.collection('monthlyKPI').doc(`${employeeId}_${month}`);
  const prev = await ref.get();
  if (prev.exists && prev.get('locked')) return { employeeId, skipped: 'locked' as const };
  const emp = await db.collection('employees').doc(employeeId).get();
  assertInCallerBranch(emp.id, emp.data());
  if (isTrainingOnly(emp.get('positionId'), currentRid())) return { employeeId, skipped: 'training_only' as const };
  const data = emp.data() ?? {};
  const on = tracksOn();
  const section = on ? sectionOf(data) : null;
  const track = on ? trackOf(section) : 'standard';
  if (on && needsSection(data)) {
    // A steward nobody placed in a section yet: no score until management places him (never a silent wrong score).
    // An older score stays visible but is marked, and pay treats it as "not computed yet".
    if (prev.exists) await ref.set({ track: 'no_section', section: null, computedAt: FieldValue.serverTimestamp(), computedBy: c.uid, computedByName: c.name }, { merge: true });
    return { employeeId, skipped: 'no_section' as const };
  }
  let result, inputsSummary;
  if (track !== 'standard') {
    const ti = await gatherTrackInputs(employeeId, month, section!, cfg, branchOfData(data));
    result = computeTrackKpi(track, ti, cfg);
    inputsSummary = { exams: 0, practical: ti.ratings.length, inspections: ti.inspections.length, attendanceDays: ti.attendance?.scheduledDays ?? 0 };
  } else {
    const inputs = await gatherInputs(employeeId, month, cfg);
    result = computeKpi(inputs, cfg);
    inputsSummary = { exams: inputs.exams.length, practical: inputs.practical.length, attendanceDays: inputs.attendance?.scheduledDays ?? 0 };
  }
  await ref.set({
    employeeId, month, result, track, section, employeeName: emp.get('fullName'), positionId: emp.get('positionId'), department: emp.get('department'),
    supervisorId: emp.get('supervisorId') ?? null, inputsSummary,
    configSnapshot: cfg, computedAt: FieldValue.serverTimestamp(), computedBy: c.uid, computedByName: c.name, locked: false,
  }, { merge: true });
  return { employeeId, total: result.total };
}

/** Everyone who can have a monthly score: working staff, without the management and the training-only jobs. */
const kpiStaff = async () => (await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get()).docs.filter((d) => !['gm', 'manager'].includes(d.get('accessRole')) && !isTrainingOnly(d.get('positionId'), currentRid()));
/** A restaurant, or a branch, that works without a KPI (ظبّط إيفرا على مطعمك → «من غير تقييم») has nothing to compute. */
async function withKpi<T extends FirebaseFirestore.DocumentSnapshot>(staff: T[]): Promise<T[]> {
  const profile = profilesOfTeam();
  const out: T[] = [];
  for (const e of staff) if (kpiOn(await profile(e.data()))) out.push(e);
  return out;
}

export const computeMonthlyKpi = callable<{ month: string; employeeId?: string }, { computed: number; skippedLocked: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!isMonth(r.data.month)) throw new HttpsError('invalid-argument', 'الشهر غير صحيح');
  const cfg = withKpiDefaults(await getSetting<Partial<KpiConfig>>('kpi', {}));
  const errs = validateKpiConfig(cfg);
  if (errs.length) throw new HttpsError('failed-precondition', `إعدادات KPI غير صالحة: ${errs.join('، ')}`);
  const people = r.data.employeeId ? [await db.collection('employees').doc(r.data.employeeId).get()] : (await kpiStaff()).filter((e) => inCallerBranch(e.id, e.data()));
  const scored = await withKpi(people);
  if (people.length && !scored.length) throw new HttpsError('failed-precondition', 'مطعمك شغال من غير KPI — تقدر تغيّر ده من الإعدادات › مطعمي.');
  let computed = 0, skippedLocked = 0;
  for (const e of scored) {
    const res = await computeOne(c, e.id, r.data.month, cfg);
    if ('skipped' in res) skippedLocked++;
    else computed++;
  }
  await audit(c, 'kpi.compute', 'monthlyKPI', r.data.month, { computed, skippedLocked, employeeId: r.data.employeeId ?? 'all' });
  return { computed, skippedLocked };
});

export const lockMonthlyKpi = callable<{ month: string; employeeId?: string }, { locked: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!isMonth(r.data.month)) throw new HttpsError('invalid-argument', 'الشهر غير صحيح');
  let q = db.collection('monthlyKPI').where('month', '==', r.data.month);
  if (r.data.employeeId) q = q.where('employeeId', '==', r.data.employeeId);
  const s = { docs: (await q.get()).docs.filter((d) => inCallerBranch(String(d.get('employeeId')), d.data())) };
  if (r.data.employeeId && !s.docs.length && callerBranch()) throw new HttpsError('permission-denied', 'الموظف ده في فرع تاني — مش من صلاحياتك.');
  const batch = db.batch();
  let locked = 0;
  for (const d of s.docs) if (!d.get('locked')) { batch.update(d.ref, { locked: true, lockedBy: c.uid, lockedByName: c.name, lockedAt: FieldValue.serverTimestamp() }); locked++; }
  await batch.commit();
  await audit(c, 'kpi.lock', 'monthlyKPI', r.data.month, { locked, employeeId: r.data.employeeId ?? 'all' });
  for (const d of s.docs) {
    const e = await db.collection('employees').doc(d.get('employeeId')).get();
    await notify(e.get('uid'), 'نتيجة الشهر معتمدة', `تم اعتماد تقييم شهر ${r.data.month}.`, '/profile', 'kpi');
  }
  return { locked };
});

export const reopenMonthlyKpi = callable<{ month: string; employeeId: string; reason: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'gm');
  const reason = req(str(r.data.reason, 1000), 'سبب إعادة الفتح مطلوب');
  const ref = db.collection('monthlyKPI').doc(`${req(r.data.employeeId, '')}_${r.data.month}`);
  const s = await ref.get();
  if (!s.exists || !s.get('locked')) throw new HttpsError('failed-precondition', 'السجل غير مقفل.');
  await ref.update({ locked: false, reopenHistory: FieldValue.arrayUnion({ by: c.name, byUid: c.uid, at: new Date().toISOString(), reason, previousTotal: s.get('result.total') }) });
  await audit(c, 'kpi.reopen', 'monthlyKPI', ref.id, { employeeId: r.data.employeeId, reason, previousTotal: s.get('result.total') });
  return { ok: true };
});

/** The practical 50% is evaluated outside the system; managers type the score here. */
export const setPracticalScore = callable<{ employeeId: string; month: string; score: number | null; note?: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!isMonth(r.data.month)) throw new HttpsError('invalid-argument', 'الشهر غير صحيح');
  const emp = await db.collection('employees').doc(req(r.data.employeeId, 'الموظف مطلوب')).get();
  if (!emp.exists) throw new HttpsError('not-found', 'الموظف غير موجود');
  assertInCallerBranch(emp.id, emp.data());
  if (emp.id === c.eid) throw new HttpsError('permission-denied', 'لا يمكنك إدخال درجتك بنفسك.');
  const kpi = await db.collection('monthlyKPI').doc(`${emp.id}_${r.data.month}`).get();
  if (kpi.exists && kpi.get('locked')) throw new HttpsError('failed-precondition', 'سجل الشهر مقفل.');
  const cfg = withKpiDefaults(await getSetting<Partial<KpiConfig>>('kpi', {}));
  const ref = db.collection('practicalScores').doc(`${emp.id}_${r.data.month}`);
  const before = (await ref.get()).data() ?? null;
  if (r.data.score === null || (r.data.score as unknown) === '') {
    await ref.delete();
  } else {
    const score = Number(r.data.score);
    if (!(score >= 0 && score <= cfg.practicalPoints)) throw new HttpsError('invalid-argument', `الدرجة يجب أن تكون بين 0 و ${cfg.practicalPoints}`);
    await ref.set({ employeeId: emp.id, employeeName: emp.get('fullName'), supervisorId: emp.get('supervisorId') ?? null, month: r.data.month, score: Math.round(score * 10) / 10, maxPoints: cfg.practicalPoints, note: str(r.data.note, 500), enteredBy: c.uid, enteredByName: c.name, updatedAt: FieldValue.serverTimestamp() });
  }
  await audit(c, 'kpi.practical_score', 'practicalScore', ref.id, { employeeId: emp.id, before, score: r.data.score });
  // KPI updates by itself as soon as the practical score changes.
  if (cfg.practicalSource === 'manual' && !validateKpiConfig(cfg).length) await computeOne(c, emp.id, r.data.month, cfg);
  return { ok: true };
});

const systemCaller = (): Caller => ({ uid: 'system', email: '', role: 'gm', eid: 'system', name: 'النظام (تلقائي)', rid: currentRid() ?? '' });

/** Recompute (unlocked) KPI for these months, e.g. after the pay-month start day changes. */
export async function recomputeMonths(months: string[]) {
  for (const m of months) await computeAll(m);
}

async function computeAll(month: string) {
  const cfg = withKpiDefaults(await getSetting<Partial<KpiConfig>>('kpi', {}));
  if (validateKpiConfig(cfg).length) return 0;
  let n = 0;
  for (const e of await withKpi(await kpiStaff())) { const r = await computeOne(systemCaller(), e.id, month, cfg); if (!('skipped' in r)) n++; }
  return n;
}

/** KPI computes itself every morning (after the attendance day closes) — no button needed. */
export const autoComputeKpi = scheduled({ schedule: '0 7 * * *', timeZone: 'Africa/Cairo' }, async () => {
  const today = localDate();
  const months = [monthKey(today)];
  // First days of a new month: keep finishing last month too (until the manager locks it).
  if (dayInMonth(today).index <= 5) months.push(prevMonthKey(months[0]));
  for (const m of months) {
    const n = await computeAll(m);
    if (n) await audit('system', 'kpi.auto_compute', 'monthlyKPI', m, { computed: n });
  }
});
