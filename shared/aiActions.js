export const AI_ACTION_LABEL = {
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
export const AI_ACTION_MIN_ROLE = {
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
export const AI_ACTION_SENSITIVE = ['set_employee_status', 'set_access_role', 'reject_join_request'];
/** Turns an attached sheet into text the assistant can read: numbered rows, cells separated by " | ". */
export function sheetToText(name, rows, maxRows = 400, maxChars = 30000) {
    const cell = (v) => (v instanceof Date ? v.toISOString().slice(0, 16).replace('T', ' ') : String(v ?? '').replace(/\s+/g, ' ').trim());
    const lines = [];
    let chars = 0;
    const used = rows.filter((r) => Array.isArray(r) && r.some((c) => cell(c)));
    for (let i = 0; i < Math.min(rows.length, maxRows); i++) {
        const r = rows[i];
        if (!Array.isArray(r) || !r.some((c) => cell(c)))
            continue;
        const line = `صف ${i + 1}: ${r.map(cell).join(' | ')}`;
        if (chars + line.length > maxChars) {
            lines.push('… (الملف أطول من كده، اتقطع هنا)');
            break;
        }
        lines.push(line);
        chars += line.length;
    }
    return `📎 ملف مرفق: ${name} — ${used.length} صف (رقم العمود = ترتيب الخانة في السطر: أول خانة = 1، والخانات الفاضية محسوبة)\n${lines.join('\n')}`;
}
/** Employees from an attached sheet using the column numbers the assistant chose. */
export function rowsFromColumns(rows, a) {
    const v = (r, col) => (col && col >= 1 ? String(r[col - 1] ?? '').trim() : '');
    return rows.slice(Math.max(0, a.headerRow))
        .filter((r) => Array.isArray(r))
        .map((r) => ({ code: v(r, a.codeColumn), name: v(r, a.nameColumn), position: v(r, a.positionColumn) }))
        .filter((x) => x.code || x.name);
}
