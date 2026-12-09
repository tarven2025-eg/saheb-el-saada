import { describe, expect, it } from 'vitest';
import { KNOWLEDGE, TOPICS, knowledgeRows } from '../../shared/data/knowledgeBank';
import { knowledgeQuestions } from '../../shared/questionFactory';
import { challengeProgress, themeOf, withChallengeDefaults } from '../../shared/challenge';
import { pickDaily } from '../../shared/daily';
import { mulberry32 } from '../../shared/exam';

describe('knowledge bank', () => {
  it('every topic has questions with 3 distinct wrong answers', () => {
    for (const t of TOPICS) expect(KNOWLEDGE[t.id].length).toBeGreaterThanOrEqual(15);
    const ids = new Set<string>();
    for (const r of knowledgeRows()) {
      expect(ids.has(r.id)).toBe(false); ids.add(r.id);
      expect(r.wrong.length).toBe(3);
      expect(new Set(r.wrong).size).toBe(3);
      expect(r.wrong).not.toContain(r.correct);
      expect(r.prompt.length).toBeGreaterThan(5);
    }
  });
  it('builds auto-gradable questions tagged with their topic', () => {
    const qs = knowledgeQuestions();
    expect(qs.length).toBe(knowledgeRows().length);
    for (const q of qs) { expect(q.choices).toHaveLength(4); expect(typeof q.correct).toBe('number'); expect(q.topic).toBeTruthy(); }
  });
  it('the month theme question is picked daily', () => {
    const bank = knowledgeQuestions();
    for (let s = 1; s < 20; s++) {
      const { key } = pickDaily(bank, 'waiter', new Set(), mulberry32(s), 5, { themeTopic: 'haccp' });
      expect(key.some((k) => k.qid.startsWith('kb_haccp_'))).toBe(true);
    }
  });
});

describe('monthly challenge', () => {
  it('rotates the theme every month and respects the manager pick', () => {
    const auto = withChallengeDefaults();
    expect(themeOf('2026-12', auto).id).not.toBe(themeOf('2027-01', auto).id);
    expect(themeOf('2026-12', withChallengeDefaults({ topic: 'coffee' })).id).toBe('coffee');
  });
  it('wins only with enough days and accuracy', () => {
    const cfg = withChallengeDefaults({ targetDays: 20, minAccuracy: 80 });
    expect(challengeProgress(20, 85, 100, cfg).won).toBe(true);
    expect(challengeProgress(19, 100, 100, cfg).won).toBe(false);
    expect(challengeProgress(25, 70, 100, cfg).won).toBe(false);
  });
});
