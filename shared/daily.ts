/**
 * Daily training ("تدريب النهارده"): 5 quick questions a day instead of long strict exams.
 *
 * Anti-cheating comes from the format, not from surveillance:
 *  - questions are served one at a time by the server, each with a short time limit,
 *    so there is no time to look answers up or ask a colleague;
 *  - every employee gets a different random set each day;
 *  - the KPI uses the whole month (≈25 small checks), so one lucky or cheated day barely matters;
 *  - real knowledge is confirmed on the floor through the practical half of the KPI.
 */
import type { Question, SessionQuestion, SessionKeyEntry } from './exam';
import { shuffle } from './exam';
import type { RoleFamily } from './roles';

export const DAILY_QUESTIONS = 5;
export const DAILY_SECONDS = 20;
/** Network allowance on top of the visible timer. */
export const DAILY_GRACE_MS = 4000;
/** Badge "سفير السعادة": this many training days with at least this accuracy. */
export const AMBASSADOR_DAYS = 30;
export const AMBASSADOR_ACCURACY = 85;

const OTHER_COMPETENCIES = ['service', 'guest_last', 'sales', 'haccp', 'pos', 'operations', 'kitchen', 'bar', 'leadership'];

/** Only questions the server can grade instantly (choices or true/false). */
export function isAutoGradable(q: Question): boolean {
  if (q.type === 'tf') return typeof q.correct === 'boolean';
  if (q.type === 'short' || q.type === 'oral') return false;
  return typeof q.correct === 'number' && !!q.choices && q.choices.length >= 2;
}

const roleOk = (q: Question, fam: RoleFamily) => q.roles.includes('all') || q.roles.includes(fam);

/**
 * Picks today's questions: mostly menu, plus a couple from the academy topics.
 * Questions seen in the last days are avoided when there are enough others.
 */
export function pickDaily(bank: Question[], fam: RoleFamily, recent: Set<string>, rand: () => number, n = DAILY_QUESTIONS): { questions: SessionQuestion[]; key: SessionKeyEntry[] } {
  const ok = bank.filter((q) => isAutoGradable(q) && roleOk(q, fam));
  const freshFirst = (arr: Question[]) => [...shuffle(arr.filter((q) => !recent.has(q.id)), rand), ...shuffle(arr.filter((q) => recent.has(q.id)), rand)];
  const menu = freshFirst(ok.filter((q) => q.competency === 'menu'));
  const other = freshFirst(ok.filter((q) => OTHER_COMPETENCIES.includes(q.competency)));
  const wantOther = Math.min(2, other.length);
  const picked: Question[] = [...menu.slice(0, n - wantOther), ...other.slice(0, wantOther)];
  // Fill any shortage from whatever is left.
  for (const q of freshFirst(ok)) { if (picked.length >= n) break; if (!picked.includes(q)) picked.push(q); }
  const questions: SessionQuestion[] = [];
  const key: SessionKeyEntry[] = [];
  for (const q of shuffle(picked, rand)) {
    let choices = q.choices;
    let choiceOrder: number[] | undefined;
    if (q.choices?.length) {
      choiceOrder = shuffle(q.choices.map((_, i) => i), rand);
      choices = choiceOrder.map((i) => q.choices![i]);
    }
    questions.push({ qid: q.id, type: q.type, prompt: q.prompt, imageUrl: q.imageUrl ?? null, choices, competency: q.competency, difficulty: q.difficulty });
    key.push({ qid: q.id, correct: q.correct, choiceOrder, type: q.type, explanation: q.explanation, reference: q.reference });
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
