/**
 * What is inside each item — the heart of menu training (prices are printed for the guest,
 * ingredients are what the staff must know by heart).
 *
 * Sources, in priority order:
 *  1. the manager's own recipe note (menu override "ingredientsNoteAr") — the restaurant's truth;
 *  2. the official 2026 menu (printed description / platter components);
 *  3. standard international recipes for classics the menu doesn't describe (espresso drinks, etc.).
 */
import { MENU_ITEMS, categoryById, menuName, type MenuItem } from './data/menu2026';
import { mulberry32, shuffle, type Question } from './exam';

export type IngredientSource = 'manager' | 'menu' | 'standard';
export const SOURCE_LABEL: Record<IngredientSource, string> = { manager: 'وصفة المطعم المعتمدة', get menu() { return menuName(); }, standard: 'الوصفة القياسية العالمية' };

/** Printed descriptions that don't split cleanly, written out by hand (same words as the menu). */
const FIXED: Record<string, string[]> = {
  berry_blast: ['خليط التوت الأزرق والأحمر والأسود', 'الفراولة الفريش', 'سيراب الرمان', 'سبرايت'],
};

/** Standard components of classics the printed menu doesn't describe. Conservative on purpose. */
const STANDARD: Record<string, string[]> = {
  single_espresso: ['شوت إسبريسو واحد'],
  double_espresso: ['شوتين إسبريسو'],
  single_macchiato: ['شوت إسبريسو', 'وش فوم لبن خفيف'],
  double_macchiato: ['شوتين إسبريسو', 'وش فوم لبن خفيف'],
  cappuccino: ['إسبريسو', 'لبن مبخّر', 'فوم لبن كتير'],
  cafe_latte: ['إسبريسو', 'لبن مبخّر كتير', 'طبقة فوم خفيفة'],
  flat_white: ['شوتين إسبريسو (ريستريتو)', 'لبن مبخّر ناعم', 'فوم رفيع جدًا'],
  cortado: ['إسبريسو', 'لبن مبخّر بنفس الكمية تقريبًا'],
  americano: ['إسبريسو', 'مية سخنة'],
  hot_mocha: ['إسبريسو', 'صوص شوكولاتة', 'لبن مبخّر'],
  hot_caramel_macchiato: ['لبن مبخّر', 'فانيليا', 'إسبريسو', 'صوص كراميل'],
  spanish_latte_hot: ['إسبريسو', 'لبن مبخّر', 'لبن مكثف محلّى'],
  tea_with_milk: ['شاي', 'لبن'],
  nescafe_milk: ['نسكافيه', 'لبن'],
  black_nescafe: ['نسكافيه', 'مية سخنة'],
  hot_chocolate: ['بودر/صوص شوكولاتة', 'لبن سخن'],
  hot_chocolate_marshmallow: ['بودر/صوص شوكولاتة', 'لبن سخن', 'مارشميلو'],
  hot_white_chocolate: ['وايت شوكولاتة', 'لبن سخن'],
  hot_matcha: ['بودر ماتشا', 'لبن سخن'],
  juice_lemon_mint: ['ليمون', 'نعناع فريش'],
  juice_banana_milk: ['موز', 'لبن'],
  fruit_salad_ice_cream: ['فواكه مقطعة', 'آيس كريم'],
  margherita_pizza: ['صوص طماطم', 'موتزاريلا', 'ريحان'],
  pepperoni_pizza: ['صوص طماطم', 'موتزاريلا', 'بيبروني'],
  tiramisu: ['بسكوت ليدي فينجر', 'قهوة إسبريسو', 'كريمة ماسكاربوني', 'بودر كاكاو'],
  cheesecake: ['قاعدة بسكوت', 'كريمة جبنة'],
  molten_cake: ['كيكة شوكولاتة', 'قلب شوكولاتة سايح'],
  // Food & drinks the printed menu lists by name only — standard Egyptian / international recipes.
  foul_your_choice: ['فول مدمس', 'كمون', 'ملح', 'الطريقة اللي يختارها الضيف (زبدة / زيت زيتون / زيت حار / إسكندراني / زيت وليمون)'],
  fried_potatoes: ['بطاطس مقطعة أصابع', 'زيت قلي', 'ملح'],
  cheese_with_tomatoes: ['جبنة بيضا', 'طماطم مقطعة', 'زيت زيتون'],
  falafel_3: ['فول مدشوش', 'كزبرة وشبت وبقدونس', 'بصل وتوم', 'سمسم'],
  omelette_your_choice: ['بيض مخفوق', 'زبدة', 'الحشوة اللي يختارها الضيف (سجق / بسطرمة / خضروات)'],
  chicken_mushroom_soup: ['صدور فراخ', 'مشروم', 'كريمة لباني', 'شوربة فراخ', 'زبدة ودقيق'],
  lentil_soup: ['عدس أصفر', 'بصل', 'جزر', 'كمون', 'شوربة'],
  orzo_soup: ['لسان عصفور', 'شوربة لحمة أو فراخ', 'سمنة'],
  molokhia_soup: ['ملوخية', 'شوربة فراخ', 'تقلية توم وكزبرة ناشفة'],
  vine_leaves: ['ورق عنب', 'رز', 'طماطم', 'بقدونس وشبت ونعناع', 'ليمون'],
  baked_raqaq_meat: ['عجينة رقاق', 'لحمة مفرومة', 'بصل', 'سمنة', 'شوربة'],
  mombar: ['ممبار', 'رز', 'طماطم وبصل', 'بقدونس وشبت', 'بهارات'],
  sausage_pomegranate: ['سجق شرقي', 'دبس رمان', 'فلفل ألوان', 'بصل'],
  mixed_mahshi: ['كوسة وباذنجان وفلفل', 'ورق عنب وكرنب', 'رز', 'طماطم', 'خضرة (بقدونس وشبت)'],
  cheese_sambousek: ['عجينة سمبوسك', 'جبنة بيضا', 'جبنة رومي', 'بقدونس'],
  meat_sambousek: ['عجينة سمبوسك', 'لحمة مفرومة', 'بصل', 'بهارات'],
  yogurt: ['زبادي'],
  tahini: ['طحينة', 'ليمون', 'توم', 'كمون'],
  baladi_salad: ['طماطم', 'خيار', 'بصل', 'بقدونس', 'ليمون وزيت'],
  moroccan_eggplant: ['باذنجان مقلي', 'توم', 'خل', 'كمون', 'فلفل'],
  pickled_eggplant: ['باذنجان', 'توم', 'فلفل حار', 'خل'],
  pickled_tomato: ['طماطم', 'ملح', 'خل', 'توم'],
  pickled_lemon: ['ليمون بلدي', 'ملح', 'كركم (عصفر)'],
  mixed_pickles: ['خيار', 'جزر', 'لفت', 'فلفل', 'ميه وملح وخل'],
  baba_ghanoush: ['باذنجان مشوي', 'طحينة', 'ليمون', 'توم', 'زيت زيتون'],
  vegetable_pizza: ['صوص طماطم', 'موتزاريلا', 'فلفل ألوان', 'مشروم', 'زيتون وبصل'],
  bbq_chicken_pizza: ['صوص باربيكيو', 'موتزاريلا', 'قطع فراخ', 'بصل'],
  ranch_chicken_pizza: ['صوص رانش', 'موتزاريلا', 'قطع فراخ', 'فلفل ألوان'],
  tuna_pizza: ['صوص طماطم', 'موتزاريلا', 'تونة', 'بصل', 'زيتون'],
  mix_cheese_pizza: ['صوص طماطم', 'موتزاريلا', 'شيدر', 'رومي', 'جبنة زرقا أو بارميزان'],
  sausage_kiri_feteer: ['عجينة فطير', 'سجق', 'جبنة كيري', 'موتزاريلا', 'فلفل ألوان'],
  pastrami_kiri_feteer: ['عجينة فطير', 'بسطرمة', 'جبنة كيري', 'موتزاريلا'],
  sausage_pastrami_kiri_feteer: ['عجينة فطير', 'سجق', 'بسطرمة', 'جبنة كيري', 'موتزاريلا'],
  bbq_chicken_feteer: ['عجينة فطير', 'قطع فراخ', 'صوص باربيكيو', 'موتزاريلا'],
  chicken_ranch_feteer: ['عجينة فطير', 'قطع فراخ', 'صوص رانش', 'موتزاريلا'],
  mixed_cheese_feteer: ['عجينة فطير', 'موتزاريلا', 'رومي', 'شيدر', 'جبنة بيضا'],
  vegetable_feteer: ['عجينة فطير', 'فلفل ألوان', 'مشروم', 'زيتون', 'موتزاريلا'],
  tuna_feteer: ['عجينة فطير', 'تونة', 'بصل', 'زيتون', 'موتزاريلا'],
  apple_cinnamon_feteer: ['عجينة فطير', 'تفاح', 'قرفة', 'سكر'],
  honey_ishta_feteer: ['عجينة فطير', 'قشطة', 'عسل نحل'],
  lotus_nutella_feteer: ['عجينة فطير', 'لوتس (كريمة وبسكوت)', 'نوتيلا'],
  nutella_banana_feteer: ['عجينة فطير', 'نوتيلا', 'موز'],
  bogasha_feteer: ['عجينة فطير', 'قشطة', 'عسل', 'مكسرات', 'سكر بودرة'],
  pistachio_feteer: ['عجينة فطير', 'كريمة فستق', 'فستق مجروش'],
  dubai_pie: ['عجينة فطير', 'كنافة محمّرة', 'كريمة فستق', 'شوكولاتة'],
  royal_meshaltet_meat: ['عجينة فطير مشلتت', 'لحمة مفرومة', 'بصل', 'سمنة بلدي'],
  om_ali_classic: ['رقاق أو عجينة مخبوزة', 'لبن', 'سكر', 'قشطة', 'جوز هند'],
  om_ali_mix: ['أم علي (رقاق ولبن وسكر وقشطة)', 'الإضافة اللي يختارها الضيف (مكسرات / فاكهة / آيس كريم / نوتيلا)'],
  rice_pudding_classic: ['رز', 'لبن', 'سكر', 'فانيليا'],
  rice_pudding_mix: ['رز باللبن', 'الإضافة اللي يختارها الضيف (فاكهة / آيس كريم / مكسرات / نوتيلا / كراميل)'],
  fruit_salad_classic: ['فواكه موسمية مقطعة', 'عصير فريش أو كريمة'],
  ice_cream_3_scoops: ['٣ بولات آيس كريم'],
  ice_cream_mix: ['٣ بولات آيس كريم', 'الإضافة اللي يختارها الضيف (مكسرات / نوتيلا / لوتس / ويفر)'],
  chocolate_mousse_cake: ['قاعدة كيك شوكولاتة', 'موس شوكولاتة', 'جاناش شوكولاتة'],
  seasonal_fruit_platter: ['فواكه الموسم مقطعة ومتنسقة'],
  san_sebastian: ['جبنة كريمي', 'بيض', 'كريمة لباني', 'سكر', 'وش محروق (كراميل)'],
  oriental_sweets: ['تشكيلة حلويات شرقية (بسبوسة / كنافة / بقلاوة)', 'شربات', 'مكسرات'],
  honey_cake: ['طبقات كيك بالعسل', 'كريمة', 'عسل نحل'],
  carrot_cake: ['كيك جزر', 'قرفة', 'جوز', 'كريمة جبنة'],
  red_velvet_cake: ['كيك ريد فيلفيت (كاكاو ولون أحمر)', 'كريمة جبنة'],
  cupcake: ['كيكة صغيرة', 'كريمة تزيين'],
  mixed_nuts_platter: ['لوز', 'كاجو', 'بندق', 'فستق', 'عين جمل'],
  plain_sahlab: ['بودر سحلب', 'لبن سخن', 'قرفة'],
  sahlab_nuts: ['بودر سحلب', 'لبن سخن', 'مكسرات', 'جوز هند'],
  lotus_sahlab: ['بودر سحلب', 'لبن سخن', 'كريمة وبسكوت لوتس'],
  nutella_sahlab: ['بودر سحلب', 'لبن سخن', 'نوتيلا'],
  sahlab_fruits: ['بودر سحلب', 'لبن سخن', 'فواكه مقطعة'],
  hot_lotus: ['كريمة لوتس', 'لبن سخن', 'بسكوت لوتس مطحون'],
  seasonal_hummus_sham: ['حمص', 'شوربة الحمص', 'ليمون', 'كمون', 'شطة'],
  tea: ['شاي', 'مية سخنة', 'سكر حسب الطلب'],
  teapot_tea: ['براد شاي', 'مية سخنة', 'سكر حسب الطلب'],
  single_turkish_coffee: ['بن تركي', 'مية', 'سكر حسب الطلب (سادة / مظبوط / زيادة)'],
  double_turkish_coffee: ['بن تركي دوبل', 'مية', 'سكر حسب الطلب (سادة / مظبوط / زيادة)'],
  french_coffee: ['بن فرنساوي', 'لبن', 'سكر'],
  hazelnut_coffee: ['بن بالبندق', 'لبن', 'سكر'],
  hot_pistachio: ['صوص أو كريمة فستق', 'لبن مبخّر', 'فستق مجروش'],
  boiled_mint: ['نعناع', 'مية مغلية'],
  green_tea: ['شاي أخضر', 'مية سخنة'],
  anise: ['ينسون', 'مية مغلية'],
  juice_mango: ['مانجو', 'سكر', 'تلج'],
  juice_guava: ['جوافة', 'لبن أو مية', 'سكر'],
  juice_orange: ['برتقال معصور فريش'],
  juice_lemon: ['ليمون', 'سكر', 'مية وتلج'],
  juice_pineapple: ['أناناس', 'سكر', 'تلج'],
  juice_watermelon: ['بطيخ', 'تلج'],
  juice_strawberry: ['فراولة', 'سكر', 'تلج'],
  juice_kiwi: ['كيوي', 'سكر', 'تلج'],
  smoothie_mango: ['مانجو', 'تلج مجروش', 'سيرب سكر'],
  smoothie_strawberry: ['فراولة', 'تلج مجروش', 'سيرب سكر'],
  smoothie_lemon_berry: ['ليمون', 'توت مشكل', 'تلج مجروش'],
  smoothie_pineapple: ['أناناس', 'تلج مجروش', 'سيرب سكر'],
  smoothie_lemon_mint: ['ليمون', 'نعناع فريش', 'تلج مجروش', 'سيرب سكر'],
  smoothie_watermelon: ['بطيخ', 'تلج مجروش'],
  smoothie_kiwi_mango: ['كيوي', 'مانجو', 'تلج مجروش'],
};

const SPLIT = /\s*(?:\+|،|,|\s-\s|\s–\s|\s+مع\s+|\s+و\s+|\s+و(?=ال|[^\s]{2,}))\s*/;
const PREFIX = /^(?:ي?ُ?قد[َّ]?م[َّ]?\s*(?:مع)?|ت?ُ?قد[َّ]?م\s*(?:مع)?|تقدم مع|يقدم مع|يُقدَّم مع|تُقدَّم مع|مع)\s*/;

/** Splits a recipe/description line into parts: "لبن+اسبرسو+حليب مكثف" → ["لبن","اسبرسو","حليب مكثف"]. */
export function parseComponents(text: string): string[] {
  const out: string[] = [];
  const clean = text.replace(/[.()]/g, ' ').replace(/(?:يُ?قدَّ?م|تُ?قدَّ?م|يقدم|تقدم)\s*(?:مع)?/g, ' + ');
  for (const raw of clean.split(SPLIT)) {
    const p = raw.replace(PREFIX, '').replace(/^و(?=ال|مِ?ش$)/, '').replace(/\s+/g, ' ').trim();
    if (p.length >= 2 && p.length <= 40 && !out.includes(p)) out.push(p);
  }
  return out;
}

/** Loose key to tell that "اسبرسو" and "شوتين إسبريسو", or "لبن" and "اللبن المبخّر", are the same thing. */
const FILLER = new Set(['شوت', 'شوتين', 'واحد', 'فريش', 'قطع', 'كتير', 'خفيف', 'خفيفه', 'سخن', 'مبخر', 'ناعم', 'طبقه', 'وش', 'صوص', 'توبينج', 'فلفر', 'فليفر', 'نكهه', 'بيوريه', 'بودر', 'عصير']);
const KEYS = new Map<string, string>();
/** The same few hundred parts are compared thousands of times while the questions are built: each is worked out once. */
export function ingredientKey(p: string): string {
  let k = KEYS.get(p);
  if (k === undefined) { k = keyOf(p); if (KEYS.size > 20000) KEYS.clear(); KEYS.set(p, k); }
  return k;
}
function keyOf(p: string): string {
  return p.replace(/[\u064B-\u0652\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/اسبريسو|إسبريسو|اسبرسو/g, 'اسبرسو')
    .replace(/حليب/g, 'لبن').replace(/مياه|مية/g, 'ميه').replace(/ايس كريم/g, 'ايسكريم').replace(/[0-9٠-٩]+/g, ' ')
    .split(/\s+/).map((w) => w.replace(/^(?:و?ال)(?=..)/, '')).filter((w) => w && !FILLER.has(w)).join(' ');
}
const clash = (a: string, b: string) => { const x = ingredientKey(a), y = ingredientKey(b); return !x || !y || x === y || x.includes(y) || y.includes(x); };

export interface ItemIngredients { item: MenuItem; parts: string[]; source: IngredientSource }

/** Ingredients of one item (manager note > printed menu > standard recipe). */
/** The restaurant's approved recipes (menu overrides), loaded by the app so every screen uses them. */
let RECIPES: Record<string, string> = {};
export function setRecipeNotes(notes: Record<string, string | null | undefined>) {
  RECIPES = Object.fromEntries(Object.entries(notes).filter((e): e is [string, string] => typeof e[1] === 'string' && !!e[1].trim()));
}
export const recipeNotes = () => RECIPES;

export function ingredientsOf(item: MenuItem, managerNote: string | null | undefined = RECIPES[item.id]): ItemIngredients | null {
  if (managerNote?.trim()) { const parts = parseComponents(managerNote); if (parts.length >= 2) return { item, parts, source: 'manager' }; }
  if (FIXED[item.id]) return { item, parts: FIXED[item.id], source: 'menu' };
  if (item.components?.length) return { item, parts: item.components.map((c) => c.ar), source: 'menu' };
  if (item.descAr) { const parts = parseComponents(item.descAr); if (parts.length >= 2) return { item, parts, source: 'menu' }; }
  if (STANDARD[item.id]) return { item, parts: STANDARD[item.id], source: 'standard' };
  return null;
}

export function allIngredients(notes: Record<string, string | null | undefined> = {}): ItemIngredients[] {
  return MENU_ITEMS.filter((i) => !i.isAddon).map((i) => ingredientsOf(i, notes[i.id])).filter((x): x is ItemIngredients => !!x);
}

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Many questions per item about what is inside it — never about the price. */
export function ingredientQuestions(list: ItemIngredients[] = allIngredients()): Question[] {
  const out: Question[] = [];
  const nameCount = new Map<string, number>();
  MENU_ITEMS.forEach((i) => nameCount.set(i.nameAr, (nameCount.get(i.nameAr) ?? 0) + 1));
  const label = (i: MenuItem) => (nameCount.get(i.nameAr)! > 1 ? `${i.nameAr} (${categoryById(i.categoryId)?.nameAr})` : i.nameAr);
  const group = (i: MenuItem) => categoryById(i.categoryId)?.group;
  for (const e of list) {
    const { item: a, parts } = e;
    const rand = mulberry32(hash(`ing-${a.id}-${e.source}`));
    const ref = `${SOURCE_LABEL[e.source]} – ${categoryById(a.categoryId)?.nameAr}`;
    const near = list.filter((x) => x.item.id !== a.id && group(x.item) === group(a));
    const foreign = Array.from(new Set(near.flatMap((x) => x.parts))).filter((f) => !parts.some((p) => clash(p, f)));
    const sameAs = (x: ItemIngredients) => x.parts.length === parts.length && x.parts.every((q) => parts.some((p) => clash(p, q)));
    const all = `${parts.join(' + ')}`;
    const base = { roles: ['all'] as Question['roles'], competency: 'menu', reference: ref, menuItemId: a.id, status: 'draft' as const, author: 'system:ingredients', lastReviewedAt: null, source: 'menu_generator' as const };
    const mcq = (id: string, difficulty: 1 | 2 | 3, prompt: string, correct: string, wrong: string[], explanation: string) => {
      const w = Array.from(new Set(wrong.filter((x) => x && x !== correct))).slice(0, 3);
      if (w.length < 2) return;
      const choices = shuffle([correct, ...w], rand);
      out.push({ ...base, id, type: 'mcq', difficulty, prompt, choices, correct: choices.indexOf(correct), explanation, stats: { attempts: 0, correct: 0, choiceCounts: choices.map(() => 0) } });
    };
    const tf = (id: string, difficulty: 1 | 2 | 3, prompt: string, correct: boolean, explanation: string) => out.push({ ...base, id, type: 'tf', difficulty, prompt, correct, explanation, stats: { attempts: 0, correct: 0 } });
    const why = `${label(a)}: ${all}.`;
    // 1) One question per component: which of these is inside?
    parts.forEach((p, k) => {
      mcq(`ing_has_${a.id}_${k}`, 1, `أنهي مكوّن من دول موجود في "${label(a)}"؟`, p, shuffle(foreign, rand), why);
      mcq(`ing_has2_${a.id}_${k}`, 2, `"${label(a)}" — أنهي واحدة من دول من مكوناته؟`, p, shuffle(foreign, rand), why);
      tf(`ing_tft_${a.id}_${k}`, 1, `"${label(a)}" فيه ${p}.`, true, why);
      const others = near.filter((x) => !x.parts.some((q) => clash(p, q))).map((x) => label(x.item));
      mcq(`ing_which_${a.id}_${k}`, 2, `أنهي صنف من دول فيه "${p}"؟`, label(a), shuffle(others, rand), why);
    });
    // 2) All except (needs 3+ parts).
    if (parts.length >= 3 && foreign.length) {
      for (let v = 0; v < Math.min(2, foreign.length); v++) mcq(`ing_hasnt_${a.id}_${v}`, 3, `"${label(a)}" فيه كل دول ما عدا:`, shuffle(foreign, rand)[0], shuffle(parts, rand), why);
    }
    // 3) True / false — a real component and a fake one.
    shuffle(foreign, rand).slice(0, 3).forEach((f, v) => tf(`ing_tff_${a.id}_${v}`, 2, `"${label(a)}" فيه ${f}.`, false, why));
    // 4) Full recipe: pick the right set of components.
    if (parts.length >= 2 && foreign.length >= 2) {
      const fakes = [0, 1, 2].map(() => { const c = [...parts]; c[Math.floor(rand() * c.length)] = shuffle(foreign, rand)[0]; return c.join(' + '); });
      const missing = parts.length >= 3 ? parts.filter((_, i) => i !== Math.floor(rand() * parts.length)).join(' + ') : '';
      mcq(`ing_full_${a.id}`, 3, `مكونات "${label(a)}" بالظبط إيه؟`, all, [...fakes, missing], why);
    }
    // 5) Reverse: from the components, name the item.
    const sameCat = list.filter((x) => x.item.id !== a.id && x.item.categoryId === a.categoryId && !sameAs(x)).map((x) => label(x.item));
    const pool = sameCat.length >= 2 ? sameCat : near.filter((x) => !sameAs(x)).map((x) => label(x.item));
    mcq(`ing_name_${a.id}`, 2, `صنف مكوناته: ${all} — ده إيه؟`, label(a), shuffle(pool, rand), why);
  }
  return out;
}
