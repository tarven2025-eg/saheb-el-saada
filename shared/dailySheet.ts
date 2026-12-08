/**
 * Daily attendance sheet uploaded by a supervisor (replaces the fingerprint device).
 * One row per employee: code, name, check-in time (empty = did not come), status, note.
 * There is no check-out, so worked hours / overtime are not tracked.
 *
 * The site reads and sorts the file itself (exact and free); the AI is used afterwards to summarise it.
 */
import type { ShiftDef } from './attendance';

export type SheetStatus = 'normal' | 'permission' | 'off' | 'absent';
export const SHEET_STATUS_AR: Record<SheetStatus, string> = {
  normal: '(فاضي) عادي',
  permission: 'إذن',
  off: 'أجازة',
  absent: 'غياب',
};

export interface SheetRow { line: number; code: string; name: string; time: string | null; status: SheetStatus; note: string; date?: string }

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
export function latinDigits(s: string) {
  return s.replace(/[٠-٩۰-۹]/g, (d) => String(AR_DIGITS.includes(d) ? AR_DIGITS.indexOf(d) : PERSIAN_DIGITS.indexOf(d)));
}
const norm = (s: unknown) => latinDigits(String(s ?? '')).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\s_\-:.؟?]+/g, ' ').trim();

/** Codes compare without spaces, case, Arabic digits or leading zeros ("007" = "7"). */
export function normCode(s: unknown) {
  const c = latinDigits(String(s ?? '')).trim().toLowerCase().replace(/\s+/g, '');
  return /^\d+$/.test(c) ? String(Number(c)) : c;
}
export const normName = (s: unknown) => norm(s).replace(/\s+/g, ' ');

/**
 * Same person? Used when an employee registers with his code: the name he types must match the
 * name in the imported file. Tolerates a missing 3rd/4th name, hamza/taa-marbuta spelling and "عبد الله"/"عبدالله".
 */
export function namesMatch(a: unknown, b: unknown) {
  const tokens = (s: unknown) => normName(s).replace(/عبد /g, 'عبد').split(' ').filter(Boolean);
  const ta = tokens(a);
  const tb = tokens(b);
  if (!ta.length || !tb.length || ta[0] !== tb[0]) return false;
  const common = ta.filter((t) => tb.includes(t)).length;
  return common >= Math.min(2, ta.length, tb.length);
}

const HEADERS: Record<'code' | 'name' | 'time' | 'status' | 'note' | 'date', string[]> = {
  date: ['التاريخ', 'تاريخ', 'اليوم', 'يوم', 'date', 'day'],
  code: ['الكود', 'كود', 'كود الموظف', 'رقم الموظف', 'الرقم', 'رقم', 'id', 'code', 'ac no', 'no', 'pin', 'user id'],
  name: ['الاسم', 'اسم', 'اسم الموظف', 'الموظف', 'name', 'employee'],
  time: ['وقت الحضور', 'الحضور', 'حضور', 'الوقت', 'وقت', 'ساعه الحضور', 'time', 'in', 'check in'],
  status: ['الحاله', 'حاله', 'استاذن', 'اذن', 'الاذن', 'استئذان', 'غياب', 'status'],
  note: ['ملاحظات', 'ملاحظه', 'السبب', 'note', 'notes'],
};

function headerIndex(row: unknown[]) {
  const cells = row.map(norm);
  const find = (k: keyof typeof HEADERS) => {
    const keys = HEADERS[k].map(norm);
    let i = cells.findIndex((c) => keys.includes(c));
    if (i < 0) i = cells.findIndex((c) => c && keys.some((key) => key.length > 2 && c.includes(key)));
    return i;
  };
  return { code: find('code'), name: find('name'), time: find('time'), status: find('status'), note: find('note'), date: find('date') };
}

/** "8:30", "08:30 ص", "5:10 م", "8.30", "17:05:00", Excel time fraction or Date → "HH:MM" (24h). */
export function parseTime(cell: unknown): { time: string | null; pm: boolean | null; error?: string } {
  if (cell == null || cell === '') return { time: null, pm: null };
  const two = (n: number) => String(n).padStart(2, '0');
  if (cell instanceof Date) return { time: `${two(cell.getUTCHours())}:${two(cell.getUTCMinutes())}`, pm: null };
  if (typeof cell === 'number') {
    const frac = cell % 1;
    if (cell > 0 && cell < 1) { const m = Math.round(frac * 1440) % 1440; return { time: `${two(Math.floor(m / 60))}:${two(m % 60)}`, pm: null }; }
    if (cell >= 1 && frac > 0) { const m = Math.round(frac * 1440) % 1440; return { time: `${two(Math.floor(m / 60))}:${two(m % 60)}`, pm: null }; } // date+time serial
    if (cell >= 0 && cell < 24 && Number.isInteger(cell)) return { time: `${two(cell)}:00`, pm: null };
  }
  const s = latinDigits(String(cell)).trim().toLowerCase();
  const m = s.match(/(\d{1,2})\s*[:.٫,]\s*(\d{2})/) ?? s.match(/^(\d{1,2})$/);
  if (!m) return { time: null, pm: null, error: `وقت مش مفهوم: "${String(cell)}"` };
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (h > 23 || min > 59) return { time: null, pm: null, error: `وقت غلط: "${String(cell)}"` };
  const isPm = /\bpm\b|م|مساء|بالليل/.test(s) ? true : /\bam\b|ص|صباح/.test(s) ? false : null;
  if (isPm === true && h < 12) h += 12;
  if (isPm === false && h === 12) h = 0;
  return { time: `${two(h)}:${two(min)}`, pm: isPm };
}

/** "2026-11-03", "3/11/2026" (day first), "3-11-2026", Excel date serial or Date → "YYYY-MM-DD". */
export function parseDate(cell: unknown): string | null {
  if (cell == null || cell === '') return null;
  const two = (n: number) => String(n).padStart(2, '0');
  const ok = (y: number, m: number, d: number) => (y > 2000 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${two(m)}-${two(d)}` : null);
  if (cell instanceof Date) return ok(cell.getUTCFullYear(), cell.getUTCMonth() + 1, cell.getUTCDate());
  if (typeof cell === 'number' && cell > 30000 && cell < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(cell) * 86400000);
    return ok(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  const t = latinDigits(String(cell)).trim();
  let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return ok(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) return ok(+m[3], +m[2], +m[1]);
  return null;
}

export function parseStatus(cell: unknown): SheetStatus {
  const s = norm(cell);
  if (!s) return 'normal';
  if (/بدون اذن|من غير اذن|غير مستاذن|مش مستاذن|غياب|غايب|absent/.test(s)) return 'absent';
  if (/اجاز|راحه|off|leave/.test(s)) return 'off';
  if (/اذن|استاذن|استئذان|مستاذن|ايوه|ايوا|نعم|yes|excused|permission|عذر/.test(s)) return 'permission';
  if (/^(لا|no|عادي|حاضر)$/.test(s)) return 'normal';
  return 'normal';
}

/** Reads the uploaded rows (from Excel or CSV). Finds the header row by its titles. */
export function parseSheet(rows: unknown[][]): { rows: SheetRow[]; errors: string[] } {
  const errors: string[] = [];
  let hi = -1;
  let idx = { code: -1, name: -1, time: -1, status: -1, note: -1, date: -1 };
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const h = headerIndex(rows[i] ?? []);
    if ((h.code >= 0 || h.name >= 0) && (h.time >= 0 || h.status >= 0)) { hi = i; idx = h; break; }
  }
  if (hi < 0) return { rows: [], errors: ['مش لاقي عناوين الأعمدة. لازم يكون فيه عمود "الكود" أو "الاسم"، وعمود "وقت الحضور" أو "الحالة". نزّل النموذج من الصفحة واستخدمه.'] };
  const out: SheetRow[] = [];
  for (let i = hi + 1; i < rows.length; i++) {
    const r = rows[i] ?? [];
    const code = idx.code >= 0 ? latinDigits(String(r[idx.code] ?? '')).trim() : '';
    const name = idx.name >= 0 ? String(r[idx.name] ?? '').trim() : '';
    if (!code && !name) continue;
    const t = idx.time >= 0 ? parseTime(r[idx.time]) : { time: null, pm: null };
    if (t.error) errors.push(`سطر ${i + 1}: ${t.error}`);
    const row: SheetRow = { line: i + 1, code, name, time: t.time, status: idx.status >= 0 ? parseStatus(r[idx.status]) : 'normal', note: idx.note >= 0 ? String(r[idx.note] ?? '').trim().slice(0, 300) : '' };
    if (idx.date >= 0) {
      const d = parseDate(r[idx.date]);
      if (!d) { errors.push(`سطر ${i + 1}: تاريخ مش مفهوم "${String(r[idx.date] ?? '')}" (اكتبه زي 2026-11-03 أو 3/11/2026)`); continue; }
      row.date = d;
    }
    out.push(row);
  }
  if (!out.length) errors.push('الملف مفيهوش موظفين تحت العناوين.');
  return { rows: out, errors };
}

/** Simple CSV reader (Excel "Save as CSV", UTF-8 or with BOM; comma, semicolon or tab). */
export function csvRows(text: string): string[][] {
  const t = text.replace(/^﻿/, '');
  const first = t.split(/\r?\n/)[0] ?? '';
  const sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; continue; }
    if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const toMin = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/** Picks the shift: the employee's own, otherwise the one whose start is closest to the check-in time. */
export function pickShift(time: string | null, own: ShiftDef | null, shifts: ShiftDef[], pmKnown = false): ShiftDef | null {
  if (own) return own;
  if (!shifts.length) return null;
  if (!time) return shifts[0];
  const t = toMin(time);
  const h = Math.floor(t / 60);
  const cands = !pmKnown && h >= 1 && h <= 11 ? [t, t + 720] : [t];
  const dist = (s: ShiftDef) => Math.min(...cands.map((c) => { const d = Math.abs(c - toMin(s.start)); return Math.min(d, 1440 - d); }));
  return [...shifts].sort((a, b) => dist(a) - dist(b))[0];
}

export interface SheetDay {
  status: 'present' | 'absent' | 'off';
  firstIn: string | null;
  lateMinutes: number;
  excused: boolean;
  shiftId: string | null;
  scheduledStart: string | null;
  flags: string[];
  labelAr: string;
}

/** Turns one row into the day record used by reports and the KPI. */
export function evaluateRow(date: string, row: Pick<SheetRow, 'time' | 'status'>, shift: ShiftDef | null, pmKnown = false): SheetDay {
  const base = { firstIn: null, lateMinutes: 0, shiftId: shift?.id ?? null, scheduledStart: shift ? `${date}T${shift.start}:00` : null, flags: [] as string[] };
  if (row.status === 'off') return { ...base, status: 'off', excused: false, labelAr: 'أجازة' };
  if (!row.time) {
    return row.status === 'permission'
      ? { ...base, status: 'absent', excused: true, flags: ['غياب بإذن'], labelAr: 'غياب بإذن' }
      : { ...base, status: 'absent', excused: false, flags: ['غياب بدون إذن'], labelAr: 'غياب بدون إذن' };
  }
  let t = toMin(row.time);
  let firstIn = `${date}T${row.time}:00`;
  let late = 0;
  if (shift) {
    const start = toMin(shift.start);
    const h = Math.floor(t / 60);
    // 12-hour times without ص/م: "5:10" for a 17:00 shift means 17:10.
    if (!pmKnown && h >= 1 && h <= 11 && start >= 12 * 60 && t + 720 - start >= -180 && t + 720 - start <= 360) t += 720;
    // After midnight on a night shift (e.g. 00:30 for a 17:00 start) belongs to the same shift.
    else if (start >= 12 * 60 && t < 6 * 60) t += 24 * 60;
    const diff = t - start;
    if (diff > shift.graceMinutes) late = diff;
    const hh = Math.floor((t % 1440) / 60), mm = t % 60;
    const nextDay = t >= 1440;
    firstIn = `${nextDay ? nextDate(date) : date}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00`;
  }
  const excused = row.status === 'permission';
  const flags = late ? [excused ? `تأخير ${late} دقيقة بإذن` : `تأخير ${late} دقيقة`] : [];
  if (row.status === 'absent') flags.push('مكتوب غياب ومعاه وقت حضور، اتحسب حاضر');
  return { ...base, status: 'present', firstIn, lateMinutes: late, excused, flags, labelAr: late ? (excused ? 'متأخر بإذن' : 'متأخر') : 'حاضر' };
}

function nextDate(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Employees list (code + name, optional job title) for the one-time import. */
export function parseEmployeeSheet(rows: unknown[][]): { rows: { code: string; name: string; position: string }[]; errors: string[] } {
  const posKeys = ['الوظيفه', 'وظيفه', 'المسمي الوظيفي', 'البوزيشن', 'position', 'job', 'title'].map(norm);
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const h = headerIndex(rows[i] ?? []);
    if (h.code < 0 || h.name < 0) continue;
    const cells = (rows[i] ?? []).map(norm);
    const pi = cells.findIndex((c) => posKeys.includes(c));
    const out: { code: string; name: string; position: string }[] = [];
    for (let r = i + 1; r < rows.length; r++) {
      const row = rows[r] ?? [];
      const code = latinDigits(String(row[h.code] ?? '')).trim();
      const name = String(row[h.name] ?? '').trim();
      if (!code && !name) continue;
      out.push({ code, name, position: pi >= 0 ? String(row[pi] ?? '').trim() : '' });
    }
    return { rows: out, errors: out.length ? [] : ['الملف مفيهوش موظفين تحت العناوين.'] };
  }
  return { rows: [], errors: ['لازم يكون في الملف عمود "الكود" وعمود "الاسم".'] };
}
