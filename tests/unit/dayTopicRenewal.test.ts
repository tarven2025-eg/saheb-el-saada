import { describe, expect, it } from 'vitest';
import { dayTopic } from '../../shared/dayTopic';
import { TOPICS } from '../../shared/data/knowledgeBank';
import { renewalStatus, RENEW_AFTER_DAYS } from '../../shared/onboarding';
import { pickDaily } from '../../shared/daily';
import { factoryQuestions } from '../../shared/questionFactory';
import { proQuestions, proDeptsFor } from '../../shared/proKnowledge';
import { mulberry32 } from '../../shared/exam';

describe('موضوع اليوم', () => {
  it('is the same for everyone on a day and never repeats inside a month', () => {
    for (const t of TOPICS) {
      const ids = Array.from({ length: 31 }, (_, i) => dayTopic(`2026-12-${String(i + 1).padStart(2, '0')}`, t.id)!.qid);
      expect(new Set(ids).size).toBe(31);
      expect(dayTopic('2026-12-05', t.id)).toEqual(dayTopic('2026-12-05', t.id));
    }
  });
  it('comes in every employee drill that day', () => {
    const bank = factoryQuestions();
    const d = dayTopic('2026-12-21', 'service')!;
    for (const seed of [1, 2, 3]) {
      const { questions } = pickDaily(bank, 'waiter' as never, new Set(), mulberry32(seed), 5, { positionId: 'waiter', themeTopic: 'service', dayQid: d.qid });
      expect(questions.map((q) => q.qid)).toContain(d.qid);
    }
  });
});

describe('تجديد الشهادة', () => {
  const base = { start: '2026-01-01', today: '2026-12-21', days: 15, correct: 70, total: 80, lastPractical: '2026-11-01' };
  it('valid when trained, accurate and rated in the last 90 days', () => {
    const r = renewalStatus(base);
    expect(r.due).toBe(true);
    expect(r.valid).toBe(true);
  });
  it('needs renewal when the practical rating is too old or training slipped', () => {
    expect(renewalStatus({ ...base, lastPractical: '2026-08-01' }).valid).toBe(false);
    expect(renewalStatus({ ...base, days: 5 }).valid).toBe(false);
    expect(renewalStatus({ ...base, correct: 40 }).valid).toBe(false);
  });
  it('is not due during the first weeks', () => {
    expect(renewalStatus({ ...base, start: '2026-12-01' }).due).toBe(false);
    expect(RENEW_AFTER_DAYS).toBeGreaterThan(14);
  });
});

describe('قاموس الخامات', () => {
  it('floor, kitchen and bar get their glossary; stewards do not', () => {
    expect(proDeptsFor('captain')).toEqual(expect.arrayContaining(['floor', 'gl_food', 'gl_bar']));
    expect(proDeptsFor('captain')[0]).toBe('floor');
    expect(proDeptsFor('barista')).toContain('gl_bar');
    expect(proDeptsFor('barista')).not.toContain('gl_food');
    expect(proDeptsFor('sous_chef')).toContain('gl_food');
    expect(proDeptsFor('steward')).not.toContain('gl_food');
    expect(proQuestions().filter((q) => q.id.startsWith('gl_')).length).toBeGreaterThan(20);
    expect(factoryQuestions().filter((q) => q.id.includes('_gl_')).length).toBeGreaterThan(300);
  });
});
