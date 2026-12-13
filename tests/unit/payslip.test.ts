import { describe, it, expect } from 'vitest';
import { parsePayslipSheet, payslipOf, classifyColumn, parseAmount } from '../../shared/payslip';

describe('payroll file', () => {
  const file = [
    ['كشف مرتبات شهر ديسمبر'],
    [],
    ['م', 'الكود', 'اسم الموظف', 'الوظيفة', 'أيام الحضور', 'المرتب الأساسي', 'حافز', 'بدل انتقال', 'سلف', 'جزاءات', 'إجمالي الخصومات', 'صافي المرتب', 'التوقيع'],
    [1, '101', 'أحمد محمد علي', 'ويتر', 26, '5,000', 600, 300, 500, '٢٠٠', 700, 5200, ''],
    [2, '', 'منى عادل', 'باريستا', 25, 4500, '', 200, '', '', '', 4700, ''],
    ['', '', 'الإجمالي', '', '', 9500, 600, 500, 500, 200, 700, 9900, ''],
  ];
  it('finds the header under a title, classifies the columns and skips counts, signature and the totals row', () => {
    const p = parsePayslipSheet(file);
    expect(p.errors).toEqual([]);
    expect(p.columns.map((c) => c.kind)).toEqual(['base', 'add', 'add', 'deduct', 'deduct', 'total', 'net']);
    expect(p.rows).toHaveLength(2);
    expect(p.rows[0]).toMatchObject({ code: '101', name: 'أحمد محمد علي', job: 'ويتر' });
  });
  it('payslip uses the net column; deductions are negative; empty cells are dropped', () => {
    const p = parsePayslipSheet(file);
    const a = payslipOf(p.columns, p.rows[0].values);
    expect(a.net).toBe(5200);
    expect(a.base).toBe(5000);
    expect(a.lines.find((l) => l.label === 'سلف')?.amount).toBe(-500);
    const b = payslipOf(p.columns, p.rows[1].values);
    expect(b.lines.map((l) => l.label)).toEqual(['المرتب الأساسي', 'بدل انتقال', 'صافي المرتب']);
  });
  it('without a net column, net = base + additions − deductions', () => {
    const p = parsePayslipSheet([['الاسم', 'الأساسي', 'حافز', 'خصم'], ['علي', 4000, 500, 300]]);
    expect(payslipOf(p.columns, p.rows[0].values).net).toBe(4200);
  });
  it('reads amounts in any format', () => {
    expect(parseAmount('٣,٥٠٠ ج')).toBe(3500);
    expect(parseAmount('(200)')).toBe(-200);
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('—')).toBeNull();
    expect(classifyColumn('أيام الغياب')).toBe('skip');
    expect(classifyColumn('خصم غياب')).toBe('deduct');
  });
  it('a file with no name column is rejected with a clear message', () => {
    expect(parsePayslipSheet([['x', 'y'], [1, 2]]).errors[0]).toMatch(/الاسم/);
  });
});

describe('payroll file — not money', () => {
  it('time, date and status columns never become payslip lines', () => {
    const p = parsePayslipSheet([['الاسم', 'وقت الحضور', 'الحالة', 'الأساسي'], ['علي', '8:55 ص', 'إذن', 4000]]);
    expect(p.columns.map((c) => c.label)).toEqual(['الأساسي']);
    expect(parseAmount('8:30')).toBeNull();
  });
});
