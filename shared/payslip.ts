/**
 * Monthly payroll file → one payslip per employee ("قسيمة المرتب" in فلوسي).
 * Any layout the accountant uses: we find the header row (it has a name column), then every column with numbers
 * becomes a line on the payslip, classified by its title: base, an addition, a deduction, a total, or the net.
 */
import { latinDigits, normName } from './dailySheet';

export type ColKind = 'base' | 'add' | 'deduct' | 'total' | 'net';
export interface PayslipColumn { label: string; kind: ColKind }
export interface PayslipLine { label: string; kind: ColKind; amount: number }
export interface PayslipFileRow { name: string; code: string; job: string; values: (number | null)[] }
export interface ParsedPayslips { columns: PayslipColumn[]; rows: PayslipFileRow[]; errors: string[] }

export const PAYSLIP_MAX_ROWS = 500;
export const PAYSLIP_MAX_COLUMNS = 30;

const n = (s: unknown) => normName(s);
const has = (t: string, words: string[]) => words.some((w) => t.includes(n(w)));

const NAME = ['الاسم', 'اسم الموظف', 'اسم', 'الموظف', 'name', 'employee'];
const CODE = ['الكود', 'كود', 'كود الموظف', 'رقم الموظف', 'الرقم الوظيفي', 'code', 'id'];
const JOB = ['الوظيفه', 'وظيفه', 'المسمي الوظيفي', 'المسمي', 'البوزيشن', 'position', 'job', 'title'];
/** Columns that are never money. */
const SKIP = ['م', 'مسلسل', 'التوقيع', 'توقيع', 'ملاحظات', 'ملاحظه', 'القسم', 'الفرع', 'تاريخ', 'رقم قومي', 'الرقم القومي', 'تليفون', 'موبايل', 'ايام', 'عدد', 'ساعات', 'no', 'sign'];
const NET = ['الصافي', 'صافي', 'صافي المرتب', 'صافي المستحق', 'المستحق', 'المبلغ المستحق', 'net', 'take home'];
const TOTAL = ['اجمالي', 'الاجمالي', 'مجموع', 'المجموع', 'total', 'gross'];
const DEDUCT = ['خصم', 'خصومات', 'جزاء', 'جزاءات', 'سلف', 'سلفه', 'تامين', 'تامينات', 'ضريبه', 'ضرائب', 'استقطاع', 'غياب', 'تاخير', 'deduct', 'penalt', 'advance', 'loan', 'tax', 'insurance'];
const BASE = ['الاساسي', 'اساسي', 'المرتب الاساسي', 'الراتب الاساسي', 'المرتب', 'الراتب', 'basic', 'base', 'salary'];

/** What a column title means. */
export function classifyColumn(title: unknown): ColKind | 'skip' {
  const t = n(title);
  if (!t) return 'skip';
  // Counts, not money: "أيام الحضور", "أيام الغياب", "عدد الساعات".
  if (has(t, ['ايام', 'يوم', 'عدد', 'ساعات', 'ساعه', 'وقت', 'الحاله', 'تاريخ', 'days', 'hours', 'time', 'date', 'status'])) return 'skip';
  if (has(t, NET)) return 'net';
  if (has(t, TOTAL)) return 'total';
  if (has(t, DEDUCT)) return 'deduct';
  if (has(t, BASE)) return 'base';
  if (SKIP.map(n).includes(t) || has(t, ['توقيع', 'ملاحظ', 'رقم قومي', 'تليفون', 'موبايل'])) return 'skip';
  return 'add';
}

/** "3,500", "٣٥٠٠ ج", "(200)", "-200", 3500 → number; empty/text → null. */
export function parseAmount(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  let s = latinDigits(String(v ?? '')).trim();
  if (!s || s === '-' || /\d:\d/.test(s)) return null; // a time like 8:30, not money
  const neg = /^\(.*\)$/.test(s) || s.startsWith('-');
  s = s.replace(/[٬,\s]/g, '').replace(/٫/g, '.').replace(/[^\d.]/g, '');
  if (!s || !/\d/.test(s)) return null;
  const x = Number(s);
  return Number.isFinite(x) ? (neg ? -x : x) : null;
}

const findCol = (cells: string[], words: string[]) => {
  const keys = words.map(n);
  let i = cells.findIndex((c) => keys.includes(c));
  if (i < 0) i = cells.findIndex((c) => c && keys.some((k) => k.length > 2 && c.includes(k)));
  return i;
};

export function parsePayslipSheet(rows: unknown[][]): ParsedPayslips {
  for (let h = 0; h < Math.min(rows.length, 15); h++) {
    const head = (rows[h] ?? []).map(n);
    const ni = findCol(head, NAME);
    if (ni < 0) continue;
    const ci = findCol(head, CODE);
    const ji = findCol(head, JOB);
    const money: { i: number; col: PayslipColumn }[] = [];
    (rows[h] ?? []).forEach((title, i) => {
      if (i === ni || i === ci || i === ji) return;
      const kind = classifyColumn(title);
      if (kind !== 'skip') money.push({ i, col: { label: String(title ?? '').trim().replace(/\s+/g, ' ').slice(0, 40), kind } });
    });
    const out: PayslipFileRow[] = [];
    for (let r = h + 1; r < rows.length; r++) {
      const row = rows[r] ?? [];
      const name = String(row[ni] ?? '').trim().replace(/\s+/g, ' ');
      const code = ci >= 0 ? latinDigits(String(row[ci] ?? '')).trim() : '';
      if (!name && !code) continue;
      if (!code && has(n(name), TOTAL)) continue; // the file's totals row
      const values = money.map((m) => parseAmount(row[m.i]));
      if (values.every((v) => v == null)) continue;
      out.push({ name: name.slice(0, 80), code: code.slice(0, 20), job: ji >= 0 ? String(row[ji] ?? '').trim().slice(0, 40) : '', values });
    }
    // Keep only columns that have a number for somebody.
    const used = money.map((_, k) => out.some((x) => x.values[k] != null));
    const columns = money.filter((_, k) => used[k]).map((m) => m.col).slice(0, PAYSLIP_MAX_COLUMNS);
    const rowsOut = out.map((x) => ({ ...x, values: x.values.filter((_, k) => used[k]).slice(0, PAYSLIP_MAX_COLUMNS) }));
    const errors: string[] = [];
    if (!columns.length) errors.push('ملقيناش أعمدة فيها أرقام (الأساسي، الحوافز، الخصومات، الصافي…).');
    if (!rowsOut.length) errors.push('الملف مفيهوش موظفين تحت العناوين.');
    if (rowsOut.length > PAYSLIP_MAX_ROWS) errors.push(`الملف فيه أكتر من ${PAYSLIP_MAX_ROWS} موظف.`);
    return { columns, rows: rowsOut.slice(0, PAYSLIP_MAX_ROWS), errors };
  }
  return { columns: [], rows: [], errors: ['لازم يكون في الملف عمود "الاسم" (ويُفضّل "الكود").'] };
}

/** One employee's lines (empty cells dropped) + the net: the file's net column if it has one, else base + additions − deductions. */
export function payslipOf(columns: PayslipColumn[], values: (number | null)[]): { lines: PayslipLine[]; net: number; base: number | null } {
  const lines: PayslipLine[] = [];
  columns.forEach((c, i) => { const v = values[i]; if (v != null && v !== 0) lines.push({ label: c.label, kind: c.kind, amount: c.kind === 'deduct' ? -Math.abs(v) : v }); });
  const netCol = lines.filter((l) => l.kind === 'net').at(-1);
  const computed = lines.filter((l) => l.kind === 'base' || l.kind === 'add' || l.kind === 'deduct').reduce((s, l) => s + l.amount, 0);
  const base = lines.find((l) => l.kind === 'base')?.amount ?? null;
  return { lines, net: Math.round((netCol ? netCol.amount : computed) * 100) / 100, base };
}

export const COL_KIND_AR: Record<ColKind, string> = { base: 'أساسي', add: 'إضافة', deduct: 'خصم', total: 'إجمالي', net: 'الصافي' };
