/** Restaurant-local date helpers (Africa/Cairo). */
export const RESTAURANT_TZ = 'Africa/Cairo';

export function localDate(d: Date = new Date(), tz = RESTAURANT_TZ): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
export function localDateTime(d: Date = new Date(), tz = RESTAURANT_TZ): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
}
/**
 * Pay month (cycle). A restaurant can start its month on another day (e.g. 26 → 25).
 * The month is named after the calendar month it ends in: start 26 ⇒ "2026-12" = 26 Nov … 25 Dec.
 * Server: resolved from the restaurant in the request context; browser: from the signed-in restaurant.
 */
let cycleResolver: () => number = () => 1;
export const setCycleStartResolver = (f: () => number) => { cycleResolver = f; };
export const normalizeCycleStart = (d: unknown) => { const n = Math.round(Number(d)); return n >= 2 && n <= 28 ? n : 1; };
export const cycleStartDay = () => normalizeCycleStart(cycleResolver());
const shiftMonth = (month: string, by: number) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7); };
export const monthKey = (date: string, start = cycleStartDay()) =>
  start > 1 && Number(date.slice(8, 10)) >= start ? shiftMonth(date.slice(0, 7), 1) : date.slice(0, 7);
function calendarDays(month: string): string[] {
  const [y, m] = month.split('-').map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
}
export function monthDays(month: string, start = cycleStartDay()): string[] {
  if (start <= 1) return calendarDays(month);
  const pad = (d: number) => String(d).padStart(2, '0');
  return [...calendarDays(shiftMonth(month, -1)).filter((d) => Number(d.slice(8, 10)) >= start), ...calendarDays(month).filter((d) => Number(d.slice(8, 10)) < start)].map((d) => `${d.slice(0, 8)}${pad(Number(d.slice(8, 10)))}`);
}
/** Position of `date` in its month: day number (1-based) and how many days are left after it. */
export function dayInMonth(date: string, start = cycleStartDay()) {
  const days = monthDays(monthKey(date, start), start);
  const i = days.indexOf(date);
  return { index: i + 1, total: days.length, left: days.length - i - 1 };
}
export const prevMonthKey = (month: string) => shiftMonth(month, -1);
export const nextMonthKey = (month: string) => shiftMonth(month, 1);
export function prevMonths(month: string, n: number): string[] {
  const [y, m] = month.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    return d.toISOString().slice(0, 7);
  });
}
/** ISO week id like 2026-W48 (used for weekly micro-training). */
export function isoWeek(date: string): string {
  const d = new Date(date + 'T00:00:00Z');
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThu = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((d.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}
export const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const monthLabel = (month: string) => `${AR_MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
/** "26 نوفمبر – 25 ديسمبر" when the month does not start on the 1st, else ''. */
export function cycleRangeAr(month: string, start = cycleStartDay()) {
  if (start <= 1) return '';
  const d = monthDays(month, start);
  const f = (x: string) => `${Number(x.slice(8, 10))} ${AR_MONTHS[Number(x.slice(5, 7)) - 1]}`;
  return `${f(d[0])} – ${f(d[d.length - 1])}`;
}

/** Epoch ms of a wall-clock time ("HH:MM") on `date` in the restaurant's time zone (handles DST). */
export function zonedMs(date: string, hhmm: string, tz = RESTAURANT_TZ): number {
  const [h, m] = hhmm.split(':').map(Number);
  const [y, mo, d] = date.split('-').map(Number);
  const want = Date.UTC(y, mo - 1, d, h || 0, m || 0);
  let t = want - 2 * 3600_000;
  for (let i = 0; i < 3; i++) {
    const s = localDateTime(new Date(t), tz);
    const got = Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13), +s.slice(14, 16));
    if (got === want) break;
    t += want - got;
  }
  return t;
}
/** End of a shift that starts on `date` (an end at/before the start means it ends the next day). */
export function shiftEndMs(date: string, start: string, end: string, tz = RESTAURANT_TZ): number {
  const next = end <= start ? new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10) + 1)).toISOString().slice(0, 10) : date;
  return zonedMs(next, end, tz);
}
