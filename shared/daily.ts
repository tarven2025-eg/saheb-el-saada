/**
 * Daily training ("تدريب النهارده"): 5 quick questions a day instead of long strict exams.
 *
 * Anti-cheating comes from the format, not from surveillance:
 *  - questions are served one at a time by the server, each with a short time limit that follows its length,
 *    so there is no time to look answers up or ask a colleague;
 *  - every employee gets a different random set each day;
 *  - the KPI uses the whole month (≈25 small checks), so one lucky or cheated day barely matters;
 *  - real knowledge is confirmed on the floor through the practical half of the KPI.
 */
import type { Question, SessionQuestion, SessionKeyEntry } from './exam';
import { shuffle } from './exam';
import type { RoleFamily } from './roles';
import type { ServiceStyle, DiningType } from './profile';

export const DAILY_QUESTIONS = 5;
/** The five questions and reading what comes after each one, as the pages say it. */
export const DAILY_LENGTH_AR = '3 دقايق';
/** One time for every question: only for a day that started before each question had its own (questionSeconds). */
export const DAILY_SECONDS = 10;
/** Extra seconds per question for an employee who turned on easy reading (questions are read aloud). */
export const EASY_READ_EXTRA_SECONDS = 10;
/** A real situation has more to read than «true or false»: its time follows its length. */
export const MIN_QUESTION_SECONDS = 18;
export const MAX_QUESTION_SECONDS = 50;
/** Network allowance on top of the visible timer. */
export const DAILY_GRACE_MS = 4000;
/** Badge "سفير السعادة": this many training days with at least this accuracy. */
export const AMBASSADOR_DAYS = 30;
export const AMBASSADOR_ACCURACY = 85;

const OTHER_COMPETENCIES = ['role', 'service', 'guest_last', 'sales', 'haccp', 'pos', 'operations', 'kitchen', 'bar', 'leadership'];

/** Only questions the server can grade instantly (choices or true/false). */
export function isAutoGradable(q: Question): boolean {
  if (q.type === 'tf') return typeof q.correct === 'boolean';
  if (q.type === 'short' || q.type === 'oral') return false;
  return typeof q.correct === 'number' && !!q.choices && q.choices.length >= 2;
}

/** How long he has for a question: about 10 letters a second to read it with its choices, and 6 seconds to decide. */
export function questionSeconds(q: Pick<Question, 'prompt' | 'choices'>, easyRead = false): number {
  const letters = [q.prompt, ...(q.choices ?? [])].reduce((n, x) => n + x.length, 0);
  return Math.min(MAX_QUESTION_SECONDS, Math.max(MIN_QUESTION_SECONDS, Math.round(6 + letters / 10))) + (easyRead ? EASY_READ_EXTRA_SECONDS : 0);
}

const roleOk = (q: Question, fam: RoleFamily, positionId?: string) => (q.roles.includes('all') || q.roles.includes(fam)) && (!q.positions?.length || (!!positionId && q.positions.includes(positionId)));

export interface PickOptions {
  /** The employee's position: questions from his own job description are included. */
  positionId?: string;
  /** Questions he answered wrong lately — up to 2 come back so he really learns them. */
  retry?: string[];
  /** He is already very good (high accuracy): prefer medium/hard questions. */
  harder?: boolean;
  /** Menu items of his own section (bar = drinks, kitchen = food…). Undefined = whole menu; empty = no menu questions. */
  menuIds?: Set<string>;
  /** His weakest skills (from the skill map): one question of each comes every day. */
  focus?: string[];
  /** This month's challenge topic: one question of it comes every day. */
  themeTopic?: string;
  /** «موضوع اليوم»: the question the whole team gets today (it replaces the theme question). */
  dayQid?: string;
  /** Only these competencies (e.g. stewards: hygiene, safety, their own job — no floor service). */
  onlyCompetencies?: string[];
  /** A steward's area: only his area's steward questions (floor / kitchen / bar). */
  stewardArea?: string | null;
  /** The restaurant's service styles (profile): styles it doesn't use are left out, and one question a day
   *  comes from a style picked by weight (main style 70%, the others share 30%). */
  styleWeights?: Partial<Record<ServiceStyle, number>>;
  /** The kind of place (profile): only its own place-type questions, one of them a day. Unset = none of them. */
  diningType?: DiningType;
  /** Captain ladder: his level (1–5). Today's ladder questions: most at his level, one a level above. */
  ladderLevel?: number;
  /** He turned on easy reading: more time for every question. */
  easyRead?: boolean;
}

/** How often an easy, a medium and a hard dish situation comes, by ladder level. */
const SITUATION_MIX: Record<number, [number, number, number]> = { 1: [5, 4, 1], 2: [3, 5, 2], 3: [1, 5, 4], 4: [1, 3, 6], 5: [0, 3, 7] };

/**
 * One situation about a dish. First the kind (an allergy, a dish that ran out, two dishes to compare…): not one of the
 * kinds he had lately, and a kind with thousands of questions doesn't hide the small ones. Then one he hasn't seen.
 */
function pickSituation(list: Question[], recent: Set<string>, rand: () => number, level: number): Question | undefined {
  const groups = new Map<string, Question[]>();
  const fresh = list.filter((q) => !recent.has(q.id));
  (fresh.length ? fresh : list).forEach((q) => { const k = `${q.topic}:${q.difficulty}`; const g = groups.get(k); if (g) g.push(q); else groups.set(k, [q]); });
  const lately = new Set([...recent].filter((id) => id.startsWith('sit_')).map((id) => id.split('_', 2).join('_')));
  const mix = SITUATION_MIX[level] ?? SITUATION_MIX[3];
  const weigh = (gs: Question[][], byLevel: boolean) => gs.map((g) => ({ g, w: Math.sqrt(g.length) * (byLevel ? mix[g[0].difficulty - 1] : 1) })).filter((x) => x.w > 0);
  const all = [...groups.values()], other = all.filter((g) => !lately.has(g[0].topic ?? ''));
  const from = [weigh(other, true), weigh(all, true), weigh(all, false)].find((x) => x.length) ?? [];
  let r = rand() * from.reduce((n, x) => n + x.w, 0);
  const g = (from.find((x) => (r -= x.w) < 0) ?? from[0])?.g;
  return g?.[Math.floor(rand() * g.length)];
}

/**
 * Picks today's questions: always one about a dish of his own section of the menu (a real situation with the guest for the
 * floor, what is inside it for the others), one from his own job description,
 * his department's craft (bar tools, espresso, kitchen temperatures…), one academy topic,
 * plus up to 2 he got wrong before. Recently seen questions are avoided when possible.
 * Once his accuracy is high, harder questions come first — the training keeps up with him.
 */
export function pickDaily(bank: Question[], fam: RoleFamily, recent: Set<string>, rand: () => number, n = DAILY_QUESTIONS, opts: PickOptions = {}): { questions: SessionQuestion[]; key: SessionKeyEntry[] } {
  // Glossary questions (menu skill, no single item) are already limited to the positions they belong to.
  const menuOk = (q: Question) => q.competency !== 'menu' || !opts.menuIds || (q.menuItemId ? opts.menuIds.has(q.menuItemId) : q.source === 'pro_knowledge');
  // Work situations are already limited to the sections they belong to.
  const compOk = (q: Question) => !opts.onlyCompetencies || opts.onlyCompetencies.includes(q.competency) || q.source === 'scenario';
  const areaOk = (q: Question) => !q.topic?.startsWith('steward_') || q.topic === `steward_${opts.stewardArea}`;
  const sw = opts.styleWeights;
  const styleOk = (q: Question) => !q.serviceStyle || !sw || (sw[q.serviceStyle] ?? 0) > 0;
  const diningOk = (q: Question) => !q.diningType || q.diningType === opts.diningType;
  const ladder = bank.filter((q) => q.source === 'ladder' && roleOk(q, fam, opts.positionId));
  const ok = bank.filter((q) => q.source !== 'ladder' && isAutoGradable(q) && roleOk(q, fam, opts.positionId) && menuOk(q) && compOk(q) && areaOk(q) && styleOk(q) && diningOk(q));
  const level = (q: Question) => (opts.harder ? (q.difficulty >= 2 ? 0 : 1) : 0);
  const freshFirst = (arr: Question[]) => {
    const fresh = shuffle(arr.filter((q) => !recent.has(q.id)), rand).sort((x, y) => level(x) - level(y));
    const seen = shuffle(arr.filter((q) => recent.has(q.id)), rand).sort((x, y) => level(x) - level(y));
    return [...fresh, ...seen];
  };
  const picked: Question[] = [];
  const add = (q?: Question) => { if (q && picked.length < n && !picked.some((p) => p.id === q.id)) picked.push(q); };
  const byId = new Map(ok.map((q) => [q.id, q]));
  const dayQ = opts.dayQid ? byId.get(opts.dayQid) : undefined;
  add(dayQ);
  const lv = opts.ladderLevel && ladder.length ? opts.ladderLevel : 0;
  const ladderById = new Map(ladder.map((q) => [q.id, q]));
  const again = shuffle(opts.retry ?? [], rand);
  // One dish every day: one he got wrong lately, else a situation with it (the floor), else what is inside it (before
  // its section or English name). With a ladder it takes the «again» question's place, so the ladder keeps its three.
  const situations = ok.filter((q) => q.source === 'situation');
  const isDish = (q?: Question) => (situations.length ? q?.source === 'situation' : q?.competency === 'menu' && !!q.menuItemId);
  const dishes = situations.length ? situations : ok.filter(isDish), inside = dishes.filter((q) => q.id.startsWith('ing_'));
  const situation = () => (picked.length < n ? pickSituation(situations.filter((q) => !picked.includes(q)), recent, rand, opts.ladderLevel ?? (opts.harder ? 5 : 3)) : undefined);
  const dish = again.map((id) => byId.get(id)).find(isDish) ?? (situations.length ? situation() : freshFirst(inside.length ? inside : dishes)[0]);
  add(dish);
  again.slice(0, lv ? (dish ? 0 : 1) : 2).forEach((id) => add(byId.get(id) ?? ladderById.get(id)));
  if (lv) {
    // Captain ladder: 2 at his level + 1 a level above (at the top level: all 3 from it); one he got wrong lately
    // comes back as one of the three (without a dish it already came back above), then fresh ones.
    const back = dish && again.map((id) => ladderById.get(id)).find((q) => q?.level === lv || q?.level === lv + 1);
    const at = (l: number) => { const qs = freshFirst(ladder.filter((q) => q.level === l)); return back?.level === l ? [back, ...qs.filter((q) => q !== back)] : qs; };
    const mine = at(lv);
    const up = lv < 5 ? at(lv + 1) : mine.slice(2);
    [mine[0], mine[1], up[0]].forEach(add);
  }
  for (const f of (opts.focus ?? []).slice(0, 2)) add(f === 'menu' && situations.length ? situation() : freshFirst(ok.filter((q) => q.competency === f))[0]);
  if (opts.themeTopic && !dayQ) add(freshFirst(ok.filter((q) => q.topic === opts.themeTopic))[0]);
  add(freshFirst(ok.filter((q) => q.competency === 'role'))[0]);
  // One question of the restaurant's own service styles, the main style most often.
  if (sw) {
    const styles = (Object.entries(sw) as [ServiceStyle, number][]).filter(([s, w]) => w > 0 && ok.some((q) => q.serviceStyle === s));
    const total = styles.reduce((a, [, w]) => a + w, 0);
    let r = rand() * total;
    const s = styles.find(([, w]) => (r -= w) < 0)?.[0] ?? styles[0]?.[0];
    if (s) add(freshFirst(ok.filter((q) => q.serviceStyle === s))[0]);
  }
  // One question about the restaurant's own kind of place (fine dining, café, quick service…).
  if (opts.diningType) add(freshFirst(ok.filter((q) => q.diningType === opts.diningType))[0]);
  const pro = freshFirst(ok.filter((q) => q.source === 'pro_knowledge'));
  add(pro[0]);
  // Menu = the dishes themselves (situations, ingredients), not prices: two of them when he has a menu section.
  const ing = freshFirst(situations.length ? [] : inside);
  add((situations.length ? situation() : ing[0]) ?? freshFirst(ok.filter((q) => q.competency === 'menu'))[0]);
  add(freshFirst(ok.filter((q) => q.source === 'scenario'))[0]);
  add(freshFirst(ok.filter((q) => q.source === 'knowledge' && q.topic !== opts.themeTopic))[0]);
  add(situations.length ? situation() : ing[1]);
  add(freshFirst(ok.filter((q) => q.competency !== 'menu' && q.competency !== 'role' && q.source !== 'pro_knowledge' && q.source !== 'scenario' && OTHER_COMPETENCIES.includes(q.competency)))[0]);
  add(pro[1]);
  for (const q of freshFirst(ok.filter((q) => q.competency === 'menu'))) { if (picked.length >= n) break; add(q); }
  for (const q of freshFirst(ok)) { if (picked.length >= n) break; add(q); }
  const questions: SessionQuestion[] = [];
  const key: SessionKeyEntry[] = [];
  for (const q of shuffle(picked, rand)) {
    let choices = q.choices;
    let choiceOrder: number[] | undefined;
    if (q.choices?.length) {
      choiceOrder = shuffle(q.choices.map((_, i) => i), rand);
      choices = choiceOrder.map((i) => q.choices![i]);
    }
    questions.push({ qid: q.id, type: q.type, prompt: q.prompt, imageUrl: q.imageUrl ?? null, choices, competency: q.competency, difficulty: q.difficulty, seconds: questionSeconds(q, opts.easyRead) });
    key.push({ qid: q.id, correct: q.correct, choiceOrder, type: q.type, explanation: q.explanation, say: q.say ?? null, reference: q.reference });
  }
  return { questions, key };
}

/** Text of the correct answer as shown to the employee after answering. */
export function correctText(q: SessionQuestion, k: SessionKeyEntry): string {
  if (typeof k.correct === 'boolean') return k.correct ? 'صح' : 'خطأ';
  if (typeof k.correct === 'number' && q.choices) return q.choices[k.choiceOrder ? k.choiceOrder.indexOf(k.correct) : k.correct] ?? '';
  return '';
}

/** Working days so far in the month, used when there is no attendance data (allowance prorated). */
export function expectedTrainingDays(daysElapsed: number, daysInMonth: number, monthlyOffDays: number) {
  return Math.max(0, Math.round(daysElapsed - (monthlyOffDays * daysElapsed) / daysInMonth));
}

/** One reviewed question of a finished day — saved on the day's record so he can study it later. */
export interface ReviewItem {
  qid: string; prompt: string; choices: string[] | null; type: string;
  correctText: string; answerText: string | null; correct: boolean; timedOut: boolean;
  explanation: string; /** «قول كده» */ say?: string | null; reference: string; competency: string;
}

/** Builds the review of a finished day (only after the day is over, so answers can't leak during it). */
export function buildReview(served: SessionQuestion[], key: SessionKeyEntry[], results: { qid: string; correct: boolean; timedOut: boolean; answer?: unknown }[]): ReviewItem[] {
  return results.map((r): ReviewItem | null => {
    const q = served.find((x) => x.qid === r.qid);
    const k = key.find((x) => x.qid === r.qid);
    if (!q || !k) return null;
    const a = r.answer;
    const answerText = a == null ? null : typeof a === 'boolean' ? (a ? 'صح' : 'خطأ') : typeof a === 'number' && q.choices ? q.choices[a] ?? null : null;
    return {
      qid: q.qid, prompt: q.prompt, choices: q.choices ?? null, type: q.type, correctText: correctText(q, k), answerText,
      correct: r.correct, timedOut: r.timedOut, explanation: k.explanation ?? '', say: k.say ?? null, reference: k.reference ?? '', competency: q.competency,
    };
  }).filter((x): x is ReviewItem => !!x);
}
