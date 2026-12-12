/**
 * Skill map + mastery ladder.
 *
 * A "skill" is one knowledge competency of the question bank (menu, service, guest_last…).
 * Each skill is measured on three rungs, from different sources so memorising answers is not enough:
 *   1. knows      – daily-training answers on that skill (server-graded)
 *   2. understands – real-situation scenarios (server-graded, counted under the skill they belong to)
 *   3. applies    – the supervisor's practical rating on the floor (1–5)
 * A skill is "mastered" only when the answers AND the floor rating are good.
 * "memorized" = answers are good but the floor rating is weak: he knows it on paper, not in the hall.
 * Nothing here is decided by AI.
 */
import { COMPETENCIES } from './exam';
import { sectionCompetencies } from './positionFocus';

export type SkillId = keyof typeof COMPETENCIES;

/** Which practical (floor) competencies show each knowledge skill being applied. */
export const PRACTICAL_TO_SKILL: Record<string, SkillId> = {
  menu_knowledge: 'menu',
  order_accuracy: 'service', service_sequence: 'service', service_quality: 'service', quality_consistency: 'service',
  guest_greeting: 'guest_last', complaint_handling: 'guest_last', complaint_resolution: 'guest_last', communication: 'guest_last', guest_communication: 'guest_last', problem_solving: 'guest_last',
  suggestive_selling: 'sales', performance_analysis: 'sales',
  food_safety: 'haccp', hygiene: 'haccp', appearance_hygiene: 'haccp',
  pos_operation: 'pos', billing_accuracy: 'pos', payment_handling: 'pos', cash_reconciliation: 'pos',
  operational_management: 'operations', shift_management: 'operations', shift_planning: 'operations', team_coordination: 'operations', teamwork: 'operations',
  leadership: 'leadership', team_leadership: 'leadership', staff_coaching: 'leadership', staff_development: 'leadership', quality_control: 'leadership',
  prep_standards: 'kitchen', recipe_accuracy: 'kitchen',
};

/** Server-kept counters of one skill (rolling: halved when they grow, so recent days weigh more). */
export interface SkillCounter { n: number; correct: number; scnN?: number; scnCorrect?: number; lastDate?: string }
export type SkillStats = Record<string, SkillCounter>;

/** Minimum answers before a rung is judged. */
export const MIN_ANSWERS = 4;
export const MIN_SCENARIOS = 2;
const ROLL_AT = 60;

/** Adds one graded answer to the counters (pure; used by the server when a training day closes). */
export function addAnswer(stats: SkillStats, skill: string, correct: boolean, scenario: boolean, date: string): SkillStats {
  const prev = stats[skill]; const s: SkillCounter = { n: prev?.n ?? 0, correct: prev?.correct ?? 0, scnN: prev?.scnN ?? 0, scnCorrect: prev?.scnCorrect ?? 0, lastDate: prev?.lastDate };
  if (scenario) { s.scnN = (s.scnN ?? 0) + 1; s.scnCorrect = (s.scnCorrect ?? 0) + (correct ? 1 : 0); }
  else { s.n += 1; s.correct += correct ? 1 : 0; }
  if (s.n > ROLL_AT) { s.n = Math.round(s.n / 2); s.correct = Math.round(s.correct / 2); }
  if ((s.scnN ?? 0) > ROLL_AT) { s.scnN = Math.round(s.scnN! / 2); s.scnCorrect = Math.round(s.scnCorrect! / 2); }
  s.lastDate = date;
  return { ...stats, [skill]: s };
}

export type Stage = 'new' | 'learning' | 'knows' | 'understands' | 'applies' | 'mastered' | 'memorized';

export const STAGES: Record<Stage, { ar: string; hint: string; tone: 'neutral' | 'crimson' | 'gold' | 'teal' | 'ok' }> = {
  new: { ar: 'لسه', hint: 'مفيش إجابات كفاية لسه', tone: 'neutral' },
  learning: { ar: 'بيتعلم', hint: 'أقل من 60% صح', tone: 'crimson' },
  knows: { ar: 'عارف', hint: 'بيجاوب صح', tone: 'gold' },
  understands: { ar: 'فاهم', hint: 'بيجاوب صح في المواقف كمان', tone: 'teal' },
  applies: { ar: 'بيطبّق', hint: 'المشرف شافه بيطبّق في الصالة', tone: 'teal' },
  mastered: { ar: 'متقن', hint: 'إجابات ومواقف وتقييم عملي كلهم كويسين', tone: 'ok' },
  memorized: { ar: 'حافظ ومش بيطبّق', hint: 'بيجاوب صح بس تقييمه العملي ضعيف', tone: 'crimson' },
};

export interface SkillRow {
  skill: string; labelAr: string;
  knowPct: number | null; n: number;
  understandPct: number | null; scnN: number;
  /** 0–100 from the latest floor ratings (1–5) of the practical competencies linked to this skill. */
  applyPct: number | null;
  stage: Stage;
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);

/** Latest rating per practical competency → average per skill, as 0–100. */
export function practicalBySkill(assessments: { date: string; status?: string; ratings: { competencyId: string; rating: number | null }[] }[]): Record<string, number> {
  const latest = new Map<string, { date: string; rating: number }>();
  for (const a of assessments) {
    if (a.status === 'voided') continue;
    for (const r of a.ratings ?? []) {
      if (r.rating == null) continue;
      const cur = latest.get(r.competencyId);
      if (!cur || a.date >= cur.date) latest.set(r.competencyId, { date: a.date, rating: r.rating });
    }
  }
  const acc: Record<string, number[]> = {};
  for (const [comp, v] of latest) { const s = PRACTICAL_TO_SKILL[comp]; if (s) (acc[s] ??= []).push(((v.rating - 1) / 4) * 100); }
  return Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, Math.round(v.reduce((x, y) => x + y, 0) / v.length)]));
}

export function stageOf(knowPct: number | null, n: number, understandPct: number | null, scnN: number, applyPct: number | null): Stage {
  if (n < MIN_ANSWERS || knowPct == null) return applyPct != null && applyPct < 50 ? 'learning' : 'new';
  if (knowPct < 60) return 'learning';
  if (applyPct != null && applyPct < 50 && knowPct >= 75) return 'memorized';
  const understood = scnN >= MIN_SCENARIOS && (understandPct ?? 0) >= 60;
  if (applyPct != null && applyPct >= 75 && knowPct >= 80 && (understood || scnN < MIN_SCENARIOS)) return 'mastered';
  if (applyPct != null && applyPct >= 50) return 'applies';
  if (understood) return 'understands';
  return 'knows';
}

/** Full skill map of one employee. `relevant` limits it to the skills of his job. */
export function skillMap(stats: SkillStats | undefined, practical: Record<string, number>, relevant?: string[]): SkillRow[] {
  const ids = (relevant?.length ? relevant : Object.keys(COMPETENCIES)).filter((s) => s in COMPETENCIES);
  return ids.map((skill) => {
    const s = stats?.[skill];
    const n = s?.n ?? 0, scnN = s?.scnN ?? 0;
    const knowPct = pct(s?.correct ?? 0, n), understandPct = pct(s?.scnCorrect ?? 0, scnN);
    const applyPct = practical[skill] ?? null;
    return { skill, labelAr: COMPETENCIES[skill], knowPct, n, understandPct, scnN, applyPct, stage: stageOf(knowPct, n, understandPct, scnN, applyPct) };
  });
}

/** The skills to work on: "memorized" first (the floor shows a gap), then the lowest answer accuracy. */
export function weakestSkills(rows: SkillRow[], k = 3): SkillRow[] {
  const rank = (r: SkillRow) => (r.stage === 'memorized' ? -1 : r.stage === 'learning' ? 0 : r.stage === 'new' ? 2 : r.stage === 'knows' ? 1 : 3);
  return [...rows]
    .filter((r) => r.stage !== 'mastered' && (r.n > 0 || r.applyPct != null))
    .sort((a, b) => rank(a) - rank(b) || (a.knowPct ?? 101) - (b.knowPct ?? 101) || (a.applyPct ?? 101) - (b.applyPct ?? 101))
    .slice(0, k);
}

/** Skills of each section (the map only shows what matters for his job). */
export function skillsForFamily(fam: string, positionId?: string | null): string[] {
  const own = positionId ? sectionCompetencies(positionId) : null;
  if (own) return [...own];
  const common = ['menu', 'service', 'guest_last', 'sales', 'haccp', 'role'];
  if (fam === 'cashier') return ['menu', 'pos', 'guest_last', 'sales', 'operations', 'role'];
  if (fam === 'kitchen') return ['menu', 'kitchen', 'haccp', 'operations', 'role'];
  if (fam === 'bar') return ['menu', 'bar', 'haccp', 'service', 'sales', 'role'];
  if (fam === 'captain') return [...common, 'leadership', 'operations'];
  if (fam === 'management') return ['leadership', 'operations', 'guest_last', 'sales', 'haccp', 'menu', 'role'];
  if (fam === 'busboy') return ['service', 'haccp', 'guest_last', 'operations', 'menu', 'role'];
  if (fam === 'support') return ['haccp', 'operations', 'service', 'role'];
  return common;
}

/** Confirmed floor challenges count as applied evidence where no formal practical rating exists yet. */
export function withFloor(practical: Record<string, number>, floor: Record<string, number> | undefined): Record<string, number> {
  const out = { ...practical };
  for (const [skill, n] of Object.entries(floor ?? {})) if (out[skill] == null && n > 0) out[skill] = n >= 2 ? 75 : 60;
  return out;
}
