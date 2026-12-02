/**
 * Generates DRAFT question-bank entries strictly from the official menu dataset.
 * Every generated question cites the menu page and must be approved by a
 * manager before it can be used in an official exam.
 */
import { MENU_ITEMS, MENU_CATEGORIES, categoryById, type MenuItem } from './data/menu2026';
import { shuffle, mulberry32, type Question } from './exam';
import { similarItemTraps } from './menuInsights';

const ref = (i: MenuItem) => `منيو 2026 – صفحة ${i.page} – ${categoryById(i.categoryId)?.nameAr}`;

function distractors<T>(pool: T[], correct: T, n: number, rand: () => number): T[] {
  return shuffle(Array.from(new Set(pool.filter((p) => p !== correct))), rand).slice(0, n);
}

function mcq(id: string, i: MenuItem, prompt: string, correct: string, wrong: string[], difficulty: 1 | 2 | 3, explanation: string, rand: () => number, type: Question['type'] = 'mcq'): Question | null {
  if (wrong.length < 2) return null;
  const choices = shuffle([correct, ...wrong], rand);
  return {
    id, type, roles: ['all'], competency: 'menu', difficulty, prompt, choices, correct: choices.indexOf(correct),
    explanation, reference: ref(i), status: 'draft', author: 'system:menu-generator', lastReviewedAt: null,
    menuItemId: i.id, source: 'menu_generator', stats: { attempts: 0, correct: 0, choiceCounts: choices.map(() => 0) },
  };
}

export function generateMenuQuestions(seed = 2026): Question[] {
  const rand = mulberry32(seed);
  const out: Question[] = [];
  const main = MENU_ITEMS.filter((i) => !i.isAddon);
  for (const i of main) {
    const sameCat = MENU_ITEMS.filter((x) => x.categoryId === i.categoryId && x.id !== i.id);
    const cat = categoryById(i.categoryId)!;
    // 1) Price
    const pricePool = [...sameCat.map((x) => x.price), ...main.filter((x) => Math.abs(x.price - i.price) <= Math.max(40, i.price * 0.25)).map((x) => x.price)];
    const q1 = mcq(`menu_price_${i.id}`, i, `كم سعر "${i.nameAr}" (${i.nameEn}) في منيو 2026؟`, `${i.price} ج.م`,
      distractors(pricePool, i.price, 3, rand).map((p) => `${p} ج.م`), 2, `السعر المطبوع في المنيو هو ${i.price} ج.م.`, rand);
    if (q1) out.push(q1);
    // 2) Category
    const catPool = MENU_CATEGORIES.filter((c) => c.group === cat.group && c.id !== cat.id).map((c) => c.nameAr);
    const q2 = mcq(`menu_cat_${i.id}`, i, `تحت أي قسم يوجد "${i.nameAr}"؟`, cat.nameAr, distractors(catPool, cat.nameAr, 3, rand), 1,
      `"${i.nameAr}" مدرج في قسم ${cat.nameAr} (صفحة ${i.page}).`, rand);
    if (q2) out.push(q2);
    // 3) Description / what it is served with
    if (i.descAr) {
      const descPool = sameCat.filter((x) => x.descAr).map((x) => x.descAr!);
      const q3 = mcq(`menu_desc_${i.id}`, i, `ما الوصف الصحيح لـ "${i.nameAr}" كما في المنيو؟`, i.descAr, distractors(descPool, i.descAr, 3, rand), 3,
        `الوصف المطبوع: ${i.descAr}`, rand, /\+/.test(i.descAr) ? 'ingredient' : 'mcq');
      if (q3) out.push(q3);
    }
    // 4) Mandatory guest question (from printed choices)
    for (const ch of i.choices ?? []) {
      const wrongOpts = MENU_ITEMS.flatMap((x) => (x.choices ?? []).filter((c) => c !== ch).map((c) => c.options.map((o) => o.ar).join(' / ')));
      const correct = ch.options.map((o) => o.ar).join(' / ');
      const q4 = mcq(`menu_choice_${i.id}`, i, `عند طلب "${i.nameAr}" ما الخيارات التي يجب عرضها على الضيف؟`, correct, distractors(wrongOpts, correct, 3, rand), 2,
        `المنيو يحدد ${ch.labelAr}: ${correct}.`, rand, 'guest');
      if (q4) out.push(q4);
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
      const notInside = MENU_ITEMS.flatMap((x) => x.components ?? []).map((c) => c.ar).filter((c) => !i.components!.some((ic) => ic.ar === c));
      const q6 = mcq(`menu_comp_${i.id}`, i, `أي مما يلي من مكونات "${i.nameAr}"؟`, inside, distractors(notInside, inside, 3, rand), 2,
        `مكونات ${i.nameAr}: ${i.components.map((c) => c.ar).join('، ')}.`, rand, 'ingredient');
      if (q6) out.push(q6);
    }
  }
  // 7) Traps: same name in two sections with different prices
  for (const t of similarItemTraps().filter((p) => p.a.price !== p.b.price).slice(0, 40)) {
    const higher = t.a.price > t.b.price ? t.a : t.b;
    const label = (x: MenuItem) => `${x.nameAr} (${categoryById(x.categoryId)?.nameAr})`;
    out.push({
      id: `menu_trap_${t.a.id}__${t.b.id}`, type: 'mcq', roles: ['all'], competency: 'menu', difficulty: 3,
      prompt: `أيهما أعلى سعرًا؟`, choices: [label(t.a), label(t.b)], correct: higher === t.a ? 0 : 1,
      explanation: `${label(t.a)} = ${t.a.price} ج.م، ${label(t.b)} = ${t.b.price} ج.م.`, reference: `${ref(t.a)} / ${ref(t.b)}`,
      status: 'draft', author: 'system:menu-generator', lastReviewedAt: null, menuItemId: t.a.id, source: 'menu_generator', stats: { attempts: 0, correct: 0, choiceCounts: [0, 0] },
    });
  }
  return out;
}

/** Fast client-side practice questions (Captain Challenge / Rush Hour practice). */
export function practiceQuestion(rand: () => number, pool: MenuItem[] = MENU_ITEMS.filter((i) => !i.isAddon)) {
  const i = pool[Math.floor(rand() * pool.length)];
  const kind = rand();
  if (kind < 0.5) {
    const wrong = shuffle(Array.from(new Set(MENU_ITEMS.filter((x) => x.categoryId === i.categoryId && x.price !== i.price).map((x) => x.price))), rand).slice(0, 3);
    while (wrong.length < 3) {
      const p = Math.max(10, Math.round(i.price * (0.7 + rand() * 0.6)));
      if (p !== i.price && !wrong.includes(p)) wrong.push(p);
    }
    const choices = shuffle([i.price, ...wrong], rand);
    return { item: i, prompt: `سعر ${i.nameAr}؟`, choices: choices.map((c) => `${c} ج.م`), correctIndex: choices.indexOf(i.price) };
  }
  const cat = categoryById(i.categoryId)!;
  const poolCats = new Set(pool.map((x) => x.categoryId));
  const near = MENU_CATEGORIES.filter((c) => c.id !== cat.id && poolCats.has(c.id));
  const others = shuffle(near.length >= 3 ? near : MENU_CATEGORIES.filter((c) => c.id !== cat.id && c.group !== 'addons'), rand).slice(0, 3).map((c) => c.nameAr);
  const choices = shuffle([cat.nameAr, ...others], rand);
  return { item: i, prompt: `${i.nameAr} في أي قسم؟`, choices, correctIndex: choices.indexOf(cat.nameAr) };
}
