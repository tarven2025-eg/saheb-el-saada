/** What each branch has of its own: shift times, and one note per week / month / day for whatever it uploads. */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { branchShifts, DEFAULT_SHIFTS } from '../../shared/attendance';
import { branchDocId, VIEW_CALLS } from '../../shared/branchScope';

describe('branch view', () => {
  const shift = (id: string, start: string, more: object = {}) => ({ ...DEFAULT_SHIFTS[0], id, start, ...more });
  const all = [
    shift('morning', '08:00'), shift('night', '16:00'),
    shift('morning__b2', '12:00', { branchId: 'b2', of: 'morning' }), shift('x1', '15:00', { branchId: 'b2' }), shift('x2', '05:00', { branchId: 'b3' }),
  ];
  const times = (branch: string) => branchShifts(all, branch).map((s) => `${s.id} ${s.start}`);

  it('a branch works with the restaurant\'s shifts, its own version of the ones it changed, and the ones it added', () => {
    expect(times('saada-main')).toEqual(['morning 08:00', 'night 16:00']);
    expect(times('b2')).toEqual(['morning 12:00', 'night 16:00', 'x1 15:00']); // same id: people on «morning» stay on it
    expect(times('b3')).toEqual(['morning 08:00', 'night 16:00', 'x2 05:00']);
    expect(branchShifts([], 'b2')).toEqual([]);
  });

  it('the main branch keeps the plain document id, so everything saved before branches still counts', () => {
    expect(['saada-main', null, undefined, ''].map((b) => branchDocId('2026-12', b))).toEqual(['2026-12', '2026-12', '2026-12', '2026-12']);
    expect(branchDocId('2026-12', 'b2')).toBe('2026-12__b2');
  });

  it('every call that is told the branch on screen exists on the server', () => {
    const src = readdirSync('functions/src').filter((f) => f.endsWith('.ts')).map((f) => readFileSync(`functions/src/${f}`, 'utf8')).join('\n');
    expect([...VIEW_CALLS].filter((name) => !new RegExp(`export const ${name} = callable`).test(src))).toEqual([]);
  });
});
