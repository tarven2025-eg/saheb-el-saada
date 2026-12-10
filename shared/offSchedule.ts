/**
 * Weekly off-days table (جدول الإجازات). Two common layouts are read:
 *  1. Weekday columns (السبت … الجمعة) with the names of who is off written under each day.
 *  2. A name column and either weekday columns marked OFF / أجازة, or one "يوم الأجازة" column with the day name(s).
 * Headers may also be dates (13/12) instead of day names.
 */
import { normName, parseDate } from './dailySheet';
import { addDays } from './srs';

export interface OffRow { name: string; job?: string; dates: string[] }

const WD: [RegExp, number][] = [[/سبت/, 6], [/احد|حد$/, 0], [/اثنين|اتنين|تنين/, 1], [/ثلاثاء|تلات/, 2], [/اربع/, 3], [/خميس/, 4], [/جمع/, 5]];
const n = (s: unknown) => normName(s).replace(/[إأآ]/g, 'ا');
export function weekdayOf(cell: unknown): number | null {
  const t = n(cell);
  if (!t || t.length > 25) return null;
  for (const [re, d] of WD) if (re.test(t)) return d;
  return null;
}
const dow = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
/** The 7 dates of the week that starts at weekStart. */
export const weekDates = (weekStart: string) => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
export const dateOfWeekday = (weekStart: string, wd: number) => weekDates(weekStart).find((d) => dow(d) === wd)!;
/** The Saturday that starts the week holding `date` (Egyptian weeks start on Saturday). */
export const saturdayOf = (date: string) => addDays(date, -((dow(date) + 1) % 7));

const isOff = (t: string) => /^(off|اوف|اوفf?|اجازه|اجازة|راحه|x|✓|✔|1)$/.test(t) || /اجاز|اوف|\boff\b|راحه/.test(t);
const NAME_RE = /^(الاسم|اسم الموظف|اسم|name|الموظف)$/;
const JOB_RE = /وظيف|بوزيشن|^job|position|القسم/;
const DAY_COL_RE = /يوم الاجاز|الاجاز|day off|off day|الراحه/;

function headerDate(cell: unknown, weekStart: string): string | null {
  const wd = weekdayOf(cell);
  if (wd !== null) return dateOfWeekday(weekStart, wd);
  const d = typeof cell === 'number' || (typeof cell === 'string' && /\d+\s*[/-]\s*\d+/.test(cell)) ? parseDate(typeof cell === 'string' ? cell.replace(/[^\d/-]/g, '') : cell) : null;
  if (d) return d;
  if (typeof cell === 'string') {
    const m = cell.match(/(\d{1,2})\s*[/-]\s*(\d{1,2})/);
    if (m) {
      // "13/12" without a year: pick the year that keeps it near the week.
      const y = Number(weekStart.slice(0, 4));
      for (const yy of [y, y + 1, y - 1]) {
        const iso = `${yy}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
        if (!Number.isNaN(Date.parse(iso)) && Math.abs(Date.parse(iso) - Date.parse(weekStart)) < 40 * 864e5) return iso;
      }
    }
  }
  return null;
}

export function parseOffSchedule(rows: unknown[][], weekStart: string): { rows: OffRow[]; errors: string[] } {
  const errors: string[] = [];
  let hi = -1, cols: { i: number; date: string }[] = [];
  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const c = (rows[r] ?? []).map((x, i) => ({ i, date: headerDate(x, weekStart) })).filter((x): x is { i: number; date: string } => !!x.date);
    if (c.length >= 3) { hi = r; cols = c; break; }
  }
  const by = new Map<string, OffRow>();
  const add = (name: unknown, job: unknown, date: string) => {
    const nm = String(name ?? '').replace(/\s+/g, ' ').trim();
    if (!nm || nm.length < 2 || nm.length > 60 || /^\d+$/.test(nm) || weekdayOf(nm) !== null || NAME_RE.test(n(nm))) return;
    const k = n(nm) + '|' + n(job);
    const o = by.get(k) ?? { name: nm, ...(job ? { job: String(job).trim() } : {}), dates: [] };
    if (!o.dates.includes(date)) o.dates.push(date);
    by.set(k, o);
  };
  // Layout 2b: a "day off" column with the day name(s) — no weekday header row needed.
  for (let r = 0; r < Math.min(rows.length, 20) && hi < 0; r++) {
    const head = (rows[r] ?? []).map(n);
    const nameCol = head.findIndex((h) => NAME_RE.test(h) || h.includes('اسم'));
    const dayCol = head.findIndex((h) => DAY_COL_RE.test(h));
    if (nameCol < 0 || dayCol < 0) continue;
    const jobCol = head.findIndex((h) => JOB_RE.test(h));
    for (const row of rows.slice(r + 1)) {
      const parts = String(row?.[dayCol] ?? '').split(/[،,/+&و\-]|\s+/).filter(Boolean);
      for (const p of parts) { const wd = weekdayOf(p); if (wd !== null) add(row?.[nameCol], jobCol >= 0 ? row?.[jobCol] : undefined, dateOfWeekday(weekStart, wd)); else { const d = headerDate(p, weekStart); if (d) add(row?.[nameCol], jobCol >= 0 ? row?.[jobCol] : undefined, d); } }
    }
    return { rows: [...by.values()], errors: by.size ? [] : ['مفيش أسامي تحت عمود يوم الأجازة'] };
  }
  if (hi < 0) return { rows: [], errors: ['مش لاقي أيام الأسبوع (السبت … الجمعة) أو تواريخ في أول الجدول'] };
  const head = (rows[hi] ?? []).map(n);
  const dayIdx = new Set(cols.map((c) => c.i));
  const nameCol = head.findIndex((h, i) => !dayIdx.has(i) && (NAME_RE.test(h) || h.includes('اسم')));
  const jobCol = head.findIndex((h, i) => !dayIdx.has(i) && JOB_RE.test(h));
  for (const row of rows.slice(hi + 1)) {
    if (!row) continue;
    if (nameCol >= 0) {
      // Layout 2a: one row per employee, the off day is marked.
      for (const c of cols) if (isOff(n(row[c.i]))) add(row[nameCol], jobCol >= 0 ? row[jobCol] : undefined, c.date);
    } else {
      // Layout 1: names written under the day they are off (a cell may hold several names on lines).
      for (const c of cols) for (const nm of String(row[c.i] ?? '').split(/\n|،|,|\s-\s/)) add(nm, jobCol >= 0 ? row[jobCol] : undefined, c.date);
    }
  }
  if (!by.size) errors.push('مفيش أسامي اتقرت من الجدول');
  return { rows: [...by.values()], errors };
}
