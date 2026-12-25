import type { LogoTone } from '@shared/brand';

/** The last account used on this device, so the sign-in screen can offer a one-tap "continue as …". No password is stored. */
export interface LastLogin { name: string; email: string; photo: string | null; method: 'google' | 'password'; restaurant: string | null; restaurantId: string | null; /** his branch's own logo, if it has one */ logo?: string | null; logoTone?: LogoTone }
const KEY = 'servio_last_login';

export function readLastLogin(): LastLogin | null {
  try { const v = localStorage.getItem(KEY); return v ? (JSON.parse(v) as LastLogin) : null; } catch { return null; }
}
export function saveLastLogin(v: LastLogin) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ }
}
export function forgetLastLogin() {
  try { localStorage.removeItem(KEY); } catch { /* private mode */ }
}
