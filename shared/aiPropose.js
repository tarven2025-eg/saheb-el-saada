/**
 * Checks one action the assistant proposed and builds its card (names instead of ids).
 * Pure: used by the Cloud Function and by the preview copy.
 */
import { AI_ACTION_MIN_ROLE } from './aiActions';
import { atLeast, positionById } from './roles';
const isDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
const isMonth = (m) => typeof m === 'string' && /^\d{4}-\d{2}$/.test(m);
/** "أحمد علي (كود 105)" — how a person appears on every card. */
export function label(scope, id) {
    const e = scope.employees.get(id);
    return e ? `${e.name}${e.code ? ` (${e.code})` : ''}` : id;
}
/**
 * Picks employees by a rule instead of a hand-made list, so nobody is forgotten or added by mistake.
 * Never includes the user himself or the general manager. Returns an error text for a bad rule.
 */
export function resolveGroup(raw, scope) {
    if (raw == null)
        return [];
    const g = raw;
    const pos = Array.isArray(g.positionIds) && g.positionIds.length ? g.positionIds.map(String) : null;
    if (pos) {
        const bad = pos.filter((p) => !positionById(p));
        if (bad.length)
            return `وظايف مش موجودة: ${bad.join('، ')}. استخدم ids من قايمة الوظايف.`;
    }
    const sup = g.supervisorId == null ? null : String(g.supervisorId);
    if (sup && !scope.employees.has(sup))
        return `المشرف ${sup} مش موجود.`;
    if (!pos && !sup && !g.withoutSupervisor && !g.everyone)
        return 'المجموعة فاضية: حدد وظايف أو مشرف أو "من غير مشرف" أو everyone.';
    return [...scope.employees.entries()]
        .filter(([id, e]) => id !== scope.eid && e.accessRole !== 'gm')
        .filter(([, e]) => (!pos || pos.includes(e.positionId)) && (!sup || e.supervisorId === sup) && (!g.withoutSupervisor || !e.supervisorId))
        .map(([id]) => id);
}
/**
 * "وزّع ... على المشرفين بالتساوي": the split is computed here (not by the model), one card per supervisor.
 * Employees are taken in order of job then name, and each goes to the supervisor with the smallest team so far,
 * so every supervisor gets the same number (±1) and a fair mix of jobs.
 */
export function distribute(raw, scope) {
    const inp = (raw ?? {});
    const fromGroup = resolveGroup(inp.group, scope);
    if (typeof fromGroup === 'string')
        return { ok: false, error: fromGroup };
    const listed = Array.isArray(inp.employeeIds) ? inp.employeeIds.filter((x) => typeof x === 'string') : [];
    const bad = listed.filter((x) => !scope.employees.has(x));
    if (bad.length)
        return { ok: false, error: `ids مش موجودة: ${bad.slice(0, 5).join('، ')}` };
    const supIds = Array.isArray(inp.supervisorIds) && inp.supervisorIds.length
        ? inp.supervisorIds.map(String)
        : [...scope.employees.entries()].filter(([, e]) => e.accessRole === 'supervisor').map(([id]) => id);
    if (!supIds.length)
        return { ok: false, error: 'مفيش مشرفين. لازم يبقى فيه موظف صلاحيته مشرف الأول (set_access_role).' };
    for (const s of supIds) {
        const e = scope.employees.get(s);
        if (!e || !['supervisor', 'manager', 'gm'].includes(e.accessRole))
            return { ok: false, error: `${s} مش مشرف.` };
    }
    const people = Array.from(new Set([...listed, ...fromGroup])).filter((x) => !supIds.includes(x) && scope.employees.get(x).accessRole === 'staff');
    if (!people.length)
        return { ok: false, error: 'مفيش موظفين يتوزعوا بالشروط دي.' };
    const load = new Map(supIds.map((s) => [s, inp.countCurrentTeams ? [...scope.employees.values()].filter((e) => e.supervisorId === s && !people.some((p) => scope.employees.get(p) === e)).length : 0]));
    const byName = (a, b) => scope.employees.get(a).name.localeCompare(scope.employees.get(b).name, 'ar');
    const ordered = [...people].sort((a, b) => scope.employees.get(a).positionId.localeCompare(scope.employees.get(b).positionId) || byName(a, b));
    const supOrder = [...supIds].sort(byName);
    const plan = new Map(supOrder.map((s) => [s, []]));
    for (const p of ordered) {
        const target = supOrder.reduce((best, s) => (load.get(s) < load.get(best) ? s : best), supOrder[0]);
        plan.get(target).push(p);
        load.set(target, load.get(target) + 1);
    }
    return { ok: true, total: people.length, plan: supOrder.map((s) => ({ supervisorId: s, employeeIds: plan.get(s) })).filter((x) => x.employeeIds.length) };
}
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Checks one proposal and builds its card. Errors go back to the model so it can fix them. */
export function propose(name, raw, scope, id) {
    const kind = name;
    if (!(kind in AI_ACTION_MIN_ROLE))
        return { ok: false, error: 'أداة مش معروفة.' };
    if (!atLeast(scope.role, AI_ACTION_MIN_ROLE[kind]))
        return { ok: false, error: 'الإجراء ده مش من صلاحية المستخدم.' };
    const inp = (raw ?? {});
    const summary = String(inp.summary ?? '').trim().slice(0, 300) || 'إجراء';
    const details = [];
    const err = (e) => ({ ok: false, error: e });
    const emp = (eid) => (typeof eid === 'string' ? scope.employees.get(eid) : undefined);
    // Every person on a card is shown with name AND code, so the user can check exactly who is affected.
    const names = (ids) => {
        const n = ids.map((x) => label(scope, x));
        return n.length > 80 ? `${n.slice(0, 80).join('، ')} و${n.length - 80} كمان` : n.join('، ');
    };
    const idList = (v, group) => {
        const picked = resolveGroup(group, scope);
        if (typeof picked === 'string')
            return picked;
        const list = Array.from(new Set([...(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []), ...picked]));
        if (!list.length)
            return 'لازم تحدد موظف واحد على الأقل (ids أو group).';
        if (list.length > 300)
            return 'أكتر من 300 موظف في إجراء واحد.';
        const bad = list.filter((x) => !scope.employees.has(x));
        if (bad.length)
            return `ids دي مش موجودة في بيانات المستخدم: ${bad.slice(0, 5).join('، ')}. استخدم الـid اللي بين [id:...] بالظبط.`;
        return list;
    };
    const one = (v) => {
        const e = emp(v);
        return e ? null : `الموظف ${String(v)} مش موجود في البيانات. استخدم الـid بالظبط.`;
    };
    let input;
    switch (kind) {
        case 'assign_supervisor': {
            const ids = idList(inp.employeeIds);
            if (typeof ids === 'string')
                return err(ids);
            const sup = inp.supervisorId == null ? null : String(inp.supervisorId);
            if (sup) {
                const s = emp(sup);
                if (!s || !['supervisor', 'manager', 'gm'].includes(s.accessRole))
                    return err('المشرف لازم يكون موظف صلاحيته مشرف أو مدير. لو لسه مش مشرف اقترح set_access_role الأول.');
                if (ids.includes(sup))
                    return err('مينفعش الموظف يكون مشرف على نفسه.');
                details.push(`المشرف: ${label(scope, sup)}`);
            }
            else
                details.push('من غير مشرف');
            details.push(`الموظفين (${ids.length}): ${names(ids)}`);
            const moving = ids.filter((x) => scope.employees.get(x).supervisorId && scope.employees.get(x).supervisorId !== sup);
            if (moving.length)
                details.push(`منهم ${moving.length} هيتنقلوا من مشرف تاني: ${moving.slice(0, 20).map((x) => `${scope.employees.get(x).name} (كان مع ${scope.employees.get(scope.employees.get(x).supervisorId)?.name ?? 'مشرف تاني'})`).join('، ')}`);
            const same = ids.filter((x) => scope.employees.get(x).supervisorId === sup).length;
            if (same)
                details.push(`${same} أصلًا مع نفس المشرف (مش هيتغير حاجة ليهم).`);
            input = { employeeIds: ids, supervisorId: sup };
            break;
        }
        case 'set_shift': {
            const ids = idList(inp.employeeIds, inp.group);
            if (typeof ids === 'string')
                return err(ids);
            const sh = inp.shiftId == null ? null : String(inp.shiftId);
            if (sh && !scope.shifts.has(sh))
                return err(`الوردية ${sh} مش موجودة. الورديات المتاحة: ${[...scope.shifts.keys()].join('، ')}`);
            details.push(`الوردية: ${sh ? scope.shifts.get(sh) : 'من غير وردية'}`, `الموظفين (${ids.length}): ${names(ids)}`);
            input = { employeeIds: ids, shiftId: sh };
            break;
        }
        case 'change_position': {
            const e = one(inp.employeeId);
            if (e)
                return err(e);
            const p = positionById(String(inp.positionId));
            if (!p)
                return err('الوظيفة مش موجودة، استخدم id من قايمة الوظايف.');
            const reason = String(inp.reason ?? '').trim();
            if (!reason)
                return err('لازم سبب.');
            details.push(`${label(scope, inp.employeeId)}: ${positionById(emp(inp.employeeId).positionId)?.titleAr ?? '—'} ← ${p.titleAr}`, `السبب: ${reason}`);
            input = { employeeId: String(inp.employeeId), positionId: p.id, reason };
            break;
        }
        case 'set_access_role': {
            const e = one(inp.employeeId);
            if (e)
                return err(e);
            const r = String(inp.accessRole);
            if (!['staff', 'supervisor', 'manager'].includes(r))
                return err('الصلاحية غلط.');
            if (r === 'manager' && scope.role !== 'gm')
                return err('صلاحية المدير بيمنحها الإدارة العليا بس.');
            if (inp.employeeId === scope.eid)
                return err('المستخدم مينفعش يغيّر صلاحيته بنفسه.');
            details.push(`${label(scope, inp.employeeId)}: ${{ gm: 'مدير عام', manager: 'مدير', supervisor: 'مشرف', staff: 'موظف' }[emp(inp.employeeId).accessRole]} ← ${{ staff: 'موظف', supervisor: 'مشرف', manager: 'مدير' }[r]}`);
            input = { employeeId: String(inp.employeeId), accessRole: r };
            break;
        }
        case 'approve_join_requests': {
            const items = Array.isArray(inp.items) ? inp.items : [];
            if (!items.length)
                return err('مفيش طلبات.');
            const out = [];
            for (const it of items) {
                const rq = scope.requests.get(String(it.uid));
                if (!rq)
                    return err(`الطلب ${String(it.uid)} مش موجود في الطلبات المستنية.`);
                const link = it.linkEmployeeId == null ? null : String(it.linkEmployeeId);
                if (link && (!emp(link) || emp(link).uid))
                    return err(`السجل ${link} مش متاح للربط (مش موجود أو مربوط بحساب).`);
                // Two accounts asking for the same record are never approved from the chat: the manager checks them by hand.
                if (link && ([...scope.requests.entries()].some(([u, x]) => u !== String(it.uid) && x.matchedEmployeeId === link) || out.some((o) => o.linkEmployeeId === link))) {
                    return err(`السجل ${emp(link).name} طالبه أكتر من حساب (كود مكرر). ده لازم المدير يراجعه بنفسه من صفحة الموظفين ← طلبات الانضمام. شيله من القايمة وقول للمستخدم.`);
                }
                const p = positionById(String(it.positionId));
                if (!p)
                    return err('وظيفة غلط في أحد الطلبات.');
                const sup = it.supervisorId == null ? null : String(it.supervisorId);
                if (sup && !emp(sup))
                    return err(`المشرف ${sup} مش موجود.`);
                out.push({ uid: String(it.uid), linkEmployeeId: link, positionId: p.id, supervisorId: sup });
                details.push(`${rq.name}${link ? ` ← سجل ${emp(link).name} (${emp(link).code})` : ' ← سجل جديد'}${sup ? ` · مشرفه ${emp(sup).name}` : ''}`);
            }
            input = { items: out };
            break;
        }
        case 'reject_join_request': {
            const rq = scope.requests.get(String(inp.uid));
            if (!rq)
                return err('الطلب مش موجود.');
            const reason = String(inp.reason ?? '').trim();
            if (!reason)
                return err('لازم سبب الرفض.');
            details.push(`${rq.name} — السبب: ${reason}`);
            input = { uid: String(inp.uid), reason };
            break;
        }
        case 'add_employees': {
            const rows = (Array.isArray(inp.rows) ? inp.rows : []).map((r) => ({ code: String(r.code ?? '').trim(), name: String(r.name ?? '').trim(), position: String(r.position ?? '').trim() })).filter((r) => r.code && r.name);
            if (!rows.length)
                return err('لازم كود واسم لكل موظف.');
            if (rows.length > 300)
                return err('أكتر من 300 موظف مرة واحدة.');
            details.push(`${rows.length} موظف: ${rows.slice(0, 10).map((r) => `${r.name} (${r.code})`).join('، ')}${rows.length > 10 ? ' …' : ''}`);
            input = { rows };
            break;
        }
        case 'import_employees_from_file': {
            if (!scope.hasFile)
                return err('مفيش ملف مرفق في المحادثة. اطلب من المستخدم يرفق الملف.');
            const n = (v) => (Number.isInteger(v) && v >= 0 && v <= 60 ? v : NaN);
            const a = { headerRow: n(inp.headerRow), codeColumn: n(inp.codeColumn), nameColumn: n(inp.nameColumn), positionColumn: inp.positionColumn == null ? null : n(inp.positionColumn) };
            if ([a.headerRow, a.codeColumn, a.nameColumn].some(Number.isNaN) || a.codeColumn < 1 || a.nameColumn < 1 || (a.positionColumn !== null && (Number.isNaN(a.positionColumn) || a.positionColumn < 1)))
                return err('أرقام الصف/الأعمدة غلط.');
            details.push(`صف العناوين ${a.headerRow} · الكود عمود ${a.codeColumn} · الاسم عمود ${a.nameColumn}${a.positionColumn ? ` · الوظيفة عمود ${a.positionColumn}` : ''}`, 'الأكواد الموجودة قبل كده مش هتتكرر.');
            input = a;
            break;
        }
        case 'upload_attendance_from_file': {
            if (!scope.hasFile)
                return err('مفيش ملف مرفق في المحادثة. اطلب من المستخدم يرفق ملف الحضور.');
            if (!isDate(inp.date))
                return err('التاريخ لازم يكون YYYY-MM-DD.');
            details.push(`يوم ${inp.date} — الموقع هيقرا الكود ووقت الحضور والحالة من الملف ويحسب التأخير لوحده.`);
            input = { date: inp.date };
            break;
        }
        case 'set_attendance_day': {
            const e = one(inp.employeeId);
            if (e)
                return err(e);
            if (!isDate(inp.date))
                return err('التاريخ لازم يكون YYYY-MM-DD.');
            const time = inp.time == null || inp.time === '' ? null : String(inp.time);
            if (time && !TIME.test(time))
                return err('الوقت لازم يكون HH:mm بنظام 24 ساعة.');
            const status = String(inp.status);
            if (!['normal', 'permission', 'off', 'absent'].includes(status))
                return err('الحالة غلط.');
            if (status === 'normal' && !time)
                return err('الحضور العادي محتاج وقت الحضور.');
            details.push(`${label(scope, inp.employeeId)} — ${inp.date}: ${{ normal: 'حاضر', permission: 'إذن', off: 'أجازة', absent: 'غياب' }[status]}${time ? ` الساعة ${time}` : ''}${inp.note ? ` · ${String(inp.note)}` : ''}`);
            input = { employeeId: String(inp.employeeId), date: inp.date, time, status, note: String(inp.note ?? '').slice(0, 300) };
            break;
        }
        case 'set_practical_score': {
            const e = one(inp.employeeId);
            if (e)
                return err(e);
            if (!isMonth(inp.month))
                return err('الشهر لازم يكون YYYY-MM.');
            const score = Number(inp.score);
            if (!(score >= 0 && score <= 100))
                return err('الدرجة غلط.');
            details.push(`${label(scope, inp.employeeId)} — ${inp.month}: ${score}${inp.note ? ` · ${String(inp.note)}` : ''}`);
            input = { employeeId: String(inp.employeeId), month: inp.month, score, note: String(inp.note ?? '').slice(0, 500) };
            break;
        }
        case 'compute_kpi': {
            if (!isMonth(inp.month))
                return err('الشهر لازم يكون YYYY-MM.');
            details.push(`كل الموظفين — شهر ${inp.month} (الشهور المقفولة مش هتتغير)`);
            input = { month: inp.month };
            break;
        }
        case 'assign_training': {
            const ids = idList(inp.employeeIds, inp.group);
            if (typeof ids === 'string')
                return err(ids);
            const titleAr = String(inp.titleAr ?? '').trim();
            if (!titleAr)
                return err('لازم عنوان التدريب.');
            const dueDate = inp.dueDate == null || inp.dueDate === '' ? null : String(inp.dueDate);
            if (dueDate && !isDate(dueDate))
                return err('تاريخ التسليم لازم يكون YYYY-MM-DD.');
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
            const ids = idList(inp.employeeIds, inp.group);
            if (typeof ids === 'string')
                return err(ids);
            const titleAr = String(inp.titleAr ?? '').trim();
            const bodyAr = String(inp.bodyAr ?? '').trim();
            if (!titleAr || !bodyAr)
                return err('لازم عنوان ونص للرسالة.');
            const noAcc = ids.filter((x) => !scope.employees.get(x).uid).length;
            details.push(`"${titleAr}": ${bodyAr}`, `لـ (${ids.length}): ${names(ids)}`, ...(noAcc ? [`${noAcc} منهم لسه مسجلوش في الموقع، فمش هتوصلهم.`] : []));
            input = { employeeIds: ids, titleAr: titleAr.slice(0, 120), bodyAr: bodyAr.slice(0, 1000) };
            break;
        }
        case 'set_employee_status': {
            const e = one(inp.employeeId);
            if (e)
                return err(e);
            if (inp.employeeId === scope.eid)
                return err('المستخدم مينفعش يوقف حسابه.');
            const status = inp.status === 'suspended' ? 'suspended' : 'active';
            const reason = String(inp.reason ?? '').trim();
            if (!reason)
                return err('لازم سبب.');
            details.push(`${status === 'suspended' ? 'إيقاف' : 'إعادة تفعيل'} حساب ${label(scope, inp.employeeId)}`, `السبب: ${reason}`);
            input = { employeeId: String(inp.employeeId), status, reason };
            break;
        }
        default:
            return err('أداة مش معروفة.');
    }
    return { ok: true, action: { id, kind, summary, input, details } };
}
