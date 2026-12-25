/**
 * Daily attendance sheet (replaces the fingerprint device).
 * A supervisor uploads one file per day: code, name, check-in time, status (إذن / أجازة / غياب), note.
 * The client only parses the file; matching, late/absence decisions and saving happen here.
 */
import { callable, callerOf, callerFor, dutiesOfCaller, dutyAssigned, db, FieldValue, HttpsError, audit, notify, notifyRole, getSetting, tellEmployee, isDate, str, today, type Caller, currentRid, assertInCallerBranch, allEmployees, branchNames, branchOfData, callerBranch, contentBranch, stayInOwnBranch } from './common';
import { evaluateRow, pickShift, normCode, normName, namesMatch, SHEET_STATUS_AR, type SheetRow, type SheetStatus } from '../../shared/dailySheet';
import { NOT_ON_SITE, codeHolder, sheetFinder, type CodedPerson } from '../../shared/staffCodes';
import { allCoded, codedPerson } from './staffCodes';
import { DEFAULT_SHIFTS, branchShifts, PENALTY_DAY_CHOICES, absencePenaltyOf, type ShiftDef } from '../../shared/attendance';
import { monthKey } from '../../shared/dates';
import { addDays } from '../../shared/srs';
import { atLeast, POSITIONS, positionFromTitle, isTrainingOnly } from '../../shared/roles';
import { crossCheckOff, sortChecks, type OffCheck, type OffCheckRow, type PlannedOff } from '../../shared/offCheck';
import { saturdayOf } from '../../shared/offSchedule';
import { SECTIONS, isSectionId, sectionOf } from '../../shared/sections';
import { withKpiDefaults, type KpiConfig } from '../../shared/kpi';
import { activeLeaves, leaveFields } from './leaves';
import { profilesOfTeam } from './profile';
import { kpiOn } from '../../shared/profile';
import { branchDocId } from '../../shared/branchScope';
import { sheetBranches } from './sectionUploads';

interface PreviewRow {
  line: number; code: string; name: string; employeeId: string | null; employeeName: string | null;
  time: string | null; status: SheetStatus; labelAr: string; lateMinutes: number; excused: boolean; problem: string | null; note: string;
  /** found by his code, but the file calls him something else */
  warn?: string;
}

/** The shifts each branch works with (see branchShifts). */
export async function loadShifts(): Promise<(branch: string) => ShiftDef[]> {
  const list = (await db.collection('shifts').get()).docs.map((d) => ({ ...(d.data() as Omit<ShiftDef, 'id'>), id: d.id }));
  const all = list.some((s) => !s.branchId) ? list : [...DEFAULT_SHIFTS, ...list];
  const done = new Map<string, ShiftDef[]>();
  return (branch) => { const s = done.get(branch) ?? branchShifts(all, branch); done.set(branch, s); return s; };
}
/** The shift a row is measured against: his own, else the closest one in his branch. */
function shiftFor(emp: FirebaseFirestore.DocumentSnapshot, time: string | null, shiftsOf: (branch: string) => ShiftDef[]): ShiftDef | null {
  const list = shiftsOf(branchOfData(emp.data()));
  return pickShift(time, list.find((s) => s.id === emp.get('shiftId')) ?? null, list);
}

/** Who uploads attendance files: whoever the GM gave the duty to (and the GM). Nobody named yet → supervisors and up. Below management, for his own branch only. */
async function uploaderOf(r: Parameters<typeof callerOf>[0]): Promise<Caller> {
  const c = callerOf(r);
  if (c.role === 'gm' || (await dutiesOfCaller(c)).includes('attendance_upload')) { await stayInOwnBranch(c); return c; }
  if (await dutyAssigned('attendance_upload')) throw new HttpsError('permission-denied', 'رفع ملف الحضور للمسؤول اللي المدير العام عيّنه بس.');
  if (!atLeast(c.role, 'supervisor')) throw new HttpsError('permission-denied', 'ليست لديك صلاحية لهذا الإجراء.');
  // A section manager handles his team's attendance day by day, but uploading the file isn't his.
  if (!atLeast(c.role, 'manager') && c.eid && isSectionId((await db.collection('employees').doc(c.eid).get()).get('managesSection'))) {
    throw new HttpsError('permission-denied', 'رفع ملف الحضور مش من صلاحيات مدير القسم.');
  }
  await stayInOwnBranch(c);
  return c;
}

type Snap = FirebaseFirestore.QueryDocumentSnapshot;
/** True when the employee had left before this date (suspended with a last working day). */
function afterLeaving(emp: Snap, date: string) {
  const left = emp.get('status') === 'suspended' ? emp.get('leftOn') : null;
  return typeof left === 'string' && date > left;
}

/** Why a name wasn't found. With one branch on screen he may still be in another one, so it doesn't say "not on the site". */
export const notFoundReason = (reason?: string) => (reason && reason !== NOT_ON_SITE ? reason : callerBranch() ? 'مش متسجل في الفرع ده' : NOT_ON_SITE);

/** Finds who each row means: the code, confirmed by the name (short names, saved aliases, job column to break ties). */
export function employeeFinder(emps: Snap[], others: CodedPerson[] = []) {
  const byId = new Map(emps.map((e) => [e.id, e]));
  const find = sheetFinder(emps.map(codedPerson), others);
  return (row: { code?: string; name?: string; job?: string }): { emp?: Snap; reason?: string; warn?: string } => { const { id, ...said } = find(row); return { emp: id ? byId.get(id) : undefined, ...said }; };
}
/** With one branch on screen, the people of the others: the same code can be somebody else's there, and a row of theirs must never count for whoever has the code here. */
export const otherBranchPeople = async (): Promise<CodedPerson[]> => { const here = callerBranch(); return here ? (await allCoded()).filter((p) => p.branchId !== here) : []; };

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
  const [empSnap, shiftsOf, leaves] = await Promise.all([db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked', 'suspended']).get(), loadShifts(), activeLeaves()]);
  // Someone who left is still matched (his days up to the last working day count), but nothing after it.
  const emps = empSnap.docs.filter((e) => e.get('accessRole') !== 'gm' && (e.get('status') !== 'suspended' || typeof e.get('leftOn') === 'string'));
  const find = employeeFinder(emps, await otherBranchPeople());

  const seen = new Set<string>();
  const preview: PreviewRow[] = [];
  const writes: { id: string; data: Record<string, unknown> }[] = [];
  const checkRows: OffCheckRow[] = [];
  for (const row of rows) {
    const { emp, reason, warn } = find(row);
    if (emp && isTrainingOnly(emp.get('positionId'), currentRid())) continue; // kitchen: training only, attendance not tracked
    if (emp && afterLeaving(emp, date)) continue; // he had already left that day
    const base = { line: row.line, code: row.code, name: row.name, time: row.time, status: row.status, note: row.note };
    if (!emp) { preview.push({ ...base, employeeId: null, employeeName: null, labelAr: '—', lateMinutes: 0, excused: false, problem: notFoundReason(reason) }); continue; }
    if (seen.has(emp.id)) { preview.push({ ...base, employeeId: emp.id, employeeName: emp.get('fullName'), labelAr: '—', lateMinutes: 0, excused: false, problem: 'متكرر في الملف (اتحسب أول سطر بس)' }); continue; }
    seen.add(emp.id);
    const shift = shiftFor(emp, row.time, shiftsOf);
    const day = evaluateRow(date, row, shift);
    const lv = leaveFields(leaves, emp.id, date, day.status, day.excused);
    preview.push({ ...base, employeeId: emp.id, employeeName: emp.get('fullName'), labelAr: lv.leaveId ? `غياب بإذن (${lv.leaveReason})` : day.labelAr, lateMinutes: day.lateMinutes, excused: day.excused || !!lv.leaveId, problem: null, ...(warn ? { warn } : {}) });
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
  const branches = fileBranches(emps, seen);
  const missing = emps.filter((e) => !seen.has(e.id) && !afterLeaving(e, date) && branches.has(branchOfData(e.data()))).map((e) => ({ id: e.id, name: e.get('fullName') as string, code: e.get('employeeCode') as string }));
  const counts: Record<string, number> = {};
  for (const p of preview) { const k = p.problem ? 'مشكلة' : p.labelAr; counts[k] = (counts[k] ?? 0) + 1; }

  // One day can't tell "too many off days this month" — the month file does that.
  const branchOf = new Map(emps.map((e) => [e.id, branchOfData(e.data())]));
  const offChecks = (await offScheduleChecks(checkRows, date, date, branchOf, Infinity)).slice(0, 300);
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
  await Promise.all([...branches].map((branchId) => db.collection('attendanceUploads').doc(branchDocId(date, branchId)).set({
    date, month, branchId, fileName: str(r.data.fileName, 200), rows: rows.length, saved: ok.filter((w) => branchOf.get(w.data.employeeId as string) === branchId).length, counts, missing: missing.filter((m) => branchOf.get(m.id) === branchId).length,
    uploadedBy: c.uid, uploadedByName: c.name, uploadedAt: FieldValue.serverTimestamp(),
  })));
  await audit(c, 'attendance.sheet_upload', 'attendanceUpload', date, { rows: rows.length, saved: ok.length, skippedLocked: writes.length - ok.length });
  return { rows: preview, missing, saved: ok.length, counts, offChecks };
});

/** The branches this file is about: the one on screen, else those of the people found in it (nobody found: all of them). */
const fileBranches = (emps: Snap[], found: { has: (id: string) => boolean }) => {
  const here = emps.filter((e) => found.has(e.id));
  return sheetBranches(here.length ? here : emps);
};

interface MonthEmp { employeeId: string; code: string; name: string; days: number; present: number; late: number; lateExcused: number; off: number; absentExcused: number; absentUnexcused: number; lateMinutes: number }

/**
 * Preview (dryRun) or save a whole period at once (e.g. the 26th → the 25th, uploaded on the 25th).
 * One row per employee per day: code, name, date, check-in time, status, note.
 */
export const uploadMonthAttendance = callable<{ rows: unknown; dryRun?: boolean; fileName?: string }, {
  from: string; to: string; employees: MonthEmp[]; problems: { line: number; code: string; name: string; date: string; problem: string }[];
  missing: { id: string; name: string; code: string }[]; saved: number; skippedLocked: number; counts: Record<string, number>; offChecks: OffCheck[];
  /** once a person: found by his code, but the file calls him something else */
  warnings: { line: number; code: string; name: string; warn: string }[];
}>(async (r) => {
  const c = await uploaderOf(r);
  const rows = cleanRows(r.data.rows, 6000);
  const [empSnap, shiftsOf, leaves] = await Promise.all([db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked', 'suspended']).get(), loadShifts(), activeLeaves()]);
  // Someone who left is still matched (his days up to the last working day count), but nothing after it.
  const emps = empSnap.docs.filter((e) => e.get('accessRole') !== 'gm' && (e.get('status') !== 'suspended' || typeof e.get('leftOn') === 'string'));
  const find = employeeFinder(emps, await otherBranchPeople());
  const minDate = addDays(today(), -62);

  const seen = new Set<string>();
  const per = new Map<string, MonthEmp>();
  const problems: { line: number; code: string; name: string; date: string; problem: string }[] = [];
  const writes: { id: string; data: Record<string, unknown> }[] = [];
  const checkRows: OffCheckRow[] = [];
  const counts: Record<string, number> = {};
  const warnings = new Map<string, { line: number; code: string; name: string; warn: string }>();
  let from = '', to = '';
  for (const row of rows) {
    const date = row.date ?? '';
    const bad = (problem: string) => { problems.push({ line: row.line, code: row.code, name: row.name, date, problem }); counts['مشكلة'] = (counts['مشكلة'] ?? 0) + 1; };
    if (!date) { bad('مفيش تاريخ'); continue; }
    if (date > today()) { bad('يوم لسه مجاش'); continue; }
    if (date < minDate) { bad('أقدم من شهرين'); continue; }
    const { emp, reason, warn } = find(row);
    if (emp && isTrainingOnly(emp.get('positionId'), currentRid())) continue; // kitchen: training only
    if (emp && afterLeaving(emp, date)) { counts['بعد ما ساب (اتشال)'] = (counts['بعد ما ساب (اتشال)'] ?? 0) + 1; continue; }
    if (!emp) { bad(notFoundReason(reason)); continue; }
    const key = `${emp.id}_${date}`;
    if (seen.has(key)) { bad('نفس الموظف ونفس اليوم متكرر (اتحسب أول سطر بس)'); continue; }
    seen.add(key);
    if (warn && !warnings.has(emp.id)) warnings.set(emp.id, { line: row.line, code: row.code, name: row.name, warn });
    if (!from || date < from) from = date;
    if (!to || date > to) to = date;
    const shift = shiftFor(emp, row.time, shiftsOf);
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
  const branches = fileBranches(emps, per);
  const branchOf = new Map(emps.map((e) => [e.id, branchOfData(e.data())]));
  const missing = emps.filter((e) => !per.has(e.id) && e.get('status') !== 'suspended' && branches.has(branchOf.get(e.id)!)).map((e) => ({ id: e.id, name: e.get('fullName') as string, code: e.get('employeeCode') as string }));
  const offChecks = from ? await offScheduleChecks(checkRows, from, to, branchOf) : [];
  const out = { from, to, employees, problems: problems.slice(0, 200), missing, saved: 0, skippedLocked: 0, counts, offChecks: offChecks.slice(0, 300), warnings: [...warnings.values()] };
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
  await Promise.all([...branches].map((branchId) => db.collection('attendanceUploads').doc(branchDocId(`period_${from}_${to}`, branchId)).set({
    kind: 'month', from, to, branchId, fileName: str(r.data.fileName, 200), rows: rows.length, saved: ok.filter((w) => branchOf.get(w.data.employeeId as string) === branchId).length, counts, missing: missing.filter((m) => branchOf.get(m.id) === branchId).length, offChecks: offChecks.length,
    uploadedBy: c.uid, uploadedByName: c.name, uploadedAt: FieldValue.serverTimestamp(),
  })));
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

/** Compares the month's attendance with the weekly off-days tables of each person's branch (warnings only — the file is the final word). */
async function offScheduleChecks(rows: OffCheckRow[], from: string, to: string, branchOf: Map<string, string>, allowance?: number): Promise<OffCheck[]> {
  const [plan, ups, kcfg] = await Promise.all([
    db.collection('offSchedule').where('date', '>=', from).where('date', '<=', to).get(),
    db.collection('offScheduleUploads').where('weekStart', '>=', saturdayOf(from)).where('weekStart', '<=', to).get(),
    getSetting<Partial<KpiConfig>>('kpi', {}),
  ]);
  const secAr = (s: string | null) => (s && isSectionId(s) ? SECTIONS[s].ar : 'المطعم');
  const planned = new Map<string, PlannedOff>(plan.docs.map((d) => [`${d.get('employeeId')}_${d.get('date')}`, { byName: String(d.get('byName') ?? ''), sectionAr: secAr(d.get('section') ?? null) }]));
  const allowed = allowance ?? withKpiDefaults(kcfg).attendance.monthlyOffDays;
  const inBranch = new Map<string, OffCheckRow[]>();
  for (const x of rows) { const b = branchOf.get(x.employeeId) ?? branchOfData(null); inBranch.set(b, [...(inBranch.get(b) ?? []), x]); }
  return sortChecks([...inBranch].flatMap(([branch, list]) => {
    const tables = new Set(ups.docs.filter((d) => branchOfData(d.data()) === branch).map((d) => (d.get('section') ? `${d.get('weekStart')}_${d.get('section')}` : String(d.get('weekStart')))));
    return crossCheckOff(list, planned, tables, allowed, secAr);
  }));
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
  await audit(c, 'attendance.day_edit', 'attendanceDay', res, { employeeId: emp.id, status: r.data.status, time: r.data.time ?? null });
  await tellEmployee(emp, c, 'attendance_edit', 'حضورك اتعدّل 📋', `يوم ${r.data.date}: ${SHEET_STATUS_AR[r.data.status] ?? r.data.status}${r.data.time ? ` (${r.data.time})` : ''}${r.data.note ? ` — ${str(r.data.note, 200)}` : ''}`, '/attendance', 'info');
  return { ok: true };
});

async function uploadOne(c: Caller, emp: FirebaseFirestore.DocumentSnapshot, d: { date: string; time: string | null; status: SheetStatus; note?: string }) {
  if (!isDate(d.date) || d.date > today()) throw new HttpsError('invalid-argument', 'التاريخ غلط');
  const month = monthKey(d.date);
  const k = await db.collection('monthlyKPI').doc(`${emp.id}_${month}`).get();
  if (k.exists && k.get('locked')) throw new HttpsError('failed-precondition', 'الشهر ده اتقفل.');
  const [row] = cleanRows([{ line: 1, code: '', name: '', time: d.time, status: d.status, note: d.note }]);
  const shift = shiftFor(emp, row.time, await loadShifts());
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
  const emp = await db.collection('employees').doc(String(d.get('employeeId'))).get();
  if (emp.exists) assertInCallerBranch(emp.id, emp.data());
  if (d.get('status') !== 'absent' || d.get('excused')) throw new HttpsError('failed-precondition', 'الجزاء ده للغياب بدون إذن بس');
  const k = await db.collection('monthlyKPI').doc(`${d.get('employeeId')}_${d.get('month')}`).get();
  if (k.exists && k.get('locked')) throw new HttpsError('failed-precondition', 'الشهر ده اتقفل.');
  const before = absencePenaltyOf(d.data() ?? {});
  await ref.update({ penaltyDays: days, penaltyBy: c.uid, penaltyByName: c.name, penaltyAt: FieldValue.serverTimestamp() });
  await audit(c, 'attendance.absence_penalty', 'attendanceDay', d.id, { employeeId: d.get('employeeId'), from: before, to: days });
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

/**
 * Adds employees from a file (code + name, optional job title) to the branch on screen, or to `branchId` when every branch
 * is. Codes that branch already uses are skipped; another branch's staff and codes are never touched. Managers only.
 */
export const importEmployees = callable<{ rows: { code: string; name: string; position?: string }[]; dryRun?: boolean; branchId?: string }, { added: number; skipped: { code: string; name: string; reason: string }[]; toAdd: { code: string; name: string; positionId: string; jobTitle?: string }[] }>(async (r) => {
  const c = callerOf(r, 'manager');
  const rows = Array.isArray(r.data.rows) ? r.data.rows.slice(0, 500) : [];
  const branches = await branchNames();
  const picked = str(r.data.branchId, 60);
  if (picked && !branches.has(picked) && !(await db.collection('branches').doc(picked).get()).exists) throw new HttpsError('not-found', 'الفرع ده مش موجود. حدّث الصفحة وجرّب تاني.');
  const branchId = callerBranch() ?? (picked || contentBranch()); // none picked: the main one
  const { docs } = await allEmployees().get();
  const hasDevice = new Set(docs.filter((d) => d.get('deviceUserId')).map((d) => d.id));
  const everyone = docs.map(codedPerson);
  const here = everyone.filter((p) => p.branchId === branchId);
  const inFile = new Set<string>();
  const skipped: { code: string; name: string; reason: string }[] = [];
  const toAdd: { code: string; name: string; positionId: string; jobTitle?: string }[] = [];
  const attach: { id: string; code: string }[] = [];
  for (const row of rows) {
    const code = str(row?.code, 20).trim();
    const name = str(row?.name, 120).trim();
    if (!code || !name) { skipped.push({ code, name, reason: 'ناقص كود أو اسم' }); continue; }
    if (inFile.has(normCode(code))) { skipped.push({ code, name, reason: 'الكود متكرر في الملف' }); continue; }
    const owner = codeHolder(here, code, branchId);
    if (owner) { skipped.push({ code, name, reason: namesMatch(name, owner.name) ? 'الكود متسجل قبل كده' : `الكود مع «${owner.name}» في الفرع ده` }); continue; }
    // Already in this branch under the same name: never a second record. No fingerprint code yet → this one becomes his.
    const same = here.filter((p) => normName(p.name) === normName(name));
    if (same.length) {
      if (same.length === 1 && !hasDevice.has(same[0].id)) { attach.push({ id: same[0].id, code: normCode(code) }); hasDevice.add(same[0].id); inFile.add(normCode(code)); skipped.push({ code, name, reason: 'موجود بالفعل — الكود هيتربط بيه' }); }
      else skipped.push({ code, name, reason: 'الاسم موجود بالفعل' });
      continue;
    }
    // The same name in another branch: most likely him, moving. Nobody ends up in two branches by mistake.
    const away = everyone.find((p) => p.branchId !== branchId && normName(p.name) === normName(name));
    if (away) { skipped.push({ code, name, reason: `متسجل في ${branches.has(away.branchId) ? `«${branches.get(away.branchId)}»` : 'فرع تاني'}. لو هو نفس الشخص انقله من ملفه، ولو حد تاني ضيفه لوحده` }); continue; }
    inFile.add(normCode(code));
    const p = normName(row?.position ?? '');
    const pos = positionFromTitle(String(row?.position ?? '')) ?? (p ? POSITIONS.find((x) => normName(x.titleAr) === p || normName(x.titleAr).includes(p) || p.includes(normName(x.titleAr.split('/')[0])))?.id : undefined);
    toAdd.push({ code, name, positionId: pos ?? 'waiter', jobTitle: str(row?.position, 60).trim() || undefined });
  }
  if (r.data.dryRun) return { added: 0, skipped, toAdd };
  for (const a of attach) await db.collection('employees').doc(a.id).update({ deviceUserId: a.code, updatedAt: FieldValue.serverTimestamp() });
  for (let i = 0; i < toAdd.length; i += 400) {
    const b = db.batch();
    for (const e of toAdd.slice(i, i + 400)) {
      b.set(db.collection('employees').doc(), {
        employeeCode: e.code, fullName: e.name, positionId: e.positionId, department: POSITIONS.find((x) => x.id === e.positionId)!.department, family: POSITIONS.find((x) => x.id === e.positionId)!.family,
        accessRole: 'staff', status: 'unlinked', uid: null, photoURL: null, email: null, employmentDate: null, supervisorId: null, shiftId: null,
        weeklyOffDays: [], deviceUserId: null, branchId, careerLevel: 'trainee', phone: null, notes: e.jobTitle ? `مستورد من ملف Excel — الوظيفة في الملف: ${e.jobTitle}` : 'مستورد من ملف Excel', jobTitle: e.jobTitle ?? null,
        createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: c.uid,
      });
    }
    await b.commit();
  }
  await audit(c, 'employee.import', 'employee', 'bulk', { added: toAdd.length, skipped: skipped.length, branchId });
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
