/**
 * What is inside each item — the heart of menu training (prices are printed for the guest,
 * ingredients are what the staff must know by heart).
 *
 * Sources, in priority order:
 *  1. the manager's own recipe note (menu override "ingredientsNoteAr") — the restaurant's truth;
 *  2. the official 2026 menu (printed description / platter components);
 *  3. standard international recipes for classics the menu doesn't describe (espresso drinks, etc.).
 */
import { MENU_ITEMS, categoryById, type MenuItem } from './data/menu2026';
import { mulberry32, shuffle, type Question } from './exam';

export type IngredientSource = 'manager' | 'menu' | 'standard';
export const SOURCE_LABEL: Record<IngredientSource, string> = { manager: 'وصفة المطعم المعتمدة', menu: 'منيو 2026', standard: 'الوصفة القياسية العالمية' };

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
export function ingredientKey(p: string): string {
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
