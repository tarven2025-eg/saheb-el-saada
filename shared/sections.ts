/**
 * Restaurant sections (أقسام) and how each one is evaluated.
 *
 * - Every employee belongs to one section. It comes from his position/department, and management can
 *   set it by hand (`employee.section`) — stewards must be placed in the section they work in.
 * - A section can have its own managers (`employee.managesSection`). A section manager sees and acts on
 *   the people of HIS section only (ratings, penalties, deductions) — never on another section,
 *   never on himself, never on a fellow manager.
 * - KPI track per section:
 *     floor / management / others → the standard KPI (training + floor practical + attendance).
 *     bar, kitchen, feteer        → 50% attendance, 20% section manager's rating, 30% surprise inspection
 *                                   by the GM / branch manager (one score for the whole section).
 *     shisha                      → 40% attendance, 60% shisha manager's rating.
 *   Training stays open for everyone, but in these tracks it never counts in the KPI.
 */
import { STEWARD_POSITIONS, POSITIONS, PENALTY_POSITIONS, isSaadaRules, type Position } from './roles';

export type SectionId = 'floor' | 'bar' | 'kitchen' | 'feteer' | 'shisha' | 'management';
export const SECTIONS: Record<SectionId, { ar: string; icon: string }> = {
  floor: { ar: 'الصالة', icon: '🍽️' },
  bar: { ar: 'البار', icon: '🍹' },
  kitchen: { ar: 'المطبخ', icon: '👨‍🍳' },
  feteer: { ar: 'الفطير', icon: '🥞' },
  shisha: { ar: 'الشيشة', icon: '💨' },
  management: { ar: 'الإدارة', icon: '🗂️' },
};
export const SECTION_IDS = Object.keys(SECTIONS) as SectionId[];
export const isSectionId = (v: unknown): v is SectionId => typeof v === 'string' && v in SECTIONS;
/** Sections that can have their own manager (and where stewards can be placed). */
export const MANAGED_SECTIONS: SectionId[] = ['floor', 'bar', 'kitchen', 'feteer', 'shisha'];

/** What a section manager is responsible for, shown when he is named and on his page. */
export function managerDuties(s: SectionId): string[] {
  const rate: Record<string, string> = {
    floor: 'يقيّم الويترز والكباتن كل يوم من «التقييم اليومي» — التقييم ده هو الجزء العملي في الـKPI بتاعهم.',
    bar: 'يقيّم كل واحد في القسم مرة في الشهر (20% من تقييمه)، والاستيورد كل يوم.',
    kitchen: 'يقيّم كل واحد في القسم مرة في الشهر (20% من تقييمه)، والاستيورد كل يوم.',
    feteer: 'يقيّم كل واحد في القسم مرة في الشهر (20% من تقييمه)، والاستيورد كل يوم.',
    shisha: 'يقيّم كل واحد في الشيشة مرة في الشهر — تقييمه 60% من تقييم الموظف.',
  };
  const out = [
    rate[s] ?? '',
    'يدّي جزاء أو خصم لموظفين قسمه بس، والإدارة بتشوف كل حاجة.',
    'يرفع جدول إجازات القسم كل أسبوع — لو السبت عدى من غير رفع بيوصله تذكير كل 3 ساعات.',
    'لو موظف في قسمه متسجل بوظيفة غلط، يصحّحها من «صحّح الوظيفة» جنب اسمه.',
    'يتابع حضور فريقه والتزامهم، ويبلّغ الإدارة بأي مشكلة.',
  ];
  if (s === 'floor') out.push('يتابع تدريب فريق الصالة اليومي ومهاراتهم، ويتأكد إن الخدمة ماشية صح في الرش.');
  if (INSPECTED_SECTIONS.includes(s)) out.push('نضافة القسم وترتيبه مسؤوليته: المدير العام بيعمل تشييك مفاجئ مرتين في الشهر ودرجته (30%) بتنزل على القسم كله.');
  return out.filter(Boolean);
}

const BAR_POS = ['bar_manager', 'head_bartender', 'bartender', 'bar_back', 'head_barista', 'barista'];
const KITCHEN_POS = ['executive_chef', 'kitchen_manager', 'sous_chef', 'chef_de_partie', 'pastry_chef', 'commis_chef', 'kitchen'];

/** Steward work (dishes, cleaning): rated by the section manager every day; everyone else once a month. */
export const isStewardWork = (e: { positionId?: string | null; department?: string | null }) =>
  STEWARD_POSITIONS.includes(e.positionId ?? '') || e.department === 'steward';

/** The section an employee belongs to when nobody set it by hand. null = must be placed by management (stewards). */
export function defaultSection(e: { positionId?: string | null; department?: string | null }): SectionId | null {
  const p = e.positionId ?? '', d = e.department ?? '';
  if (p === 'shisha' || d === 'shisha') return 'shisha';
  if (p === 'feteer_maker') return 'feteer';
  if (BAR_POS.includes(p) || d === 'bar' || d === 'barista') return 'bar';
  if (d === 'steward' || STEWARD_POSITIONS.includes(p)) return null;
  if (KITCHEN_POS.includes(p) || d === 'kitchen') return 'kitchen';
  if (d === 'management') return 'management';
  if (d === 'floor') return 'floor';
  return null;
}

export function sectionOf(e: { section?: unknown; positionId?: string | null; department?: string | null }): SectionId | null {
  return isSectionId(e.section) ? e.section : defaultSection(e);
}

/**
 * Jobs that open pages or powers by themselves (advances desk, ratings, penalties, management). Only management puts
 * someone in one of these, or takes him out of it.
 */
const POWER_JOBS = ['control', 'supervisor', ...PENALTY_POSITIONS];
export const isPowerJob = (positionId?: string | null) =>
  !!positionId && (POWER_JOBS.includes(positionId) || POSITIONS.find((p) => p.id === positionId)?.defaultAccess !== 'staff');

/** «صحّح الوظيفة»: the jobs of a section to pick from when somebody is written under the wrong one. */
export function sectionJobs(section: SectionId, rid: string | null | undefined, management: boolean): Position[] {
  const saada = isSaadaRules(rid);
  return POSITIONS.filter((p) => (defaultSection({ positionId: p.id, department: p.department }) === section || (section !== 'management' && STEWARD_POSITIONS.includes(p.id)))
    && p.defaultAccess === 'staff' && (management || !isPowerJob(p.id)) && !(p.id === 'kitchen' && !saada));
}

export type KpiTrack = 'standard' | 'section' | 'shisha';
export const INSPECTED_SECTIONS: SectionId[] = ['bar', 'kitchen', 'feteer'];
export function trackOf(section: SectionId | null): KpiTrack {
  if (section && INSPECTED_SECTIONS.includes(section)) return 'section';
  if (section === 'shisha') return 'shisha';
  return 'standard';
}
/** The KPI track of this employee in this restaurant (section tracks run for Saada's rules only). */
export const kpiTrackFor = (e: { section?: unknown; positionId?: string | null; department?: string | null } | null | undefined, rid: string | null | undefined): KpiTrack =>
  e && isSaadaRules(rid) ? trackOf(sectionOf(e)) : 'standard';
export const TRACK_NOTE: Record<Exclude<KpiTrack, 'standard'>, string> = {
  section: 'الـ KPI بتاعك: 50% مواعيد والتزام وغياب (من البصمة) + 20% تقييم مدير القسم + 30% تشييك مفاجئ على القسم كله. التدريبات بتعلّمك بس مش داخلة في الحساب.',
  shisha: 'الـ KPI بتاعك: 40% مواعيد والتزام وغياب (من البصمة) + 60% تقييم مدير الشيشة. التدريبات بتعلّمك بس مش داخلة في الحساب.',
};

/** Stewards outside a section can't be evaluated until management places them. */
export const needsSection = (e: { section?: unknown; positionId?: string | null; department?: string | null }) =>
  sectionOf(e) === null && isStewardWork(e);

/** The section manager's rating (1–5 on each point). */
export const SECTION_RATING_CRITERIA = [
  { id: 'clean', ar: 'نضافة المكان والأدوات' },
  { id: 'self', ar: 'النضافة الشخصية واليونيفورم' },
  { id: 'rules', ar: 'الالتزام باللوايح والقوانين' },
  { id: 'work', ar: 'جودة الشغل وسرعته' },
  { id: 'team', ar: 'الانضباط والتعاون مع الفريق' },
] as const;
export type SectionRatingKey = (typeof SECTION_RATING_CRITERIA)[number]['id'];

/** The surprise inspection of a whole section (1–5 on each point). */
export const INSPECTION_CRITERIA = [
  { id: 'clean', ar: 'نضافة القسم والأسطح والأرضيات' },
  { id: 'storage', ar: 'ترتيب ونضافة التخزين والتلاجات' },
  { id: 'safety', ar: 'سلامة الأكل والتواريخ والأدوات' },
  { id: 'rules', ar: 'التزام الموظفين باللوايح واليونيفورم' },
  { id: 'ready', ar: 'جاهزية القسم ونظام الشغل' },
] as const;
export type InspectionKey = (typeof INSPECTION_CRITERIA)[number]['id'];

/** 1–5 on every point → percent (1 = 0%, 5 = 100%). null when a point is missing or out of range. */
export function scorePercent(criteria: readonly { id: string }[], scores: Record<string, unknown> | null | undefined): number | null {
  const v = criteria.map((c) => Number(scores?.[c.id])).filter((x) => Number.isInteger(x) && x >= 1 && x <= 5);
  if (v.length !== criteria.length) return null;
  return Math.round(((v.reduce((s, x) => s + x, 0) / v.length - 1) / 4) * 1000) / 10;
}
/** Keeps only valid 1–5 integer scores for these criteria. */
export function cleanScores(criteria: readonly { id: string }[], raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  for (const c of criteria) { const v = Number(r[c.id]); if (Number.isInteger(v) && v >= 1 && v <= 5) out[c.id] = v; }
  return out;
}

/** Surprise inspections per section each pay month. */
export const INSPECTIONS_PER_MONTH = 2;

/**
 * Picks the surprise inspection days of a pay month for each inspected section: one in each half of the
 * month, different every month and between sections. Only days from `fromDate` on are used.
 * `rand` returns [0, 1).
 */
export function planInspections(cycleDays: string[], fromDate: string, sections: SectionId[], rand: () => number): Record<string, string[]> {
  const left = cycleDays.filter((d) => d >= fromDate);
  const out: Record<string, string[]> = {};
  if (!left.length) return out;
  const mid = Math.ceil(cycleDays.length / 2);
  const firstHalf = left.filter((d) => cycleDays.indexOf(d) < mid);
  const secondHalf = left.filter((d) => cycleDays.indexOf(d) >= mid);
  const pick = (xs: string[]) => xs[Math.min(xs.length - 1, Math.floor(rand() * xs.length))];
  for (const s of sections) {
    let days: string[];
    if (firstHalf.length && secondHalf.length) days = [pick(firstHalf), pick(secondHalf)];
    else {
      const pool = [...left];
      days = [];
      while (days.length < INSPECTIONS_PER_MONTH && pool.length) days.push(pool.splice(Math.floor(rand() * pool.length) % pool.length, 1)[0]);
    }
    out[s] = [...new Set(days)].sort();
  }
  return out;
}

/**
 * The section a supervisor gives penalties in (where sections are on): the section he manages or was named for,
 * else the section he was placed in by hand, else the floor (supervisors run the floor). null = not a supervisor.
 */
export function penaltySectionOf(e: { accessRole?: unknown; positionId?: unknown; managesSection?: unknown; sectionDuty?: unknown; section?: unknown } | null | undefined): SectionId | null {
  if (!e || !(e.accessRole === 'supervisor' || e.positionId === 'supervisor')) return null;
  for (const v of [e.managesSection, e.sectionDuty, e.section]) if (isSectionId(v) && v !== 'management') return v;
  return 'floor';
}

/* ───────── Section uploads: the weekly off-days table and the advances sheet (day 15) ───────── */

/** Sections that upload their own weekly off-days table (the advances sheet is the control desk's, restaurant-wide). */
export const UPLOAD_SECTIONS: SectionId[] = ['floor', 'bar', 'kitchen', 'feteer', 'shisha'];
/**
 * Who uploads for a section: its managers, plus whoever the GM named for it (`employee.sectionDuty`, e.g. the
 * floor supervisor for the floor, which has no section manager).
 */
export function uploadSectionsOf(e: { managesSection?: unknown; sectionDuty?: unknown } | null | undefined): SectionId[] {
  const out: SectionId[] = [];
  for (const v of [e?.sectionDuty, e?.managesSection]) if (isSectionId(v) && UPLOAD_SECTIONS.includes(v) && !out.includes(v)) out.push(v);
  return out;
}
export const isSectionUploader = (e: { managesSection?: unknown; sectionDuty?: unknown } | null | undefined, s: SectionId) => uploadSectionsOf(e).includes(s);

/** The day advances are uploaded. */
export const ADVANCES_DAY = 15;

/** Friendly nudges for a late off-days table (picked by day + hour so they rotate). */
export const OFF_NUDGES: [title: string, body: (sec: string) => string][] = [
  ['جدول الإجازات فين؟ 🗓️', (s) => `السبت عدّى وجدول إجازات ${s} لسه مترفعش. الناس مستنية تعرف أجازتها، ارفعه في دقيقة.`],
  ['الإجازات بتنادي عليك 😅', (s) => `فريق ${s} بيسأل: "هو أنا أجازتي إمتى؟" — إنت بس اللي معاك الإجابة. ارفع الجدول.`],
  ['محدش هياخد أجازة غير لما ترفع 😂', (s) => `جدول ${s} لسه في جيبك. صوّره أو ارفع الإكسيل وخلّص.`],
  ['تذكير رقم كام كده؟ 🙈', (s) => `جدول إجازات ${s} لسه متأخر. دقيقة واحدة وكل واحد يوصله يوم أجازته على تليفونه.`],
  ['الجدول زعلان إنه لسه عندك 📄', (s) => `ارفع جدول إجازات ${s} من صفحة جدول الإجازات — بالصورة أو بالملف.`],
];
export const ADV_NUDGES: [title: string, body: string][] = [
  ['النهارده يوم السلف 💵', 'ورقة السلف لسه مترفعتش. صوّرها وارفعها النهارده — بكره مش هينفع.'],
  ['ورقة السلف فين؟ 😅', 'فاضل كام ساعة على آخر يوم السلف. ارفع الورقة، ولو مفيش سلف دوس "مفيش سلف الشهر ده".'],
  ['آخر تذكير للسلف ⏳', 'لو ورقة السلف مترفعتش النهارده، السلف مش هتتخصم من المرتبات.'],
];
