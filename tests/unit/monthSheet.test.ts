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

import { colorMark, evaluateRow } from '../../shared/dailySheet';
describe('colour-marked attendance', () => {
  it('reads colours', () => {
    expect(colorMark('FF0000')).toBe('late');
    expect(colorMark('C6EFCE')).toBe('permission');
    expect(colorMark('000000')).toBe('absent');
    expect(colorMark('FFFFFF')).toBeNull();
    expect(colorMark('FFFF00')).toBeNull();
  });
  it('reads a grid: one row per employee, one column per day', () => {
    const rows = [['الكود', 'الاسم', 26, 27, 28, 1, 2, 3], ['7', 'أحمد', '8:30', 'OF', '', '8:00', '8:20', '']];
    const fills = [[], [null, null, 'FF0000', null, '000000', null, 'C6EFCE', null]];
    const p = parseSheet(rows, { fills, periodEnd: '2026-11', today: '2026-12-08' });
    expect(p.layout).toBe('matrix');
    const shift = { id: 'm', nameAr: '', start: '08:00', end: '18:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 0, overtimeAfterMinutes: 15 };
    expect(p.rows.map((r) => [r.date, evaluateRow(r.date!, r, shift).labelAr])).toEqual([
      ['2026-10-26', 'متأخر'], ['2026-10-27', 'أجازة'], ['2026-10-28', 'غياب بدون إذن'], ['2026-11-01', 'حاضر'], ['2026-11-02', 'متأخر بإذن'], ['2026-11-03', 'حاضر'],
    ]);
  });
});
