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

/** mark: what a coloured / ticked cell says when there is no status text — 'late' (red or light green) or 'present' (ticked / empty day in a colour-marked sheet). */
export interface SheetRow { line: number; code: string; name: string; time: string | null; status: SheetStatus; note: string; date?: string; mark?: 'late' | 'present'; /** Job title written next to the name (tells two people with the same short name apart). */ job?: string }

export type ColorMark = 'late' | 'permission' | 'absent' | null;
/** Red = late, green = permission (استأذن), black / very dark = absent without permission. Anything else means nothing. */
export function colorMark(hex: string | null | undefined): ColorMark {
  if (!hex || !/^[0-9a-f]{6}$/i.test(hex)) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max < 0.3) return 'absent';
  const d = max - min;
  if (d < 0.15) return null; // white / grey
  const sat = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (sat < 0.25) return null;
  if (h < 18 || h >= 340) return 'late';
  if (h >= 70 && h <= 170) return 'permission';
  return null;
}
const isOffText = (s: string) => /^(of|off|o f|اوف|او ف)$|اجاز|راحه|leave/.test(s);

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
export function parseSheet(rows: unknown[][], opts: { fills?: (string | null)[][]; periodEnd?: string; today?: string } = {}): { rows: SheetRow[]; errors: string[]; layout?: 'matrix' | 'list' } {
  const matrix = parseMatrix(rows, opts);
  if (matrix) return matrix;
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
    const statusText = idx.status >= 0 ? norm(r[idx.status]) : '';
    const row: SheetRow = { line: i + 1, code, name, time: t.time, status: idx.status >= 0 ? parseStatus(r[idx.status]) : 'normal', note: idx.note >= 0 ? String(r[idx.note] ?? '').trim().slice(0, 300) : '' };
    if (isOffText(statusText) || isOffText(norm(idx.time >= 0 ? r[idx.time] : ''))) { row.status = 'off'; row.time = null; }
    else if (!statusText && opts.fills) {
      // No status written: the colour of the row's cells says it.
      const c = (opts.fills[i] ?? []).map(colorMark).find(Boolean) ?? null;
      if (c === 'absent') { row.status = 'absent'; row.time = null; }
      else if (c === 'late') row.mark = 'late';
      else if (c === 'permission') { row.status = 'permission'; row.mark = 'late'; }
    }
    if (idx.date >= 0) {
      const d = parseDate(r[idx.date]);
      if (!d) { errors.push(`سطر ${i + 1}: تاريخ مش مفهوم "${String(r[idx.date] ?? '')}" (اكتبه زي 2026-11-03 أو 3/11/2026)`); continue; }
      row.date = d;
    }
    out.push(row);
  }
  if (!out.length) errors.push('الملف مفيهوش موظفين تحت العناوين.');
  return { rows: out, errors, layout: 'list' };
}

/**
 * "Grid" sheet: one row per employee, one column per day (1..31 or dates), the cell holds the
 * check-in time or a mark (OF = أجازة), and its colour says late / permission / absent.
 * Day numbers belong to the period that ends on the 25th of `periodEnd` (26..31 = the month before).
 */
function parseMatrix(rows: unknown[][], opts: { fills?: (string | null)[][]; periodEnd?: string; today?: string }): { rows: SheetRow[]; errors: string[]; layout: 'matrix' } | null {
  const two = (n: number) => String(n).padStart(2, '0');
  for (let hi = 0; hi < Math.min(rows.length, 15); hi++) {
    const head = rows[hi] ?? [];
    const h = headerIndex(head);
    if (h.code < 0 && h.name < 0) continue;
    const dayCols: { col: number; date: string }[] = [];
    head.forEach((cell, col) => {
      if (col === h.code || col === h.name) return;
      const asDate = typeof cell === 'number' && cell > 30000 ? parseDate(cell) : typeof cell === 'string' && /[-/]/.test(cell) ? parseDate(cell) : null;
      if (asDate) { dayCols.push({ col, date: asDate }); return; }
      const n = Number(latinDigits(String(cell ?? '')).trim());
      if (!Number.isInteger(n) || n < 1 || n > 31 || !opts.periodEnd) return;
      const [y, m] = opts.periodEnd.split('-').map(Number);
      const d = new Date(Date.UTC(y, n >= 26 ? m - 2 : m - 1, n));
      if (d.getUTCDate() !== n) return; // e.g. 31 in a 30-day month
      dayCols.push({ col, date: `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(n)}` });
    });
    if (dayCols.length < 5) continue;
    const jobCol = head.findIndex((c, i) => i !== h.code && i !== h.name && /وظيف|بوزيشن|^job|position|القسم/.test(norm(c)));
    // A day header that is mistyped (e.g. "11/26/206") sits next to a good one: it is the day before / after.
    dayCols.sort((a, b) => a.col - b.col);
    const taken = new Set([h.code, h.name, jobCol, ...dayCols.map((d) => d.col)]);
    const shiftDay = (d: string, by: number) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + by)).toISOString().slice(0, 10);
    for (let k = dayCols[0].col - 1; k >= 0 && !taken.has(k) && String(head[k] ?? '').trim(); k--) { dayCols.unshift({ col: k, date: shiftDay(dayCols[0].date, -1) }); taken.add(k); }
    for (let k = dayCols[dayCols.length - 1].col + 1; k < head.length && !taken.has(k) && String(head[k] ?? '').trim(); k++) { dayCols.push({ col: k, date: shiftDay(dayCols[dayCols.length - 1].date, 1) }); taken.add(k); }
    const errors: string[] = [];
    const out: SheetRow[] = [];
    for (let i = hi + 1; i < rows.length; i++) {
      const r = rows[i] ?? [];
      const code = h.code >= 0 ? latinDigits(String(r[h.code] ?? '')).trim() : '';
      const name = h.name >= 0 ? String(r[h.name] ?? '').trim() : '';
      if (!code && !name) continue;
      // Section titles and repeated headers inside the sheet ("الشفت المسائي", "الاسم", "التوقيت").
      if (/^(الاسم|اسم|الموظف|التوقيت|الاجمالي|المجموع|الوظيفه)$|الشفت|شيفت|وردي/.test(norm(name))) continue;
      const job = jobCol >= 0 ? String(r[jobCol] ?? '').trim() : '';
      for (const { col, date } of dayCols) {
        if (opts.today && date > opts.today) continue;
        const raw = r[col];
        const txt = norm(raw);
        const c = colorMark(opts.fills?.[i]?.[col]);
        const row: SheetRow = { line: i + 1, code, name, time: null, status: 'normal', note: '', date, ...(job ? { job } : {}) };
        if (isOffText(txt)) row.status = 'off';
        else if (/غياب|غايب/.test(txt) && /باذن|بأذن|باجازه/.test(txt) && !/بدون/.test(txt)) { row.status = 'permission'; row.note = String(raw).trim().slice(0, 100); }
        else if (c === 'absent' || /^(غ|غياب|غايب|a|abs|absent)$/.test(txt) || /غياب|غايب/.test(txt)) { row.status = 'absent'; if (/بدون/.test(txt)) row.note = 'غياب بدون إذن'; }
        else {
          const t = raw == null || raw === '' ? { time: null, pm: null } : parseTime(raw);
          row.time = t.time;
          if (c === 'permission' || /اذن|استاذن/.test(txt)) { row.status = 'permission'; row.mark = 'late'; }
          else if (c === 'late' || /^(ت|تاخير|متاخر|late)$/.test(txt)) row.mark = 'late';
          else if (!row.time) row.mark = 'present';
        }
        out.push(row);
      }
    }
    if (!out.length) errors.push('الملف مفيهوش موظفين تحت العناوين.');
    return { rows: out, errors, layout: 'matrix' };
  }
  return null;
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
export function evaluateRow(date: string, row: Pick<SheetRow, 'time' | 'status' | 'mark'>, shift: ShiftDef | null, pmKnown = false): SheetDay {
  const base = { firstIn: null, lateMinutes: 0, shiftId: shift?.id ?? null, scheduledStart: shift ? `${date}T${shift.start}:00` : null, flags: [] as string[] };
  if (row.status === 'off') return { ...base, status: 'off', excused: false, labelAr: 'أجازة' };
  if (!row.time && row.status !== 'absent' && row.mark) {
    // Marked in the file (colour / tick) without a time.
    const excused = row.status === 'permission';
    if (row.mark === 'present') return { ...base, status: 'present', excused: false, labelAr: 'حاضر' };
    const late = (shift?.graceMinutes ?? 10) + 1;
    return { ...base, status: 'present', lateMinutes: late, excused, flags: [excused ? 'متأخر بإذن (من لون الملف، مفيش وقت)' : 'متأخر (من لون الملف، مفيش وقت)'], labelAr: excused ? 'متأخر بإذن' : 'متأخر' };
  }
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
  // The file says late (red / light green) even if the time is inside the grace period.
  if (row.mark === 'late' && !late) late = (shift?.graceMinutes ?? 10) + 1;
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

/** Job words used in attendance / off-day sheets → the positions they can mean (to tell same-name people apart). */
const JOB_WORDS: [RegExp, string[]][] = [
  [/سوبر|مشرف/, ['supervisor']], [/مدير|اداره/, ['restaurant_manager', 'branch_manager', 'assistant_manager', 'general_manager']], [/كاشير/, ['cashier']],
  [/كنترول/, ['control']], [/امن|سكيوريتي/, ['security']], [/هوست|استقبال/, ['host']], [/كابتن/, ['captain']], [/ويتر|جرسون/, ['waiter', 'food_runner']], [/با?[صس] ?بوي|باسر/, ['busser']],
  [/شيشه/, ['bar_back']], [/باريستا/, ['barista', 'head_barista', 'bar_back']], [/بار/, ['bartender', 'barista', 'bar_back', 'bar_manager', 'head_bartender', 'head_barista']],
  [/فطير|فطاطري/, ['feteer_maker']], [/حلوان|حلويات/, ['pastry_chef']], [/مطبخ|شيف|كوميس/, ['chef_de_partie', 'commis_chef', 'kitchen_manager', 'sous_chef', 'executive_chef']],
  [/ستيو|استيو|نظاف|هاوس/, ['steward', 'chief_steward', 'housekeeping']], [/مخزن/, ['storekeeper']],
];
export function jobPositions(job: unknown): string[] | null {
  const t = norm(job);
  if (!t) return null;
  const hit = JOB_WORDS.find(([re]) => re.test(t));
  return hit ? hit[1] : null;
}

export interface MatchEmp { id: string; name: string; positionId?: string | null; aliases?: string[] }
const TOKEN_FIX: Record<string, string> = { 'على': 'علي', 'السيد': 'سيد' };
/** The parts of a name, spelled one way («عبد الله» = «عبدالله», «السيد» = «سيد»). */
export const nameTokens = (s: unknown) => normName(s).replace(/عبد /g, 'عبد').replace(/ابو /g, 'ابو').replace(/ الدين/g, 'الدين').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .split(' ').filter(Boolean).map((t) => TOKEN_FIX[t] ?? t);

/**
 * Finds the employee a sheet row means. Sheets often carry only a short name ("محمد سعيد"), so:
 * exact name / a saved alias first, then "the full name starts with these words", then "has all these words".
 * Two people fitting equally are told apart by the job column; still a tie → no match (reported, never guessed).
 */
export function matchSheetEmployee(name: string, job: string | undefined, emps: MatchEmp[]): { id: string | null; reason?: string } {
  const a = nameTokens(name);
  if (!a.length) return { id: null, reason: 'مفيش اسم' };
  const key = a.join(' ');
  const alias = (e: MatchEmp) => (e.aliases ?? []).some((x) => nameTokens(x).join(' ') === key);
  const score = (e: MatchEmp) => {
    const b = nameTokens(e.name);
    if (b.join(' ') === key) return 100;
    if (a.every((t, i) => b[i] === t)) return 10 + a.length;
    if (a[0] === b[0] && a.every((t) => b.includes(t))) return 5 + a.length;
    return 0;
  };
  const aliased = emps.filter(alias);
  if (aliased.length === 1) return { id: aliased[0].id };
  let cands = emps.map((e) => ({ e, s: score(e) })).filter((x) => x.s > 0);
  if (!cands.length) return { id: null, reason: 'مش متسجل في الموقع' };
  // Same name for two people: the job column decides ("احمد عماد" ويتر vs "احمد عماد شيشه" شيشه).
  const pos = jobPositions(job);
  const fit = pos ? cands.filter((x) => x.e.positionId && pos.includes(x.e.positionId)) : [];
  if (fit.length) cands = fit;
  const best = Math.max(...cands.map((x) => x.s));
  const top = cands.filter((x) => x.s === best);
  if (top.length > 1) return { id: null, reason: `الاسم ينفع لأكتر من موظف (${top.slice(0, 3).map((x) => x.e.name).join('، ')})` };
  return { id: top[0].e.id };
}
