import { describe, it, expect } from 'vitest';
import { candidatePool, pickCandidateTest, interviewFor, interviewPercent, overallPercent, CANDIDATE_QUESTIONS, CANDIDATE_SECONDS } from '../../shared/hiring';
import { knowledgeQuestions } from '../../shared/questionFactory';
import { proQuestions } from '../../shared/proKnowledge';
import { scenarioQuestions } from '../../shared/scenarios';
import { mulberry32 } from '../../shared/exam';

const bank = [...knowledgeQuestions(), ...proQuestions(), ...scenarioQuestions()];

describe('hiring test', () => {
  it('is 15 questions × 20 seconds', () => {
    expect(CANDIDATE_QUESTIONS).toBe(15);
    expect(CANDIDATE_SECONDS).toBe(20);
  });
  it.each(['waiter', 'captain', 'barista', 'cashier', 'commis_chef', 'steward', 'host'])('%s gets a full test with no menu/role questions', (pos) => {
    const { questions, key } = pickCandidateTest(bank, pos, mulberry32(7));
    expect(questions.length).toBeGreaterThanOrEqual(10);
    expect(key.length).toBe(questions.length);
    for (const q of questions) expect(['menu', 'role']).not.toContain(q.competency);
    // key maps back to the shown choices
    for (let i = 0; i < key.length; i++) expect(key[i].choiceOrder!.length).toBe(questions[i].choices!.length);
  });
  it('a barista is not tested on floor service', () => {
    expect(candidatePool(bank, 'barista').some((q) => q.competency === 'service' && q.source !== 'scenario')).toBe(false);
    expect(candidatePool(bank, 'barista').some((q) => q.competency === 'bar')).toBe(true);
  });
});

describe('interview', () => {
  it('has general + section questions', () => {
    const w = interviewFor('waiter'); const b = interviewFor('barista');
    expect(w.length).toBeGreaterThanOrEqual(12);
    expect(w.map((q) => q.id)).not.toEqual(b.map((q) => q.id));
    expect(new Set(w.map((q) => q.id)).size).toBe(w.length);
  });
  it('scores 1–5 to a percent and blends 40/60', () => {
    expect(interviewPercent({})).toBeNull();
    expect(interviewPercent({ a: 5, b: 5 })).toBe(100);
    expect(interviewPercent({ a: 1 })).toBe(20);
    expect(overallPercent(100, 0)).toBe(40);
    expect(overallPercent(null, 50)).toBe(50);
  });
});
