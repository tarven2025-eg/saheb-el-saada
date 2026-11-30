/** Monthly KPI computation, locking and audited reopening. */
import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, getSetting, str, req, isMonth, type Caller } from './common';
import { computeKpi, DEFAULT_KPI_CONFIG, validateKpiConfig, type KpiConfig, type KpiInputs, type OfficialExamResult } from '../../shared/kpi';
import { summarizeMonth } from '../../shared/attendance';

export async function gatherInputs(employeeId: string, month: string): Promise<KpiInputs> {
  const [sessions, assessments, days, assignments] = await Promise.all([
    db.collection('examSessions').where('employeeId', '==', employeeId).where('month', '==', month).get(),
    db.collection('practicalAssessments').where('employeeId', '==', employeeId).where('month', '==', month).get(),
    db.collection('attendanceDays').where('employeeId', '==', employeeId).where('month', '==', month).get(),
    db.collection('trainingAssignments').where('employeeId', '==', employeeId).where('month', '==', month).where('kind', '==', 'exam').get(),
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
  const attendance = att.length ? summarizeMonth(att) : null;
  return { exams: exams.filter((e) => e.kind !== 'academy'), academy, practical, attendance };
}

async function computeOne(c: Caller, employeeId: string, month: string, cfg: KpiConfig) {
  const ref = db.collection('monthlyKPI').doc(`${employeeId}_${month}`);
  const prev = await ref.get();
  if (prev.exists && prev.get('locked')) return { employeeId, skipped: 'locked' as const };
  const emp = await db.collection('employees').doc(employeeId).get();
  const inputs = await gatherInputs(employeeId, month);
  const result = computeKpi(inputs, cfg);
  await ref.set({
    employeeId, month, result, employeeName: emp.get('fullName'), positionId: emp.get('positionId'), department: emp.get('department'),
    supervisorId: emp.get('supervisorId') ?? null, inputsSummary: { exams: inputs.exams.length, practical: inputs.practical.length, attendanceDays: inputs.attendance?.scheduledDays ?? 0 },
    configSnapshot: cfg, computedAt: FieldValue.serverTimestamp(), computedBy: c.uid, computedByName: c.name, locked: false,
  }, { merge: true });
  return { employeeId, total: result.total };
}

export const computeMonthlyKpi = callable<{ month: string; employeeId?: string }, { computed: number; skippedLocked: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!isMonth(r.data.month)) throw new HttpsError('invalid-argument', 'الشهر غير صحيح');
  const cfg = await getSetting<KpiConfig>('kpi', DEFAULT_KPI_CONFIG);
  const errs = validateKpiConfig(cfg);
  if (errs.length) throw new HttpsError('failed-precondition', `إعدادات KPI غير صالحة: ${errs.join('، ')}`);
  const ids = r.data.employeeId ? [r.data.employeeId] : (await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get()).docs.filter((d) => d.get('accessRole') !== 'gm').map((d) => d.id);
  let computed = 0, skippedLocked = 0;
  for (const id of ids) {
    const res = await computeOne(c, id, r.data.month, cfg);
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
  const s = await q.get();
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
  await audit(c, 'kpi.reopen', 'monthlyKPI', ref.id, { reason, previousTotal: s.get('result.total') });
  return { ok: true };
});
