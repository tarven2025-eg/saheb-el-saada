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

export type DepartmentId = 'management' | 'floor' | 'bar' | 'barista' | 'kitchen' | 'steward' | 'support';
export const DEPARTMENTS: Record<DepartmentId, { ar: string; en: string }> = {
  management: { ar: 'الإدارة', en: 'Management' },
  floor: { ar: 'الصالة', en: 'Floor' },
  bar: { ar: 'البار', en: 'Bar' },
  barista: { ar: 'الباريستا والكافيه', en: 'Barista & Café' },
  kitchen: { ar: 'المطبخ', en: 'Kitchen' },
  steward: { ar: 'الستيورد والهاوس', en: 'Steward & Housekeeping' },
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
  storekeeper: 'support',
  purchasing_officer: 'support',
  food_safety_officer: 'support',
};

/** Suggested (not enforced) access role when inviting someone into a position. */
const DEFAULT_ACCESS: Record<string, AccessRole> = {
  general_manager: 'gm',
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
  ...JOB_DESCRIPTIONS.map((j) => ({
    id: j.id,
    titleAr: j.titleAr,
    titleEn: j.titleEn,
    department: j.department,
    family: FAMILY_BY_POSITION[j.id] ?? 'waiter',
    defaultAccess: DEFAULT_ACCESS[j.id] ?? 'staff',
    hasJobDescription: true,
  })),
];

export const positionById = (id?: string | null) => POSITIONS.find((p) => p.id === id);
export const familyOfPosition = (id?: string | null): RoleFamily => (id && FAMILY_BY_POSITION[id]) || 'waiter';
export const jobDescriptionOf = (id?: string | null) => JOB_DESCRIPTIONS.find((j) => j.id === id);

/** Default branch identifier (configurable in Firestore `branches`). */
export const DEFAULT_BRANCH = { id: 'saada-main', code: 'SAADA2026', nameAr: 'صاحب السعادة – الفرع الرئيسي' };

/** Bootstrap main administrator. Verified by Cloud Functions against a verified Google email. */
export const BOOTSTRAP_ADMIN_EMAIL = 'tarven1900@gmail.com';
