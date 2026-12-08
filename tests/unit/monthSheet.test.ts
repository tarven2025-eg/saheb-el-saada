import { describe, it, expect } from 'vitest';
import { parseSheet, parseDate } from '../../shared/dailySheet';

describe('monthly attendance sheet', () => {
  it('reads dates in common formats', () => {
    expect(parseDate('2026-11-03')).toBe('2026-11-03');
    expect(parseDate('3/11/2026')).toBe('2026-11-03');
    expect(parseDate('٣/١١/٢٠٢٦')).toBe('2026-11-03');
    expect(parseDate(46329)).toBe('2026-11-03');
    expect(parseDate('بكرة')).toBeNull();
  });
  it('keeps the date of each row', () => {
    const r = parseSheet([['الكود', 'الاسم', 'التاريخ', 'وقت الحضور', 'الحالة'], ['1', 'أحمد', '2026-11-01', '8:05', ''], ['1', 'أحمد', '2/11/2026', '', 'أجازة'], ['1', 'أحمد', 'x', '', '']]);
    expect(r.rows.map((x) => [x.date, x.status])).toEqual([['2026-11-01', 'normal'], ['2026-11-02', 'off']]);
    expect(r.errors[0]).toMatch(/تاريخ/);
  });
  it('daily files still work without a date column', () => {
    const r = parseSheet([['الكود', 'الاسم', 'وقت الحضور', 'الحالة'], ['1', 'أحمد', '8:05', '']]);
    expect(r.rows[0].date).toBeUndefined();
  });
});
