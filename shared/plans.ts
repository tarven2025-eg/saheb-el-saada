/** IVRA subscription plans. The restaurant manager pays; staff never see billing. */
export type PlanTier = 'trial' | 'starter' | 'pro' | 'lifetime';
export type PlanStatus = 'trial' | 'active' | 'past_due' | 'canceled' | 'lifetime';

export interface RestaurantPlan {
  tier: PlanTier;
  status: PlanStatus;
  trialEndsAtMs?: number | null;
  paidThroughMs?: number | null;
  extraBranches?: number;
  paypalSubscriptionId?: string | null;
  /** Lifetime accounts: the first branch is free; extra branches are a separate paid subscription, valid until this day. */
  branchesPaidThroughMs?: number | null;
  /** Extra branches the platform owner gave for free (on top of the included one). Any branch beyond them is paid. */
  freeBranches?: number;
}

export let TRIAL_DAYS = 14;
/** The trial length the owner set (owner console → إعدادات المنصة), shown on the public pages. */
export function applyTrialDays(n: number | null | undefined) { TRIAL_DAYS = typeof n === 'number' && n >= 1 && n <= 90 ? Math.round(n) : 14; }
export const GRACE_DAYS = 3;

/** Prices are fixed round Egyptian-pound amounts. PayPal can't bill EGP, so it charges the USD equivalent (usdOf). */
export const PLANS: Record<'starter' | 'pro', { nameAr: string; priceEgp: number; maxEmployees: number; branchesIncluded: number; ai: boolean; featuresAr: string[] }> = {
  starter: { nameAr: 'الأساسية', priceEgp: 3000, maxEmployees: 40, branchesIncluded: 1, ai: false, featuresAr: [
    'تدريب يومي لكل موظف على منيو مطعمك إنت',
    'دروس واختبارات مخصوصة لكل وظيفة',
    'حفظ المنيو: الأصناف والمكونات والأسعار',
    'شهادات للموظف كل ما يعدّي مستوى',
    'حضور وانصراف بيتحسب لوحده من شيت البصمة',
    'إجازات وسلف وجزاءات بموافقات واضحة',
    'كشف مرتبات جاهز بالحافز والخصومات',
    'تقييم KPI شهري لكل موظف',
    'مساعد يرد على أسئلة الموظفين 24 ساعة',
    'لحد 40 موظف · فرع واحد',
  ] },
  pro: { nameAr: 'الاحترافية', priceEgp: 7500, maxEmployees: 200, branchesIncluded: 1, ai: true, featuresAr: [
    'كل مميزات الأساسية',
    'مساعد ذكاء اصطناعي للمدير: يحلل فريقك ويقترح قرارات',
    'الأقسام: تقييم وتفتيش وخطة شغل لكل قسم',
    'خريطة مهارات الفريق: تعرف مين محتاج تدريب في إيه',
    'مسار تأهيل للموظف الجديد من أول يوم',
    'تقييم المشرفين لكل وردية',
    'تقارير KPI شهرية PDF جاهزة للطباعة',
    'ملف كامل للموظفين اللي سابوا الشغل',
    'لحد 200 موظف · فرع واحد',
  ] },
};
export let EXTRA_BRANCH_EGP = 2000;

/** Built-in plans, kept so the owner's edits (servioMeta/public.plans) can be undone. */
const BASE_PLANS = JSON.parse(JSON.stringify(PLANS)) as typeof PLANS;
const BASE_EXTRA = EXTRA_BRANCH_EGP;
type PlanEdit = { nameAr?: string; priceEgp?: number; maxEmployees?: number; featuresAr?: string[] };
/** Applies the owner's plan edits on top of the built-in plans (called on the client and the server when the config loads). */
export function applyPlanOverrides(o: { starter?: PlanEdit; pro?: PlanEdit; extraBranchEgp?: number } | null | undefined) {
  for (const k of ['starter', 'pro'] as const) {
    const e = o?.[k] ?? {};
    Object.assign(PLANS[k], JSON.parse(JSON.stringify(BASE_PLANS[k])));
    if (e.nameAr) PLANS[k].nameAr = e.nameAr;
    if (typeof e.priceEgp === 'number') PLANS[k].priceEgp = e.priceEgp;
    if (typeof e.maxEmployees === 'number') PLANS[k].maxEmployees = e.maxEmployees;
    if (e.featuresAr?.length) PLANS[k].featuresAr = [...e.featuresAr];
  }
  EXTRA_BRANCH_EGP = typeof o?.extraBranchEgp === 'number' ? o.extraBranchEgp : BASE_EXTRA;
}
/** The built-in values (shown next to the owner's edits). */
export const basePlans = () => ({ plans: BASE_PLANS, extraBranchEgp: BASE_EXTRA });
export const EGP_PER_USD = 56;
/** USD amount PayPal charges for an EGP price (2 decimals). */
export const usdOf = (egp: number) => Math.round((egp / EGP_PER_USD) * 100) / 100;
export const fmtEgp = (egp: number) => `${Math.round(egp).toLocaleString('en-US')} ج.م`;

/** Extra branches a restaurant may run on top of the included one. Lifetime accounts only get them while their branches subscription is paid. */
export function paidExtraBranches(p: RestaurantPlan | undefined | null, now = Date.now()): number {
  if (!p) return 0;
  if (p.tier === 'lifetime') return (p.branchesPaidThroughMs ?? 0) + GRACE_DAYS * 86400000 > now ? (p.extraBranches ?? 0) : 0;
  return p.extraBranches ?? 0;
}

/** Free extra branches the platform owner granted (0–10). */
export const freeBranchesOf = (p: RestaurantPlan | undefined | null) => Math.max(0, Math.min(10, Math.round(Number(p?.freeBranches) || 0)));

/** How many active branches a restaurant may run: the included one + free gifted ones + paid extra ones. */
export function branchesAllowed(p: RestaurantPlan | undefined | null, now = Date.now()): number {
  if (!p) return 1;
  return (PLANS[p.tier as 'starter' | 'pro']?.branchesIncluded ?? 1) + freeBranchesOf(p) + paidExtraBranches(p, now);
}

export function planActive(p: RestaurantPlan | undefined | null, now = Date.now()): boolean {
  if (!p) return false;
  if (p.status === 'lifetime') return true;
  // 'active' with no end date = a live PayPal subscription; with paidThroughMs = paid/granted until that day
  if (p.status === 'active' && !p.paidThroughMs) return true;
  const until = Math.max(p.trialEndsAtMs ?? 0, p.paidThroughMs ?? 0);
  return until + GRACE_DAYS * 86400000 > now;
}

export function trialDaysLeft(p: RestaurantPlan | undefined | null, now = Date.now()): number | null {
  if (!p || p.status !== 'trial' || !p.trialEndsAtMs) return null;
  return Math.max(0, Math.ceil((p.trialEndsAtMs - now) / 86400000));
}

/* ───────── What each plan opens ───────── */

/** Professional-plan features. The basic plan sees them with a lock; trial, lifetime and pro have them all. */
export const PRO_FEATURES = {
  ai: { ar: 'المساعد الذكي للمدير', routes: ['/ai'] },
  sections: { ar: 'الأقسام: تقييم وتفتيش وخطة شغل لكل قسم', routes: ['/sections', '/my-section'] },
  teamSkills: { ar: 'خريطة مهارات الفريق', routes: ['/team-skills'] },
  shiftRating: { ar: 'تقييم المشرفين لكل وردية', routes: ['/daily-rating'] },
  kpiReports: { ar: 'تقارير KPI شهرية جاهزة للطباعة', routes: ['/reports'] },
} as const;
export type ProFeature = keyof typeof PRO_FEATURES;

/** The professional feature a page belongs to, or null. */
export function proFeatureOfPath(path: string): ProFeature | null {
  for (const [k, f] of Object.entries(PRO_FEATURES)) if (f.routes.some((r) => path === r || path.startsWith(r + '/'))) return k as ProFeature;
  return null;
}

/** True when the plan opens professional features. `always`: restaurants the platform owner keeps fully open (e.g. Saheb El Saada). */
export function hasPro(p: RestaurantPlan | undefined | null, always = false): boolean {
  if (always || !p) return true;
  if (p.status === 'lifetime' || p.tier === 'lifetime' || p.tier === 'pro') return true;
  // still in the free trial (not yet paid for a plan): everything is open so they get used to it
  if (p.status === 'trial' || p.tier === 'trial') return true;
  return false;
}
