import { describe, expect, it } from 'vitest';
import { pickDaily } from '../../shared/daily';
import { mulberry32 } from '../../shared/exam';
import { STYLE_TRACKS, styleQuestions } from '../../shared/serviceStyleContent';
import { factoryQuestions } from '../../shared/questionFactory';
import { proQuestions } from '../../shared/proKnowledge';
import { STYLE_KEYS, styleWeights } from '../../shared/profile';
import { findPath } from '../../shared/jobTrack';

const bank = [...styleQuestions(), ...factoryQuestions(), ...proQuestions()];
const styleOf = (bankIds: string[]) => bankIds.map((id) => bank.find((q) => q.id === id)?.serviceStyle).filter(Boolean);

describe('service style content', () => {
  it('has a track with lessons and questions for every style', () => {
    for (const s of STYLE_KEYS) {
      const t = findPath(`style_${s}`);
      expect(t?.lessons.length).toBeGreaterThan(0);
      const n = bank.filter((q) => q.serviceStyle === s).length;
      expect(n, s).toBeGreaterThanOrEqual(10);
    }
    expect(STYLE_TRACKS).toHaveLength(STYLE_KEYS.length);
  });
  it('every style question names the captain, never the waiter, for talking to the guest', () => {
    for (const q of styleQuestions()) expect(q.prompt + (q.choices ?? []).join(' ')).not.toMatch(/الويتر بياخد الأوردر/);
  });
  it('an American-only restaurant never gets questions of styles it does not use', () => {
    const w = styleWeights({ primaryStyle: 'american', otherStyles: [] });
    for (let i = 0; i < 40; i++) {
      const { questions } = pickDaily(bank, 'captain', new Set(), mulberry32(i + 1), 5, { positionId: 'captain', styleWeights: w });
      for (const s of styleOf(questions.map((q) => q.qid))) expect(s).toBe('american');
    }
  });
  it('a French-first restaurant gets its own styles, mostly French', () => {
    const w = styleWeights({ primaryStyle: 'french', otherStyles: ['american'] });
    const seen: string[] = [];
    for (let i = 0; i < 60; i++) {
      const { questions } = pickDaily(bank, 'captain', new Set(), mulberry32(i + 7), 5, { positionId: 'captain', styleWeights: w });
      const ss = styleOf(questions.map((q) => q.qid)) as string[];
      expect(ss.length).toBeGreaterThan(0);
      for (const s of ss) expect(['french', 'american']).toContain(s);
      seen.push(...ss);
    }
    expect(seen.filter((s) => s === 'french').length).toBeGreaterThan(seen.filter((s) => s === 'american').length);
  });
  it('kitchen staff do not get service-style questions', () => {
    const w = styleWeights({ primaryStyle: 'french', otherStyles: [] });
    const { questions } = pickDaily(bank, 'kitchen', new Set(), mulberry32(3), 5, { positionId: 'line_cook', styleWeights: w });
    expect(styleOf(questions.map((q) => q.qid))).toEqual([]);
  });
});
