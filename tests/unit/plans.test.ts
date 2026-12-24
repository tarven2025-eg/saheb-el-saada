import { describe, expect, it } from 'vitest';
import { PLANS, EXTRA_BRANCH_EGP, usdOf, fmtEgp, paidExtraBranches, branchesAllowed, freeBranchesOf, type RestaurantPlan } from '../../shared/plans';

const DAY = 86400000;
const now = Date.parse('2026-12-13T10:00:00Z');

describe('plans', () => {
  it('prices are round EGP amounts', () => {
    expect(PLANS.starter.priceEgp).toBe(3000);
    expect(PLANS.pro.priceEgp).toBe(7500);
    expect(EXTRA_BRANCH_EGP).toBe(2000);
    expect(fmtEgp(3000)).toBe('3,000 ج.م');
    expect(usdOf(3000)).toBeCloseTo(53.57, 2);
  });

  it('lifetime: first branch free, extra branches only while paid', () => {
    const base: RestaurantPlan = { tier: 'lifetime', status: 'lifetime', extraBranches: 2 };
    expect(paidExtraBranches(base, now)).toBe(0);
    expect(paidExtraBranches({ ...base, branchesPaidThroughMs: now + 10 * DAY }, now)).toBe(2);
    expect(paidExtraBranches({ ...base, branchesPaidThroughMs: now - 1 * DAY }, now)).toBe(2); // grace days
    expect(paidExtraBranches({ ...base, branchesPaidThroughMs: now - 10 * DAY }, now)).toBe(0);
  });

  it('paid plans keep their extra branches', () => {
    expect(paidExtraBranches({ tier: 'starter', status: 'active', extraBranches: 3 }, now)).toBe(3);
    expect(paidExtraBranches(null, now)).toBe(0);
  });
});

describe('branchesAllowed (free gifted branches)', () => {
  const now = Date.UTC(2026, 11, 24);
  const life = { tier: 'lifetime' as const, status: 'lifetime' as const };
  it('lifetime with one free extra branch runs 2 branches without paying', () => {
    expect(branchesAllowed({ ...life, freeBranches: 1 }, now)).toBe(2);
  });
  it('any branch after the free ones needs a paid subscription', () => {
    expect(branchesAllowed({ ...life, freeBranches: 1, extraBranches: 2, branchesPaidThroughMs: now + 86400000 }, now)).toBe(4);
    expect(branchesAllowed({ ...life, freeBranches: 1, extraBranches: 2, branchesPaidThroughMs: now - 10 * 86400000 }, now)).toBe(2);
  });
  it('no gift = only the main branch', () => {
    expect(branchesAllowed(life, now)).toBe(1);
  });
  it('bad values are clamped', () => {
    expect(freeBranchesOf({ ...life, freeBranches: -3 })).toBe(0);
    expect(freeBranchesOf({ ...life, freeBranches: 99 })).toBe(10);
  });
});

import { rateFor, withPayDefaults } from '../../shared/pay';
describe('per-employee salary that starts from a month', () => {
  const cfg = withPayDefaults({ rates: { waiter: { base: 5000, kpiBonus: 800 } }, employeeRates: { e1: { base: 9000, kpiBonus: 1000, fromMonth: '2027-02', prev: { base: 6000, kpiBonus: 900 } } as never } });
  it('months before keep the previous rate, the start month and after use the new one', () => {
    expect(rateFor(cfg, 'e1', 'waiter', '2027-01')).toEqual({ base: 6000, kpiBonus: 900 });
    expect(rateFor(cfg, 'e1', 'waiter', '2027-02')).toEqual({ base: 9000, kpiBonus: 1000 });
    expect(rateFor(cfg, 'e1', 'waiter', '2027-05')).toEqual({ base: 9000, kpiBonus: 1000 });
  });
  it('no previous own rate → the position rate before the start month', () => {
    const c = withPayDefaults({ rates: { waiter: { base: 5000, kpiBonus: 800 } }, employeeRates: { e2: { base: 7000, kpiBonus: 800, fromMonth: '2027-02', prev: null } as never } });
    expect(rateFor(c, 'e2', 'waiter', '2027-01')).toEqual({ base: 5000, kpiBonus: 800 });
  });
  it('the start month survives saving the pay settings again', () => {
    expect(withPayDefaults(cfg).employeeRates.e1.fromMonth).toBe('2027-02');
  });
});
