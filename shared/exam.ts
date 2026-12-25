import type { DiningType, ServiceStyle } from './profile';
/**
 * Question bank model + exam builder + grader (server-authoritative).
 */
import type { RoleFamily } from './roles';

export type QuestionType = 'mcq' | 'tf' | 'image' | 'ingredient' | 'scenario' | 'guest' | 'short' | 'oral';
export const QUESTION_TYPES: Record<QuestionType, string> = {
  mcq: 'اختيار من متعدد',
  tf: 'صح أو خطأ',
  image: 'تعرّف على الصورة',
  ingredient: 'تعرّف على المكونات',
  scenario: 'سيناريو',
  guest: 'تعامل مع ضيف',
  short: 'إجابة قصيرة',
  oral: 'سؤال شفهي',
};
export type Difficulty = 1 | 2 | 3;
export const DIFFICULTY_LABELS: Record<Difficulty, string> = { 1: 'سهل', 2: 'متوسط', 3: 'صعب' };
export type QuestionStatus = 'draft' | 'approved' | 'archived';

export const COMPETENCIES: Record<string, string> = {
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

export interface Question {
  id: string;
  type: QuestionType;
  roles: (RoleFamily | 'all')[];
  competency: string;
  difficulty: Difficulty;
  prompt: string;
  imageUrl?: string | null;
  choices?: string[]; // mcq/image/ingredient/scenario/guest
  /** mcq-like: index of correct choice; tf: boolean; short: accepted keywords; oral/scenario-open: rubric text */
  correct: number | boolean | string[] | string | null;
  explanation: string;
  /** A ready sentence to say to the guest in this situation («قول كده»). */
  say?: string | null;
  reference: string;
  status: QuestionStatus;
  author: string;
  lastReviewedAt: string | null;
  approvedBy?: string | null;
  menuItemId?: string | null;
  /** The branch whose bank it is in: a branch with a menu of its own. None = the main bank. */
  branchId?: string | null;
  /** Only for these positions (e.g. questions from one job description). */
  positions?: string[];
  source?: 'manual' | 'menu_generator' | 'academy_seed' | 'ai_draft' | 'job_description' | 'pro_knowledge' | 'scenario' | 'knowledge' | 'ladder' | 'situation';
  /** Ladder level 1–5 (captain ladder): served by the employee's own level. */
  level?: 1 | 2 | 3 | 4 | 5;
  /** Knowledge-bank topic (see data/knowledgeBank.ts). */
  topic?: string;
  /** Service style it belongs to (restaurant profile): the daily drill weights it by the restaurant's styles. */
  serviceStyle?: ServiceStyle;
  /** Kind of place (ظبّط إيفرا على مطعمك): only restaurants of this kind get it. */
  diningType?: DiningType;
  stats?: { attempts: number; correct: number; choiceCounts?: number[] | Record<string, number> };
}

export interface PoolRule { competency: string; difficulty?: Difficulty; count: number; types?: QuestionType[] }

export type ExamKind = 'monthly' | 'final' | 'rush' | 'academy' | 'surprise' | 'micro' | 'practice' | 'promotion';
export const EXAM_KINDS: Record<ExamKind, string> = {
  monthly: 'اختبار شهري',
  final: 'الاختبار النهائي',
  rush: 'تحدي ساعة الذروة الرسمي',
  academy: 'تقييم وحدة أكاديمية',
  surprise: 'تقييم مفاجئ',
  micro: 'تدريب أسبوعي قصير',
  practice: 'تدريب حر',
  promotion: 'امتحان ترقية',
};

export interface ExamTemplate {
  id: string;
  titleAr: string;
  kind: ExamKind;
  mode: 'official' | 'practice';
  roleFamilies: (RoleFamily | 'all')[];
  pools: PoolRule[];
  durationSeconds: number;
  passingPercent: number;
  maxAttempts: number;
  shuffleChoices: boolean;
  /** Number of answered questions randomly selected for oral follow-up by a manager. */
  oralFollowUps: number;
  /** Show correct answers & explanations only after submission. */
  reviewAfterSubmit: boolean;
  /** Requires a manager-opened group event (supervised mode). */
  supervisedOnly: boolean;
  moduleId?: string | null;
  active: boolean;
}

export interface SessionQuestion {
  qid: string;
  type: QuestionType;
  prompt: string;
  imageUrl?: string | null;
  choices?: string[]; // already shuffled for this session
  competency: string;
  difficulty: Difficulty;
  /** Daily training: how long he has for this question (it follows its length). */
  seconds?: number;
}

/** Server-only key for one session (stored where clients cannot read). */
export interface SessionKeyEntry { qid: string; correct: Question['correct']; choiceOrder?: number[]; type: QuestionType; explanation: string; /** «قول كده» */ say?: string | null; reference: string }

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface BuildResult {
  questions: SessionQuestion[];
  key: SessionKeyEntry[];
  versionId: string;
  shortages: string[];
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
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
export function buildExam(bank: Question[], tpl: Pick<ExamTemplate, 'pools' | 'shuffleChoices' | 'roleFamilies'>, rand: () => number, avoidIds: Set<string> = new Set()): BuildResult {
  const used = new Set<string>();
  const picked: Question[] = [];
  const shortages: string[] = [];
  const roleOk = (q: Question) => tpl.roleFamilies.includes('all') || q.roles.includes('all') || q.roles.some((r) => tpl.roleFamilies.includes(r));
  for (const rule of tpl.pools) {
    const eligible = bank.filter((q) =>
      q.status === 'approved' && !used.has(q.id) && q.competency === rule.competency && roleOk(q) &&
      (rule.difficulty == null || q.difficulty === rule.difficulty) && (!rule.types?.length || rule.types.includes(q.type)));
    const fresh = shuffle(eligible.filter((q) => !avoidIds.has(q.id)), rand);
    const seen = shuffle(eligible.filter((q) => avoidIds.has(q.id)), rand);
    const take = [...fresh, ...seen].slice(0, rule.count);
    if (take.length < rule.count) shortages.push(`${rule.competency}${rule.difficulty ? ` (صعوبة ${rule.difficulty})` : ''}: مطلوب ${rule.count} ومتاح ${take.length}`);
    take.forEach((q) => { used.add(q.id); picked.push(q); });
  }
  const ordered = shuffle(picked, rand);
  const questions: SessionQuestion[] = [];
  const key: SessionKeyEntry[] = [];
  for (const q of ordered) {
    let choices = q.choices;
    let choiceOrder: number[] | undefined;
    if (q.choices && q.choices.length) {
      choiceOrder = q.choices.map((_, i) => i);
      if (tpl.shuffleChoices) choiceOrder = shuffle(choiceOrder, rand);
      choices = choiceOrder.map((i) => q.choices![i]);
    }
    questions.push({ qid: q.id, type: q.type, prompt: q.prompt, imageUrl: q.imageUrl ?? null, choices, competency: q.competency, difficulty: q.difficulty });
    key.push({ qid: q.id, correct: q.correct, choiceOrder, type: q.type, explanation: q.explanation, reference: q.reference });
  }
  return { questions, key, versionId: hash(ordered.map((q) => q.id).sort().join('|')), shortages };
}

export type Answer = number | boolean | string | null;
export interface GradedItem {
  qid: string;
  competency: string;
  answer: Answer;
  correct: boolean | null; // null = needs manual grading
  autoGraded: boolean;
  points: number; // 0..1
}

const norm = (s: string) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();

export function gradeOne(q: SessionQuestion, k: SessionKeyEntry, answer: Answer): GradedItem {
  const base = { qid: q.qid, competency: q.competency, answer };
  if (answer === null || answer === undefined || answer === '') return { ...base, correct: false, autoGraded: true, points: 0 };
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
      if (typeof k.correct !== 'number' || typeof answer !== 'number') return { ...base, correct: null, autoGraded: false, points: 0 };
      const originalIdx = k.choiceOrder ? k.choiceOrder[answer] : answer;
      const ok = originalIdx === k.correct;
      return { ...base, correct: ok, autoGraded: true, points: ok ? 1 : 0 };
    }
  }
}

export interface GradeSummary {
  items: GradedItem[];
  percent: number;
  correctCount: number;
  total: number;
  pendingManual: number;
  menuCorrect: number;
  menuTotal: number;
  byCompetency: Record<string, { correct: number; total: number }>;
}

export function gradeSession(questions: SessionQuestion[], key: SessionKeyEntry[], answers: Record<string, Answer>): GradeSummary {
  const items = questions.map((q) => gradeOne(q, key.find((k) => k.qid === q.qid)!, answers[q.qid] ?? null));
  return summarize(items);
}

export function summarize(items: GradedItem[]): GradeSummary {
  const total = items.length;
  const correctCount = items.filter((i) => i.correct === true).length;
  const pendingManual = items.filter((i) => i.correct === null).length;
  const byCompetency: GradeSummary['byCompetency'] = {};
  for (const i of items) {
    const b = (byCompetency[i.competency] ??= { correct: 0, total: 0 });
    b.total++;
    if (i.correct) b.correct++;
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
export function pickOralFollowUps(items: GradedItem[], n: number, rand: () => number): string[] {
  return shuffle(items.filter((i) => i.answer !== null && i.autoGraded), rand).slice(0, n).map((i) => i.qid);
}

export function choiceCountsArray(c: number[] | Record<string, number> | undefined, n: number): number[] {
  if (!c) return [];
  if (Array.isArray(c)) return c;
  return Array.from({ length: n }, (_, i) => Number(c[String(i)] ?? 0));
}

/** Flags questions that look ambiguous from answer statistics. */
/**
 * The question bank of a branch. One with its own menu has its own questions (`own` = its id); the main branch and
 * the branches on its menu share the rest. A question about a dish that is no longer on the menu is left out.
 */
export function bankOf<T extends Pick<Question, 'branchId' | 'menuItemId'>>(all: T[], own: string | null, dishes: { id: string }[]): T[] {
  const onMenu = new Set(dishes.map((d) => d.id));
  return all.filter((q) => (q.branchId || null) === own && (!q.menuItemId || onMenu.has(q.menuItemId)));
}

export function ambiguityFlags(q: Question): string[] {
  const s = q.stats;
  const flags: string[] = [];
  if (!s || s.attempts < 10) return flags;
  const rate = s.correct / s.attempts;
  if (rate < 0.3) flags.push('نسبة إجابة صحيحة منخفضة جدًا (<30%) — راجع الصياغة أو مفتاح الإجابة');
  if (rate > 0.97) flags.push('سهل جدًا (>97%) — قد لا يميز بين المستويات');
  const counts = choiceCountsArray(s.choiceCounts, q.choices?.length ?? 0);
  if (counts.length && typeof q.correct === 'number') {
    const correctCount = counts[q.correct] ?? 0;
    const maxWrong = Math.max(0, ...counts.filter((_, i) => i !== q.correct));
    if (maxWrong >= correctCount && maxWrong > 0) flags.push('اختيار خاطئ يجذب إجابات أكثر من الصحيح — محتمل الالتباس');
  }
  return flags;
}

export function validateQuestion(q: Partial<Question>): string[] {
  const e: string[] = [];
  if (!q.prompt?.trim()) e.push('نص السؤال مطلوب');
  if (!q.competency) e.push('الكفاءة مطلوبة');
  if (!q.explanation?.trim()) e.push('الشرح مطلوب');
  if (!q.reference?.trim()) e.push('المرجع مطلوب');
  if (!q.roles?.length) e.push('حدد وظيفة واحدة على الأقل');
  if (['mcq', 'image', 'ingredient', 'scenario', 'guest'].includes(q.type ?? '')) {
    if (!q.choices || q.choices.length < 2 || q.choices.some((c) => !c.trim())) e.push('اختياران على الأقل بدون فراغات');
    if (typeof q.correct !== 'number' || q.correct < 0 || q.correct >= (q.choices?.length ?? 0)) e.push('حدد الإجابة الصحيحة');
  }
  if (q.type === 'tf' && typeof q.correct !== 'boolean') e.push('حدد صح أو خطأ');
  if (q.type === 'image' && !q.imageUrl) e.push('سؤال الصورة يحتاج صورة');
  return e;
}
