import { describe, it, expect } from 'vitest';
import { propose, type AiScope } from '../../shared/aiPropose';
import { rowsFromColumns, sheetToText } from '../../shared/aiActions';

const scope = (role: AiScope['role'] = 'manager', hasFile = false): AiScope => ({
  role, eid: 'm1', hasFile,
  employees: new Map([
    ['m1', { name: 'المدير', code: '1', supervisorId: null, uid: 'u1', accessRole: 'manager', positionId: 'restaurant_manager' }],
    ['s1', { name: 'المشرف ياسر', code: '2', supervisorId: null, uid: 'u2', accessRole: 'supervisor', positionId: 'supervisor' }],
    ['w1', { name: 'ويتر أحمد', code: '3', supervisorId: null, uid: 'u3', accessRole: 'staff', positionId: 'waiter' }],
    ['w2', { name: 'ويتر محمود', code: '4', supervisorId: null, uid: null, accessRole: 'staff', positionId: 'waiter' }],
  ]),
  shifts: new Map([['morning', 'صباحي (09:00–17:00)']]),
  requests: new Map([['r1', { name: 'مصطفى', matchedEmployeeId: 'w2' }]]),
});

describe('assistant action proposals', () => {
  it('builds a card with names for a valid distribution', () => {
    const r = propose('assign_supervisor', { summary: 'توزيع', employeeIds: ['w1', 'w2', 'w1'], supervisorId: 's1' }, scope(), 'a1');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect((r.action.input as any).employeeIds).toEqual(['w1', 'w2']);
      expect(r.action.details.join(' ')).toContain('المشرف ياسر');
      expect(r.action.details.join(' ')).toContain('ويتر أحمد');
    }
  });
  it('rejects unknown ids, a staff member as supervisor and self-supervision', () => {
    expect(propose('assign_supervisor', { summary: '', employeeIds: ['zz'], supervisorId: 's1' }, scope(), 'a').ok).toBe(false);
    expect(propose('assign_supervisor', { summary: '', employeeIds: ['w2'], supervisorId: 'w1' }, scope(), 'a').ok).toBe(false);
    expect(propose('assign_supervisor', { summary: '', employeeIds: ['s1'], supervisorId: 's1' }, scope(), 'a').ok).toBe(false);
  });
  it('keeps supervisors to their own actions', () => {
    expect(propose('approve_join_requests', { summary: '', items: [{ uid: 'r1', linkEmployeeId: 'w2', positionId: 'waiter', supervisorId: null }] }, scope('supervisor'), 'a').ok).toBe(false);
    expect(propose('remind_untrained', { summary: 'تذكير' }, scope('supervisor'), 'a').ok).toBe(true);
  });
  it('only gm can grant the manager role', () => {
    expect(propose('set_access_role', { summary: '', employeeId: 's1', accessRole: 'manager' }, scope('manager'), 'a').ok).toBe(false);
    expect(propose('set_access_role', { summary: '', employeeId: 's1', accessRole: 'manager' }, scope('gm'), 'a').ok).toBe(true);
  });
  it('checks attendance input and needs a file for file actions', () => {
    expect(propose('set_attendance_day', { summary: '', employeeId: 'w1', date: '2026-12-01', time: '9:5', status: 'normal', note: '' }, scope(), 'a').ok).toBe(false);
    expect(propose('set_attendance_day', { summary: '', employeeId: 'w1', date: '2026-12-01', time: null, status: 'permission', note: 'دكتور' }, scope(), 'a').ok).toBe(true);
    expect(propose('upload_attendance_from_file', { summary: '', date: '2026-12-01' }, scope(), 'a').ok).toBe(false);
    expect(propose('upload_attendance_from_file', { summary: '', date: '2026-12-01' }, scope('manager', true), 'a').ok).toBe(true);
  });
  it('approves join requests only for free records', () => {
    expect(propose('approve_join_requests', { summary: '', items: [{ uid: 'r1', linkEmployeeId: 'w2', positionId: 'waiter', supervisorId: 's1' }] }, scope(), 'a').ok).toBe(true);
    expect(propose('approve_join_requests', { summary: '', items: [{ uid: 'r1', linkEmployeeId: 'w1', positionId: 'waiter', supervisorId: null }] }, scope(), 'a').ok).toBe(false);
    expect(propose('approve_join_requests', { summary: '', items: [{ uid: 'nope', linkEmployeeId: null, positionId: 'waiter', supervisorId: null }] }, scope(), 'a').ok).toBe(false);
  });
});

describe('attached sheets', () => {
  const rows = [['كشف موظفين'], ['الكود', 'الاسم', 'الوظيفة'], ['101', 'أحمد علي', 'ويتر'], [], ['102', 'سارة محمد', 'كاشير']];
  it('renders numbered rows for the assistant', () => {
    const t = sheetToText('staff.xlsx', rows);
    expect(t).toContain('4 صف');
    expect(t).toContain('صف 2: الكود | الاسم | الوظيفة');
    expect(t).toContain('صف 5: 102 | سارة محمد | كاشير');
  });
  it('maps the columns the assistant chose', () => {
    expect(rowsFromColumns(rows, { headerRow: 2, codeColumn: 1, nameColumn: 2, positionColumn: 3 })).toEqual([
      { code: '101', name: 'أحمد علي', position: 'ويتر' },
      { code: '102', name: 'سارة محمد', position: 'كاشير' },
    ]);
  });
});
