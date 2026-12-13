import { describe, it, expect } from 'vitest';
import { slipOf, sheetRow, SHEET_HEAD, numberToArabicWords, amountInWords, type PayRow } from '../../shared/payReport';

const row: PayRow = {
  employeeId: 'e1', code: '1042', name: 'محمود', position: 'ويتر', hasRate: true, final: true, kpiBonusEarned: 450, kpiBonusMax: 600,
  lines: [
    { key: 'base', labelAr: 'المرتب الأساسي', amount: 5000 },
    { key: 'kpi', labelAr: 'حافز الـ KPI', amount: 450, noteAr: 'تقييمك 86% (جيد جدًا) ← 75% من 600' },
    { key: 'challenge', labelAr: 'مكافأة تحدي الشهر 🏆', amount: 200 },
    { key: 'absence', labelAr: 'غياب بدون إذن', amount: -167 },
    { key: 'adj_t', labelAr: 'تيبس', amount: 300 },
    { key: 'adj_p', labelAr: 'جزاء', amount: -42, noteAr: 'ربع يوم — تأخير' },
    { key: 'adj_a', labelAr: 'سلفة', amount: -500 },
  ],
  adjustments: [
    { id: 't', kind: 'tip', amount: 300, reasonAr: '' },
    { id: 'p', kind: 'penalty', amount: 42, reasonAr: 'تأخير', days: 0.25 },
    { id: 'a', kind: 'advance', amount: 500, reasonAr: '', atMs: Date.UTC(2026, 11, 10, 12) },
  ],
  days: { cycleDays: 30, presentDays: 25, offDays: 4, offUnused: 0, excusedAbsences: 0, unexcusedAbsences: 1, lateArrivals: 3, lateMinutes: 40 },
  kpiInfo: { total: 86, grade: 'very_good', components: [] },
};

describe('payslip for the envelope', () => {
  it('tips are left out; earnings and deductions add up to the net', () => {
    const s = slipOf(row);
    expect(s.earnings.map((x) => x.label)).toEqual(['المرتب الأساسي', 'حافز الـ KPI', 'مكافأة تحدي الشهر']);
    expect(s.totalEarnings).toBe(5650);
    expect(s.totalDeductions).toBe(167 + 42 + 500);
    expect(s.net).toBe(5650 - 709);
    expect(s.deductions.find((d) => d.label === 'سلفة')?.note).toBe('(10/12)');
  });
  it('the full sheet has one value per column, each kind in its own column', () => {
    const r = sheetRow(row);
    expect(r).toHaveLength(SHEET_HEAD.length);
    const col = (h: string) => r[SHEET_HEAD.indexOf(h)];
    expect(col('أيام الشغل الفعلية')).toBe(25);
    expect(col('حافز الـ KPI')).toBe(450);
    expect(col('الجزاءات')).toBe(42);
    expect(col('السلف')).toBe(500);
    expect(col('خصم الغياب')).toBe(167);
    expect(col('صافي المرتب')).toBe(4941);
    expect(col('التقدير')).toBe('جيد جدًا');
  });
  it('an employee without a salary still gets a full row', () => {
    expect(sheetRow({ ...row, hasRate: false })).toHaveLength(SHEET_HEAD.length);
  });
  it('writes amounts in Arabic words', () => {
    expect(numberToArabicWords(5265)).toBe('خمسة آلاف ومئتان وخمسة وستون');
    expect(numberToArabicWords(1000)).toBe('ألف');
    expect(numberToArabicWords(12500)).toBe('اثنا عشر ألف وخمسمائة');
    expect(numberToArabicWords(2001)).toBe('ألفان وواحد');
    expect(amountInWords(300)).toBe('فقط ثلاثمائة جنيهًا مصريًا لا غير');
  });
});
