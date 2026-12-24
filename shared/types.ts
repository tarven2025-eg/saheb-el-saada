/** Firestore document shapes shared by the web app and Cloud Functions. */
import type { AccessRole, RoleFamily, DepartmentId } from './roles';
import type { CardState } from './srs';
import type { CompetencyRating, PracticalCategory } from './practical';
import type { KpiResult } from './kpi';
import type { SessionQuestion, ExamKind, Answer } from './exam';
import type { DayResult, Punch } from './attendance';

export type Ts = { seconds: number; nanoseconds: number } | Date | string | null;

export interface UserDoc {
  uid: string; email: string; displayName: string; photoURL?: string | null;
  employeeId: string | null; role: AccessRole | null; status: 'pending' | 'active' | 'suspended';
  createdAt?: Ts; lastLoginAt?: Ts;
}

export interface EmployeeDoc {
  /** Section set by management (otherwise it comes from the position — see shared/sections.ts). */
  section?: string | null;
  /** This employee manages a section (sees and acts on that section only). */
  managesSection?: string | null;
  /** The GM named him to upload a section's off-days table and advances sheet (e.g. the floor supervisor). */
  sectionDuty?: string | null;
  /** Steward only: where he works (picked by himself in his profile). */
  stewardArea?: 'floor' | 'kitchen' | 'bar';
  /** Salary the employee typed himself (positions with no salary set by the restaurant). Counts only once a manager confirms it. */
  selfPay?: { base: number; kpiBonus: number; status: 'pending' | 'confirmed' | 'rejected'; atMs: number; note?: string };
  /** Allowed to upload the weekly off-days table (جدول الإجازات). */
  canUploadOffSchedule?: boolean;
  /** Other ways this employee's name is written in attendance / off-day sheets. */
  sheetNames?: string[];
  /** Opened by a manager for this employee only; the promotion exam is closed otherwise. */
  promotionOpen?: { target: string; by?: string; byName?: string | null; at?: string } | null;
  promotionReady?: { target: string; percent: number; date: string } | null;
  id?: string;
  employeeCode: string; fullName: string; photoURL?: string | null; email: string | null;
  positionId: string; department: DepartmentId; family: RoleFamily; accessRole: AccessRole;
  branchId: string; /** manager tied to one branch by the GM (null = all branches) */ branchScope?: string | null; employmentDate: string | null; supervisorId: string | null; shiftId: string | null;
  deviceUserId: string | null; status: 'active' | 'suspended' | 'invited' | 'unlinked';
  uid: string | null; careerLevel: string; isDemo?: boolean; phone?: string | null; notes?: string | null;
  createdAt?: Ts; updatedAt?: Ts;
}

export interface TrainingProgressDoc {
  xp: number; xpDay?: string; xpToday?: number; badges: string[];
  cards: Record<string, CardState>;
  lessonsDone: Record<string, string>; exercisesDone: Record<string, { at: string; score?: number }>;
  rushBest?: number; challengeBest?: number; updatedAt?: Ts;
  streak?: number; lastActiveDay?: string; xpMonth?: string; xpThisMonth?: number;
}

export interface ExamSessionDoc {
  id?: string; templateId: string; titleAr: string; kind: ExamKind; mode: 'official' | 'practice';
  employeeId: string; uid: string | null; eventId: string | null; attemptNo: number; versionId: string;
  questions: SessionQuestion[]; status: 'in_progress' | 'submitted' | 'graded' | 'expired' | 'voided';
  startedAt?: Ts; expiresAtMs: number; submittedAt?: Ts; month: string; source: 'online' | 'paper';
  result?: { percent: number; correctCount: number; total: number; pendingManual: number; passed: boolean; menuCorrect: number; menuTotal: number; byCompetency: Record<string, { correct: number; total: number }> };
  review?: { qid: string; answer: Answer; correct: boolean | null; correctText: string; explanation: string; reference: string }[];
  oralFollowUps?: { qid: string; outcome: 'confirmed' | 'not_confirmed' | null; notes?: string; by?: string }[];
  integrityEvents?: { type: string; at: string }[];
  needsHumanReview?: boolean;
}

export interface PracticalAssessmentDoc {
  id?: string; employeeId: string; employeeName: string; templateId: string;
  type: 'observation' | 'monthly' | 'surprise' | 'final_practical'; date: string; shift: string; month: string;
  ratings: CompetencyRating[]; percent: number | null; byCategory: Partial<Record<PracticalCategory, number>>;
  observedSkill: string; specificBehavior: string; notes: string; recommendation: string;
  evaluatorUid: string; evaluatorName: string; evaluatorRole: AccessRole; countsTowardKpi: boolean;
  status: 'submitted' | 'voided'; surpriseId?: string | null; createdAt?: Ts;
  amendments?: { by: string; at: string; reason: string; before: unknown }[];
}

export interface MonthlyKpiDoc {
  employeeId: string; month: string; result: KpiResult; computedAt?: Ts; computedBy: string;
  locked: boolean; lockedBy?: string | null; lockedAt?: Ts; reopenHistory?: { by: string; at: string; reason: string }[];
  employeeName?: string; positionId?: string; department?: string;
}

export interface AttendanceDayDoc extends DayResult {
  employeeId: string; month: string; excused?: boolean; corrected?: boolean; penaltyDays?: number | null; penaltyByName?: string;
  /** Set when the day falls inside a leave his section manager gave ahead (see shared/leaves.ts). */
  leaveId?: string | null; leaveReason?: string | null; correctionIds?: string[]; computedAt?: Ts;
}
export type PunchDoc = Punch & { employeeId: string | null; receivedAt?: Ts; syncStatus: 'received' | 'processed' | 'unmatched'; verification: 'device' | 'imported_unverified' | 'manual_approved' };
