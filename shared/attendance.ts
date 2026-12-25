/**
 * Attendance engine — device-agnostic.
 * All times are restaurant-local wall-clock strings "YYYY-MM-DDTHH:mm:ss"
 * (ZKTeco devices report local time; no timezone conversion is applied).
 */
export type PunchType = 'in' | 'out' | 'break_out' | 'break_in' | 'ot_in' | 'ot_out' | 'unknown';

export interface Punch {
  id?: string;
  deviceId: string;
  deviceUserId: string; // PIN / enrollment number on the device
  ts: string; // local "YYYY-MM-DDTHH:mm:ss"
  type: PunchType;
  source: 'zk_adms' | 'zk_connector' | 'csv_import' | 'manual';
  verifyMode?: string;
}

export interface ShiftDef {
  id: string;
  nameAr: string;
  start: string; // "HH:mm"
  end: string; // "HH:mm" (end <= start ⇒ overnight)
  graceMinutes: number;
  earlyLeaveGraceMinutes: number;
  breakMinutes: number;
  overtimeAfterMinutes: number;
  /** The branch it belongs to (none = the restaurant's: every branch starts from these). */
  branchId?: string | null;
  /** A branch's own version of the restaurant's shift with this id. */
  of?: string | null;
}

/** The shifts one branch works with: the restaurant's, in the branch's own version where it changed them (known by the same id), and the ones it added. */
export function branchShifts<T extends { id: string; branchId?: string | null; of?: string | null }>(all: T[], branch: string): T[] {
  const own = all.filter((s) => s.branchId === branch);
  const changed = new Map(own.filter((s) => s.of).map((s) => [s.of!, s]));
  return [...all.filter((s) => !s.branchId).map((s) => { const v = changed.get(s.id); return v ? { ...v, id: s.id } : s; }), ...own.filter((s) => !s.of)];
}

export interface DayResult {
  date: string; // business date (shift start date)
  shiftId: string | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  firstIn: string | null;
  lastOut: string | null;
  punches: string[];
  workedMinutes: number;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  overtimeMinutes: number;
  status: 'present' | 'absent' | 'missing_in' | 'missing_out' | 'off' | 'unscheduled_work';
  flags: string[];
}

/** Device status codes (ZKTeco attendance state). Verify per device model before relying on them. */
export function zkStatusToType(code: string | number | undefined): PunchType {
  switch (String(code ?? '').trim()) {
    case '0': return 'in';
    case '1': return 'out';
    case '2': return 'break_out';
    case '3': return 'break_in';
    case '4': return 'ot_in';
    case '5': return 'ot_out';
    default: return 'unknown';
  }
}

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
};

export function parseLocal(ts: string): number {
  // Treat local wall clock as UTC to get monotonic minutes without TZ shifts.
  const norm = ts.replace(' ', 'T');
  const d = Date.parse(norm.length === 16 ? norm + ':00Z' : norm + 'Z');
  if (Number.isNaN(d)) throw new Error(`Invalid timestamp: ${ts}`);
  return Math.floor(d / 60000);
}
export function fmtLocal(min: number): string {
  return new Date(min * 60000).toISOString().slice(0, 19);
}
/** Deterministic id → re-sending the same punch can never create a duplicate record. */
export function punchId(p: Pick<Punch, 'deviceId' | 'deviceUserId' | 'ts'>): string {
  return `${p.deviceId}_${p.deviceUserId}_${p.ts.replace(/[^0-9]/g, '')}`.replace(/[^A-Za-z0-9_-]/g, '-');
}

export function shiftWindow(date: string, shift: ShiftDef) {
  const startMin = parseLocal(`${date}T${shift.start}:00`);
  let endMin = parseLocal(`${date}T${shift.end}:00`);
  if (endMin <= startMin) endMin += 24 * 60; // overnight
  return { startMin, endMin, overnight: toMinutes(shift.end) <= toMinutes(shift.start) };
}

/** Collapses accidental double-taps (same person within `withinMinutes`). */
export function dedupePunches(punches: Punch[], withinMinutes = 2): Punch[] {
  const sorted = [...punches].sort((a, b) => a.ts.localeCompare(b.ts));
  const out: Punch[] = [];
  for (const p of sorted) {
    const prev = out[out.length - 1];
    if (prev && prev.deviceUserId === p.deviceUserId && parseLocal(p.ts) - parseLocal(prev.ts) <= withinMinutes && (prev.type === p.type || p.type === 'unknown' || prev.type === 'unknown')) continue;
    out.push(p);
  }
  return out;
}

/** Pairs punches into work intervals using explicit types when available, otherwise alternation. */
export function pairIntervals(punches: Punch[]): { intervals: [number, number][]; danglingIn: number | null; orphanOut: number[] } {
  const intervals: [number, number][] = [];
  const orphanOut: number[] = [];
  let open: number | null = null;
  const typed = punches.some((p) => p.type !== 'unknown');
  punches.forEach((p, idx) => {
    const t = parseLocal(p.ts);
    const isIn = typed ? ['in', 'break_in', 'ot_in'].includes(p.type) || (p.type === 'unknown' && open === null) : idx % 2 === 0;
    if (isIn) {
      if (open === null) open = t; // repeated "in" keeps the first
    } else if (open !== null) {
      intervals.push([open, t]);
      open = null;
    } else orphanOut.push(t);
  });
  return { intervals, danglingIn: open, orphanOut };
}

export function computeDay(date: string, shift: ShiftDef | null, punchesAll: Punch[], opts: { earlyWindowMin?: number; lateWindowMin?: number } = {}): DayResult {
  const earlyWin = opts.earlyWindowMin ?? 240;
  const lateWin = opts.lateWindowMin ?? 360;
  let lo: number, hi: number;
  let win: ReturnType<typeof shiftWindow> | null = null;
  if (shift) {
    win = shiftWindow(date, shift);
    lo = win.startMin - earlyWin;
    hi = win.endMin + lateWin;
  } else {
    lo = parseLocal(`${date}T04:00:00`);
    hi = lo + 24 * 60;
  }
  const punches = dedupePunches(punchesAll.filter((p) => {
    const t = parseLocal(p.ts);
    return t >= lo && t < hi;
  }));
  const base: DayResult = {
    date, shiftId: shift?.id ?? null,
    scheduledStart: win ? fmtLocal(win.startMin) : null,
    scheduledEnd: win ? fmtLocal(win.endMin) : null,
    firstIn: null, lastOut: null, punches: punches.map((p) => p.ts),
    workedMinutes: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeMinutes: 0,
    status: shift ? 'absent' : 'off', flags: [],
  };
  if (!punches.length) return base;

  const { intervals, danglingIn, orphanOut } = pairIntervals(punches);
  const firstIn = intervals[0]?.[0] ?? danglingIn ?? null;
  const lastOut = intervals.length ? intervals[intervals.length - 1][1] : null;
  base.firstIn = firstIn != null ? fmtLocal(firstIn) : null;
  base.lastOut = lastOut != null && (danglingIn == null || lastOut > danglingIn) ? fmtLocal(lastOut) : null;
  let worked = intervals.reduce((s, [a, b]) => s + (b - a), 0);
  if (shift && worked > 6 * 60) worked -= shift.breakMinutes;
  base.workedMinutes = Math.max(0, worked);

  if (danglingIn != null) { base.status = 'missing_out'; base.flags.push('بصمة انصراف ناقصة'); }
  else if (orphanOut.length && !intervals.length) { base.status = 'missing_in'; base.flags.push('بصمة حضور ناقصة'); }
  else base.status = shift ? 'present' : 'unscheduled_work';
  if (orphanOut.length && intervals.length) base.flags.push('بصمة انصراف إضافية بدون حضور مقابل');

  if (shift && win) {
    if (firstIn != null) {
      const late = firstIn - win.startMin;
      if (late > shift.graceMinutes) base.lateMinutes = late;
    }
    if (base.lastOut && lastOut != null) {
      const early = win.endMin - lastOut;
      if (early > shift.earlyLeaveGraceMinutes) base.earlyLeaveMinutes = early;
    }
    const scheduled = win.endMin - win.startMin - (win.endMin - win.startMin > 6 * 60 ? shift.breakMinutes : 0);
    const extra = base.workedMinutes - scheduled;
    if (extra > shift.overtimeAfterMinutes) base.overtimeMinutes = extra;
    if (base.lateMinutes) base.flags.push(`تأخير ${base.lateMinutes} دقيقة`);
    if (base.earlyLeaveMinutes) base.flags.push(`انصراف مبكر ${base.earlyLeaveMinutes} دقيقة`);
    if (win.overnight) base.flags.push('وردية ليلية ممتدة لليوم التالي');
  }
  return base;
}

/** Picks the shift whose start is closest to the first punch of the day (for employees without a fixed shift). */
export function matchShift(date: string, punches: Punch[], shifts: ShiftDef[]): ShiftDef | null {
  const dayPunches = punches.filter((p) => p.ts.startsWith(date)).sort((a, b) => a.ts.localeCompare(b.ts));
  if (!dayPunches.length || !shifts.length) return null;
  const first = parseLocal(dayPunches[0].ts);
  let best: ShiftDef | null = null, bestDiff = Infinity;
  for (const s of shifts) {
    const d = Math.abs(first - shiftWindow(date, s).startMin);
    if (d < bestDiff) { bestDiff = d; best = s; }
  }
  return bestDiff <= 4 * 60 ? best : null;
}

export interface MonthSummary {
  scheduledDays: number; presentDays: number; unexcusedAbsences: number; lateArrivals: number; earlyDepartures: number;
  unresolvedMissingPunches: number; lateMinutes: number; workedMinutes: number; overtimeMinutes: number; dayIds: string[];
  /** Days off taken this month (fixed rest days + absences covered by the monthly allowance). */
  offDays: number;
  /** Allowance days not taken — paid with the salary. */
  offUnused: number;
  /** Absent days that were counted as the employee's day off (not as absence). */
  offFromAbsenceIds: string[];
  /** Absences with permission (each costs one day's wage). */
  excusedAbsences: number;
  /** Penalty days for the unexcused absences: 3 per day by default, unless the manager lowered it (1 or 0). */
  absencePenaltyDays: number;
}

/** Absence without permission → an automatic 3-day penalty (the manager can lower it to 1 day or remove it). */
export const UNEXCUSED_ABSENCE_PENALTY_DAYS = 3;
/** Absence with permission → one day. */
export const EXCUSED_ABSENCE_DAYS = 1;
/** What the manager may set the penalty of one unexcused absence day to. */
export const PENALTY_DAY_CHOICES = [0, 1, 3] as const;
/** Penalty days of one unexcused absence day (the manager's choice when set, else the default 3). */
export const absencePenaltyOf = (d: { penaltyDays?: number | null }) =>
  typeof d.penaltyDays === 'number' && (PENALTY_DAY_CHOICES as readonly number[]).includes(d.penaltyDays) ? d.penaltyDays : UNEXCUSED_ABSENCE_PENALTY_DAYS;

/** Each employee is entitled to this many days off per month (one per week). Unused days are paid. */
export const DEFAULT_MONTHLY_OFF_DAYS = 4;

export function summarizeMonth(days: (DayResult & { id?: string; excused?: boolean; corrected?: boolean; source?: string; penaltyDays?: number | null; leaveId?: string | null })[], offAllowance: number = DEFAULT_MONTHLY_OFF_DAYS): MonthSummary {
  const s: MonthSummary = { scheduledDays: 0, presentDays: 0, unexcusedAbsences: 0, lateArrivals: 0, earlyDepartures: 0, unresolvedMissingPunches: 0, lateMinutes: 0, workedMinutes: 0, overtimeMinutes: 0, dayIds: [], offDays: 0, offUnused: 0, offFromAbsenceIds: [], excusedAbsences: 0, absencePenaltyDays: 0 };
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  s.offDays = sorted.filter((d) => d.status === 'off').length;
  for (const d of sorted) {
    if (d.id) s.dayIds.push(d.id);
    if (['present', 'missing_out', 'missing_in', 'unscheduled_work'].includes(d.status)) s.presentDays++;
    if (d.status === 'absent' && d.leaveId) {
      // A leave given ahead by his section manager (exams, sickness…): it uses his monthly days off first,
      // then each remaining day counts as an absence with permission (one day).
      if (s.offDays < offAllowance) { s.offDays++; if (d.id) s.offFromAbsenceIds.push(d.id); }
      else s.excusedAbsences++;
      if (d.shiftId) s.scheduledDays++;
      continue;
    }
    if (d.status === 'absent' && !d.excused) {
      // The monthly day-off allowance covers absences first (flexible weekly day off).
      // Days written by a supervisor in the daily sheet are taken as written (he marks أجازة himself).
      if (d.source !== 'daily_sheet' && d.source !== 'month_sheet' && s.offDays < offAllowance) { s.offDays++; if (d.id) s.offFromAbsenceIds.push(d.id); continue; }
      s.unexcusedAbsences++;
      s.absencePenaltyDays += absencePenaltyOf(d);
    }
    if (d.status === 'absent' && d.excused) s.excusedAbsences++;
    if (d.shiftId) s.scheduledDays++;
    if (d.lateMinutes > 0 && !d.excused) { s.lateArrivals++; s.lateMinutes += d.lateMinutes; }
    if (d.earlyLeaveMinutes > 0 && !d.excused) s.earlyDepartures++;
    if ((d.status === 'missing_in' || d.status === 'missing_out') && !d.corrected) s.unresolvedMissingPunches++;
    s.workedMinutes += d.workedMinutes;
    s.overtimeMinutes += d.overtimeMinutes;
  }
  s.offUnused = Math.max(0, offAllowance - s.offDays);
  return s;
}

// ───────────── Parsers ─────────────

/**
 * Parses ZKTeco ADMS/"push" ATTLOG body lines:
 *   PIN \t YYYY-MM-DD HH:MM:SS \t status \t verify \t workcode ...
 * Field order must be verified against the actual device firmware.
 */
export function parseAttlog(body: string, deviceId: string): { punches: Punch[]; errors: string[] } {
  const punches: Punch[] = [];
  const errors: string[] = [];
  body.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const f = line.split('\t');
    if (f.length < 2 || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(f[1].trim())) {
      errors.push(`سطر ${i + 1}: صيغة غير معروفة`);
      return;
    }
    const ts = f[1].trim().replace(' ', 'T');
    punches.push({ deviceId, deviceUserId: f[0].trim(), ts: ts.length === 16 ? ts + ':00' : ts, type: zkStatusToType(f[2]), verifyMode: f[3]?.trim(), source: 'zk_adms' });
  });
  return { punches, errors };
}

function splitCsvLine(line: string, delim: string): string[] {
  const out: string[] = [];
  let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const H = {
  id: ['ac-no.', 'ac-no', 'no.', 'pin', 'user id', 'userid', 'emp no', 'employee id', 'enroll number', 'badgenumber', 'رقم', 'كود', 'employeecode', 'device_user_id'],
  datetime: ['time', 'datetime', 'date time', 'checktime', 'timestamp', 'التاريخ والوقت', 'الوقت'],
  date: ['date', 'التاريخ'],
  clock: ['clock', 'hour', 'ساعة'],
  state: ['state', 'status', 'checktype', 'punch', 'type', 'الحالة'],
  device: ['device', 'device id', 'sn', 'machine', 'terminal'],
};

function normalizeDateTime(raw: string): string | null {
  const s = raw.trim().replace(/\//g, '-');
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (m) return build(m[1], m[2], m[3], m[4], m[5], m[6], m[7]);
  m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i); // DD-MM-YYYY
  if (m) return build(m[3], m[2], m[1], m[4], m[5], m[6], m[7]);
  return null;
  function build(y: string, mo: string, d: string, h: string, mi: string, se?: string, ap?: string) {
    let hh = Number(h);
    if (ap) { const pm = ap.toUpperCase() === 'PM'; if (pm && hh < 12) hh += 12; if (!pm && hh === 12) hh = 0; }
    const p2 = (x: string | number) => String(x).padStart(2, '0');
    return `${y}-${p2(mo)}-${p2(d)}T${p2(hh)}:${p2(mi)}:${p2(se ?? '00')}`;
  }
}

/** Manual-import mode: parses common ZKTeco/attendance-software CSV exports. */
export function parseAttendanceCsv(text: string, fallbackDeviceId = 'csv'): { punches: Punch[]; errors: string[]; columns: Record<string, number> } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return { punches: [], errors: ['الملف فارغ'], columns: {} };
  const delim = [',', ';', '\t'].map((d) => [d, lines[0].split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const header = splitCsvLine(lines[0], delim).map((h) => h.toLowerCase());
  const find = (keys: string[]) => header.findIndex((h) => keys.includes(h));
  const col = { id: find(H.id), datetime: find(H.datetime), date: find(H.date), clock: find(H.clock), state: find(H.state), device: find(H.device) };
  const errors: string[] = [];
  if (col.id < 0) errors.push('لم يتم العثور على عمود رقم الموظف على الجهاز (مثل AC-No. أو PIN)');
  if (col.datetime < 0 && (col.date < 0 || col.clock < 0)) errors.push('لم يتم العثور على عمود التاريخ/الوقت');
  if (errors.length) return { punches: [], errors, columns: col };
  const punches: Punch[] = [];
  lines.slice(1).forEach((line, i) => {
    const f = splitCsvLine(line, delim);
    const raw = col.datetime >= 0 ? f[col.datetime] : `${f[col.date]} ${f[col.clock]}`;
    const ts = normalizeDateTime(raw ?? '');
    if (!ts || !f[col.id]) { errors.push(`سطر ${i + 2}: بيانات غير صالحة (${raw ?? ''})`); return; }
    const st = col.state >= 0 ? (f[col.state] ?? '').toLowerCase() : '';
    const type: PunchType = /c\/in|check ?in|^in$|حضور|^0$/.test(st) ? 'in' : /c\/out|check ?out|^out$|انصراف|^1$/.test(st) ? 'out' : zkStatusToType(st);
    punches.push({ deviceId: col.device >= 0 && f[col.device] ? f[col.device] : fallbackDeviceId, deviceUserId: f[col.id], ts, type, source: 'csv_import' });
  });
  return { punches, errors, columns: col };
}

/** The restaurant's shifts (created automatically on first GM sign-in; editable from the Attendance page). */
export const DEFAULT_SHIFTS: ShiftDef[] = [
  { id: 'morning', nameAr: 'الشيفت الصباحي', start: '08:00', end: '18:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 0, overtimeAfterMinutes: 15 },
  { id: 'night', nameAr: 'الشيفت الليلي', start: '17:00', end: '02:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 0, overtimeAfterMinutes: 15 },
];
