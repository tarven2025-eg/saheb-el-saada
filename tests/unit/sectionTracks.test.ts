import { describe, expect, it } from 'vitest';
import { computeTrackKpi, DEFAULT_KPI_CONFIG, withKpiDefaults, validateKpiConfig, type AttendanceSummary } from '../../shared/kpi';
import { defaultSection, sectionOf, trackOf, needsSection, scorePercent, cleanScores, SECTION_RATING_CRITERIA, planInspections, isStewardWork } from '../../shared/sections';
import { monthDays } from '../../shared/dates';

const att = (o: Partial<AttendanceSummary> = {}): AttendanceSummary => ({ scheduledDays: 26, presentDays: 26, unexcusedAbsences: 0, lateArrivals: 0, earlyDepartures: 0, unresolvedMissingPunches: 0, lateMinutes: 0, workedMinutes: 0, overtimeMinutes: 0, ...o });

describe('sections', () => {
  it('places people in their section from position / department', () => {
    expect(defaultSection({ positionId: 'feteer_maker', department: 'kitchen' })).toBe('feteer');
    expect(defaultSection({ positionId: 'commis_chef', department: 'kitchen' })).toBe('kitchen');
    expect(defaultSection({ positionId: 'control', department: 'kitchen' })).toBe('kitchen');
    expect(defaultSection({ positionId: 'barista', department: 'barista' })).toBe('bar');
    expect(defaultSection({ positionId: 'bar_back', department: 'steward' })).toBe('bar');
    expect(defaultSection({ positionId: 'shisha', department: 'shisha' })).toBe('shisha');
    expect(defaultSection({ positionId: 'waiter', department: 'floor' })).toBe('floor');
    expect(defaultSection({ positionId: 'steward', department: 'steward' })).toBeNull();
    expect(needsSection({ positionId: 'steward', department: 'steward' })).toBe(true);
    expect(sectionOf({ section: 'kitchen', positionId: 'steward', department: 'steward' })).toBe('kitchen');
    expect(sectionOf({ section: 'nonsense', positionId: 'waiter', department: 'floor' })).toBe('floor');
    expect(isStewardWork({ positionId: 'bar_back', department: 'steward' })).toBe(true);
    expect(isStewardWork({ positionId: 'bar_back', department: 'bar' })).toBe(false);
  });
  it('maps sections to KPI tracks', () => {
    expect(trackOf('bar')).toBe('section');
    expect(trackOf('kitchen')).toBe('section');
    expect(trackOf('feteer')).toBe('section');
    expect(trackOf('shisha')).toBe('shisha');
    expect(trackOf('floor')).toBe('standard');
    expect(trackOf(null)).toBe('standard');
  });
  it('scores 1–5 points to percent and rejects partial ratings', () => {
    const all5 = Object.fromEntries(SECTION_RATING_CRITERIA.map((c) => [c.id, 5]));
    const all1 = Object.fromEntries(SECTION_RATING_CRITERIA.map((c) => [c.id, 1]));
    expect(scorePercent(SECTION_RATING_CRITERIA, all5)).toBe(100);
    expect(scorePercent(SECTION_RATING_CRITERIA, all1)).toBe(0);
    expect(scorePercent(SECTION_RATING_CRITERIA, { clean: 5 })).toBeNull();
    expect(cleanScores(SECTION_RATING_CRITERIA, { clean: 9, self: 3, rules: 2.5, x: 4 })).toEqual({ self: 3 });
  });
});

describe('section KPI (50 attendance / 20 manager / 30 inspection)', () => {
  it('adds up the three parts', () => {
    const r = computeTrackKpi('section', { attendance: att({ unexcusedAbsences: 1 }), ratings: [{ id: 'r', percent: 75, kind: 'monthly' }], inspections: [{ id: 'i1', percent: 100, date: '2026-12-02' }, { id: 'i2', percent: 50, date: '2026-12-20' }] });
    // attendance 90% × 50 = 45, manager 75% × 20 = 15, inspection 75% × 30 = 22.5
    expect(r.total).toBe(82.5);
    expect(r.grade).toBe('very_good');
    expect(r.theoretical).toBe(0);
    expect(r.components.map((c) => c.key)).toEqual(['attendance', 'sectionManager', 'inspection']);
  });
  it('averages a steward\'s daily ratings', () => {
    const r = computeTrackKpi('section', { attendance: att(), ratings: [{ id: 'a', percent: 100, kind: 'daily' }, { id: 'b', percent: 50, kind: 'daily' }], inspections: [{ id: 'i', percent: 100, date: '2026-12-02' }] });
    expect(r.total).toBe(50 + 15 + 30);
  });
  it('without inspection the other parts are scaled to 100', () => {
    const r = computeTrackKpi('section', { attendance: att(), ratings: [{ id: 'r', percent: 100, kind: 'monthly' }], inspections: [] });
    expect(r.total).toBe(100);
    expect(r.incomplete).toBe(true);
  });
  it('attendance alone is never scaled up', () => {
    const r = computeTrackKpi('section', { attendance: att(), ratings: [], inspections: [] });
    expect(r.total).toBe(50);
    expect(r.grade).toBe('needs_improvement');
  });
  it('nothing at all gives 0', () => {
    expect(computeTrackKpi('section', { attendance: null, ratings: [], inspections: [] }).total).toBe(0);
  });
});

describe('shisha KPI (40 attendance / 60 manager)', () => {
  it('has no inspection part', () => {
    const r = computeTrackKpi('shisha', { attendance: att({ lateArrivals: 5 }), ratings: [{ id: 'r', percent: 50, kind: 'monthly' }], inspections: [{ id: 'x', percent: 0, date: '2026-12-01' }] });
    // attendance 90% × 40 = 36, manager 50% × 60 = 30
    expect(r.total).toBe(66);
    expect(r.components.map((c) => c.key)).toEqual(['attendance', 'sectionManager']);
  });
});

describe('config', () => {
  it('defaults are valid and old configs get the tracks', () => {
    expect(validateKpiConfig(DEFAULT_KPI_CONFIG)).toEqual([]);
    const c = withKpiDefaults({ practicalPoints: 50 } as never);
    expect(c.tracks.section).toEqual({ attendance: 50, manager: 20, inspection: 30 });
    expect(validateKpiConfig({ ...c, tracks: { ...c.tracks, section: { attendance: 50, manager: 20, inspection: 20 } } }).length).toBe(1);
  });
});

describe('surprise inspection plan', () => {
  const days = monthDays('2026-12', 26);
  it('one day in each half, different per section', () => {
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const p = planInspections(days, days[0], ['bar', 'kitchen', 'feteer'], rand);
    for (const s of ['bar', 'kitchen', 'feteer']) {
      expect(p[s].length).toBe(2);
      expect(days.indexOf(p[s][0])).toBeLessThan(Math.ceil(days.length / 2));
      expect(days.indexOf(p[s][1])).toBeGreaterThanOrEqual(Math.ceil(days.length / 2));
    }
  });
  it('mid-month plans only use the days left', () => {
    const from = days[20];
    const p = planInspections(days, from, ['bar'], () => 0.5);
    expect(p.bar.every((d) => d >= from)).toBe(true);
    expect(p.bar.length).toBe(2);
    expect(planInspections(days, '2099-01-01', ['bar'], Math.random)).toEqual({});
  });
});

describe('section uploaders', () => {
  it('uses the named duty first, then the managed section, only for upload sections', async () => {
    const { uploadSectionsOf, isSectionUploader } = await import('../../shared/sections');
    expect(uploadSectionsOf({ sectionDuty: 'floor' })).toEqual(['floor']);
    expect(uploadSectionsOf({ managesSection: 'kitchen', sectionDuty: 'floor' })).toEqual(['floor', 'kitchen']);
    expect(uploadSectionsOf({ managesSection: 'bar', sectionDuty: 'bar' })).toEqual(['bar']);
    expect(uploadSectionsOf({ managesSection: 'management' })).toEqual([]);
    expect(uploadSectionsOf({ sectionDuty: 'nope' })).toEqual([]);
    expect(uploadSectionsOf(null)).toEqual([]);
    expect(isSectionUploader({ managesSection: 'shisha' }, 'shisha')).toBe(true);
    expect(isSectionUploader({ managesSection: 'shisha' }, 'floor')).toBe(false);
  });
});

describe('section manager duties', () => {
  it('every managed section (floor included) has its duties, inspection only where inspected', async () => {
    const { managerDuties, MANAGED_SECTIONS } = await import('../../shared/sections');
    expect(MANAGED_SECTIONS).toContain('floor');
    for (const s of MANAGED_SECTIONS) expect(managerDuties(s).length).toBeGreaterThanOrEqual(4);
    expect(managerDuties('floor').join(' ')).toContain('التقييم اليومي');
    expect(managerDuties('bar').join(' ')).toContain('تشييك');
    expect(managerDuties('shisha').join(' ')).not.toContain('تشييك');
    expect(managerDuties('floor').join(' ')).not.toContain('سلف');
  });
});
