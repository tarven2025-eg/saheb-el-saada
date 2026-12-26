/**
 * "مسار وظيفتك" — a personal academy path for every one of the 27 positions,
 * built ONLY from the owner-supplied job descriptions (duties, skills, KPIs, career path).
 * Nothing is invented: every sentence comes from that document.
 */
import { LEARNING_PATHS, type LearningPath } from './academy';
import { PRO_TRACKS } from './proKnowledge';
import { BUSSER_STYLE_TRACKS, STYLE_TRACKS } from './serviceStyleContent';
import { DINING_TRACKS } from './diningContent';
import type { Question } from './exam';
import { mulberry32, shuffle } from './exam';
import { JOB_DESCRIPTIONS, familyOfPosition, type JobDescription } from './roles';

const clip = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const clean = (s: string) => s.replace(/\s+/g, ' ').replace(/ ّ/g, 'ّ').trim();
const jobById = (id?: string | null) => JOB_DESCRIPTIONS.find((j) => j.id === id);

export function jobTrackId(positionId: string) { return `job_${positionId}`; }

/** The personal path for one position (or null for positions without a job description, e.g. the GM). */
export function jobTrack(positionId?: string | null): LearningPath | null {
  const j = jobById(positionId);
  if (!j) return null;
  return {
    id: jobTrackId(j.id), number: 1, color: 'gold', badgeId: 'role_pro', competency: 'role', contentStatus: 'draft_general',
    titleAr: `مسار وظيفتك: ${j.titleAr}`,
    descAr: clean(j.summary) || `مهامك ومهاراتك ومؤشرات أدائك كـ${j.titleAr}.`,
    lessons: [
      {
        id: `${j.id}_role`, titleAr: 'دورك ومسؤولياتك', minutes: 5, blocks: [
          { kind: 'text', ar: clean(j.summary) },
          { kind: 'list', titleAr: 'مهامك اليومية', items: j.duties.map(clean) },
          { kind: 'tip', ar: `بتتبع: ${clean(j.reportsTo) || '—'} · بتشرف على: ${clean(j.supervises) || 'لا يوجد'}` },
        ],
      },
      {
        id: `${j.id}_skills`, titleAr: 'مهاراتك وإزاي بتتقيّم', minutes: 4, blocks: [
          { kind: 'list', titleAr: 'المهارات المطلوبة', items: j.skillsList.map(clean) },
          { kind: 'list', titleAr: 'مؤشرات أدائك (KPI)', items: j.kpisList.map(clean) },
          ...(j.environment ? [{ kind: 'text' as const, ar: `بيئة العمل: ${clean(j.environment)}` }] : []),
        ],
      },
      {
        id: `${j.id}_growth`, titleAr: 'تطورك ومسارك الوظيفي', minutes: 3, blocks: [
          ...(j.qualifications.length ? [{ kind: 'list' as const, titleAr: 'المؤهلات', items: j.qualifications.map(clean) }] : []),
          { kind: 'list', titleAr: 'مجالات تدريبك', items: j.trainingAreasList.map(clean) },
          { kind: 'tip', ar: `الخطوة الجاية في مسارك: ${clean(j.careerPath) || '—'}` },
        ],
      },
    ],
  };
}

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Wrong answers taken from OTHER departments, so they are clearly not this job's. */
function distractors(j: JobDescription, pick: (o: JobDescription) => string[], own: string[], n: number, rand: () => number) {
  const ownSet = new Set(own.map(clean));
  const pool = JOB_DESCRIPTIONS.filter((o) => o.department !== j.department).flatMap(pick).map(clean).filter((x) => x && !ownSet.has(x));
  return shuffle(Array.from(new Set(pool)), rand).slice(0, n);
}

/** Questions for the daily training, generated from each job description (shown only to that position). */
export function jobQuestions(): Question[] {
  const out: Question[] = [];
  for (const j of JOB_DESCRIPTIONS) {
    const rand = mulberry32(hash(j.id));
    const base = {
      roles: [familyOfPosition(j.id)] as Question['roles'], positions: [j.id], competency: 'role', status: 'draft' as const, author: 'system:job-descriptions',
      lastReviewedAt: null, source: 'job_description' as const, reference: `الوصف الوظيفي – ${j.titleAr}`,
    };
    const mcq = (id: string, difficulty: 1 | 2, prompt: string, correct: string, wrong: string[], explanation: string) => {
      if (wrong.length < 2) return;
      const choices = shuffle([clip(correct), ...wrong.slice(0, 3).map((w) => clip(w))], rand);
      out.push({ ...base, id: `job_${j.id}_${id}`, type: 'mcq', difficulty, prompt, choices, correct: choices.indexOf(clip(correct)), explanation, stats: { attempts: 0, correct: 0, choiceCounts: choices.map(() => 0) } });
    };
    j.duties.slice(0, 3).forEach((d, i) => mcq(`duty${i}`, 1, `أنهي واحدة من دول من مهام ${j.titleAr}؟`, clean(d), distractors(j, (o) => o.duties, j.duties, 3, rand), 'من مهامك في الوصف الوظيفي.'));
    if (j.kpisList.length) mcq('kpi', 2, `أنهي واحد من دول من مؤشرات أداء ${j.titleAr} (KPI)؟`, clean(j.kpisList[0]), distractors(j, (o) => o.kpisList, j.kpisList, 3, rand), `مؤشرات أدائك: ${j.kpisList.map(clean).join('، ')}.`);
    if (j.skillsList.length) mcq('skill', 1, `أنهي مهارة من دول مطلوبة من ${j.titleAr}؟`, clean(j.skillsList[0]), distractors(j, (o) => o.skillsList, j.skillsList, 3, rand), `المهارات المطلوبة: ${j.skillsList.map(clean).join('، ')}.`);
    if (clean(j.reportsTo)) mcq('reports', 1, `${j.titleAr} بيتبع مين مباشرة؟`, clean(j.reportsTo), distractors(j, (o) => [o.reportsTo], [j.reportsTo], 3, rand), 'من الوصف الوظيفي.');
    if (clean(j.careerPath)) mcq('career', 2, `الخطوة الجاية في المسار الوظيفي لـ${j.titleAr}:`, clean(j.careerPath).replace(/\.$/, ''), distractors(j, (o) => [o.careerPath.replace(/\.$/, '')], [j.careerPath.replace(/\.$/, '')], 3, rand), 'من الوصف الوظيفي.');
  }
  return out;
}

/** Any academy path by id: the four general paths or a position's own path. */
export function findPath(id?: string | null): LearningPath | undefined {
  if (!id) return undefined;
  if (id.startsWith('job_')) return jobTrack(id.slice(4)) ?? undefined;
  if (id.startsWith('pro_')) return PRO_TRACKS.find((p) => p.id === id);
  if (id.startsWith('style_')) return STYLE_TRACKS.find((p) => p.id === id);
  if (id.startsWith('bbstyle_')) return BUSSER_STYLE_TRACKS.find((p) => p.id === id);
  if (id.startsWith('dining_')) return DINING_TRACKS.find((p) => p.id === id);
  return LEARNING_PATHS.find((p) => p.id === id);
}
