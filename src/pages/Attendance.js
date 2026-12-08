import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { where } from 'firebase/firestore';
import { CalendarCheck, FileSpreadsheet, Download, Pencil, Sparkles, CheckCircle2, Plus } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection, useDocData, useKpiConfig } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { readRowsWithFills, downloadCsv } from '@/lib/sheetFile';
import { Alert, Badge, Button, Card, Field, Input, Modal, PageHeader, Select, Table, Tabs, Textarea, useToast } from '@/components/ui';
import { fmtDateTime, monthLabel } from '@/lib/format';
import { localDate, monthKey } from '@shared/dates';
import { summarizeMonth } from '@shared/attendance';
import { parseSheet, SHEET_STATUS_AR } from '@shared/dailySheet';
import { toCsv } from '@shared/csv';
import { positionById } from '@shared/roles';
/** One label for a day, the same everywhere. */
function dayLabel(d) {
    if (d.status === 'off')
        return ['أجازة', 'neutral'];
    if (d.status === 'absent')
        return d.excused ? ['غياب بإذن', 'green'] : ['غياب بدون إذن', 'black'];
    if (d.lateMinutes > 0)
        return d.excused ? [`متأخر ${d.lateMinutes} د بإذن`, 'green'] : [`متأخر ${d.lateMinutes} د`, 'crimson'];
    return ['حاضر', 'ok'];
}
const statusOf = (d) => (d.status === 'off' ? 'off' : d.excused ? 'permission' : d.status === 'absent' ? 'absent' : 'normal');
const LABEL_TONE = { 'حاضر': 'ok', 'متأخر': 'crimson', 'متأخر بإذن': 'green', 'غياب بإذن': 'green', 'غياب بدون إذن': 'black', 'أجازة': 'neutral', 'مشكلة': 'gold' };
/** Supervisor uploads today's file → the site reads it, shows what it understood, then saves. The AI summarises it. */
function UploadDay() {
    const toast = useToast();
    const [date, setDate] = useState(localDate());
    const [file, setFile] = useState('');
    const [rows, setRows] = useState(null);
    const [errors, setErrors] = useState([]);
    const [prev, setPrev] = useState(null);
    const [saved, setSaved] = useState(false);
    const [busy, setBusy] = useState(null);
    const [summary, setSummary] = useState(null);
    const last = useDocData(`attendanceUploads/${date}`);
    const reset = () => { setRows(null); setErrors([]); setPrev(null); setSaved(false); setSummary(null); setFile(''); };
    async function template() {
        setBusy('tpl');
        try {
            const r = await call('attendanceTemplate', {});
            downloadCsv(`حضور-${date}.csv`, toCsv([
                [`حضور يوم ${date} — اكتب وقت الحضور زي 8:30 (سيبه فاضي لو مجاش). الحالة: سيبها فاضية لو عادي، أو اكتب: إذن / أجازة / غياب`],
                ['الكود', 'الاسم', 'وقت الحضور', 'الحالة', 'ملاحظات'],
                ...r.employees.map((e) => [e.code, e.name, '', '', '']),
            ]));
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(null);
    }
    async function pick(f) {
        reset();
        setFile(f.name);
        setBusy('read');
        try {
            const g = await readRowsWithFills(f);
            const parsed = parseSheet(g.rows, { fills: g.fills });
            setErrors(parsed.errors);
            if (parsed.rows.length) {
                setRows(parsed.rows);
                setPrev(await call('uploadDailyAttendance', { date, rows: parsed.rows, dryRun: true, fileName: f.name }));
            }
        }
        catch (e) {
            setErrors([errorMessage(e)]);
        }
        setBusy(null);
    }
    async function save() {
        if (!rows)
            return;
        setBusy('save');
        try {
            const r = await call('uploadDailyAttendance', { date, rows, fileName: file });
            setPrev(r);
            setSaved(true);
            toast('ok', `اتحفظ حضور ${r.saved} موظف`);
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(null);
    }
    async function aiSummary() {
        setBusy('ai');
        try {
            const r = await call('aiAssistant', { month: monthKey(date), date, messages: [{ role: 'user', content: `لخّصلي حضور يوم ${date}: مين اتأخر (بإذن ومن غير إذن)، مين غاب، ومين أجازة. وبعدين قولي مين بيتكرر تأخيره أو غيابه الشهر ده، وإيه اللي محتاج أعمله.` }] });
            setSummary(r.answer);
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(null);
    }
    const problems = prev?.rows.filter((r) => r.problem) ?? [];
    return (_jsxs("div", { className: "space-y-4", children: [_jsxs(Card, { title: "\u0631\u0641\u0639 \u062D\u0636\u0648\u0631 \u064A\u0648\u0645", subtitle: "\u0645\u0644\u0641 Excel \u0648\u0627\u062D\u062F \u0643\u0644 \u064A\u0648\u0645: \u0627\u0644\u0643\u0648\u062F\u060C \u0627\u0644\u0627\u0633\u0645\u060C \u0648\u0642\u062A \u0627\u0644\u062D\u0636\u0648\u0631\u060C \u0648\u0627\u0644\u062D\u0627\u0644\u0629 (\u0625\u0630\u0646 / \u0623\u062C\u0627\u0632\u0629 / \u063A\u064A\u0627\u0628)", children: [_jsxs("div", { className: "grid gap-3 sm:grid-cols-[200px_1fr_auto] sm:items-end", children: [_jsx(Field, { label: "\u0627\u0644\u064A\u0648\u0645", children: _jsx(Input, { type: "date", value: date, max: localDate(), onChange: (e) => { setDate(e.target.value); reset(); } }) }), _jsx(Field, { label: "\u0645\u0644\u0641 \u0627\u0644\u062D\u0636\u0648\u0631 (Excel \u0623\u0648 CSV)", children: _jsx(Input, { type: "file", accept: ".xlsx,.csv,.xls", onChange: (e) => { const f = e.target.files?.[0]; if (f)
                                        pick(f); e.target.value = ''; } }) }), _jsxs(Button, { variant: "secondary", loading: busy === 'tpl', onClick: template, children: [_jsx(Download, { className: "size-4" }), "\u0646\u0632\u0651\u0644 \u0627\u0644\u0646\u0645\u0648\u0630\u062C"] })] }), last.data && _jsxs("p", { className: "mt-2 text-xs text-muted", children: ["\u0627\u0644\u064A\u0648\u0645 \u062F\u0647 \u0627\u062A\u0631\u0641\u0639 \u0642\u0628\u0644 \u0643\u062F\u0647 (", last.data.saved, " \u0645\u0648\u0638\u0641) \u0628\u0648\u0627\u0633\u0637\u0629 ", last.data.uploadedByName, " \u00B7 ", fmtDateTime(last.data.uploadedAt), ". \u0644\u0648 \u0631\u0641\u0639\u062A \u062A\u0627\u0646\u064A \u0647\u064A\u062A\u062D\u062F\u062B."] }), _jsxs("ul", { className: "mt-3 space-y-1 text-xs text-muted", children: [_jsxs("li", { children: ["\u2022 ", _jsx("b", { children: "\u0648\u0642\u062A \u0627\u0644\u062D\u0636\u0648\u0631:" }), " \u0632\u064A 8:30 \u0623\u0648 5:10 \u0645. \u0644\u0648 \u0641\u0627\u0636\u064A \u064A\u0628\u0642\u0649 \u0645\u062C\u0627\u0634."] }), _jsxs("li", { children: ["\u2022 ", _jsx("b", { children: "\u0627\u0644\u062D\u0627\u0644\u0629:" }), " ", Object.keys(SHEET_STATUS_AR).map((k) => SHEET_STATUS_AR[k]).join(' · ')] }), _jsxs("li", { children: ["\u2022 \u0645\u062A\u0623\u062E\u0631 \u0628\u0625\u0630\u0646 \u0623\u0648 \u063A\u0627\u064A\u0628 \u0628\u0625\u0630\u0646 = ", _jsx("b", { children: "\u0645\u0641\u064A\u0634 \u062E\u0635\u0645" }), ". \u0627\u0644\u062A\u0623\u062E\u064A\u0631 \u0628\u064A\u062A\u062D\u0633\u0628 \u0644\u0648\u062D\u062F\u0647 \u0645\u0646 \u0645\u064A\u0639\u0627\u062F \u0627\u0644\u0648\u0631\u062F\u064A\u0629 \u0628\u0639\u062F 10 \u062F\u0642\u0627\u064A\u0642 \u0633\u0645\u0627\u062D."] })] }), busy === 'read' && _jsx("p", { className: "mt-3 text-sm text-muted", children: "\u0628\u0646\u0642\u0631\u0627 \u0627\u0644\u0645\u0644\u0641\u2026" }), errors.length > 0 && _jsx("div", { className: "mt-3", children: _jsx(Alert, { tone: "warn", title: "\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0639\u0644\u0649 \u0627\u0644\u0645\u0644\u0641", children: errors.slice(0, 8).map((e) => _jsx("p", { children: e }, e)) }) })] }), prev && (_jsxs(Card, { title: saved ? 'اتحفظ ✅' : 'راجع قبل الحفظ', subtitle: file, actions: !saved ? _jsxs(Button, { loading: busy === 'save', onClick: save, disabled: !prev.rows.some((r) => r.employeeId && !r.problem), children: [_jsx(CheckCircle2, { className: "size-4" }), "\u062A\u0623\u0643\u064A\u062F \u0648\u062D\u0641\u0638"] }) : _jsxs(Button, { variant: "secondary", loading: busy === 'ai', onClick: aiSummary, children: [_jsx(Sparkles, { className: "size-4" }), "\u0645\u0644\u062E\u0635 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A"] }), children: [_jsx("div", { className: "mb-3 flex flex-wrap gap-2", children: Object.entries(prev.counts).map(([k, v]) => _jsxs(Badge, { tone: LABEL_TONE[k] ?? 'neutral', children: [k, ": ", _jsx("span", { className: "num", children: v })] }, k)) }), problems.length > 0 && _jsx("div", { className: "mb-3", children: _jsxs(Alert, { tone: "warn", title: `${problems.length} سطر فيهم مشكلة ومش هيتحفظوا`, children: [problems.slice(0, 10).map((p) => _jsxs("p", { children: ["\u0633\u0637\u0631 ", p.line, ": ", p.code, " ", p.name, " \u2014 ", p.problem] }, p.line)), problems.some((p) => p.problem === 'مش متسجل في الموقع') && _jsx("p", { className: "mt-1", children: "\u0636\u064A\u0641 \u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646 \u062F\u0648\u0644 \u0645\u0646 \u0635\u0641\u062D\u0629 \u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646 (\u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0645\u0646 Excel) \u0648\u0628\u0639\u062F\u064A\u0646 \u0627\u0631\u0641\u0639 \u062A\u0627\u0646\u064A." })] }) }), prev.missing.length > 0 && _jsxs("p", { className: "mb-3 text-sm text-muted", children: ["\u0645\u0648\u0638\u0641\u064A\u0646 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u064A\u0646 \u0641\u064A \u0627\u0644\u0645\u0644\u0641 (", prev.missing.length, "): ", prev.missing.slice(0, 15).map((m) => m.name).join('، '), prev.missing.length > 15 ? '…' : '', " \u2014 \u0645\u0634 \u0647\u064A\u062A\u0633\u062C\u0644\u0647\u0645 \u062D\u0627\u062C\u0629 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647."] }), _jsx(Table, { head: ['سطر', 'الكود', 'الموظف', 'وقت الحضور', 'النتيجة', 'ملاحظات'], empty: !prev.rows.length, children: prev.rows.map((r) => (_jsxs("tr", { className: r.problem ? 'bg-crimson-soft' : '', children: [_jsx("td", { className: "px-3 py-1.5 num", children: r.line }), _jsx("td", { className: "px-3 py-1.5 num", children: r.code }), _jsx("td", { className: "px-3 py-1.5 font-semibold", children: r.employeeName ?? r.name }), _jsx("td", { className: "px-3 py-1.5 num", children: r.time ?? '—' }), _jsx("td", { className: "px-3 py-1.5", children: r.problem ? _jsx(Badge, { tone: "crimson", children: r.problem }) : _jsx(Badge, { tone: LABEL_TONE[r.labelAr] ?? 'neutral', children: r.lateMinutes ? `${r.labelAr} (${r.lateMinutes} د)` : r.labelAr }) }), _jsx("td", { className: "px-3 py-1.5 text-xs text-muted", children: r.note })] }, r.line))) }), summary && _jsxs("div", { className: "mt-4 rounded-xl bg-surface-2 p-4", children: [_jsxs("p", { className: "mb-2 flex items-center gap-2 font-bold", children: [_jsx(Sparkles, { className: "size-4 text-teal" }), "\u0645\u0644\u062E\u0635 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A"] }), _jsx("div", { className: "whitespace-pre-wrap text-sm leading-7", children: summary })] })] }))] }));
}
/** Period that ends on the 25th: the 26th of the month before → the 25th. */
function periodDates(end25) {
    const [y, m] = end25.split('-').map(Number);
    const start = new Date(Date.UTC(y, m - 2, 26));
    const end = new Date(Date.UTC(y, m - 1, 25));
    const out = [];
    for (let d = start; d <= end; d = new Date(d.getTime() + 86400000))
        out.push(d.toISOString().slice(0, 10));
    return out;
}
/** Whole month at once (uploaded on the 25th): one row per employee per day. */
function UploadMonth() {
    const toast = useToast();
    const [month, setMonth] = useState(monthKey(localDate()));
    const [file, setFile] = useState('');
    const [rows, setRows] = useState(null);
    const [errors, setErrors] = useState([]);
    const [prev, setPrev] = useState(null);
    const [saved, setSaved] = useState(false);
    const [busy, setBusy] = useState(null);
    const reset = () => { setRows(null); setErrors([]); setPrev(null); setSaved(false); setFile(''); };
    async function template() {
        setBusy('tpl');
        try {
            const r = await call('attendanceTemplate', {});
            const dates = periodDates(`${month}-25`).filter((d) => d <= localDate());
            downloadCsv(`حضور-الشهر-${month}.csv`, toCsv([
                [`حضور من ${dates[0]} لحد ${dates[dates.length - 1]} — سطر لكل موظف في كل يوم. وقت الحضور زي 8:30 (فاضي = مجاش). الحالة: فاضية لو عادي، أو: إذن / أجازة / غياب`],
                ['الكود', 'الاسم', 'التاريخ', 'وقت الحضور', 'الحالة', 'ملاحظات'],
                ...r.employees.flatMap((e) => dates.map((d) => [e.code, e.name, d, '', '', ''])),
            ]));
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(null);
    }
    async function pick(f) {
        reset();
        setFile(f.name);
        setBusy('read');
        try {
            const g = await readRowsWithFills(f);
            const parsed = parseSheet(g.rows, { fills: g.fills, periodEnd: month, today: localDate() });
            const dated = parsed.rows.filter((r) => r.date);
            const errs = [...parsed.errors];
            if (parsed.rows.length && !dated.length)
                errs.unshift('الملف مفيهوش عمود "التاريخ". ملف الشهر لازم يكون فيه تاريخ كل يوم — نزّل نموذج الشهر واستخدمه، أو ارفع الملف ده من "رفع حضور يوم".');
            setErrors(errs);
            if (dated.length) {
                setRows(dated);
                setPrev(await call('uploadMonthAttendance', { rows: dated, dryRun: true, fileName: f.name }));
            }
        }
        catch (e) {
            setErrors([errorMessage(e)]);
        }
        setBusy(null);
    }
    async function save() {
        if (!rows)
            return;
        setBusy('save');
        try {
            const r = await call('uploadMonthAttendance', { rows, fileName: file });
            setPrev(r);
            setSaved(true);
            toast('ok', `اتحفظ ${r.saved} يوم حضور${r.skippedLocked ? ` (${r.skippedLocked} في شهر مقفول متحفظوش)` : ''}`);
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(null);
    }
    return (_jsxs("div", { className: "space-y-4", children: [_jsxs(Card, { title: "\u0631\u0641\u0639 \u062D\u0636\u0648\u0631 \u0627\u0644\u0634\u0647\u0631", subtitle: "\u0645\u0644\u0641 \u0648\u0627\u062D\u062F \u064A\u0648\u0645 25 \u0641\u064A\u0647 \u0643\u0644 \u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646 \u0641\u064A \u0643\u0644 \u0627\u0644\u0623\u064A\u0627\u0645: \u0627\u0644\u0643\u0648\u062F\u060C \u0627\u0644\u0627\u0633\u0645\u060C \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u060C \u0648\u0642\u062A \u0627\u0644\u062D\u0636\u0648\u0631\u060C \u0648\u0627\u0644\u062D\u0627\u0644\u0629", children: [_jsxs("div", { className: "grid gap-3 sm:grid-cols-[200px_1fr_auto] sm:items-end", children: [_jsx(Field, { label: "\u0627\u0644\u0634\u0647\u0631 (\u0628\u064A\u062E\u0644\u0635 \u064A\u0648\u0645 25)", children: _jsx(Input, { type: "month", value: month, onChange: (e) => { setMonth(e.target.value); reset(); } }) }), _jsx(Field, { label: "\u0645\u0644\u0641 \u062D\u0636\u0648\u0631 \u0627\u0644\u0634\u0647\u0631 (Excel \u0623\u0648 CSV)", children: _jsx(Input, { type: "file", accept: ".xlsx,.csv,.xls", onChange: (e) => { const f = e.target.files?.[0]; if (f)
                                        pick(f); e.target.value = ''; } }) }), _jsxs(Button, { variant: "secondary", loading: busy === 'tpl', onClick: template, children: [_jsx(Download, { className: "size-4" }), "\u0646\u0632\u0651\u0644 \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0634\u0647\u0631"] })] }), _jsxs("ul", { className: "mt-3 space-y-1 text-xs text-muted", children: [_jsxs("li", { children: ["\u2022 ", _jsx("b", { children: "\u0633\u0637\u0631 \u0644\u0643\u0644 \u0645\u0648\u0638\u0641 \u0641\u064A \u0643\u0644 \u064A\u0648\u0645" }), "\u060C \u0648\u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0632\u064A 2026-11-03 \u0623\u0648 3/11/2026."] }), _jsxs("li", { children: ["\u2022 ", _jsx("b", { children: "\u0648\u0642\u062A \u0627\u0644\u062D\u0636\u0648\u0631:" }), " \u0632\u064A 8:30 \u0623\u0648 5:10 \u0645. \u0641\u0627\u0636\u064A = \u0645\u062C\u0627\u0634."] }), _jsxs("li", { children: ["\u2022 ", _jsx("b", { children: "\u0627\u0644\u062D\u0627\u0644\u0629:" }), " \u0641\u0627\u0636\u064A\u0629 = \u0639\u0627\u062F\u064A \u00B7 \u0625\u0630\u0646 (\u062A\u0623\u062E\u064A\u0631 \u0623\u0648 \u063A\u064A\u0627\u0628 \u0628\u0625\u0630\u0646\u060C \u0645\u0641\u064A\u0634 \u062E\u0635\u0645) \u00B7 \u0623\u062C\u0627\u0632\u0629 \u00B7 \u063A\u064A\u0627\u0628 (\u0628\u062F\u0648\u0646 \u0625\u0630\u0646)."] }), _jsxs("li", { children: ["\u2022 ", _jsx("b", { children: "\u0623\u0648 \u0628\u0627\u0644\u0623\u0644\u0648\u0627\u0646:" }), " \u0645\u0644\u0641 \u0641\u064A\u0647 \u0635\u0641 \u0644\u0643\u0644 \u0645\u0648\u0638\u0641 \u0648\u0639\u0645\u0648\u062F \u0644\u0643\u0644 \u064A\u0648\u0645 (26\u202625): ", _jsx("span", { className: "font-bold text-crimson", children: "\u0623\u062D\u0645\u0631 = \u0645\u062A\u0623\u062E\u0631" }), " \u00B7 ", _jsx("span", { className: "font-bold text-ok", children: "\u0623\u062E\u0636\u0631 \u0641\u0627\u062A\u062D = \u0627\u0633\u062A\u0623\u0630\u0646" }), " \u00B7 ", _jsx("b", { children: "OF = \u0623\u062C\u0627\u0632\u0629" }), " \u00B7 ", _jsx("b", { children: "\u0623\u0633\u0648\u062F = \u063A\u064A\u0627\u0628 \u0628\u062F\u0648\u0646 \u0625\u0630\u0646" }), ". \u0644\u0648 \u0641\u064A \u0627\u0644\u062E\u0627\u0646\u0629 \u0648\u0642\u062A \u0628\u064A\u062A\u062D\u0633\u0628 \u0645\u0646\u0647 \u0627\u0644\u062A\u0623\u062E\u064A\u0631."] }), _jsx("li", { children: "\u2022 \u0627\u0644\u062A\u0623\u062E\u064A\u0631 \u0628\u064A\u062A\u062D\u0633\u0628 \u0644\u0648\u062D\u062F\u0647 \u0645\u0646 \u0645\u064A\u0639\u0627\u062F \u0627\u0644\u0648\u0631\u062F\u064A\u0629 \u0628\u0639\u062F 10 \u062F\u0642\u0627\u064A\u0642 \u0633\u0645\u0627\u062D. \u0644\u0648 \u0631\u0641\u0639\u062A \u0646\u0641\u0633 \u0627\u0644\u0623\u064A\u0627\u0645 \u062A\u0627\u0646\u064A\u060C \u0628\u062A\u062A\u062D\u062F\u062B." })] }), busy === 'read' && _jsx("p", { className: "mt-3 text-sm text-muted", children: "\u0628\u0646\u0642\u0631\u0627 \u0627\u0644\u0645\u0644\u0641\u2026" }), errors.length > 0 && _jsx("div", { className: "mt-3", children: _jsxs(Alert, { tone: "warn", title: "\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0639\u0644\u0649 \u0627\u0644\u0645\u0644\u0641", children: [errors.slice(0, 8).map((e) => _jsx("p", { children: e }, e)), errors.length > 8 && _jsxs("p", { children: ["\u0648", errors.length - 8, " \u0645\u0644\u0627\u062D\u0638\u0629 \u0643\u0645\u0627\u0646\u2026"] })] }) })] }), prev && (_jsxs(Card, { title: saved ? 'اتحفظ ✅' : 'راجع قبل الحفظ', subtitle: `${file} · من ${prev.from} لحد ${prev.to}`, actions: !saved && _jsxs(Button, { loading: busy === 'save', onClick: save, disabled: !prev.employees.length, children: [_jsx(CheckCircle2, { className: "size-4" }), "\u062A\u0623\u0643\u064A\u062F \u0648\u062D\u0641\u0638"] }), children: [_jsx("div", { className: "mb-3 flex flex-wrap gap-2", children: Object.entries(prev.counts).map(([k, v]) => _jsxs(Badge, { tone: LABEL_TONE[k] ?? 'neutral', children: [k, ": ", _jsx("span", { className: "num", children: v })] }, k)) }), prev.problems.length > 0 && _jsx("div", { className: "mb-3", children: _jsx(Alert, { tone: "warn", title: `${prev.problems.length} سطر فيهم مشكلة ومش هيتحفظوا`, children: prev.problems.slice(0, 10).map((p) => _jsxs("p", { children: ["\u0633\u0637\u0631 ", p.line, ": ", p.code, " ", p.name, " ", p.date, " \u2014 ", p.problem] }, p.line)) }) }), prev.missing.length > 0 && _jsxs("p", { className: "mb-3 text-sm text-muted", children: ["\u0645\u0648\u0638\u0641\u064A\u0646 \u0645\u0634 \u0645\u0648\u062C\u0648\u062F\u064A\u0646 \u0641\u064A \u0627\u0644\u0645\u0644\u0641 (", prev.missing.length, "): ", prev.missing.slice(0, 15).map((m) => m.name).join('، '), prev.missing.length > 15 ? '…' : ''] }), _jsx(Table, { head: ['الكود', 'الموظف', 'الأيام', 'حضور', 'تأخير بدون إذن', 'تأخير بإذن', 'أجازة', 'غياب بإذن', 'غياب بدون إذن'], empty: !prev.employees.length, children: prev.employees.map((e) => (_jsxs("tr", { children: [_jsx("td", { className: "px-3 py-1.5 num", children: e.code }), _jsx("td", { className: "px-3 py-1.5 font-semibold whitespace-nowrap", children: e.name }), _jsx("td", { className: "px-3 py-1.5 num", children: e.days }), _jsx("td", { className: "px-3 py-1.5 num", children: e.present }), _jsx("td", { className: "px-3 py-1.5 num", children: e.late ? _jsxs(Badge, { tone: "crimson", children: [e.late, " (", e.lateMinutes, " \u062F)"] }) : 0 }), _jsx("td", { className: "px-3 py-1.5 num", children: e.lateExcused ? _jsx(Badge, { tone: "green", children: e.lateExcused }) : 0 }), _jsx("td", { className: "px-3 py-1.5 num", children: e.off }), _jsx("td", { className: "px-3 py-1.5 num", children: e.absentExcused ? _jsx(Badge, { tone: "green", children: e.absentExcused }) : 0 }), _jsx("td", { className: "px-3 py-1.5 num", children: e.absentUnexcused ? _jsx(Badge, { tone: "black", children: e.absentUnexcused }) : 0 })] }, e.employeeId))) }), saved && _jsx("p", { className: "mt-3 text-sm text-muted", children: "\u0627\u0644\u0623\u064A\u0627\u0645 \u0627\u062A\u0633\u062C\u0644\u062A \u0641\u064A \u00AB\u0627\u0644\u0633\u062C\u0644\u0627\u062A\u00BB \u0648\u00AB\u0643\u0634\u0641 \u0627\u0644\u0634\u0647\u0631\u00BB\u060C \u0648\u0627\u0644\u0640KPI \u0647\u064A\u062A\u062D\u0633\u0628 \u0645\u0646\u0647\u0627 \u0644\u0648\u062D\u062F\u0647." })] }))] }));
}
function EditDay({ day, onClose }) {
    const toast = useToast();
    const [f, setF] = useState({ time: day.firstIn ? day.firstIn.slice(11, 16) : '', status: statusOf(day), note: day.note ?? '' });
    const [busy, setBusy] = useState(false);
    return (_jsx(Modal, { open: true, onClose: onClose, title: `${day.employeeName} — ${day.date}`, footer: _jsx(Button, { loading: busy, onClick: async () => { setBusy(true); try {
                await call('editAttendanceDay', { employeeId: day.employeeId, date: day.date, time: f.time || null, status: f.status, note: f.note });
                toast('ok', 'اتعدّل');
                onClose();
            }
            catch (e) {
                toast('error', errorMessage(e));
            } setBusy(false); }, children: "\u062D\u0641\u0638" }), children: _jsxs("div", { className: "grid gap-3 sm:grid-cols-2", children: [_jsx(Field, { label: "\u0648\u0642\u062A \u0627\u0644\u062D\u0636\u0648\u0631", hint: "\u0641\u0627\u0636\u064A = \u0645\u062C\u0627\u0634", children: _jsx(Input, { type: "time", value: f.time, onChange: (e) => setF({ ...f, time: e.target.value }) }) }), _jsx(Field, { label: "\u0627\u0644\u062D\u0627\u0644\u0629", children: _jsxs(Select, { value: f.status, onChange: (e) => setF({ ...f, status: e.target.value }), children: [_jsx("option", { value: "normal", children: "\u0639\u0627\u062F\u064A" }), _jsx("option", { value: "permission", children: "\u0625\u0630\u0646" }), _jsx("option", { value: "off", children: "\u0623\u062C\u0627\u0632\u0629" }), _jsx("option", { value: "absent", children: "\u063A\u064A\u0627\u0628" })] }) }), _jsx(Field, { label: "\u0645\u0644\u0627\u062D\u0638\u0627\u062A", className: "sm:col-span-2", children: _jsx(Textarea, { value: f.note, onChange: (e) => setF({ ...f, note: e.target.value }) }) })] }) }));
}
function Records() {
    const [month, setMonth] = useState(monthKey(localDate()));
    const [emp, setEmp] = useState('all');
    const [onlyIssues, setOnlyIssues] = useState(false);
    const days = useCollection('attendanceDays', [where('month', '==', month)], `d${month}`);
    const [fix, setFix] = useState(null);
    const names = useMemo(() => Array.from(new Map(days.data.map((d) => [d.employeeId, d.employeeName])).entries()), [days.data]);
    const list = days.data.filter((d) => (emp === 'all' || d.employeeId === emp) && (!onlyIssues || d.status === 'absent' || d.lateMinutes > 0)).sort((a, b) => b.date.localeCompare(a.date) || a.employeeName.localeCompare(b.employeeName));
    return (_jsxs(Card, { title: `سجلات ${monthLabel(month)}`, actions: _jsx(Input, { type: "month", value: month, onChange: (e) => setMonth(e.target.value), className: "w-44" }), children: [_jsxs("div", { className: "mb-3 flex flex-wrap items-center gap-3", children: [_jsxs(Select, { className: "max-w-xs", value: emp, onChange: (e) => setEmp(e.target.value), children: [_jsx("option", { value: "all", children: "\u0643\u0644 \u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646" }), names.map(([id, n]) => _jsx("option", { value: id, children: n }, id))] }), _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx("input", { type: "checkbox", checked: onlyIssues, onChange: (e) => setOnlyIssues(e.target.checked), className: "accent-[var(--teal)]" }), "\u0627\u0644\u062A\u0623\u062E\u064A\u0631 \u0648\u0627\u0644\u063A\u064A\u0627\u0628 \u0628\u0633"] })] }), _jsx(Table, { head: ['التاريخ', 'الموظف', 'وقت الحضور', 'الحالة', 'ملاحظات', 'رفعه', ''], empty: !list.length, children: list.map((d) => {
                    const [l, t] = dayLabel(d);
                    return (_jsxs("tr", { children: [_jsx("td", { className: "px-3 py-2 num", children: d.date }), _jsx("td", { className: "px-3 py-2 font-semibold", children: d.employeeName }), _jsx("td", { className: "px-3 py-2 num", children: d.firstIn?.slice(11, 16) ?? '—' }), _jsx("td", { className: "px-3 py-2", children: _jsx(Badge, { tone: t, children: l }) }), _jsx("td", { className: "px-3 py-2 text-xs text-muted", children: d.note ?? '' }), _jsx("td", { className: "px-3 py-2 text-xs text-muted", children: d.uploadedByName ?? '' }), _jsx("td", { className: "px-3 py-2", children: _jsx(Button, { size: "sm", variant: "ghost", title: "\u062A\u0639\u062F\u064A\u0644", onClick: () => setFix(d), children: _jsx(Pencil, { className: "size-4" }) }) })] }, d.id));
                }) }), fix && _jsx(EditDay, { day: fix, onClose: () => setFix(null) })] }));
}
function Shifts() {
    const toast = useToast();
    const shifts = useCollection('shifts', [], 'sh');
    const [edit, setEdit] = useState(null);
    return (_jsxs(Card, { title: "\u0627\u0644\u0648\u0631\u062F\u064A\u0627\u062A", actions: _jsxs(Button, { size: "sm", onClick: () => setEdit({ nameAr: '', start: '09:00', end: '17:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 30, overtimeAfterMinutes: 15 }), children: [_jsx(Plus, { className: "size-4" }), "\u0648\u0631\u062F\u064A\u0629"] }), children: [_jsx(Alert, { tone: "info", children: "\u0627\u0644\u0648\u0631\u062F\u064A\u0629 \u0627\u0644\u062A\u064A \u062A\u0646\u062A\u0647\u064A \u0642\u0628\u0644 \u0628\u062F\u0627\u064A\u062A\u0647\u0627 (\u0645\u062B\u0644 18:00\u201302:00) \u062A\u064F\u0639\u0627\u0645\u0644 \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627 \u0643\u0648\u0631\u062F\u064A\u0629 \u0644\u064A\u0644\u064A\u0629 \u0645\u0645\u062A\u062F\u0629 \u0644\u0644\u064A\u0648\u0645 \u0627\u0644\u062A\u0627\u0644\u064A. \u0642\u064A\u0645 \u0627\u0644\u0633\u0645\u0627\u062D \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u062A\u0639\u062F\u064A\u0644 \u0648\u0634\u0641\u0627\u0641\u0629 \u0641\u064A \u0627\u0644\u062D\u0633\u0627\u0628." }), _jsx("div", { className: "mt-3", children: _jsx(Table, { head: ['الاسم', 'البداية', 'النهاية', 'سماح التأخير', 'سماح الانصراف', 'الاستراحة', 'إضافي بعد', ''], empty: !shifts.data.length, children: shifts.data.map((s) => _jsxs("tr", { children: [_jsx("td", { className: "px-3 py-2 font-semibold", children: s.nameAr }), _jsx("td", { className: "px-3 py-2 num", children: s.start }), _jsxs("td", { className: "px-3 py-2 num", children: [s.end, s.end <= s.start && ' 🌙'] }), _jsxs("td", { className: "px-3 py-2 num", children: [s.graceMinutes, " \u062F"] }), _jsxs("td", { className: "px-3 py-2 num", children: [s.earlyLeaveGraceMinutes, " \u062F"] }), _jsxs("td", { className: "px-3 py-2 num", children: [s.breakMinutes, " \u062F"] }), _jsxs("td", { className: "px-3 py-2 num", children: [s.overtimeAfterMinutes, " \u062F"] }), _jsx("td", { className: "px-3 py-2", children: _jsx(Button, { size: "sm", variant: "ghost", onClick: () => setEdit(s), children: _jsx(Pencil, { className: "size-4" }) }) })] }, s.id)) }) }), edit && (_jsx(Modal, { open: true, onClose: () => setEdit(null), title: "\u0648\u0631\u062F\u064A\u0629", footer: _jsx(Button, { onClick: async () => { try {
                        await call('upsertShift', { shift: edit });
                        toast('ok', 'تم الحفظ');
                        setEdit(null);
                    }
                    catch (e) {
                        toast('error', errorMessage(e));
                    } }, children: "\u062D\u0641\u0638" }), children: _jsxs("div", { className: "grid gap-3 sm:grid-cols-2", children: [_jsx(Field, { label: "\u0627\u0644\u0627\u0633\u0645", className: "sm:col-span-2", children: _jsx(Input, { value: edit.nameAr, onChange: (e) => setEdit({ ...edit, nameAr: e.target.value }) }) }), _jsx(Field, { label: "\u0627\u0644\u0628\u062F\u0627\u064A\u0629", children: _jsx(Input, { type: "time", value: edit.start, onChange: (e) => setEdit({ ...edit, start: e.target.value }) }) }), _jsx(Field, { label: "\u0627\u0644\u0646\u0647\u0627\u064A\u0629", children: _jsx(Input, { type: "time", value: edit.end, onChange: (e) => setEdit({ ...edit, end: e.target.value }) }) }), [['graceMinutes', 'سماح التأخير (د)'], ['earlyLeaveGraceMinutes', 'سماح الانصراف المبكر (د)'], ['breakMinutes', 'الاستراحة (د)'], ['overtimeAfterMinutes', 'الإضافي بعد (د)']].map(([k, l]) => _jsx(Field, { label: l, children: _jsx(Input, { type: "number", min: 0, value: edit[k] ?? 0, onChange: (e) => setEdit({ ...edit, [k]: Number(e.target.value) }) }) }, k))] }) }))] }));
}
/** Monthly sheet: each employee with days attended / days off, and the KPI that is computed automatically from it. */
function Sheet() {
    const { restaurant } = useAuth();
    const [month, setMonth] = useState(monthKey(localDate()));
    const emps = useCollection('employees', [], 'sheet-e');
    const days = useCollection('attendanceDays', [where('month', '==', month)], `sheet-d${month}`);
    const kpis = useCollection('monthlyKPI', [where('month', '==', month)], `sheet-k${month}`);
    const cfg = useKpiConfig();
    const allow = cfg.attendance.monthlyOffDays;
    const head = ['الكود', 'الموظف', 'الوظيفة', 'أيام الحضور', 'أيام التأخير', 'تأخير بإذن', `الأجازات (من ${allow})`, 'أجازات مش مأخوذة (بتتحسب في المرتب)', 'غياب بإذن', 'غياب بدون إذن', 'KPI من 100', 'التقدير'];
    const rows = emps.data.filter((e) => e.accessRole !== 'gm' && e.status !== 'suspended').map((e) => {
        const ds = days.data.filter((d) => d.employeeId === e.id);
        const s = summarizeMonth(ds, allow);
        const k = kpis.data.find((x) => x.employeeId === e.id);
        return [e.employeeCode, e.fullName, positionById(e.positionId)?.titleAr ?? '', s.presentDays, s.lateArrivals, ds.filter((d) => d.lateMinutes > 0 && d.excused).length, s.offDays, s.offUnused, ds.filter((d) => d.status === 'absent' && d.excused).length, s.unexcusedAbsences, k ? k.result.total : '—', k ? k.result.gradeAr : 'لسه بيتحسب'];
    });
    const exportFile = () => downloadCsv(`كشف-الحضور-${month}.csv`, toCsv([[`كشف الحضور والأجازات — ${monthLabel(month)}`], [restaurant?.isSaada ? 'صاحب السعادة – مسرح ومطعم' : (restaurant?.name ?? '')], [], head, ...rows]));
    return (_jsx(Card, { title: `كشف ${monthLabel(month)}`, subtitle: `لكل موظف ${allow} أيام أجازة في الشهر (يوم كل أسبوع)، واللي مياخدهاش بتتحسبله في المرتب. الـKPI بيتحسب لوحده كل يوم الصبح.`, actions: _jsxs(_Fragment, { children: [_jsx(Input, { type: "month", value: month, onChange: (e) => setMonth(e.target.value), className: "w-44" }), _jsxs(Button, { onClick: exportFile, disabled: !rows.length, children: [_jsx(FileSpreadsheet, { className: "size-4" }), "\u062A\u0635\u062F\u064A\u0631 Excel"] })] }), children: _jsx(Table, { head: head, empty: !rows.length, children: rows.map((r) => _jsx("tr", { children: r.map((c, j) => _jsx("td", { className: `px-3 py-2 num whitespace-nowrap ${j === 1 ? 'font-semibold' : ''}`, children: c }, j)) }, String(r[0]) + r[1])) }) }));
}
export default function Attendance() {
    const { can } = useAuth();
    const mgr = can('manager');
    const [tab, setTab] = useState('upload');
    const tabs = [{ id: 'upload', label: 'رفع حضور اليوم' }, { id: 'month', label: 'رفع حضور الشهر' }, ...(mgr ? [{ id: 'sheet', label: 'كشف الشهر (Excel)' }] : []), { id: 'records', label: 'السجلات' }, ...(mgr ? [{ id: 'shifts', label: 'الورديات' }] : [])];
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "\u0627\u0644\u062D\u0636\u0648\u0631", subtitle: "\u0627\u0644\u0645\u0634\u0631\u0641 \u0628\u064A\u0631\u0641\u0639 \u0645\u0644\u0641 \u062D\u0636\u0648\u0631 \u0643\u0644 \u064A\u0648\u0645\u060C \u0648\u0627\u0644\u0645\u0648\u0642\u0639 \u0628\u064A\u062D\u0633\u0628 \u0627\u0644\u062A\u0623\u062E\u064A\u0631 \u0648\u0627\u0644\u063A\u064A\u0627\u0628 \u0648\u0627\u0644\u0623\u062C\u0627\u0632\u0627\u062A \u0648\u0627\u0644\u0640KPI \u0644\u0648\u062D\u062F\u0647", icon: _jsx(CalendarCheck, { className: "size-6" }) }), _jsx(Tabs, { tabs: tabs, value: tab, onChange: setTab }), tab === 'upload' && _jsx(UploadDay, {}), tab === 'month' && _jsx(UploadMonth, {}), tab === 'sheet' && mgr && _jsx(Sheet, {}), tab === 'records' && _jsx(Records, {}), tab === 'shifts' && mgr && _jsx(Shifts, {})] }));
}
