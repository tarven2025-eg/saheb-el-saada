import { describe, expect, it } from 'vitest';
import { crossCheckOff, type OffCheckRow, type PlannedOff } from '../../shared/offCheck';

// Week starts Saturday 2026-12-05 (Sat) → Fri 2026-12-11; next week starts 2026-12-12.
const row = (line: number, employeeId: string, date: string, status: OffCheckRow['status'], section: string | null = 'floor'): OffCheckRow =>
  ({ line, employeeId, code: employeeId.toUpperCase(), name: `موظف ${employeeId}`, date, month: date.slice(0, 7), status, section });
const sec = (s: string | null) => (s === 'floor' ? 'الصالة' : s === 'bar' ? 'البار' : 'المطعم');

describe('attendance vs off-days table', () => {
  const planned = new Map<string, PlannedOff>([
    ['a_2026-12-06', { byName: 'الورداني', sectionAr: 'الصالة' }],
    ['b_2026-12-07', { byName: 'الورداني', sectionAr: 'الصالة' }],
    ['c_2026-12-08', { byName: 'الورداني', sectionAr: 'الصالة' }],
  ]);
  const tables = new Set(['2026-12-05_floor']);

  it('flags each kind of mismatch with its line', () => {
    const out = crossCheckOff([
      row(10, 'a', '2026-12-06', 'present'), // came on his off day
      row(11, 'b', '2026-12-07', 'absent'), // absent on his off day
      row(12, 'c', '2026-12-08', 'off'), // matches the table → fine
      row(13, 'd', '2026-12-09', 'off'), // off but not in the table
      row(14, 'e', '2026-12-09', 'off', 'bar'), // bar has no table this week
    ], planned, tables, 4, sec);
    const by = (k: string) => out.filter((x) => x.kind === k);
    expect(by('came_on_off')).toHaveLength(1);
    expect(by('came_on_off')[0]).toMatchObject({ line: 10, code: 'A' });
    expect(by('came_on_off')[0].problem).toContain('الورداني');
    expect(by('absent_on_off')[0].line).toBe(11);
    expect(by('off_not_planned').map((x) => x.line)).toEqual([13]);
    expect(by('no_table')).toHaveLength(1);
    expect(by('no_table')[0].problem).toContain('البار');
    expect(out.some((x) => x.line === 12)).toBe(false);
  });

  it('counts off days over the monthly allowance once per person', () => {
    const rows = ['01', '03', '08', '15', '20', '22'].map((d, i) => row(i + 1, 'z', `2026-12-${d}`, 'off'));
    const out = crossCheckOff(rows, new Map(), new Set(), 4, sec).filter((x) => x.kind === 'too_many');
    expect(out).toHaveLength(1);
    expect(out[0].problem).toContain('6 أيام');
    expect(out[0].problem).toContain('زيادة 2');
  });

  it('does not nag a restaurant that never uploads off-days tables', () => {
    const out = crossCheckOff([row(1, 'q', '2026-12-09', 'off')], new Map(), new Set(), 4, sec);
    expect(out).toEqual([]);
  });

  it('a whole-restaurant table covers every section', () => {
    const out = crossCheckOff([row(1, 'q', '2026-12-09', 'off', 'bar')], new Map(), new Set(['2026-12-05']), 4, sec);
    expect(out.map((x) => x.kind)).toEqual(['off_not_planned']);
  });
});
