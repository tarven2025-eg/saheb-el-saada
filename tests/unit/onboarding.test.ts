import { describe, it, expect } from 'vitest';
import { onboardingStatus } from '../../shared/onboarding';
import { withFloor } from '../../shared/skills';

describe('onboarding path', () => {
  const base = { start: '2026-12-01', today: '2026-12-05', days: 0, correct: 0, total: 0, practical: 0, floorConfirmed: 0 };
  it('new employee: day counted, nothing done, no certificate', () => {
    const o = onboardingStatus(base);
    expect(o.day).toBe(5); expect(o.isNew).toBe(true); expect(o.certified).toBe(false);
  });
  it('certificate only when every step is met from server data', () => {
    expect(onboardingStatus({ ...base, days: 10, correct: 40, total: 50, practical: 1, floorConfirmed: 0 }).certified).toBe(false);
    expect(onboardingStatus({ ...base, days: 10, correct: 30, total: 50, practical: 1, floorConfirmed: 1 }).certified).toBe(false);
    expect(onboardingStatus({ ...base, days: 10, correct: 40, total: 50, practical: 1, floorConfirmed: 1 }).certified).toBe(true);
  });
  it('old employee is not shown the path', () => {
    expect(onboardingStatus({ ...base, start: '2025-01-01' }).isNew).toBe(false);
  });
});

describe('floor evidence', () => {
  it('confirmed challenges fill apply only where no practical rating exists', () => {
    expect(withFloor({ menu: 25 }, { menu: 3, service: 1, sales: 2 })).toEqual({ menu: 25, service: 60, sales: 75 });
  });
});
