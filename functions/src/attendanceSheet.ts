/**
 * Daily attendance sheet (replaces the fingerprint device).
 * A supervisor uploads one file per day: code, name, check-in time, status (إذن / أجازة / غياب), note.
 * The client only parses the file; matching, late/absence decisions and saving happen here.
 */
import { callable, callerOf, callerFor, dutiesOfCaller, dutyAssigned, db, FieldValue, HttpsError, audit, notify, notifyRole, getSetting, tellEmployee, isDate, str, today, type Caller, currentRid, assertInCallerBranch, allEmployees, callerBranch } from './common';
import { evaluateRow, pickShift, normCode, normName, matchSheetEmployee, SHEET_STATUS_AR, type SheetRow, type SheetStatus } from '../../shared/dailySheet';
import { DEFAULT_SHIFTS, PENALTY_DAY_CHOICES, absencePenaltyOf, type ShiftDef } from '../../shared/attendance';
import { monthKey } from '../../shared/dates';
import { addDays } from '../../shared/srs';
import { atLeast, POSITIONS, DEFAULT_BRANCH, positionFromTitle, isTrainingOnly } from '../../shared/roles';
import { crossCheckOff, type OffCheck, type OffCheckRow, type PlannedOff } from '../../shared/offCheck';
import { saturdayOf } from '../../shared/offSchedule';
import { SECTIONS, isSectionId, sectionOf } from '../../shared/sections';
import { withKpiDefaults, type KpiConfig } from '../../shared/kpi';
import { activeLeaves, leaveFields } from './leaves';
import { profilesOfTeam } from './profile';
import { kpiOn } from '../../shared/profile';

interface PreviewRow {
  line: number; code: string; name: string; employeeId: string | null; employeeName: string | null;
  time: string | null; status: SheetStatus; labelAr: string; lateMinutes: number; excused: boolean; problem: string | null; note: string;
}

export async function loadShifts(): Promise<ShiftDef[]> {
  const s = await db.collection('shifts').get();
  const list = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShiftDef, 'id'>) }));
  return list.length ? list : DEFAULT_SHIFTS;
}

/** "Possible codes" (altCodes) count for attendance only when exactly one employee has that code. */
function addAltCodes(emps: FirebaseFirestore.QueryDocumentSnapshot[], byCode: Map<string, FirebaseFirestore.QueryDocumentSnapshot>) {
  const owners = new Map<string, FirebaseFirestore.QueryDocumentSnapshot[]>();
  for (const e of emps) for (const k of (e.get('altCodes') as string[] | undefined) ?? []) { const c = normCode(k); owners.set(c, [...(owners.get(c) ?? []), e]); }
  for (const [c, list] of owners) if (list.length === 1 && !byCode.has(c)) byCode.set(c, list[0]);
}

/** Who uploads attendance files: whoever the GM gave the duty to (and the GM). Nobody named yet → supervisors and up. */
async function uploaderOf(r: Parameters<typeof callerOf>[0]): Promise<Caller> {
  const c = callerOf(r);
  if (c.role === 'gm' || (await dutiesOfCaller(c)).includes('attendance_upload')) return c;
  if (await dutyAssigned('attendance_upload')) throw new HttpsError('permission-denied', 'رفع ملف الحضور للمسؤول اللي المدير العام عيّنه بس.');
  if (!atLeast(c.role, 'supervisor')) throw new HttpsError('permission-denied', 'ليست لديك صلاحية لهذا الإجراء.');
  // A section manager handles his team's attendance day by day, but uploading the file isn't his.
  if (!atLeast(c.role, 'manager') && c.eid && isSectionId((await db.collection('employees').doc(c.eid).get()).get('managesSection'))) {
    throw new HttpsError('permission-denied', 'رفع ملف الحضور مش من صلاحيات مدير القسم.');
  }
  return c;
}

type Snap = FirebaseFirestore.QueryDocumentSnapshot;
/** Code first, then the name (short names, saved aliases, job column to break ties). Remembers each name+job. */
/** True when the employee had left before this date (suspended with a last working day). */
function afterLeaving(emp: Snap, date: string) {
  const left = emp.get('status') === 'suspended' ? emp.get('leftOn') : null;
  return typeof left === 'string' && date > left;
}

export function employeeFinder(emps: Snap[]) {
  const byCode = new Map<string, Snap>();
  for (const e of emps) for (const k of [e.get('employeeCode'), e.get('deviceUserId')]) if (k) byCode.set(normCode(k), e);
  addAltCodes(emps, byCode);
  const list = emps.map((e) => ({ id: e.id, name: String(e.get('fullName') ?? ''), positionId: e.get('positionId') ?? null, aliases: (e.get('sheetNames') as string[] | undefined) ?? [] }));
  const byId = new Map(emps.map((e) => [e.id, e]));
  const memo = new Map<string, { emp?: Snap; reason?: string }>();
  return (row: { code?: string; name?: string; job?: string }): { emp?: Snap; reason?: string } => {
    if (row.code) { const e = byCode.get(normCode(row.code)); if (e) return { emp: e }; }
    if (!row.name) return { reason: 'مش متسجل في الموقع' };
    const k = `${normName(row.name)}|${row.job ?? ''}`;
    if (!memo.has(k)) { const m = matchSheetEmployee(row.name, row.job, list); memo.set(k, m.id ? { emp: byId.get(m.id) } : { reason: m.reason }); }
    return memo.get(k)!;
  };
}

function cleanRows(raw: unknown, max = 500): SheetRow[] {
  if (!Array.isArray(raw)) throw new HttpsError('invalid-argument', 'الملف فاضي');
  if (raw.length > max) throw new HttpsError('invalid-argument', `الملف فيه أكتر من ${max} سطر`);
  const st: SheetStatus[] = ['normal', 'permission', 'off', 'absent'];
  return raw.map((r: any, i) => ({
    line: Number(r?.line) || i + 1,
    code: str(r?.code, 30),
    name: str(r?.name, 120),
    time: typeof r?.time === 'string' && /^\d{2}:\d{2}$/.test(r.time) ? r.time : null,
    status: st.includes(r?.status) ? r.status : 'normal',
    note: str(r?.note, 300),
    ...(r?.job ? { job: str(r.job, 60) } : {}),
    ...(typeof r?.date === 'string' && isDate(r.date) ? { date: r.date } : {}),
    ...(r?.mark === 'late' || r?.mark === 'present' ? { mark: r.mark } : {}),
  }));
}

/** Preview (dryRun) or save one day. Supervisors and managers. */
export const uploadDailyAttendance = callable<{ date: string; rows: unknown; dryRun?: boolean; fileName?: string }, {
  rows: PreviewRow[]; missing: { id: string; name: string; code: string }[]; saved: number;
  counts: Record<string, number>; offChecks: OffCheck[];
}>(async (r) => {
  const c = await uploaderOf(r);
  const date = r.data.date;
  if (!isDate(date)) throw new HttpsError('invalid-argument', 'التاريخ غلط');
  if (date > today()) throw new HttpsError('invalid-argument', 'مينفعش ترفع حضور ليوم لسه مجاش');
  if (date < addDays(today(), -62)) throw new HttpsError('invalid-argument', 'مينفعش ترفع حضور أقدم من شهرين');
  const month = monthKey(date);
  const rows = cleanRows(r.data.rows);
  const [empSnap, shifts, leaves] = await Promise.all([db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked', 'suspended']).get(), loadShifts(), activeLeaves()]);
  // Someone who left is still matched (his days up to the last working day count), but nothing after it.
  const emps = empSnap.docs.filter((e) => e.get('accessRole') !== 'gm' && (e.get('status') !== 'suspended' || typeof e.get('leftOn') === 'string'));
  const find = employeeFinder(emps);
  const shiftById = new Map(shifts.map((s) => [s.id, s]));

  const seen = new Set<string>();
  const preview: PreviewRow[] = [];
  const writes: { id: string; data: Record<string, unknown> }[] = [];
  const checkRows: OffCheckRow[] = [];
  for (const row of rows) {
    const { emp, reason } = find(row);
    if (emp && isTrainingOnly(emp.get('positionId'), currentRid())) continue; // kitchen: training only, attendance not tracked
    if (emp && afterLeaving(emp, date)) continue; // he had already left that day
    const base = { line: row.line, code: row.code, name: row.name, time: row.time, status: row.status, note: row.note };
    if (!emp) { preview.push({ ...base, employeeId: null, employeeName: null, labelAr: '—', lateMinutes: 0, excused: false, problem: reason ?? 'مش متسجل في الموقع' }); continue; }
    if (seen.has(emp.id)) { preview.push({ ...base, employeeId: emp.id, employeeName: emp.get('fullName'), labelAr: '—', lateMinutes: 0, excused: false, problem: 'متكرر في الملف (اتحسب أول سطر بس)' }); continue; }
    seen.add(emp.id);
    const shift = pickShift(row.time, shiftById.get(emp.get('shiftId')) ?? null, shifts);
    const day = evaluateRow(date, row, shift);
    const lv = leaveFields(leaves, emp.id, date, day.status, day.excused);
    preview.push({ ...base, employeeId: emp.id, employeeName: emp.get('fullName'), labelAr: lv.leaveId ? `غياب بإذن (${lv.leaveReason})` : day.labelAr, lateMinutes: day.lateMinutes, excused: day.excused || !!lv.leaveId, problem: null });
    checkRows.push({ line: row.line, employeeId: emp.id, code: String(emp.get('employeeCode') ?? ''), name: emp.get('fullName'), date, month, status: day.status, section: sectionOf(emp.data() ?? {}) });
    writes.push({
      id: `${emp.id}_${date}`,
      data: {
        employeeId: emp.id, employeeName: emp.get('fullName'), supervisorId: emp.get('supervisorId') ?? null, date, month,
        shiftId: day.shiftId, scheduledStart: day.scheduledStart, scheduledEnd: null, firstIn: day.firstIn, lastOut: null, punches: [],
        workedMinutes: 0, lateMinutes: day.lateMinutes, earlyLeaveMinutes: 0, overtimeMinutes: 0, status: day.status, flags: day.flags,
        excused: day.excused, corrected: false, correctionIds: [], note: row.note || null, source: 'daily_sheet',
        uploadedBy: c.uid, uploadedByName: c.name, computedAt: FieldValue.serverTimestamp(), ...lv,
      },
    });
  }
  const missing = emps.filter((e) => !seen.has(e.id) && !afterLeaving(e, date)).map((e) => ({ id: e.id, name: e.get('fullName') as string, code: e.get('employeeCode') as string }));
  const counts: Record<string, number> = {};
  for (const p of preview) { const k = p.problem ? 'مشكلة' : p.labelAr; counts[k] = (counts[k] ?? 0) + 1; }

  // One day can't tell "too many off days this month" — the month file does that.
  const offChecks = (await offScheduleChecks(checkRows, date, date, Infinity)).slice(0, 300);
  if (r.data.dryRun) return { rows: preview, missing, saved: 0, counts, offChecks };
  if (!writes.length) throw new HttpsError('failed-precondition', 'مفيش ولا موظف في الملف اتعرف عليه.');
  // Locked months can't be changed.
  const locked = await db.collection('monthlyKPI').where('month', '==', month).where('locked', '==', true).get();
  const lockedIds = new Set(locked.docs.map((d) => d.get('employeeId') as string));
  const ok = writes.filter((w) => !lockedIds.has(w.data.employeeId as string));
  for (let i = 0; i < ok.length; i += 400) {
    const b = db.batch();
    ok.slice(i, i + 400).forEach((w) => b.set(db.collection('attendanceDays').doc(w.id), w.data, { merge: true }));
    await b.commit();
  }
  await db.collection('attendanceUploads').doc(date).set({
    date, month, fileName: str(r.data.fileName, 200), rows: rows.length, saved: ok.length, counts, missing: missing.length,
    uploadedBy: c.uid, uploadedByName: c.name, uploadedAt: FieldValue.serverTimestamp(),
  });
  await audit(c, 'attendance.sheet_upload', 'attendanceUpload', date, { rows: rows.length, saved: ok.length, skippedLocked: writes.length - ok.length });
  return { rows: preview, missing, saved: ok.length, counts, offChecks };
});

interface MonthEmp { employeeId: string; code: string; name: string; days: number; present: number; late: number; lateExcused: number; off: number; absentExcused: number; absentUnexcused: number; lateMinutes: number }

/**
 * Preview (dryRun) or save a whole period at once (e.g. the 26th → the 25th, uploaded on the 25th).
 * One row per employee per day: code, name, date, check-in time, status, note.
 */
export const uploadMonthAttendance = callable<{ rows: unknown; dryRun?: boolean; fileName?: string }, {
  from: string; to: string; employees: MonthEmp[]; problems: { line: number; code: string; name: string; date: string; problem: string }[];
  missing: { id: string; name: string; code: string }[]; saved: number; skippedLocked: number; counts: Record<string, number>; offChecks: OffCheck[];
}>(async (r) => {
  const c = await uploaderOf(r);
  const rows = cleanRows(r.data.rows, 6000);
  const [empSnap, shifts, leaves] = await Promise.all([db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked', 'suspended']).get(), loadShifts(), activeLeaves()]);
  // Someone who left is still matched (his days up to the last working day count), but nothing after it.
  const emps = empSnap.docs.filter((e) => e.get('accessRole') !== 'gm' && (e.get('status') !== 'suspended' || typeof e.get('leftOn') === 'string'));
  const find = employeeFinder(emps);
  const shiftById = new Map(shifts.map((s) => [s.id, s]));
  const minDate = addDays(today(), -62);

  const seen = new Set<string>();
  const per = new Map<string, MonthEmp>();
  const problems: { line: number; code: string; name: string; date: string; problem: string }[] = [];
  const writes: { id: string; data: Record<string, unknown> }[] = [];
  const checkRows: OffCheckRow[] = [];
  const counts: Record<string, number> = {};
  let from = '', to = '';
  for (const row of rows) {
    const date = row.date ?? '';
    const bad = (problem: string) => { problems.push({ line: row.line, code: row.code, name: row.name, date, problem }); counts['مشكلة'] = (counts['مشكلة'] ?? 0) + 1; };
    if (!date) { bad('مفيش تاريخ'); continue; }
    if (date > today()) { bad('يوم لسه مجاش'); continue; }
    if (date < minDate) { bad('أقدم من شهرين'); continue; }
    const { emp, reason } = find(row);
    if (emp && isTrainingOnly(emp.get('positionId'), currentRid())) continue; // kitchen: training only
    if (emp && afterLeaving(emp, date)) { counts['بعد ما ساب (اتشال)'] = (counts['بعد ما ساب (اتشال)'] ?? 0) + 1; continue; }
    if (!emp) { bad(reason ?? 'مش متسجل في الموقع'); continue; }
    const key = `${emp.id}_${date}`;
    if (seen.has(key)) { bad('نفس الموظف ونفس اليوم متكرر (اتحسب أول سطر بس)'); continue; }
    seen.add(key);
    if (!from || date < from) from = date;
    if (!to || date > to) to = date;
    const shift = pickShift(row.time, shiftById.get(emp.get('shiftId')) ?? null, shifts);
    const day = evaluateRow(date, row, shift);
    const lv = leaveFields(leaves, emp.id, date, day.status, day.excused);
    const excused = day.excused || !!lv.leaveId;
    const label = lv.leaveId ? 'غياب بإذن (إذن متسجل)' : day.labelAr;
    counts[label] = (counts[label] ?? 0) + 1;
    const s = per.get(emp.id) ?? { employeeId: emp.id, code: String(emp.get('employeeCode') ?? ''), name: emp.get('fullName'), days: 0, present: 0, late: 0, lateExcused: 0, off: 0, absentExcused: 0, absentUnexcused: 0, lateMinutes: 0 };
    s.days++;
    if (day.status === 'present') s.present++;
    if (day.lateMinutes) { if (day.excused) s.lateExcused++; else { s.late++; s.lateMinutes += day.lateMinutes; } }
    if (day.status === 'off') s.off++;
    if (day.status === 'absent') { if (excused) s.absentExcused++; else s.absentUnexcused++; }
    per.set(emp.id, s);
    checkRows.push({ line: row.line, employeeId: emp.id, code: s.code, name: s.name, date, month: monthKey(date), status: day.status, section: sectionOf(emp.data() ?? {}) });
    writes.push({
      id: key,
      data: {
        employeeId: emp.id, employeeName: emp.get('fullName'), supervisorId: emp.get('supervisorId') ?? null, date, month: monthKey(date),
        shiftId: day.shiftId, scheduledStart: day.scheduledStart, scheduledEnd: null, firstIn: day.firstIn, lastOut: null, punches: [],
        workedMinutes: 0, lateMinutes: day.lateMinutes, earlyLeaveMinutes: 0, overtimeMinutes: 0, status: day.status, flags: day.flags,
        excused: day.excused, corrected: false, correctionIds: [], note: row.note || null, source: 'month_sheet',
        uploadedBy: c.uid, uploadedByName: c.name, computedAt: FieldValue.serverTimestamp(), ...lv,
      },
    });
  }
  const employees = [...per.values()].sort((a, b) => b.absentUnexcused - a.absentUnexcused || b.late - a.late || a.code.localeCompare(b.code, 'en', { numeric: true }));
  const missing = emps.filter((e) => !per.has(e.id) && e.get('status') !== 'suspended').map((e) => ({ id: e.id, name: e.get('fullName') as string, code: e.get('employeeCode') as string }));
  const offChecks = from ? await offScheduleChecks(checkRows, from, to) : [];
  const out = { from, to, employees, problems: problems.slice(0, 200), missing, saved: 0, skippedLocked: 0, counts, offChecks: offChecks.slice(0, 300) };
  if (r.data.dryRun) return out;
  if (!writes.length) throw new HttpsError('failed-precondition', 'مفيش ولا سطر في الملف اتعرف عليه.');
  const months = [...new Set(writes.map((w) => w.data.month as string))];
  const lockedIds = new Set<string>();
  for (const m of months) {
    const locked = await db.collection('monthlyKPI').where('month', '==', m).where('locked', '==', true).get();
    locked.docs.forEach((d) => lockedIds.add(`${d.get('employeeId')}_${m}`));
  }
  const ok = writes.filter((w) => !lockedIds.has(`${w.data.employeeId}_${w.data.month}`));
  for (let i = 0; i < ok.length; i += 400) {
    const b = db.batch();
    ok.slice(i, i + 400).forEach((w) => b.set(db.collection('attendanceDays').doc(w.id), w.data, { merge: true }));
    await b.commit();
  }
  await db.collection('attendanceUploads').doc(`period_${from}_${to}`).set({
    kind: 'month', from, to, fileName: str(r.data.fileName, 200), rows: rows.length, saved: ok.length, counts, missing: missing.length, offChecks: offChecks.length,
    uploadedBy: c.uid, uploadedByName: c.name, uploadedAt: FieldValue.serverTimestamp(),
  });
  await audit(c, 'attendance.month_upload', 'attendanceUpload', `period_${from}_${to}`, { rows: rows.length, saved: ok.length, skippedLocked: writes.length - ok.length });
  // Each employee hears what the sheet says about him (only when there is something to fix).
  const okIds = new Set(ok.map((w) => w.data.employeeId as string));
  const profile = profilesOfTeam();
  const uidOf = new Map(emps.map((e) => [e.id, e.get('uid') as string | null]));
  const scored = new Set<string>(); // people whose branch works with a KPI
  for (const e of emps) if (kpiOn(await profile(e.data()))) scored.add(e.id);
  await Promise.all(employees.filter((e) => okIds.has(e.employeeId) && (e.absentUnexcused || e.late)).map((e) => notify(uidOf.get(e.employeeId), 'الحضور اتحدّث 📋',
    [e.absentUnexcused ? `${e.absentUnexcused} يوم غياب بدون إذن (جزاء 3 أيام عن كل يوم)` : '', e.late ? `${e.late} مرة تأخير${scored.has(e.employeeId) ? ' (بتأثر على الـKPI)' : ''}` : ''].filter(Boolean).join(' · ') + ` — من ${from} لحد ${to}`, '/pay', 'info')).map((p) => p.catch(() => 0)));
  if (offChecks.length) {
    const n = (k: OffCheck['kind']) => offChecks.filter((x) => x.kind === k).length;
    const parts = [n('too_many') && `${n('too_many')} موظف أخد أجازات أكتر من المسموح`, n('came_on_off') && `${n('came_on_off')} حضر يوم أجازته`, n('off_not_planned') && `${n('off_not_planned')} أجازة مش في الجدول`, n('absent_on_off') && `${n('absent_on_off')} غياب في يوم أجازة`, n('no_table') && `${n('no_table')} أسبوع من غير جدول`].filter(Boolean);
    await notifyRole('gm', 'الحضور مش مطابق لجدول الإجازات ⚠️', `${c.name} رفع حضور ${from} → ${to}: ${parts.join(' · ')}. التفاصيل في صفحة الحضور.`, '/attendance', 'manager').catch(() => 0);
  }
  return { ...out, saved: ok.length, skippedLocked: writes.length - ok.length };
}, { timeoutSeconds: 300 });

/** Compares the month's attendance with the weekly off-days tables (warnings only — the file is the final word). */
async function offScheduleChecks(rows: OffCheckRow[], from: string, to: string, allowance?: number): Promise<OffCheck[]> {
  const [plan, ups, kcfg] = await Promise.all([
    db.collection('offSchedule').where('date', '>=', from).where('date', '<=', to).get(),
    db.collection('offScheduleUploads').where('weekStart', '>=', saturdayOf(from)).where('weekStart', '<=', to).get(),
    getSetting<Partial<KpiConfig>>('kpi', {}),
  ]);
  const secAr = (s: string | null) => (s && isSectionId(s) ? SECTIONS[s].ar : 'المطعم');
  const planned = new Map<string, PlannedOff>(plan.docs.map((d) => [`${d.get('employeeId')}_${d.get('date')}`, { byName: String(d.get('byName') ?? ''), sectionAr: secAr(d.get('section') ?? null) }]));
  const tables = new Set(ups.docs.map((d) => (d.get('section') ? `${d.get('weekStart')}_${d.get('section')}` : String(d.get('weekStart')))));
  return crossCheckOff(rows, planned, tables, allowance ?? withKpiDefaults(kcfg).attendance.monthlyOffDays, secAr);
}

/** Changes one employee's day (time / status / note), e.g. a permission told verbally. */
export const editAttendanceDay = callable<{ employeeId: string; date: string; time: string | null; status: SheetStatus; note?: string }, { ok: true }>(async (r) => {
  // Management, the attendance duties, or whoever may upload the file (supervisors while nobody is named).
  // A section manager fixes a day for the people of his own section only.
  const { c, inSection } = await callerFor(r, ['attendance_view', 'attendance_upload'], 'manager').catch(() => uploaderOf(r))
    .then((c) => ({ c: c as Caller, inSection: null as null | ((e: FirebaseFirestore.DocumentSnapshot) => string | null) }))
    .catch(async (e) => {
      const m = await import('./sections');
      const s = await m.sectionScope(r).catch(() => { throw e; });
      return { c: s.c, inSection: (emp: FirebaseFirestore.DocumentSnapshot) => m.refuseOn(s, emp) };
    });
  const emp = await db.collection('employees').doc(str(r.data.employeeId, 60)).get();
  if (!emp.exists) throw new HttpsError('not-found', 'الموظف مش موجود');
  assertInCallerBranch(emp.id, emp.data());
  const why = inSection?.(emp);
  if (why) throw new HttpsError('permission-denied', why);
  // The supervisor (المشرف) handles attendance for the whole restaurant.
  const res = await uploadOne(c, emp, r.data);
  await audit(c, 'attendance.day_edit', 'attendanceDay', res, { status: r.data.status, time: r.data.time ?? null });
  await tellEmployee(emp, c, 'attendance_edit', 'حضورك اتعدّل 📋', `يوم ${r.data.date}: ${SHEET_STATUS_AR[r.data.status] ?? r.data.status}${r.data.time ? ` (${r.data.time})` : ''}${r.data.note ? ` — ${str(r.data.note, 200)}` : ''}`, '/attendance', 'info');
  return { ok: true };
});

async function uploadOne(c: Caller, emp: FirebaseFirestore.DocumentSnapshot, d: { date: string; time: string | null; status: SheetStatus; note?: string }) {
  if (!isDate(d.date) || d.date > today()) throw new HttpsError('invalid-argument', 'التاريخ غلط');
  const month = monthKey(d.date);
  const k = await db.collection('monthlyKPI').doc(`${emp.id}_${month}`).get();
  if (k.exists && k.get('locked')) throw new HttpsError('failed-precondition', 'الشهر ده اتقفل.');
  const [row] = cleanRows([{ line: 1, code: '', name: '', time: d.time, status: d.status, note: d.note }]);
  const shifts = await loadShifts();
  const shift = pickShift(row.time, shifts.find((s) => s.id === emp.get('shiftId')) ?? null, shifts);
  const day = evaluateRow(d.date, row, shift);
  const lv = leaveFields(await activeLeaves(), emp.id, d.date, day.status, day.excused);
  const id = `${emp.id}_${d.date}`;
  await db.collection('attendanceDays').doc(id).set({
    employeeId: emp.id, employeeName: emp.get('fullName'), supervisorId: emp.get('supervisorId') ?? null, date: d.date, month,
    shiftId: day.shiftId, scheduledStart: day.scheduledStart, scheduledEnd: null, firstIn: day.firstIn, lastOut: null, punches: [],
    workedMinutes: 0, lateMinutes: day.lateMinutes, earlyLeaveMinutes: 0, overtimeMinutes: 0, status: day.status, flags: day.flags,
    excused: day.excused, corrected: true, correctionIds: [], note: row.note || null, source: 'daily_sheet',
    uploadedBy: c.uid, uploadedByName: c.name, computedAt: FieldValue.serverTimestamp(), ...lv,
  }, { merge: true });
  return id;
}

/**
 * Absence without permission = an automatic 3-day penalty. The manager (not the supervisor) may lower it
 * to one day or remove it, per day. The choice is kept on the day itself (uploads merge, so it survives a re-upload).
 */
export const setAbsencePenalty = callable<{ dayId: string; days: number }, { ok: true }>(async (r) => {
  const c = await callerFor(r, [], 'manager');
  const days = Number(r.data.days);
  if (!(PENALTY_DAY_CHOICES as readonly number[]).includes(days)) throw new HttpsError('invalid-argument', 'الجزاء لازم يبقى 3 أيام أو يوم أو من غير جزاء');
  const ref = db.collection('attendanceDays').doc(str(r.data.dayId, 120));
  const d = await ref.get();
  if (!d.exists) throw new HttpsError('not-found', 'اليوم ده مش موجود');
  if (d.get('status') !== 'absent' || d.get('excused')) throw new HttpsError('failed-precondition', 'الجزاء ده للغياب بدون إذن بس');
  const k = await db.collection('monthlyKPI').doc(`${d.get('employeeId')}_${d.get('month')}`).get();
  if (k.exists && k.get('locked')) throw new HttpsError('failed-precondition', 'الشهر ده اتقفل.');
  const before = absencePenaltyOf(d.data() ?? {});
  await ref.update({ penaltyDays: days, penaltyBy: c.uid, penaltyByName: c.name, penaltyAt: FieldValue.serverTimestamp() });
  await audit(c, 'attendance.absence_penalty', 'attendanceDay', d.id, { from: before, to: days });
  const emp = await db.collection('employees').doc(String(d.get('employeeId'))).get();
  const txt = days === 0 ? 'اتشال' : days === 1 ? 'بقى يوم واحد' : 'رجع 3 أيام';
  if (emp.exists) await tellEmployee(emp, c, 'absence_penalty', 'جزاء الغياب اتعدّل 📋', `غياب يوم ${d.get('date')}: الجزاء ${txt}`, '/pay', 'info');
  return { ok: true };
});

/** Codes and names for the ready-to-fill template (supervisors can't list all employees directly). */
export const attendanceTemplate = callable<Record<string, never>, { employees: { code: string; name: string }[] }>(async (r) => {
  await uploaderOf(r);
  const s = await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get();
  return { employees: s.docs.filter((e) => e.get('accessRole') !== 'gm' && !isTrainingOnly(e.get('positionId'), currentRid())).map((e) => ({ code: String(e.get('employeeCode') ?? ''), name: String(e.get('fullName') ?? '') })).sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true })) };
});

/** Adds employees from a file (code + name, optional job title). Existing codes are skipped. Managers only. */
export const importEmployees = callable<{ rows: { code: string; name: string; position?: string }[]; dryRun?: boolean }, { added: number; skipped: { code: string; name: string; reason: string }[]; toAdd: { code: string; name: string; positionId: string; jobTitle?: string }[] }>(async (r) => {
  const c = callerOf(r, 'manager');
  const rows = Array.isArray(r.data.rows) ? r.data.rows.slice(0, 500) : [];
  const existing = await allEmployees().get();
  const codes = new Set(existing.docs.flatMap((e) => [e.get('employeeCode'), e.get('deviceUserId')].filter(Boolean).map(normCode)));
  const skipped: { code: string; name: string; reason: string }[] = [];
  const toAdd: { code: string; name: string; positionId: string; jobTitle?: string }[] = [];
  const attach: { ref: FirebaseFirestore.DocumentReference; code: string }[] = [];
  for (const row of rows) {
    const code = str(row?.code, 20).trim();
    const name = str(row?.name, 120).trim();
    if (!code || !name) { skipped.push({ code, name, reason: 'ناقص كود أو اسم' }); continue; }
    if (codes.has(normCode(code))) { skipped.push({ code, name, reason: 'الكود متسجل قبل كده' }); continue; }
    // Already on the site under the same name: never a second record. No fingerprint code yet → this one becomes his.
    const same = existing.docs.filter((e) => normName(e.get('fullName')) === normName(name));
    if (same.length) {
      if (same.length === 1 && !same[0].get('deviceUserId')) { attach.push({ ref: same[0].ref, code: normCode(code) }); codes.add(normCode(code)); skipped.push({ code, name, reason: 'موجود بالفعل — الكود هيتربط بيه' }); }
      else skipped.push({ code, name, reason: 'الاسم موجود بالفعل' });
      continue;
    }
    codes.add(normCode(code));
    const p = normName(row?.position ?? '');
    const pos = positionFromTitle(String(row?.position ?? '')) ?? (p ? POSITIONS.find((x) => normName(x.titleAr) === p || normName(x.titleAr).includes(p) || p.includes(normName(x.titleAr.split('/')[0])))?.id : undefined);
    toAdd.push({ code, name, positionId: pos ?? 'waiter', jobTitle: str(row?.position, 60).trim() || undefined });
  }
  if (r.data.dryRun) return { added: 0, skipped, toAdd };
  for (const a of attach) await a.ref.update({ deviceUserId: a.code, updatedAt: FieldValue.serverTimestamp() });
  for (let i = 0; i < toAdd.length; i += 400) {
    const b = db.batch();
    for (const e of toAdd.slice(i, i + 400)) {
      b.set(db.collection('employees').doc(), {
        employeeCode: e.code, fullName: e.name, positionId: e.positionId, department: POSITIONS.find((x) => x.id === e.positionId)!.department, family: POSITIONS.find((x) => x.id === e.positionId)!.family,
        accessRole: 'staff', status: 'unlinked', uid: null, photoURL: null, email: null, employmentDate: null, supervisorId: null, shiftId: null,
        weeklyOffDays: [], deviceUserId: null, branchId: callerBranch() ?? DEFAULT_BRANCH.id, careerLevel: 'trainee', phone: null, notes: e.jobTitle ? `مستورد من ملف Excel — الوظيفة في الملف: ${e.jobTitle}` : 'مستورد من ملف Excel', jobTitle: e.jobTitle ?? null,
        createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: c.uid,
      });
    }
    await b.commit();
  }
  await audit(c, 'employee.import', 'employee', 'bulk', { added: toAdd.length, skipped: skipped.length });
  return { added: toAdd.length, skipped, toAdd };
});

/** Opens a password-protected Excel (the attendance file is locked) and returns the plain file. Nothing is stored. */
export const unlockXlsx = callable<{ data: string; password: string }, { data: string }>(async (r) => {
  callerOf(r);
  const data = typeof r.data.data === 'string' ? r.data.data : '';
  if (!data || data.length > 14_000_000) throw new HttpsError('invalid-argument', 'الملف كبير أوي أو فاضي');
  const password = str(r.data.password, 100);
  if (!password) throw new HttpsError('invalid-argument', 'اكتب باسورد الملف');
  const oc = await import('officecrypto-tool');
  const buf = Buffer.from(data, 'base64');
  if (!oc.isEncrypted(buf)) return { data };
  try { return { data: (await oc.decrypt(buf, { password })).toString('base64') }; }
  catch { throw new HttpsError('invalid-argument', 'الباسورد غلط'); }
}, { timeoutSeconds: 60, memory: '512MiB' });
