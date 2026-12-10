import { describe, expect, it } from 'vitest';
import { addAnswer, practicalBySkill, skillMap, stageOf, weakestSkills, type SkillStats } from '../../shared/skills';
import { pickDaily } from '../../shared/daily';
import type { Question } from '../../shared/exam';

const many = (stats: SkillStats, skill: string, right: number, wrong: number, scenario = false) => {
  let s = stats;
  for (let i = 0; i < right; i++) s = addAnswer(s, skill, true, scenario, '2026-12-01');
  for (let i = 0; i < wrong; i++) s = addAnswer(s, skill, false, scenario, '2026-12-01');
  return s;
};

describe('mastery ladder', () => {
  it('needs enough answers before judging', () => {
    expect(stageOf(100, 2, null, 0, null)).toBe('new');
  });
  it('good answers but weak floor rating = memorized, not mastered', () => {
    expect(stageOf(90, 10, 80, 3, 25)).toBe('memorized');
  });
  it('good answers + good floor rating = mastered', () => {
    expect(stageOf(90, 10, 80, 3, 100)).toBe('mastered');
  });
  it('scenarios lift knows to understands', () => {
    expect(stageOf(80, 10, null, 0, null)).toBe('knows');
    expect(stageOf(80, 10, 70, 3, null)).toBe('understands');
  });
  it('low accuracy = learning', () => {
    expect(stageOf(40, 10, null, 0, 100)).toBe('learning');
  });
});

describe('skill counters and map', () => {
  it('counts scenarios separately and keeps recent weight', () => {
    let s: SkillStats = {};
    s = many(s, 'service', 8, 2);
    s = many(s, 'service', 2, 0, true);
    expect(s.service).toMatchObject({ n: 10, correct: 8, scnN: 2, scnCorrect: 2 });
    s = many(s, 'menu', 61, 0);
    expect(s.menu.n).toBeLessThanOrEqual(60);
  });
  it('floor ratings map to skills from the latest assessment', () => {
    const p = practicalBySkill([
      { date: '2026-11-01', ratings: [{ competencyId: 'menu_knowledge', rating: 1 }] },
      { date: '2026-12-01', ratings: [{ competencyId: 'menu_knowledge', rating: 5 }, { competencyId: 'complaint_handling', rating: 2 }] },
      { date: '2026-12-05', status: 'voided', ratings: [{ competencyId: 'menu_knowledge', rating: 1 }] },
    ]);
    expect(p.menu).toBe(100);
    expect(p.guest_last).toBe(25);
  });
  it('weakest puts memorized first, then lowest accuracy, and skips mastered', () => {
    let s: SkillStats = {};
    s = many(s, 'menu', 9, 1); s = many(s, 'guest_last', 9, 1); s = many(s, 'sales', 3, 7); s = many(s, 'service', 9, 1);
    const rows = skillMap(s, { menu: 100, guest_last: 0 }, ['menu', 'guest_last', 'sales', 'service']);
    const w = weakestSkills(rows, 3).map((r) => r.skill);
    expect(w[0]).toBe('guest_last');
    expect(w[1]).toBe('sales');
    expect(w).not.toContain('menu');
  });
});

describe('daily pick follows the weak skills', () => {
  const q = (id: string, competency: string): Question => ({ id, type: 'tf', roles: ['all'], competency, difficulty: 1, prompt: id, correct: true, explanation: '', reference: '', status: 'approved', author: 't', lastReviewedAt: null, stats: { attempts: 0, correct: 0 } } as unknown as Question);
  it('includes one question of each focus skill', () => {
    const bank = [...Array.from({ length: 20 }, (_, i) => q(`m${i}`, 'menu')), q('h1', 'haccp'), q('s1', 'sales')];
    let seed = 1; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const { questions } = pickDaily(bank, 'waiter', new Set(), rand, 5, { focus: ['haccp', 'sales'] });
    const ids = questions.map((x) => x.qid);
    expect(ids).toContain('h1');
    expect(ids).toContain('s1');
  });
});
