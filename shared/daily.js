import { shuffle } from './exam';
export const DAILY_QUESTIONS = 5;
export const DAILY_SECONDS = 10;
/** Network allowance on top of the visible timer. */
export const DAILY_GRACE_MS = 4000;
/** Badge "سفير السعادة": this many training days with at least this accuracy. */
export const AMBASSADOR_DAYS = 30;
export const AMBASSADOR_ACCURACY = 85;
const OTHER_COMPETENCIES = ['role', 'service', 'guest_last', 'sales', 'haccp', 'pos', 'operations', 'kitchen', 'bar', 'leadership'];
/** Only questions the server can grade instantly (choices or true/false). */
export function isAutoGradable(q) {
    if (q.type === 'tf')
        return typeof q.correct === 'boolean';
    if (q.type === 'short' || q.type === 'oral')
        return false;
    return typeof q.correct === 'number' && !!q.choices && q.choices.length >= 2;
}
const roleOk = (q, fam, positionId) => (q.roles.includes('all') || q.roles.includes(fam)) && (!q.positions?.length || (!!positionId && q.positions.includes(positionId)));
/**
 * Picks today's questions: his own section of the menu, one from his own job description,
 * his department's craft (bar tools, espresso, kitchen temperatures…), one academy topic,
 * plus up to 2 he got wrong before. Recently seen questions are avoided when possible.
 * Once his accuracy is high, harder questions come first — the training keeps up with him.
 */
export function pickDaily(bank, fam, recent, rand, n = DAILY_QUESTIONS, opts = {}) {
    const menuOk = (q) => q.competency !== 'menu' || !opts.menuIds || (!!q.menuItemId && opts.menuIds.has(q.menuItemId));
    const ok = bank.filter((q) => isAutoGradable(q) && roleOk(q, fam, opts.positionId) && menuOk(q));
    const level = (q) => (opts.harder ? (q.difficulty >= 2 ? 0 : 1) : 0);
    const freshFirst = (arr) => {
        const fresh = shuffle(arr.filter((q) => !recent.has(q.id)), rand).sort((x, y) => level(x) - level(y));
        const seen = shuffle(arr.filter((q) => recent.has(q.id)), rand).sort((x, y) => level(x) - level(y));
        return [...fresh, ...seen];
    };
    const picked = [];
    const add = (q) => { if (q && picked.length < n && !picked.some((p) => p.id === q.id))
        picked.push(q); };
    const byId = new Map(ok.map((q) => [q.id, q]));
    shuffle(opts.retry ?? [], rand).slice(0, 2).forEach((id) => add(byId.get(id)));
    add(freshFirst(ok.filter((q) => q.competency === 'role'))[0]);
    const pro = freshFirst(ok.filter((q) => q.source === 'pro_knowledge'));
    add(pro[0]);
    // Menu = what's inside each item (ingredients), not prices: two of them when he has a menu section.
    const ing = freshFirst(ok.filter((q) => q.competency === 'menu' && q.id.startsWith('ing_')));
    add(ing[0] ?? freshFirst(ok.filter((q) => q.competency === 'menu'))[0]);
    add(freshFirst(ok.filter((q) => q.source === 'scenario'))[0]);
    add(ing[1]);
    add(freshFirst(ok.filter((q) => q.competency !== 'menu' && q.competency !== 'role' && q.source !== 'pro_knowledge' && q.source !== 'scenario' && OTHER_COMPETENCIES.includes(q.competency)))[0]);
    add(pro[1]);
    for (const q of freshFirst(ok.filter((q) => q.competency === 'menu'))) {
        if (picked.length >= n)
            break;
        add(q);
    }
    for (const q of freshFirst(ok)) {
        if (picked.length >= n)
            break;
        add(q);
    }
    const questions = [];
    const key = [];
    for (const q of shuffle(picked, rand)) {
        let choices = q.choices;
        let choiceOrder;
        if (q.choices?.length) {
            choiceOrder = shuffle(q.choices.map((_, i) => i), rand);
            choices = choiceOrder.map((i) => q.choices[i]);
        }
        questions.push({ qid: q.id, type: q.type, prompt: q.prompt, imageUrl: q.imageUrl ?? null, choices, competency: q.competency, difficulty: q.difficulty });
        key.push({ qid: q.id, correct: q.correct, choiceOrder, type: q.type, explanation: q.explanation, reference: q.reference });
    }
    return { questions, key };
}
/** Text of the correct answer as shown to the employee after answering. */
export function correctText(q, k) {
    if (typeof k.correct === 'boolean')
        return k.correct ? 'صح' : 'خطأ';
    if (typeof k.correct === 'number' && q.choices)
        return q.choices[k.choiceOrder ? k.choiceOrder.indexOf(k.correct) : k.correct] ?? '';
    return '';
}
/** Working days so far in the month, used when there is no attendance data (allowance prorated). */
export function expectedTrainingDays(daysElapsed, daysInMonth, monthlyOffDays) {
    return Math.max(0, Math.round(daysElapsed - (monthlyOffDays * daysElapsed) / daysInMonth));
}
/** Builds the review of a finished day (only after the day is over, so answers can't leak during it). */
export function buildReview(served, key, results) {
    return results.map((r) => {
        const q = served.find((x) => x.qid === r.qid);
        const k = key.find((x) => x.qid === r.qid);
        if (!q || !k)
            return null;
        const a = r.answer;
        const answerText = a == null ? null : typeof a === 'boolean' ? (a ? 'صح' : 'خطأ') : typeof a === 'number' && q.choices ? q.choices[a] ?? null : null;
        return {
            qid: q.qid, prompt: q.prompt, choices: q.choices ?? null, type: q.type, correctText: correctText(q, k), answerText,
            correct: r.correct, timedOut: r.timedOut, explanation: k.explanation ?? '', reference: k.reference ?? '', competency: q.competency,
        };
    }).filter((x) => !!x);
}
