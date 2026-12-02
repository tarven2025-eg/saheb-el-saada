/**
 * Checks one action the assistant proposed and builds its card (names instead of ids).
 * Pure: used by the Cloud Function and by the preview copy.
 */
import { AI_ACTION_MIN_ROLE, type AiActionInputs, type AiActionKind, type ProposedAction } from './aiActions';
import { atLeast, positionById, type AccessRole } from './roles';

const isDate = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
const isMonth = (m: unknown): m is string => typeof m === 'string' && /^\d{4}-\d{2}$/.test(m);

export interface ScopeEmployee { name: string; code: string; supervisorId: string | null; uid: string | null; accessRole: AccessRole; positionId: string }
export interface AiScope {
  role: AccessRole;
  eid: string;
  employees: Map<string, ScopeEmployee>;
  shifts: Map<string, string>;
  requests: Map<string, { name: string; matchedEmployeeId: string | null }>;
  hasFile: boolean;
}

type Result = { ok: true; action: ProposedAction } | { ok: false; error: string };

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Checks one proposal and builds its card. Errors go back to the model so it can fix them. */
export function propose(name: string, raw: unknown, scope: AiScope, id: string): Result {
  const kind = name as AiActionKind;
  if (!(kind in AI_ACTION_MIN_ROLE)) return { ok: false, error: 'أداة مش معروفة.' };
  if (!atLeast(scope.role, AI_ACTION_MIN_ROLE[kind])) return { ok: false, error: 'الإجراء ده مش من صلاحية المستخدم.' };
  const inp = (raw ?? {}) as Record<string, unknown> & { summary?: unknown };
  const summary = String(inp.summary ?? '').trim().slice(0, 300) || 'إجراء';
  const details: string[] = [];
  const err = (e: string): Result => ({ ok: false, error: e });
  const emp = (eid: unknown) => (typeof eid === 'string' ? scope.employees.get(eid) : undefined);
  const names = (ids: string[]) => {
    const n = ids.map((x) => scope.employees.get(x)?.name ?? x);
    return n.length > 15 ? `${n.slice(0, 15).join('، ')} و${n.length - 15} كمان` : n.join('، ');
  };
  const idList = (v: unknown): string[] | string => {
    const list = Array.from(new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []));
    if (!list.length) return 'لازم تحدد موظف واحد على الأقل.';
    if (list.length > 300) return 'أكتر من 300 موظف في إجراء واحد.';
    const bad = list.filter((x) => !scope.employees.has(x));
    if (bad.length) return `ids دي مش موجودة في بيانات المستخدم: ${bad.slice(0, 5).join('، ')}. استخدم الـid اللي بين [id:...] بالظبط.`;
    return list;
  };
  const one = (v: unknown) => {
    const e = emp(v);
    return e ? null : `الموظف ${String(v)} مش موجود في البيانات. استخدم الـid بالظبط.`;
  };
  let input: AiActionInputs[AiActionKind];

  switch (kind) {
    case 'assign_supervisor': {
      const ids = idList(inp.employeeIds);
      if (typeof ids === 'string') return err(ids);
      const sup = inp.supervisorId == null ? null : String(inp.supervisorId);
      if (sup) {
        const s = emp(sup);
        if (!s || !['supervisor', 'manager', 'gm'].includes(s.accessRole)) return err('المشرف لازم يكون موظف صلاحيته مشرف أو مدير. لو لسه مش مشرف اقترح set_access_role الأول.');
        if (ids.includes(sup)) return err('مينفعش الموظف يكون مشرف على نفسه.');
        details.push(`المشرف: ${s.name}`);
      } else details.push('من غير مشرف');
      details.push(`الموظفين (${ids.length}): ${names(ids)}`);
      input = { employeeIds: ids, supervisorId: sup };
      break;
    }
    case 'set_shift': {
      const ids = idList(inp.employeeIds);
      if (typeof ids === 'string') return err(ids);
      const sh = inp.shiftId == null ? null : String(inp.shiftId);
      if (sh && !scope.shifts.has(sh)) return err(`الوردية ${sh} مش موجودة. الورديات المتاحة: ${[...scope.shifts.keys()].join('، ')}`);
      details.push(`الوردية: ${sh ? scope.shifts.get(sh) : 'من غير وردية'}`, `الموظفين (${ids.length}): ${names(ids)}`);
      input = { employeeIds: ids, shiftId: sh };
      break;
    }
    case 'change_position': {
      const e = one(inp.employeeId); if (e) return err(e);
      const p = positionById(String(inp.positionId));
      if (!p) return err('الوظيفة مش موجودة، استخدم id من قايمة الوظايف.');
      const reason = String(inp.reason ?? '').trim();
      if (!reason) return err('لازم سبب.');
      details.push(`${emp(inp.employeeId)!.name}: ${positionById(emp(inp.employeeId)!.positionId)?.titleAr ?? '—'} ← ${p.titleAr}`, `السبب: ${reason}`);
      input = { employeeId: String(inp.employeeId), positionId: p.id, reason };
      break;
    }
    case 'set_access_role': {
      const e = one(inp.employeeId); if (e) return err(e);
      const r = String(inp.accessRole);
      if (!['staff', 'supervisor', 'manager'].includes(r)) return err('الصلاحية غلط.');
      if (r === 'manager' && scope.role !== 'gm') return err('صلاحية المدير بيمنحها المدير العام بس.');
      if (inp.employeeId === scope.eid) return err('المستخدم مينفعش يغيّر صلاحيته بنفسه.');
      details.push(`${emp(inp.employeeId)!.name} ← ${{ staff: 'موظف', supervisor: 'مشرف', manager: 'مدير' }[r]}`);
      input = { employeeId: String(inp.employeeId), accessRole: r as 'staff' };
      break;
    }
    case 'approve_join_requests': {
      const items = Array.isArray(inp.items) ? (inp.items as Record<string, unknown>[]) : [];
      if (!items.length) return err('مفيش طلبات.');
      const out: AiActionInputs['approve_join_requests']['items'] = [];
      for (const it of items) {
        const rq = scope.requests.get(String(it.uid));
        if (!rq) return err(`الطلب ${String(it.uid)} مش موجود في الطلبات المستنية.`);
        const link = it.linkEmployeeId == null ? null : String(it.linkEmployeeId);
        if (link && (!emp(link) || emp(link)!.uid)) return err(`السجل ${link} مش متاح للربط (مش موجود أو مربوط بحساب).`);
        const p = positionById(String(it.positionId));
        if (!p) return err('وظيفة غلط في أحد الطلبات.');
        const sup = it.supervisorId == null ? null : String(it.supervisorId);
        if (sup && !emp(sup)) return err(`المشرف ${sup} مش موجود.`);
        out.push({ uid: String(it.uid), linkEmployeeId: link, positionId: p.id, supervisorId: sup });
        details.push(`${rq.name}${link ? ` ← سجل ${emp(link)!.name} (${emp(link)!.code})` : ' ← سجل جديد'}${sup ? ` · مشرفه ${emp(sup)!.name}` : ''}`);
      }
      input = { items: out };
      break;
    }
    case 'reject_join_request': {
      const rq = scope.requests.get(String(inp.uid));
      if (!rq) return err('الطلب مش موجود.');
      const reason = String(inp.reason ?? '').trim();
      if (!reason) return err('لازم سبب الرفض.');
      details.push(`${rq.name} — السبب: ${reason}`);
      input = { uid: String(inp.uid), reason };
      break;
    }
    case 'add_employees': {
      const rows = (Array.isArray(inp.rows) ? (inp.rows as Record<string, unknown>[]) : []).map((r) => ({ code: String(r.code ?? '').trim(), name: String(r.name ?? '').trim(), position: String(r.position ?? '').trim() })).filter((r) => r.code && r.name);
      if (!rows.length) return err('لازم كود واسم لكل موظف.');
      if (rows.length > 300) return err('أكتر من 300 موظف مرة واحدة.');
      details.push(`${rows.length} موظف: ${rows.slice(0, 10).map((r) => `${r.name} (${r.code})`).join('، ')}${rows.length > 10 ? ' …' : ''}`);
      input = { rows };
      break;
    }
    case 'import_employees_from_file': {
      if (!scope.hasFile) return err('مفيش ملف مرفق في المحادثة. اطلب من المستخدم يرفق الملف.');
      const n = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 60 ? (v as number) : NaN);
      const a = { headerRow: n(inp.headerRow), codeColumn: n(inp.codeColumn), nameColumn: n(inp.nameColumn), positionColumn: inp.positionColumn == null ? null : n(inp.positionColumn) };
      if ([a.headerRow, a.codeColumn, a.nameColumn].some(Number.isNaN) || a.codeColumn < 1 || a.nameColumn < 1 || (a.positionColumn !== null && (Number.isNaN(a.positionColumn) || a.positionColumn < 1))) return err('أرقام الصف/الأعمدة غلط.');
      details.push(`صف العناوين ${a.headerRow} · الكود عمود ${a.codeColumn} · الاسم عمود ${a.nameColumn}${a.positionColumn ? ` · الوظيفة عمود ${a.positionColumn}` : ''}`, 'الأكواد الموجودة قبل كده مش هتتكرر.');
      input = a as AiActionInputs['import_employees_from_file'];
      break;
    }
    case 'upload_attendance_from_file': {
      if (!scope.hasFile) return err('مفيش ملف مرفق في المحادثة. اطلب من المستخدم يرفق ملف الحضور.');
      if (!isDate(inp.date)) return err('التاريخ لازم يكون YYYY-MM-DD.');
      details.push(`يوم ${inp.date} — الموقع هيقرا الكود ووقت الحضور والحالة من الملف ويحسب التأخير لوحده.`);
      input = { date: inp.date };
      break;
    }
    case 'set_attendance_day': {
      const e = one(inp.employeeId); if (e) return err(e);
      if (!isDate(inp.date)) return err('التاريخ لازم يكون YYYY-MM-DD.');
      const time = inp.time == null || inp.time === '' ? null : String(inp.time);
      if (time && !TIME.test(time)) return err('الوقت لازم يكون HH:mm بنظام 24 ساعة.');
      const status = String(inp.status) as AiActionInputs['set_attendance_day']['status'];
      if (!['normal', 'permission', 'off', 'absent'].includes(status)) return err('الحالة غلط.');
      if (status === 'normal' && !time) return err('الحضور العادي محتاج وقت الحضور.');
      details.push(`${emp(inp.employeeId)!.name} — ${inp.date}: ${{ normal: 'حاضر', permission: 'إذن', off: 'أجازة', absent: 'غياب' }[status]}${time ? ` الساعة ${time}` : ''}${inp.note ? ` · ${String(inp.note)}` : ''}`);
      input = { employeeId: String(inp.employeeId), date: inp.date, time, status, note: String(inp.note ?? '').slice(0, 300) };
      break;
    }
    case 'set_practical_score': {
      const e = one(inp.employeeId); if (e) return err(e);
      if (!isMonth(inp.month)) return err('الشهر لازم يكون YYYY-MM.');
      const score = Number(inp.score);
      if (!(score >= 0 && score <= 100)) return err('الدرجة غلط.');
      details.push(`${emp(inp.employeeId)!.name} — ${inp.month}: ${score}${inp.note ? ` · ${String(inp.note)}` : ''}`);
      input = { employeeId: String(inp.employeeId), month: inp.month, score, note: String(inp.note ?? '').slice(0, 500) };
      break;
    }
    case 'compute_kpi': {
      if (!isMonth(inp.month)) return err('الشهر لازم يكون YYYY-MM.');
      details.push(`كل الموظفين — شهر ${inp.month} (الشهور المقفولة مش هتتغير)`);
      input = { month: inp.month };
      break;
    }
    case 'assign_training': {
      const ids = idList(inp.employeeIds);
      if (typeof ids === 'string') return err(ids);
      const titleAr = String(inp.titleAr ?? '').trim();
      if (!titleAr) return err('لازم عنوان التدريب.');
      const dueDate = inp.dueDate == null || inp.dueDate === '' ? null : String(inp.dueDate);
      if (dueDate && !isDate(dueDate)) return err('تاريخ التسليم لازم يكون YYYY-MM-DD.');
      const link = typeof inp.link === 'string' && inp.link.startsWith('/') ? inp.link : null;
      details.push(`"${titleAr}"${dueDate ? ` · لحد ${dueDate}` : ''}`, `الموظفين (${ids.length}): ${names(ids)}`);
      input = { employeeIds: ids, titleAr, dueDate, link };
      break;
    }
    case 'remind_untrained': {
      details.push(scope.role === 'supervisor' ? 'فريقك اللي لسه متدربش النهارده' : 'كل اللي لسه متدربوش النهارده');
      input = {};
      break;
    }
    case 'send_message': {
      const ids = idList(inp.employeeIds);
      if (typeof ids === 'string') return err(ids);
      const titleAr = String(inp.titleAr ?? '').trim();
      const bodyAr = String(inp.bodyAr ?? '').trim();
      if (!titleAr || !bodyAr) return err('لازم عنوان ونص للرسالة.');
      const noAcc = ids.filter((x) => !scope.employees.get(x)!.uid).length;
      details.push(`"${titleAr}": ${bodyAr}`, `لـ (${ids.length}): ${names(ids)}`, ...(noAcc ? [`${noAcc} منهم لسه مسجلوش في الموقع، فمش هتوصلهم.`] : []));
      input = { employeeIds: ids, titleAr: titleAr.slice(0, 120), bodyAr: bodyAr.slice(0, 1000) };
      break;
    }
    case 'set_employee_status': {
      const e = one(inp.employeeId); if (e) return err(e);
      if (inp.employeeId === scope.eid) return err('المستخدم مينفعش يوقف حسابه.');
      const status = inp.status === 'suspended' ? 'suspended' : 'active';
      const reason = String(inp.reason ?? '').trim();
      if (!reason) return err('لازم سبب.');
      details.push(`${status === 'suspended' ? 'إيقاف' : 'إعادة تفعيل'} حساب ${emp(inp.employeeId)!.name}`, `السبب: ${reason}`);
      input = { employeeId: String(inp.employeeId), status, reason };
      break;
    }
    default:
      return err('أداة مش معروفة.');
  }
  return { ok: true, action: { id, kind, summary, input, details } };
}
