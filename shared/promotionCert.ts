/** Promotion certificate: issued when an employee moves up (higher job or higher career level). */
import { growthPositions } from './positionFocus';
import { CAREER_LEVELS } from './career';
import type { LogoTone } from './brand';

export interface PromotionCert {
  id: string;
  serial: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string | null;
  kind: 'position' | 'level';
  fromAr: string;
  toAr: string;
  date: string;
  restaurantName: string;
  /** Set when it was issued in the name of a branch that goes by its own name and logo. */
  brandBranch?: string;
  logo?: string | null;
  logoTone?: LogoTone;
  byName: string | null;
}

/** True when moving from → to is a step up the job ladder. */
export function isPositionUp(from?: string | null, to?: string | null): boolean {
  if (!from || !to || from === to) return false;
  const seen = new Set<string>(); const queue = [from];
  while (queue.length) {
    for (const next of growthPositions(queue.shift())) {
      if (next === to) return true;
      if (!seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  return false;
}

const levelIndex = (id?: string | null) => CAREER_LEVELS.findIndex((l) => l.id === id);
export const isLevelUp = (from?: string | null, to?: string | null) => levelIndex(to) > levelIndex(from) && levelIndex(from) >= 0;

export const certSerial = (year: string, n: number) => `${year}-${String(n).padStart(4, '0')}`;
