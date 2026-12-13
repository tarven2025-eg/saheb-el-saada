import { describe, expect, it } from 'vitest';
import { computePay, leftPart, DEFAULT_PAY } from '../../shared/pay';
import { monthDays } from '../../shared/dates';

describe('left during the cycle (تصفية)', () => {
  const days = monthDays('2026-12', 26);
  it('counts the cycle days up to the last working day', () => {
    const l = leftPart(days, days[9]);
    expect(l).toEqual({ worked: 10, total: days.length, lastDay: days[9] });
    expect(leftPart(days, days[days.length - 1])).toBeNull();
    expect(leftPart(days, null)).toBeNull();
  });
  it('pays base and KPI only for the days worked, no no-off gift', () => {
    const left = leftPart(days, days[14])!;
    const r = computePay({ rate: { base: 6000, kpiBonus: 1000 }, kpi: { total: 100, grade: 'excellent' as any, locked: false }, attendance: { offUnused: 2, unexcusedAbsences: 0, noOffMonth: true }, challengeWon: false, adjustments: [], left }, DEFAULT_PAY);
    const base = r.lines.find((x) => x.key === 'base')!;
    expect(base.amount).toBe(Math.round((6000 * 15) / days.length));
    expect(r.lines.find((x) => x.key === 'nooff')).toBeUndefined();
  });
});
