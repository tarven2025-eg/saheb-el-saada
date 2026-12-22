import { callable, callerOf, db, getEmployee, today } from './common';
import { addDays } from '../../shared/srs';
import { familyOfPosition, atLeast } from '../../shared/roles';
import { withFloor, practicalBySkill, skillMap, skillsForFamily, weakestSkills, type SkillRow, type SkillStats } from '../../shared/skills';
import { onboardingStatus, renewalStatus, RENEW_WINDOW, type Onboarding, type Renewal } from '../../shared/onboarding';
import { dayTopic, type DayTopic } from '../../shared/dayTopic';
import { themeOf, withChallengeDefaults } from '../../shared/challenge';
import { assertPro } from './publicConfig';
import { currentRid } from './common';
import { isoWeek, monthKey } from '../../shared/dates';

type PA = Parameters<typeof practicalBySkill>[0][number];
const lastPracticalOf = (list: PA[]) => list.filter((a) => a.status !== 'voided').map((a) => a.date).sort().pop() ?? null;

/** The caller's own skill map, his 3 weakest skills and his first-14-days path. */
export const getMySkills = callable<Record<string, never>, { rows: SkillRow[]; weakest: string[]; onboarding: Onboarding; renewal: Renewal | null; name: string }>(async (r) => {
  const c = callerOf(r, 'staff');
  const emp = await getEmployee(c.eid);
  const date = today();
  const [sk, pa, totals, fc, recent] = await Promise.all([
    db.collection('skillStats').doc(c.eid).get(),
    db.collection('practicalAssessments').where('employeeId', '==', c.eid).get(),
    db.collection('dailyTotals').doc(c.eid).get(),
    db.collection('floorChallenges').where('employeeId', '==', c.eid).get(),
    // Last 30 days of training, for keeping the certificate.
    db.getAll(...Array.from({ length: RENEW_WINDOW }, (_, i) => db.collection('dailyDrills').doc(`${c.eid}_${addDays(date, -i)}`))),
  ]);
  const assessments = pa.docs.map((d) => d.data() as PA);
  const rows = skillMap(sk.get('skills') as SkillStats | undefined, withFloor(practicalBySkill(assessments), sk.get('floor') as Record<string, number> | undefined), skillsForFamily(familyOfPosition(emp.positionId), emp.positionId));
  const created = (emp as unknown as { createdAt?: { toDate?: () => Date } }).createdAt?.toDate?.()?.toISOString().slice(0, 10) ?? null;
  const onboarding = onboardingStatus({
    start: emp.employmentDate ?? created, today: today(),
    days: (totals.get('days') as number) ?? 0, correct: (totals.get('correct') as number) ?? 0, total: (totals.get('total') as number) ?? 0,
    practical: assessments.filter((a) => a.status !== 'voided').length,
    floorConfirmed: fc.docs.filter((d) => d.get('status') === 'confirmed').length,
  });
  const done = recent.filter((d) => d.exists && d.get('status') === 'done');
  const renewal = onboarding.certified ? renewalStatus({
    start: emp.employmentDate ?? created, today: date, days: done.length,
    correct: done.reduce((a, d) => a + (Number(d.get('correct')) || 0), 0), total: done.reduce((a, d) => a + (Number(d.get('total')) || 0), 0),
    lastPractical: lastPracticalOf(assessments),
  }) : null;
  return { rows, weakest: weakestSkills(rows, 3).map((x) => x.skill), onboarding, renewal, name: emp.fullName };
});

interface Member { id: string; name: string; rows: SkillRow[]; trainedToday: boolean; lastPractical: string | null; renewal: Renewal | null }
interface Missed { qid: string; prompt: string; correctText: string; wrong: number; people: number }

/** Team view for a supervisor (his team) or a manager (everyone active). */
export const getTeamSkills = callable<Record<string, never>, {
  members: Member[]; mostMissed: Missed[]; pending: { id: string; employeeName: string; textAr: string; howAr: string; skill: string; week: string }[]; week: string; date: string;
  dayTopic: DayTopic | null;
}>(async (r) => {
  const c = callerOf(r, 'supervisor');
  await assertPro(currentRid(), 'teamSkills');
  const isMgr = atLeast(c.role, 'manager');
  const emps = (isMgr ? await db.collection('employees').get() : await db.collection('employees').where('supervisorId', '==', c.eid).get())
    .docs.filter((d) => d.id !== c.eid && (d.get('status') ?? 'active') === 'active');
  const ids = new Set(emps.map((d) => d.id));
  const date = today();
  const week = isoWeek(date);
  const since = addDays(date, -7);
  const [sk, pa, drills, fc, chDoc, recent] = await Promise.all([
    db.collection('skillStats').get(),
    db.collection('practicalAssessments').get(),
    db.collection('dailyDrills').where('date', '>=', since).get(),
    db.collection('floorChallenges').where('status', '==', 'claimed').get(),
    db.collection('systemSettings').doc('challenge').get(),
    db.collection('dailyDrills').where('date', '>', addDays(date, -RENEW_WINDOW)).select('employeeId', 'status', 'correct', 'total').get(),
  ]);
  const month = new Map<string, { days: number; correct: number; total: number }>();
  for (const d of recent.docs) {
    const e = d.get('employeeId') as string;
    if (!ids.has(e) || d.get('status') !== 'done') continue;
    const m = month.get(e) ?? { days: 0, correct: 0, total: 0 };
    m.days++; m.correct += Number(d.get('correct')) || 0; m.total += Number(d.get('total')) || 0; month.set(e, m);
  }
  const skBy = new Map(sk.docs.map((d) => [d.id, d]));
  const paBy = new Map<string, PA[]>();
  for (const d of pa.docs) { const e = d.get('employeeId') as string; if (ids.has(e)) (paBy.get(e) ?? paBy.set(e, []).get(e)!).push(d.data() as PA); }
  const trained = new Set<string>();
  const missed = new Map<string, Missed & { who: Set<string> }>();
  for (const d of drills.docs) {
    const e = d.get('employeeId') as string;
    if (!ids.has(e) || d.get('status') !== 'done') continue;
    if (d.get('date') === date) trained.add(e);
    for (const it of (d.get('review') ?? []) as { qid: string; prompt: string; correctText: string; correct: boolean }[]) {
      if (it.correct) continue;
      const m = missed.get(it.qid) ?? { qid: it.qid, prompt: it.prompt, correctText: it.correctText, wrong: 0, people: 0, who: new Set<string>() };
      m.wrong++; m.who.add(e); m.people = m.who.size; missed.set(it.qid, m);
    }
  }
  const members: Member[] = emps.map((d) => {
    const s = skBy.get(d.id);
    const list = (paBy.get(d.id) ?? []).filter((a) => a.status !== 'voided');
    return {
      id: d.id, name: d.get('fullName') as string,
      rows: skillMap(s?.get('skills') as SkillStats | undefined, withFloor(practicalBySkill(list), s?.get('floor') as Record<string, number> | undefined), skillsForFamily(familyOfPosition(d.get('positionId')), d.get('positionId'))),
      trainedToday: trained.has(d.id),
      lastPractical: lastPracticalOf(list),
      renewal: renewalStatus({ start: (d.get('employmentDate') as string | undefined) ?? (d.get('createdAt') as { toDate?: () => Date } | undefined)?.toDate?.()?.toISOString().slice(0, 10) ?? null, today: date, ...(month.get(d.id) ?? { days: 0, correct: 0, total: 0 }), lastPractical: lastPracticalOf(list) }),
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  const mostMissed = [...missed.values()].sort((a, b) => b.people - a.people || b.wrong - a.wrong).slice(0, 5).map(({ who: _w, ...m }) => m);
  const pending = fc.docs
    .filter((d) => ids.has(d.get('employeeId')) && (isMgr || d.get('supervisorId') === c.eid))
    .map((d) => ({ id: d.id, employeeName: d.get('employeeName'), textAr: d.get('textAr'), howAr: d.get('howAr'), skill: d.get('skill'), week: d.get('week') }));
  return { members, mostMissed, pending, week, date, dayTopic: dayTopic(date, themeOf(monthKey(date), withChallengeDefaults(chDoc.data())).id) };
});

