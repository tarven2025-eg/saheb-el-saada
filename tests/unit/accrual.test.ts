import { describe, it, expect } from 'vitest';
import { accrue, penaltyAmount, computePay, withPayDefaults, seesPay } from '../../shared/pay';
import { monthDays, shiftEndMs, zonedMs } from '../../shared/dates';

describe('daily pay accrual', () => {
  const days = monthDays('2026-12', 26); // 26 Nov … 25 Dec
  it('cycle 26 → 25 has 30 days', () => { expect(days[0]).toBe('2026-11-26'); expect(days.at(-1)).toBe('2026-12-25'); expect(days.length).toBe(30); });
  it('Cairo wall clock → epoch (UTC+2 in December)', () => { expect(new Date(zonedMs('2026-12-10', '18:00')).toISOString()).toBe('2026-12-10T16:00:00.000Z'); });
  it('night shift ends next day 02:00', () => { expect(new Date(shiftEndMs('2026-12-10', '17:00', '02:00')).toISOString()).toBe('2026-12-11T00:00:00.000Z'); });
  it('adds a day only after the shift ends', () => {
    const end = (d: string) => shiftEndMs(d, '08:00', '18:00');
    const before = accrue(6000, days, zonedMs('2026-12-10', '17:59'), end);
    const after = accrue(6000, days, zonedMs('2026-12-10', '18:00'), end);
    expect(before.daysDone).toBe(14); expect(after.daysDone).toBe(15);
    expect(after.earned).toBe(3000); expect(after.addedToday).toBe(200);
    expect(accrue(6000, days, zonedMs('2026-12-26', '00:00'), end).earned).toBe(6000);
  });
  it('base line shows the earned part; penalties come off', () => {
    const cfg = withPayDefaults({});
    const acc = accrue(7500, days, zonedMs('2026-12-10', '20:00'), (d) => shiftEndMs(d, '08:00', '18:00'));
    const r = computePay({ rate: { base: 7500, kpiBonus: 0 }, kpi: null, attendance: null, challengeWon: false, adjustments: [{ kind: 'penalty', amount: penaltyAmount(7500, 0.5), reasonAr: 'x', days: 0.5 }], accrual: acc }, cfg);
    expect(r.lines[0].amount).toBe(3750);
    expect(r.total).toBe(3750 - 125);
  });
  it('only waiters and captains see فلوسي by default', () => {
    const cfg = withPayDefaults({});
    expect(seesPay(cfg, 'waiter')).toBe(true); expect(seesPay(cfg, 'captain')).toBe(true); expect(seesPay(cfg, 'steward')).toBe(false);
  });
});
