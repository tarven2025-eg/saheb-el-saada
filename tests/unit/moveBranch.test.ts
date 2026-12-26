import { describe, it, expect } from 'vitest';
import { codeProblem, freeCode, planMove, type Mover } from '../../shared/moveBranch';

const p = (id: string, branchId: string, employeeCode: string, more: Partial<Mover> = {}): Mover => ({ id, fullName: `اسم ${id}`, branchId, employeeCode, accessRole: 'staff', status: 'active', ...more });

describe('quick move to another branch', () => {
  const staff = [
    p('gm', 'main', '1', { accessRole: 'gm' }), p('mgr', 'main', '2', { accessRole: 'manager' }), p('sup', 'main', '10', { accessRole: 'supervisor' }),
    p('a', 'main', '101', { supervisorId: 'sup' }), p('b', 'main', '102', { supervisorId: 'sup' }), p('c', 'main', '103', { supervisorId: 'sup' }),
    p('x', 'bob', '101'), p('y', 'bob', '110', { deviceUserId: '103' }),
  ];
  it('says whose code is taken there, by a code or a fingerprint number, and offers a free one to each', () => {
    const rows = planMove(['a', 'b', 'c'], staff, 'bob', true);
    expect(rows.map((r) => [r.id, r.takenBy, r.suggested])).toEqual([['a', 'اسم x', '111'], ['b', undefined, undefined], ['c', 'اسم y', '112']]);
    expect(codeProblem(rows, {}, staff, 'bob')).toBeNull();
    expect(codeProblem(rows, { a: '102' }, staff, 'bob')?.text).toContain('102');
    expect(codeProblem(rows, { a: '110' }, staff, 'bob')).toEqual({ id: 'a', text: 'كود 110 مع اسم y هناك' });
    expect(codeProblem(rows, { a: ' ' }, staff, 'bob')).toEqual({ id: 'a', text: 'اكتبله كود' });
  });
  it('a supervisor goes first, his people who move stay his, and the ones who stay behind are named', () => {
    const rows = planMove(['a', 'sup', 'b'], staff, 'bob', true);
    expect(rows.map((r) => r.id)).toEqual(['sup', 'a', 'b']);
    expect(rows[0].staying).toEqual(['اسم c']);
    expect(rows.slice(1).map((r) => r.supervisorId)).toEqual(['sup', 'sup']);
    expect(planMove(['a'], staff, 'bob', true)[0].supervisorId).toBeNull();
  });
  it('the general manager never moves, a manager only by the general manager, nobody to where he already is', () => {
    expect(planMove(['gm', 'mgr', 'x', 'b'], staff, 'bob', false).map((r) => !!r.blocked)).toEqual([true, true, true, false]);
    expect(planMove(['mgr'], staff, 'bob', true)[0].blocked).toBeUndefined();
  });
  it('two people from two branches with the same code don\'t both arrive with it', () => {
    const three = [...staff, p('z', 'third', '102')];
    const rows = planMove(['b', 'z'], three, 'bob', true);
    expect(rows.map((r) => r.suggested)).toEqual([undefined, '111']);
    expect(codeProblem(rows, {}, three, 'bob')).toBeNull();
  });
  it('a free code follows the biggest number there', () => { expect([freeCode([]), freeCode(['7', 'SS-3', '12'])]).toEqual(['101', '13']); });
});
