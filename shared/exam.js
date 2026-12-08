export const QUESTION_TYPES = {
    mcq: 'اختيار من متعدد',
    tf: 'صح أو خطأ',
    image: 'تعرّف على الصورة',
    ingredient: 'تعرّف على المكونات',
    scenario: 'سيناريو',
    guest: 'تعامل مع ضيف',
    short: 'إجابة قصيرة',
    oral: 'سؤال شفهي',
};
export const DIFFICULTY_LABELS = { 1: 'سهل', 2: 'متوسط', 3: 'صعب' };
export const COMPETENCIES = {
    menu: 'معرفة المنيو',
    service: 'الخدمة وخطواتها',
    guest_last: 'التعامل مع الضيوف و LAST',
    sales: 'المبيعات وشخصيات الضيوف',
    haccp: 'سلامة الغذاء HACCP',
    pos: 'نظام POS والفوترة',
    operations: 'الإجراءات التشغيلية',
    leadership: 'القيادة والإشراف',
    kitchen: 'معايير المطبخ',
    bar: 'البار والمشروبات',
    role: 'مهام الوظيفة (الوصف الوظيفي)',
};
export const EXAM_KINDS = {
    monthly: 'اختبار شهري',
    final: 'الاختبار النهائي',
    rush: 'تحدي ساعة الذروة الرسمي',
    academy: 'تقييم وحدة أكاديمية',
    surprise: 'تقييم مفاجئ',
    micro: 'تدريب أسبوعي قصير',
    practice: 'تدريب حر',
    promotion: 'امتحان ترقية',
};
export function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
export function shuffle(arr, rand) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}
function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
}
/**
 * Builds a unique exam version per employee:
 *  - each pool rule draws `count` APPROVED questions of the same competency/difficulty
 *    → equivalent difficulty and topic distribution across versions;
 *  - questions the employee saw in previous attempts are avoided when possible
 *    → different versions, not just re-ordered identical questions;
 *  - question order and answer choices are shuffled per session.
 */
export function buildExam(bank, tpl, rand, avoidIds = new Set()) {
    const used = new Set();
    const picked = [];
    const shortages = [];
    const roleOk = (q) => tpl.roleFamilies.includes('all') || q.roles.includes('all') || q.roles.some((r) => tpl.roleFamilies.includes(r));
    for (const rule of tpl.pools) {
        const eligible = bank.filter((q) => q.status === 'approved' && !used.has(q.id) && q.competency === rule.competency && roleOk(q) &&
            (rule.difficulty == null || q.difficulty === rule.difficulty) && (!rule.types?.length || rule.types.includes(q.type)));
        const fresh = shuffle(eligible.filter((q) => !avoidIds.has(q.id)), rand);
        const seen = shuffle(eligible.filter((q) => avoidIds.has(q.id)), rand);
        const take = [...fresh, ...seen].slice(0, rule.count);
        if (take.length < rule.count)
            shortages.push(`${rule.competency}${rule.difficulty ? ` (صعوبة ${rule.difficulty})` : ''}: مطلوب ${rule.count} ومتاح ${take.length}`);
        take.forEach((q) => { used.add(q.id); picked.push(q); });
    }
    const ordered = shuffle(picked, rand);
    const questions = [];
    const key = [];
    for (const q of ordered) {
        let choices = q.choices;
        let choiceOrder;
        if (q.choices && q.choices.length) {
            choiceOrder = q.choices.map((_, i) => i);
            if (tpl.shuffleChoices)
                choiceOrder = shuffle(choiceOrder, rand);
            choices = choiceOrder.map((i) => q.choices[i]);
        }
        questions.push({ qid: q.id, type: q.type, prompt: q.prompt, imageUrl: q.imageUrl ?? null, choices, competency: q.competency, difficulty: q.difficulty });
        key.push({ qid: q.id, correct: q.correct, choiceOrder, type: q.type, explanation: q.explanation, reference: q.reference });
    }
    return { questions, key, versionId: hash(ordered.map((q) => q.id).sort().join('|')), shortages };
}
const norm = (s) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
export function gradeOne(q, k, answer) {
    const base = { qid: q.qid, competency: q.competency, answer };
    if (answer === null || answer === undefined || answer === '')
        return { ...base, correct: false, autoGraded: true, points: 0 };
    switch (k.type) {
        case 'tf': {
            const ok = Boolean(answer) === Boolean(k.correct) && typeof answer === 'boolean';
            return { ...base, correct: ok, autoGraded: true, points: ok ? 1 : 0 };
        }
        case 'short': {
            if (Array.isArray(k.correct) && k.correct.length) {
                const a = norm(String(answer));
                const ok = k.correct.some((kw) => a.includes(norm(kw)));
                // Keyword match is provisional: a manager may override it during review.
                return { ...base, correct: ok, autoGraded: true, points: ok ? 1 : 0 };
            }
            return { ...base, correct: null, autoGraded: false, points: 0 };
        }
        case 'oral':
            return { ...base, correct: null, autoGraded: false, points: 0 };
        default: {
            if (typeof k.correct !== 'number' || typeof answer !== 'number')
                return { ...base, correct: null, autoGraded: false, points: 0 };
            const originalIdx = k.choiceOrder ? k.choiceOrder[answer] : answer;
            const ok = originalIdx === k.correct;
            return { ...base, correct: ok, autoGraded: true, points: ok ? 1 : 0 };
        }
    }
}
export function gradeSession(questions, key, answers) {
    const items = questions.map((q) => gradeOne(q, key.find((k) => k.qid === q.qid), answers[q.qid] ?? null));
    return summarize(items);
}
export function summarize(items) {
    const total = items.length;
    const correctCount = items.filter((i) => i.correct === true).length;
    const pendingManual = items.filter((i) => i.correct === null).length;
    const byCompetency = {};
    for (const i of items) {
        const b = (byCompetency[i.competency] ??= { correct: 0, total: 0 });
        b.total++;
        if (i.correct)
            b.correct++;
    }
    return {
        items, total, correctCount, pendingManual,
        percent: total ? Math.round((items.reduce((s, i) => s + i.points, 0) / total) * 1000) / 10 : 0,
        menuCorrect: byCompetency.menu?.correct ?? 0,
        menuTotal: byCompetency.menu?.total ?? 0,
        byCompetency,
    };
}
/** Picks answered auto-graded questions for oral follow-up (manager verifies understanding). */
export function pickOralFollowUps(items, n, rand) {
    return shuffle(items.filter((i) => i.answer !== null && i.autoGraded), rand).slice(0, n).map((i) => i.qid);
}
export function choiceCountsArray(c, n) {
    if (!c)
        return [];
    if (Array.isArray(c))
        return c;
    return Array.from({ length: n }, (_, i) => Number(c[String(i)] ?? 0));
}
/** Flags questions that look ambiguous from answer statistics. */
export function ambiguityFlags(q) {
    const s = q.stats;
    const flags = [];
    if (!s || s.attempts < 10)
        return flags;
    const rate = s.correct / s.attempts;
    if (rate < 0.3)
        flags.push('نسبة إجابة صحيحة منخفضة جدًا (<30%) — راجع الصياغة أو مفتاح الإجابة');
    if (rate > 0.97)
        flags.push('سهل جدًا (>97%) — قد لا يميز بين المستويات');
    const counts = choiceCountsArray(s.choiceCounts, q.choices?.length ?? 0);
    if (counts.length && typeof q.correct === 'number') {
        const correctCount = counts[q.correct] ?? 0;
        const maxWrong = Math.max(0, ...counts.filter((_, i) => i !== q.correct));
        if (maxWrong >= correctCount && maxWrong > 0)
            flags.push('اختيار خاطئ يجذب إجابات أكثر من الصحيح — محتمل الالتباس');
    }
    return flags;
}
export function validateQuestion(q) {
    const e = [];
    if (!q.prompt?.trim())
        e.push('نص السؤال مطلوب');
    if (!q.competency)
        e.push('الكفاءة مطلوبة');
    if (!q.explanation?.trim())
        e.push('الشرح مطلوب');
    if (!q.reference?.trim())
        e.push('المرجع مطلوب');
    if (!q.roles?.length)
        e.push('حدد وظيفة واحدة على الأقل');
    if (['mcq', 'image', 'ingredient', 'scenario', 'guest'].includes(q.type ?? '')) {
        if (!q.choices || q.choices.length < 2 || q.choices.some((c) => !c.trim()))
            e.push('اختياران على الأقل بدون فراغات');
        if (typeof q.correct !== 'number' || q.correct < 0 || q.correct >= (q.choices?.length ?? 0))
            e.push('حدد الإجابة الصحيحة');
    }
    if (q.type === 'tf' && typeof q.correct !== 'boolean')
        e.push('حدد صح أو خطأ');
    if (q.type === 'image' && !q.imageUrl)
        e.push('سؤال الصورة يحتاج صورة');
    return e;
}
