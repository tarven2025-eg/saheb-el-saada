import { describe, expect, it } from 'vitest';
import { SCENARIOS, scenarioQuestions, scenariosFor } from '../../shared/scenarios';
import { buildPromotionExam, positionBank, PROMOTION } from '../../shared/promotion';
import { checklistFor } from '../../shared/checklists';
import { deptBoard, weekStart, weeklyReport } from '../../shared/competition';
import { mulberry32 } from '../../shared/exam';

describe('scenarios', () => {
  it('every scenario has 4 distinct choices and a valid best answer', () => {
    const ids = new Set<string>();
    for (const s of SCENARIOS) {
      expect(ids.has(s.id)).toBe(false); ids.add(s.id);
      expect(new Set(s.choices).size).toBe(4);
      expect(s.best).toBeGreaterThanOrEqual(0); expect(s.best).toBeLessThan(4);
    }
  });
  it('a barista gets bar + general scenarios, never kitchen ones', () => {
    const list = scenariosFor('barista');
    expect(list.some((s) => s.id.startsWith('sc_bar'))).toBe(true);
    expect(list.some((s) => s.id.startsWith('sc_kit'))).toBe(false);
  });
  it('section scenarios become position-restricted questions', () => {
    const q = scenarioQuestions().find((x) => x.id === 'sc_kit_1')!;
    expect(q.positions).toContain('commis_chef');
    expect(q.positions).not.toContain('waiter');
  });
});

describe('promotion exam', () => {
  it('builds 20 questions from the target position, with a hidden key', () => {
    const b = buildPromotionExam('head_barista', mulberry32(1));
    expect(b.questions.length).toBe(PROMOTION.questions);
    expect(b.key.length).toBe(PROMOTION.questions);
    expect(b.questions.every((q) => !('correct' in q))).toBe(true);
    const bank = new Set(positionBank('head_barista').map((q) => q.id));
    expect(b.questions.every((q) => bank.has(q.qid))).toBe(true);
  });
});

describe('checklists', () => {
  it('every section has opening and closing items', () => {
    for (const p of ['waiter', 'cashier', 'bartender', 'barista', 'commis_chef', 'pastry_chef', 'steward', 'storekeeper']) {
      expect(checklistFor(p).open.length).toBeGreaterThan(2);
      expect(checklistFor(p).close.length).toBeGreaterThan(2);
    }
  });
});

describe('weekly cup and report', () => {
  it('week starts on Saturday', () => {
    expect(weekStart('2026-12-03')).toBe('2026-11-28'); // Thu → Sat
    expect(weekStart('2026-11-28')).toBe('2026-11-28');
  });
  const emps = [
    { id: 'a', positionId: 'barista', status: 'active', accessRole: 'staff' },
    { id: 'b', positionId: 'waiter', status: 'active', accessRole: 'staff' },
    { id: 'c', positionId: 'waiter', status: 'active', accessRole: 'staff' },
    { id: 'm', positionId: 'general_manager', status: 'active', accessRole: 'gm' },
  ];
  const drills = ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01'].map((date) => ({ employeeId: 'a', date, status: 'done', correct: 5, total: 5 }))
    .concat([{ employeeId: 'b', date: '2026-11-28', status: 'done', correct: 2, total: 5 }]);
  it('ranks sections fairly by accuracy and participation', () => {
    const rows = deptBoard(emps, drills, '2026-11-28', '2026-12-01');
    expect(rows[0].group).toBe('bar'); // barista counts for the bar team
    expect(rows.map((r) => r.group).sort()).toEqual(['bar', 'feteer', 'floor', 'kitchen']);
    expect(rows.find((r) => r.group === 'floor')!.members).toBe(2);
    // empty sections stay on the board, after the ones that have people
    expect(rows.slice(-2).every((r) => r.members === 0 && r.score === 0)).toBe(true);
  });
  it('tags lazy and star employees and skips management', () => {
    const rows = weeklyReport(emps, drills, [], '2026-11-28', '2026-12-01');
    expect(rows.find((r) => r.eid === 'a')!.tag).toBe('star');
    expect(rows.find((r) => r.eid === 'c')!.tag).toBe('lazy');
    expect(rows.some((r) => r.eid === 'm')).toBe(false);
  });
});
