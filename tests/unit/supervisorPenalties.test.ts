import { describe, it, expect } from 'vitest';
import { givesPenaltiesToAll } from '../../shared/roles';
import { penaltySectionOf } from '../../shared/sections';

describe('supervisor penalties stay in his section where sections are on', () => {
  it('a supervisor no longer gives penalties to everyone with sections on', () => {
    expect(givesPenaltiesToAll('supervisor', 'supervisor', null, true)).toBe(false);
    expect(givesPenaltiesToAll('staff', 'supervisor', null, true)).toBe(false);
  });
  it('managers and management jobs still give to everyone', () => {
    expect(givesPenaltiesToAll('manager', 'supervisor', null, true)).toBe(true);
    expect(givesPenaltiesToAll('staff', 'branch_manager', null, true)).toBe(true);
    expect(givesPenaltiesToAll('staff', 'assistant_manager', null, true)).toBe(true);
  });
  it('without sections nothing changes', () => {
    expect(givesPenaltiesToAll('supervisor', 'supervisor', null)).toBe(true);
    expect(givesPenaltiesToAll('staff', 'supervisor', null)).toBe(true);
  });
  it('the supervisor section: managed / named / placed section, else the floor', () => {
    expect(penaltySectionOf({ positionId: 'supervisor' })).toBe('floor');
    expect(penaltySectionOf({ accessRole: 'supervisor', positionId: 'captain' })).toBe('floor');
    expect(penaltySectionOf({ positionId: 'supervisor', section: 'management' })).toBe('floor');
    expect(penaltySectionOf({ positionId: 'supervisor', sectionDuty: 'bar' })).toBe('bar');
    expect(penaltySectionOf({ positionId: 'supervisor', managesSection: 'shisha', sectionDuty: 'bar' })).toBe('shisha');
    expect(penaltySectionOf({ positionId: 'waiter' })).toBe(null);
    expect(penaltySectionOf(null)).toBe(null);
  });
});
