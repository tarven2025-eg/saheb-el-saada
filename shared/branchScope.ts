/**
 * Records that carry the employee's branch (branchId) so a manager tied to one branch can only read
 * his branch's records. The server stamps it; the database rules check it.
 */
export const BRANCH_STAMPED = [
  'monthlyKPI', 'attendanceDays', 'attendancePunches', 'attendanceCorrections',
  'practicalAssessments', 'surpriseAssessments', 'practicalScores', 'examSessions',
  'developmentMeetings', 'developmentPlans', 'trainingAssignments',
  'floorChallenges', 'shiftChecklists', 'practiceAttempts', 'invites',
  'dailyDrills', 'missions', 'dailyStats', 'dailyTotals', 'skillStats', 'trainingProgress',
] as const;

/** Collections whose document id is the employee id (no employeeId field needed). */
export const KEYED_BY_EMPLOYEE: readonly string[] = ['trainingProgress', 'dailyTotals', 'skillStats'];

/** Collections a branch manager lists; the client adds where('branchId', '==', his branch) to these queries. */
export const BRANCH_FILTERED: readonly string[] = ['employees', 'accessRequests', ...BRANCH_STAMPED];

/** The employee a record belongs to. */
export function recordEmployee(col: string, id: string, data: { employeeId?: unknown } | undefined): string | null {
  if (typeof data?.employeeId === 'string' && data.employeeId) return data.employeeId;
  return KEYED_BY_EMPLOYEE.includes(col) ? id : null;
}
