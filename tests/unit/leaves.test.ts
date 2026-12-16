import { describe, it, expect } from 'vitest';
import { computeDay, summarizeMonth, type ShiftDef } from '../../shared/attendance';
import { leaveDays, leaveLabel, leaveOn } from '../../shared/leaves';

const shift: ShiftDef = { id: 'd', nameAr: 'صباحي', start: '09:00', end: '17:00', graceMinutes: 10, crossesMidnight: false } as ShiftDef;
const absent = (date: string, extra: Record<string, unknown> = {}) => ({ ...computeDay(date, shift, []), id: date, source: 'daily_sheet', ...extra });

describe('leave given ahead (إذن غياب لفترة)', () => {
  it('uses the monthly days off first, then each day is an absence with permission (no 3-day penalty)', () => {
    const days = Array.from({ length: 10 }, (_, i) => absent(`2026-12-${String(i + 1).padStart(2, '0')}`, { excused: true, leaveId: 'L1' }));
    const s = summarizeMonth(days, 4);
    expect(s.offDays).toBe(4);
    expect(s.offUnused).toBe(0);
    expect(s.excusedAbsences).toBe(6);
    expect(s.unexcusedAbsences).toBe(0);
    expect(s.absencePenaltyDays).toBe(0);
  });
  it('without a leave, a written absence after the allowance stays unexcused with a 3-day penalty', () => {
    const s = summarizeMonth([absent('2026-12-01'), absent('2026-12-02')], 4);
    expect(s.unexcusedAbsences).toBe(2);
    expect(s.absencePenaltyDays).toBe(6);
  });
  it('finds the active leave covering a date', () => {
    const ps = [
      { id: 'a', employeeId: 'e1', from: '2026-12-01', to: '2026-12-10', status: 'active' as const },
      { id: 'b', employeeId: 'e1', from: '2026-12-11', to: '2026-12-12', status: 'cancelled' as const },
    ];
    expect(leaveOn(ps, 'e1', '2026-12-10')?.id).toBe('a');
    expect(leaveOn(ps, 'e1', '2026-12-11')).toBeNull();
    expect(leaveOn(ps, 'e2', '2026-12-05')).toBeNull();
    expect(leaveDays('2026-12-01', '2026-12-10')).toBe(10);
    expect(leaveLabel({ reason: 'exams', note: '' })).toBe('امتحانات');
    expect(leaveLabel({ reason: 'other', note: 'سفر' })).toBe('سفر');
  });
});
