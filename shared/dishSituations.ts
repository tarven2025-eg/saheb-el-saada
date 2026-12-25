/**
 * Dish situations («مواقف الأطباق»): what really happens around each dish of the restaurant's own menu. The guest with an
 * allergy, the one who is fasting, the dish that ran out, the two dishes he can't choose between, the wrong plate on the
 * pass. They are worked out from what is inside each dish (foodFacts), so every restaurant and branch gets its own.
 *
 * Rules kept in every question:
 *  - the captain is the one who talks to the guest; what is not written is checked with the chef, never promised;
 *  - knowing the dish is what finds the answer: the wrong ones are the same sentence with a dish that hides the same
 *    ingredient, or a mistake people really make;
 *  - after the answer: one simple line that says why, and a ready sentence for the guest (`say`).
 *
 * Ids are stable (`sit_<family>_<dish>_<case>`): the wrong ones come back later, and a manager can stop any of them.
 * The floor (and the cashier where the question fits him) meets the guest; the cooks and the bar meet the ticket: the same dishes,
 * seen from their side of the pass (what stops, what is missing, what goes out). Food goes to the cooks, drinks to the bar.
 */
import { categoryById, type MenuItem } from './data/menu2026';
import { mulberry32, shuffle, type Question } from './exam';
import { SOURCE_LABEL, ingredientsOf } from './ingredients';
import { allFacts, factsIn, hasAny, isHidden, looksClear, norm, proofsOf, reasonOf, the, wordsIn, FACT_AR, NOT_FASTING, NOT_VEG, type DishFacts, type Fact, type Proof } from './foodFacts';

const LEADERS = ['captain', 'supervisor', 'assistant_manager', 'restaurant_manager', 'branch_manager', 'general_manager'];
/** Whoever may be asked by the guest. */
const TALK = [...LEADERS, 'waiter', 'host'];
/** Whoever carries the plates too. */
const CARRY = [...TALK, 'food_runner', 'busser'];
const TILL = ['cashier'];
/** Whoever makes it: they get the ticket, not the guest. */
const COOKS = ['executive_chef', 'kitchen_manager', 'sous_chef', 'chef_de_partie', 'commis_chef', 'pastry_chef', 'feteer_maker', 'kitchen'];
const BARS = ['bar_manager', 'head_bartender', 'bartender', 'bar_back', 'head_barista', 'barista'];
export const SITUATION_POSITIONS = [...CARRY, ...TILL, ...COOKS, ...BARS];

/** The families, as the question bank page names them. */
export const SITUATION_FAMILIES: Record<string, string> = {
  alg: 'ضيف عنده حساسية أو صايم وطلب طبق', two: 'أنهي بديل ينفع', hid: 'المكوّن المستخبي', prt: 'أنهي مكوّن هو المشكلة', safe: 'ترشيح يناسب الضيف', fit: 'الطبق ده ينفع مين', wrn: 'مين لازم يتنبّه', chk: 'مراجعة طلب ترابيزة',
  unk: 'السؤال الصح للشيف', mix: 'شرطين مع بعض', clm: 'معلومة غلط اتقالت للضيف', out: 'الطبق خلص', alt: 'الطبق خلص وعند الضيف مانع', dsc: 'وصف الطبق للضيف', cmp: 'الفرق بين طبقين', crv: 'ضيف نفسه في حاجة',
  rem: 'من غير مكوّن', sid: 'حاجة جنب الطبق', ask: 'اختيار ناقص في الطلب', opt: 'اختيار يناسب الحساسية', qty: 'كمية تكفي الترابيزة', pas: 'قراية الطبق على الباص', plt: 'الطبق والتيكت', seq: 'ترتيب نزول الأطباق',
  tkt: 'تيكت عليه حساسية', twt: 'تيكتين قدام المحطة', ver: 'الكابتن بيسأل عن طبق', stp: 'خامة خلصت: إيه اللي يقف', run: 'خامة خلصت: إيه اللي لسه شغال', ned: 'ناقص إيه عشان الطبق', odd: 'خامة ملهاش لازمة', chp: 'مراجعة الطبق قبل ما يطلع', mod: 'تيكت «من غير»',
};

// ───────────── the guest ─────────────
interface Guest { n: string; asked: string; said: string; q: string; torn: string; tell: string; calm: string; on: string; alone: string; felt: string; wants: string; eye: string; self: string; first: string }
const HE: Guest = { n: 'ضيف', asked: 'طلب', said: 'قال', q: 'سأل', torn: 'محتار', tell: 'يقوله', calm: 'يطمّنه', on: 'عليه', alone: 'يسيبه يقرر لوحده', felt: 'ويتابع الضيف لو حس بحاجة', wants: 'عاوز', eye: 'عينه', self: 'نفسه', first: 'أول مرة ييجي' };
const SHE: Guest = { n: 'ضيفة', asked: 'طلبت', said: 'قالت', q: 'سألت', torn: 'محتارة', tell: 'يقولها', calm: 'يطمّنها', on: 'عليها', alone: 'يسيبها تقرر لوحدها', felt: 'ويتابع الضيفة لو حست بحاجة', wants: 'عاوزة', eye: 'عينها', self: 'نفسها', first: 'أول مرة تيجي' };
const MOTHER: Guest = { ...SHE, felt: 'ويتابع الولد لو حس بحاجة' };

/**
 * What the guest can't have. `he`/`she` follow «ضيف»/«ضيفة», `i` is how he says it, `tag` is what the ticket says, `none` is the
 * promise nobody may make alone, `from` finishes «الزبادي نفسه …», and `so` ties the ingredient to the case in a sentence.
 */
interface Need { id: string; facts: Fact[]; avoid: Fact[]; he: string; she: string; i: [string, string]; tag: string; none: string; from: string; so: string; kind: 'allergy' | 'diet' | 'cup' }
const allergy = (id: string, facts: Fact[], name: string, from: string, so: string, avoid = facts): Need => ({
  id, facts, avoid, he: `عنده حساسية ${name}`, she: `عندها حساسية ${name}`, i: [`عندي حساسية ${name}`, `عندي حساسية ${name}`], tag: `حساسية ${name}`, none: `مفيهوش ${name}`, from, so, kind: 'allergy',
});
const NEEDS: Need[] = [
  allergy('dairy', ['dairy'], 'ألبان', 'من الألبان', 'يعني ألبان'), allergy('gluten', ['gluten'], 'جلوتين', 'فيه جلوتين', 'يعني جلوتين'), allergy('nuts', ['nuts'], 'مكسرات', 'من المكسرات', 'يعني مكسرات'),
  allergy('sesame', ['sesame'], 'سمسم', 'فيه سمسم', 'يعني سمسم'), allergy('egg', ['egg'], 'بيض', 'فيه بيض', 'يعني بيض'), allergy('fish', ['fish'], 'سمك', 'سمك', 'يعني سمك', ['fish', 'shellfish']),
  allergy('shell', ['shellfish'], 'جمبري', 'أكل بحري', 'يعني أكل بحري', ['fish', 'shellfish']),
  { id: 'fast', facts: NOT_FASTING.filter((x) => x !== 'fish' && x !== 'shellfish'), avoid: NOT_FASTING, he: 'صايم صيامي', she: 'صايمة صيامي', i: ['صايم صيامي', 'صايمة صيامي'], tag: 'صيامي', none: 'صيامي', from: 'مش صيامي', so: 'يعني مش صيامي', kind: 'diet' },
  { id: 'veg', facts: NOT_VEG, avoid: NOT_VEG, he: 'نباتي', she: 'نباتية', i: ['نباتي', 'نباتية'], tag: 'نباتي', none: 'نباتي', from: 'مش نباتي', so: 'يعني مش نباتي', kind: 'diet' },
  { id: 'caf', facts: ['caffeine'], avoid: ['caffeine'], he: 'الدكتور مانع عنه الكافيين', she: 'حامل وبتبعد عن الكافيين', i: ['ممنوع عني الكافيين', 'ممنوع عني الكافيين'], tag: 'من غير كافيين', none: 'مفيهوش كافيين', from: 'فيه كافيين', so: 'يعني كافيين', kind: 'cup' },
  { id: 'sug', facts: ['sugar'], avoid: ['sugar'], he: 'عنده السكر وبيبعد عن السكر المضاف', she: 'عندها السكر وبتبعد عن السكر المضاف', i: ['مباخدش سكر', 'مباخدش سكر'], tag: 'من غير سكر', none: 'مفيهوش سكر مضاف', from: 'فيه سكر', so: 'يعني سكر', kind: 'cup' },
];
const need = (id: string) => NEEDS.find((n) => n.id === id)!;
const st = (n: Need, g: Guest) => (g === HE ? n.he : n.she);
/** Words that name the problem out loud: asking which one it is would be too easy. */
const EASY: Partial<Record<Fact, RegExp>> = { dairy: /لبن|حليب|جبن|زبادي/, gluten: /عيش|خبز|مكرون/, nuts: /مكسرات/, sesame: /سمسم/, egg: /بيض/, fish: /سمك/, shellfish: /جمبري/, meat: /^(?!.*(?:شورب|مرق)).*$/, poultry: /^(?!.*(?:شورب|مرق)).*$/, caffeine: /قهو|شاي|كافيين|بن /, sugar: /سكر/ };

// ───────────── the dish ─────────────
type Course = 'breakfast' | 'soup' | 'salad' | 'starter' | 'main' | 'dough' | 'sweet' | 'hot' | 'cold';
const FOOD_COURSES: [Course, RegExp][] = [
  ['sweet', /حلو|ديسرت|ديزرت|كيك|جاتوه|[اآ]يس كريم|dessert|sweet|cake|patisserie|ice cream/i],
  ['breakfast', /فطار|[إا]فطار|بيض|breakfast|omelet|egg/i],
  ['soup', /شورب|حساء|soup/i],
  ['salad', /سلط|salad/i],
  ['starter', /مقبل|جانبي|سايد|ستارتر|خبز|[أا]جبان|appeti|starter|side|mezze|bread|cheese/i],
  ['dough', /بيتزا|فطير|باستا|مكرون|برجر|ساندو|pizza|pasta|burger|sandwich|feteer/i],
];
const COLD = /[اآ]يس|iced|cold|فراب|فراپ|ساقع|عصائر|عصير|سموزي|كوكتيل|موكتيل|ميلك شيك|سوفت|juice|smoothie|cocktail|mocktail|shake|soft/i;
const HOT = /قهو|شاي|سخن|ساخن|شتوي|[أا]عشاب|كوفي|coffee|tea|hot|herbal|winter/i;
function courseOf(i: MenuItem): Course {
  const c = categoryById(i.categoryId);
  const words = `${c?.id.replace(/_/g, ' ') ?? ''} ${c?.nameAr ?? ''} ${c?.nameEn ?? ''}`;
  if (c?.group === 'drinks') return COLD.test(words) || !HOT.test(words) ? 'cold' : 'hot';
  return FOOD_COURSES.find(([, re]) => re.test(words))?.[0] ?? 'main';
}
const COURSE_AR: Record<Course, string> = { breakfast: 'فطار', soup: 'شوربة', salad: 'سلطة', starter: 'مقبلات', main: 'طبق رئيسي', dough: 'طبق رئيسي', sweet: 'حلو', hot: 'مشروب سخن', cold: 'مشروب ساقع' };
/** What the guest asks for, when the choices are these. */
const wanted = (ds: { course: Course }[]) => (ds.every((x) => x.course === ds[0].course) ? COURSE_AR[ds[0].course] : ds.every((x) => ['soup', 'salad', 'starter'].includes(x.course)) ? 'حاجة خفيفة في الأول' : COURSE_AR[ds[0].course]);
/** What may stand in for what: a main dish is not replaced by pickles. */
const FAMILY: Record<Course, Course[]> = {
  breakfast: ['breakfast', 'dough'], soup: ['soup', 'starter', 'salad'], salad: ['salad', 'starter', 'soup'], starter: ['starter', 'salad', 'soup'], main: ['main', 'dough'], dough: ['dough', 'main'], sweet: ['sweet'], hot: ['hot'], cold: ['cold'],
};

/** The same thing under two names: «فلافل» is «طعمية», and a guest choosing between them has no difference to hear. */
const SYN: Record<string, string> = {
  فلافل: 'طعميه', دجاج: 'فراخ', ارز: 'رز', اسبرسو: 'اسبريسو', ايسبريسو: 'اسبريسو', شوكلت: 'شوكولاته', شوكليت: 'شوكولاته', شوكلاته: 'شوكولاته', شوكولا: 'شوكولاته', كارمل: 'كراميل', كارميل: 'كراميل', حليب: 'لبن', ميلك: 'لبن', مبخر: 'لبن',
  طاووك: 'طاووق', شيش: 'طاووق', بستاشيو: 'فستق', تشيز: 'جبنه', جبن: 'جبنه', كوفي: 'قهوه', نسكافه: 'نسكافيه', بن: 'قهوه', خبز: 'عيش', مارشيملو: 'مارشميلو', لحم: 'لحمه', لحوم: 'لحمه', فطيره: 'فطير', جوزهند: 'هند', اناناس: 'اناناس', خضروات: 'خضار',
  لانش: 'غدا', فواكه: 'فاكهه', ايسكريم: 'ايس', مشلتت: 'مشلتت', بتنجان: 'باذنجان', موتزاريلا: 'موتزاريلا', اوملت: 'اومليت', سمن: 'سمنه', ساوده: 'سوده', زيتونه: 'زيتون', توابل: 'بهارات', ضلوع: 'ضلع', ريش: 'ضلع', سالمون: 'سلمون', كيكه: 'كيك', بطاطا: 'بطاطس',
};
/** Words that describe and don't tell two ingredients apart. */
const DULL = new Set('قطع قطعه شرائح طبق طبقات طبقه صوص مشوي مشويه مشويين محمر محمره مقلي مقليه فريش ساده ميكس مشكل مشكله خليط بودر سخن سخنه طازه طازج طازجه بلدي مصري شرقي خفيف خفيفه كتير رفيع جدا مميز مميزه محشي محشيه مفروم مفرومه مقطع مقطعه ابيض بيضا بيضاء اسود احمر حمرا اخضر من مع في علي وش كامل نص نصف كيلو شوت شوتين واحد سنجل دوبل كبير صغير صغيره صدور تتبيله بتتبيله خاص خاصه تشكيله انواع كريمي مخفوق مدخن مدخنه مجروش مطحون مطحونه ناعم عصير بيوريه توبينج فلفر فليفر نكهه حبه حبات اصابع حلقات مقدمه مقدم معمول معموله نفس كميه لكل حلو حلوه ولا غيرهم and with the served fresh sauce'.split(' '));
const words = (s: string) => norm(s).replace(/جوز (?:ال)?هند/g, 'جوزهند').split(' ').map((w) => w.replace(/^(?:وال|بال|لل|ال)(?=..)/, '')).map((w) => SYN[w] ?? w).filter((w) => w.length > 2 || w === 'رز');
const tokCache = new Map<string, ReadonlySet<string>>();
const toks = (s: string): ReadonlySet<string> => {
  let t = tokCache.get(s);
  if (!t) {
    const all = words(s), sharp = all.filter((w) => !DULL.has(w));
    if (tokCache.size > 20000) tokCache.clear(); // many restaurants on one server instance
    tokCache.set(s, (t = new Set(sharp.length ? sharp : all)));
  }
  return t;
};
const meets = (a: ReadonlySet<string>, b: ReadonlySet<string>) => [...a].some((x) => b.has(x));

/** In every kitchen and in half the dishes: useless to tell two dishes apart, and risky to say it isn't there. */
const BASIC = /^(?:ملح|سكر|زيت|زيت زيتون|ميه|ميه سخنه|ميه مغليه|ميه و?ملح.*|تلج|تلج مجروش|توم|ثوم|بصل|بصل وتوم|طماطم وبصل|ليمون|ليمون وزيت|كمون|بهارات|فلفل|فلفل اسود|بقدونس.*|كزبره.*|خضره.*|شبت|خل|طماطم|تتبيله|ملح وخل|سيرب سكر|سكر حسب.*)$/;
/** What comes beside the dish, and how it is said. */
const SIDES: [RegExp, string][] = [
  [/^(?:رز|ارز)(?: |$)|^(?:ال)?(?:ارز|رز) /, 'رز'], [/بطاطس محمر|بطاطس مقلي|french fries|فرايز/, 'بطاطس محمرة'], [/خضار مشوي|خضروات مشوي/, 'خضار مشوي'], [/سوتيه/, 'خضار سوتيه'], [/مكرونه/, 'مكرونة'], [/مخلل/, 'مخلل'], [/سلطه|سلاطه|سلطات/, 'سلطة'], [/^عيش|^خبز/, 'عيش'],
];
const sideOf = (p: string) => { const n = norm(p).split(' ').map((w) => w.replace(/^(?:وال|بال|ال)(?=..)/, '')).join(' '); return SIDES.find(([re]) => re.test(n))?.[1]; };
/** «٢ قطعة كفتة (مشوية)» → «كفتة», «الأرز الأبيض» → «أرز أبيض»: the way it is said to a guest. */
function plain(p: string): string {
  const s = p.replace(/\s*\([^)]*\)/g, '').replace(/^[0-9٠-٩]+\s*(?:قطع(?:ة)? من |قطع(?:ة)? |قرص |أقراص )?/, '').trim();
  const all = s.replace(/^(?:بال|وال)(?=\S{3,})/, 'ال').split(' ');
  for (let i = 0; i < all.length && /^ال\S{2,}$/.test(all[i]); i++) all[i] = all[i].slice(2);
  const said = all.join(' ');
  return said === 'مش' ? 'جبنة قديمة' : said; // «فيه مش» reads like «not»
}
/** An ingredient that is clear and short enough to be said to a guest. */
const sayable = (p: string) => p.length > 1 && p.length <= 32 && !/[/]|حسب|يختار|اختيار|المفضل| [أا]و /.test(p);
/** Not something a captain leads with when the guest asks for a dish. */
const MINOR = /^بطاطس (?:محمر|مقلي)|فرايز|مخلل|معصفر|^طحينه$|^زبادي$|^عيش|^خبز|^رز ابيض|^ارز (?:ابيض|بسمتي)$|^صوص|اضاف|^مياه|^ميه|صودا/;
const FEM = /^(?:ام |حلويات|بطاطس|بيتزا|باستا|سباجيتي|بيكاتا|كفته|ريش|ضلوع|كوارع|مكرونه|لازانيا|كنافه|تورته|قهوه|ستيكات|اسكالوب)/;

/** «فراپيه», «بانيه»: they end like a feminine word and are not. */
const LOAN = /^(?:فرابيه|بانيه|سوفليه|سوربيه|سربيه|لاتيه|بيوريه|بوريه|كافيه|فيليه|سوتيه|كونسوميه|كانابيه|كروكيه|جاتوه|بوفيه|فريكاسيه|جراتينيه|باتيه|بارفيه|فيلوتيه|فلوتيه)$/;
const isFem = (name: string) => { const [w] = norm(name).split(' '); return (/ه$/.test(w) && !LOAN.test(w)) || FEM.test(norm(name)); };

interface Dish extends DishFacts {
  id: string; q: string; name: string; course: Course; word: string; who: string; ref: string; minor: boolean; fem: boolean;
  /** Ingredients as they are said, then only the telling ones: not basics, not sides, not what the name already says. */
  shown: string[]; core: string[]; sides: string[]; toks: ReadonlySet<string>; nameToks: ReadonlySet<string>;
}

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/** The same words said to a lady: «تحب تجرب؟» → «تحبي تجربي؟». */
const HER: Record<string, string> = { تحب: 'تحبي', بتحب: 'بتحبي', تجرب: 'تجربي', تجربه: 'تجربيه', تشوف: 'تشوفي', تستنى: 'تستني', تطلب: 'تطلبي', ليك: 'ليكي' };
const toHer = (s: string) => s.replace(/[ء-ي\u064B-\u0652]+/g, (w) => HER[w] ?? w);
const joinAnd = (a: string[]) => (a.length < 2 ? a[0] ?? '' : `${a.slice(0, -1).join(' و')} و${a[a.length - 1]}`);
const uniq = <T,>(a: T[]) => Array.from(new Set(a));
const fih = (d: Dish) => (d.fem ? 'فيها' : 'فيه');
const gone = (d: Dish) => (d.fem ? 'خلصت' : 'خلص');
/** «مفيهوش ألبان» for a dish, «مفيهاش» when its name is feminine. */
const none = (n: Need, d: Dish) => (d.fem ? n.none.replace('مفيهوش', 'مفيهاش') : n.none);

/**
 * All the situations of the menu that is loaded now (inside `withMenuSync` on the server: the branch's own menu).
 * `notes` = the manager's approved recipes; they win over the printed menu and the standard recipes.
 */
export function dishSituations(notes: Record<string, string | null | undefined> = {}): Question[] {
  const facts = allFacts(notes);
  const names = new Map<string, number>();
  facts.forEach((f) => names.set(f.item.nameAr, (names.get(f.item.nameAr) ?? 0) + 1));
  const dishes: Dish[] = facts.map((f) => {
    const cat = categoryById(f.item.categoryId);
    const name = f.item.nameAr.replace(/\s*[–-]\s*[0-9٠-٩]+\s*(?:قطع|قطعة).*$/, '').trim();
    const nameToks = toks(name);
    const shown = uniq(f.parts.flatMap((x) => x.split(/\s+[-–]\s+/)).map(plain).filter(sayable));
    return {
      ...f, id: f.item.id, name, q: `«${name}»${names.get(f.item.nameAr)! > 1 ? ` (${cat?.nameAr ?? ''})` : ''}`, course: courseOf(f.item), word: f.drink ? 'المشروب' : 'الطبق', who: f.drink ? 'البار' : 'الشيف',
      ref: `${SOURCE_LABEL[ingredientsOf(f.item, notes[f.item.id])?.source ?? 'menu']} – ${cat?.nameAr ?? ''}`,
      minor: MINOR.test(norm(name)), fem: isFem(name),
      shown, core: shown.filter((p) => !BASIC.test(norm(p)) && !sideOf(p) && !meets(toks(p), nameToks)), sides: uniq(f.parts.map(sideOf).filter((x): x is string => !!x)),
      toks: new Set(shown.filter((p) => !BASIC.test(norm(p))).flatMap((p) => [...toks(p)])), nameToks,
    };
  });

  const out: Question[] = [];
  const ids = new Set<string>();
  const emit = (fam: string, d: Dish, key: string, level: 1 | 2 | 3, positions: string[], prompt: string, right: string, wrong: (string | null | undefined | false)[], why: string, say: string | null, min = 3) => {
    const w = uniq(wrong.filter((x): x is string => !!x && x !== right)).slice(0, 3);
    const id = `sit_${fam}_${d.id}${key ? `_${key}` : ''}`;
    // Too long to read on a phone between two tables, or not enough real choices: better no question.
    if (w.length < min || ids.has(id) || prompt.length > 160 || [right, ...w].some((c) => c.length > 110)) return;
    ids.add(id);
    const said = /ضيفة/.test(prompt) && !/ضيف(?!ة)/.test(prompt) ? toHer : (x: string) => x; // the guest is a lady
    const choices = shuffle([right, ...w], mulberry32(hash(`${id}#`))).map(said);
    out.push({
      id, type: 'mcq', roles: ['all'], positions, competency: 'menu', difficulty: level, prompt, choices, correct: choices.indexOf(said(right)), explanation: why, ...(say ? { say: said(say) } : {}),
      reference: d.ref, status: 'draft', author: 'system:situations', lastReviewedAt: null, menuItemId: d.id, source: 'situation', topic: `sit_${fam}`,
      stats: { attempts: 0, correct: 0, choiceCounts: choices.map(() => 0) },
    });
  };
  const dice = (key: string) => mulberry32(hash(key));
  /** «من غير سكر» on a juice is no reason to stop it: the bar just doesn't add any. Chocolate or caramel is another story. */
  const plainSugar = (n: Need, p: Proof) => n.id === 'sug' && p.label === FACT_AR.sugar;
  const makers = (d: Dish) => (d.drink ? BARS : COOKS);
  /** In how many dishes (or drinks) each word is. */
  const count = new Map<string, number>();
  dishes.forEach((d) => new Set([...d.toks, ...d.nameToks]).forEach((k) => count.set(`${d.drink}${k}`, (count.get(`${d.drink}${k}`) ?? 0) + 1)));

  // ───────────── who is close to whom ─────────────
  const common = (a: Dish, b: Dish) => [...a.toks].filter((k) => b.toks.has(k));
  const nearness = (a: Dish, b: Dish) => {
    const price = a.item.price && b.item.price ? Math.min(a.item.price, b.item.price) / Math.max(a.item.price, b.item.price) : 0.5;
    return common(a, b).length / Math.max(1, new Set([...a.toks, ...b.toks]).size) + (a.item.categoryId === b.item.categoryId ? 0.5 : 0) + (a.course === b.course ? 0.5 : 0) + (a.drink === b.drink ? 1 : 0) + price * 0.15;
  };
  // The same two dishes meet in many questions: how close they are is worked out once.
  const pairs = new Map<Dish, Map<Dish, number>>(dishes.map((d) => [d, new Map()]));
  const near = (a: Dish, b: Dish) => {
    let s = pairs.get(a)!.get(b);
    if (s === undefined) { s = nearness(a, b); pairs.get(a)!.set(b, s); pairs.get(b)!.set(a, s); }
    return s;
  };
  /** The closest dishes of a list, in a stable order that is not always the same one. */
  const closest = (d: Dish, list: Dish[], n: number, rand: () => number, bonus: (x: Dish) => number = () => 0) =>
    list.filter((x) => x.id !== d.id && x.q !== d.q).map((x) => ({ x, s: near(d, x) + bonus(x) + rand() * 0.45 })).sort((a, b) => b.s - a.s).slice(0, n).map((r) => r.x);
  const stands = (d: Dish) => (x: Dish) => FAMILY[d.course].includes(x.course) && x.drink === d.drink;
  /** Often inside a dish without being written: nobody can say for sure that it isn't there. */
  const UNSURE = /دقيق|زبده|سمنه|^زيت|لبن|حليب|سكر|بيض|كريمه|فانيليا|خميره|بهارات|توم|ثوم|بصل|شوربه|مرقه|ميه|ماء|خل$|تتبيله|صودا|سيرب|نشا|بقسماط|ملح|فلفل اسود|ليمون/;
  /** What `a` has and `b` surely doesn't mention anywhere: worth saying, and safe to use as a wrong claim about `b`. */
  const alien = (a: Dish, b: Dish) => {
    const all = new Set([...b.toks, ...b.nameToks, ...toks(b.item.descAr ?? ''), ...(b.item.choices ?? []).flatMap((c) => c.options.flatMap((o) => [...toks(o.ar)]))]);
    return a.core.filter((p) => !UNSURE.test(norm(p)) && !meets(toks(p), all));
  };

  // ───────────── who can't have what ─────────────
  const isBad = (d: Dish, n: Need) => hasAny(d, n.facts);
  const isOk = (d: Dish, n: Need) => looksClear(d, n.avoid);
  /** Would a new captain miss it? A plate of grilled meat hides nothing from someone who is fasting. */
  const hides = new Map(NEEDS.map((n) => [n.id, new Set(dishes.filter((d) => isHidden(d, n.facts) && !(n.kind === 'diet' && d.course === 'main' && proofsOf(d, NOT_VEG).some((p) => !/شوربة|مرقة/.test(p.label)))))]));
  const hidden = (d: Dish, n: Need) => hides.get(n.id)!.has(d);
  const applies = (d: Dish, n: Need) => (d.drink ? n.id !== 'veg' : n.kind !== 'cup');
  const clear = new Map(NEEDS.map((n) => [n.id, dishes.filter((d) => isOk(d, n))]));
  const bad = new Map(NEEDS.map((n) => [n.id, dishes.filter((d) => d.known && isBad(d, n))]));
  /** The proof to name: the one a new captain would miss first. */
  const found = (d: Dish, n: Need): Proof => { const l = proofsOf(d, n.facts); return l.find((p) => !meets(toks(p.label), d.nameToks)) ?? l[0]; };
  /** As it is said next to the dish's name: «حواوشي لحمة» فيه جلوتين, never «حواوشي لحمة» فيه حواوشي. */
  const proof = (d: Dish, n: Need): Proof => {
    const p = found(d, n);
    return [...toks(p.label)].every((k) => d.nameToks.has(k)) ? { ...p, label: FACT_AR[n.facts.find((x) => d.has[x]?.some((y) => y.label === p.label))!] } : p;
  };
  /** «لسان عصفور» فيه سمنة، and for a dish that is the thing itself: «زبادي» نفسه من الألبان. */
  const because = (d: Dish, n: Need, long = false): string => {
    const p = found(d, n);
    if (meets(toks(p.label), d.nameToks)) return p.why ? `${d.q}: ${p.why}` : `${d.q} ${n.from}`;
    return `${d.q} ${fih(d)} ${p.label}${long && p.why ? `، و${p.why.replace(/^(?:ده|دي) /, '')}` : ''}`;
  };
  const list = (ds: Dish[], n: Need) => ds.map((x) => because(x, n)).join('، و');
  /** «الطبق ده فيه سمنة، ودي من الألبان»: said to the guest, so the link is said too. */
  const told = (d: Dish, n: Need) => { const p = proof(d, n); return `${d.word} ده فيه ${p.label}${p.label === FACT_AR[n.facts[0]] && n.kind !== 'diet' || (n.kind === 'diet' ? /لحم|فراخ|كفتة|سجق/ : EASY[n.facts[0]]!).test(p.label) ? '' : `، ${n.so}`}`; };

  const RULES: Record<Need['kind'], string[]> = {
    allergy: ['أقل كمية ممكن تتعب الضيف، والكلمة الأخيرة للمطبخ.', 'الحساسية مفيهاش «كمية بسيطة»، والمطبخ يعرف قبل ما الطلب ينزل.', 'اللي داخل في الوصفة مبيخرجش بملاحظة على الأوردر.'],
    diet: [], cup: ['الضيف بيصدّق كلامك، فلازم تبقى عارف المشروب فيه إيه.', 'المعلومة دي صحة ضيف، مش ذوق.'],
  };
  const rule = (n: Need, rand: () => number) => (n.id === 'fast' ? 'الصيامي من غير لحوم ولا ألبان ولا بيض، حتى السمنة.' : n.id === 'veg' ? 'والنباتي مبياكلش كمان مرقة اللحمة والفراخ.' : RULES[n.kind][Math.floor(rand() * RULES[n.kind].length)]);

  /** What people really do wrong when a guest can't have something. */
  const slips = (d: Dish, n: Need, p: Proof, g: Guest, rand: () => number): string[] => {
    const L = the(p.label);
    if (n.kind === 'allergy') return shuffle([
      `يكتب على الأوردر «من غير ${p.label}»، ويبعته للمطبخ على طول`, `${g.calm} إن الكمية بسيطة ومطبوخة، وينزّل الطلب زي ما هو`, `${g.tell} إن ${d.word} ${n.none}، وينزّل الطلب على طول`,
      `${g.tell} إن فيه ${p.label}، و${g.alone}`, `يطلب من ${d.who} يقلل ${L} على قد ما يقدر، وينزّل الطلب`, `ينزّل الطلب عادي، ${g.felt}`,
      ...(p.top ? [`ينزّل ${d.word} عادي، و${g.tell} ${g === HE ? 'يشيل' : 'تشيل'} ${L} على جنب`] : []),
    ].map((x) => (d.drink ? x.replace('ومطبوخة، ', '، ').replace('للمطبخ', 'للبار') : x)), rand);
    if (n.kind === 'diet') return shuffle([
      `يكتب على الأوردر «${n.none}»، ويبعته ${d.drink ? 'للبار' : 'للمطبخ'} على طول`, `${g.tell} إن دي كمية بسيطة ومش محسوبة، وينزّل الطلب`, `يطلب من ${d.who} يقلل ${L} على قد ما يقدر، وينزّل الطلب`,
      `${g.tell} إن ${d.word} ${n.none} ${hasAny(d, ['meat', 'poultry']) ? 'لأن مفيهوش قطع لحمة' : 'لأنه من غير لحمة'}، وينزّل الطلب`,
    ], rand);
    if (n.id === 'caf') return shuffle([`${g.tell} إن اللبن والتلج بيضيّعوا الكافيين، وينزّل الطلب`, 'يطلب من البار يخلّيه خفيف، وينزّل الطلب', `${g.tell} إن الكافيين في القهوة السخنة بس، وينزّل الطلب`], rand);
    return shuffle(['يطلب من البار يقلل السكر شوية، وينزّل الطلب', `${g.tell} إن السكر في المشروب الساقع أقل، وينزّل الطلب`, `${g.tell} إن الطعم الحلو ده طبيعي ومش محسوب`], rand);
  };

  for (const d of dishes) {
    for (const n of NEEDS) {
      if (!applies(d, n)) continue;
      const rand = dice(`${n.id}-${d.id}`);
      const g = rand() < 0.5 ? HE : SHE, other = g === HE ? SHE : HE;
      const talk = n.kind === 'cup' ? [...TALK, ...TILL] : TALK;

      // ───────────── The guest ordered something he can't have ─────────────
      if (isBad(d, n) && d.known) {
        const p = proof(d, n), hid = hidden(d, n);
        const a = closest(d, clear.get(n.id)!.filter((x) => stands(d)(x) && (d.minor || !x.minor)), 1, rand)[0];
        const traps = closest(d, bad.get(n.id)!.filter((x) => stands(d)(x) && (n.kind !== 'diet' || hidden(x, n))), 3, rand, (x) => (hidden(x, n) ? 0.8 : 0));
        const [t] = traps;
        // «لحمة بالبصل» for someone who is fasting teaches nothing: something in it must be easy to miss.
        if (hid || (n.kind !== 'diet' && t && hidden(t, n))) {
          const child = n.kind === 'allergy' && rand() < 0.2;
          const w = child ? MOTHER : g;
          const prompt = child ? `أم طلبت ${d.q} لابنها، وقالت إن الولد ${n.he}. الكابتن يعمل إيه؟`
            : rand() < 0.35 ? `${g.n} ${g.asked} ${d.q}، وقبل ما الكابتن يمشي ${g.said}: «${n.i[g === HE ? 0 : 1]}». يعمل إيه؟` : `${g.n} ${st(n, g)}، و${g.asked} ${d.q}. الكابتن يعمل إيه؟`;
          const then = (x: Dish) => (n.kind === 'cup' ? `ويعرض ${w.on} ${x.q}` : `ويتأكد من ${d.who} على ${x.q}`);
          const right = a ? `${w.tell} إن فيه ${p.label}، ${then(a)}` : `${w.tell} إن فيه ${p.label}، ويسأل ${d.who} ينفع يتعمل إيه من غيره`;
          const trap = t && (a ? `${w.tell} إن فيه ${p.label}، ${then(t)}` : `${w.tell} إن فيه ${p.label}، ويعرض ${w.on} ${t.q} لأن${t.fem ? 'ها' : 'ه'} ${none(n, t)}`);
          emit('alg', d, n.id, hid ? 2 : 1, talk, prompt, right, [trap, ...slips(d, n, p, w, rand)],
            `${because(d, n, true)}. ${t ? `و${because(t, n)}. ` : ''}${rule(n, rand)}`,
            a ? (n.kind === 'cup' ? `${told(d, n)}. لو تحب، ${a.q} مناسب ليك أكتر.` : `${told(d, n)}. ثواني أتأكدلك من ${d.who} على ${a.q} وأرجعلك.`) : `${told(d, n)}. ثواني أسأل ${d.who} نقدر نعملك إيه وأرجعلك.`);
        }
        // The same case as the one who makes it meets it: a line on the ticket.
        if ((n.kind !== 'diet' || hid) && !plainSugar(n, p)) {
          const harmless = shuffle(d.shown.filter((x) => { const f = factsIn(x); return !BASIC.test(norm(x)) && !n.avoid.some((y) => f.has.has(y) || f.maybe.has(y)); }), rand);
          const stop = (x: string) => `توقّفه، وتقول للكابتن إن فيه ${x}`;
          emit('tkt', d, n.id, hid ? 2 : 1, makers(d), `نزلك تيكت ${d.q} مكتوب عليه «${n.tag}». تعمل إيه؟`, stop(p.label),
            [harmless[0] && stop(harmless[0]), ...shuffle([`تعمله من غير ${p.label}، وتطلّعه على طول`, `تعمله زي الوصفة، ${d.word} ${none(n, d)}`, harmless[1] && stop(harmless[1])], rand), 'تعمله زي الوصفة، والكابتن أكيد شرح للضيف'],
            `${because(d, n, true)}. الكابتن ممكن ميعرفش، فإنت آخر واحد يقدر يوقّفه.`, `يا كابتن، ${d.q} ${fih(d)} ${p.label}. شوف الضيف ياخد إيه بداله.`);
        }
        // The same guest, now only knowing the menu helps: three close dishes hide the same thing.
        if (a && traps.length === 3 && traps.filter((x) => hidden(x, n)).length >= 2 && (n.kind !== 'diet' || hid)) {
          emit('two', d, n.id, 3, talk, `${other.n} ${st(n, other)} و${other.eye} على ${d.q}، والكابتن نبّه إن فيه ${p.label}. ${n.kind === 'cup' ? 'يقترح إيه بداله؟' : `يسأل ${d.who} على أنهي بديل؟`}`,
            a.q, traps.map((x) => x.q), `${list(traps, n)}. ${rule(n, rand)}`,
            n.kind === 'cup' ? `${told(d, n)}. ${a.q} مناسب ليك أكتر، تحب تجربه؟` : `${told(d, n)}. ثواني أسأل ${d.who} على ${a.q} وأرجعلك.`);
        }

        if (hid) {
          // ───────────── The hidden one among four ─────────────
          const calm = closest(d, clear.get(n.id)!.filter((x) => x.drink === d.drink), 3, rand, (x) => (stands(d)(x) ? 0.5 : 0));
          emit('hid', d, n.id, 2, [...CARRY, ...TILL],
            rand() < 0.5 ? `${g.n} ${st(n, g)} و${g.torn} بين الأربعة دول. أنهي واحد لازم الكابتن ينبّه منه؟` : `على الترابيزة ${g.n} ${st(n, g)}. أنهي ${d.drink ? 'مشروب' : 'طبق'} من دول ميتحطش قدام${g === HE ? 'ه' : 'ها'}؟`,
            d.q, calm.map((x) => x.q), `${because(d, n, true)}. الباقي مش مكتوب في مكوناته حاجة من دي${n.kind === 'cup' ? '' : `، وبرضه ${d.who} يأكد`}.`,
            `خلّي بالك، ${d.q} ${fih(d)} ${p.label}. ${n.kind === 'cup' ? 'أرشحلك حاجة تانية؟' : `أتأكدلك من ${d.who} على أي حاجة تانية تعجبك.`}`);

          // ───────────── Which ingredient is it ─────────────
          const parts = d.shown.map((x) => ({ x, f: factsIn(x) }));
          const guilty = parts.filter(({ x, f }) => n.facts.some((y) => f.has.has(y)) && !n.facts.some((y) => f.has.has(y) && EASY[y]?.test(x)));
          const clean = shuffle(parts.filter(({ x, f }) => !n.avoid.some((y) => f.has.has(y) || f.maybe.has(y)) && !BASIC.test(norm(x))), rand).concat(parts.filter(({ x }) => BASIC.test(norm(x))));
          if (guilty.length && clean.length >= 3) {
            const x = guilty[0].x, w = wordsIn(x).find((y) => n.facts.some((z) => y.has.includes(z)));
            const reason = proofsOf(d, n.facts).find((y) => y.label === w?.label)?.why;
            const ticket = rand() < 0.5;
            emit('prt', d, n.id, 2, ticket ? [...CARRY, ...makers(d)] : TALK, ticket ? `تيكت ${d.q} مكتوب عليه «${n.tag}». أنهي حاجة في ${d.word} توقّفه عشانها؟` : `${g.n} ${st(n, g)} و${g.eye} على ${d.q}. أنهي مكوّن فيه هو المشكلة؟`,
              x, clean.map((y) => y.x), `${reason ? `${reason}. ` : `${x} ${n.from}. `}${ticket ? 'وقّف الطبق وبلّغ الكابتن قبل ما يوصل.' : rule(n, rand)}`,
              ticket ? null : `${told(d, n)}. ثواني أسأل ${d.who}: ينفع يتعمل من غير كده ولا أرشحلك حاجة تانية.`);
          }

          // ───────────── A new waiter told the guest something wrong ─────────────
          if (n.kind !== 'cup') {
            const innocent = clean.filter(({ x }) => !BASIC.test(norm(x))).map(({ x }) => `يصلّحها بهدوء قبل ما الطلب ينزل، عشان ${fih(d)} ${x}`);
            emit('clm', d, n.id, 3, TALK, `زميل جديد قال ل${g.n} ${st(n, g)}: «${d.name} ${none(n, d)}». الكابتن سمعه. يعمل إيه؟`.replace(' للضيف', ' لضيف'),
              `يصلّحها بهدوء قبل ما الطلب ينزل، عشان ${fih(d)} ${p.label}`,
              [...shuffle(innocent, rand).slice(0, 2), ...shuffle([`يأكد كلام زميله، ${d.word} فعلًا ${n.none}`, 'يصلّحها لزميله على جنب بعد ما الطلب ينزل', 'يلوم زميله قدام الترابيزة عشان ميكررهاش', `يسيب الطلب ينزل، ويكتب عليه «من غير ${p.label}»`], rand)],
              `${because(d, n, true)}. المعلومة تتصلّح قبل ما الطلب ينزل، وزميله يتعلّم على جنب.`, `معلش، أوضّح حاجة مهمة: ${told(d, n)}. أرشحلك حاجة تانية؟`);
          }
        }
      }

      // ───────────── The one worth offering ─────────────
      if (isOk(d, n) && !d.minor) {
        const worse = closest(d, bad.get(n.id)!.filter((x) => stands(d)(x) && (n.kind !== 'diet' || hidden(x, n))), 3, rand, (x) => (hidden(x, n) ? 0.8 : 0));
        const tricky = worse.filter((x) => hidden(x, n)).length;
        if (worse.length === 3 && tricky >= (n.kind === 'cup' ? 1 : 2)) {
          emit('safe', d, n.id, tricky === 3 ? 3 : 2, [...TALK, ...TILL], `${g.n} ${st(n, g)} و${g.wants} ${wanted([d, ...worse])}. ${n.kind === 'cup' ? 'الكابتن يرشح إيه؟' : `أنهي واحد الكابتن يبدأ بيه ويأكده مع ${d.who}؟`}`,
            d.q, worse.map((x) => x.q), `${list(worse, n)}. ${rule(n, rand)}`, n.kind === 'cup' ? `عندنا ${d.q}، ${none(n, d)}. تحب تجرب؟` : `أقرب حاجة ليك ${d.q}. ثواني ${d.who} يأكدلي المكونات وأرجعلك.`);
        }
      }

      // ───────────── Not written, but often there: the right question to the kitchen ─────────────
      const may = n.kind !== 'cup' && !isBad(d, n) ? n.facts.flatMap((x) => (d.maybe[x] ?? []).filter((p) => p.ask && p.asks.includes(x)).map((p) => ({ ...p, fact: x })))[0] : undefined;
      if (may) {
        const ok = (p: Proof) => p.ask && !p.asks.some((x) => n.avoid.includes(x)) && (d.drink || p.asks.some((x) => x !== 'sugar' && x !== 'caffeine'));
        const asks = uniq(Object.values(d.maybe).flat().filter(ok).map((p) => p.ask));
        const swap = d.core.find((p) => p.split(' ').length <= 2 && !factsIn(p).has.has(may.fact) && !factsIn(p).maybe.has(may.fact) && the(p) !== the(may.label));
        const filler = d.drink ? ['المشروب ده بيتقدم في كوباية ولا ماج؟', 'المشروب ده بيطلع في كام دقيقة؟', 'المقاس ده قد إيه؟'] : ['الطبق ده بيطلع في كام دقيقة؟', 'الكمية دي تكفي كام فرد؟', 'الطبق ده متحضّر النهارده؟'];
        emit('unk', d, n.id, 3, TALK, `${g.n} ${st(n, g)}، و${g.asked} ${d.q}. أنهي سؤال ${d.drink ? 'للبار' : 'للشيف'} يكشف المشكلة المستخبية؟`, may.ask,
          [may.own ? 'ممكن تنزّلوا كمية أصغر؟' : `ممكن تقللوا ${the(may.label)} شوية؟`, ...shuffle([swap ? `ممكن نبدّل ${the(swap)} بحاجة تانية؟` : null, asks[0], filler[0]].filter((x): x is string => !!x), rand), ...shuffle(filler, rand)],
          `${may.why || `«${may.label}» ممكن يكون فيه ${FACT_AR[may.fact]}`}. ${may.why.startsWith('«') ? '' : 'والمنيو مش كاتب ده، '}${may.why.startsWith('«') ? 'اسأل' : 'فاسأل'} قبل ما الطلب ينزل.`,
          `قبل ما أنزّل الطلب، ثواني أسأل ${d.who}: ${may.ask}`);
        emit('ver', d, n.id, 3, makers(d), `الكابتن بيسألك: ${g.n} ${st(n, g)}، ينفع${g === HE ? 'ه' : 'ها'} ${d.q}؟ تتأكد من إيه قبل ما ترد؟`, may.ask,
          [...asks.slice(0, 2), ...shuffle(d.drink ? ['الكوباية دي لسه مغسولة؟', 'التلج جديد ولا من بدري؟', 'المشروب ده عليه تزيين إيه؟'] : ['الطبق ده متحضّر من إمتى؟', 'الكمية اللي في المحطة تكفي؟', 'الطبق ده بيطلع في كام دقيقة؟'], rand)],
          `${may.why || `«${may.label}» ممكن يكون فيه ${FACT_AR[may.fact]}`}. ردك بيوصل للضيف زي ما هو، فمفيش «غالبًا».`,
          `ثواني يا كابتن أتأكد وأرد عليك: ${may.ask}`);
      }
    }

    // ───────────── One dish, four guests ─────────────
    if (d.known) {
      const rand = dice(`who-${d.id}`);
      const mine = NEEDS.filter((n) => applies(d, n) && n.id !== 'shell');
      const oks = shuffle(mine.filter((n) => isOk(d, n)), rand), bads = shuffle(mine.filter((n) => isBad(d, n)), rand);
      const tricky = bads.filter((n) => hidden(d, n));
      const h = (n: Need) => `ضيف ${n.he}`;
      const inside = (ns: Need[]) => {
        const by = new Map<string, string[]>();
        ns.forEach((n) => { const p = proof(d, n), label = [...d.nameToks].every((k) => toks(p.label).has(k)) ? 'أساس الطبق نفسه' : p.label; by.set(label, [...(by.get(label) ?? []), n.kind === 'diet' ? n.from : FACT_AR[n.facts[0]]]); });
        return [...by].map(([label, tags]) => { const t = tags.filter((x) => norm(x) !== norm(label)); return t.length ? `${label} (${joinAnd(t)})` : label; });
      };
      if (tricky.length && bads.length >= 3) oks.filter((n) => n.id !== 'fish').slice(0, 2).forEach((n, k) => {
        const three = uniq([tricky[k % tricky.length], ...bads]).slice(0, 3);
        emit('fit', d, n.id, 3, [...TALK, ...TILL], `أنهي ضيف من دول ينفع الكابتن يبدأ معاه بـ${d.q}، ويأكد المكونات مع ${d.who}؟`, h(n), three.map(h),
          `${d.q} ${fih(d)} ${inside(three).join('، و')}. نفس ${d.word} ينفع لضيف ومينفعش لضيف تاني، فاسأل عن الحساسية قبل ما ترشّح.`, null);
      });
      if (oks.length >= 3) tricky.slice(0, 2).forEach((n, k) => emit('wrn', d, n.id, 2, [...TALK, ...TILL], `أنهي ضيف من دول لازم يتنبّه قبل ما يطلب ${d.q}؟`, h(n), shuffle(oks, dice(`wrn-${d.id}-${k}`)).slice(0, 3).map(h),
        `${because(d, n, true)}. ${rule(n, rand)}`, `قبل ما تطلب، ${told(d, n)}.`));
    }

    // ───────────── One table, two guests: which order has a problem? ─────────────
    if (d.known && !d.minor) (['first', 'second', 'both', 'none'] as const).forEach((mode, k) => {
      const rand = dice(`chk-${d.id}-${mode}`);
      const wants = (x: Dish, wrong: boolean) => shuffle(NEEDS.filter((n) => applies(x, n) && n.id !== 'shell' && (wrong ? isBad(x, n) && hidden(x, n) : isOk(x, n) && n.id !== 'fish' && bad.get(n.id)!.some((y) => y.course === x.course))), rand);
      const [n1] = wants(d, mode === 'first' || mode === 'both');
      if (!n1) return;
      const mate = shuffle(dishes.filter((x) => x.id !== d.id && x.known && !x.minor && x.drink === d.drink && (stands(d)(x) || (!d.drink && x.course !== 'breakfast' && d.course !== 'breakfast'))), rand)
        .map((x) => ({ x, n: wants(x, mode === 'second' || mode === 'both').find((n) => n.id !== n1.id) })).find((r) => r.n);
      if (!mate?.n) return;
      const e = mate.x, n2 = mate.n;
      const right = ['طلب الضيف', 'طلب الضيفة', 'الطلبين', 'ولا واحد، ويبلّغ المطبخ بالحالتين'];
      const fine = (x: Dish) => `${x.q} المكتوب في مكونات${x.fem ? 'ها' : 'ه'} مفيهوش مشكلة`;
      emit('chk', d, mode, 3, TALK, `على ترابيزة واحدة: ضيف ${n1.he} طلب ${d.q}، وضيفة ${n2.she} طلبت ${e.q}. أنهي طلب فيه مشكلة؟`, right[k], right,
        mode === 'none' ? `الاتنين المكتوب في مكوناتهم مفيهوش مشكلة. وبرضه الحالة تتكتب على الأوردر، والمطبخ يعرف بيها.` : `${mode === 'second' ? fine(d) : because(d, n1, true)}. و${mode === 'first' ? fine(e) : because(e, n2, true)}.`,
        mode === 'none' ? 'تمام، وهبلّغ المطبخ بالحالتين قبل ما الأكل يطلع.' : mode === 'both' ? `قبل ما أنزّل الطلب: ${d.q} ${fih(d)} ${proof(d, n1).label}، و${e.q} ${fih(e)} ${proof(e, n2).label}. أرشحلكم بديل لكل واحد؟`
          : mode === 'first' ? `قبل ما أنزّل الطلب: ${d.q} ${fih(d)} ${proof(d, n1).label}. أرشحلك حاجة تانية؟` : `قبل ما أنزّل الطلب: ${e.q} ${fih(e)} ${proof(e, n2).label}. أرشحلك حاجة تانية؟`);
      const stop = [d.q, e.q, 'الاتنين', 'ولا واحد، ويتعملوا بأدوات نضيفة'];
      if (!((k === 0 || k === 2) && plainSugar(n1, proof(d, n1))) && !((k === 1 || k === 2) && plainSugar(n2, proof(e, n2)))) emit('twt', d, mode, 3, makers(d), `قدامك تيكتين: ${d.q} عليه «${n1.tag}»، و${e.q} عليه «${n2.tag}». أنهي واحد توقفه وتبلّغ الكابتن؟`, stop[k], stop,
        mode === 'none' ? 'الاتنين المكتوب في مكوناتهم مفيهوش مشكلة. بس أداة واحدة وسخة تبوّظ ده، فابدأ بأدوات نضيفة.' : `${mode === 'second' ? fine(d) : because(d, n1, true)}. و${mode === 'first' ? fine(e) : because(e, n2, true)}.`,
        mode === 'none' ? 'الاتنين هيتعملوا بأدوات نضيفة لوحدهم. محتاج 3 دقايق زيادة.' : `يا كابتن، ${[...(mode === 'second' ? [] : [`${d.q} ${fih(d)} ${proof(d, n1).label}`]), ...(mode === 'first' ? [] : [`${e.q} ${fih(e)} ${proof(e, n2).label}`])].join('، و')}. راجع الضيف.`);
    });

    // ───────────── Two conditions at once ─────────────
    if (!d.minor) {
      const rand = dice(`mix-${d.id}`);
      const pairs = (d.drink ? [['caf', 'dairy'], ['caf', 'sug'], ['dairy', 'sug'], ['caf', 'nuts'], ['dairy', 'nuts']] : [['fast', 'nuts'], ['fast', 'gluten'], ['dairy', 'nuts'], ['gluten', 'dairy'], ['egg', 'dairy'], ['veg', 'nuts'], ['veg', 'gluten'], ['sesame', 'dairy'], ['fast', 'sesame'], ['gluten', 'nuts'], ['egg', 'gluten']])
        .map(([a, b]) => [need(a), need(b)] as const).filter(([a, b]) => isOk(d, a) && isOk(d, b));
      let made = 0;
      for (const [a, b] of shuffle(pairs, rand)) {
        if (made === 2) break;
        const from = (x: Need, y: Need, both: boolean) => closest(d, bad.get(x.id)!.filter((e) => stands(d)(e) && isBad(e, y) === both && (x.kind !== 'diet' || hidden(e, x))), 2, rand, (e) => (hidden(e, x) ? 0.7 : 0));
        const onlyA = from(a, b, false), onlyB = from(b, a, false), both = from(a, b, true);
        const three = uniq([onlyA[0], onlyB[0], both[0] ?? onlyA[1] ?? onlyB[1]].filter(Boolean));
        if (three.length < 3 || !onlyA.length || !onlyB.length) continue;
        const table = !d.drink && ['sweet', 'starter', 'salad', 'dough'].includes(d.course) && rand() < 0.6;
        const g = rand() < 0.5 ? HE : SHE;
        emit('mix', d, `${a.id}_${b.id}`, 3, TALK,
          table ? `اتنين هيتقاسموا ${wanted([d, ...three])}: واحد ${a.he}، وواحدة ${b.she}. أنهي واحد الكابتن يبدأ بيه ويأكده مع ${d.who}؟` : `${g.n} ${st(a, g)}، وكمان ${st(b, g)}، و${g.wants} ${wanted([d, ...three])}. الكابتن يبدأ بإيه ويأكده مع ${d.who}؟`,
          d.q, three.map((x) => x.q), `${three.map((x) => because(x, isBad(x, a) ? a : b)).join('، و')}. كل شرط بيشيل اختيارات، فابدأ باللي يعدّي من الاتنين.`,
          table ? `عشان إنتم الاتنين تاكلوا براحتكم، أرشحلكم ${d.q}، وهأكد مكوناته مع ${d.who} الأول.` : `${d.q} أقرب حاجة ليك. ثواني أتأكد من ${d.who} وأرجعلك.`);
        made++;
      }
    }

    // ───────────── It ran out ─────────────
    {
      const rand = dice(`out-${d.id}`);
      const WEAK = new Set(['لبن', 'رز', 'بطاطس', 'عيش', 'سلطه', 'عجينه', 'عجين', 'سكر', 'خضار', 'ميه', 'تلج', 'ثلج', 'فانيليا', 'كيك', 'بيتزا', 'فطير', 'فوم', 'كريمه', 'زبده', 'سمنه', 'دقيق', 'بيض', 'طماطم', 'ملح', 'زيت', 'شوربه', 'ليمون', 'موتزاريلا', 'قرفه', 'عسل', 'نعناع', 'فلفل', 'زيتون', 'اسبريسو', 'قهوه']);
      /** What both really have, the telling ones first. The name of the other one must not say it all. */
      const both = (b: Dish) => {
        const all = (x: Dish) => new Set([...x.toks, ...x.nameToks]);
        const inside = (p: string, x: Dish) => !BASIC.test(norm(p)) && [...toks(p)].every((k) => all(x).has(k)) && ![...b.nameToks].every((k) => toks(p).has(k));
        const power = (p: string) => ([...toks(p)].some((k) => !WEAK.has(k)) ? 0 : 1);
        const l = uniq([...d.shown.filter((p) => inside(p, b)), ...b.shown.filter((p) => inside(p, d))]).sort((x, y) => power(x) - power(y));
        const two = l.filter((p, i) => l.findIndex((q) => meets(toks(q), toks(p))) === i).slice(0, 2);
        return two.some((p) => !power(p)) && two.some((p) => !meets(toks(p), b.nameToks)) ? two : [];
      };
      /** If the pancakes ran out, the plate made of the same pancakes ran out too. */
      const made_of = (b: Dish) => b.shown.some((p) => { const t = [...toks(p)]; return t.length > 0 && t.length >= d.nameToks.size && [...d.nameToks].every((k) => t.includes(k)); });
      const b = closest(d, dishes.filter((x) => x.known && !x.minor && stands(d)(x) && !made_of(x) && both(x).length > 0), 1, () => 0, (x) => both(x).length * 0.3)[0];
      const same = b ? both(b) : [];
      if (b && same.length && !d.minor) {
        const far = closest(d, dishes.filter((x) => x.known && !x.minor && x.drink === d.drink && !stands(d)(x) && !common(d, x).length), 1, rand)[0];
        const lie = alien(d, b)[0] ?? alien(closest(d, dishes.filter((x) => x.item.categoryId === d.item.categoryId && x.id !== b.id), 1, rand)[0] ?? d, b)[0];
        emit('out', d, '', 1, [...TALK, ...TILL], `${rand() < 0.5 ? 'ضيف' : 'ضيفة'} على ترابيزة عاوز ${d.q}، و${d.drink ? 'البار' : 'المطبخ'} بلّغ إن${d.fem ? 'ها خلصت' : 'ه خلص'} النهارده. أنهي رد أحسن؟`.replace('ضيفة على ترابيزة عاوز', 'ضيفة على ترابيزة عاوزة'),
          `للأسف ${d.q} ${gone(d)} النهارده، بس عندنا ${b.q} و${fih(b)} ${joinAnd(same)} برضه`,
          [lie ? `للأسف ${d.q} ${gone(d)} النهارده، بس عندنا ${b.q} و${fih(b)} ${lie} برضه` : null, ...shuffle([
            `${d.q} ${gone(d)} للأسف. تحب تشوف حاجة تانية في المنيو؟`, `${d.q} ${d.fem ? 'هتتأخر' : 'هيتأخر'} شوية، ممكن تستنى معانا؟`, far ? `للأسف ${d.q} ${gone(d)}، بس عندنا ${far.q} ${far.fem ? 'مميزة جدًا وناس كتير بتطلبها' : 'مميز جدًا وناس كتير بيطلبوه'}` : null, `${d.q} ${gone(d)}، و${d.drink ? 'البار' : 'المطبخ'} لسه مبلّغنا دلوقتي حالًا`,
          ].filter((x): x is string => !!x), rand)],
          `${b.q} أقرب حاجة لـ${d.q}: الاتنين فيهم ${joinAnd(same)}. قول البديل في نفس الجملة، ومتوعدش بحاجة مش فيه.`, `للأسف ${d.q} ${gone(d)} النهارده. عندنا ${b.q}، ${fih(b)} ${joinAnd(same)} برضه، تحب تجرب؟`);
      }
      // …and the closest one is exactly what he can't have.
      let made = 0;
      for (const n of shuffle(NEEDS.filter((x) => applies(d, x) && isOk(d, x)), rand)) {
        if (made === 2 || d.minor) break;
        const ok = closest(d, clear.get(n.id)!.filter((x) => stands(d)(x) && !x.minor && !made_of(x)), 1, rand)[0];
        const worse = closest(d, bad.get(n.id)!.filter((x) => stands(d)(x) && (n.kind !== 'diet' || hidden(x, n))), 3, rand, (x) => (hidden(x, n) ? 0.6 : 0));
        if (!ok || worse.length < 3 || worse.filter((x) => hidden(x, n)).length < (n.kind === 'cup' ? 1 : 2)) continue;
        const g = rand() < 0.5 ? HE : SHE;
        emit('alt', d, n.id, 3, TALK, `${g.n} ${st(n, g)} ${g.asked} ${d.q}، وطلع${d.fem ? 'ت خلصت' : ' خلص'}. أنهي بديل ينفع${n.kind === 'cup' ? '' : ` بعد تأكيد ${d.who}`}؟`, ok.q, worse.map((x) => x.q),
          `${list(worse, n)}. البديل بيتراجع على حالة الضيف، مش على الشبه بس.`, `${d.q} ${gone(d)} النهارده للأسف. ${n.kind === 'cup' ? `عندنا ${ok.q}، مناسب ليك برضه.` : `ثواني أتأكدلك من ${d.who} على ${ok.q} وأرجعلك.`}`);
        made++;
      }
    }

    // ───────────── What is it? What is the difference? ─────────────
    {
      const rand = dice(`dsc-${d.id}`);
      const g = rand() < 0.5 ? HE : SHE;
      const kin = dishes.filter((x) => x.id !== d.id && x.drink === d.drink && x.core.length > 0 && common(d, x).length > 0 && stands(d)(x));
      const own = kin.filter((x) => x.item.categoryId === d.item.categoryId);
      const around = closest(d, own.length >= 4 ? own : kin, 9, rand);
      const tasty = (p: string) => !/دقيق|زبده|سمنه|شوربه|^زيت|عجينه|فوم|تلج|ثلج|ميه|مياه|ماء|خل$|تتبيله|^لبن|^حليب|^سكر|بودر|خميره|بهارات|فلفر|فليفر|سيرب|فانيليا$|نكهه/.test(norm(p));
      /** In how many dishes it is: «شيدر» says more about a pizza than «صوص طماطم». */
      const rare = (p: string) => Math.min(...[...toks(p)].map((k) => count.get(`${d.drink}${k}`) ?? 1));
      const byRare = (l: string[]) => l.map((p, i) => ({ p, i, r: rare(p) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.p);
      /** What can be seen on the plate at the pass. */
      const seenOn = (p: string) => d.drink || !/لبن|حليب|سمنه|زبده|دقيق|سكر|زيت|شوربه|مرقه|بهارات|تتبيله|فانيليا|خميره|ميه|مياه|^كريمه|خل$/.test(norm(p));
      /** Believable but false about this dish: what its neighbours have. */
      const pool = uniq(shuffle(uniq(around.flatMap((x) => alien(x, d))), rand)).filter((p, i, all) => all.findIndex((q) => meets(toks(q), toks(p))) === i);
      if (d.shown.length >= 3 && d.core.length >= 2 && pool.length >= 3) {
        const four = uniq([...d.core, ...d.shown]).slice(0, 4).sort((a, b) => d.shown.indexOf(a) - d.shown.indexOf(b));
        const at = shuffle(four.map((_, i) => i).filter((i) => d.core.includes(four[i])), rand);
        const wrong = [0, 1, 2].map((k) => joinAnd(four.map((p, i) => (i === at[k % at.length] ? pool[k] : p))));
        emit('dsc', d, '', 2, [...TALK, ...TILL], rand() < 0.5 ? `${g.n} ${g.q}: «${d.name} ${fih(d)} إيه؟» أنهي إجابة مظبوطة؟` : `${g.n} ${g.first}، و${g.q} عن ${d.q}. الكابتن يقول إيه؟`, `${fih(d)} ${joinAnd(four)}`, wrong.map((w) => `${fih(d)} ${w}`),
          `${d.q}: ${d.shown.join('، ')}. مكوّن واحد غلط في الكلام ممكن يرجّع ${d.word}.`, `${d.q} ${fih(d)} ${joinAnd(four)}. تحب تجرب؟`);
      }

      // ───────────── At the station: what is missing, and what doesn't belong ─────────────
      if (d.shown.length >= 3 && d.core.length >= 1 && pool.length >= 1 && !d.minor) {
        const lead = d.core[Math.floor(rand() * Math.min(3, d.core.length))];
        const rest = d.shown.filter((p) => p !== lead && !meets(toks(p), toks(lead)));
        if (rest.length >= 2 && pool.length >= 3) emit('ned', d, '', 1, makers(d), `هتعمل ${d.q}، وقدامك ${joinAnd(rest.slice(0, 4))}. ناقصك إيه؟`, lead, pool.slice(0, 3),
          `${d.q}: ${d.shown.join('، ')}. راجع الخامات قبل ما تبدأ، عشان متقفش في النص.`, null);
        const three = uniq([...d.core, ...d.shown.filter((p) => !BASIC.test(norm(p)))]).slice(0, 3);
        const extra = pool[pool.length - 1];
        if (three.length === 3) emit('odd', d, '', 1, makers(d), `زميلك الجديد بيجهّز ${d.q}، وحط قدامه ${joinAnd(shuffle([...three, extra], rand))}. أنهي حاجة ملهاش مكان هنا؟`, extra, three,
          `${d.q}: ${d.shown.join('، ')}. حاجة زيادة بتغيّر الطعم، وممكن تتعب ضيف عنده حساسية.`, `${the(extra)} مش في ${d.q}. راجع الوصفة قبل ما تبدأ.`);
      }

      const telling = (p: string) => tasty(p) && !/^(?:جزر|كمون|كرفس|شبت|خس|كزبر|بقدونس|ورق لور|حبهان|حب هان|قرنفل|لومي|صودا)/.test(norm(p));
      const partners = closest(d, dishes.filter((x) => x.item.categoryId === d.item.categoryId && x.core.length > 0 && (common(d, x).length > 0 || x.sides.some((s) => d.sides.includes(s)))), 2, rand);
      for (const x of partners) {
        const a1 = byRare(alien(d, x).filter(telling))[0], b1 = byRare(alien(x, d).filter(telling))[0];
        const c = pool.filter((p) => a1 && b1 && !meets(toks(p), toks(a1)) && !meets(toks(p), toks(b1)) && !meets(toks(p), x.toks) && !meets(toks(p), x.nameToks));
        const pair = [d.id, x.id].sort().join('+');
        if (!a1 || !b1 || c.length < 1 || ids.has(`cmp:${pair}`)) continue;
        ids.add(`cmp:${pair}`);
        const say = (p: string, q: string) => `${d.q} ${fih(d)} ${p}، و${x.q} ${fih(x)} ${q}`;
        emit('cmp', d, x.id, 2, [...TALK, ...TILL], `${g.n} ${g.torn} بين ${d.q} و${x.q}، و${g.q}: «إيه الفرق؟» أنهي رد صح؟`, say(a1, b1), [say(b1, a1), say(c[0], b1), say(a1, c[1] ?? c[0])],
          `${d.q}: ${d.shown.slice(0, 4).join('، ')}. و${x.q}: ${x.shown.slice(0, 4).join('، ')}.`, `لو بتحب ${a1} يبقى ${d.q}، ولو ${b1} يبقى ${x.q}.`);
      }

      const marks = [...byRare(d.core.filter(tasty)), ...byRare(d.core.filter((p) => !tasty(p)))];
      const m1 = marks[0], m2 = marks.find((p) => !meets(toks(p), toks(m1)));
      if (m1 && m2) {
        const lacks = (x: Dish) => x.known && !meets(toks(m1), new Set([...x.toks, ...x.nameToks, ...toks(x.item.descAr ?? '')]));
        const others = closest(d, dishes.filter((x) => x.drink === d.drink && lacks(x) && stands(d)(x) && x.shown.length >= 2), 3, rand);
        if (!d.minor && tasty(m2)) emit('crv', d, '', 1, [...TALK, ...TILL], `${g.n} ${g.self} في حاجة فيها ${m1} و${m2}. الكابتن يرشح إيه؟`, d.q, others.map((x) => x.q), `${d.q} ${fih(d)} ${joinAnd(uniq([m1, m2, ...d.shown]).slice(0, 4))}.`, `عندنا ${d.q}، ${fih(d)} ${joinAnd(uniq([m1, m2, ...d.shown]).slice(0, 3))}. تحب تجرب؟`);

        // ───────────── The station ran out of something: what stops, and what still goes ─────────────
        const line = d.drink ? 'البار' : 'المحطة';
        if (!d.minor && !UNSURE.test(norm(m1)) && !/اومليت|عجه/.test(norm(m1))) emit('stp', d, '', 2, makers(d), `${d.drink ? 'البار' : 'المطبخ'} خلص منه ${the(m1)}. أنهي طلب لازم يقف وتبلّغ الصالة بيه؟`, d.q, others.map((x) => x.q),
          `${d.q} ${fih(d)} ${m1}. لما الصالة تعرف بدري، الكابتن بيرشّح غيره بدل ما يرجع يعتذر.`, `يا جماعة، خلص عندنا ${the(m1)}. ${d.q} ${d.fem ? 'واقفة' : 'واقف'} لحد ما أبلّغكم.`);
        const has = (p: string) => (x: Dish) => x.id !== d.id && x.drink === d.drink && x.known && !x.minor && [...toks(p)].every((k) => x.toks.has(k)) && !meets(toks(p), x.nameToks);
        const lost = shuffle(uniq(around.flatMap((x) => alien(x, d))).filter((p) => tasty(p) && toks(p).size > 0 && dishes.filter(has(p)).length >= 3), rand)[0];
        if (lost && !d.minor && d.known) emit('run', d, '', 3, makers(d), `${line} مفيهاش ${lost} لحد بكرة. أنهي طلب من دول لسه ينفع يطلع؟`.replace('البار مفيهاش', 'البار مفيهوش'), d.q, closest(d, dishes.filter(has(lost)), 3, rand).map((x) => x.q),
          `الباقي كله داخل فيه ${lost}. و${d.q}: ${d.shown.slice(0, 5).join('، ')}.`, `مفيش ${lost} النهارده، بس ${d.q} ${d.fem ? 'شغالة' : 'شغال'} عادي.`);

        // ───────────── On the pass ─────────────
        const seen = uniq([...marks, ...d.shown.filter((p) => !meets(toks(p), d.nameToks) && !BASIC.test(norm(p)))]).filter(seenOn).slice(0, 4);
        const place = d.drink ? 'البار طلّع مشروب فيه' : 'على الباص طبق فيه', from = d.drink ? 'البار' : 'المطبخ';
        if (seen.length >= 3 && seen.includes(m1)) emit('pas', d, '', 1, [...CARRY, ...makers(d)], `${place} ${joinAnd(seen)}. ده أنهي طلب؟`, d.q, others.map((x) => x.q), `ده ${d.q}: ${d.shown.join('، ')}. لما تعرف ${d.drink ? 'المشروب فيه إيه' : 'الطبق من شكله'} مش هتسأل الضيوف «مين طالب ده؟».`, null);
        const [o, z] = others;
        const at = `ترابيزة ${2 + Math.floor(rand() * 17)}`;
        if (o && z && seen.length >= 2 && seen.includes(m1)) {
          const see = joinAnd(seen.slice(0, 3)), wait = (x: Dish, y: Dish) => `توقّفه وتراجع التيكت، ده ${x.q} مش ${y.q}`;
          emit('plt', d, 'no', 2, CARRY, `تيكت ${at}: ${o.q}. واللي طالع من ${from} فيه ${see}. تعمل إيه؟`, wait(d, o), [`توصّله على طول، ده ${o.q} زي التيكت`, wait(z, o), 'توصّله وتسأل الضيف: ده طلبك؟'],
            `${joinAnd(seen.slice(0, 2))} موجودين في ${d.q}، مش في ${o.q}. الغلطة اللي بتتلحق على الباص مبيشوفهاش الضيف.`, null);
          emit('plt', d, 'ok', 2, CARRY, `تيكت ${at}: ${d.q}. واللي طالع من ${from} فيه ${see}. تعمل إيه؟`, `توصّله على طول، ده ${d.q} زي التيكت`, [wait(o, d), wait(z, d), 'توصّله وتسأل الضيف: ده طلبك؟'],
            `${d.q} فعلًا ${fih(d)} ${see}. لما تبقى واثق، الأكل بيوصل سخن من غير وقفة وسؤال.`, null);
          const hold = (x: Dish) => `توقّفه، ده ${x.q}`, go = (x: Dish) => `تطلّعه، ده ${x.q} زي التيكت`, shrug = 'تطلّعه، والكابتن يراجعه مع الضيف';
          emit('chp', d, 'no', 2, makers(d), `تيكت ${at}: ${o.q}. واللي زميلك حطه على الباص فيه ${see}. تعمل إيه؟`, hold(d), [go(o), hold(z), shrug],
            `${joinAnd(seen.slice(0, 2))} موجودين في ${d.q}، مش في ${o.q}. الغلطة على الباص بتاخد ثانية، وعلى الترابيزة بتاخد ضيف.`, `ثواني، ده ${d.q}. ${at} طالبة ${o.q}.`);
          emit('chp', d, 'ok', 2, makers(d), `تيكت ${at}: ${d.q}. واللي زميلك حطه على الباص فيه ${see}. تعمل إيه؟`, go(d), [hold(o), hold(z), shrug],
            `${d.q} فعلًا ${fih(d)} ${see}. اللي حافظ الوصفات بيراجع بعينه، والأكل ميبردش.`, null);
        }
      }
    }

    // ───────────── «من غير…» ─────────────
    {
      const TOP: Partial<Record<Course, RegExp>> = { dough: /زيتون|مشروم|فلفل|بصل|ذره|طماطم|ريحان|جرجير|خس|خيار/, hot: /ويبد|قرفه|مارشميلو/, cold: /ويبد|قرفه|مارشميلو|نعناع/, breakfast: /عسل|بطاطس|طعميه|فلافل|جبنه|زيتون|مخلل/, sweet: /ويبد|ايس كريم|مكسرات|فستق|لوز|سكر بودره/, main: /مشروم|فلفل|زيتون|خضار|بطاطس|مخلل|سلطه/, salad: /زيتون|جبنه|خيار|كروتون|رمان/, soup: /كروتون|عيش|ليمون/ };
      /** What guests really ask to leave out although the dish is built on it. */
      const BASE = /كريمه|زبده|سمنه|طحينه|^لبن|^حليب|دقيق|ماسكاربوني|ايس كريم|قشطه|صوص|تتبيله/;
      const loose = (p: string) => !!TOP[d.course]?.test(norm(p)) && !/صوص|كريمه|شوربه|عجين/.test(norm(p)) && p.split(' ').length <= 3 && !meets(toks(p), d.nameToks);
      // A platter of many things stands without any one of them.
      const platter = d.shown.length >= 7;
      const top = platter ? d.shown.find((p) => !BASIC.test(norm(p)) && p.split(' ').length <= 3 && !meets(toks(p), d.nameToks)) : d.shown.find((p) => loose(p));
      const base = platter ? undefined : d.shown.find((p) => BASE.test(norm(p)) && !(d.course === 'main' && /صوص/.test(norm(p))) && !loose(p) && p.split(' ').length <= 3 && !meets(toks(p), d.nameToks) && !sideOf(p));
      ([['top', top], ['base', base]] as const).forEach(([kind, p]) => {
        if (!p || d.minor) return;
        const rand = dice(`rem-${kind}-${d.id}`);
        const g = rand() < 0.5 ? HE : SHE;
        const x = closest(d, dishes.filter((y) => y.known && !y.minor && stands(d)(y) && !meets(toks(p), new Set([...y.toks, ...y.nameToks]))), 1, rand)[0];
        if (!x) return;
        const yes = `ينفع، ${d.word} يكمل من غير كده: يكتبها على الأوردر ويأكدها وهو بيكرر الطلب`, no = `مينفعش، دي من أساس ${d.word}: ${g.tell} بصراحة ويعرض ${g.on} ${x.q}`;
        emit('rem', d, kind, 2, TALK, `${g.n} ${g.said}: «${g.wants} ${d.name}، بس من غير ${p}». الكابتن يتصرف إزاي؟`, kind === 'top' ? yes : no,
          [kind === 'top' ? no : yes, `ينفع: ينزّل الطلب عادي، ويشيلها بنفسه قبل ما ${d.word} يوصل`, `مينفعش: ${g.tell} إن ${d.word} بييجي كده ومفيش تعديل`],
          kind === 'top' ? `دي حاجة لوحدها في ${d.word}، وسهل متتحطش لو مكتوبة على الأوردر. الكلام الشفوي بيضيع في الزحمة.` : `${the(p)} من أساس ${d.q}، ومن غير كده هيطلع حاجة تانية. لو وعدت بحاجة مش هتحصل، ${d.word} هيرجع.`,
          kind === 'top' ? `تمام، ${d.q} من غير ${p}. تحب نعدّل حاجة تانية؟` : `للأسف دي من أساس ${d.word} ومينفعش يتعمل من غير كده. تحب ${x.q} بدال${d.fem ? 'ها' : 'ه'}؟`);
        const can = `ينفع، متتحطش من الأول، وتعلّم ${d.word} عشان ميتلخبطش`, cant = `مينفعش، دي من أساس ${d.word}: تقول للكابتن قبل ما تبدأ`;
        emit('mod', d, kind, 2, makers(d), `نزلك تيكت ${d.q} «من غير ${p}». تعمل إيه؟`, kind === 'top' ? can : cant,
          [kind === 'top' ? cant : can, kind === 'top' ? `تعمله عادي، وتشيل ${the(p)} في الآخر قبل ما يطلع` : `تعمله بأي حاجة قريبة بدال ${the(p)} من غير ما تقول`, `تعمله عادي، وتقول للكابتن إن ${d.word} بييجي كده`],
          kind === 'top' ? `دي حاجة لوحدها في ${d.word}. ولو كانت عشان حساسية، اللي بيتشال في الآخر بيسيب أثره.` : `${the(p)} من أساس ${d.q}، ومن غير كده هيطلع حاجة تانية والضيف هيرجّعه.`,
          kind === 'top' ? `${d.q} من غير ${p}، جاهز. يا كابتن، ده ذوق ولا حساسية؟` : `يا كابتن، ${the(p)} من أساس ${d.q}. اسأل الضيف ياخد حاجة تانية.`);
      });
    }

    // ───────────── Something beside it ─────────────
    if (!d.drink && ['main', 'dough', 'breakfast'].includes(d.course) && d.sides.length >= 2) {
      const rand = dice(`sid-${d.id}`);
      const fresh = shuffle(dishes.filter((x) => (x.course === 'salad' || x.course === 'starter') && x.item.price > 0 && x.item.price < Math.max(150, d.item.price * 0.4) && !sideOf(x.name) && !meets(x.nameToks, d.toks) && !meets(x.toks, d.toks)), rand);
      const big = closest(d, dishes.filter((x) => x.course === 'main' && x.item.price >= d.item.price * 0.7), 1, rand)[0];
      fresh.slice(0, 2).forEach((s, i) => emit('sid', d, String(i), 2, [...TALK, ...TILL], i ? `ترابيزة طلبت ${d.q} وعاوزة حاجة جنب${d.fem ? 'ها' : 'ه'}. أنهي اقتراح يبيّن إن الكابتن عارف الطبق؟` : `ضيف طلب ${d.q} وسأل: «آخد إيه جنب${d.fem ? 'ها' : 'ه'}؟» أنهي اقتراح في محله؟`,
        s.q, [...shuffle(d.sides, rand).slice(0, 3).map((x) => `«${x}»`), big ? `${big.q}` : null], `${d.q} ${d.fem ? 'نازلة ومعاها' : 'نازل ومعاه'} ${joinAnd(d.sides.slice(0, 4))}. لو اقترحتهم، الضيف هيدفع في حاجة قدامه أصلًا.${d.sides.length < 3 && big ? ` و${big.q} طبق رئيسي تاني، مش حاجة جنب${d.fem ? 'ها' : 'ه'}.` : ''}`,
        `${d.q} ${d.fem ? 'نازلة ومعاها' : 'نازل ومعاه'} ${joinAnd(d.sides.slice(0, 2))}. ${s.q} ${s.fem ? 'هتكمّل' : 'هيكمّل'} الأكلة حلو.`));
    }

    // ───────────── What is missing in the order ─────────────
    {
      const rand = dice(`ask-${d.id}`);
      const options = (x: Dish) => (x.item.choices ?? []).map((c) => c.options.map((o) => o.ar)).filter((o) => o.length >= 2);
      const line = (o: string[]) => `${o.slice(0, 3).join(' ولا ')}${o.length > 3 ? ' ولا غيرهم' : ''}؟`;
      const opts = options(d), nm = norm(`${d.name} ${d.item.nameEn}`);
      const coffee = /قهوه تركي|turkish coffee/.test(nm), grill = /ستيك|steak|تندرلوين|انتركوت|فيليه|ريش|ضلع|ضلوع|chops|tenderloin/.test(nm);
      const mine = coffee ? 'سادة ولا مظبوط ولا زيادة؟' : opts[0] ? line(opts[0]) : /ستيك|steak|تندرلوين|انتركوت/.test(nm) ? 'تحب درجة السوا إيه؟' : null;
      if (mine && !(opts[0] && opts[0].filter((o) => meets(toks(o), d.nameToks)).length >= 2)) {
        const pool = uniq([...shuffle(dishes.filter((x) => x.id !== d.id && x.course === d.course).flatMap((x) => options(x).map(line)), rand), ...(d.drink ? ['سنجل ولا دوبل؟', 'سخن ولا ساقع؟', 'سادة ولا مظبوط ولا زيادة؟'] : d.course === 'sweet' ? ['مع قهوة ولا شاي؟', 'معلقة واحدة ولا اتنين؟', 'دافي ولا ساقع؟'] : ['صوص أحمر ولا وايت صوص؟', 'حرّاق ولا عادي؟', 'تحب درجة السوا إيه؟'])])
          .filter((x) => !meets(toks(x), toks(mine)) && !(grill && x.includes('السوا')) && !(coffee && /سنجل|سخن/.test(x)));
        emit('ask', d, '', 1, [...TALK, ...TILL], `ضيف طلب ${d.q}. قبل ما الكابتن ينزّل الطلب، ناقص يسأله على إيه؟`, mine, ['ولا حاجة، الطلب كده كامل', ...pool], `${d.q} مينفعش ${d.fem ? 'تنزل' : 'ينزل'} من غير الاختيار ده. لو الأوردر نزل ناقص، ${d.who} هيقف ويسأل، والضيف هيستنى.`, `${d.q}: ${mine}`);
      }
      if (opts[0]) for (const n of NEEDS.filter((x) => x.kind === 'allergy')) {
        if (isBad(d, n)) continue;
        const o = opts[0].map((name) => { const f = factsIn(name); return { name, f: n.facts.some((x) => f.has.has(x)) ? 'has' : n.avoid.some((x) => f.maybe.has(x)) ? 'maybe' : 'none', why: wordsIn(name).flatMap((w) => n.facts.filter((x) => w.has.includes(x)).map((x) => reasonOf(w, x))).find(Boolean) }; });
        const wrong = o.filter((x) => x.f === 'has'), ok = o.filter((x) => x.f === 'none');
        const g = rand() < 0.5 ? HE : SHE;
        const reason = (x: typeof o[number]) => (x.why ? x.why : meets(toks(x.name), toks(n.tag)) ? `${the(plain(x.name))} هي الحساسية نفسها` : `${x.name} ${n.from}`);
        if (wrong.length >= 2 && ok.length) emit('opt', d, n.id, 2, TALK, `${g.n} ${st(n, g)}، و${g.asked} ${d.q}. أنهي اختيار الكابتن يقترحه ويأكده مع ${d.who}؟`, ok[0].name, wrong.map((x) => x.name), `${wrong.map(reason).join('، و')}. ${rule(n, rand)}`, `مع ${d.q} أرشحلك ${ok[0].name}. ثواني أتأكد من ${d.who} وأرجعلك.`, 2);
        else if (wrong.length === 1 && ok.length >= 2) emit('opt', d, n.id, 2, TALK, `${g.n} ${st(n, g)}، و${g.asked} ${d.q}. أنهي اختيار لازم الكابتن ينبّه منه؟`, wrong[0].name, ok.map((x) => x.name), `${reason(wrong[0])}. ${rule(n, rand)}`, `بلاش ${wrong[0].name} عشان الحساسية. تحب ${ok[0].name}؟`, 2);
      }
      if (d.item.serves === 2) ([[3, 'واحدة، ومعاها طبق لفرد كمان', 'واحدة'], [4, 'اتنين، ويوضّح إن الواحدة بتكفي فردين', 'اتنين'], [6, 'تلاتة، ويوضّح إن الواحدة بتكفي فردين', 'تلاتة']] as const).forEach(([k, right, n]) =>
        emit('qty', d, String(k), 2, [...TALK, ...TILL], `ترابيزة ${k} أفراد عاوزين ${d.q}، والمنيو كاتب إن الواحدة بتكفي فردين. الكابتن يقترح إيه؟`, right, ['واحدة بس، ولو جاعوا يطلبوا تاني', `${k}، واحدة لكل ضيف عشان محدش يزعل`, 'يسيبهم يقرروا من غير ما يقول الكمية'],
          'الكمية الصح من الأول: محدش يقوم جعان، ومحدش يدفع في أكل هيترمي.', `${d.q} الواحدة بتكفي فردين. ليكم إنتم ${k}، أرشحلكم ${n}${k === 3 ? ' ومعاها طبق لفرد' : ''}.`));
    }

    // ───────────── What comes first ─────────────
    if (d.course === 'main' && d.name.length <= 26) {
      const rand = dice(`seq-${d.id}`);
      const one = (c: Course[]) => shuffle(dishes.filter((x) => c.includes(x.course) && !x.minor && x.name.length <= 20 && x.known), rand)[0];
      const first = one(['soup', 'starter', 'salad']), sweet = one(['sweet']), cup = rand() < 0.5 ? one(['hot']) : one(['cold']);
      if (first && sweet && cup) {
        const row = (...a: Dish[]) => a.map((x) => x.name).join('، بعدها ');
        const cold = cup.course === 'cold', ok = cold ? [cup, first, d, sweet] : [first, d, sweet, cup];
        emit('seq', d, '', 1, CARRY, `ترابيزة طلبت مرة واحدة: ${shuffle([d, first, sweet, cup], rand).map((x) => x.name).join('، ')}. ينزلوا بأنهي ترتيب؟`, row(...ok),
          [row(d, first, cup, sweet), cold ? row(first, d, sweet, cup) : row(cup, first, d, sweet), 'كلهم مرة واحدة أول ما يجهزوا'],
          cold ? 'المشروب الساقع الأول عشان الضيف ميستناش وإيده فاضية، وبعده الخفيف، والرئيسي، والحلو في الآخر.' : 'الخفيف بيفتح النفس، وبعده الرئيسي، والحلو، والمشروب السخن بيقفل القعدة.', null);
      }
    }
  }
  return out;
}
