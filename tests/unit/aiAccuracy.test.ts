import { describe, it, expect } from 'vitest';
import { distribute, propose, resolveGroup, type AiScope, type ScopeEmployee } from '../../shared/aiPropose';
import { staffAnswer } from '../../shared/staffHelper';

const E = (name: string, code: string, accessRole: ScopeEmployee['accessRole'], positionId: string, supervisorId: string | null = null): ScopeEmployee =>
  ({ name, code, accessRole, positionId, supervisorId, uid: 'u' + code });

function team(): AiScope {
  const employees = new Map<string, ScopeEmployee>([
    ['gm', E('المدير العام', '1', 'gm', 'general_manager')],
    ['m1', E('المدير', '2', 'manager', 'restaurant_manager')],
    ['s1', E('المشرف ياسر', '10', 'supervisor', 'supervisor')],
    ['s2', E('المشرف كريم', '11', 'supervisor', 'supervisor')],
    ['s3', E('المشرف هاني', '12', 'supervisor', 'supervisor')],
  ]);
  for (let i = 0; i < 7; i++) employees.set(`w${i}`, E(`ويتر ${i}`, `${100 + i}`, 'staff', 'waiter', i < 2 ? 's1' : null));
  for (let i = 0; i < 3; i++) employees.set(`c${i}`, E(`كاشير ${i}`, `${200 + i}`, 'staff', 'cashier'));
  employees.set('cap', E('كابتن سامي', '300', 'staff', 'captain'));
  return { role: 'manager', eid: 'm1', hasFile: false, employees, shifts: new Map([['morning', 'صباحي']]), requests: new Map() };
}

describe('exact selection by rule (group)', () => {
  it('"all waiters" takes exactly the waiters — not the captain, not managers', () => {
    const ids = resolveGroup({ positionIds: ['waiter'], supervisorId: null, withoutSupervisor: false, everyone: false }, team()) as string[];
    expect(ids.sort()).toEqual(['w0', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6']);
  });
  it('never includes the user or the general manager', () => {
    const ids = resolveGroup({ positionIds: null, supervisorId: null, withoutSupervisor: false, everyone: true }, team()) as string[];
    expect(ids).not.toContain('m1');
    expect(ids).not.toContain('gm');
    expect(ids).toHaveLength(team().employees.size - 2);
  });
  it('supervisor team and "without supervisor"', () => {
    expect((resolveGroup({ positionIds: null, supervisorId: 's1', withoutSupervisor: false, everyone: false }, team()) as string[]).sort()).toEqual(['w0', 'w1']);
    const free = resolveGroup({ positionIds: ['waiter'], supervisorId: null, withoutSupervisor: true, everyone: false }, team()) as string[];
    expect(free.sort()).toEqual(['w2', 'w3', 'w4', 'w5', 'w6']);
  });
  it('rejects unknown jobs and empty rules instead of guessing', () => {
    expect(typeof resolveGroup({ positionIds: ['waiters'], supervisorId: null, withoutSupervisor: false, everyone: false }, team())).toBe('string');
    expect(typeof resolveGroup({ positionIds: null, supervisorId: null, withoutSupervisor: false, everyone: false }, team())).toBe('string');
  });
  it('send_message to a group lists every person by name and code', () => {
    const r = propose('send_message', { summary: 'رسالة', employeeIds: [], group: { positionIds: ['cashier'], supervisorId: null, withoutSupervisor: false, everyone: false }, titleAr: 'تنبيه', bodyAr: 'اجتماع' }, team(), 'a1');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect((r.action.input as { employeeIds: string[] }).employeeIds.sort()).toEqual(['c0', 'c1', 'c2']);
      expect(r.action.details.join(' ')).toContain('(200)');
    }
  });
});

describe('even distribution computed by the site', () => {
  it('splits everyone with no one lost or doubled, sizes differ by at most 1', () => {
    const r = distribute({ employeeIds: [], group: { positionIds: null, supervisorId: null, withoutSupervisor: false, everyone: true }, supervisorIds: null, countCurrentTeams: false }, team());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const all = r.plan.flatMap((p) => p.employeeIds);
    expect(all).toHaveLength(11);
    expect(new Set(all).size).toBe(11);
    expect(all).not.toContain('s1');
    const sizes = r.plan.map((p) => p.employeeIds.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });
  it('spreads each job fairly (cashiers are not all with one supervisor)', () => {
    const r = distribute({ employeeIds: [], group: { positionIds: ['waiter', 'cashier'], supervisorId: null, withoutSupervisor: false, everyone: false }, supervisorIds: null, countCurrentTeams: false }, team());
    if (!r.ok) throw new Error(r.error);
    for (const p of r.plan) expect(p.employeeIds.filter((x) => x.startsWith('c'))).toHaveLength(1);
  });
  it('countCurrentTeams balances the final teams', () => {
    const r = distribute({ employeeIds: [], group: { positionIds: ['waiter'], supervisorId: null, withoutSupervisor: true, everyone: false }, supervisorIds: null, countCurrentTeams: true }, team());
    if (!r.ok) throw new Error(r.error);
    const got = Object.fromEntries(r.plan.map((p) => [p.supervisorId, p.employeeIds.length]));
    // s1 already has 2 → 5 new waiters go 1 / 2 / 2 so every team ends with 3 or 2.
    expect((got.s1 ?? 0) + 2).toBeLessThanOrEqual(3);
    expect(r.total).toBe(5);
  });
  it('refuses a non-supervisor as target', () => {
    const r = distribute({ employeeIds: ['w2'], group: null, supervisorIds: ['w3'], countCurrentTeams: false }, team());
    expect(r.ok).toBe(false);
  });
});

describe('duplicate employee code guard', () => {
  it('refuses to approve when two accounts claim the same record', () => {
    const s = team();
    s.requests = new Map([['uA', { name: 'ويتر 3', matchedEmployeeId: 'w3' }], ['uB', { name: 'حد تاني', matchedEmployeeId: 'w3' }]]);
    const r = propose('approve_join_requests', { summary: 'قبول', items: [{ uid: 'uA', linkEmployeeId: 'w3', positionId: 'waiter', supervisorId: null }] }, s, 'a1');
    expect(r.ok).toBe(false);
  });
});

describe('free staff helper', () => {
  const ctx = { firstName: 'أحمد' };
  it('answers a menu item with its price from the official menu', () => {
    const r = staffAnswer('سعر أم علي كام؟', ctx);
    expect(r.text).toContain('أم علي');
    expect(r.text).toMatch(/\d+ ج/);
  });
  it('never talks about colleagues', () => {
    expect(staffAnswer('الـKPI بتاع زمايلي كام؟', ctx).text).toContain('زمايلك');
  });
  it('does not invent allergy info', () => {
    const r = staffAnswer('الشيش طاووق فيه مكسرات؟', ctx);
    expect(r.text).not.toMatch(/مفيهوش مكسرات|خالي من/);
  });
  it('says so when an item is not on the menu', () => {
    expect(staffAnswer('سعر السوشي سالمون', ctx).text).toContain('مالقتش');
  });
  it('explains the LAST method from the academy', () => {
    const r = staffAnswer('اشرحلي منهج LAST', ctx);
    expect(r.text.length).toBeGreaterThan(40);
    expect(r.links?.length).toBeGreaterThan(0);
  });
});
