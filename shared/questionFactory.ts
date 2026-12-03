/**
 * Question factory: thousands of training questions generated from the official menu
 * and from the academy lessons (terms, definitions, step order). Every question is
 * built from data already in the site, so nothing is invented, and ids are stable so
 * the daily drill can avoid repeating what an employee saw lately.
 *
 * Kinds:
 *  - menu: which is more / less expensive, price difference, order subtotal, true/false price,
 *    which item is in a section, odd one out, which component is in a drink/dish, name in English.
 *  - lessons: term → meaning, meaning → term, English ↔ Arabic, which step comes next.
 */
import { MENU_ITEMS, MENU_CATEGORIES, categoryById, type MenuItem } from './data/menu2026';
import { LEARNING_PATHS, type Block, type LearningPath } from './academy';
import { PRO_TRACKS, proDeptsFor } from './proKnowledge';
import { JOB_DESCRIPTIONS } from './roles';
import { focusOf } from './positionFocus';
import { mulberry32, shuffle, type Question } from './exam';

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

type Base = Pick<Question, 'roles' | 'competency' | 'reference'> & { positions?: string[]; menuItemId?: string; source?: Question['source'] };

function make(id: string, base: Base, difficulty: 1 | 2 | 3, prompt: string, correct: string, wrong: string[], explanation: string): Question | null {
  const uniq = Array.from(new Set(wrong.filter((w) => w && w !== correct))).slice(0, 3);
  if (uniq.length < 2) return null;
  const rand = mulberry32(hash(id));
  const choices = shuffle([correct, ...uniq], rand);
  return {
    id, type: 'mcq', difficulty, prompt, choices, correct: choices.indexOf(correct), explanation,
    source: 'menu_generator', ...base, status: 'draft', author: 'system:question-factory', lastReviewedAt: null,
    stats: { attempts: 0, correct: 0, choiceCounts: choices.map(() => 0) },
  };
}
function tf(id: string, base: Base, difficulty: 1 | 2 | 3, prompt: string, correct: boolean, explanation: string): Question {
  return { id, type: 'tf', source: 'menu_generator', ...base, difficulty, prompt, correct, explanation, status: 'draft', author: 'system:question-factory', lastReviewedAt: null };
}

// ───────────────────────────── MENU ─────────────────────────────
const MAIN = MENU_ITEMS.filter((i) => !i.isAddon);
const nameCount = new Map<string, number>();
MAIN.forEach((i) => nameCount.set(i.nameAr, (nameCount.get(i.nameAr) ?? 0) + 1));
/** "مانجو" exists as a juice and a smoothie: say which one. */
const label = (i: MenuItem) => (nameCount.get(i.nameAr)! > 1 ? `${i.nameAr} (${categoryById(i.categoryId)?.nameAr})` : i.nameAr);
const egp = (n: number) => `${n} ج.م`;
const mref = (i: MenuItem) => `منيو 2026 – صفحة ${i.page} – ${categoryById(i.categoryId)?.nameAr}`;
const mbase = (i: MenuItem): Base => ({ roles: ['all'], competency: 'menu', reference: mref(i), menuItemId: i.id });

function menuQuestions(): Question[] {
  const out: Question[] = [];
  const push = (q: Question | null) => { if (q) out.push(q); };
  for (const cat of MENU_CATEGORIES.filter((c) => c.group !== 'addons')) {
    const items = MAIN.filter((i) => i.categoryId === cat.id);
    if (items.length < 2) continue;
    items.forEach((a, ai) => {
      const rand = mulberry32(hash(`menu-${a.id}`));
      const others = items.filter((x) => x.id !== a.id);
      // Pairs: which is more expensive, price difference (each pair once).
      for (const b of items.slice(ai + 1)) {
        if (a.price === b.price) {
          push(make(`f_same_${a.id}_${b.id}`, mbase(a), 2, `"${label(a)}" و "${label(b)}" — إيه الصح عن سعرهم؟`, 'نفس السعر', [`${label(a)} أغلى`, `${label(b)} أغلى`, 'الفرق 20 ج.م'], `الاتنين ${egp(a.price)}.`));
          continue;
        }
        const [hi, lo] = a.price > b.price ? [a, b] : [b, a];
        push(make(`f_more_${a.id}_${b.id}`, mbase(a), 1, `أنهي أغلى: "${label(a)}" ولا "${label(b)}"؟`, label(hi), [label(lo), 'نفس السعر'], `${label(hi)} ${egp(hi.price)} و ${label(lo)} ${egp(lo.price)}.`));
        const d = hi.price - lo.price;
        push(make(`f_diff_${a.id}_${b.id}`, mbase(a), 3, `الفرق في السعر بين "${label(hi)}" و "${label(lo)}"؟`, egp(d), [d + 10, Math.max(5, d - 10), d + 20, Math.max(5, d - 5)].filter((x) => x !== d).map(egp), `${hi.price} − ${lo.price} = ${d} ج.م.`));
      }
      // Cheapest / most expensive among 4.
      if (others.length >= 3) {
        for (let v = 0; v < 2; v++) {
          const set = [a, ...shuffle(others, rand).slice(0, 3)];
          const prices = set.map((x) => x.price);
          if (new Set(prices).size < 4) continue;
          const max = set.reduce((m, x) => (x.price > m.price ? x : m));
          const min = set.reduce((m, x) => (x.price < m.price ? x : m));
          push(make(`f_max_${set.map((x) => x.id).join('_')}`, mbase(a), 2, `من دول، أنهي الأغلى في ${cat.nameAr}؟`, label(max), set.filter((x) => x !== max).map(label), `${label(max)} = ${egp(max.price)}.`));
          push(make(`f_min_${set.map((x) => x.id).join('_')}`, mbase(a), 2, `من دول، أنهي الأرخص في ${cat.nameAr}؟`, label(min), set.filter((x) => x !== min).map(label), `${label(min)} = ${egp(min.price)}.`));
        }
      }
      // Order subtotal (before service and tax): 2 of A + 1 of B.
      const b = others[Math.floor(rand() * others.length)];
      const qa = 1 + Math.floor(rand() * 3);
      const total = qa * a.price + b.price;
      push(make(`f_sub_${a.id}_${qa}_${b.id}`, mbase(a), 3, `ترابيزة طلبت ${qa} × "${label(a)}" + 1 × "${label(b)}". الحساب قبل الخدمة والضريبة؟`, egp(total), [total + 10, total - 10, total + a.price, total - b.price + 20].filter((x) => x > 0 && x !== total).map(egp), `${qa} × ${a.price} + ${b.price} = ${total} ج.م.`));
      // True / false price.
      const wrongPrice = a.price + (rand() < 0.5 ? -1 : 1) * (5 + 5 * Math.floor(rand() * 4));
      push(tf(`f_tfp_${a.id}`, mbase(a), 1, `سعر "${label(a)}" ${egp(a.price)}.`, true, `صح: ${egp(a.price)}.`));
      if (wrongPrice > 0) push(tf(`f_tfw_${a.id}`, mbase(a), 2, `سعر "${label(a)}" ${egp(wrongPrice)}.`, false, `غلط: السعر ${egp(a.price)}.`));
      // English name.
      const enPool = MAIN.filter((x) => x.categoryId !== a.categoryId || x.id !== a.id).map((x) => x.nameEn);
      push(make(`f_en_${a.id}`, mbase(a), 2, `الاسم الإنجليزي لـ "${label(a)}" في المنيو؟`, a.nameEn, shuffle(others.map((x) => x.nameEn).concat(enPool), rand).slice(0, 6), `في المنيو: ${a.nameEn}.`));
      // Components of a described item.
      if (a.descAr && /\+/.test(a.descAr)) {
        const parts = a.descAr.split('+').map((s) => s.trim()).filter(Boolean);
        const foreign = Array.from(new Set(others.flatMap((x) => (x.descAr ?? '').split('+').map((s) => s.trim())).filter((p) => p && !parts.includes(p))));
        if (foreign.length >= 3) {
          const part = parts[Math.floor(rand() * parts.length)];
          push(make(`f_has_${a.id}`, mbase(a), 2, `أنهي مكوّن من دول موجود في "${label(a)}" حسب المنيو؟`, part, shuffle(foreign, rand), `الوصف: ${a.descAr}.`));
          push(make(`f_hasnt_${a.id}`, mbase(a), 3, `"${label(a)}" فيه كل دول ما عدا:`, shuffle(foreign, rand)[0], parts, `الوصف: ${a.descAr}.`));
        }
      }
    });
    // Odd one out: 3 from this section + 1 from another section of the same group.
    const rand = mulberry32(hash(`odd-${cat.id}`));
    const outside = MAIN.filter((x) => categoryById(x.categoryId)?.group === cat.group && x.categoryId !== cat.id);
    for (let v = 0; v < Math.min(6, items.length); v++) {
      if (items.length < 3 || !outside.length) break;
      const three = shuffle(items, rand).slice(0, 3);
      const odd = outside[Math.floor(rand() * outside.length)];
      push(make(`f_odd_${cat.id}_${three.map((x) => x.id).join('_')}_${odd.id}`, mbase(three[0]), 2, `أنهي صنف من دول مش من قسم ${cat.nameAr}؟`, label(odd), three.map(label), `${label(odd)} من قسم ${categoryById(odd.categoryId)?.nameAr}.`));
      push(make(`f_in_${cat.id}_${three[0].id}_${three.slice(1).map((x) => x.id).join('_')}`, mbase(three[0]), 1, `أنهي صنف من دول في قسم ${cat.nameAr}؟`, label(three[0]), shuffle(outside, rand).slice(0, 3).map(label), `${label(three[0])} في ${cat.nameAr}.`));
    }
  }
  return out;
}

// ───────────────────────────── LESSONS ─────────────────────────────
interface Owner { roles: Question['roles']; positions?: string[]; competency: string; reference: string; source: Question['source'] }

function ownerOf(path: LearningPath): Owner {
  const ref = `الأكاديمية – ${path.titleAr}`;
  if (path.id.startsWith('pro_')) {
    const dept = path.id.slice(4);
    const positions = JOB_DESCRIPTIONS.map((j) => j.id).filter((p) => proDeptsFor(p).includes(dept as never));
    return { roles: ['all'], positions, competency: path.competency, reference: ref, source: 'pro_knowledge' };
  }
  // General paths only for the positions they matter to (kitchen doesn't get the 15 service steps).
  const positions = JOB_DESCRIPTIONS.map((j) => j.id).filter((p) => focusOf(p).generalPaths.includes(path.id));
  return { roles: ['all'], positions, competency: path.competency, reference: ref, source: 'academy_seed' };
}

function lessonQuestions(paths: LearningPath[]): Question[] {
  const out: Question[] = [];
  const push = (q: Question | null) => { if (q) out.push(q); };
  for (const path of paths) {
    const owner = ownerOf(path);
    const base: Base = { roles: owner.roles, competency: owner.competency, reference: owner.reference, source: owner.source, ...(owner.positions ? { positions: owner.positions } : {}) };
    for (const lesson of path.lessons) {
      lesson.blocks.forEach((b, bi) => blockQuestions(`${path.id}_${lesson.id}_${bi}`, b, base).forEach(push));
    }
  }
  return out;
}

/** Questions from one lesson block (also used for the lesson checkpoint). */
export function blockQuestions(key: string, b: Block, base: Base): Question[] {
  const out: Question[] = [];
  const push = (q: Question | null) => { if (q) out.push(q); };
  if (b.kind === 'cards' && b.items.length >= 3) {
    const items = b.items.filter((c) => c.points[0]);
    items.forEach((c, i) => {
      const rand = mulberry32(hash(`${key}-${i}`));
      const others = shuffle(items.filter((x) => x !== c), rand);
      const def = c.points[0];
      push(make(`f_t2d_${key}_${i}`, base, 1, `"${c.title}"${c.subtitle ? ` (${c.subtitle})` : ''} معناها:`, def, others.map((x) => x.points[0]), def));
      push(make(`f_d2t_${key}_${i}`, base, 2, `${def.replace(/[.。]$/, '')} — ده اسمه إيه؟`, c.title, others.map((x) => x.title), `${c.title}${c.subtitle ? ` (${c.subtitle})` : ''}.`));
      if (c.subtitle && /[A-Za-z]/.test(c.subtitle)) {
        push(make(`f_e2a_${key}_${i}`, base, 1, `"${c.subtitle}" بالعربي:`, c.title, others.map((x) => x.title), `${c.subtitle} = ${c.title}.`));
        const enOthers = others.filter((x) => x.subtitle && /[A-Za-z]/.test(x.subtitle)).map((x) => x.subtitle!);
        push(make(`f_a2e_${key}_${i}`, base, 2, `"${c.title}" بالإنجليزي:`, c.subtitle, enOthers, `${c.title} = ${c.subtitle}.`));
      }
    });
  }
  if (b.kind === 'steps' && b.items.length >= 4) {
    b.items.forEach((s, i) => {
      const next = b.items[i + 1];
      if (next) push(make(`f_next_${key}_${i}`, base, 2, `بعد "${s.title}" على طول بتيجي خطوة إيه؟`, next.title, b.items.filter((x) => x !== next && x !== s).map((x) => x.title), `الترتيب: ${s.title} ← ${next.title}.`));
      const rand = mulberry32(hash(`${key}-s${i}`));
      push(make(`f_sdet_${key}_${i}`, base, 2, `"${s.detail.slice(0, 110)}" — دي خطوة إيه؟`, s.title, shuffle(b.items.filter((x) => x !== s), rand).map((x) => x.title), `${s.title}.`));
    });
  }
  return out;
}

let cache: Question[] | null = null;
/** All generated questions (computed once). */
export function factoryQuestions(): Question[] {
  if (!cache) {
    const all = [...menuQuestions(), ...lessonQuestions([...LEARNING_PATHS, ...PRO_TRACKS])];
    const seen = new Set<string>();
    cache = all.filter((q) => (seen.has(q.id) ? false : (seen.add(q.id), true)));
  }
  return cache;
}

/**
 * The short check at the end of a lesson: the lesson only counts once he answers it,
 * so clicking "next, next" without reading doesn't work. New random questions every try.
 */
export function lessonCheck(path: LearningPath, lessonId: string, rand: () => number, n = 3): Question[] {
  const lesson = path.lessons.find((l) => l.id === lessonId);
  if (!lesson) return [];
  const base: Base = { roles: ['all'], competency: path.competency, reference: `الأكاديمية – ${path.titleAr}` };
  const qs = lesson.blocks.flatMap((b, bi) => blockQuestions(`chk_${path.id}_${lesson.id}_${bi}`, b, base));
  // Lists: "which of these is from <list>?" — wrong answers come from other paths' lists, so they are clearly different.
  const foreign = [...LEARNING_PATHS, ...PRO_TRACKS].filter((p) => p.id !== path.id)
    .flatMap((p) => p.lessons.flatMap((l) => l.blocks.flatMap((b) => (b.kind === 'list' ? b.items : []))));
  lesson.blocks.forEach((b, bi) => {
    if (b.kind !== 'list' || b.items.length < 2) return;
    b.items.forEach((item, ii) => {
      const r = mulberry32(hash(`${path.id}-${lesson.id}-${bi}-${ii}`));
      const q = make(`chk_list_${path.id}_${lesson.id}_${bi}_${ii}`, base, 1, `أنهي واحدة من دول من الدرس${b.titleAr ? ` (${b.titleAr})` : ''}؟`, item, shuffle(foreign, r).slice(0, 3), item);
      if (q) qs.push(q);
    });
  });
  return shuffle(qs, rand).slice(0, n);
}

/** Seconds he must spend on a lesson before the check opens (about a fifth of its stated time, 30s–90s). */
export const lessonMinSeconds = (minutes: number) => Math.min(90, Math.max(30, Math.round(minutes * 12)));
