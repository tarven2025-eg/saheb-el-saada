/** Brigenza platform owners: see and manage every restaurant on the platform. */
export const PLATFORM_ADMINS = ['tarven2025@gmail.com'];
export const isPlatformAdmin = (email: string | null | undefined) => !!email && PLATFORM_ADMINS.includes(email.trim().toLowerCase());

/** approval: 'pending' while the platform owner reviews a new restaurant (only when approval is required). */
export type Approval = 'approved' | 'pending' | 'rejected';
export interface RestaurantGate { suspended?: boolean; approval?: Approval }
/** Why a restaurant is closed by the platform (null = open). */
export function platformBlock(r: RestaurantGate | undefined | null): 'review' | 'suspended' | null {
  if (!r) return null;
  if (r.suspended || r.approval === 'rejected') return 'suspended';
  if (r.approval === 'pending') return 'review';
  return null;
}
