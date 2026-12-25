/**
 * Payroll for the accountant: one payslip per employee (to print and put in his envelope) and the full monthly sheet.
 * Built from the same numbers as "فلوسي" (paySheet rows). Tips are left out for now (paid apart).
 */
import type { PayLine, PayAdjustment } from './pay';
import type { EvalMode } from './profile';

export type PayDaysInfo = { cycleDays: number; presentDays: number; offDays: number; offUnused: number; excusedAbsences: number; unexcusedAbsences: number; lateArrivals: number; lateMinutes: number };
export type PayKpiInfo = { total: number; grade: string; components: { labelAr: string; rawPercent: number | null }[] };
export interface PayRow {
  branchId?: string | null;
  /** How his branch uses the KPI. */
  evalMode?: EvalMode;
  employeeId: string; code: string; name: string; position: string; shift?: string | null;
  /** The employee's section (الصالة، البار…); null = not placed in one. */
  section?: string | null;
  hasRate: boolean; final: boolean; lines: PayLine[]; kpiBonusEarned: number; kpiBonusMax: number;
  adjustments: (PayAdjustment & { id: string; atMs?: number | null })[];
  days?: PayDaysInfo | null; kpiInfo?: PayKpiInfo | null;
}
export interface SlipLine { label: string; note?: string; amount: number }
export interface Slip { earnings: SlipLine[]; deductions: SlipLine[]; totalEarnings: number; totalDeductions: number; net: number; byKey: Record<string, number> }

export const GRADE_AR: Record<string, string> = { excellent: 'ممتاز', very_good: 'جيد جدًا', good: 'جيد', needs_improvement: 'يحتاج إلى تحسين' };
const dm = (ms?: number | null) => { if (!ms) return ''; const d = new Date(ms); return `${d.getDate()}/${d.getMonth() + 1}`; };

/** Splits the pay lines into earnings and deductions (tips left out). byKey sums each kind for the sheet's columns. */
export function slipOf(r: PayRow): Slip {
  const kindOf = new Map(r.adjustments.map((a) => [`adj_${a.id}`, a]));
  const earnings: SlipLine[] = [], deductions: SlipLine[] = [];
  const byKey: Record<string, number> = {};
  const addKey = (k: string, v: number) => { byKey[k] = (byKey[k] ?? 0) + v; };
  for (const l of r.lines) {
    const a = kindOf.get(l.key);
    if (a?.kind === 'tip') continue;
    const key = a ? a.kind : l.key;
    const label = l.key === 'base' ? 'المرتب الأساسي' : l.labelAr.replace(/\s*[🎁🏆]/gu, '').trim();
    const when = a ? dm(a.atMs) : '';
    const note = [l.key === 'base' ? l.noteAr : l.key === 'kpi' ? l.noteAr?.replace(/^تقييمك/, 'التقييم') : l.noteAr, when && `(${when})`].filter(Boolean).join(' ');
    // byKey: earnings under the kind ("kpi", "bonus"…), deductions under the kind + "-" ("penalty-", "absence-"…)
    if (l.amount >= 0) { if (l.amount > 0 || l.key === 'base' || l.key === 'kpi') earnings.push({ label, note: note || undefined, amount: l.amount }); addKey(key, l.amount); }
    else { deductions.push({ label, note: note || undefined, amount: -l.amount }); addKey(`${key}-`, -l.amount); }
  }
  const totalEarnings = earnings.reduce((s, x) => s + x.amount, 0);
  const totalDeductions = deductions.reduce((s, x) => s + x.amount, 0);
  return { earnings, deductions, totalEarnings, totalDeductions, net: totalEarnings - totalDeductions, byKey };
}

/** How the restaurant uses the KPI (see shared/profile kpiPayMode): 'pay' bonus, 'score' grade only, 'off' none. */
export type SheetMode = 'pay' | 'score' | 'off';
const KPI_COLS = ['تقييم الـ KPI %', 'التقدير', 'حافز الـ KPI'];
/** Columns dropped for a mode: no bonus column without a KPI bonus; no KPI columns at all without a KPI. */
const dropped = (mode: SheetMode) => (mode === 'off' ? KPI_COLS : mode === 'score' ? ['حافز الـ KPI'] : []);
/** The sheet's columns for the restaurant's evaluation system. */
export const sheetHead = (mode: SheetMode = 'pay') => SHEET_HEAD.filter((h) => !dropped(mode).includes(h));

/** The full sheet: every number in its own column. */
export const SHEET_HEAD = ['الكود', 'الاسم', 'الوظيفة', 'أيام الدورة', 'أيام الشغل الفعلية', 'الأجازات', 'غياب بإذن', 'غياب بدون إذن', 'مرات التأخير', 'دقايق التأخير',
  'المرتب الأساسي', 'تقييم الـ KPI %', 'التقدير', 'حافز الـ KPI', 'أيام أجازة ماخدهاش', 'مكافأة الالتزام', 'مكافأة التحدي', 'مكافآت وإضافات',
  'إجمالي المستحقات', 'الجزاءات', 'السلف', 'الخصومات', 'خصم الغياب', 'إجمالي الاستقطاعات', 'صافي المرتب', 'الحالة'];

export function sheetRow(r: PayRow, cycleDays?: number, mode: SheetMode = 'pay'): (string | number)[] {
  const full = fullRow(r, cycleDays);
  const drop = dropped(mode);
  return drop.length ? full.filter((_, i) => !drop.includes(SHEET_HEAD[i])) : full;
}
function fullRow(r: PayRow, cycleDays?: number): (string | number)[] {
  const s = slipOf(r), k = s.byKey, d = r.days;
  const cyc = d?.cycleDays ?? cycleDays ?? '';
  const n = (x: number | undefined) => x ?? 0;
  if (!r.hasRate) return [r.code, r.name, r.position, cyc, d?.presentDays ?? '', d?.offDays ?? '', d?.excusedAbsences ?? '', d?.unexcusedAbsences ?? '', d?.lateArrivals ?? '', d?.lateMinutes ?? '', ...Array(15).fill(''), 'مفيش مرتب متسجل'];
  return [r.code, r.name, r.position, cyc, d?.presentDays ?? '', d?.offDays ?? '', d?.excusedAbsences ?? '', d?.unexcusedAbsences ?? '', d?.lateArrivals ?? '', d?.lateMinutes ?? '',
    n(k.base), r.kpiInfo ? Math.round(r.kpiInfo.total) : '', r.kpiInfo ? GRADE_AR[r.kpiInfo.grade] ?? '' : '', n(k.kpi), n(k.off), n(k.nooff), n(k.challenge), n(k.bonus) + n(k.other),
    s.totalEarnings, n(k['penalty-']), n(k['advance-']), n(k['deduction-']) + n(k['other-']), n(k['absence-']) + n(k['absence_excused-']), s.totalDeductions, s.net, r.final ? 'نهائي' : 'تقديري'];
}

/* ───────────── Amount in Arabic words (فقط … جنيهًا لا غير) ───────────── */
const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const HUNDREDS = ['', 'مائة', 'مئتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
function below1000(n: number): string {
  const h = Math.floor(n / 100), r = n % 100, parts: string[] = [];
  if (h) parts.push(HUNDREDS[h]);
  if (r) parts.push(r < 20 ? ONES[r] : r % 10 ? `${ONES[r % 10]} و${TENS[Math.floor(r / 10)]}` : TENS[Math.floor(r / 10)]);
  return parts.join(' و');
}
function scale(n: number, one: string, two: string, few: string, many: string): string {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${below1000(n)} ${few}`;
  return `${below1000(n)} ${many}`;
}
export function numberToArabicWords(value: number): string {
  let n = Math.floor(Math.abs(value));
  if (n === 0) return 'صفر';
  const millions = Math.floor(n / 1_000_000); n %= 1_000_000;
  const thousands = Math.floor(n / 1000); const rest = n % 1000;
  const parts: string[] = [];
  if (millions) parts.push(scale(millions, 'مليون', 'مليونان', 'ملايين', 'مليون'));
  if (thousands) parts.push(scale(thousands, 'ألف', 'ألفان', 'آلاف', 'ألف'));
  if (rest) parts.push(below1000(rest));
  return parts.join(' و');
}
export const amountInWords = (n: number) => `فقط ${numberToArabicWords(n)} جنيهًا مصريًا لا غير`;
