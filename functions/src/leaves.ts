/**
 * Leave given ahead (إذن غياب لفترة) — see shared/leaves.ts for the rule.
 * A section manager gives it to the people of his own section; management to anyone and can cancel any.
 * Giving it marks the absent days already uploaded in the period; every later upload marks them too (attendanceSheet.ts).
 */
import { callable, db, FieldValue, HttpsError, audit, notifyRole, tellEmployee, str, isDate, today, assertEmployeeInBranch, assertInCallerBranch, branchOfData } from './common';
import { sectionScope, refuseOn } from './sections';
import { atLeast } from '../../shared/roles';
import { SECTIONS, isSectionId, sectionOf } from '../../shared/sections';
import { addDays } from '../../shared/srs';
import { isLeaveReason, leaveDays, leaveLabel, leaveOn, LEAVE_BACK_DAYS, LEAVE_MAX_DAYS, type LeavePermit } from '../../shared/leaves';

const ACTIVE = ['active', 'invited', 'unlinked'];

/** Every active leave (small collection), for marking uploaded days. */
export async function activeLeaves(): Promise<LeavePermit[]> {
  const s = await db.collection('leavePermits').where('status', '==', 'active').get();
  return s.docs.map((d) => ({ id: d.id, ...(d.data() as LeavePermit) }));
}

/** Fields to merge into an uploaded day: excused when it is an absence inside an active leave. */
export function leaveFields(permits: LeavePermit[], employeeId: string, date: string, status: string, excused: boolean): Record<string, unknown> {
  const p = status === 'absent' ? leaveOn(permits, employeeId, date) : null;
  return p ? { excused: true, leaveId: p.id, leaveReason: leaveLabel(p), excusedBefore: excused } : { leaveId: null, leaveReason: null };
}

/** The employee's uploaded days inside [from, to] that are not in a locked month. */
async function daysIn(employeeId: string, from: string, to: string) {
  const all = (await db.collection('attendanceDays').where('employeeId', '==', employeeId).get()).docs.filter((d) => d.get('date') >= from && d.get('date') <= to);
  const months = [...new Set(all.map((d) => d.get('month') as string))];
  const locked = new Set<string>();
  for (const m of months) {
    const k = await db.collection('monthlyKPI').doc(`${employeeId}_${m}`).get();
    if (k.exists && k.get('locked')) locked.add(m);
  }
  return all.filter((d) => !locked.has(d.get('month')));
}

export const listLeaves = callable<Record<string, never>, { leaves: (LeavePermit & { canCancel: boolean })[]; employees: { id: string; name: string; code: string; section: string | null }[]; all: boolean; section: string | null }>(async (r) => {
  const s = await sectionScope(r);
  const [lv, emps] = await Promise.all([
    db.collection('leavePermits').orderBy('atMs', 'desc').limit(300).get(),
    db.collection('employees').where('status', 'in', ACTIVE).get(),
  ]);
  const since = addDays(today(), -90);
  const leaves = lv.docs.map((d) => ({ id: d.id, ...(d.data() as LeavePermit) }))
    .filter((p) => (s.all || p.section === s.section) && (p.status === 'active' || p.to >= since))
    .map((p) => ({ ...p, canCancel: p.status === 'active' && (s.all || p.byUid === s.c.uid) }));
  const employees = emps.docs.filter((e) => !refuseOn(s, e))
    .map((e) => ({ id: e.id, name: String(e.get('fullName') ?? ''), code: String(e.get('employeeCode') ?? ''), section: sectionOf(e.data() ?? {}) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  return { leaves, employees, all: s.all, section: s.section };
});

export const grantLeave = callable<{ employeeId: string; from: string; to: string; reason: string; note?: string }, { id: string; marked: number }>(async (r) => {
  const s = await sectionScope(r);
  const emp = await db.collection('employees').doc(str(r.data.employeeId, 60)).get();
  if (emp.exists) assertInCallerBranch(emp.id, emp.data());
  const no = refuseOn(s, emp);
  if (no) throw new HttpsError('permission-denied', no);
  const { from, to } = r.data;
  if (!isDate(from) || !isDate(to)) throw new HttpsError('invalid-argument', 'اختار تاريخ البداية والنهاية');
  if (to < from) throw new HttpsError('invalid-argument', 'تاريخ النهاية قبل البداية');
  if (leaveDays(from, to) > LEAVE_MAX_DAYS) throw new HttpsError('invalid-argument', `أقصى مدة للإذن ${LEAVE_MAX_DAYS} يوم`);
  if (from < addDays(today(), -LEAVE_BACK_DAYS)) throw new HttpsError('invalid-argument', 'التاريخ قديم أوي — أقدم حاجة شهرين');
  if (!isLeaveReason(r.data.reason)) throw new HttpsError('invalid-argument', 'اختار السبب');
  const note = str(r.data.note, 200);
  if (r.data.reason === 'other' && !note) throw new HttpsError('invalid-argument', 'اكتب السبب');
  const mine = await db.collection('leavePermits').where('employeeId', '==', emp.id).where('status', '==', 'active').get();
  const clash = mine.docs.find((d) => d.get('from') <= to && from <= d.get('to'));
  if (clash) throw new HttpsError('already-exists', `عنده إذن متسجل من ${clash.get('from')} لـ ${clash.get('to')} — الغيه الأول أو اختار أيام تانية.`);

  const permit: LeavePermit = {
    employeeId: emp.id, employeeName: String(emp.get('fullName') ?? ''), employeeCode: String(emp.get('employeeCode') ?? ''),
    section: sectionOf(emp.data() ?? {}), from, to, reason: r.data.reason, note, status: 'active',
    byUid: s.c.uid, byName: s.c.name, atMs: Date.now(),
  };
  const ref = await db.collection('leavePermits').add(permit);
  const label = leaveLabel(permit);
  // Absences already uploaded in the period become absences with permission.
  const days = (await daysIn(emp.id, from, to)).filter((d) => d.get('status') === 'absent' && !d.get('leaveId'));
  for (let i = 0; i < days.length; i += 400) {
    const b = db.batch();
    days.slice(i, i + 400).forEach((d) => b.update(d.ref, { excused: true, leaveId: ref.id, leaveReason: label, excusedBefore: d.get('excused') === true }));
    await b.commit();
  }
  const n = leaveDays(from, to);
  await audit(s.c, 'attendance.leave_grant', 'leavePermit', ref.id, { employeeId: emp.id, from, to, reason: r.data.reason, note, marked: days.length });
  await tellEmployee(emp, s.c, 'leave_grant', 'اتسجلك إذن غياب 📝', `من ${from} لحد ${to} (${n} يوم) — ${label}. الأيام دي بتاخد من أجازاتك الأول، والباقي غياب بإذن (خصم يوم) مش جزاء.`, '/attendance', 'info');
  if (!atLeast(s.c.role, 'manager')) {
    const sec = isSectionId(permit.section) ? SECTIONS[permit.section].ar : 'القسم';
    await notifyRole('manager', 'إذن غياب جديد 📝', `${s.c.name} (مدير ${sec}) ادّى ${permit.employeeName} إذن من ${from} لـ ${to} — ${label}`, '/attendance', 'info', branchOfData(emp.data())).catch(() => 0);
  }
  return { id: ref.id, marked: days.length };
});

export const cancelLeave = callable<{ id: string }, { ok: true; restored: number }>(async (r) => {
  const s = await sectionScope(r);
  const ref = db.collection('leavePermits').doc(str(r.data.id, 60));
  const p = await ref.get();
  if (!p.exists || p.get('status') !== 'active') throw new HttpsError('not-found', 'الإذن ده مش موجود أو اتلغى');
  if (!s.all && (p.get('section') !== s.section || p.get('byUid') !== s.c.uid)) throw new HttpsError('permission-denied', 'تقدر تلغي الإذن اللي إنت اديته بس.');
  await assertEmployeeInBranch(p.get('employeeId'));
  const days = (await daysIn(p.get('employeeId'), p.get('from'), p.get('to'))).filter((d) => d.get('leaveId') === p.id);
  for (let i = 0; i < days.length; i += 400) {
    const b = db.batch();
    days.slice(i, i + 400).forEach((d) => b.update(d.ref, { excused: d.get('excusedBefore') === true, leaveId: null, leaveReason: null }));
    await b.commit();
  }
  await ref.update({ status: 'cancelled', cancelledByName: s.c.name, cancelledAtMs: Date.now(), cancelledAt: FieldValue.serverTimestamp() });
  await audit(s.c, 'attendance.leave_cancel', 'leavePermit', p.id, { employeeId: p.get('employeeId'), from: p.get('from'), to: p.get('to'), restored: days.length });
  const emp = await db.collection('employees').doc(String(p.get('employeeId'))).get();
  if (emp.exists) await tellEmployee(emp, s.c, 'leave_cancel', 'إذن الغياب اتلغى', `الإذن من ${p.get('from')} لـ ${p.get('to')} اتلغى — أي غياب في الأيام دي هيتحسب عادي.`, '/attendance', 'info');
  return { ok: true, restored: days.length };
});

