/**
 * Actions the manager's / supervisor's assistant can PROPOSE from a chat request
 * ("وزّع الويترز على المشرفين", "سجّل أحمد إذن النهارده", "ابعت رسالة للي متدربوش"...).
 *
 * The assistant never writes anything itself: each proposal is shown as a card, and only when the
 * user presses "نفّذ" the browser calls the same server function the normal page uses — with the
 * user's own permissions, checks and audit log. So the assistant can never do more than the user.
 */
import type { AccessRole } from './roles';
import type { SheetStatus } from './dailySheet';

export type AiActionKind =
  | 'assign_supervisor' | 'set_shift' | 'change_position' | 'set_access_role'
  | 'approve_join_requests' | 'reject_join_request'
  | 'add_employees' | 'import_employees_from_file'
  | 'upload_attendance_from_file' | 'set_attendance_day'
  | 'set_practical_score' | 'compute_kpi'
  | 'assign_training' | 'remind_untrained' | 'send_message'
  | 'set_employee_status';

export interface AiActionInputs {
  assign_supervisor: { employeeIds: string[]; supervisorId: string | null };
  set_shift: { employeeIds: string[]; shiftId: string | null };
  change_position: { employeeId: string; positionId: string; reason: string };
  set_access_role: { employeeId: string; accessRole: 'staff' | 'supervisor' | 'manager' };
  approve_join_requests: { items: { uid: string; linkEmployeeId: string | null; positionId: string; supervisorId: string | null }[] };
  reject_join_request: { uid: string; reason: string };
  add_employees: { rows: { code: string; name: string; position: string }[] };
  /** Columns are 1-based, as shown to the assistant; rows after headerRow are employees. */
  import_employees_from_file: { headerRow: number; codeColumn: number; nameColumn: number; positionColumn: number | null };
  upload_attendance_from_file: { date: string };
  set_attendance_day: { employeeId: string; date: string; time: string | null; status: SheetStatus; note: string };
  set_practical_score: { employeeId: string; month: string; score: number; note: string };
  compute_kpi: { month: string };
  assign_training: { employeeIds: string[]; titleAr: string; dueDate: string | null; link: string | null };
  remind_untrained: Record<string, never>;
  send_message: { employeeIds: string[]; titleAr: string; bodyAr: string };
  set_employee_status: { employeeId: string; status: 'active' | 'suspended'; reason: string };
}

export interface ProposedAction<K extends AiActionKind = AiActionKind> {
  id: string;
  kind: K;
  /** One line written by the assistant, e.g. "توزيع 6 ويترز على المشرف أحمد". */
  summary: string;
  input: AiActionInputs[K];
  /** Readable details added by the server (names instead of ids). */
  details: string[];
}

export type ActionState = 'pending' | 'running' | 'done' | 'failed' | 'cancelled' | 'undone';

export const AI_ACTION_LABEL: Record<AiActionKind, string> = {
  assign_supervisor: 'توزيع على مشرف',
  set_shift: 'تحديد الوردية',
  change_position: 'تغيير الوظيفة',
  set_access_role: 'تغيير الصلاحية',
  approve_join_requests: 'قبول طلبات انضمام',
  reject_join_request: 'رفض طلب انضمام',
  add_employees: 'إضافة موظفين',
  import_employees_from_file: 'استيراد موظفين من الملف',
  upload_attendance_from_file: 'رفع حضور اليوم من الملف',
  set_attendance_day: 'تعديل حضور يوم',
  set_practical_score: 'درجة التقييم العملي',
  compute_kpi: 'حساب الـKPI',
  assign_training: 'إسناد تدريب',
  remind_untrained: 'تذكير اللي متدربوش',
  send_message: 'إرسال رسالة',
  set_employee_status: 'إيقاف / تفعيل حساب',
};

/** Lowest role that can run each action (the server function checks again). */
export const AI_ACTION_MIN_ROLE: Record<AiActionKind, AccessRole> = {
  assign_supervisor: 'manager',
  set_shift: 'manager',
  change_position: 'manager',
  set_access_role: 'manager',
  approve_join_requests: 'manager',
  reject_join_request: 'manager',
  add_employees: 'manager',
  import_employees_from_file: 'manager',
  upload_attendance_from_file: 'supervisor',
  set_attendance_day: 'supervisor',
  set_practical_score: 'manager',
  compute_kpi: 'manager',
  assign_training: 'supervisor',
  remind_untrained: 'supervisor',
  send_message: 'supervisor',
  set_employee_status: 'manager',
};

/** Actions that deserve a second look before running (shown in red). */
export const AI_ACTION_SENSITIVE: AiActionKind[] = ['set_employee_status', 'set_access_role', 'reject_join_request'];

/** Turns an attached sheet into text the assistant can read: numbered rows, cells separated by " | ". */
export function sheetToText(name: string, rows: unknown[][], maxRows = 400, maxChars = 30000): string {
  const cell = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 16).replace('T', ' ') : String(v ?? '').replace(/\s+/g, ' ').trim());
  const lines: string[] = [];
  let chars = 0;
  const used = rows.filter((r) => Array.isArray(r) && r.some((c) => cell(c)));
  for (let i = 0; i < Math.min(rows.length, maxRows); i++) {
    const r = rows[i];
    if (!Array.isArray(r) || !r.some((c) => cell(c))) continue;
    const line = `صف ${i + 1}: ${r.map(cell).join(' | ')}`;
    if (chars + line.length > maxChars) { lines.push('… (الملف أطول من كده، اتقطع هنا)'); break; }
    lines.push(line);
    chars += line.length;
  }
  return `📎 ملف مرفق: ${name} — ${used.length} صف (رقم العمود = ترتيب الخانة في السطر: أول خانة = 1، والخانات الفاضية محسوبة)\n${lines.join('\n')}`;
}

/** Employees from an attached sheet using the column numbers the assistant chose. */
export function rowsFromColumns(rows: unknown[][], a: AiActionInputs['import_employees_from_file']) {
  const v = (r: unknown[], col: number | null) => (col && col >= 1 ? String(r[col - 1] ?? '').trim() : '');
  return rows.slice(Math.max(0, a.headerRow))
    .filter((r) => Array.isArray(r))
    .map((r) => ({ code: v(r, a.codeColumn), name: v(r, a.nameColumn), position: v(r, a.positionColumn) }))
    .filter((x) => x.code || x.name);
}
