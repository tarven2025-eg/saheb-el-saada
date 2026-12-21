import { describe, it, expect } from 'vitest';
import { focusMenuItems, focusMenuIds, myPaths, focusGroup } from '../../shared/positionFocus';
import { proQuestions, PRO_TRACKS, proDeptsFor } from '../../shared/proKnowledge';
import { findPath } from '../../shared/jobTrack';
import { pickDaily, isAutoGradable } from '../../shared/daily';
import { generateMenuQuestions } from '../../shared/menuQuestions';
import { academySeedQuestions } from '../../shared/academy';
import { jobQuestions } from '../../shared/jobTrack';
import { mulberry32 } from '../../shared/exam';
import { MENU_ITEMS } from '../../shared/data/menu2026';
import { familyOfPosition } from '../../shared/roles';

const bank = [...generateMenuQuestions(), ...academySeedQuestions(), ...jobQuestions(), ...proQuestions()];
const catOf = new Map(MENU_ITEMS.map((i) => [i.id, i.categoryId]));
const FOOD = new Set(['grills', 'pizza', 'chicken', 'meat', 'soups', 'salads']);

describe('position focus', () => {
  it('bartender sees drinks and desserts only, no food', () => {
    const cats = new Set(focusMenuItems('bartender').map((i) => i.categoryId));
    expect(cats.has('cocktails')).toBe(true);
    expect(cats.has('desserts')).toBe(true);
    expect([...cats].some((c) => FOOD.has(c))).toBe(false);
  });
  it('waiter and managers see the whole menu; steward sees none', () => {
    expect(focusMenuIds('waiter')).toBeUndefined();
    expect(focusMenuIds('general_manager')).toBeUndefined();
    expect(focusMenuItems('steward')).toHaveLength(0);
    expect(focusGroup(undefined)).toBe('floor');
  });
  it('each position gets its own pro path, reachable by id', () => {
    expect(proDeptsFor('bartender')).toEqual(['bar', 'gl_bar']);
    expect(proDeptsFor('barista')).toContain('barista');
    for (const p of PRO_TRACKS) expect(findPath(p.id)?.id).toBe(p.id);
    const { mine } = myPaths('bartender');
    expect(mine.map((p) => p.id)).toEqual(['job_bartender', 'pro_bar', 'pro_gl_bar']);
  });
  it('pro questions are gradable, unique and restricted to their positions', () => {
    const qs = proQuestions();
    expect(qs.length).toBeGreaterThanOrEqual(90);
    expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
    for (const q of qs) { expect(isAutoGradable(q)).toBe(true); expect(q.positions?.length).toBeGreaterThan(0); }
  });
  it('daily drill for a bartender: no food menu questions, includes bar craft', () => {
    for (let s = 1; s <= 20; s++) {
      const { key } = pickDaily(bank, familyOfPosition('bartender'), new Set(), mulberry32(s), 5, { positionId: 'bartender', menuIds: focusMenuIds('bartender') });
      expect(key).toHaveLength(5);
      const qs = key.map((k) => bank.find((q) => q.id === k.qid)!);
      for (const q of qs) if (q.menuItemId) expect(FOOD.has(catOf.get(q.menuItemId)!)).toBe(false);
      expect(qs.some((q) => q.source === 'pro_knowledge')).toBe(true);
      expect(qs.some((q) => q.positions?.length && !q.positions.includes('bartender'))).toBe(false);
    }
  });
  it('daily drill for a steward still has 5 questions and no menu', () => {
    const { key } = pickDaily(bank, familyOfPosition('steward'), new Set(), mulberry32(7), 5, { positionId: 'steward', menuIds: focusMenuIds('steward') });
    expect(key).toHaveLength(5);
    expect(key.some((k) => bank.find((q) => q.id === k.qid)!.competency === 'menu')).toBe(false);
  });
});

describe('every position', () => {
  it('gets a full daily drill and at least one academy path of its own', async () => {
    const { JOB_DESCRIPTIONS } = await import('../../shared/roles');
    for (const j of JOB_DESCRIPTIONS) {
      const { key } = pickDaily(bank, familyOfPosition(j.id), new Set(), mulberry32(3), 5, { positionId: j.id, menuIds: focusMenuIds(j.id) });
      expect(key, j.id).toHaveLength(5);
      expect(myPaths(j.id).mine.length, j.id).toBeGreaterThan(0);
    }
  });
});

describe('sections and promotion', () => {
  it('a barista cannot open bar or kitchen paths, but a steward can study barista for promotion', async () => {
    const { canOpenPath, allowedCategories, canReadJob } = await import('../../shared/positionFocus');
    expect(canOpenPath('barista', 'pro_barista')).toBe(true);
    expect(canOpenPath('barista', 'pro_kitchen')).toBe(false);
    expect(canOpenPath('barista', 'pro_kitchen', true)).toBe(true);
    expect(canOpenPath('steward', 'pro_steward')).toBe(true);
    expect(canOpenPath('steward', 'pro_barista')).toBe(true);
    expect(canOpenPath('steward', 'pro_bar')).toBe(false);
    expect(allowedCategories('steward')).toContain('coffee');
    expect(allowedCategories('barista')).not.toContain('grills');
    expect(allowedCategories('housekeeping')).toBeNull(); // promotion to waiter = whole menu
    expect(canReadJob('housekeeping', 'waiter')).toBe(true);
    expect(canReadJob('housekeeping', 'chef_de_partie')).toBe(false);
  });
});
