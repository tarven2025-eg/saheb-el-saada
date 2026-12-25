/**
 * Question bank of one position (used by free practice and by the promotion exam),
 * and the official promotion exam built from the bank of the position he wants to reach.
 */
import { buildExam, shuffle, type BuildResult, type Question } from './exam';
import { factoryQuestions, menuKey } from './questionFactory';
import { dishSituations } from './dishSituations';
import { recipeNotes } from './ingredients';
import { proQuestions } from './proKnowledge';
import { jobQuestions } from './jobTrack';
import { scenarioQuestions } from './scenarios';
import { focusMenuIds } from './positionFocus';
import { familyOfPosition } from './roles';
import { styleQuestions } from './serviceStyleContent';
import { diningQuestions } from './diningContent';
import type { DiningType, ServiceStyle } from './profile';

export const PROMOTION = { questions: 20, seconds: 15 * 60, passPercent: 80, attemptsPerMonth: 2 } as const;

let all: { menu: string; notes: unknown; qs: Question[] } | null = null;
/** Built once for the menu that is loaded and its approved recipes: another branch's menu builds its own. */
function generated(): Question[] {
  const menu = menuKey(), notes = recipeNotes();
  if (all?.menu !== menu || all.notes !== notes) all = { menu, notes, qs: dedupe([...dishSituations(), ...factoryQuestions(), ...proQuestions(), ...jobQuestions(), ...scenarioQuestions(), ...styleQuestions(), ...diningQuestions()]) };
  return all.qs;
}
function dedupe(qs: Question[]) { const seen = new Set<string>(); return qs.filter((q) => (seen.has(q.id) ? false : (seen.add(q.id), true))); }

/**
 * Every auto-gradable question that belongs to this position (his section's menu, his job, his department, his situations).
 * `styles` = the service styles the restaurant works with (ظبّط إيفرا على مطعمك); questions of other styles are left out.
 * `dining` = the kind of place; place-type questions of other kinds are left out (none at all when unset).
 */
export function positionBank(positionId?: string | null, styles: readonly ServiceStyle[] = ['american'], dining?: DiningType | null): Question[] {
  const fam = familyOfPosition(positionId);
  const menu = focusMenuIds(positionId);
  return generated().filter((q) =>
    (!q.serviceStyle || styles.includes(q.serviceStyle)) && (!q.diningType || q.diningType === dining) &&
    (q.type === 'mcq' || q.type === 'tf')
    && (q.roles.includes('all') || q.roles.includes(fam))
    && (!q.positions?.length || (!!positionId && q.positions.includes(positionId)))
    && (q.competency !== 'menu' || !menu || (!!q.menuItemId && menu.has(q.menuItemId))));
}

/** Free practice: half of it real situations with the dishes for the positions that have them, the rest from everything else. */
export function practiceDeck(bank: Question[], rand: () => number, n = 10): Question[] {
  const real = shuffle(bank.filter((q) => q.source === 'situation'), rand).slice(0, Math.ceil(n / 2));
  return shuffle([...real, ...shuffle(bank.filter((q) => q.source !== 'situation'), rand).slice(0, n - real.length)], rand);
}

/** 20 questions from the target position: its job, its department, its menu and its situations. */
/** `ownMenu: false` = a restaurant with its own menu: the built-in (Saheb El Saada) menu questions are left out. */
export function buildPromotionExam(targetPositionId: string, rand: () => number, avoid: Set<string> = new Set(), ownMenu = true, styles: readonly ServiceStyle[] = ['american'], dining?: DiningType | null): BuildResult {
  const bank = positionBank(targetPositionId, styles, dining).filter((q) => ownMenu || (!q.menuItemId && q.competency !== 'menu'));
  const fresh = (arr: Question[]) => [...shuffle(arr.filter((q) => !avoid.has(q.id)), rand), ...shuffle(arr.filter((q) => avoid.has(q.id)), rand)];
  const picked: Question[] = [];
  const take = (arr: Question[], n: number) => { for (const q of fresh(arr)) { if (n <= 0 || picked.length >= PROMOTION.questions) break; if (!picked.includes(q)) { picked.push(q); n--; } } };
  // The restaurant's own service styles: 3 from the main one, 1 from the others (when the position works the floor).
  take(bank.filter((q) => q.serviceStyle === styles[0]), 3);
  take(bank.filter((q) => !!q.serviceStyle && q.serviceStyle !== styles[0]), 1);
  // …and 2 about the restaurant's kind of place.
  if (dining) take(bank.filter((q) => q.diningType === dining), 2);
  take(bank.filter((q) => q.competency === 'role'), 6);
  take(bank.filter((q) => q.source === 'pro_knowledge'), 5);
  take(bank.filter((q) => q.source === 'scenario'), 4);
  // The menu: real situations with its dishes for the positions that have them, what is inside each dish for the others.
  const situations = bank.filter((q) => q.source === 'situation');
  take(situations.length ? situations : bank.filter((q) => q.competency === 'menu'), 5);
  take(bank, PROMOTION.questions);
  const counts = new Map<string, number>();
  picked.forEach((q) => counts.set(q.competency, (counts.get(q.competency) ?? 0) + 1));
  return buildExam(picked.map((q) => ({ ...q, status: 'approved' as const })), { pools: [...counts].map(([competency, count]) => ({ competency, count })), shuffleChoices: true, roleFamilies: ['all'] }, rand);
}
