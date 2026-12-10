import { describe, it, expect } from 'vitest';
import { parseOffSchedule, saturdayOf } from '../../shared/offSchedule';
import { matchSheetEmployee } from '../../shared/dailySheet';
import { computePay, DEFAULT_PAY } from '../../shared/pay';

const ws = saturdayOf('2026-12-10');
describe('off-days table', () => {
  it('week starts on Saturday', () => expect(ws).toBe('2026-12-05'));
  it('names under weekday columns', () => {
    const p = parseOffSchedule([['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الاربعاء', 'الخميس', 'الجمعة'], ['محمد سعيد', 'كرم سيد\nعاطف محمد']], ws);
    expect(p.rows.map((r) => [r.name, r.dates[0]])).toEqual([['محمد سعيد', '2026-12-05'], ['كرم سيد', '2026-12-06'], ['عاطف محمد', '2026-12-06']]);
  });
  it('name column with OFF marks and a job column', () => {
    const p = parseOffSchedule([['الاسم', 'الوظيفة', 'السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الاربعاء', 'الخميس', 'الجمعة'], ['احمد عماد', 'شيشه', '', 'OFF']], ws);
    expect(p.rows).toEqual([{ name: 'احمد عماد', job: 'شيشه', dates: ['2026-12-06'] }]);
  });
  it('"day off" column with day names', () => {
    const p = parseOffSchedule([['الاسم', 'يوم الاجازة'], ['كرم', 'السبت و الاحد']], ws);
    expect(p.rows[0].dates).toEqual(['2026-12-05', '2026-12-06']);
  });
});

describe('sheet name matching', () => {
  const emps = [
    { id: 'a', name: 'احمد عماد', positionId: 'waiter' }, { id: 'b', name: 'احمد عماد شيشه', positionId: 'bar_back' },
    { id: 'c', name: 'كرم السيد عبد الفتاح', positionId: 'waiter' }, { id: 'd', name: 'صلاح عزالدين حسين', positionId: 'steward' },
    { id: 'e', name: 'شبانة', positionId: 'bar_back', aliases: ['محمد شبانه'] }, { id: 'f', name: 'محمد سعيد علي', positionId: 'waiter' }, { id: 'g', name: 'محمد سعيد حسن', positionId: 'chef_de_partie' },
  ];
  it('short names and spelling', () => {
    expect(matchSheetEmployee('كرم سيد', 'ويتر', emps).id).toBe('c');
    expect(matchSheetEmployee('صلاح عز الدين', '', emps).id).toBe('d');
    expect(matchSheetEmployee('محمد شبانه', 'شيشه', emps).id).toBe('e');
  });
  it('job column breaks a tie, else no guess', () => {
    expect(matchSheetEmployee('احمد عماد', 'شيشه', emps).id).toBe('b');
    expect(matchSheetEmployee('احمد عماد', 'ويتر', emps).id).toBe('a');
    expect(matchSheetEmployee('محمد سعيد', 'مطبخ', emps).id).toBe('g');
    expect(matchSheetEmployee('محمد سعيد', '', emps).id).toBeNull();
  });
});

describe('no day off bonus', () => {
  const base = { rate: { base: 6000, kpiBonus: 750 }, kpi: null, challengeWon: false, adjustments: [] };
  it('adds one paid day when the whole month had no day off', () => {
    const r = computePay({ ...base, attendance: { offUnused: 4, unexcusedAbsences: 0, noOffMonth: true } }, DEFAULT_PAY);
    expect(r.lines.find((l) => l.key === 'off')?.amount).toBe(800);
    expect(r.lines.find((l) => l.key === 'nooff')?.amount).toBe(200);
  });
  it('nothing extra when a day off was taken', () => {
    const r = computePay({ ...base, attendance: { offUnused: 3, unexcusedAbsences: 0, noOffMonth: false } }, DEFAULT_PAY);
    expect(r.lines.find((l) => l.key === 'nooff')).toBeUndefined();
  });
});

import { ratingPercent } from '../../shared/dailyRating';
import { computeKpi, withKpiDefaults } from '../../shared/kpi';
describe('daily floor rating', () => {
  it('1–5 stars → percent', () => {
    expect(ratingPercent({ speed: 5, guest: 5, menu: 5, look: 5, team: 5 })).toBe(100);
    expect(ratingPercent({ speed: 3, guest: 3, menu: 3, look: 3, team: 3 })).toBe(50);
    expect(ratingPercent({ speed: 5 })).toBeNull();
  });
  it('the month average fills the practical part when no manual score', () => {
    const cfg = withKpiDefaults({});
    const r = computeKpi({ exams: [], academy: { assignedModuleIds: [], results: [] }, practical: [], attendance: null, dailyPractical: { percent: 80, count: 10, ids: [] } } as never, cfg);
    const c = r.components.find((x: { key: string }) => x.key === "practicalManual") as unknown as { rawPercent: number | null };
    expect(c.rawPercent).toBe(80);
  });
});
