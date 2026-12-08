/**
 * Runs an action the assistant proposed, after the user pressed "نفّذ".
 * Each action calls the same server function the normal page uses, so permissions, checks and the
 * audit log are exactly the same as doing it by hand.
 */
import { doc, getDoc } from 'firebase/firestore';
import { call, db, errorMessage, tp } from './firebase';
import { parseEmployeeSheet, parseSheet } from '@shared/dailySheet';
import { rowsFromColumns } from '@shared/aiActions';
/** Employees from an attached sheet: by the column titles when the site recognises them, else by the columns the assistant chose. */
export function employeeRowsFromFile(file, a) {
    const byHeader = parseEmployeeSheet(file.rows);
    return (byHeader.rows.length ? byHeader.rows : rowsFromColumns(file.rows, a)).slice(0, 500);
}
/** A dry run on the server, so the card shows exactly what will happen before "نفّذ". */
export async function previewFileAction(a, file) {
    if (!file)
        return ['⚠️ الملف مش موجود في الصفحة دلوقتي — ارفقه تاني.'];
    if (a.kind === 'import_employees_from_file') {
        const rows = employeeRowsFromFile(file, a.input);
        if (!rows.length)
            return ['⚠️ مالقتش موظفين في الملف.'];
        const r = await call('importEmployees', { rows, dryRun: true });
        return [
            `هيتضاف ${r.toAdd.length} موظف: ${r.toAdd.slice(0, 6).map((x) => `${x.name} (${x.code})`).join('، ')}${r.toAdd.length > 6 ? ' …' : ''}`,
            ...(r.skipped.length ? [`هيتساب ${r.skipped.length}: ${r.skipped.slice(0, 4).map((x) => `${x.name || x.code} — ${x.reason}`).join('، ')}${r.skipped.length > 4 ? ' …' : ''}`] : []),
        ];
    }
    if (a.kind === 'upload_attendance_from_file') {
        const parsed = parseSheet(file.rows);
        if (!parsed.rows.length)
            return [`⚠️ ${parsed.errors[0] ?? 'مالقتش صفوف حضور في الملف.'}`];
        const i = a.input;
        const r = await call('uploadDailyAttendance', { date: i.date, rows: parsed.rows, dryRun: true, fileName: file.name });
        const bad = r.rows.filter((x) => x.problem);
        return [
            `${Object.entries(r.counts).map(([k, v]) => `${k}: ${v}`).join(' · ')}`,
            ...(bad.length ? [`⚠️ ${bad.length} سطر مش هيتسجل: ${bad.slice(0, 4).map((x) => `${x.name || x.code} (${x.problem})`).join('، ')}`] : []),
            ...(r.missing.length ? [`${r.missing.length} موظف مش في الملف`] : []),
        ];
    }
    return [];
}
async function employeeFields(ids, field) {
    const out = {};
    for (const id of ids)
        out[id] = (await getDoc(doc(db, tp('employees'), id))).get(field) ?? null;
    return out;
}
/** Reads the current values the action is about to change (only for actions that can be undone). */
async function snapshot(a) {
    switch (a.kind) {
        case 'assign_supervisor': return { kind: a.kind, before: await employeeFields(a.input.employeeIds, 'supervisorId') };
        case 'set_shift': return { kind: a.kind, before: await employeeFields(a.input.employeeIds, 'shiftId') };
        case 'change_position': return { kind: a.kind, before: await employeeFields([a.input.employeeId], 'positionId') };
        case 'set_access_role': return { kind: a.kind, before: await employeeFields([a.input.employeeId], 'accessRole') };
        case 'set_employee_status': return { kind: a.kind, before: await employeeFields([a.input.employeeId], 'status') };
        default: return null;
    }
}
const UNDO_REASON = 'تراجع عن إجراء المساعد الذكي';
/** Puts the old values back, through the same audited server functions. */
export async function undoAiAction(u) {
    const entries = Object.entries(u.before);
    switch (u.kind) {
        case 'assign_supervisor': return each(entries, ([id]) => id.slice(0, 6), ([id, v]) => call('transferEmployee', { id, supervisorId: v ?? null, reason: UNDO_REASON }), 'رجع لمشرفه القديم');
        case 'set_shift': return each(entries, ([id]) => id.slice(0, 6), ([id, v]) => call('updateEmployee', { id, patch: { shiftId: v ?? null } }), 'رجعت ورديته القديمة لـ');
        case 'change_position': return each(entries, ([id]) => id.slice(0, 6), ([id, v]) => call('transferEmployee', { id, positionId: v, reason: UNDO_REASON }), 'رجعت الوظيفة القديمة لـ');
        case 'set_access_role': return each(entries, ([id]) => id.slice(0, 6), ([id, v]) => call('updateEmployee', { id, patch: { accessRole: v } }), 'رجعت الصلاحية القديمة لـ');
        case 'set_employee_status': return each(entries, ([id]) => id.slice(0, 6), ([id, v]) => call('setEmployeeStatus', { id, status: v === 'suspended' ? 'suspended' : 'active', reason: UNDO_REASON }), 'رجعت حالة الحساب لـ');
        case 'approve_join_requests': return each(entries, ([id]) => id.slice(0, 6), ([id]) => call('unlinkAccount', { id, reason: UNDO_REASON }), 'اتفك ربط');
        default: throw new Error('الإجراء ده مالوش تراجع.');
    }
}
const NEED_FILE = 'الملف مش موجود في الصفحة دلوقتي (اتقفلت أو اتعملها تحديث). ارفقه تاني وقول للمساعد يجهز الخطوة من جديد.';
/** Runs fn for each item; keeps going on errors and reports them. */
async function each(items, label, fn, doneAr) {
    const fails = [];
    for (const x of items) {
        try {
            await fn(x);
        }
        catch (e) {
            fails.push(`${label(x)}: ${errorMessage(e)}`);
        }
    }
    const ok = items.length - fails.length;
    if (!ok)
        throw new Error(fails.slice(0, 3).join(' · '));
    return `${doneAr} ${ok} من ${items.length}${fails.length ? ` — ماتعملش: ${fails.slice(0, 3).join(' · ')}` : ''}`;
}
/** Runs the action and returns what to show, plus how to undo it when that's possible. */
export async function runAiAction(a, file) {
    const undo = await snapshot(a);
    if (a.kind === 'approve_join_requests') {
        const i = a.input;
        const linked = {};
        const result = await each(i.items, (x) => x.uid.slice(0, 6), async (x) => {
            const r = await call('reviewAccessRequest', { uid: x.uid, approve: true, accessRole: 'staff', linkEmployeeId: x.linkEmployeeId, positionId: x.positionId, supervisorId: x.supervisorId });
            if (r.employeeId)
                linked[r.employeeId] = true;
        }, 'اتقبل');
        return { result, undo: Object.keys(linked).length ? { kind: a.kind, before: linked } : null };
    }
    return { result: await runOne(a, file), undo };
}
async function runOne(a, file) {
    const reason = 'من المساعد الذكي';
    switch (a.kind) {
        case 'assign_supervisor': {
            const i = a.input;
            return each(i.employeeIds, (x) => x, (id) => call('transferEmployee', { id, supervisorId: i.supervisorId, reason: `توزيع على مشرف (${reason})` }), 'اتوزع');
        }
        case 'set_shift': {
            const i = a.input;
            return each(i.employeeIds, (x) => x, (id) => call('updateEmployee', { id, patch: { shiftId: i.shiftId } }), 'اتحددت الوردية لـ');
        }
        case 'change_position': {
            const i = a.input;
            await call('transferEmployee', { id: i.employeeId, positionId: i.positionId, reason: i.reason });
            return 'اتغيرت الوظيفة';
        }
        case 'set_access_role': {
            const i = a.input;
            await call('updateEmployee', { id: i.employeeId, patch: { accessRole: i.accessRole } });
            return 'اتغيرت الصلاحية (هتظهر عنده أول ما يفتح الموقع تاني)';
        }
        case 'reject_join_request': {
            const i = a.input;
            await call('reviewAccessRequest', { uid: i.uid, approve: false, reason: i.reason });
            return 'اترفض الطلب';
        }
        case 'add_employees': {
            const i = a.input;
            const r = await call('importEmployees', { rows: i.rows });
            return `اتضاف ${r.added} موظف${r.skipped.length ? ` — اتساب ${r.skipped.length} (${r.skipped.slice(0, 3).map((x) => `${x.name}: ${x.reason}`).join('، ')})` : ''}`;
        }
        case 'import_employees_from_file': {
            if (!file)
                throw new Error(NEED_FILE);
            const rows = employeeRowsFromFile(file, a.input);
            if (!rows.length)
                throw new Error('مفيش صفوف موظفين تحت صف العناوين.');
            const r = await call('importEmployees', { rows });
            return `اتضاف ${r.added} موظف للكشف${r.skipped.length ? ` — اتساب ${r.skipped.length} (موجودين قبل كده أو ناقصين)` : ''}`;
        }
        case 'upload_attendance_from_file': {
            if (!file)
                throw new Error(NEED_FILE);
            const i = a.input;
            const parsed = parseSheet(file.rows);
            if (!parsed.rows.length)
                throw new Error(parsed.errors[0] ?? 'مالقتش صفوف حضور في الملف.');
            const r = await call('uploadDailyAttendance', { date: i.date, rows: parsed.rows, fileName: file.name });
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
            const r = await call('computeMonthlyKpi', a.input);
            return `اتحسب KPI ${r.computed} موظف${r.skippedLocked ? ` (${r.skippedLocked} مقفول)` : ''}`;
        }
        case 'assign_training': {
            const i = a.input;
            const r = await call('assignTraining', { employeeIds: i.employeeIds, kind: 'custom', refId: 'ai_assistant', titleAr: i.titleAr, dueDate: i.dueDate ?? undefined, link: i.link ?? undefined });
            return `اتسند لـ ${r.created} موظف ووصلهم إشعار`;
        }
        case 'remind_untrained': {
            const r = await call('remindUntrained', {});
            return r.reminded ? `اتبعت تذكير لـ ${r.reminded}` : 'كله اتدرب النهارده 👏';
        }
        case 'send_message': {
            const r = await call('sendTeamMessage', a.input);
            return `اتبعتت لـ ${r.sent}${r.noAccount ? ` (${r.noAccount} لسه مسجلوش في الموقع)` : ''}`;
        }
        case 'set_employee_status': {
            const i = a.input;
            await call('setEmployeeStatus', { id: i.employeeId, status: i.status, reason: i.reason });
            return i.status === 'suspended' ? 'اتوقف الحساب' : 'اتفعّل الحساب';
        }
        default:
            throw new Error('إجراء مش معروف');
    }
}
