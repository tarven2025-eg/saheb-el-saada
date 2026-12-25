import { describe, it, expect } from 'vitest';
import { computePay, withPayDefaults } from '../../shared/pay';
import { sheetHead, sheetRow, SHEET_HEAD, type PayRow } from '../../shared/payReport';
import { kpiPayMode, widestEvalMode } from '../../shared/profile';

/* «فلوسي» and the payslip follow the restaurant's evaluation system (ظبّط إيفرا على مطعمك). */
describe('pay by evaluation mode', () => {
  const cfg = withPayDefaults();
  const base = { rate: cfg.rates.waiter, attendance: { offUnused: 1, unexcusedAbsences: 0 }, challengeWon: false, adjustments: [{ amount: 400, kind: 'advance' as const, reasonAr: 'سلفة', byName: 'فارس' }] };
  const kpi = { total: 92, grade: 'excellent' as const, locked: false };

  it('maps the evaluation mode', () => {
    expect(kpiPayMode({ evalMode: 'kpi_bonus' })).toBe('pay');
    expect(kpiPayMode({ evalMode: 'kpi_score' })).toBe('score');
    expect(kpiPayMode({ evalMode: 'none' })).toBe('off');
    // one sheet, branches that work differently: the bonus column stays as long as one of them needs it
    expect(widestEvalMode(['none', 'kpi_bonus', 'kpi_score'], 'none')).toBe('kpi_bonus');
    expect(widestEvalMode(['none', 'kpi_score'], 'kpi_bonus')).toBe('kpi_score');
    expect(widestEvalMode(['none', 'none'], 'kpi_bonus')).toBe('none');
    expect(widestEvalMode([], 'none')).toBe('none'); // a new restaurant without staff yet
  });
  it('pay: a KPI bonus line; final only once the KPI is locked', () => {
    const r = computePay({ ...base, kpi, kpiMode: 'pay', cycleOver: true }, cfg);
    expect(r.lines.find((l) => l.key === 'kpi')?.amount).toBe(750);
    expect(r.kpiBonusMax).toBe(750);
    expect(r.total).toBe(6000 + 750 + 200 - 400);
    expect(r.final).toBe(false);
  });
  it('score / off: no bonus line, no money at stake, no next-tier hint', () => {
    for (const m of ['score', 'off'] as const) {
      const r = computePay({ ...base, kpi, kpiMode: m }, cfg);
      expect(r.lines.some((l) => l.key === 'kpi')).toBe(false);
      expect(r.kpiBonusMax).toBe(0);
      expect(r.kpiBonusEarned).toBe(0);
      expect(r.nextTier).toBeNull();
      expect(r.total).toBe(6000 + 200 - 400);
    }
  });
  it('score / off: the month is final once the cycle is over (no KPI lock to wait for)', () => {
    expect(computePay({ ...base, kpi: null, kpiMode: 'off', cycleOver: false }, cfg).final).toBe(false);
    expect(computePay({ ...base, kpi: null, kpiMode: 'off', cycleOver: true }, cfg).final).toBe(true);
    expect(computePay({ ...base, kpi, kpiMode: 'score', cycleOver: true }, cfg).final).toBe(true);
  });
  it('the advance keeps who recorded it on the slip', () => {
    const r = computePay({ ...base, kpi: null, kpiMode: 'off' }, cfg);
    expect(r.lines.find((l) => l.key.startsWith('adj_'))?.noteAr).toContain('من: فارس');
  });
  it('sheet columns: no KPI columns without a KPI, no bonus column without money', () => {
    expect(sheetHead('pay')).toEqual(SHEET_HEAD);
    expect(sheetHead('off')).not.toContain('حافز الـ KPI');
    expect(sheetHead('off')).not.toContain('تقييم الـ KPI %');
    expect(sheetHead('score')).toContain('تقييم الـ KPI %');
    expect(sheetHead('score')).not.toContain('حافز الـ KPI');
    const res = computePay({ ...base, kpi: null, kpiMode: 'off', cycleOver: true }, cfg);
    const row: PayRow = { employeeId: 'e1', code: 'E-1', name: 'أحمد', position: 'ويتر', ...res, adjustments: [{ id: 'a', amount: 400, kind: 'advance', reasonAr: 'سلفة' }], days: null, kpiInfo: null };
    row.lines = row.lines.map((l) => (l.key.startsWith('adj_') ? { ...l, key: 'adj_a' } : l));
    for (const m of ['pay', 'score', 'off'] as const) {
      const r = sheetRow(row, 30, m), h = sheetHead(m);
      expect(r).toHaveLength(h.length);
      expect(r[h.indexOf('صافي المرتب')]).toBe(6000 + 200 - 400);
      expect(r[h.indexOf('السلف')]).toBe(400);
      expect(r[h.indexOf('الحالة')]).toBe('نهائي');
      expect(sheetRow({ ...row, hasRate: false }, 30, m)).toHaveLength(h.length);
    }
  });
});
