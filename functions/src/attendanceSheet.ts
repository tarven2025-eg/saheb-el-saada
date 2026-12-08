/**
 * Daily attendance sheet (replaces the fingerprint device).
 * A supervisor uploads one file per day: code, name, check-in time, status (إذن / أجازة / غياب), note.
 * The client only parses the file; matching, late/absence decisions and saving happen here.
 */
import { callable, callerOf, db, FieldValue, HttpsError, audit, isDate, str, today, type Caller } from './common';
import { evaluateRow, pickShift, normCode, normName, type SheetRow, type SheetStatus } from '../../shared/dailySheet';
import { DEFAULT_SHIFTS, type ShiftDef } from '../../shared/attendance';
import { monthKey } from '../../shared/dates';
import { addDays } from '../../shared/srs';
import { atLeast, POSITIONS, DEFAULT_BRANCH, positionFromTitle } from '../../shared/roles';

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
    ...(typeof r?.date === 'string' && isDate(r.date) ? { date: r.date } : {}),
    ...(r?.mark === 'late' || r?.mark === 'present' ? { mark: r.mark } : {}),
  }));
}

/** Preview (dryRun) or save one day. Supervisors and managers. */
export const uploadDailyAttendance = callable<{ date: string; rows: unknown; dryRun?: boolean; fileName?: string }, {
  rows: PreviewRow[]; missing: { id: string; name: string; code: string }[]; saved: number;
  counts: Record<string, number>;
}>(async (r) => {
  const c = callerOf(r, 'supervisor');
  const date = r.data.date;
  if (!isDate(date)) throw new HttpsError('invalid-argument', 'التاريخ غلط');
  if (date > today()) throw new HttpsError('invalid-argument', 'مينفعش ترفع حضور ليوم لسه مجاش');
  if (date < addDays(today(), -62)) throw new HttpsError('invalid-argument', 'مينفعش ترفع حضور أقدم من شهرين');
  const month = monthKey(date);
  const rows = cleanRows(r.data.rows);
  const [empSnap, shifts] = await Promise.all([db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get(), loadShifts()]);
  const emps = empSnap.docs.filter((e) => e.get('accessRole') !== 'gm');
  const byCode = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
  for (const e of emps) {
    for (const k of [e.get('employeeCode'), e.get('deviceUserId')]) if (k) byCode.set(normCode(k), e);
  }
  addAltCodes(emps, byCode);
  const byName = new Map<string, FirebaseFirestore.QueryDocumentSnapshot[]>();
  for (const e of emps) { const k = normName(e.get('fullName')); byName.set(k, [...(byName.get(k) ?? []), e]); }
  const shiftById = new Map(shifts.map((s) => [s.id, s]));

  const seen = new Set<string>();
  const preview: PreviewRow[] = [];
  const writes: { id: string; data: Record<string, unknown> }[] = [];
  for (const row of rows) {
    let emp = row.code ? byCode.get(normCode(row.code)) : undefined;
    if (!emp && row.name) { const m = byName.get(normName(row.name)); if (m?.length === 1) emp = m[0]; }
    const base = { line: row.line, code: row.code, name: row.name, time: row.time, status: row.status, note: row.note };
    if (!emp) { preview.push({ ...base, employeeId: null, employeeName: null, labelAr: '—', lateMinutes: 0, excused: false, problem: 'مش متسجل في الموقع' }); continue; }
    if (seen.has(emp.id)) { preview.push({ ...base, employeeId: emp.id, employeeName: emp.get('fullName'), labelAr: '—', lateMinutes: 0, excused: false, problem: 'متكرر في الملف (اتحسب أول سطر بس)' }); continue; }
    seen.add(emp.id);
    const shift = pickShift(row.time, shiftById.get(emp.get('shiftId')) ?? null, shifts);
    const day = evaluateRow(date, row, shift);
    preview.push({ ...base, employeeId: emp.id, employeeName: emp.get('fullName'), labelAr: day.labelAr, lateMinutes: day.lateMinutes, excused: day.excused, problem: null });
    writes.push({
      id: `${emp.id}_${date}`,
      data: {
        employeeId: emp.id, employeeName: emp.get('fullName'), supervisorId: emp.get('supervisorId') ?? null, date, month,
        shiftId: day.shiftId, scheduledStart: day.scheduledStart, scheduledEnd: null, firstIn: day.firstIn, lastOut: null, punches: [],
        workedMinutes: 0, lateMinutes: day.lateMinutes, earlyLeaveMinutes: 0, overtimeMinutes: 0, status: day.status, flags: day.flags,
        excused: day.excused, corrected: false, correctionIds: [], note: row.note || null, source: 'daily_sheet',
        uploadedBy: c.uid, uploadedByName: c.name, computedAt: FieldValue.serverTimestamp(),
      },
    });
  }
  const missing = emps.filter((e) => !seen.has(e.id)).map((e) => ({ id: e.id, name: e.get('fullName') as string, code: e.get('employeeCode') as string }));
  const counts: Record<string, number> = {};
  for (const p of preview) { const k = p.problem ? 'مشكلة' : p.labelAr; counts[k] = (counts[k] ?? 0) + 1; }

  if (r.data.dryRun) return { rows: preview, missing, saved: 0, counts };
  if (!writes.length) throw new HttpsError('failed-precondition', 'مفيش ولا موظف في الملف اتعرف عليه.');
  // Locked months can't be changed.
  const locked = await db.collection('monthlyKPI').where('month', '==', month).where('locked', '==', true).get();
  const lockedIds = new Set(locked.docs.map((d) => d.get('employeeId') as string));
  const ok = writes.filter((w) => !lockedIds.has(w.data.employeeId as string));
  for (let i = 0; i < ok.length; i += 400) {
    const b = db.batch();
    ok.slice(i, i + 400).forEach((w) => b.set(db.collection('attendanceDays').doc(w.id), w.data));
    await b.commit();
  }
  await db.collection('attendanceUploads').doc(date).set({
    date, month, fileName: str(r.data.fileName, 200), rows: rows.length, saved: ok.length, counts, missing: missing.length,
    uploadedBy: c.uid, uploadedByName: c.name, uploadedAt: FieldValue.serverTimestamp(),
  });
  await audit(c, 'attendance.sheet_upload', 'attendanceUpload', date, { rows: rows.length, saved: ok.length, skippedLocked: writes.length - ok.length });
  return { rows: preview, missing, saved: ok.length, counts };
});

interface MonthEmp { employeeId: string; code: string; name: string; days: number; present: number; late: number; lateExcused: number; off: number; absentExcused: number; absentUnexcused: number; lateMinutes: number }

/**
 * Preview (dryRun) or save a whole period at once (e.g. the 26th → the 25th, uploaded on the 25th).
 * One row per employee per day: code, name, date, check-in time, status, note.
 */
export const uploadMonthAttendance = callable<{ rows: unknown; dryRun?: boolean; fileName?: string }, {
  from: string; to: string; employees: MonthEmp[]; problems: { line: number; code: string; name: string; date: string; problem: string }[];
  missing: { id: string; name: string; code: string }[]; saved: number; skippedLocked: number; counts: Record<string, number>;
}>(async (r) => {
  const c = callerOf(r, 'supervisor');
  const rows = cleanRows(r.data.rows, 6000);
  const [empSnap, shifts] = await Promise.all([db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get(), loadShifts()]);
  const emps = empSnap.docs.filter((e) => e.get('accessRole') !== 'gm');
  const byCode = new Map<string, FirebaseFirestore.QueryDocumentSnapshot>();
  for (const e of emps) for (const k of [e.get('employeeCode'), e.get('deviceUserId')]) if (k) byCode.set(normCode(k), e);
  addAltCodes(emps, byCode);
  const byName = new Map<string, FirebaseFirestore.QueryDocumentSnapshot[]>();
  for (const e of emps) { const k = normName(e.get('fullName')); byName.set(k, [...(byName.get(k) ?? []), e]); }
  const shiftById = new Map(shifts.map((s) => [s.id, s]));
  const minDate = addDays(today(), -62);

  const seen = new Set<string>();
  const per = new Map<string, MonthEmp>();
  const problems: { line: number; code: string; name: string; date: string; problem: string }[] = [];
  const writes: { id: string; data: Record<string, unknown> }[] = [];
  const counts: Record<string, number> = {};
  let from = '', to = '';
  for (const row of rows) {
    const date = row.date ?? '';
    const bad = (problem: string) => { problems.push({ line: row.line, code: row.code, name: row.name, date, problem }); counts['مشكلة'] = (counts['مشكلة'] ?? 0) + 1; };
    if (!date) { bad('مفيش تاريخ'); continue; }
    if (date > today()) { bad('يوم لسه مجاش'); continue; }
    if (date < minDate) { bad('أقدم من شهرين'); continue; }
    let emp = row.code ? byCode.get(normCode(row.code)) : undefined;
    if (!emp && row.name) { const m = byName.get(normName(row.name)); if (m?.length === 1) emp = m[0]; }
    if (!emp) { bad('مش متسجل في الموقع'); continue; }
    const key = `${emp.id}_${date}`;
    if (seen.has(key)) { bad('نفس الموظف ونفس اليوم متكرر (اتحسب أول سطر بس)'); continue; }
    seen.add(key);
    if (!from || date < from) from = date;
    if (!to || date > to) to = date;
    const shift = pickShift(row.time, shiftById.get(emp.get('shiftId')) ?? null, shifts);
    const day = evaluateRow(date, row, shift);
    counts[day.labelAr] = (counts[day.labelAr] ?? 0) + 1;
    const s = per.get(emp.id) ?? { employeeId: emp.id, code: String(emp.get('employeeCode') ?? ''), name: emp.get('fullName'), days: 0, present: 0, late: 0, lateExcused: 0, off: 0, absentExcused: 0, absentUnexcused: 0, lateMinutes: 0 };
    s.days++;
    if (day.status === 'present') s.present++;
    if (day.lateMinutes) { if (day.excused) s.lateExcused++; else { s.late++; s.lateMinutes += day.lateMinutes; } }
    if (day.status === 'off') s.off++;
    if (day.status === 'absent') { if (day.excused) s.absentExcused++; else s.absentUnexcused++; }
    per.set(emp.id, s);
    writes.push({
      id: key,
      data: {
        employeeId: emp.id, employeeName: emp.get('fullName'), supervisorId: emp.get('supervisorId') ?? null, date, month: monthKey(date),
        shiftId: day.shiftId, scheduledStart: day.scheduledStart, scheduledEnd: null, firstIn: day.firstIn, lastOut: null, punches: [],
        workedMinutes: 0, lateMinutes: day.lateMinutes, earlyLeaveMinutes: 0, overtimeMinutes: 0, status: day.status, flags: day.flags,
        excused: day.excused, corrected: false, correctionIds: [], note: row.note || null, source: 'month_sheet',
        uploadedBy: c.uid, uploadedByName: c.name, computedAt: FieldValue.serverTimestamp(),
      },
    });
  }
  const employees = [...per.values()].sort((a, b) => b.absentUnexcused - a.absentUnexcused || b.late - a.late || a.code.localeCompare(b.code, 'en', { numeric: true }));
  const missing = emps.filter((e) => !per.has(e.id)).map((e) => ({ id: e.id, name: e.get('fullName') as string, code: e.get('employeeCode') as string }));
  const out = { from, to, employees, problems: problems.slice(0, 200), missing, saved: 0, skippedLocked: 0, counts };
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
    ok.slice(i, i + 400).forEach((w) => b.set(db.collection('attendanceDays').doc(w.id), w.data));
    await b.commit();
  }
  await db.collection('attendanceUploads').doc(`period_${from}_${to}`).set({
    kind: 'month', from, to, fileName: str(r.data.fileName, 200), rows: rows.length, saved: ok.length, counts, missing: missing.length,
    uploadedBy: c.uid, uploadedByName: c.name, uploadedAt: FieldValue.serverTimestamp(),
  });
  await audit(c, 'attendance.month_upload', 'attendanceUpload', `period_${from}_${to}`, { rows: rows.length, saved: ok.length, skippedLocked: writes.length - ok.length });
  return { ...out, saved: ok.length, skippedLocked: writes.length - ok.length };
}, { timeoutSeconds: 300 });

/** Changes one employee's day (time / status / note), e.g. a permission told verbally. */
export const editAttendanceDay = callable<{ employeeId: string; date: string; time: string | null; status: SheetStatus; note?: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'supervisor');
  const emp = await db.collection('employees').doc(str(r.data.employeeId, 60)).get();
  if (!emp.exists) throw new HttpsError('not-found', 'الموظف مش موجود');
  // The supervisor (المشرف) handles attendance for the whole restaurant.
  const res = await uploadOne(c, emp, r.data);
  await audit(c, 'attendance.day_edit', 'attendanceDay', res, { status: r.data.status, time: r.data.time ?? null });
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
  const id = `${emp.id}_${d.date}`;
  await db.collection('attendanceDays').doc(id).set({
    employeeId: emp.id, employeeName: emp.get('fullName'), supervisorId: emp.get('supervisorId') ?? null, date: d.date, month,
    shiftId: day.shiftId, scheduledStart: day.scheduledStart, scheduledEnd: null, firstIn: day.firstIn, lastOut: null, punches: [],
    workedMinutes: 0, lateMinutes: day.lateMinutes, earlyLeaveMinutes: 0, overtimeMinutes: 0, status: day.status, flags: day.flags,
    excused: day.excused, corrected: true, correctionIds: [], note: row.note || null, source: 'daily_sheet',
    uploadedBy: c.uid, uploadedByName: c.name, computedAt: FieldValue.serverTimestamp(),
  });
  return id;
}

/** Codes and names for the ready-to-fill template (supervisors can't list all employees directly). */
export const attendanceTemplate = callable<Record<string, never>, { employees: { code: string; name: string }[] }>(async (r) => {
  callerOf(r, 'supervisor');
  const s = await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get();
  return { employees: s.docs.filter((e) => e.get('accessRole') !== 'gm').map((e) => ({ code: String(e.get('employeeCode') ?? ''), name: String(e.get('fullName') ?? '') })).sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true })) };
});

/** Adds employees from a file (code + name, optional job title). Existing codes are skipped. Managers only. */
export const importEmployees = callable<{ rows: { code: string; name: string; position?: string }[]; dryRun?: boolean }, { added: number; skipped: { code: string; name: string; reason: string }[]; toAdd: { code: string; name: string; positionId: string; jobTitle?: string }[] }>(async (r) => {
  const c = callerOf(r, 'manager');
  const rows = Array.isArray(r.data.rows) ? r.data.rows.slice(0, 500) : [];
  const existing = await db.collection('employees').get();
  const codes = new Set(existing.docs.flatMap((e) => [e.get('employeeCode'), e.get('deviceUserId')].filter(Boolean).map(normCode)));
  const skipped: { code: string; name: string; reason: string }[] = [];
  const toAdd: { code: string; name: string; positionId: string; jobTitle?: string }[] = [];
  for (const row of rows) {
    const code = str(row?.code, 20).trim();
    const name = str(row?.name, 120).trim();
    if (!code || !name) { skipped.push({ code, name, reason: 'ناقص كود أو اسم' }); continue; }
    if (codes.has(normCode(code))) { skipped.push({ code, name, reason: 'الكود متسجل قبل كده' }); continue; }
    codes.add(normCode(code));
    const p = normName(row?.position ?? '');
    const pos = positionFromTitle(String(row?.position ?? '')) ?? (p ? POSITIONS.find((x) => normName(x.titleAr) === p || normName(x.titleAr).includes(p) || p.includes(normName(x.titleAr.split('/')[0])))?.id : undefined);
    toAdd.push({ code, name, positionId: pos ?? 'waiter', jobTitle: str(row?.position, 60).trim() || undefined });
  }
  if (r.data.dryRun) return { added: 0, skipped, toAdd };
  for (let i = 0; i < toAdd.length; i += 400) {
    const b = db.batch();
    for (const e of toAdd.slice(i, i + 400)) {
      b.set(db.collection('employees').doc(), {
        employeeCode: e.code, fullName: e.name, positionId: e.positionId, department: POSITIONS.find((x) => x.id === e.positionId)!.department, family: POSITIONS.find((x) => x.id === e.positionId)!.family,
        accessRole: 'staff', status: 'unlinked', uid: null, photoURL: null, email: null, employmentDate: null, supervisorId: null, shiftId: null,
        weeklyOffDays: [], deviceUserId: null, branchId: DEFAULT_BRANCH.id, careerLevel: 'trainee', phone: null, notes: e.jobTitle ? `مستورد من ملف Excel — الوظيفة في الملف: ${e.jobTitle}` : 'مستورد من ملف Excel', jobTitle: e.jobTitle ?? null,
        createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: c.uid,
      });
    }
    await b.commit();
  }
  await audit(c, 'employee.import', 'employee', 'bulk', { added: toAdd.length, skipped: skipped.length });
  return { added: toAdd.length, skipped, toAdd };
});
