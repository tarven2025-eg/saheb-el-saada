import { DEFAULT_BRANCH } from './roles';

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
export const BRANCH_FILTERED: readonly string[] = ['employees', 'accessRequests', 'aiDrafts', ...BRANCH_STAMPED];

/** The employee a record belongs to. */
export function recordEmployee(col: string, id: string, data: { employeeId?: unknown } | undefined): string | null {
  if (typeof data?.employeeId === 'string' && data.employeeId) return data.employeeId;
  return KEYED_BY_EMPLOYEE.includes(col) ? id : null;
}

/** Records about nobody on the staff that carry their own branch: join requests, job candidates, surprise inspections, saved assistant drafts (none = the main branch). */
export const OWN_BRANCH_RECORDS: readonly string[] = ['accessRequests', 'candidates', 'sectionInspections', 'aiDrafts'];

/** Document id of something each branch has once (a week's off-days upload, a month's advances sheet…): the main branch keeps the plain id. */
export const branchDocId = (base: string, branch: string | null | undefined) => (branch && branch !== DEFAULT_BRANCH.id ? `${base}__${branch}` : base);

/**
 * Calls that answer about people, or save a sheet of them. While a manager looks at one branch the app sends it
 * with these (`_vb`) and the server sees that branch only, exactly like a manager tied to it.
 * Restaurant-wide actions (moving people, settings, permissions) are never here.
 */
export const VIEW_CALLS: ReadonlySet<string> = new Set([
  'managerToDo', 'getSetupProgress', 'getImpact', 'saveOpsMetrics', 'getTeamSkills', 'getWeeklyReport', 'aiAssistant', 'remindUntrained',
  'listCandidates', 'listStaffRequests', 'listLeaves', 'listPenalties', 'listDeductions', 'penaltyTargets', 'dailyRatingBoard',
  'sectionsOverview', 'sectionBoard', 'sectionAttendance', 'saveInspection', 'sectionUploadInfo',
  'listOffSchedule', 'readOffSchedulePhoto', 'saveOffSchedule', 'listAdvances', 'readAdvancesSheet', 'saveAdvances', 'markNoAdvances',
  'uploadDailyAttendance', 'uploadMonthAttendance', 'attendanceTemplate', 'uploadPayslips',
]);
