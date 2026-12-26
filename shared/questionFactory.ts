/**
 * Question factory: thousands of training questions generated from the official menu
 * and from the academy lessons (terms, definitions, step order). Every question is
 * built from data already in the site, so nothing is invented, and ids are stable so
 * the daily drill can avoid repeating what an employee saw lately.
 *
 * Kinds:
 *  - menu: mostly what is INSIDE each item (see ingredients.ts) — prices are printed for the guest,
 *    the staff must know the components. Also: which section, odd one out, English name.
 *  - lessons: term → meaning, meaning → term, English ↔ Arabic, which step comes next.
 */
import { MENU_ITEMS, MENU_CATEGORIES, categoryById, type MenuItem } from './data/menu2026';
import { LEARNING_PATHS, type Block, type LearningPath } from './academy';
import { PRO_TRACKS, proDeptsFor } from './proKnowledge';
import { BUSSER_STYLE_TRACKS, STYLE_TRACKS, styleOfTrack, stylePositionsOf } from './serviceStyleContent';
import { DINING_TRACKS, diningOfTrack, diningPositions } from './diningContent';
import { JOB_DESCRIPTIONS } from './roles';
import { focusOf } from './positionFocus';
import { mulberry32, shuffle, type Question } from './exam';
import { ingredientQuestions, recipeNotes } from './ingredients';
import { knowledgeRows, topicById } from './data/knowledgeBank';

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

// ───────────────────────────── MENU ─────────────────────────────
const MAIN = MENU_ITEMS.filter((i) => !i.isAddon);
const nameCount = new Map<string, number>();
MAIN.forEach((i) => nameCount.set(i.nameAr, (nameCount.get(i.nameAr) ?? 0) + 1));
/** "مانجو" exists as a juice and a smoothie: say which one. */
const label = (i: MenuItem) => (nameCount.get(i.nameAr)! > 1 ? `${i.nameAr} (${categoryById(i.categoryId)?.nameAr})` : i.nameAr);
const mref = (i: MenuItem) => `منيو 2026 – صفحة ${i.page} – ${categoryById(i.categoryId)?.nameAr}`;
const mbase = (i: MenuItem): Base => ({ roles: ['all'], competency: 'menu', reference: mref(i), menuItemId: i.id });

function menuQuestions(): Question[] {
  const out: Question[] = [];
  const push = (q: Question | null) => { if (q) out.push(q); };
  for (const cat of MENU_CATEGORIES.filter((c) => c.group !== 'addons')) {
    const items = MAIN.filter((i) => i.categoryId === cat.id);
    if (items.length < 2) continue;
    items.forEach((a) => {
      const rand = mulberry32(hash(`menu-${a.id}`));
      const others = items.filter((x) => x.id !== a.id);
      // English name.
      const enPool = MAIN.filter((x) => x.categoryId !== a.categoryId || x.id !== a.id).map((x) => x.nameEn);
      push(make(`f_en_${a.id}`, mbase(a), 2, `الاسم الإنجليزي لـ "${label(a)}" في المنيو؟`, a.nameEn, shuffle(others.map((x) => x.nameEn).concat(enPool), rand).slice(0, 6), `في المنيو: ${a.nameEn}.`));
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
interface Owner { roles: Question['roles']; positions?: string[]; competency: string; reference: string; source: Question['source']; serviceStyle?: Question['serviceStyle']; diningType?: Question['diningType'] }

function ownerOf(path: LearningPath): Owner {
  const ref = `الأكاديمية – ${path.titleAr}`;
  const style = styleOfTrack(path.id);
  if (style) return { roles: ['all'], positions: stylePositionsOf(path.id), competency: path.competency, reference: ref, source: 'pro_knowledge', serviceStyle: style };
  const dining = diningOfTrack(path.id);
  if (dining) return { roles: ['all'], positions: diningPositions(dining), competency: path.competency, reference: ref, source: 'pro_knowledge', diningType: dining };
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
      lesson.blocks.forEach((b, bi) => blockQuestions(`${path.id}_${lesson.id}_${bi}`, b, base).forEach((q) => push(owner.serviceStyle ? { ...q, serviceStyle: owner.serviceStyle } : owner.diningType ? { ...q, diningType: owner.diningType } : q)));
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

/** The hand-written knowledge bank (service, guests, food safety, coffee, English…), one topic each. */
export function knowledgeQuestions(): Question[] {
  const out: Question[] = [];
  for (const r of knowledgeRows()) {
    const t = topicById(r.topic)!;
    const q = make(r.id, { roles: t.roles, competency: t.competency, reference: `بنك المعرفة – ${t.nameAr}`, source: 'knowledge' }, r.difficulty, r.prompt, r.correct, r.wrong, r.explanation);
    if (q) out.push({ ...q, source: 'knowledge', author: 'system:knowledge-bank', topic: r.topic, ...(r.say ? { say: r.say } : {}), ...(t.positions ? { positions: t.positions } : {}) });
  }
  return out;
}

let cache: { menu: string; notes: unknown; qs: Question[] } | null = null;
/** What the menu questions were built from: a branch with another menu on screen must not get the last one's dishes. */
export const menuKey = () => MENU_ITEMS.map((i) => `${i.id}:${i.descAr ?? ''}`).join('|');
/** All generated questions (computed once for the menu that is loaded and its approved recipes). */
export function factoryQuestions(): Question[] {
  const menu = menuKey(), notes = recipeNotes();
  if (cache?.menu !== menu || cache.notes !== notes) {
    const all = [...knowledgeQuestions(), ...ingredientQuestions(), ...menuQuestions(), ...lessonQuestions([...LEARNING_PATHS, ...PRO_TRACKS, ...STYLE_TRACKS, ...BUSSER_STYLE_TRACKS, ...DINING_TRACKS])];
    const seen = new Set<string>();
    cache = { menu, notes, qs: all.filter((q) => (seen.has(q.id) ? false : (seen.add(q.id), true))) };
  }
  return cache.qs;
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
