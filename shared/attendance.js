/** Device status codes (ZKTeco attendance state). Verify per device model before relying on them. */
export function zkStatusToType(code) {
    switch (String(code ?? '').trim()) {
        case '0': return 'in';
        case '1': return 'out';
        case '2': return 'break_out';
        case '3': return 'break_in';
        case '4': return 'ot_in';
        case '5': return 'ot_out';
        default: return 'unknown';
    }
}
export const toMinutes = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + (m || 0);
};
export function parseLocal(ts) {
    // Treat local wall clock as UTC to get monotonic minutes without TZ shifts.
    const norm = ts.replace(' ', 'T');
    const d = Date.parse(norm.length === 16 ? norm + ':00Z' : norm + 'Z');
    if (Number.isNaN(d))
        throw new Error(`Invalid timestamp: ${ts}`);
    return Math.floor(d / 60000);
}
export function fmtLocal(min) {
    return new Date(min * 60000).toISOString().slice(0, 19);
}
/** Deterministic id → re-sending the same punch can never create a duplicate record. */
export function punchId(p) {
    return `${p.deviceId}_${p.deviceUserId}_${p.ts.replace(/[^0-9]/g, '')}`.replace(/[^A-Za-z0-9_-]/g, '-');
}
export function shiftWindow(date, shift) {
    const startMin = parseLocal(`${date}T${shift.start}:00`);
    let endMin = parseLocal(`${date}T${shift.end}:00`);
    if (endMin <= startMin)
        endMin += 24 * 60; // overnight
    return { startMin, endMin, overnight: toMinutes(shift.end) <= toMinutes(shift.start) };
}
/** Collapses accidental double-taps (same person within `withinMinutes`). */
export function dedupePunches(punches, withinMinutes = 2) {
    const sorted = [...punches].sort((a, b) => a.ts.localeCompare(b.ts));
    const out = [];
    for (const p of sorted) {
        const prev = out[out.length - 1];
        if (prev && prev.deviceUserId === p.deviceUserId && parseLocal(p.ts) - parseLocal(prev.ts) <= withinMinutes && (prev.type === p.type || p.type === 'unknown' || prev.type === 'unknown'))
            continue;
        out.push(p);
    }
    return out;
}
/** Pairs punches into work intervals using explicit types when available, otherwise alternation. */
export function pairIntervals(punches) {
    const intervals = [];
    const orphanOut = [];
    let open = null;
    const typed = punches.some((p) => p.type !== 'unknown');
    punches.forEach((p, idx) => {
        const t = parseLocal(p.ts);
        const isIn = typed ? ['in', 'break_in', 'ot_in'].includes(p.type) || (p.type === 'unknown' && open === null) : idx % 2 === 0;
        if (isIn) {
            if (open === null)
                open = t; // repeated "in" keeps the first
        }
        else if (open !== null) {
            intervals.push([open, t]);
            open = null;
        }
        else
            orphanOut.push(t);
    });
    return { intervals, danglingIn: open, orphanOut };
}
export function computeDay(date, shift, punchesAll, opts = {}) {
    const earlyWin = opts.earlyWindowMin ?? 240;
    const lateWin = opts.lateWindowMin ?? 360;
    let lo, hi;
    let win = null;
    if (shift) {
        win = shiftWindow(date, shift);
        lo = win.startMin - earlyWin;
        hi = win.endMin + lateWin;
    }
    else {
        lo = parseLocal(`${date}T04:00:00`);
        hi = lo + 24 * 60;
    }
    const punches = dedupePunches(punchesAll.filter((p) => {
        const t = parseLocal(p.ts);
        return t >= lo && t < hi;
    }));
    const base = {
        date, shiftId: shift?.id ?? null,
        scheduledStart: win ? fmtLocal(win.startMin) : null,
        scheduledEnd: win ? fmtLocal(win.endMin) : null,
        firstIn: null, lastOut: null, punches: punches.map((p) => p.ts),
        workedMinutes: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeMinutes: 0,
        status: shift ? 'absent' : 'off', flags: [],
    };
    if (!punches.length)
        return base;
    const { intervals, danglingIn, orphanOut } = pairIntervals(punches);
    const firstIn = intervals[0]?.[0] ?? danglingIn ?? null;
    const lastOut = intervals.length ? intervals[intervals.length - 1][1] : null;
    base.firstIn = firstIn != null ? fmtLocal(firstIn) : null;
    base.lastOut = lastOut != null && (danglingIn == null || lastOut > danglingIn) ? fmtLocal(lastOut) : null;
    let worked = intervals.reduce((s, [a, b]) => s + (b - a), 0);
    if (shift && worked > 6 * 60)
        worked -= shift.breakMinutes;
    base.workedMinutes = Math.max(0, worked);
    if (danglingIn != null) {
        base.status = 'missing_out';
        base.flags.push('بصمة انصراف ناقصة');
    }
    else if (orphanOut.length && !intervals.length) {
        base.status = 'missing_in';
        base.flags.push('بصمة حضور ناقصة');
    }
    else
        base.status = shift ? 'present' : 'unscheduled_work';
    if (orphanOut.length && intervals.length)
        base.flags.push('بصمة انصراف إضافية بدون حضور مقابل');
    if (shift && win) {
        if (firstIn != null) {
            const late = firstIn - win.startMin;
            if (late > shift.graceMinutes)
                base.lateMinutes = late;
        }
        if (base.lastOut && lastOut != null) {
            const early = win.endMin - lastOut;
            if (early > shift.earlyLeaveGraceMinutes)
                base.earlyLeaveMinutes = early;
        }
        const scheduled = win.endMin - win.startMin - (win.endMin - win.startMin > 6 * 60 ? shift.breakMinutes : 0);
        const extra = base.workedMinutes - scheduled;
        if (extra > shift.overtimeAfterMinutes)
            base.overtimeMinutes = extra;
        if (base.lateMinutes)
            base.flags.push(`تأخير ${base.lateMinutes} دقيقة`);
        if (base.earlyLeaveMinutes)
            base.flags.push(`انصراف مبكر ${base.earlyLeaveMinutes} دقيقة`);
        if (win.overnight)
            base.flags.push('وردية ليلية ممتدة لليوم التالي');
    }
    return base;
}
/** Picks the shift whose start is closest to the first punch of the day (for employees without a fixed shift). */
export function matchShift(date, punches, shifts) {
    const dayPunches = punches.filter((p) => p.ts.startsWith(date)).sort((a, b) => a.ts.localeCompare(b.ts));
    if (!dayPunches.length || !shifts.length)
        return null;
    const first = parseLocal(dayPunches[0].ts);
    let best = null, bestDiff = Infinity;
    for (const s of shifts) {
        const d = Math.abs(first - shiftWindow(date, s).startMin);
        if (d < bestDiff) {
            bestDiff = d;
            best = s;
        }
    }
    return bestDiff <= 4 * 60 ? best : null;
}
/** Each employee is entitled to this many days off per month (one per week). Unused days are paid. */
export const DEFAULT_MONTHLY_OFF_DAYS = 4;
export function summarizeMonth(days, offAllowance = DEFAULT_MONTHLY_OFF_DAYS) {
    const s = { scheduledDays: 0, presentDays: 0, unexcusedAbsences: 0, lateArrivals: 0, earlyDepartures: 0, unresolvedMissingPunches: 0, lateMinutes: 0, workedMinutes: 0, overtimeMinutes: 0, dayIds: [], offDays: 0, offUnused: 0, offFromAbsenceIds: [] };
    const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
    s.offDays = sorted.filter((d) => d.status === 'off').length;
    for (const d of sorted) {
        if (d.id)
            s.dayIds.push(d.id);
        if (['present', 'missing_out', 'missing_in', 'unscheduled_work'].includes(d.status))
            s.presentDays++;
        if (d.status === 'absent' && !d.excused) {
            // The monthly day-off allowance covers absences first (flexible weekly day off).
            // Days written by a supervisor in the daily sheet are taken as written (he marks أجازة himself).
            if (d.source !== 'daily_sheet' && d.source !== 'month_sheet' && s.offDays < offAllowance) {
                s.offDays++;
                if (d.id)
                    s.offFromAbsenceIds.push(d.id);
                continue;
            }
            s.unexcusedAbsences++;
        }
        if (d.shiftId)
            s.scheduledDays++;
        if (d.lateMinutes > 0 && !d.excused) {
            s.lateArrivals++;
            s.lateMinutes += d.lateMinutes;
        }
        if (d.earlyLeaveMinutes > 0 && !d.excused)
            s.earlyDepartures++;
        if ((d.status === 'missing_in' || d.status === 'missing_out') && !d.corrected)
            s.unresolvedMissingPunches++;
        s.workedMinutes += d.workedMinutes;
        s.overtimeMinutes += d.overtimeMinutes;
    }
    s.offUnused = Math.max(0, offAllowance - s.offDays);
    return s;
}
// ───────────── Parsers ─────────────
/**
 * Parses ZKTeco ADMS/"push" ATTLOG body lines:
 *   PIN \t YYYY-MM-DD HH:MM:SS \t status \t verify \t workcode ...
 * Field order must be verified against the actual device firmware.
 */
export function parseAttlog(body, deviceId) {
    const punches = [];
    const errors = [];
    body.split(/\r?\n/).forEach((line, i) => {
        if (!line.trim())
            return;
        const f = line.split('\t');
        if (f.length < 2 || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(f[1].trim())) {
            errors.push(`سطر ${i + 1}: صيغة غير معروفة`);
            return;
        }
        const ts = f[1].trim().replace(' ', 'T');
        punches.push({ deviceId, deviceUserId: f[0].trim(), ts: ts.length === 16 ? ts + ':00' : ts, type: zkStatusToType(f[2]), verifyMode: f[3]?.trim(), source: 'zk_adms' });
    });
    return { punches, errors };
}
function splitCsvLine(line, delim) {
    const out = [];
    let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (q) {
            if (ch === '"' && line[i + 1] === '"') {
                cur += '"';
                i++;
            }
            else if (ch === '"')
                q = false;
            else
                cur += ch;
        }
        else if (ch === '"')
            q = true;
        else if (ch === delim) {
            out.push(cur);
            cur = '';
        }
        else
            cur += ch;
    }
    out.push(cur);
    return out.map((s) => s.trim());
}
const H = {
    id: ['ac-no.', 'ac-no', 'no.', 'pin', 'user id', 'userid', 'emp no', 'employee id', 'enroll number', 'badgenumber', 'رقم', 'كود', 'employeecode', 'device_user_id'],
    datetime: ['time', 'datetime', 'date time', 'checktime', 'timestamp', 'التاريخ والوقت', 'الوقت'],
    date: ['date', 'التاريخ'],
    clock: ['clock', 'hour', 'ساعة'],
    state: ['state', 'status', 'checktype', 'punch', 'type', 'الحالة'],
    device: ['device', 'device id', 'sn', 'machine', 'terminal'],
};
function normalizeDateTime(raw) {
    const s = raw.trim().replace(/\//g, '-');
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
    if (m)
        return build(m[1], m[2], m[3], m[4], m[5], m[6], m[7]);
    m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i); // DD-MM-YYYY
    if (m)
        return build(m[3], m[2], m[1], m[4], m[5], m[6], m[7]);
    return null;
    function build(y, mo, d, h, mi, se, ap) {
        let hh = Number(h);
        if (ap) {
            const pm = ap.toUpperCase() === 'PM';
            if (pm && hh < 12)
                hh += 12;
            if (!pm && hh === 12)
                hh = 0;
        }
        const p2 = (x) => String(x).padStart(2, '0');
        return `${y}-${p2(mo)}-${p2(d)}T${p2(hh)}:${p2(mi)}:${p2(se ?? '00')}`;
    }
}
/** Manual-import mode: parses common ZKTeco/attendance-software CSV exports. */
export function parseAttendanceCsv(text, fallbackDeviceId = 'csv') {
    const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
    if (!lines.length)
        return { punches: [], errors: ['الملف فارغ'], columns: {} };
    const delim = [',', ';', '\t'].map((d) => [d, lines[0].split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    const header = splitCsvLine(lines[0], delim).map((h) => h.toLowerCase());
    const find = (keys) => header.findIndex((h) => keys.includes(h));
    const col = { id: find(H.id), datetime: find(H.datetime), date: find(H.date), clock: find(H.clock), state: find(H.state), device: find(H.device) };
    const errors = [];
    if (col.id < 0)
        errors.push('لم يتم العثور على عمود رقم الموظف على الجهاز (مثل AC-No. أو PIN)');
    if (col.datetime < 0 && (col.date < 0 || col.clock < 0))
        errors.push('لم يتم العثور على عمود التاريخ/الوقت');
    if (errors.length)
        return { punches: [], errors, columns: col };
    const punches = [];
    lines.slice(1).forEach((line, i) => {
        const f = splitCsvLine(line, delim);
        const raw = col.datetime >= 0 ? f[col.datetime] : `${f[col.date]} ${f[col.clock]}`;
        const ts = normalizeDateTime(raw ?? '');
        if (!ts || !f[col.id]) {
            errors.push(`سطر ${i + 2}: بيانات غير صالحة (${raw ?? ''})`);
            return;
        }
        const st = col.state >= 0 ? (f[col.state] ?? '').toLowerCase() : '';
        const type = /c\/in|check ?in|^in$|حضور|^0$/.test(st) ? 'in' : /c\/out|check ?out|^out$|انصراف|^1$/.test(st) ? 'out' : zkStatusToType(st);
        punches.push({ deviceId: col.device >= 0 && f[col.device] ? f[col.device] : fallbackDeviceId, deviceUserId: f[col.id], ts, type, source: 'csv_import' });
    });
    return { punches, errors, columns: col };
}
/** The restaurant's shifts (created automatically on first GM sign-in; editable from the Attendance page). */
export const DEFAULT_SHIFTS = [
    { id: 'morning', nameAr: 'الشيفت الصباحي', start: '08:00', end: '18:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 0, overtimeAfterMinutes: 15 },
    { id: 'night', nameAr: 'الشيفت الليلي', start: '17:00', end: '02:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 0, overtimeAfterMinutes: 15 },
];
