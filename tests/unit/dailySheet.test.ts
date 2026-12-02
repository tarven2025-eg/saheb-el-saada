import { describe, it, expect } from 'vitest';
import { parseSheet, parseTime, parseStatus, evaluateRow, pickShift, normCode, csvRows , namesMatch } from '../../shared/dailySheet';
import { DEFAULT_SHIFTS } from '../../shared/attendance';

const [morning, night] = DEFAULT_SHIFTS;

describe('Daily attendance sheet', () => {
  it('reads times in many forms', () => {
    expect(parseTime('8:30').time).toBe('08:30');
    expect(parseTime('٨:٣٠ ص').time).toBe('08:30');
    expect(parseTime('5:10 م').time).toBe('17:10');
    expect(parseTime('05:10 PM').time).toBe('17:10');
    expect(parseTime(0.354166667).time).toBe('08:30');
    expect(parseTime(new Date(Date.UTC(1899, 11, 30, 17, 5))).time).toBe('17:05');
    expect(parseTime('').time).toBeNull();
    expect(parseTime('بكرة').error).toBeTruthy();
  });
  it('reads the status column', () => {
    expect(parseStatus('')).toBe('normal');
    expect(parseStatus('استأذن')).toBe('permission');
    expect(parseStatus('أيوه')).toBe('permission');
    expect(parseStatus('غياب بدون إذن')).toBe('absent');
    expect(parseStatus('أجازة')).toBe('off');
  });
  it('finds the header row and the columns', () => {
    const r = parseSheet([['كشف حضور يوم 1/12'], ['كود الموظف', 'الاسم', 'وقت الحضور', 'الحالة', 'ملاحظات'], ['007', 'أحمد', '8:20', '', ''], ['12', 'سارة', '', 'إذن', 'دكتور'], ['', '', '', '', '']]);
    expect(r.errors).toEqual([]);
    expect(r.rows.length).toBe(2);
    expect(r.rows[1]).toMatchObject({ code: '12', status: 'permission', note: 'دكتور', time: null });
    expect(normCode(r.rows[0].code)).toBe('7');
    expect(parseSheet([['a', 'b']]).errors.length).toBe(1);
  });
  it('decides present / late / excused / absent / off', () => {
    expect(evaluateRow('2026-12-01', { time: '08:05', status: 'normal' }, morning)).toMatchObject({ status: 'present', lateMinutes: 0, labelAr: 'حاضر' });
    expect(evaluateRow('2026-12-01', { time: '08:40', status: 'normal' }, morning)).toMatchObject({ lateMinutes: 40, excused: false, labelAr: 'متأخر' });
    expect(evaluateRow('2026-12-01', { time: '08:40', status: 'permission' }, morning)).toMatchObject({ lateMinutes: 40, excused: true, labelAr: 'متأخر بإذن' });
    expect(evaluateRow('2026-12-01', { time: null, status: 'permission' }, morning)).toMatchObject({ status: 'absent', excused: true });
    expect(evaluateRow('2026-12-01', { time: null, status: 'normal' }, morning)).toMatchObject({ status: 'absent', excused: false, labelAr: 'غياب بدون إذن' });
    expect(evaluateRow('2026-12-01', { time: null, status: 'off' }, morning).status).toBe('off');
    // "5:30" for the night shift means 17:30
    expect(evaluateRow('2026-12-01', { time: '05:30', status: 'normal' }, night)).toMatchObject({ lateMinutes: 30, firstIn: '2026-12-01T17:30:00' });
    // after midnight on the night shift
    expect(evaluateRow('2026-12-01', { time: '00:30', status: 'normal' }, night)).toMatchObject({ firstIn: '2026-12-02T00:30:00' });
    expect(pickShift('5:05', null, DEFAULT_SHIFTS)?.id).toBe(night.id);
    expect(pickShift('08:10', null, DEFAULT_SHIFTS)?.id).toBe(morning.id);
  });
  it('reads CSV with BOM and semicolons', () => {
    expect(csvRows('﻿الكود;الاسم\n1;"علي, محمد"\n')).toEqual([['الكود', 'الاسم'], ['1', 'علي, محمد']]);
  });
});

describe('namesMatch (joining with the employee code)', () => {
  it('accepts the same person written differently', () => {
    expect(namesMatch('أحمد محمد علي', 'احمد محمد')).toBe(true);
    expect(namesMatch('عبد الله سامي', 'عبدالله سامي حسن')).toBe(true);
    expect(namesMatch('فاطمة', 'فاطمه السيد')).toBe(true);
  });
  it('rejects a different person', () => {
    expect(namesMatch('أحمد محمد', 'محمود محمد')).toBe(false);
    expect(namesMatch('أحمد محمد', 'أحمد سعيد')).toBe(false);
    expect(namesMatch('', 'أحمد')).toBe(false);
  });
});
