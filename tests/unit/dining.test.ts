import { describe, it, expect } from 'vitest';
import { diningQuestions, DINING_TRACKS, diningPositions } from '../../shared/diningContent';
import { styleQuestions } from '../../shared/serviceStyleContent';
import { factoryQuestions } from '../../shared/questionFactory';
import { pickDaily } from '../../shared/daily';
import { mulberry32 } from '../../shared/exam';
import { canOpenPath } from '../../shared/positionFocus';
import { findPath } from '../../shared/jobTrack';
import { positionBank } from '../../shared/promotion';
import { DINING_TYPES, type DiningType } from '../../shared/profile';

/* Training by the kind of place (ظبّط إيفرا على مطعمك → «نوع المطعم»). */
describe('place-type content', () => {
  const qs = diningQuestions();
  const types = Object.keys(DINING_TYPES) as DiningType[];
  it('every kind of place has a lesson and 8 questions, ids unique everywhere', () => {
    for (const t of types) {
      expect(qs.filter((q) => q.diningType === t)).toHaveLength(8);
      expect(DINING_TRACKS.find((p) => p.id === `dining_${t}`)?.lessons.length).toBe(1);
    }
    const ids = [...qs, ...styleQuestions(), ...factoryQuestions()].map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('mcq questions have 4 choices and a valid answer', () => {
    for (const q of qs) if (q.type === 'mcq') { expect(q.choices).toHaveLength(4); expect(q.correct).toBe(0); }
  });
  it('the generated lesson questions carry the kind of place', () => {
    const gen = factoryQuestions().filter((q) => !!q.diningType);
    expect(gen.length).toBeGreaterThan(0);
    for (const t of Object.keys(DINING_TYPES) as DiningType[]) expect(gen.some((q) => q.diningType === t)).toBe(true);
    expect(gen.every((q) => q.source === 'pro_knowledge' && !!q.positions?.length)).toBe(true);
  });
  it('the daily drill takes one question of the restaurant’s own kind and none of the others', () => {
    const bank = [...qs, ...styleQuestions()];
    for (let seed = 1; seed <= 10; seed++) {
      const d = pickDaily(bank, 'waiter', new Set(), mulberry32(seed), 5, { positionId: 'waiter', diningType: 'cafe', styleWeights: { american: 1 } });
      const byId = new Map(bank.map((q) => [q.id, q]));
      const kinds = d.questions.map((q) => byId.get(q.qid)?.diningType).filter(Boolean);
      expect(kinds).toContain('cafe');
      expect(kinds.every((k) => k === 'cafe')).toBe(true);
    }
    const none = pickDaily(bank, 'waiter', new Set(), mulberry32(3), 5, { positionId: 'waiter' });
    expect(none.questions.some((q) => q.qid.startsWith('din_'))).toBe(false);
  });
  it('paths open for the right positions and resolve', () => {
    expect(findPath('dining_qsr')?.id).toBe('dining_qsr');
    expect(canOpenPath('cashier', 'dining_qsr')).toBe(true);
    expect(canOpenPath('cashier', 'dining_fine')).toBe(false);
    expect(canOpenPath('captain', 'dining_fine')).toBe(true);
    expect(canOpenPath('chef_de_partie', 'dining_cafe')).toBe(false);
    expect(diningPositions('cafe')).toContain('barista');
  });
  it('the promotion bank keeps only the restaurant’s kind of place', () => {
    const b = positionBank('captain', ['american'], 'hotel');
    expect(b.some((q) => q.diningType === 'hotel')).toBe(true);
    expect(b.some((q) => q.diningType && q.diningType !== 'hotel')).toBe(false);
    expect(positionBank('captain', ['american']).some((q) => q.diningType)).toBe(false);
  });
});
