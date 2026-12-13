import { describe, expect, it } from 'vitest';
import { PLANS, EXTRA_BRANCH_EGP, usdOf, fmtEgp, paidExtraBranches, type RestaurantPlan } from '../../shared/plans';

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
