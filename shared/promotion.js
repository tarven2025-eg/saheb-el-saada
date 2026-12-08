/**
 * Question bank of one position (used by free practice and by the promotion exam),
 * and the official promotion exam built from the bank of the position he wants to reach.
 */
import { buildExam, shuffle } from './exam';
import { factoryQuestions } from './questionFactory';
import { proQuestions } from './proKnowledge';
import { jobQuestions } from './jobTrack';
import { scenarioQuestions } from './scenarios';
import { focusMenuIds } from './positionFocus';
import { familyOfPosition } from './roles';
export const PROMOTION = { questions: 20, seconds: 15 * 60, passPercent: 80, attemptsPerMonth: 2 };
let all = null;
const generated = () => (all ??= [...factoryQuestions(), ...proQuestions(), ...jobQuestions(), ...scenarioQuestions()]);
/** Every auto-gradable question that belongs to this position (his section's menu, his job, his department, his situations). */
export function positionBank(positionId) {
    const fam = familyOfPosition(positionId);
    const menu = focusMenuIds(positionId);
    return generated().filter((q) => (q.type === 'mcq' || q.type === 'tf')
        && (q.roles.includes('all') || q.roles.includes(fam))
        && (!q.positions?.length || (!!positionId && q.positions.includes(positionId)))
        && (q.competency !== 'menu' || !menu || (!!q.menuItemId && menu.has(q.menuItemId))));
}
/** 20 questions from the target position: its job, its department, its menu and its situations. */
/** `ownMenu: false` = a restaurant with its own menu: the built-in (Saheb El Saada) menu questions are left out. */
export function buildPromotionExam(targetPositionId, rand, avoid = new Set(), ownMenu = true) {
    const bank = positionBank(targetPositionId).filter((q) => ownMenu || (!q.menuItemId && q.competency !== 'menu'));
    const fresh = (arr) => [...shuffle(arr.filter((q) => !avoid.has(q.id)), rand), ...shuffle(arr.filter((q) => avoid.has(q.id)), rand)];
    const picked = [];
    const take = (arr, n) => { for (const q of fresh(arr)) {
        if (n <= 0 || picked.length >= PROMOTION.questions)
            break;
        if (!picked.includes(q)) {
            picked.push(q);
            n--;
        }
    } };
    take(bank.filter((q) => q.competency === 'role'), 6);
    take(bank.filter((q) => q.source === 'pro_knowledge'), 5);
    take(bank.filter((q) => q.source === 'scenario'), 4);
    take(bank.filter((q) => q.competency === 'menu'), 5);
    take(bank, PROMOTION.questions);
    const counts = new Map();
    picked.forEach((q) => counts.set(q.competency, (counts.get(q.competency) ?? 0) + 1));
    return buildExam(picked.map((q) => ({ ...q, status: 'approved' })), { pools: [...counts].map(([competency, count]) => ({ competency, count })), shuffleChoices: true, roleFamilies: ['all'] }, rand);
}
