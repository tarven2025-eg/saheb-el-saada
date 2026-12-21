import { describe, it, expect } from 'vitest';
import { focusGroup, focusMenuItems, focusMenuIds, myPaths, hasMenuToLearn, sectionCompetencies, usesFloorPractice } from '../../shared/positionFocus';
import { proQuestions, proDeptsFor } from '../../shared/proKnowledge';
import { checklistFor } from '../../shared/checklists';
import { pickDaily } from '../../shared/daily';
import { academySeedQuestions } from '../../shared/academy';
import { jobQuestions } from '../../shared/jobTrack';
import { generateMenuQuestions } from '../../shared/menuQuestions';
import { mulberry32 } from '../../shared/exam';
import { familyOfPosition } from '../../shared/roles';

const bank = [...generateMenuQuestions(), ...academySeedQuestions(), ...jobQuestions(), ...proQuestions()];

describe('shisha and generic kitchen focus', () => {
  it('shisha is its own section: no menu, no floor practice, own craft track', () => {
    expect(focusGroup('shisha')).toBe('shisha');
    expect(focusMenuItems('shisha')).toHaveLength(0);
    expect(hasMenuToLearn('shisha')).toBe(false);
    expect(usesFloorPractice('shisha')).toBe(false);
    expect(proDeptsFor('shisha')).toEqual(['shisha']);
    expect(myPaths('shisha').mine.map((p) => p.id)).toEqual(['pro_shisha']);
    expect(checklistFor('shisha').open.some((x) => x.includes('الفحم'))).toBe(true);
    expect(hasMenuToLearn('waiter')).toBe(true);
  });

  it('shisha daily drill has no menu or floor-service questions', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const only = sectionCompetencies('shisha')!;
      const { questions } = pickDaily(bank, familyOfPosition('shisha'), new Set(), mulberry32(seed), 5, { positionId: 'shisha', menuIds: focusMenuIds('shisha'), onlyCompetencies: only });
      expect(questions.length).toBe(5);
      for (const q of questions) {
        expect(q.competency).not.toBe('menu');
        expect(['haccp', 'operations', 'role']).toContain(q.competency);
      }
    }
  });

  it('the generic kitchen position is trained as kitchen, control as cashier', () => {
    expect(focusGroup('kitchen')).toBe('kitchen');
    expect(proDeptsFor('kitchen')).toContain('kitchen');
    expect(focusMenuItems('kitchen').some((i) => i.categoryId === 'coffee')).toBe(false);
    expect(focusGroup('control')).toBe('cashier');
  });
});
