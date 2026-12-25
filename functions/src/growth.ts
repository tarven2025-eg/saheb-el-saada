/**
 * Promotion exam, shift checklists, weekly section cup and the manager's weekly report.
 */
import { randomInt } from 'node:crypto';
import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, notifyRole, getEmployee, str, today, scheduled, branchOfData, stayInOwnBranch } from './common';
import { POSITIONS } from '../../shared/roles';
import { mulberry32, type SessionQuestion } from '../../shared/exam';
import { buildPromotionExam, PROMOTION } from '../../shared/promotion';
import { positionById } from '../../shared/roles';
import { monthKey } from '../../shared/dates';
import { checklistFor, checklistId, CHECKLIST_KINDS, type ChecklistKind } from '../../shared/checklists';
import { deptBoard, weekStart, weeklyReport, WEEKLY_TAGS, type CChecklist, type CDrill, type CEmp } from '../../shared/competition';
import { addDays } from '../../shared/srs';
import { tenantMenu, isBuiltInMenu } from './menu';
import { activeProfile } from './profile';
import { usedStyles } from '../../shared/profile';

// ───────────── Promotion exam ─────────────

/** Only a manager opens the promotion exam, for one named employee and one target job. target null = close it. */
export const openPromotionExam = callable<{ employeeId: string; target: string | null }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const id = str(r.data.employeeId, 60);
  const emp = await getEmployee(id);
  const target = r.data.target ? str(r.data.target, 60) : null;
  if (target && !POSITIONS.some((p) => p.id === target)) throw new HttpsError('invalid-argument', 'الوظيفة دي مش موجودة.');
  if (target && target === emp.positionId) throw new HttpsError('invalid-argument', 'دي وظيفته الحالية.');
  await db.collection('employees').doc(id).set({ promotionOpen: target ? { target, by: c.eid, byName: c.name ?? null, at: today() } : FieldValue.delete() }, { merge: true });
  await audit(c, target ? 'promotion.open' : 'promotion.close', 'employee', id, { target });
  if (target) await notify(emp.uid as string | undefined, 'المدير فتحلك امتحان الترقية 🎯', `امتحان الترقية لـ ${positionById(target)?.titleAr ?? target} مفتوح ليك دلوقتي. ذاكر كويس وابدأ لما تكون جاهز.`, '/promotion', 'promotion');
  return { ok: true };
});

export const startPromotionExam = callable<{ target: string }, { sessionId: string; resumed: boolean }>(async (r) => {
  const c = callerOf(r, 'staff');
  const emp = await getEmployee(c.eid);
  const target = str(r.data.target, 60);
  const open = emp.promotionOpen as { target?: string } | undefined;
  if (open?.target !== target) throw new HttpsError('permission-denied', 'امتحان الترقية بيتفتح من المدير بس. كلّم مديرك.');
  const templateId = `promo_${target}`;
  const month = monthKey(today());
  const mine = await db.collection('examSessions').where('employeeId', '==', c.eid).where('templateId', '==', templateId).get();
  const live = mine.docs.find((d) => d.get('status') === 'in_progress' && (d.get('expiresAtMs') as number) > Date.now());
  if (live) return { sessionId: live.id, resumed: true };
  const used = mine.docs.filter((d) => d.get('status') !== 'voided' && d.get('month') === month).length;
  if (used >= PROMOTION.attemptsPerMonth) throw new HttpsError('resource-exhausted', `استخدمت المحاولتين بتوع الشهر ده. حاول الشهر الجاي.`);
  const avoid = new Set<string>(mine.docs.flatMap((d) => (d.get('questions') as SessionQuestion[]).map((q) => q.qid)));
  const built = buildPromotionExam(target, mulberry32(randomInt(2 ** 31)), avoid, isBuiltInMenu(await tenantMenu()), ...(await (async () => { const p = await activeProfile(); return [usedStyles(p), p.diningType] as const; })()));
  if (built.questions.length < 10) throw new HttpsError('failed-precondition', 'الأسئلة مش كفاية للامتحان ده.');
  const title = `امتحان ترقية: ${positionById(target)?.titleAr ?? target}`;
  const ref = db.collection('examSessions').doc();
  const startedMs = Date.now();
  await db.runTransaction(async (tx) => {
    tx.set(ref, {
      templateId, titleAr: title, kind: 'promotion', mode: 'official', promotionTarget: target, employeeId: c.eid, employeeName: emp.fullName, uid: c.uid,
      supervisorId: emp.supervisorId ?? null, eventId: null, attemptNo: used + 1, versionId: built.versionId, questions: built.questions,
      answers: {}, status: 'in_progress', startedAt: FieldValue.serverTimestamp(), startedAtMs: startedMs,
      expiresAtMs: startedMs + PROMOTION.seconds * 1000, durationSeconds: PROMOTION.seconds, passingPercent: PROMOTION.passPercent,
      month, source: 'online', moduleId: null, integrityEvents: [], shortages: [],
    });
    tx.set(db.collection('examKeys').doc(ref.id), { key: built.key, templateId, oralFollowUps: 0, reviewAfterSubmit: true });
  });
  await audit(c, 'promotion.start', 'examSession', ref.id, { target });
  return { sessionId: ref.id, resumed: false };
});

// ───────────── Shift checklists ─────────────

export const submitChecklist = callable<{ kind: ChecklistKind; done: number[]; note?: string }, { missing: number }>(async (r) => {
  const c = callerOf(r, 'staff');
  const kind = r.data.kind;
  if (!(kind in CHECKLIST_KINDS)) throw new HttpsError('invalid-argument', 'نوع الشيك ليست غلط');
  const emp = await getEmployee(c.eid);
  const items = checklistFor(emp.positionId as string)[kind];
  const done = new Set((r.data.done ?? []).filter((i) => Number.isInteger(i) && i >= 0 && i < items.length));
  const date = today();
  const missing = items.filter((_, i) => !done.has(i));
  await db.collection('shiftChecklists').doc(checklistId(c.eid, date, kind)).set({
    employeeId: c.eid, employeeName: emp.fullName, supervisorId: emp.supervisorId ?? null, positionId: emp.positionId ?? null,
    date, month: monthKey(date), kind, done: items.filter((_, i) => done.has(i)), missing, note: str(r.data.note, 500) || null,
    submittedAt: FieldValue.serverTimestamp(), submittedAtMs: Date.now(),
  });
  return { missing: missing.length };
});

// ───────────── Weekly section cup + report ─────────────

async function weekData(from: string, to: string) {
  const [emps, drills, cls] = await Promise.all([
    db.collection('employees').where('status', '==', 'active').get(),
    db.collection('dailyDrills').where('date', '>=', from).get(),
    db.collection('shiftChecklists').where('date', '>=', from).get(),
  ]);
  return {
    emps: emps.docs.map((d) => ({ id: d.id, ...d.data() }) as CEmp),
    drills: drills.docs.map((d) => d.data() as CDrill).filter((d) => d.date <= to),
    cls: cls.docs.map((d) => d.data() as CChecklist).filter((d) => d.date <= to),
  };
}

/** The cup of the whole restaurant, and (with more than one branch) each branch's own cup between its sections. */
export async function buildDeptCup() {
  const to = today();
  const from = weekStart(to);
  const { emps, drills } = await weekData(from, to);
  const rows = deptBoard(emps, drills, from, to);
  const ids = [...new Set(emps.map((e) => branchOfData(e)))];
  const branches = Object.fromEntries(ids.map((b) => [b, ids.length > 1 ? deptBoard(emps.filter((e) => branchOfData(e) === b), drills, from, to) : rows]));
  await db.collection('leaderboard').doc(`week_${from}`).set({ from, to, rows, branches, updatedAt: FieldValue.serverTimestamp() });
  return rows;
}

export const getWeeklyReport = callable<{ weeksAgo?: number }, { from: string; to: string; rows: ReturnType<typeof weeklyReport>; depts: ReturnType<typeof deptBoard> }>(async (r) => {
  const c = callerOf(r, 'supervisor');
  await stayInOwnBranch(c);
  const back = Math.min(8, Math.max(0, Math.round(Number(r.data?.weeksAgo ?? 0))));
  const thisWeek = weekStart(today());
  const from = addDays(thisWeek, -7 * back);
  const to = back === 0 ? today() : addDays(from, 6);
  const { emps, drills, cls } = await weekData(from, to);
  const team = c.role === 'supervisor' ? emps.filter((e) => e.supervisorId === c.eid) : emps;
  return { from, to, rows: weeklyReport(team, drills, cls, from, to), depts: deptBoard(emps, drills, from, to) };
});

/** Friday night: the week's summary to management (in-app notification). */
export const weeklyManagerDigest = scheduled({ schedule: '0 22 * * 5', timeZone: 'Africa/Cairo' }, async () => {
  const to = today();
  const from = weekStart(to);
  const { emps, drills, cls } = await weekData(from, to);
  const rows = weeklyReport(emps, drills, cls, from, to);
  const count = (t: keyof typeof WEEKLY_TAGS) => rows.filter((x) => x.tag === t).length;
  const cup = deptBoard(emps, drills, from, to)[0];
  await notifyRole('manager', 'التقرير الأسبوعي جاهز',
    `${count('star')} نجم، ${count('needs_training')} محتاج تدريب، ${count('lazy')} مكسّل.${cup ? ` كاس الأسبوع: ${cup.label}.` : ''}`, '/weekly', 'weekly_report');
  await audit('system', 'weekly.digest', 'report', from, { employees: rows.length });
});
