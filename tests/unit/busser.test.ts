import { describe, expect, it } from 'vitest';
import { BUSSER_Q, BUSSER_QUESTIONS, BUSSER_STYLES } from '../../shared/busserContent';
import { ladderOf, ladderQuestions } from '../../shared/captainLadder';
import { STYLE_KEYS } from '../../shared/profile';
import { BUSSER_STYLE_TRACKS, styleQuestions, styleTracksFor, withStyleCompetencies } from '../../shared/serviceStyleContent';
import { canOpenPath, myPaths } from '../../shared/positionFocus';
import { findPath } from '../../shared/jobTrack';
import { checklistFor } from '../../shared/checklists';
import { templateForPosition, templateForFamily } from '../../shared/practical';
import { positionById, positionFromTitle } from '../../shared/roles';
import { isPowerJob, sectionJobs } from '../../shared/sections';
import { positionBank } from '../../shared/promotion';

const share = <T,>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length / xs.length;
const longest = (choices: string[]) => choices.every((c, i) => i === 0 || c.length < choices[0].length);

describe('الباص بوي: a job with its own content', () => {
  it('is found by the names restaurants write', () => {
    expect(positionById('busser')?.titleAr).toBe('الباص بوي');
    for (const t of ['باص بوي', 'الباص بوي', 'باسر', 'الباسر']) expect([t, positionFromTitle(t)]).toEqual([t, 'busser']);
    expect(positionFromTitle('ويتر')).toBe('waiter');
  });
  it('has his own ladder: ten a level, and the answer is not given away by its length', () => {
    expect(ladderOf('busser')?.id).toBe('busser');
    expect(ladderOf('waiter')?.id).toBe('waiter');
    for (const l of [1, 2, 3, 4, 5]) expect(BUSSER_Q.filter((q) => q[1] === l)).toHaveLength(10);
    expect(share(BUSSER_Q, (q) => longest(q[3]))).toBeLessThan(0.4);
    expect(ladderQuestions().filter((q) => q.positions?.includes('waiter') && q.id.startsWith('lad_bb'))).toEqual([]);
  });
  it('has a lesson and questions in every service style, and only he gets them', () => {
    expect(BUSSER_STYLE_TRACKS).toHaveLength(STYLE_KEYS.length);
    const qs = styleQuestions();
    for (const s of STYLE_KEYS) {
      expect(findPath(`bbstyle_${s}`)?.lessons[0]).toBe(BUSSER_STYLES[s].lesson);
      expect([canOpenPath('busser', `bbstyle_${s}`), canOpenPath('waiter', `bbstyle_${s}`), canOpenPath('busser', `style_${s}`)]).toEqual([true, false, false]);
      expect(qs.filter((q) => q.serviceStyle === s && q.positions?.includes('busser')).length, s).toBe(BUSSER_STYLES[s].questions.length);
      expect(withStyleCompetencies('busser', [], [s])).toHaveLength(s === 'american' ? 0 : 1);
    }
    expect(styleTracksFor('busser')).toBe(BUSSER_STYLE_TRACKS);
    expect(styleTracksFor('steward')).toBeNull();
    const ids = [...BUSSER_Q.map((q) => q[0]), ...BUSSER_QUESTIONS.map((q) => q[0]), ...STYLE_KEYS.flatMap((s) => BUSSER_STYLES[s].questions.map((q) => q[0]))];
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of STYLE_KEYS) for (const [, , , choices, correct] of BUSSER_STYLES[s].questions) if (typeof choices !== 'boolean') { expect(new Set(choices).size).toBe(4); expect(correct).toBe(0); }
  });
  it('studies his own work, not the steward\'s dishwashing', () => {
    expect(myPaths('busser').mine.map((p) => p.id)).toEqual(['job_busser', 'pro_busser']);
    expect(positionBank('busser').some((q) => q.id.startsWith('pro_stw_'))).toBe(false);
    expect(positionBank('busser').some((q) => q.id.startsWith('pro_bus_'))).toBe(true);
  });
  it('has his own checklist and practical evaluation, worth 100', () => {
    expect(checklistFor('busser')).not.toBe(checklistFor('waiter'));
    const t = templateForPosition('busser', 'busboy');
    expect(t.id).toBe('busser');
    expect(t.competencies.reduce((n, c) => n + c.weight, 0)).toBe(100);
    expect(templateForPosition('steward', 'busboy')).toBe(templateForFamily('busboy'));
    expect(templateForFamily('busboy').id).toBe('busboy');
  });
  it('never takes the order: that is the captain\'s', () => {
    const texts = [...BUSSER_Q.map((q) => q[3][0]), ...BUSSER_QUESTIONS.map((q) => (typeof q[3] === 'boolean' ? '' : q[3][0]))];
    expect(texts.filter((t) => /تاخد الطلب|تكتب الطلب|تطلبه من المطبخ/.test(t))).toEqual([]);
  });
});

describe('«صحّح الوظيفة»: what a section manager may pick', () => {
  it('his section\'s jobs, never one that opens powers', () => {
    const ids = (s: Parameters<typeof sectionJobs>[0], mgmt = false) => sectionJobs(s, 'other', mgmt).map((p) => p.id);
    expect(ids('floor')).toEqual(expect.arrayContaining(['captain', 'waiter', 'busser', 'food_runner', 'host', 'cashier', 'steward']));
    expect(ids('floor').filter(isPowerJob)).toEqual([]);
    expect(ids('floor')).not.toContain('bartender');
    expect(ids('floor', true)).toContain('control');
    expect(ids('kitchen')).not.toContain('kitchen_manager');
    expect(ids('kitchen')).not.toContain('kitchen'); // Saheb El Saada's own job
    for (const s of ['bar', 'kitchen', 'feteer', 'shisha'] as const) expect(ids(s).length, s).toBeGreaterThan(1);
  });
});
