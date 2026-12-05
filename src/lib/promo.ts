import { IS_DEMO } from '@/lib/firebase';
import { growthPositions } from '@shared/positionFocus';
import type { EmployeeDoc } from '@shared/types';

/** The job the promotion exam is open for. Real site: only what a manager opened. Demo: open to everyone for showing. */
export function promotionTarget(emp: EmployeeDoc | null | undefined): string | null {
  if (emp?.promotionOpen?.target) return emp.promotionOpen.target;
  return IS_DEMO ? growthPositions(emp?.positionId)[0] ?? null : null;
}
