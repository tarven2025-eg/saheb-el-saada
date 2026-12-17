import { describe, it, expect } from 'vitest';
import { readinessIndicators } from '../../shared/career';

describe('promotion readiness without a KPI', () => {
  const base = { kpiHistory: [], practicalAvgByCompetency: { a: 90, b: 85 }, trainingCompletionPercent: 95, menuMasteryPercent: 85, leadershipAvg: 75, openImprovementPlans: 0 };
  it('drops the KPI indicator and judges on the rest', () => {
    const off = readinessIndicators({ ...base, kpiOn: false });
    expect(off.indicators.some((i) => i.labelAr.includes('KPI'))).toBe(false);
    expect(off.indicators).toHaveLength(5);
    expect(off.summaryAr).toContain('مؤشرات قوية');
  });
  it('keeps the KPI indicator by default', () => {
    expect(readinessIndicators(base).indicators.some((i) => i.labelAr.includes('KPI'))).toBe(true);
  });
});
