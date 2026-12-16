import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, kpiOn, kpiPays, styleWeights, usedStyles, validateProfile, withProfileDefaults } from '../../shared/profile';
import { featureOn } from '../../shared/platformConfig';

describe('restaurant profile', () => {
  it('defaults to American service with the KPI linked to the bonus', () => {
    expect(withProfileDefaults(null)).toEqual(DEFAULT_PROFILE);
    expect(kpiOn(DEFAULT_PROFILE)).toBe(true);
    expect(kpiPays(DEFAULT_PROFILE)).toBe(true);
  });
  it('cleans unknown values and drops the primary from the extra styles', () => {
    const p = withProfileDefaults({ diningType: 'x' as never, primaryStyle: 'buffet', otherStyles: ['buffet', 'banquet', 'nope' as never, 'banquet'], evalMode: 'none' });
    expect(p.diningType).toBe('casual');
    expect(p.otherStyles).toEqual(['banquet']);
    expect(kpiOn(p)).toBe(false);
  });
  it('weights training 70/30 toward the main style, 100% when it is the only one', () => {
    const w = styleWeights({ primaryStyle: 'french', otherStyles: ['american', 'russian'] });
    expect(w.french).toBeCloseTo(0.7);
    expect(w.american).toBeCloseTo(0.15);
    expect(w.russian).toBeCloseTo(0.15);
    expect(w.buffet).toBe(0);
    expect(styleWeights({ primaryStyle: 'counter', otherStyles: [] }).counter).toBe(1);
    expect(usedStyles({ primaryStyle: 'french', otherStyles: ['american'] })).toEqual(['french', 'american']);
  });
  it('validates what the manager saves', () => {
    expect(validateProfile({ diningType: 'fine', primaryStyle: 'american', otherStyles: [], evalMode: 'kpi_score' })).toEqual([]);
    expect(validateProfile({ diningType: 'fine', primaryStyle: 'x' as never, evalMode: 'kpi_score' }).length).toBe(1);
    expect(validateProfile({ diningType: 'fine', primaryStyle: 'american', otherStyles: ['french', 'russian', 'english', 'family', 'buffet'], evalMode: 'none' }).length).toBe(1);
  });
  it('stays switched off until the platform owner opens it', () => {
    expect(featureOn('restaurantProfile', {}, {})).toBe(false);
    expect(featureOn('restaurantProfile', { restaurantProfile: true }, {})).toBe(true);
    expect(featureOn('restaurantProfile', {}, { restaurantProfile: true })).toBe(true);
    expect(featureOn('ai', {}, {})).toBe(true);
  });
});
