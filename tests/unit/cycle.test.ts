import { describe, it, expect, afterEach } from 'vitest';
import { monthKey, monthDays, dayInMonth, cycleRangeAr, setCycleStartResolver, normalizeCycleStart } from '../../shared/dates';

describe('pay month starting on the 26th', () => {
  afterEach(() => setCycleStartResolver(() => 1));
  it('names the month after the month it ends in', () => {
    expect(monthKey('2026-11-25', 26)).toBe('2026-11');
    expect(monthKey('2026-11-26', 26)).toBe('2026-12');
    expect(monthKey('2026-12-31', 26)).toBe('2027-01');
    expect(monthKey('2026-12-31')).toBe('2026-12');
  });
  it('lists the days 26 → 25', () => {
    const d = monthDays('2026-12', 26);
    expect([d[0], d.at(-1), d.length]).toEqual(['2026-11-26', '2026-12-25', 30]);
    expect(monthDays('2026-03', 26)[0]).toBe('2026-02-26');
    expect(dayInMonth('2026-12-09', 26)).toEqual({ index: 14, total: 30, left: 16 });
    expect(cycleRangeAr('2026-12', 26)).toBe('26 نوفمبر – 25 ديسمبر');
  });
  it('uses the restaurant setting by default and validates it', () => {
    setCycleStartResolver(() => 26);
    expect(monthKey('2026-11-27')).toBe('2026-12');
    expect(normalizeCycleStart(40)).toBe(1);
    expect(normalizeCycleStart('26')).toBe(26);
  });
});
