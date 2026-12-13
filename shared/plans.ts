/** Servio subscription plans. The restaurant manager pays; staff never see billing. */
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
}

export const TRIAL_DAYS = 14;
export const GRACE_DAYS = 3;

/** Prices are fixed round Egyptian-pound amounts. PayPal can't bill EGP, so it charges the USD equivalent (usdOf). */
export const PLANS: Record<'starter' | 'pro', { nameAr: string; priceEgp: number; maxEmployees: number; branchesIncluded: number; ai: boolean; featuresAr: string[] }> = {
  starter: { nameAr: 'الأساسية', priceEgp: 3000, maxEmployees: 40, branchesIncluded: 1, ai: false, featuresAr: ['تدريب يومي وامتحانات', 'حضور وانصراف وKPI', 'لحد 40 موظف'] },
  pro: { nameAr: 'الاحترافية', priceEgp: 7500, maxEmployees: 200, branchesIncluded: 1, ai: true, featuresAr: ['كل مميزات الأساسية', 'مساعد ذكاء اصطناعي للمدير', 'لحد 200 موظف', 'تقارير شهرية متقدمة'] },
};
export const EXTRA_BRANCH_EGP = 2000;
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
