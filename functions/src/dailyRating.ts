/**
 * Daily floor rating: the supervisor on the floor rates each waiter / captain he watched today.
 * The month's average becomes the practical part of the KPI (unless a manager typed a manual score).
 */
import { callable, callerOf, db, FieldValue, HttpsError, audit, tellEmployee, str, isDate, today, getSetting, type Caller, assertInCallerBranch, stayInOwnBranch } from './common';
import { RATING_CRITERIA, RATED_POSITIONS, ratingPercent, type RatingKey } from '../../shared/dailyRating';
import { monthKey } from '../../shared/dates';
import { addDays } from '../../shared/srs';
import { atLeast, positionById, isTrainingOnly } from '../../shared/roles';
import { withKpiDefaults, validateKpiConfig, type KpiConfig } from '../../shared/kpi';
import { computeOne } from './kpi';
import { assertPro } from './publicConfig';
import { currentRid } from './common';
import { profileOf } from './profile';
import { kpiOn } from '../../shared/profile';

/** Supervisors (by role or by position), each for his own branch, and management. */
async function raterOf(r: Parameters<typeof callerOf>[0]): Promise<Caller> {
  const c = callerOf(r);
  await stayInOwnBranch(c);
  if (atLeast(c.role, 'supervisor')) return c;
  const me = c.eid ? await db.collection('employees').doc(c.eid).get() : null;
  if (me?.exists && (me.get('positionId') === 'supervisor' || (me.get('managesSection') === 'floor' && ['active', 'invited', 'unlinked'].includes(me.get('status'))))) return c;
  throw new HttpsError('permission-denied', 'التقييم اليومي للسوبر فايزر ومدير الصالة بس.');
}
const okDate = (d: unknown) => {
  const t = today();
  const date = isDate(d) ? (d as string) : t;
  if (date > t || date < addDays(t, -1)) throw new HttpsError('invalid-argument', 'التقييم بيبقى للنهارده أو امبارح بس.');
  return date;
};

export const dailyRatingBoard = callable<{ date?: string }, unknown>(async (r) => {
  const c = await raterOf(r);
  await assertPro(currentRid(), 'shiftRating');
  const date = okDate(r.data.date);
  const [emps, done] = await Promise.all([
    db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get(),
    db.collection('dailyRatings').where('date', '==', date).get(),
  ]);
  const byEmp = new Map(done.docs.map((d) => [d.get('employeeId') as string, d.data()]));
  return {
    date,
    employees: emps.docs.filter((e) => RATED_POSITIONS.includes(e.get('positionId')) && e.id !== c.eid && !['gm', 'manager'].includes(e.get('accessRole')))
      .map((e) => { const x = byEmp.get(e.id); return { id: e.id, name: e.get('fullName'), code: e.get('employeeCode') ?? '', position: positionById(e.get('positionId'))?.titleAr ?? '', shiftId: e.get('shiftId') ?? null, rated: x ? { scores: x.scores, percent: x.percent, note: x.note ?? '', byName: x.byName } : null }; })
      .sort((a, b) => Number(!!a.rated) - Number(!!b.rated) || String(a.name).localeCompare(String(b.name), 'ar')),
  };
});

export const saveDailyRating = callable<{ employeeId: string; date?: string; scores: Record<string, number>; note?: string }, { percent: number }>(async (r) => {
  const c = await raterOf(r);
  await assertPro(currentRid(), 'shiftRating');
  const date = okDate(r.data.date);
  const emp = await db.collection('employees').doc(str(r.data.employeeId, 60)).get();
  if (!emp.exists) throw new HttpsError('not-found', 'الموظف غير موجود');
  assertInCallerBranch(emp.id, emp.data());
  if (emp.id === c.eid) throw new HttpsError('permission-denied', 'متقدرش تقيّم نفسك.');
  if (!RATED_POSITIONS.includes(emp.get('positionId'))) throw new HttpsError('invalid-argument', 'التقييم اليومي للويتر والكابتن بس.');
  const scores: Partial<Record<RatingKey, number>> = {};
  for (const k of RATING_CRITERIA) { const v = Math.round(Number(r.data.scores?.[k.id])); if (v >= 1 && v <= 5) scores[k.id] = v; }
  const percent = ratingPercent(scores);
  if (percent === null) throw new HttpsError('invalid-argument', 'قيّم كل النقط من 1 لـ 5.');
  const month = monthKey(date);
  const k = await db.collection('monthlyKPI').doc(`${emp.id}_${month}`).get();
  if (k.exists && k.get('locked')) throw new HttpsError('failed-precondition', 'الشهر ده اتقفل.');
  const note = str(r.data.note, 300);
  const id = `${emp.id}_${date}`;
  await db.collection('dailyRatings').doc(id).set({ employeeId: emp.id, employeeName: emp.get('fullName'), positionId: emp.get('positionId'), date, month, scores, percent, note, byUid: c.uid, byEid: c.eid, byName: c.name, updatedAt: FieldValue.serverTimestamp() });
  await audit(c, 'kpi.daily_rating', 'dailyRating', id, { employeeId: emp.id, percent });
  const stars = Math.round((1 + (percent / 100) * 4) * 10) / 10;
  await tellEmployee(emp, c, 'daily_rating', `تقييمك يوم ${date} ⭐ ${stars} من 5`, ...(await (async () => { const on = kpiOn(await profileOf(emp.data())); return [note ? `ملاحظة: ${note}` : on ? 'التقييم ده بيدخل في الـKPI بتاعك.' : 'شكرًا على شغلك النهارده — كمّل كده.', on ? '/kpi' : '/profile'] as const; })()), 'info');
  const cfg = withKpiDefaults(await getSetting<Partial<KpiConfig>>('kpi', {}));
  if (!validateKpiConfig(cfg).length) await computeOne(c, emp.id, month, cfg).catch(() => null);
  return { percent };
});
