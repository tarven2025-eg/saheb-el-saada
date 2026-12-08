/**
 * Generates DRAFT question-bank entries strictly from the official menu dataset.
 * Every generated question cites the menu page and must be approved by a
 * manager before it can be used in an official exam.
 */
import { MENU_ITEMS, MENU_CATEGORIES, categoryById } from './data/menu2026';
import { shuffle, mulberry32 } from './exam';
import { ingredientsOf } from './ingredients';
const ref = (i) => `منيو 2026 – صفحة ${i.page} – ${categoryById(i.categoryId)?.nameAr}`;
function distractors(pool, correct, n, rand) {
    return shuffle(Array.from(new Set(pool.filter((p) => p !== correct))), rand).slice(0, n);
}
function mcq(id, i, prompt, correct, wrong, difficulty, explanation, rand, type = 'mcq') {
    if (wrong.length < 2)
        return null;
    const choices = shuffle([correct, ...wrong], rand);
    return {
        id, type, roles: ['all'], competency: 'menu', difficulty, prompt, choices, correct: choices.indexOf(correct),
        explanation, reference: ref(i), status: 'draft', author: 'system:menu-generator', lastReviewedAt: null,
        menuItemId: i.id, source: 'menu_generator', stats: { attempts: 0, correct: 0, choiceCounts: choices.map(() => 0) },
    };
}
export function generateMenuQuestions(seed = 2026) {
    const rand = mulberry32(seed);
    const out = [];
    const main = MENU_ITEMS.filter((i) => !i.isAddon);
    for (const i of main) {
        const sameCat = MENU_ITEMS.filter((x) => x.categoryId === i.categoryId && x.id !== i.id);
        const cat = categoryById(i.categoryId);
        // 2) Category
        const catPool = MENU_CATEGORIES.filter((c) => c.group === cat.group && c.id !== cat.id).map((c) => c.nameAr);
        const q2 = mcq(`menu_cat_${i.id}`, i, `تحت أي قسم يوجد "${i.nameAr}"؟`, cat.nameAr, distractors(catPool, cat.nameAr, 3, rand), 1, `"${i.nameAr}" مدرج في قسم ${cat.nameAr} (صفحة ${i.page}).`, rand);
        if (q2)
            out.push(q2);
        // 3) Description / what it is served with
        if (i.descAr) {
            const descPool = sameCat.filter((x) => x.descAr).map((x) => x.descAr);
            const q3 = mcq(`menu_desc_${i.id}`, i, `ما الوصف الصحيح لـ "${i.nameAr}" كما في المنيو؟`, i.descAr, distractors(descPool, i.descAr, 3, rand), 3, `الوصف المطبوع: ${i.descAr}`, rand, /\+/.test(i.descAr) ? 'ingredient' : 'mcq');
            if (q3)
                out.push(q3);
        }
        // 4) Mandatory guest question (from printed choices)
        for (const ch of i.choices ?? []) {
            const wrongOpts = MENU_ITEMS.flatMap((x) => (x.choices ?? []).filter((c) => c !== ch).map((c) => c.options.map((o) => o.ar).join(' / ')));
            const correct = ch.options.map((o) => o.ar).join(' / ');
            const q4 = mcq(`menu_choice_${i.id}`, i, `عند طلب "${i.nameAr}" ما الخيارات التي يجب عرضها على الضيف؟`, correct, distractors(wrongOpts, correct, 3, rand), 2, `المنيو يحدد ${ch.labelAr}: ${correct}.`, rand, 'guest');
            if (q4)
                out.push(q4);
        }
        // 5) Serves two (true/false)
        if (i.serves === 2) {
            out.push({
                id: `menu_serves_${i.id}`, type: 'tf', roles: ['all'], competency: 'menu', difficulty: 1,
                prompt: `"${i.nameAr}" يكفي فردين.`, correct: true, explanation: 'مكتوب في المنيو: (تكفي فردين).', reference: ref(i),
                status: 'draft', author: 'system:menu-generator', lastReviewedAt: null, menuItemId: i.id, source: 'menu_generator', stats: { attempts: 0, correct: 0 },
            });
        }
        // 6) Components (platters)
        if (i.components && i.components.length >= 3) {
            const inside = shuffle(i.components, rand)[0].ar;
            const notInside = MENU_ITEMS.flatMap((x) => x.components ?? []).map((c) => c.ar).filter((c) => !i.components.some((ic) => ic.ar === c));
            const q6 = mcq(`menu_comp_${i.id}`, i, `أي مما يلي من مكونات "${i.nameAr}"؟`, inside, distractors(notInside, inside, 3, rand), 2, `مكونات ${i.nameAr}: ${i.components.map((c) => c.ar).join('، ')}.`, rand, 'ingredient');
            if (q6)
                out.push(q6);
        }
    }
    return out;
}
/** Fast client-side practice questions (Captain Challenge / Rush Hour practice). */
export function practiceQuestion(rand, pool = MENU_ITEMS.filter((i) => !i.isAddon)) {
    const i = pool[Math.floor(rand() * pool.length)];
    const kind = rand();
    const ing = ingredientsOf(i);
    if (kind < 0.6 && ing) {
        const part = ing.parts[Math.floor(rand() * ing.parts.length)];
        const foreign = Array.from(new Set(pool.filter((x) => x.id !== i.id).flatMap((x) => ingredientsOf(x)?.parts ?? []))).filter((p) => !ing.parts.includes(p));
        if (foreign.length >= 3) {
            const choices = shuffle([part, ...shuffle(foreign, rand).slice(0, 3)], rand);
            return { item: i, prompt: `أنهي مكوّن من دول موجود في ${i.nameAr}؟`, choices, correctIndex: choices.indexOf(part) };
        }
    }
    const cat = categoryById(i.categoryId);
    const poolCats = new Set(pool.map((x) => x.categoryId));
    const near = MENU_CATEGORIES.filter((c) => c.id !== cat.id && poolCats.has(c.id));
    const others = shuffle(near.length >= 3 ? near : MENU_CATEGORIES.filter((c) => c.id !== cat.id && c.group !== 'addons'), rand).slice(0, 3).map((c) => c.nameAr);
    const choices = shuffle([cat.nameAr, ...others], rand);
    return { item: i, prompt: `${i.nameAr} في أي قسم؟`, choices, correctIndex: choices.indexOf(cat.nameAr) };
}
