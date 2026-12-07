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
}

export const TRIAL_DAYS = 14;
export const GRACE_DAYS = 3;

export const PLANS: Record<'starter' | 'pro', { nameAr: string; priceUsd: number; maxEmployees: number; branchesIncluded: number; ai: boolean; featuresAr: string[] }> = {
  starter: { nameAr: 'الأساسية', priceUsd: 25, maxEmployees: 40, branchesIncluded: 1, ai: false, featuresAr: ['تدريب يومي وامتحانات', 'حضور وانصراف وKPI', 'لحد 40 موظف'] },
  pro: { nameAr: 'الاحترافية', priceUsd: 59, maxEmployees: 200, branchesIncluded: 1, ai: true, featuresAr: ['كل مميزات الأساسية', 'مساعد ذكاء اصطناعي للمدير', 'لحد 200 موظف', 'تقارير شهرية متقدمة'] },
};
export const EXTRA_BRANCH_USD = 15;
/** Prices are shown in Egyptian pounds; PayPal can't bill EGP, so it charges the USD equivalent. */
export const EGP_PER_USD = 50;
export const fmtEgp = (usd: number) => `${Math.round(usd * EGP_PER_USD).toLocaleString('en-US')} ج.م`;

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
