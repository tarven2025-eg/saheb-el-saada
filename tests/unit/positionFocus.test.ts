import { describe, it, expect } from 'vitest';
import { focusMenuItems, focusMenuIds, myPaths, focusGroup, sectionCompetencies } from '../../shared/positionFocus';
import { proQuestions, PRO_TRACKS, proDeptsFor } from '../../shared/proKnowledge';
import { findPath } from '../../shared/jobTrack';
import { pickDaily, isAutoGradable } from '../../shared/daily';
import { generateMenuQuestions } from '../../shared/menuQuestions';
import { academySeedQuestions } from '../../shared/academy';
import { jobQuestions } from '../../shared/jobTrack';
import { mulberry32 } from '../../shared/exam';
import { MENU_ITEMS } from '../../shared/data/menu2026';
import { familyOfPosition } from '../../shared/roles';
import { withOwnMenu } from './withOwnMenu';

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

const sectionsOf = (p: string) => [...new Set(focusMenuItems(p).map((i) => i.categoryId))].sort();

describe('a menu with its own section names', () => {
  it('every job finds its part of it', () => withOwnMenu([
    ['cold_starters', 'مقبلات باردة وتارتار', 'Cold starters & tartare', 'food'], ['main_course', 'الطبق الرئيسي', 'Main course', 'food'], ['petits_fours', 'الحلو', 'Dessert', 'food'],
    ['hot_drinks', 'مشروبات سخنة', 'Hot drinks', 'drinks'], ['signature', 'مشروبات الدار', 'Signature', 'drinks'], ['extras', 'إضافات', 'Extras', 'addons'],
  ], () => {
    expect(sectionsOf('commis_chef')).toEqual(['cold_starters', 'main_course', 'petits_fours']);
    expect(sectionsOf('bartender')).toEqual(['hot_drinks', 'petits_fours', 'signature']);
    expect(sectionsOf('barista')).toEqual(['hot_drinks', 'petits_fours']);
    expect(sectionsOf('pastry_chef')).toEqual(['petits_fours']);
    expect(sectionsOf('captain')).toHaveLength(5);
    expect(sectionsOf('steward')).toEqual([]);
  }));
  it('one drinks section and sweets under the usual name: nobody is left with nothing, nobody gets another job\'s part', () => withOwnMenu([
    ['mains', 'الأطباق', 'Mains', 'food'], ['desserts', 'الحلو', 'Desserts', 'food'], ['beverages', 'المشروبات', 'Beverages', 'drinks'],
  ], () => {
    expect(sectionsOf('barista')).toEqual(['beverages', 'desserts']);
    expect(sectionsOf('pastry_chef')).toEqual(['desserts']);
    expect(sectionsOf('commis_chef')).toEqual(['desserts', 'mains']);
  }));
  it('every day asks what is inside one of his dishes, in every job that has a menu to learn', async () => {
    const { ladderQuestions, LADDER_POSITIONS } = await import('../../shared/captainLadder');
    const { factoryQuestions } = await import('../../shared/questionFactory');
    const { dayTopic } = await import('../../shared/dayTopic');
    const all = [...generateMenuQuestions(), ...factoryQuestions(), ...academySeedQuestions(), ...jobQuestions(), ...proQuestions(), ...ladderQuestions()].filter(isAutoGradable);
    const byId = new Map(all.map((q) => [q.id, q]));
    for (const p of LADDER_POSITIONS) {
      const menuIds = focusMenuIds(p), learns = !menuIds || menuIds.size > 0;
      for (let d = 1; d <= 14; d++) {
        const dayQid = dayTopic(`2026-12-${String(d).padStart(2, '0')}`, 'guest')?.qid;
        const { key } = pickDaily(all, familyOfPosition(p), new Set(), mulberry32(d), 5, { positionId: p, menuIds, ladderLevel: 1, dayQid, onlyCompetencies: sectionCompetencies(p) ?? undefined });
        const qs = key.map((k) => byId.get(k.qid)!), dishes = qs.filter((q) => q.menuItemId);
        expect(qs, p).toHaveLength(5);
        expect(qs.filter((q) => q.source === 'ladder').length, p).toBe(3);
        if (learns) { expect(dishes.length, p).toBe(1); expect(dishes[0].id, p).toMatch(/^ing_/); if (menuIds) expect(menuIds.has(dishes[0].menuItemId!), p).toBe(true); }
        else expect(dishes, p).toEqual([]);
      }
    }
  });
  it('an own menu is asked about every day the same way, next to the three ladder questions', async () => {
    const { ladderQuestions } = await import('../../shared/captainLadder');
    const general = [...academySeedQuestions(), ...jobQuestions(), ...proQuestions(), ...ladderQuestions()].filter((q) => q.competency !== 'menu');
    await withOwnMenu([['mains', 'الأطباق', 'Mains', 'food'], ['beverages', 'المشروبات', 'Beverages', 'drinks'], ['breads', 'الخبز', 'Breads', 'food']], () => {
      const own = generateMenuQuestions().filter(isAutoGradable);
      const all = [...general, ...own];
      const wrong = own.find((q) => q.menuItemId === 'mains_1')!.id;
      const ladderWrong = general.find((q) => q.source === 'ladder' && q.positions?.includes('captain'))!.id;
      for (const p of ['captain', 'commis_chef', 'bartender']) for (let s = 1; s <= 10; s++) {
        const { key } = pickDaily(all, familyOfPosition(p), new Set(), mulberry32(s), 5, { positionId: p, menuIds: focusMenuIds(p), ladderLevel: 1, retry: [ladderWrong] });
        const qs = key.map((k) => all.find((q) => q.id === k.qid)!);
        expect(qs, p).toHaveLength(5);
        expect(qs.filter((q) => q.menuItemId).length, p).toBeGreaterThanOrEqual(1);
        expect(qs.filter((q) => q.source === 'ladder').length, p).toBe(3);
      }
      // a situation he got wrong comes back as one of the ladder's three
      const back = pickDaily(all, 'captain', new Set(), mulberry32(4), 5, { positionId: 'captain', ladderLevel: 1, retry: [ladderWrong] }).key.map((k) => all.find((q) => q.id === k.qid)!);
      expect(back.map((q) => q.id)).toContain(ladderWrong);
      expect(back.filter((q) => q.source === 'ladder')).toHaveLength(3);
      // a dish he got wrong comes back first
      expect(pickDaily(all, 'captain', new Set(), mulberry32(4), 5, { positionId: 'captain', ladderLevel: 1, retry: [ladderWrong, wrong] }).key.map((k) => k.qid)).toContain(wrong);
      // a steward has no dishes to learn: his day stays as it was
      const st = pickDaily(all, familyOfPosition('steward'), new Set(), mulberry32(4), 5, { positionId: 'steward', menuIds: focusMenuIds('steward'), ladderLevel: 1 });
      expect(st.key).toHaveLength(5);
      expect(st.key.some((k) => all.find((q) => q.id === k.qid)!.menuItemId)).toBe(false);
    });
  });
});
