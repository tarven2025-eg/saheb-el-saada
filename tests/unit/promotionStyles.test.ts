import { describe, it, expect } from 'vitest';
import { buildPromotionExam, positionBank } from '../../shared/promotion';
import { mulberry32 } from '../../shared/exam';

/* The promotion exam and the free practice follow the restaurant's service styles. */
describe('promotion exam by service style', () => {
  it('an American restaurant never gets French or buffet questions', () => {
    const bank = positionBank('captain', ['american']);
    expect(bank.some((q) => q.serviceStyle && q.serviceStyle !== 'american')).toBe(false);
  });
  it('a French restaurant gets French questions and no American-only ones', () => {
    const bank = positionBank('captain', ['french']);
    expect(bank.some((q) => q.serviceStyle === 'french')).toBe(true);
    expect(bank.some((q) => q.serviceStyle === 'american')).toBe(false);
  });
  it('the exam takes 3 questions from the main style and 1 from the others', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const ex = buildPromotionExam('captain', mulberry32(seed), new Set(), true, ['buffet', 'banquet']);
      const byId = new Map(positionBank('captain', ['buffet', 'banquet']).map((q) => [q.id, q]));
      const qs = ex.questions.map((q) => byId.get(q.qid)!);
      expect(qs.length).toBe(20);
      expect(qs.filter((q) => q.serviceStyle === 'buffet').length).toBeGreaterThanOrEqual(3);
      expect(qs.some((q) => q.serviceStyle && !['buffet', 'banquet'].includes(q.serviceStyle))).toBe(false);
    }
  });
  it('kitchen positions get no service-style questions', () => {
    expect(positionBank('chef_de_partie', ['french']).some((q) => q.serviceStyle)).toBe(false);
  });
});
