import { describe, it, expect } from 'vitest';
import { factoryQuestions } from '../../shared/questionFactory';
import { pickDaily, isAutoGradable } from '../../shared/daily';
import { focusMenuIds } from '../../shared/positionFocus';
import { familyOfPosition, JOB_DESCRIPTIONS } from '../../shared/roles';
import { mulberry32 } from '../../shared/exam';
import { MENU_ITEMS } from '../../shared/data/menu2026';

const bank = factoryQuestions();
const catOf = new Map(MENU_ITEMS.map((i) => [i.id, i.categoryId]));

describe('question factory', () => {
  it('generates thousands of unique, gradable questions with a valid answer', () => {
    expect(bank.length).toBeGreaterThan(3000);
    expect(new Set(bank.map((q) => q.id)).size).toBe(bank.length);
    for (const q of bank) {
      expect(isAutoGradable(q), q.id).toBe(true);
      if (q.type === 'mcq') {
        expect(new Set(q.choices).size, q.id).toBe(q.choices!.length);
        expect(q.choices![q.correct as number], q.id).toBeDefined();
      }
    }
  });
  it('menu questions are about ingredients, never about prices', () => {
    const menu = bank.filter((q) => q.competency === 'menu');
    expect(menu.filter((q) => q.id.startsWith('ing_')).length).toBeGreaterThan(menu.length / 2);
    for (const q of menu) expect(q.prompt, q.id).not.toMatch(/سعر|أغلى|أرخص|ج\.م|الحساب/);
  });
  it('the same employee gets different questions on different days', () => {
    const sets = Array.from({ length: 10 }, (_, d) => pickDaily(bank, familyOfPosition('waiter'), new Set(), mulberry32(d + 1), 5, { positionId: 'waiter' }).key.map((k) => k.qid).join());
    expect(new Set(sets).size).toBe(10);
  });
  it('kitchen never gets drink questions; every position still gets 5', () => {
    for (let s = 0; s < 10; s++) {
      const { key } = pickDaily(bank, familyOfPosition('commis_chef'), new Set(), mulberry32(s), 5, { positionId: 'commis_chef', menuIds: focusMenuIds('commis_chef') });
      for (const k of key) { const q = bank.find((x) => x.id === k.qid)!; if (q.menuItemId) expect(['coffee', 'cocktails', 'mocktails']).not.toContain(catOf.get(q.menuItemId)); }
    }
    for (const j of JOB_DESCRIPTIONS) expect(pickDaily(bank, familyOfPosition(j.id), new Set(), mulberry32(9), 5, { positionId: j.id, menuIds: focusMenuIds(j.id) }).key, j.id).toHaveLength(5);
  });
});
