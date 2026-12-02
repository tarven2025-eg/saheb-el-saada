/**
 * Runs an action the assistant proposed, after the user pressed "نفّذ".
 * Each action calls the same server function the normal page uses, so permissions, checks and the
 * audit log are exactly the same as doing it by hand.
 */
import { call, errorMessage } from './firebase';
import { parseSheet } from '@shared/dailySheet';
import { rowsFromColumns, type AiActionInputs, type ProposedAction } from '@shared/aiActions';

export interface ChatFile { name: string; rows: unknown[][] }

const NEED_FILE = 'الملف مش موجود في الصفحة دلوقتي (اتقفلت أو اتعملها تحديث). ارفقه تاني وقول للمساعد يجهز الخطوة من جديد.';

/** Runs fn for each item; keeps going on errors and reports them. */
async function each<T>(items: T[], label: (x: T) => string, fn: (x: T) => Promise<unknown>, doneAr: string) {
  const fails: string[] = [];
  for (const x of items) {
    try { await fn(x); } catch (e) { fails.push(`${label(x)}: ${errorMessage(e)}`); }
  }
  const ok = items.length - fails.length;
  if (!ok) throw new Error(fails.slice(0, 3).join(' · '));
  return `${doneAr} ${ok} من ${items.length}${fails.length ? ` — ماتعملش: ${fails.slice(0, 3).join(' · ')}` : ''}`;
}

export async function runAiAction(a: ProposedAction, file: ChatFile | null): Promise<string> {
  const reason = 'من المساعد الذكي';
  switch (a.kind) {
    case 'assign_supervisor': {
      const i = a.input as AiActionInputs['assign_supervisor'];
      return each(i.employeeIds, (x) => x, (id) => call('transferEmployee', { id, supervisorId: i.supervisorId, reason: `توزيع على مشرف (${reason})` }), 'اتوزع');
    }
    case 'set_shift': {
      const i = a.input as AiActionInputs['set_shift'];
      return each(i.employeeIds, (x) => x, (id) => call('updateEmployee', { id, patch: { shiftId: i.shiftId } }), 'اتحددت الوردية لـ');
    }
    case 'change_position': {
      const i = a.input as AiActionInputs['change_position'];
      await call('transferEmployee', { id: i.employeeId, positionId: i.positionId, reason: i.reason });
      return 'اتغيرت الوظيفة';
    }
    case 'set_access_role': {
      const i = a.input as AiActionInputs['set_access_role'];
      await call('updateEmployee', { id: i.employeeId, patch: { accessRole: i.accessRole } });
      return 'اتغيرت الصلاحية (هتظهر عنده أول ما يفتح الموقع تاني)';
    }
    case 'approve_join_requests': {
      const i = a.input as AiActionInputs['approve_join_requests'];
      return each(i.items, (x) => x.uid.slice(0, 6), (x) => call('reviewAccessRequest', { uid: x.uid, approve: true, accessRole: 'staff', linkEmployeeId: x.linkEmployeeId, positionId: x.positionId, supervisorId: x.supervisorId }), 'اتقبل');
    }
    case 'reject_join_request': {
      const i = a.input as AiActionInputs['reject_join_request'];
      await call('reviewAccessRequest', { uid: i.uid, approve: false, reason: i.reason });
      return 'اترفض الطلب';
    }
    case 'add_employees': {
      const i = a.input as AiActionInputs['add_employees'];
      const r = await call<{ added: number; skipped: { name: string; reason: string }[] }>('importEmployees', { rows: i.rows });
      return `اتضاف ${r.added} موظف${r.skipped.length ? ` — اتساب ${r.skipped.length} (${r.skipped.slice(0, 3).map((x) => `${x.name}: ${x.reason}`).join('، ')})` : ''}`;
    }
    case 'import_employees_from_file': {
      if (!file) throw new Error(NEED_FILE);
      const rows = rowsFromColumns(file.rows, a.input as AiActionInputs['import_employees_from_file']);
      if (!rows.length) throw new Error('مفيش صفوف موظفين تحت صف العناوين.');
      const r = await call<{ added: number; skipped: { name: string; reason: string }[] }>('importEmployees', { rows: rows.slice(0, 500) });
      return `اتضاف ${r.added} موظف للكشف${r.skipped.length ? ` — اتساب ${r.skipped.length} (موجودين قبل كده أو ناقصين)` : ''}`;
    }
    case 'upload_attendance_from_file': {
      if (!file) throw new Error(NEED_FILE);
      const i = a.input as AiActionInputs['upload_attendance_from_file'];
      const parsed = parseSheet(file.rows);
      if (!parsed.rows.length) throw new Error(parsed.errors[0] ?? 'مالقتش صفوف حضور في الملف.');
      const r = await call<{ saved: number; missing: unknown[] }>('uploadDailyAttendance', { date: i.date, rows: parsed.rows, fileName: file.name });
      return `اتسجل حضور ${r.saved} موظف ليوم ${i.date}${r.missing.length ? ` — ${r.missing.length} مش في الملف` : ''}`;
    }
    case 'set_attendance_day': {
      await call('editAttendanceDay', a.input);
      return 'اتسجل';
    }
    case 'set_practical_score': {
      await call('setPracticalScore', a.input);
      return 'اتسجلت الدرجة واتحسب الـKPI';
    }
    case 'compute_kpi': {
      const r = await call<{ computed: number; skippedLocked: number }>('computeMonthlyKpi', a.input);
      return `اتحسب KPI ${r.computed} موظف${r.skippedLocked ? ` (${r.skippedLocked} مقفول)` : ''}`;
    }
    case 'assign_training': {
      const i = a.input as AiActionInputs['assign_training'];
      const r = await call<{ created: number }>('assignTraining', { employeeIds: i.employeeIds, kind: 'custom', refId: 'ai_assistant', titleAr: i.titleAr, dueDate: i.dueDate ?? undefined, link: i.link ?? undefined });
      return `اتسند لـ ${r.created} موظف ووصلهم إشعار`;
    }
    case 'remind_untrained': {
      const r = await call<{ reminded: number }>('remindUntrained', {});
      return r.reminded ? `اتبعت تذكير لـ ${r.reminded}` : 'كله اتدرب النهارده 👏';
    }
    case 'send_message': {
      const r = await call<{ sent: number; noAccount: number }>('sendTeamMessage', a.input);
      return `اتبعتت لـ ${r.sent}${r.noAccount ? ` (${r.noAccount} لسه مسجلوش في الموقع)` : ''}`;
    }
    case 'set_employee_status': {
      const i = a.input as AiActionInputs['set_employee_status'];
      await call('setEmployeeStatus', { id: i.employeeId, status: i.status, reason: i.reason });
      return i.status === 'suspended' ? 'اتوقف الحساب' : 'اتفعّل الحساب';
    }
    default:
      throw new Error('إجراء مش معروف');
  }
}
