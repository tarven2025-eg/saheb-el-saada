import jobDescriptions from './data/jobDescriptions.json';

/**
 * Access roles (authorization level, stored as Firebase custom claim `role`).
 * Job positions (what the employee does) are separate — see POSITIONS.
 */
export type AccessRole = 'gm' | 'manager' | 'supervisor' | 'staff';

/** The word "المالك" is shown only to the owner himself; everyone else sees "الإدارة العليا". */
export const roleLabel = (role: AccessRole | null | undefined, self = false) => (!role ? '' : role === 'gm' && self ? 'صاحب المطعم' : ACCESS_ROLES[role].ar);

export const ACCESS_ROLES: Record<AccessRole, { ar: string; en: string; rank: number }> = {
  gm: { ar: 'الإدارة العليا', en: 'Top management', rank: 4 },
  manager: { ar: 'مدير', en: 'Manager', rank: 3 },
  supervisor: { ar: 'المشرف (رفع الحضور)', en: 'Attendance supervisor', rank: 2 },
  staff: { ar: 'موظف', en: 'Staff', rank: 1 },
};

export const isAccessRole = (r: unknown): r is AccessRole => typeof r === 'string' && r in ACCESS_ROLES;
export const roleRank = (r?: string | null) => (r && isAccessRole(r) ? ACCESS_ROLES[r].rank : 0);
export const atLeast = (r: string | null | undefined, min: AccessRole) => roleRank(r) >= ACCESS_ROLES[min].rank;

/**
 * Who gives penalties to anyone (not only one section): management (manager+), any supervisor, and anyone whose
 * job is a management / floor-supervisor job. A section manager below manager level gives penalties in his own
 * section only (see functions/src/sections.ts), and the GM can still name anyone with the "penalties" duty.
 */
export const PENALTY_POSITIONS = ['general_manager', 'branch_manager', 'restaurant_manager', 'assistant_manager', 'supervisor'];
export const givesPenaltiesToAll = (role: string | null | undefined, positionId: string | null | undefined, managesSection: unknown, sectionsOn = false) =>
  atLeast(role, 'manager') || (!managesSection && (sectionsOn
    // Where sections are on, a supervisor gives penalties in his own section only (see penaltySectionOf).
    ? !!positionId && positionId !== 'supervisor' && PENALTY_POSITIONS.includes(positionId)
    : atLeast(role, 'supervisor') || (!!positionId && PENALTY_POSITIONS.includes(positionId))));

/** The general manager (top management, or the person whose job is المدير العام) — he may edit anyone's job and file. */
export const isGeneralManager = (role: string | null | undefined, positionId: string | null | undefined) => role === 'gm' || positionId === 'general_manager';

/** Job-role families used for practical templates, question banks and training targeting. */
export type RoleFamily =
  | 'management' | 'captain' | 'waiter' | 'busboy' | 'cashier' | 'hospitality' | 'kitchen' | 'bar' | 'support';

export const ROLE_FAMILIES: Record<RoleFamily, { ar: string; en: string }> = {
  management: { ar: 'الإدارة', en: 'Manager' },
  captain: { ar: 'مشرف / كابتن', en: 'Supervisor / Captain' },
  waiter: { ar: 'ويتر', en: 'Waiter' },
  busboy: { ar: 'باص بوي / مساعد', en: 'Bus Boy' },
  cashier: { ar: 'كاشير', en: 'Cashier' },
  hospitality: { ar: 'الضيافة', en: 'Hospitality Staff' },
  kitchen: { ar: 'المطبخ', en: 'Kitchen Staff' },
  bar: { ar: 'البار والباريستا', en: 'Bar & Barista' },
  support: { ar: 'الدعم', en: 'Support' },
};

export type DepartmentId = 'management' | 'floor' | 'bar' | 'barista' | 'kitchen' | 'steward' | 'shisha' | 'support';
export const DEPARTMENTS: Record<DepartmentId, { ar: string; en: string }> = {
  management: { ar: 'الإدارة', en: 'Management' },
  floor: { ar: 'الصالة', en: 'Floor' },
  bar: { ar: 'البار', en: 'Bar' },
  barista: { ar: 'الباريستا والكافيه', en: 'Barista & Café' },
  kitchen: { ar: 'المطبخ', en: 'Kitchen' },
  steward: { ar: 'الستيورد والهاوس', en: 'Steward & Housekeeping' },
  shisha: { ar: 'الشيشة', en: 'Shisha' },
  support: { ar: 'الدعم', en: 'Support' },
};

export interface JobDescription {
  id: string;
  number: number;
  titleAr: string;
  titleEn: string;
  department: DepartmentId;
  reportsTo: string;
  supervises: string;
  summary: string;
  duties: string[];
  qualifications: string[];
  skills: string;
  environment: string;
  kpis: string;
  careerPath: string;
  trainingAreas: string;
  skillsList: string[];
  kpisList: string[];
  trainingAreasList: string[];
}

/** Source: owner-supplied "Job Descriptions" PDF (27 positions, 7 departments). */
export const JOB_DESCRIPTIONS = jobDescriptions as JobDescription[];

const FAMILY_BY_POSITION: Record<string, RoleFamily> = {
  general_manager: 'management',
  branch_manager: 'management',
  restaurant_manager: 'management',
  assistant_manager: 'management',
  bar_manager: 'management',
  executive_chef: 'kitchen',
  kitchen_manager: 'kitchen',
  supervisor: 'captain',
  captain: 'captain',
  head_bartender: 'bar',
  head_barista: 'bar',
  chief_steward: 'busboy',
  host: 'hospitality',
  housekeeping: 'hospitality',
  waiter: 'waiter',
  food_runner: 'waiter',
  busser: 'busboy',
  bar_back: 'busboy',
  steward: 'busboy',
  cashier: 'cashier',
  bartender: 'bar',
  barista: 'bar',
  sous_chef: 'kitchen',
  chef_de_partie: 'kitchen',
  pastry_chef: 'kitchen',
  feteer_maker: 'kitchen',
  commis_chef: 'kitchen',
  security: 'hospitality',
  control: 'waiter',
  storekeeper: 'support',
  purchasing_officer: 'support',
  food_safety_officer: 'support',
};

/** Suggested (not enforced) access role when inviting someone into a position. */
const DEFAULT_ACCESS: Record<string, AccessRole> = {
  general_manager: 'gm',
  branch_manager: 'manager',
  restaurant_manager: 'manager',
  assistant_manager: 'manager',
  bar_manager: 'manager',
  executive_chef: 'manager',
  kitchen_manager: 'manager',
  // Supervisor access (= "المشرف": uploads daily attendance, nothing else) is never a default:
  // the manager gives it to whoever uploads the sheet. Supervisors, captains and heads train like everyone.
};

export interface Position {
  id: string;
  titleAr: string;
  titleEn: string;
  department: DepartmentId;
  family: RoleFamily;
  defaultAccess: AccessRole;
  hasJobDescription: boolean;
}

export const POSITIONS: Position[] = [
  {
    id: 'general_manager', titleAr: 'المدير العام', titleEn: 'General Manager', department: 'management',
    family: 'management', defaultAccess: 'gm', hasJobDescription: false,
  },
  {
    // The branch manager: runs the whole branch (every section), above the restaurant manager.
    id: 'branch_manager', titleAr: 'مدير الفرع', titleEn: 'Branch Manager', department: 'management',
    family: 'management', defaultAccess: 'manager', hasJobDescription: false,
  },
  ...JOB_DESCRIPTIONS.map((j) => ({
    id: j.id,
    titleAr: j.titleAr,
    titleEn: j.titleEn,
    department: j.department,
    family: FAMILY_BY_POSITION[j.id] ?? 'waiter',
    defaultAccess: DEFAULT_ACCESS[j.id] ?? 'staff',
    hasJobDescription: true,
  })),
  {
    id: 'kitchen', titleAr: 'مطبخ', titleEn: 'Kitchen', department: 'kitchen',
    family: 'kitchen', defaultAccess: 'staff', hasJobDescription: false,
  },
  {
    id: 'shisha', titleAr: 'شيشة', titleEn: 'Shisha', department: 'shisha',
    family: 'hospitality', defaultAccess: 'staff', hasJobDescription: false,
  },
];

/** Steward section (dishes, chemicals, cleaning): their own training, no floor-service content. */
export const STEWARD_POSITIONS = ['steward', 'chief_steward', 'housekeeping'];
export const isStewardSection = (positionId?: string | null) => !!positionId && STEWARD_POSITIONS.includes(positionId);
/** What a steward is trained and tested on: hygiene, safety & teamwork, and his own job/craft. */
export const STEWARD_COMPETENCIES = ['haccp', 'operations', 'role'];

/** Saheb El Saada only: kitchen staff use the site for training only (no KPI, attendance, pay, off-days, penalties, advances). */
export const KITCHEN_TRAINING_TENANT = 'saada';
/** The live demo restaurant ('demo') mirrors Saheb El Saada's rules so the owner can try every position. */
export const DEMO_RID = 'demo';
export const isSaadaRules = (rid: string | null | undefined) => rid === KITCHEN_TRAINING_TENANT || rid === DEMO_RID;
/** Saheb El Saada: kitchen and cashier use the site for training only. */
export const TRAINING_ONLY_POSITIONS = ['kitchen', 'cashier'];
export const isTrainingOnly = (positionId: string | null | undefined, rid: string | null | undefined) => isSaadaRules(rid) && !!positionId && TRAINING_ONLY_POSITIONS.includes(positionId);
/** Positions Saheb El Saada doesn't use on the site at all. */
export const HIDDEN_AT_SAADA = ['security'];
/** The "مطبخ" position is offered only at Saheb El Saada; security is not offered there. */
export const positionsFor = (rid: string | null | undefined) => POSITIONS.filter((p) => (p.id !== 'kitchen' || isSaadaRules(rid)) && !(isSaadaRules(rid) && HIDDEN_AT_SAADA.includes(p.id)));

/** Where a steward works: he picks it in his profile and gets that area's training. */
export type StewardArea = 'floor' | 'kitchen' | 'bar';
export const STEWARD_AREAS: Record<StewardArea, string> = { floor: 'ستيوارد صالة', kitchen: 'ستيوارد مطبخ', bar: 'ستيوارد بار' };
export const isStewardArea = (v: unknown): v is StewardArea => v === 'floor' || v === 'kitchen' || v === 'bar';
/** Position key used for the promotion path: a steward's path depends on his area ("steward:bar"). */
export const posKey = (positionId?: string | null, stewardArea?: string | null) =>
  positionId && isStewardSection(positionId) && isStewardArea(stewardArea) ? `${positionId}:${stewardArea}` : positionId ?? null;
export const basePos = (key?: string | null) => (key ? key.split(':')[0] : key ?? null);
export const areaOf = (key?: string | null): StewardArea | null => { const a = key?.split(':')[1]; return isStewardArea(a) ? a : null; };

export const positionById = (id?: string | null) => POSITIONS.find((p) => p.id === id);
export const familyOfPosition = (id?: string | null): RoleFamily => (id && FAMILY_BY_POSITION[id]) || 'waiter';
export const jobDescriptionOf = (id?: string | null) => JOB_DESCRIPTIONS.find((j) => j.id === id);

/** Default branch identifier (configurable in Firestore `branches`). */
export const DEFAULT_BRANCH = { id: 'saada-main', code: 'SAADA2026', nameAr: 'صاحب السعادة – الفرع الرئيسي' };

/** Bootstrap main administrator. Verified by Cloud Functions against a verified Google email. */
export const BOOTSTRAP_ADMIN_EMAIL = 'tarven1900@gmail.com';

/**
 * Job titles as restaurants actually write them in their staff files → our position.
 * Checked before the loose title match, so "مدير" doesn't become المدير العام and "شيف" doesn't become الشيف التنفيذي.
 * Keys are compared after Arabic normalisation (أ/إ/آ → ا، ة → ه، ى → ي) and without spaces.
 */
const TITLE_SYNONYMS: Record<string, string> = {
  'مدير فرع': 'branch_manager', 'مدير الفرع': 'branch_manager', 'مدير مطعم': 'restaurant_manager', 'مدير': 'assistant_manager', 'مساعد مدير': 'assistant_manager', 'نائب مدير': 'assistant_manager',
  'سوبر فايزر': 'supervisor', 'سوبرفايزر': 'supervisor', 'مشرف': 'supervisor', 'مشرف صاله': 'supervisor',
  'كابتن': 'captain', 'كابتن صاله': 'captain', 'ويتر': 'waiter', 'جرسون': 'waiter', 'رانر': 'food_runner', 'فود رنر': 'food_runner', 'باسر': 'busser', 'باص بوي': 'busser', 'باص': 'busser', 'بص بوي': 'busser', 'باس بوي': 'busser',
  'هوست': 'host', 'هوستس': 'host', 'استقبال': 'host', 'كاشير': 'cashier', 'كول سنتر': 'cashier', 'خدمه عملاء': 'cashier',
  'مدير البار': 'bar_manager', 'مدير بار': 'bar_manager', 'هيد بار': 'head_bartender', 'بارتندر': 'bartender', 'بار': 'bartender', 'مساعد بار': 'bar_back', 'شيشه': 'bar_back', 'شيشة': 'bar_back',
  'باريستا': 'barista', 'هيد باريستا': 'head_barista',
  'شيف عمومي': 'executive_chef', 'شيف تنفيذي': 'executive_chef', 'اكزكتيف شيف': 'executive_chef', 'مدير مطبخ': 'kitchen_manager', 'مدير المطبخ': 'kitchen_manager', 'سو شيف': 'sous_chef', 'سوشيف': 'sous_chef',
  'شيف': 'chef_de_partie', 'شيف سخن': 'chef_de_partie', 'شيف شوايه': 'chef_de_partie', 'شيف شواية': 'chef_de_partie', 'شواي': 'chef_de_partie', 'جزار': 'chef_de_partie', 'شيف بارد': 'chef_de_partie',
  'مساعد شيف': 'commis_chef', 'مساعد شيف مطبخ': 'commis_chef', 'مساعد': 'commis_chef', 'سنتر كيتشن': 'commis_chef', 'كوميس': 'commis_chef',
  'شيف حلويات': 'pastry_chef', 'حلواني': 'pastry_chef', 'فطاطري': 'feteer_maker', 'مساعد باريستا': 'bar_back', 'شيف فطير': 'feteer_maker', 'هيد فطير': 'feteer_maker', 'فطير': 'feteer_maker',
  'ستيوارد': 'steward', 'استيوارد': 'steward', 'ستيورد': 'steward', 'ستيوارد مطبخ': 'steward', 'ستيوارد بار': 'steward', 'هيد ستيوارد': 'chief_steward', 'عامل نظافه': 'housekeeping', 'نظافه': 'housekeeping',
  'امين مخزن': 'storekeeper', 'مخزن': 'storekeeper', 'امن': 'security', 'الامن': 'security', 'سكيوريتي': 'security', 'كاميرا': 'security', 'كنترول': 'control', 'الكنترول': 'control', 'مشتريات': 'purchasing_officer', 'جوده': 'food_safety_officer',
};

const squash = (s: string) => s.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\sـ_\-/]+/g, '').trim();
const SYN = new Map(Object.entries(TITLE_SYNONYMS).map(([k, v]) => [squash(k), v]));

/** A job title from a staff file → position id (null when nothing fits). */
export function positionFromTitle(title: string): string | null {
  const t = squash(String(title ?? ''));
  if (!t) return null;
  const direct = SYN.get(t) ?? SYN.get(t.replace(/^ال/, ''));
  if (direct) return direct;
  const own = POSITIONS.find((p) => squash(p.titleAr).replace(/^ال/, '') === t.replace(/^ال/, ''));
  return own?.id ?? null;
}
