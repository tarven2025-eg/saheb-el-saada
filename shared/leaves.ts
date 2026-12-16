/**
 * Leave given ahead (إذن غياب لفترة): a section manager (for his own section) or management marks a
 * period — e.g. 10 days of exams. Any absence inside it is not «غياب بدون إذن» (no 3-day penalty):
 * it uses the employee's monthly days off first, then each remaining day is an absence with permission (one day).
 */
export type LeaveReason = 'exams' | 'sick' | 'family' | 'other';
export const LEAVE_REASONS: Record<LeaveReason, { ar: string; icon: string }> = {
  exams: { ar: 'امتحانات', icon: '📚' },
  sick: { ar: 'مرضي', icon: '🤒' },
  family: { ar: 'ظرف عائلي', icon: '🏠' },
  other: { ar: 'سبب تاني', icon: '📝' },
};
export const isLeaveReason = (v: unknown): v is LeaveReason => typeof v === 'string' && v in LEAVE_REASONS;
/** Longest single leave, and how far back one can be given. */
export const LEAVE_MAX_DAYS = 60;
export const LEAVE_BACK_DAYS = 62;

export interface LeavePermit {
  id?: string;
  employeeId: string; employeeName: string; employeeCode: string; section: string | null;
  from: string; to: string; reason: LeaveReason; note: string;
  status: 'active' | 'cancelled';
  byUid: string; byName: string; atMs: number;
  cancelledByName?: string | null; cancelledAtMs?: number | null;
}

/** Days from `from` to `to`, both included. */
export function leaveDays(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}
export const leaveLabel = (p: Pick<LeavePermit, 'reason' | 'note'>) => (p.reason === 'other' && p.note ? p.note : LEAVE_REASONS[p.reason]?.ar ?? 'إذن');

/** The active leave covering this employee on this date, if any. */
export function leaveOn<T extends Pick<LeavePermit, 'employeeId' | 'from' | 'to' | 'status'>>(permits: T[], employeeId: string, date: string): T | null {
  return permits.find((p) => p.status === 'active' && p.employeeId === employeeId && p.from <= date && date <= p.to) ?? null;
}
