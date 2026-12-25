/**
 * The employees' assistant. It costs nothing: no AI service is called. It answers only from what the
 * site already knows — the official 2026 menu, the academy lessons, the job descriptions, the site's
 * pages, and the employee's OWN results — and says so plainly when it doesn't know.
 * It never talks about colleagues, and never guesses ingredients or allergens.
 */
import { normalizeArabic } from './arabic';
import { SUPPORT } from './support';
import { DAILY_LENGTH_AR } from './daily';
import { priceText } from './menuInsights';
import { MENU_ITEMS, MENU_CATEGORIES, MENU_SOURCE, categoryById, isPrintedMenu, type MenuItem } from './data/menu2026';
import { DEFAULT_BILLING_POLICY, type BillingPolicy } from './billing';
import { LEARNING_PATHS, type Block } from './academy';
import { JOB_DESCRIPTIONS } from './roles';
import { knowledgeRows, topicById, type KnowledgeQuestion } from './data/knowledgeBank';

export interface StaffLink { to: string; label: string }
export interface StaffReply { text: string; links: StaffLink[] }
export interface MenuOverrideLite { allergens?: string[] | null; allergensVerified?: boolean; ingredientsNoteAr?: string | null; servingInfoAr?: string | null; available?: boolean }
export interface StaffHelperCtx {
  firstName: string;
  positionId?: string | null;
  /** This month's KPI, if computed. */
  kpi?: { total: number; gradeAr: string; components: { labelAr: string; earnedPoints: number | null; maxPoints: number }[] } | null;
  /** This month's daily training. */
  daily?: { days: number; correct: number; total: number } | null;
  trainedToday?: boolean | null;
  /** Menu items the employee keeps missing in the flashcards. */
  weakItemIds?: string[];
  overrides?: Record<string, MenuOverrideLite>;
  /** Expected pay this month (when the restaurant uses the pay page). */
  pay?: { total: number; kpiBonusEarned: number; kpiBonusMax: number; nextTier?: { atScore: number; gradeAr: string; extra: number } | null } | null;
  /** This week's mission: best score (null = not done yet). */
  missionBest?: number | null;
  /** Service, tax and show fee of his branch, as the management set them. */
  billing?: Partial<Pick<BillingPolicy, 'serviceRatePercent' | 'taxRatePercent' | 'showFeePerPerson'>> | null;
}

/** What is added to the prices: the note printed on the printed menu, else what the management set for this branch. */
function addedToPrices(ctx: StaffHelperCtx): string {
  if (isPrintedMenu()) return MENU_SOURCE.billingNoteAr;
  const { serviceRatePercent: service, taxRatePercent: tax } = { ...DEFAULT_BILLING_POLICY, ...ctx.billing };
  const parts = [service > 0 ? `${service}% خدمة` : '', tax > 0 ? `${tax}% ضريبة` : ''].filter(Boolean);
  return parts.length ? `يضاف ${parts.join(' و ')}` : 'مفيش خدمة ولا ضريبة بتتضاف على الأسعار';
}
const showFeeLine = (ctx: StaffHelperCtx): string =>
  isPrintedMenu() ? ` ${MENU_SOURCE.showFeeNoteAr}. قيمة رسوم الحفلة اسأل عنها المشرف.`
    : ctx.billing?.showFeePerPerson ? ` ورسوم الحفلة ${ctx.billing.showFeePerPerson} ج.م لكل فرد.` : '';

const n = normalizeArabic;
const has = (q: string, ...words: string[]) => words.some((w) => q.includes(n(w)));
/** Words that say nothing about WHICH item / lesson is meant. */
const STOP = new Set(['ايه', 'اي', 'اللي', 'الي', 'في', 'فيه', 'من', 'علي', 'على', 'عن', 'هو', 'هي', 'ده', 'دي', 'دا', 'كام', 'بكام', 'سعر', 'ثمن', 'هل', 'لو', 'ازاي', 'ازاى', 'يعني', 'عايز', 'عاوز', 'اعرف', 'قولي', 'قول', 'لي', 'ليا', 'بتاع', 'بتاعه', 'بتاعت', 'الفرق', 'بين', 'و', 'او', 'مع', 'كده', 'طيب', 'لو سمحت', 'اشرح', 'اشرحلي', 'اشرحي', 'عن', 'يا', 'انا', 'احنا', 'بيتعمل', 'مكونات', 'مكوناته', 'فيها', 'معمول', 'معموله', 'الصنف', 'صنف', 'طبق', 'الطبق', 'الضيف', 'اسال', 'اسأل', 'لازم', 'نوع', 'انواع', 'كل', 'المنيو', 'منيو', 'حساسيه', 'جنيه', 'ج', 'م', 'يكفي', 'كام', 'فرد', 'اشخاص', 'ممكن', 'محتاج', 'بيقدم', 'بيتقدم', 'مين', 'مش']);
const SYN: Record<string, string> = { عصير: 'عصاير', عصاير: 'عصاير', عصائر: 'عصاير', حلويات: 'حلو', حلو: 'حلو', قهوه: 'قهوه', شوربه: 'شوربه', سلطه: 'سلطات', فطير: 'فطير', فطيره: 'فطير', مشروب: 'مشروبات', مشروبات: 'مشروبات', مشويات: 'شوايات', مشاوي: 'شوايات', شوايه: 'شوايات', جريل: 'شوايات', طاجن: 'طواجن', طواجن: 'طواجن', مقبلات: 'مقبلات', بيض: 'بيض', فطار: 'فطار', افطار: 'فطار' };
const ALLERGY_WORDS = ['حساسيه', 'جلوتين', 'مكسرات', 'لاكتوز', 'البان', 'سمسم', 'فول سوداني', 'قمح', 'بيض', 'سمك', 'جمبري'];
/** Guest-handling topics that are taught in a lesson but asked about in everyday words. */
const TOPICS: { keys: string[]; lesson: string }[] = [
  { keys: ['زعلان', 'زعلانه', 'شكوي', 'بيشتكي', 'اشتكي', 'متضايق', 'غضبان', 'متعصب', 'مشكله مع ضيف', 'اعتذر للضيف'], lesson: 'last_method' },
  { keys: ['ضيف صعب', 'شخصيات', 'نوع الضيف', 'ضيف مستعجل', 'ضيف متردد'], lesson: 'personalities' },
  { keys: ['ابيع', 'البيع', 'بيع اضافي', 'ازود الفاتوره', 'اقترح علي الضيف', 'upsell'], lesson: 'sales_scripts' },
  { keys: ['خطوات الخدمه', 'الخطوات الخمس', '15 خطوه', 'خمستاشر'], lesson: 'fifteen_steps' },
  { keys: ['اغسل ايدي', 'غسيل الايدي', 'النظافه الشخصيه', 'نظافتي'], lesson: 'personal_hygiene' },
  { keys: ['اجلس', 'الاجلاس', 'مين ياخد الاول', 'اولويه'], lesson: 'seating_priority' },
  { keys: ['التوقيت', 'المده', 'امتي اقدم', 'وقت التقديم'], lesson: 'service_timing' },
];

function tokens(q: string): string[] {
  return n(q).replace(/[؟?!.,،:؛"'()«»\-–]/g, ' ').split(' ')
    .map((t) => (t.length > 3 && t.startsWith('ال') ? t.slice(2) : t))
    .map((t) => (t.length > 3 && (t.startsWith('وال') || t.startsWith('بال')) ? t.slice(3) : t))
    .map((t) => t.replace(/^ثلاج/, 'تلاج'))
    .filter((t) => t.length > 1 && !STOP.has(t));
}
const stem = (t: string) => (t.length > 3 && t.startsWith('ال') ? t.slice(2) : t);
const words = (s: string) => n(s).split(' ').map(stem).filter(Boolean);

function itemScore(it: MenuItem, qt: string[]): number {
  const name = words(`${it.nameAr} ${it.nameEn}`);
  const cat = categoryById(it.categoryId);
  const catW = words(`${cat?.nameAr ?? ''} ${cat?.nameEn ?? ''}`).map((w) => SYN[w] ?? w);
  const desc = words(`${it.descAr ?? ''} ${(it.components ?? []).map((c) => c.ar).join(' ')}`);
  let s = 0; let nameHits = 0;
  for (const t of qt) {
    const tt = SYN[t] ?? t;
    if (name.includes(t)) { s += 3; nameHits++; } else if (t.length >= 4 && name.some((w) => w.startsWith(t) || t.startsWith(w) && w.length >= 4)) { s += 2; nameHits++; }
    if (catW.includes(tt)) s += 1.5;
    if (desc.includes(t)) s += 0.5;
  }
  if (!nameHits) return 0;
  // the whole Arabic name written in the question is the strongest signal
  if (n(it.nameAr).length > 2 && ` ${qt.join(' ')} `.includes(` ${words(it.nameAr).join(' ')} `)) s += 2;
  return s - name.length * 0.05;
}

export function findItems(q: string, max = 4, drop: string[] = []): MenuItem[] {
  const dropN = new Set(drop.map(n));
  const qt = tokens(q).filter((t) => !dropN.has(t));
  if (!qt.length) return [];
  const scored = MENU_ITEMS.map((it) => ({ it, s: itemScore(it, qt) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  if (!scored.length) return [];
  const best = scored[0].s;
  return scored.filter((x) => x.s >= best - 1).slice(0, max).map((x) => x.it);
}

const price = (it: MenuItem) => priceText(it.price);
function itemCard(it: MenuItem, o?: MenuOverrideLite): string {
  const cat = categoryById(it.categoryId);
  const lines = [`• ${it.nameAr} (${it.nameEn}) — ${price(it)} — قسم ${cat?.nameAr ?? ''}`];
  if (it.descAr) lines.push(`  ${it.descAr}`);
  if (it.components?.length) lines.push(`  المكونات في المنيو: ${it.components.map((c) => c.ar).join('، ')}`);
  for (const ch of it.choices ?? []) lines.push(`  ${ch.required ? 'لازم تسأل الضيف' : 'ممكن تعرض على الضيف'}: ${ch.labelAr} (${ch.options.map((x) => x.ar).join(' / ')})`);
  if (it.serves && it.serves > 1) lines.push(`  يكفي ${it.serves} أفراد`);
  if (cat?.noteAr) lines.push(`  ملحوظة القسم: ${cat.noteAr}`);
  if (o?.ingredientsNoteAr) lines.push(`  ملحوظة الإدارة: ${o.ingredientsNoteAr}`);
  if (o?.servingInfoAr) lines.push(`  التقديم: ${o.servingInfoAr}`);
  if (o?.available === false) lines.push('  ⚠️ الصنف ده موقوف حاليًا');
  return lines.join('\n');
}
function allergenLine(it: MenuItem, o?: MenuOverrideLite) {
  if (o?.allergensVerified && o.allergens) return `• ${it.nameAr}: ${o.allergens.length ? `فيه ${o.allergens.join('، ')} (معلومة متأكد منها من الإدارة)` : 'مفيهوش مسببات حساسية مسجلة (متأكد منها من الإدارة)'}`;
  return `• ${it.nameAr}: معلومات الحساسية مش متأكد منها في المنيو ❗ متقولش للضيف حاجة قبل ما تسأل الشيف.`;
}

function blockText(b: Block): string[] {
  switch (b.kind) {
    case 'text': case 'tip': return [b.ar];
    case 'list': return [...(b.titleAr ? [b.titleAr] : []), ...b.items];
    case 'steps': return b.items.map((x) => `${x.title}: ${x.detail}${x.timing ? ` (${x.timing})` : ''}`);
    case 'cards': return b.items.map((x) => `${x.title}${x.subtitle ? ` — ${x.subtitle}` : ''}: ${x.points.join('، ')}`);
    default: return [];
  }
}
function lessonReply(pathId: string, lessonId: string, title: string, lines: string[], q: string): StaffReply {
  const qt = tokens(q);
  const rel = lines.filter((l) => qt.some((t) => t.length > 2 && n(l).includes(t)));
  const pick = (rel.length >= 2 ? rel : lines).slice(0, 8);
  return { text: `${title} 📘\n${pick.map((l) => `• ${l}`).join('\n')}`, links: [{ to: `/academy/${pathId}/${lessonId}`, label: `افتح درس "${title}"` }] };
}
function lessonById(id: string) {
  for (const p of LEARNING_PATHS) for (const l of p.lessons) if (l.id === id) return { pathId: p.id, lessonId: l.id, title: l.titleAr, lines: l.blocks.flatMap(blockText) };
  return null;
}
function findLesson(q: string) {
  const qt = tokens(q).filter((t) => t.length > 2);
  if (!qt.length) return null;
  let best: { score: number; pathId: string; lessonId: string; title: string; lines: string[] } | null = null;
  for (const p of LEARNING_PATHS) {
    for (const l of p.lessons) {
      const title = words(l.titleAr);
      const lines = l.blocks.flatMap(blockText);
      const body = words(lines.join(' '));
      let s = 0;
      for (const t of qt) { if (title.includes(t)) s += 4; else if (title.some((w) => w.length > 3 && (w.startsWith(t) || t.startsWith(w)))) s += 2; if (body.includes(t)) s += 1; }
      if (s > (best?.score ?? 0)) best = { score: s, pathId: p.id, lessonId: l.id, title: l.titleAr, lines };
    }
  }
  return best && best.score >= 4 ? best : null;
}

/** The hand-written knowledge bank (service, guests, food safety, coffee, English…): best matching facts. */
interface KbEntry { row: KnowledgeQuestion; q: string[]; a: string[]; why: string[] }
let kbCache: { rows: KbEntry[]; seen: Map<string, number> } | null = null;
/** «درجة» and «درجات», «الفوطة» and «الفوط»: one word without its ending. */
const root = (w: string) => (w.length > 4 ? w.replace(/(?:ات|ين|ون|ها|هم|ه)$/, '') : w.length > 3 ? w.replace(/ه$/, '') : w);
function kbIndex() {
  if (!kbCache) {
    const rows = knowledgeRows().map((row) => ({ row, q: tokens(row.prompt).map(root), a: tokens(row.correct).map(root), why: tokens(`${row.explanation} ${row.say ?? ''}`).map(root) }));
    const seen = new Map<string, number>();
    for (const r of rows) for (const w of new Set([...r.q, ...r.a, ...r.why])) seen.set(w, (seen.get(w) ?? 0) + 1);
    kbCache = { rows, seen };
  }
  return kbCache;
}
const near = (a: string, b: string) => a === b || (a.length > 3 && b.length > 3 && (a.startsWith(b) || b.startsWith(a)));
/**
 * The questions are written as situations («ضيف أغمى عليه. تطلب رقم كام؟»), and he asks in his own words («رقم الإسعاف»): a word counts
 * as much as it is rare (إسعاف says more than رقم), wherever it is in the row, and most of what he wrote has to be there.
 */
export function findKnowledge(question: string, max = 2): KnowledgeQuestion[] {
  const qt = Array.from(new Set(tokens(question).map(root)));
  if (!qt.length) return [];
  const { rows, seen } = kbIndex();
  const weight = qt.map((t) => {
    let n = seen.get(t) ?? 0;
    if (!n) for (const [w, c] of seen) if (near(w, t)) n = Math.max(n, c);
    // A word the bank never uses shouldn't hide the row that answers the rest of his question.
    return n ? Math.log(1 + rows.length / (1 + n)) : 2;
  });
  const all = weight.reduce((x, w) => x + w, 0);
  const scored = rows.map(({ row, q, a, why }) => {
    let s = 0;
    qt.forEach((t, i) => { s += weight[i] * (q.some((w) => near(w, t)) ? 1 : a.some((w) => near(w, t)) ? 0.9 : why.some((w) => near(w, t)) ? 0.7 : 0); });
    // «ضيف» alone is in half the bank: it points to nothing.
    return { row, s: s < 3 ? 0 : s / all };
  }).filter((x) => x.s >= 0.58).sort((x, y) => y.s - x.s);
  if (!scored.length) return [];
  const top = scored[0].s;
  return scored.filter((x) => x.s >= top * 0.9).slice(0, max).map((x) => x.row);
}
function knowledgeReply(rows: KnowledgeQuestion[]): StaffReply {
  const t = topicById(rows[0].topic);
  return {
    text: rows.map((r) => `❓ ${r.prompt}\n✅ ${r.correct}\n💡 ${r.explanation}${r.say ? `\n💬 قول كده: ${r.say}` : ''}`).join('\n\n'),
    links: [{ to: `/mission?study=${rows[0].topic}`, label: `ذاكر موضوع ${t?.nameAr ?? 'ده'} كامل` }],
  };
}

function payReply(ctx: StaffHelperCtx): StaffReply {
  const p = ctx.pay;
  if (!p) return { text: 'حساب المرتب بالتفصيل في صفحة "فلوسي": الأساسي، حافز الـKPI، الأجازات، والإضافات والخصومات. لو مش ظاهرلك، المدير لسه مفعّلهاش.', links: [{ to: '/pay', label: 'فلوسي' }] };
  const lost = Math.max(0, p.kpiBonusMax - p.kpiBonusEarned);
  return {
    text: [
      `المتوقع الشهر ده: ${p.total.toLocaleString('en-US')} جنيه 💰`,
      p.kpiBonusMax > 0 ? `حافز الـKPI: ${p.kpiBonusEarned.toLocaleString('en-US')} من ${p.kpiBonusMax.toLocaleString('en-US')} جنيه.` : '',
      lost > 0 ? `لسه ${lost.toLocaleString('en-US')} جنيه ممكن تكسبهم: تدريب النهارده كل يوم + مهمة الأسبوع + الحضور في ميعادك.` : 'حافزك كامل 🏆 حافظ عليه.',
      p.nextTier ? `لو وصلت ${p.nextTier.atScore}% (${p.nextTier.gradeAr}) هتاخد +${p.nextTier.extra.toLocaleString('en-US')} جنيه.` : '',
      'ده تقديري لحد ما المدير يقفل الشهر.',
    ].filter(Boolean).join('\n'),
    links: [{ to: '/pay', label: 'فلوسي بالتفصيل' }, { to: '/daily', label: 'تدريب النهارده' }],
  };
}

const FAQ: { keys: string[]; text: string | ((ctx: StaffHelperCtx) => string); links: StaffLink[] }[] = [
  { keys: ['الدعم', 'دعم فني', 'الدعم الفني', 'خدمه العملاء', 'اتواصل معاكم', 'رقم الدعم', 'ايميل الدعم', 'مشكله في الموقع', 'الموقع واقف', 'سيرفيو', 'بريجنزا', 'بريجانزا', 'ivra', 'ايفرا', 'إيفرا'], text: `لو فيه مشكلة في الموقع نفسه: الدعم الفني لـ IVRA على موبايل/واتساب ${SUPPORT.phone} أو إيميل ${SUPPORT.email}. أي حاجة تخص شغلك أو مرتبك كلّم مديرك الأول.`, links: [{ to: '/policies', label: 'الدعم والسياسات' }] },
  // An emergency number has to be the first thing he reads, not one of several training questions.
  { keys: ['رقم الاسعاف', 'رقم المطافي', 'رقم الحريق', 'رقم النجده', 'رقم الشرطه', 'رقم البوليس', 'رقم الطوارئ', 'ارقام الطوارئ', 'رقم طوارئ', 'رقم الغاز'], text: 'أرقام الطوارئ في مصر:\n🚑 الإسعاف 123\n🚒 المطافي 180\n🚓 النجدة 122\n🔥 طوارئ الغاز 129\nاطلب الرقم الأول، وبعدها بلّغ المشرف.', links: [{ to: '/mission?study=safety', label: 'ذاكر موضوع السلامة' }] },
  { keys: ['اجازه', 'اجازات', 'اذن', 'استاذن', 'استئذان', 'غياب', 'اغيب', 'بدل', 'تبديل', 'ابدل', 'شيفت', 'ورديه'], text: 'تطلب أجازة أو تبدّل شيفت مع زميلك من صفحة "الشيفتات والطلبات": في التبديل زميلك يوافق الأول وبعدين المشرف. لكل موظف 4 أيام أجازة في الشهر، واللي مبتاخدهوش بيتحسبلك فلوس في المرتب. الغياب من غير إذن بيتخصم.', links: [{ to: '/requests', label: 'الشيفتات والطلبات' }] },
  { keys: ['حضور', 'بصمه', 'تاخير', 'اتاخرت', 'متاخر', 'ميعاد'], text: 'الحضور بيترفع كل يوم من ملف المشرف. التأخير بيتحسب لوحده من ميعاد ورديتك بعد 10 دقايق سماح، والتأخير أو الغياب بإذن مبيتخصمش. أي غلط في حضورك كلّم مشرفك يصلحه.', links: [] },
  { keys: ['صورتي', 'صوره', 'بروفايل', 'رقمي', 'موبايلي', 'حسابي', 'بياناتي'], text: 'بياناتك وصورتك ورقمك من صفحة "ملفي".', links: [{ to: '/profile', label: 'ملفي' }] },
  { keys: ['بطاقات', 'فلاش', 'احفظ المنيو', 'مذاكره'], text: 'أحسن طريقة تحفظ بيها المنيو: بطاقات المنيو كل يوم 5 دقايق. الموقع بيكرر عليك الأصناف اللي بتغلط فيها لحد ما تثبت.', links: [{ to: '/menu/flashcards', label: 'بطاقات المنيو' }] },
  { keys: ['كاشير', 'بوس', 'pos', 'نقطه البيع', 'الفاتوره', 'الحساب'], text: (ctx) => `تقدر تتدرب على عمل الطلب والفاتورة في محاكي نقطة البيع. وعلى أي فاتورة: ${addedToPrices(ctx)}.`, links: [{ to: '/menu/pos', label: 'محاكي نقطة البيع' }] },
  { keys: ['نسبه الخدمه', 'الخدمه والضريبه', 'ضريبه', 'رسوم الحفله', 'رسوم العرض', '12%', '14%'], text: (ctx) => `${addedToPrices(ctx)}.${showFeeLine(ctx)}`, links: [] },
  { keys: ['الابطال', 'ترتيبي', 'ليدربورد', 'نقاطي', 'xp', 'شارات', 'شاره'], text: 'نقطك وشاراتك وترتيبك في "لوحة الأبطال". النقط بتيجي من تدريب اليوم والبطاقات والأكاديمية.', links: [{ to: '/leaderboard', label: 'لوحة الأبطال' }] },
  { keys: ['اكاديميه', 'دروس', 'درس', 'كورس'], text: 'في الأكاديمية 4 مسارات: الخدمة والخطوات الخمستاشر، الضيف ومنهج LAST، البيع، وسلامة الغذاء — ومسار مخصوص لوظيفتك.', links: [{ to: '/academy', label: 'الأكاديمية' }] },
  { keys: ['اشعارات', 'تنبيهات', 'اشعار'], text: 'الإشعارات بتظهر في الجرس فوق. فعّل الإشعارات على الموبايل علشان يوصلك تذكير التدريب ورسايل المشرف.', links: [] },
];

function performance(ctx: StaffHelperCtx): StaffReply {
  const out: string[] = [];
  if (ctx.kpi) {
    out.push(`الـKPI بتاعك الشهر ده: ${ctx.kpi.total}/100 (${ctx.kpi.gradeAr}) 📊`);
    const comps = ctx.kpi.components.filter((c) => c.earnedPoints != null && c.maxPoints > 0);
    const sorted = [...comps].sort((a, b) => a.earnedPoints! / a.maxPoints - b.earnedPoints! / b.maxPoints);
    if (sorted.length) {
      out.push(...comps.map((c) => `• ${c.labelAr}: ${c.earnedPoints}/${c.maxPoints}`));
      const weak = sorted[0]; const strong = sorted[sorted.length - 1];
      if (strong !== weak) out.push(`أقوى حاجة عندك: ${strong.labelAr} 💪`);
      out.push(`أكتر حاجة ترفع درجتك: ${weak.labelAr}`);
    }
  } else out.push('الـKPI بتاعك لسه متحسبش الشهر ده (بيتحسب لوحده كل يوم الصبح).');
  if (ctx.daily) out.push(`تدريب اليوم: اتدربت ${ctx.daily.days} يوم الشهر ده، وإجاباتك الصح ${Math.round((ctx.daily.correct / Math.max(1, ctx.daily.total)) * 100)}%.`);
  if (ctx.trainedToday === false) out.push(`لسه معملتش تدريب النهارده — ${DAILY_LENGTH_AR} وبيفرقوا في الـKPI 😉`);
  if (ctx.missionBest === null) out.push('مهمة الأسبوع لسه مستنياك 🎯 (10 نقط من الـKPI)');
  const weak = (ctx.weakItemIds ?? []).map((id) => MENU_ITEMS.find((i) => i.id === id)).filter(Boolean) as MenuItem[];
  if (weak.length) out.push(`أصناف محتاج تراجعها: ${weak.slice(0, 5).map((i) => i.nameAr).join('، ')}`);
  return { text: out.join('\n'), links: [{ to: '/profile', label: 'نتيجتي بالتفصيل' }, { to: '/daily', label: 'تدريب اليوم' }, { to: '/mission', label: 'مهمة الأسبوع' }] };
}

function job(ctx: StaffHelperCtx): StaffReply | null {
  const j = JOB_DESCRIPTIONS.find((x) => x.id === ctx.positionId);
  if (!j) return null;
  const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
  return {
    text: [`وظيفتك: ${j.titleAr}`, clean(j.summary), 'أهم مهامك:', ...j.duties.slice(0, 7).map((d) => `• ${clean(d)}`), `بتتبع: ${clean(j.reportsTo) || '—'}`].filter(Boolean).join('\n'),
    links: [{ to: `/academy/jobs/${j.id}`, label: 'مسار وظيفتي كامل' }],
  };
}

export const STAFF_SUGGESTIONS = ['هقبض كام الشهر ده؟', 'الـKPI بتاعي عامل إيه؟', 'ضيف زعلان أعمل إيه؟', 'إيه الأصناف اللي لازم أسأل الضيف فيها عن اختيار؟', 'اشرحلي منهج LAST', 'إيه مهام وظيفتي؟'];

const SMALL_TALK: { keys: string[]; max: number; whole?: boolean; reply: (hi: string) => string }[] = [
  { keys: ['شكرا', 'متشكر', 'تسلم', 'ميرسي', 'تشكر', 'الله يخليك', 'حبيبي'], max: 5, reply: (hi) => `العفو يا ${hi} 🌟 أي وقت، وأنا موجود لو احتجت حاجة.` },
  { keys: ['السلام عليكم', 'سلام عليكم'], max: 5, reply: (hi) => `وعليكم السلام ورحمة الله يا ${hi} 👋 أؤمرني، تحب أساعدك في إيه؟` },
  { keys: ['صباح'], max: 4, reply: (hi) => `صباح الفل يا ${hi} ☀️ يلا نبدأ اليوم صح، تحب نراجع حاجة في المنيو؟` },
  { keys: ['مساء'], max: 4, reply: (hi) => `مساء الورد يا ${hi} 🌙 محتاج إيه؟` },
  { keys: ['ازيك', 'عامل ايه', 'عامله ايه', 'اخبارك', 'ايه الاخبار', 'عامل اي', 'انت كويس'], max: 5, reply: (hi) => `الحمد لله تمام يا ${hi} 😄 وإنت عامل إيه؟ قولّي أساعدك في إيه النهارده.` },
  { keys: ['اهلا', 'هاي', 'هلو', 'hello', 'hi', 'مرحبا', 'اهلين', 'يا هلا'], max: 4, reply: (hi) => `أهلًا يا ${hi} 👋 تحب أساعدك في إيه؟ اسألني عن صنف، عن الخدمة، أو عن نتيجتك.` },
  { keys: ['انت مين', 'مين انت', 'انتا مين', 'اسمك ايه', 'بتعمل ايه', 'تقدر تعمل ايه', 'بتعرف تعمل ايه', 'اسالك في ايه'], max: 6, reply: (hi) => `أنا مساعدك في المطعم يا ${hi} 🤖 أقدر أقولك سعر أي صنف ومكوناته، الأصناف اللي فيها اختيارات، خطوات الخدمة، التعامل مع الضيف، وأقولك نتيجتك وإزاي ترفعها.` },
  { keys: ['بقلك', 'بقولك', 'اسمع', 'يا عم', 'يا معلم', 'يا باشا', 'يا ريس', 'انت فين', 'انت هنا', 'معايا'], max: 4, reply: (hi) => `أيوه يا ${hi}، معاك 👂 قول.` },
  { keys: ['هههه', 'ههه', 'هها', 'lol', '😂', '🤣'], max: 4, reply: (hi) => `😂 دايمًا مبسوط يا ${hi}! يلا بقى نذاكر حاجة صغيرة؟` },
  { keys: ['تمام', 'ماشي', 'اوك', 'اوكي', 'ok', 'حاضر', 'طيب', 'فهمت', 'كويس', 'جميل', 'حلو', 'عاش', 'تحفه', 'اوي', 'خلاص', 'يا', 'جدا'], max: 3, whole: true, reply: (hi) => `تمام يا ${hi} 👍 لو عندك أي سؤال تاني أنا هنا.` },
  { keys: ['زهقان', 'تعبان', 'مخنوق', 'مضايق', 'مش قادر', 'زهقت', 'تعبت'], max: 6, reply: (hi) => `ولا يهمك يا ${hi} 💪 الشيفت بيعدي، وإنت قدها. خد نفس، ولو عايز نراجع حاجة خفيفة سوا أنا معاك.` },
  { keys: ['سلام', 'باي', 'مع السلامه', 'تصبح على خير', 'تصبح علي خير', 'bye'], max: 4, reply: (hi) => `مع السلامة يا ${hi} 👋 بالتوفيق في الشيفت!` },
];

function smallTalk(q: string, hi: string): StaffReply | null {
  const len = q.split(' ').filter(Boolean).length;
  const toks = q.split(' ').filter(Boolean);
  for (const t of SMALL_TALK) {
    // Short one-word greetings ("هاي", "باي", "hi") must be whole words: "كوباية" is not "باي".
    const hit = t.whole ? toks.every((w) => t.keys.some((k) => n(k) === w)) : t.keys.some((k) => (n(k).length <= 3 && !n(k).includes(' ') ? toks.includes(n(k)) : q.includes(n(k))));
    if (len <= t.max && hit) return { text: t.reply(hi), links: [] };
  }
  return null;
}

export function staffAnswer(question: string, ctx: StaffHelperCtx): StaffReply {
  const q = n(question);
  const hi = ctx.firstName || 'يا بطل';
  if (!q) return { text: `أهلًا ${hi} 👋 اسألني عن أي صنف في المنيو، الخدمة، التعامل مع الضيف، أو نتيجتك.`, links: [] };

  // Never about colleagues.
  const own = has(q, 'بتاعي', 'درجتي', 'نتيجتي', 'انا', 'ليا', 'عندي', 'مستوايا', 'مستواي', 'ادائي', 'ترتيبي');
  if (!own && has(q, 'زميلي', 'زمايلي', 'زملائي', 'زملاتي', 'زميلتي', 'الموظفين', 'درجات الناس', 'مين الاول', 'مين احسن', 'مين اوحش', 'مين اتاخر', 'مين غايب', 'درجه فلان')) {
    return { text: `معلش ${hi} 🙏 بيانات ودرجات زمايلك مش متاحة ليا. أقدر أساعدك في نتيجتك إنت وإزاي ترفعها، أو أراجع معاك المنيو 💪`, links: [{ to: '/profile', label: 'نتيجتي' }] };
  }
  const chat = smallTalk(q, hi);
  if (chat) return chat;

  if (has(q, 'درجتي', 'نتيجتي', 'kpi', 'كي بي', 'تقييمي', 'مستوايا', 'مستواي', 'ادائي', 'اداءي', 'اتحسن ازاي', 'ارفع درجتي')) return performance(ctx);
  if (has(q, 'تدريب اليوم', 'التدريب اليومي', 'تدريب النهارده', 'اتدربت')) {
    return { text: `تدريب اليوم: 5 أسئلة، وكل سؤال وقته على قد طوله، حوالي ${DAILY_LENGTH_AR}. بيتحسب في الـKPI بتاعك.${ctx.trainedToday === true ? '\nإنت عملته النهارده خلاص 👏' : ctx.trainedToday === false ? '\nلسه معملتوش النهارده — يلا 💪' : ''}`, links: [{ to: '/daily', label: 'ابدأ تدريب اليوم' }] };
  }
  if (has(q, 'مرتب', 'مرتبي', 'فلوس', 'فلوسي', 'قبض', 'قبضي', 'حافز', 'حافزي', 'مكافاه', 'هاخد كام', 'هقبض', 'راتب', 'راتبي')) return payReply(ctx);
  if (has(q, 'مهمه الاسبوع', 'المهمه', 'مهمتي', 'مهمه')) {
    return { text: `مهمة الأسبوع: موضوع واحد للفريق كله كل أسبوع (من السبت للجمعة). تذاكر دروسه، وبعدين اختبار 8 أسئلة × 30 ثانية، ومعاك محاولتين وأحسن درجة بتتحسب في الـKPI (10 نقط). لو مدخلتهاش بتتحسب صفر.${ctx.missionBest != null ? `\nأحسن درجة ليك الأسبوع ده: ${ctx.missionBest}%` : ctx.missionBest === null ? '\nلسه معملتهاش الأسبوع ده 👀' : ''}`, links: [{ to: '/mission', label: 'مهمة الأسبوع' }] };
  }
  if (has(q, 'وظيفتي', 'مهامي', 'شغلي ايه', 'مسؤولياتي', 'مسئولياتي', 'الوصف الوظيفي', 'دوري ايه', 'مهام وظيفتي')) {
    return job(ctx) ?? { text: 'مالقتش وصف وظيفي لوظيفتك في النظام. اسأل مشرفك.', links: [{ to: '/academy/jobs', label: 'الوظايف' }] };
  }

  // Menu: items that need the guest's choice.
  if (has(q, 'اختيار', 'اختيارات', 'يختار', 'لازم اسال الضيف', 'اسال الضيف')) {
    const items = MENU_ITEMS.filter((i) => i.choices?.length);
    const asked = findItems(question, 3).filter((i) => i.choices?.length);
    const list = asked.length ? asked : items;
    return { text: `${asked.length ? '' : `الأصناف اللي لازم تسأل الضيف فيها عن اختيار (${items.length}):\n`}${list.map((i) => `• ${i.nameAr} — ${i.choices!.map((c) => `${c.labelAr}: ${c.options.map((o) => o.ar).join(' / ')}`).join(' · ')}`).join('\n')}`, links: [{ to: '/menu/reference', label: 'المنيو كامل' }] };
  }
  const allergy = has(q, ...ALLERGY_WORDS) && has(q, 'حساسيه', 'فيه', 'فيها', 'بيدخل', 'هل');
  for (const t of TOPICS) if (has(q, ...t.keys)) { const l = lessonById(t.lesson); if (l) return lessonReply(l.pathId, l.lessonId, l.title, l.lines, question); }
  // Comparisons: "الفرق بين X و Y" → look each side up on its own.
  if (has(q, 'فرق', 'الفرق', 'احسن', 'ولا')) {
    const parts = question.replace(/.*(?:الفرق|فرق)\s*(?:بين)?/u, '').split(/\s+(?:و|ولا|او|أو)\s+|\s+و(?=[^\s])/u).filter((x) => x.trim());
    if (parts.length >= 2) {
      const sides = parts.map((p) => findItems(p, 1)[0]).filter(Boolean) as MenuItem[];
      if (sides.length >= 2 && sides[0].id !== sides[1].id) return { text: `الفرق من المنيو الرسمي:\n${sides.map((i) => itemCard(i, ctx.overrides?.[i.id])).join('\n')}`, links: [{ to: '/menu/flashcards', label: 'احفظها بالبطاقات' }] };
    }
  }
  const items = findItems(question, 4, allergy ? ALLERGY_WORDS : []);
  // Menu: a whole section ("اصناف الحلو", "المشويات بتيجي مع ايه") — only when asked about the section, or no single item fits.
  const drop = new Set(allergy ? ALLERGY_WORDS.map(n) : []);
  const qtok = tokens(question).filter((t) => !drop.has(t)).map((t) => SYN[t] ?? t);
  const cats = MENU_CATEGORIES.map((c) => {
    const cw = words(c.nameAr).map((w) => SYN[w] ?? w).filter((w) => w.length > 2 && !['صاحب', 'سعاده'].includes(w));
    const hit = cw.filter((w) => qtok.includes(w)).length;
    return { c, hit, all: cw.length > 0 && hit === cw.length, len: cw.length };
  }).filter((x) => x.hit > 0).sort((a, b) => Number(b.all) - Number(a.all) || b.hit / b.len - a.hit / a.len || a.len - b.len);
  const sectionAsked = has(q, 'قسم', 'اصناف', 'انواع', 'عندنا ايه', 'ايه في', 'ايه هي', 'بتيجي مع', 'بيتقدم مع', 'بتتقدم مع', 'بتتقدم مع');
  const catHit = cats[0] && !allergy && (sectionAsked || !items.length) ? cats[0].c : null;
  if (catHit) {
    const list = MENU_ITEMS.filter((i) => i.categoryId === catHit.id);
    return { text: `${catHit.nameAr} (${list.length} صنف):\n${list.map((i) => `• ${i.nameAr} — ${price(i)}`).join('\n')}${catHit.noteAr ? `\n\n${catHit.noteAr}` : ''}`, links: [{ to: '/menu/reference', label: 'المنيو كامل' }] };
  }
  if (items.length) {
    const o = (i: MenuItem) => ctx.overrides?.[i.id];
    if (allergy) {
      return { text: items.map((i) => allergenLine(i, o(i))).join('\n'), links: [{ to: '/menu/reference', label: 'المنيو' }] };
    }
    if (has(q, 'سعر', 'بكام', 'كام', 'ثمن') && !has(q, 'فرق', 'مكونات', 'فيه ايه')) {
      return { text: `${items.map((i) => `• ${i.nameAr} (${categoryById(i.categoryId)?.nameAr}): ${price(i)}`).join('\n')}${items.some((i) => i.price > 0) ? `\n(${addedToPrices(ctx)})` : ''}`, links: [] };
    }
    const noDesc = items.some((i) => !i.descAr && !i.components?.length) && has(q, 'مكونات', 'فيه ايه', 'بيتعمل', 'معمول') ? '\n\nالمنيو مش مكتوب فيه مكونات بعض الأصناف دي. متخمنش للضيف — اسأل الشيف.' : '';
    return { text: `${items.map((i) => itemCard(i, o(i))).join('\n')}${noDesc}`, links: [{ to: '/menu/flashcards', label: 'احفظها بالبطاقات' }] };
  }

  for (const f of FAQ) if (has(q, ...f.keys)) return { text: typeof f.text === 'string' ? f.text : f.text(ctx), links: f.links };

  const priceAsked = has(q, 'سعر', 'بكام', 'ثمن');
  const lesson = findLesson(question);
  const kb = priceAsked ? [] : findKnowledge(question);
  if (kb.length && (!lesson || lesson.score < 8)) return knowledgeReply(kb);
  if (lesson) return lessonReply(lesson.pathId, lesson.lessonId, lesson.title, lesson.lines, question);
  if (has(q, 'سعر', 'بكام', 'فيه ايه', 'فيها ايه', 'مكونات', 'بيتعمل', 'معمول')) {
    return { text: `مالقتش صنف بالاسم ده في ${isPrintedMenu() ? 'منيو 2026 الرسمي' : 'المنيو'} 🤔 اتأكد من الاسم زي ما هو مكتوب في المنيو، ولو الضيف بيسأل عن حاجة مش في المنيو قوله إنك هتسأل وارجعله.`, links: [{ to: '/menu/reference', label: 'دوّر في المنيو' }] };
  }

  // Short chatter that isn't a question: answer like a person, not like an error.
  if (q.split(' ').length <= 3) return { text: `أنا معاك يا ${hi} 😄 قولّي محتاج إيه؟ ممكن تسألني مثلًا: «الكشري بكام؟» أو «إيه مهام وظيفتي؟» أو «اشرحلي منهج LAST».`, links: [] };
  return {
    text: `معلش ${hi}، مالقتش إجابة للسؤال ده في بيانات المطعم 🤔 جرّب تكتب اسم الصنف زي ما هو في المنيو، أو اسألني عن: سعر صنف، مكوناته، الاختيارات اللي تسأل فيها الضيف، منهج LAST، خطوات الخدمة، سلامة الغذاء، أو نتيجتك.\nولو سؤال عن موقف محتاج قرار، اسأل مشرفك.`,
    links: [{ to: '/menu/reference', label: 'المنيو' }, { to: '/academy', label: 'الأكاديمية' }],
  };
}
