import { describe, it, expect } from 'vitest';
import { computePay, withPayDefaults, rateFor, payOf, branchPay, emptyBranchPay, DEFAULT_PAY } from '../../shared/pay';
import { nextStatus } from '../../shared/requests';

describe('pay', () => {
  const cfg = withPayDefaults();
  it('defaults hold the restaurant numbers', () => {
    expect(cfg.rates.waiter).toEqual({ base: 6000, kpiBonus: 750 });
    expect(cfg.rates.captain).toEqual({ base: 7500, kpiBonus: 1000 });
  });
  it('tiers the KPI bonus and shows the next tier', () => {
    const r = computePay({ rate: cfg.rates.waiter, kpi: { total: 84, grade: 'very_good', locked: false }, attendance: { offUnused: 1, unexcusedAbsences: 1 }, challengeWon: false, adjustments: [{ amount: 300, kind: 'tip', reasonAr: '' }, { amount: 500, kind: 'advance', reasonAr: '' }] }, cfg);
    expect(r.kpiBonusEarned).toBe(600);
    // Absence without permission = an automatic 3-day penalty.
    expect(r.total).toBe(6000 + 600 + 200 - 3 * 200 + 300 - 500);
    expect(r.nextTier).toEqual({ gradeAr: 'ممتاز', atScore: 90, extra: 150 });
  });
  it('absence: 3-day penalty unless the manager lowered it; with permission one day', () => {
    const at = (a: object) => computePay({ rate: cfg.rates.waiter, kpi: null, attendance: { offUnused: 0, unexcusedAbsences: 2, ...a }, challengeWon: false, adjustments: [] }, cfg);
    expect(at({}).lines.find((l) => l.key === 'absence')?.amount).toBe(-6 * 200);
    expect(at({ absencePenaltyDays: 4 }).lines.find((l) => l.key === 'absence')?.amount).toBe(-4 * 200);
    expect(at({ absencePenaltyDays: 0 }).lines.find((l) => l.key === 'absence')).toBeUndefined();
    expect(at({ absencePenaltyDays: 0, excusedAbsences: 2 }).lines.find((l) => l.key === 'absence_excused')?.amount).toBe(-2 * 200);
    expect(computePay({ rate: cfg.rates.waiter, kpi: null, attendance: { offUnused: 0, unexcusedAbsences: 1, excusedAbsences: 1 }, challengeWon: false, adjustments: [] }, { ...cfg, deductUnexcusedAbsence: false }).lines.some((l) => l.key.startsWith('absence'))).toBe(false);
  });
  it('no rate → no total; locked → final, no hint', () => {
    expect(computePay({ rate: null, kpi: null, attendance: null, challengeWon: false, adjustments: [] }, cfg).hasRate).toBe(false);
    const r = computePay({ rate: cfg.rates.captain, kpi: { total: 72, grade: 'good', locked: true }, attendance: null, challengeWon: true, adjustments: [] }, { ...cfg, challengeBonus: 250 });
    expect(r.final).toBe(true);
    expect(r.nextTier).toBeNull();
    expect(r.total).toBe(7500 + 500 + 250);
  });
  it('employee override wins over position; sanitizes input', () => {
    const c = withPayDefaults({ ...DEFAULT_PAY, employeeRates: { e1: { base: 6500, kpiBonus: 800 } }, rates: { waiter: { base: -5, kpiBonus: 750 }, 'bad key': { base: 1, kpiBonus: 1 } } as never });
    expect(rateFor(c, 'e1', 'waiter')).toEqual({ base: 6500, kpiBonus: 800 });
    expect(rateFor(c, 'e2', 'waiter')).toEqual({ base: 0, kpiBonus: 750 });
    expect(c.rates['bad key']).toBeUndefined();
  });
});

describe('requests', () => {
  const r = { status: 'waiting_peer' as const, employeeId: 'a', withEmployeeId: 'b', supervisorId: 's' };
  it('swap: peer first, then manager', () => {
    expect(nextStatus(r, 'approve', { eid: 'm', role: 'manager' })).toHaveProperty('error');
    expect(nextStatus(r, 'peer_accept', { eid: 'c', role: 'staff' })).toHaveProperty('error');
    expect(nextStatus(r, 'peer_accept', { eid: 'b', role: 'staff' })).toEqual({ status: 'pending' });
    const p = { ...r, status: 'pending' as const };
    expect(nextStatus(p, 'approve', { eid: 's', role: 'supervisor' })).toEqual({ status: 'approved' });
    expect(nextStatus(p, 'approve', { eid: 'x', role: 'supervisor' })).toHaveProperty('error');
    expect(nextStatus(p, 'approve', { eid: 'a', role: 'manager' })).toHaveProperty('error');
    expect(nextStatus(p, 'cancel', { eid: 'a', role: 'staff' })).toEqual({ status: 'cancelled' });
  });

  it('each branch has its own salaries, and no restaurant starts with another one\'s', () => {
    expect(payOf(undefined, null, true).rates).toEqual(DEFAULT_PAY.rates);
    expect(payOf(undefined, null, false).rates).toEqual({});
    const doc = { rates: { waiter: { base: 5000, kpiBonus: 0 } }, employeeRates: { e1: { base: 9000, kpiBonus: 0 } }, branches: { b2: branchPay(withPayDefaults({ rates: { waiter: { base: 4000, kpiBonus: 0 } } })), b3: emptyBranchPay({ challengeBonus: 300 }, true) } };
    expect(['saada-main', 'b2', 'b3', 'b4'].map((b) => rateFor(payOf(doc, b, true), 'x', 'waiter')?.base ?? null)).toEqual([5000, 4000, null, 5000]);
    expect(rateFor(payOf(doc, 'b2', true), 'e1', 'waiter')?.base).toBe(9000); // his own salary goes with him
    expect(doc.branches.b3).not.toHaveProperty('employeeRates');
  });
});
