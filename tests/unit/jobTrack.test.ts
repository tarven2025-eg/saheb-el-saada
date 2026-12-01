import { describe, it, expect } from 'vitest';
import { jobTrack, jobQuestions } from '../../shared/jobTrack';
import { pickDaily } from '../../shared/daily';
import { mulberry32, type Question } from '../../shared/exam';
import { JOB_DESCRIPTIONS } from '../../shared/roles';
import { generateMenuQuestions } from '../../shared/menuQuestions';

describe('Job tracks (from the official job descriptions)', () => {
  it('builds a 3-lesson path for every position, none for the GM', () => {
    for (const j of JOB_DESCRIPTIONS) {
      const t = jobTrack(j.id)!;
      expect(t.lessons.length).toBe(3);
      expect(JSON.stringify(t)).toContain(j.duties[0].trim().slice(0, 10));
    }
    expect(jobTrack('general_manager')).toBeNull();
    expect(jobTrack('barista')!.titleAr).toContain('الباريستا');
  });
  it('generates valid questions whose right answer comes from that job', () => {
    const qs = jobQuestions();
    expect(qs.length).toBeGreaterThan(JOB_DESCRIPTIONS.length * 3);
    for (const q of qs) {
      expect(q.choices!.length).toBeGreaterThanOrEqual(3);
      expect(typeof q.correct).toBe('number');
      expect(new Set(q.choices).size).toBe(q.choices!.length);
      expect(q.positions!.length).toBe(1);
    }
    const b = qs.find((q) => q.id === 'job_barista_duty0')!;
    const j = JOB_DESCRIPTIONS.find((x) => x.id === 'barista')!;
    expect(j.duties.map((d) => d.replace(/\s+/g, ' ').trim())).toContain(b.choices![b.correct as number].replace(/…$/, '') ?? '');
  });
  it('daily pick: own job only, retries wrong answers, harder when very good', () => {
    const bank: Question[] = [...generateMenuQuestions(), ...jobQuestions()].map((q) => ({ ...q, status: 'approved' }));
    const d = pickDaily(bank, 'bar', new Set(), mulberry32(1), 5, { positionId: 'barista' });
    const roleQs = d.questions.filter((q) => q.competency === 'role');
    expect(roleQs.length).toBe(1);
    expect(roleQs[0].qid.startsWith('job_barista_')).toBe(true);
    const other = pickDaily(bank, 'bar', new Set(), mulberry32(1), 5, { positionId: 'bartender' });
    expect(other.questions.some((q) => q.qid.startsWith('job_barista_'))).toBe(false);
    const wrong = bank.find((q) => q.competency === 'menu')!.id;
    expect(pickDaily(bank, 'bar', new Set(), mulberry32(2), 5, { positionId: 'barista', retry: [wrong] }).questions.some((q) => q.qid === wrong)).toBe(true);
    const hard = pickDaily(bank, 'waiter', new Set(), mulberry32(3), 5, { positionId: 'waiter', harder: true });
    expect(hard.questions.filter((q) => q.difficulty >= 2).length).toBeGreaterThanOrEqual(4);
  });
});
