import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { MessageCircle, Send, X, Sparkles, RotateCcw, Paperclip, FileSpreadsheet, Check, Ban, Loader2, Zap } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { call, db, errorMessage, tp } from '@/lib/firebase';
import { readRows } from '@/lib/sheetFile';
import { previewFileAction, runAiAction, undoAiAction } from '@/lib/aiActions';
import { AI_ACTION_LABEL, AI_ACTION_SENSITIVE, sheetToText } from '@shared/aiActions';
import { staffAnswer, STAFF_SUGGESTIONS } from '@shared/staffHelper';
import { isWeak } from '@shared/srs';
import { localDate, monthKey } from '@shared/dates';
import { cx } from './ui';
const KEY = 'saada.chat';
const load = () => { try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '[]');
}
catch {
    return [];
} };
const SUGGEST_MGR = ['وزّع الموظفين اللي من غير مشرف على المشرفين بالتساوي', 'وافق على طلبات الانضمام المطابقة للكشف', 'فكّر اللي متدربوش النهارده', 'لخّصلي الـKPI الشهر ده'];
const SUGGEST_SUP = ['مين في فريقي متأخر أو غايب الشهر ده؟', 'فكّر فريقي اللي متدربوش النهارده', 'ابعت لفريقي رسالة تشجيع'];
const STATE_AR = { pending: 'مستني تأكيد', running: 'بيتنفذ', done: 'اتنفذ', failed: 'فشل', cancelled: 'اتلغى', undone: 'اتنفذ وبعدين اترجع' };
/** What the assistant reads back for each turn: executed / cancelled actions are noted so it doesn't repeat them. */
function forApi(t) {
    if (t.role !== 'assistant' || !t.actions?.length)
        return { role: t.role, content: t.content };
    return { role: t.role, content: `${t.content}\n\n${t.actions.map((a) => `[${STATE_AR[a.state]}: ${a.summary}${a.result ? ` — ${a.result}` : ''}]`).join('\n')}` };
}
function ActionCard({ a, onRun, onCancel, onUndo }) {
    const danger = AI_ACTION_SENSITIVE.includes(a.kind);
    const [undoing, setUndoing] = useState(false);
    return (_jsx("div", { className: cx('mt-2 rounded-xl border bg-surface p-3 text-sm', a.state === 'done' ? 'border-ok/40' : a.state === 'failed' ? 'border-crimson/40' : danger ? 'border-crimson/30' : 'border-teal/30'), children: _jsxs("div", { className: "flex items-start gap-2", children: [_jsx(Zap, { className: cx('mt-0.5 size-4 shrink-0', danger ? 'text-crimson' : 'text-teal') }), _jsxs("div", { className: "min-w-0 flex-1", children: [_jsx("p", { className: "text-[11px] font-bold text-muted", children: AI_ACTION_LABEL[a.kind] }), _jsx("p", { className: "font-semibold leading-6", children: a.summary }), a.details.length > 0 && _jsx("ul", { className: "mt-1 space-y-0.5 text-xs leading-5 text-muted", children: a.details.map((d, i) => _jsxs("li", { children: ["\u2022 ", d] }, i)) }), a.preview && a.preview.length > 0 && a.state === 'pending' && _jsx("ul", { className: "mt-1.5 space-y-0.5 rounded-lg bg-teal/5 p-2 text-xs leading-5", children: a.preview.map((d, i) => _jsx("li", { children: d }, i)) }), a.state === 'pending' && (_jsxs("div", { className: "mt-2 flex gap-2", children: [_jsxs("button", { onClick: onRun, className: cx('flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold text-white dark:text-[#0f1716]', danger ? 'bg-crimson' : 'bg-teal'), children: [_jsx(Check, { className: "size-3.5" }), "\u0646\u0641\u0651\u0630"] }), _jsxs("button", { onClick: onCancel, className: "flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs", children: [_jsx(Ban, { className: "size-3.5" }), "\u0625\u0644\u063A\u0627\u0621"] })] })), a.state === 'running' && _jsxs("p", { className: "mt-2 flex items-center gap-1 text-xs text-muted", children: [_jsx(Loader2, { className: "size-3.5 animate-spin" }), "\u0628\u064A\u062A\u0646\u0641\u0630\u2026"] }), a.state === 'done' && _jsxs("p", { className: "mt-2 text-xs font-semibold text-ok", children: ["\u2713 ", a.result] }), a.state === 'done' && a.undo && _jsxs("button", { disabled: undoing, onClick: () => { setUndoing(true); onUndo(); }, className: "mt-1.5 flex items-center gap-1 rounded-lg border border-line px-3 py-1 text-xs disabled:opacity-50", children: [_jsx(RotateCcw, { className: "size-3.5" }), undoing ? 'بيرجع…' : 'تراجع'] }), a.state === 'undone' && _jsxs("p", { className: "mt-2 text-xs font-semibold text-muted", children: ["\u21A9 ", a.result] }), a.state === 'failed' && _jsxs("p", { className: "mt-2 text-xs font-semibold text-crimson", children: ["\u2717 ", a.result] }), a.state === 'cancelled' && _jsx("p", { className: "mt-2 text-xs text-muted", children: "\u0627\u062A\u0644\u063A\u0649" })] })] }) }));
}
/** Friendly in-app assistant (Gemini, server-side). Shared by the floating bubble and the /ai page.
 *  For managers and supervisors it can also prepare actions (cards with "نفّذ") and read an attached Excel. */
export function ChatPanel({ className, onClose }) {
    const { employee, can, restaurant } = useAuth();
    const mgmt = can('supervisor');
    const [turns, setTurns] = useState(load);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [file, setFile] = useState(null);
    const [pendingFile, setPendingFile] = useState(null);
    const fileInput = useRef(null);
    const end = useRef(null);
    useEffect(() => { try {
        sessionStorage.setItem(KEY, JSON.stringify(turns.slice(-30)));
    }
    catch { /* ignore */ } end.current?.scrollIntoView({ block: 'end' }); }, [turns, busy]);
    async function attach(f) {
        if (!f)
            return;
        try {
            const rows = await readRows(f);
            setPendingFile({ name: f.name, rows });
        }
        catch (e) {
            setTurns((t) => [...t, { role: 'assistant', content: `⚠️ ${errorMessage(e)}` }]);
        }
        if (fileInput.current)
            fileInput.current.value = '';
    }
    /** The employee's own data for the free helper (read once, with the employee's own permissions). */
    const staffCtx = useRef(null);
    async function loadStaffCtx() {
        if (staffCtx.current)
            return staffCtx.current;
        const eid = employee?.id;
        const today = localDate();
        const month = monthKey(today);
        const safe = async (f, d) => { try {
            return await f();
        }
        catch {
            return d;
        } };
        const [kpi, daily, drill, prog, ov] = await Promise.all([
            safe(async () => (eid ? (await getDoc(doc(db, tp('monthlyKPI'), `${eid}_${month}`))).data() : undefined), undefined),
            safe(async () => (eid ? (await getDoc(doc(db, tp('dailyStats'), `${eid}_${month}`))).data() : undefined), undefined),
            safe(async () => (eid ? (await getDoc(doc(db, tp('dailyDrills'), `${eid}_${today}`))).data() : undefined), undefined),
            safe(async () => (eid ? (await getDoc(doc(db, tp('trainingProgress'), eid))).data() : undefined), undefined),
            safe(async () => Object.fromEntries((await getDocs(collection(db, tp('menuOverrides')))).docs.map((d) => [d.id, d.data()])), {}),
        ]);
        const cards = (prog?.cards ?? {});
        staffCtx.current = {
            firstName: first, positionId: employee?.positionId ?? null,
            kpi: kpi?.result ? { total: kpi.result.total, gradeAr: kpi.result.gradeAr, components: kpi.result.components ?? [] } : null,
            daily: daily ? { days: daily.days ?? 0, correct: daily.correct ?? 0, total: daily.total ?? 0 } : null,
            trainedToday: eid ? drill?.status === 'done' : null,
            weakItemIds: Object.entries(cards).filter(([, c]) => isWeak(c)).map(([id]) => id),
            overrides: ov,
        };
        return staffCtx.current;
    }
    async function send(q = text) {
        const typed = q.trim();
        if ((!typed && !pendingFile) || busy)
            return;
        const att = pendingFile;
        const ask = typed || 'اقرا الملف ده وقولي فيه إيه وتقترح نعمل بيه إيه';
        const content = att ? `${ask}\n\n${sheetToText(att.name, att.rows)}` : ask;
        const next = [...turns, { role: 'user', content, text: ask, file: att?.name }];
        const activeFile = att ?? file;
        if (att) {
            setFile(att);
            setPendingFile(null);
        }
        setTurns(next);
        setText('');
        setBusy(true);
        if (!mgmt) {
            // Employees: free helper from the site's own data — no AI service, no cost.
            try {
                const r = staffAnswer(ask, await loadStaffCtx());
                await new Promise((res) => setTimeout(res, 350));
                setTurns([...next, { role: 'assistant', content: r.text, links: r.links }]);
            }
            catch (e) {
                setTurns([...next, { role: 'assistant', content: `⚠️ ${errorMessage(e)}` }]);
            }
            setBusy(false);
            return;
        }
        try {
            const r = await call('aiAssistant', { messages: next.map(forApi), hasFile: !!activeFile });
            const acts = (r.actions ?? []).map((a) => ({ ...a, state: 'pending' }));
            setTurns([...next, { role: 'assistant', content: r.answer, actions: acts }]);
            // File actions: show the server's dry run on the card, so the user sees exactly what will be saved.
            const ti = next.length;
            for (const a of acts.filter((x) => x.kind === 'import_employees_from_file' || x.kind === 'upload_attendance_from_file')) {
                previewFileAction(a, activeFile).then((p) => patch(ti, a.id, { preview: p })).catch((e) => patch(ti, a.id, { preview: [`⚠️ ${errorMessage(e)}`] }));
            }
        }
        catch (e) {
            setTurns([...next, { role: 'assistant', content: `⚠️ ${errorMessage(e)}` }]);
        }
        setBusy(false);
    }
    function patch(ti, id, p) {
        setTurns((all) => all.map((t, i) => (i !== ti ? t : { ...t, actions: t.actions?.map((a) => (a.id === id ? { ...a, ...p } : a)) })));
    }
    async function run(ti, a) {
        patch(ti, a.id, { state: 'running' });
        try {
            const r = await runAiAction(a, file);
            patch(ti, a.id, { state: 'done', result: r.result, undo: r.undo });
        }
        catch (e) {
            patch(ti, a.id, { state: 'failed', result: errorMessage(e) });
        }
    }
    async function undo(ti, a) {
        if (!a.undo)
            return;
        try {
            patch(ti, a.id, { state: 'undone', result: await undoAiAction(a.undo), undo: null });
        }
        catch (e) {
            patch(ti, a.id, { result: `${a.result} — التراجع ماتمش: ${errorMessage(e)}` });
        }
    }
    async function runAll(ti) {
        for (const a of turns[ti].actions?.filter((x) => x.state === 'pending') ?? [])
            await run(ti, a);
    }
    const first = employee?.fullName?.split(/\s|–/)[0] ?? '';
    const suggestions = can('manager') ? SUGGEST_MGR : mgmt ? SUGGEST_SUP : STAFF_SUGGESTIONS;
    return (_jsxs("div", { className: cx('flex flex-col bg-surface', className), children: [_jsxs("div", { className: "flex items-center gap-2 border-b border-line bg-teal px-4 py-3 text-white dark:text-[#0f1716]", children: [_jsx(Sparkles, { className: "size-5" }), _jsxs("div", { className: "flex-1 leading-tight", children: [_jsxs("p", { className: "font-bold", children: ["\u0645\u0633\u0627\u0639\u062F ", restaurant?.isSaada ? 'صاحب السعادة' : 'Servio'] }), _jsx("p", { className: "text-xs opacity-90", children: mgmt ? 'اسأله أو اطلب منه ينفّذ — بيجهزلك وإنت تأكد' : 'بيرد من المنيو والأكاديمية ونتيجتك' })] }), turns.length > 0 && _jsx("button", { onClick: () => { setTurns([]); setFile(null); setPendingFile(null); }, className: "rounded-lg p-1.5 hover:bg-white/15", "aria-label": "\u0645\u062D\u0627\u062F\u062B\u0629 \u062C\u062F\u064A\u062F\u0629", title: "\u0645\u062D\u0627\u062F\u062B\u0629 \u062C\u062F\u064A\u062F\u0629", children: _jsx(RotateCcw, { className: "size-4" }) }), onClose && _jsx("button", { onClick: onClose, className: "rounded-lg p-1.5 hover:bg-white/15", "aria-label": "\u0625\u063A\u0644\u0627\u0642", children: _jsx(X, { className: "size-5" }) })] }), _jsxs("div", { className: "flex-1 space-y-3 overflow-y-auto p-4", children: [turns.length === 0 && (_jsxs("div", { className: "space-y-3", children: [_jsx("div", { className: "max-w-[85%] rounded-2xl rounded-ss-sm bg-surface-2 px-4 py-3 text-sm leading-7", children: mgmt
                                    ? _jsxs(_Fragment, { children: ["\u0623\u0647\u0644\u064B\u0627 ", first, " \uD83D\uDC4B \u0623\u0646\u0627 \u0645\u0633\u0627\u0639\u062F\u0643. \u0627\u0633\u0623\u0644\u0646\u064A \u0639\u0646 \u0623\u064A \u062D\u0627\u062C\u0629 \u062A\u062E\u0635 ", can('manager') ? 'الموظفين' : 'فريقك', "\u060C \u0623\u0648 \u0642\u0648\u0644\u064A \u0623\u0639\u0645\u0644 \u0625\u064A\u0647 \u0648\u0623\u0646\u0627 \u0623\u062C\u0647\u0632\u0647 \u0648\u0625\u0646\u062A \u062A\u062F\u0648\u0633 ", _jsx("b", { children: "\u0646\u0641\u0651\u0630" }), ". \u0648\u062A\u0642\u062F\u0631 \u062A\u0631\u0641\u0639\u0644\u064A \u0645\u0644\u0641 Excel \uD83D\uDCCE (\u0643\u0634\u0641 \u0645\u0648\u0638\u0641\u064A\u0646 \u0623\u0648 \u062D\u0636\u0648\u0631) \u0648\u0623\u0646\u0627 \u0623\u062A\u0635\u0631\u0641 \u0641\u064A\u0647."] })
                                    : _jsxs(_Fragment, { children: ["\u0623\u0647\u0644\u064B\u0627 ", first, " \uD83D\uDC4B \u0623\u0646\u0627 \u0645\u0633\u0627\u0639\u062F\u0643 \u0647\u0646\u0627. \u0627\u0633\u0623\u0644\u0646\u064A \u0639\u0646 \u0623\u064A \u0635\u0646\u0641 \u0641\u064A \u0627\u0644\u0645\u0646\u064A\u0648\u060C \u0627\u0644\u062E\u062F\u0645\u0629\u060C \u0627\u0644\u062A\u0639\u0627\u0645\u0644 \u0645\u0639 \u0627\u0644\u0636\u064A\u0648\u0641\u060C \u0623\u0648 \u0623\u064A \u062D\u0627\u062C\u0629 \u0641\u064A \u0627\u0644\u0645\u0648\u0642\u0639."] }) }), _jsx("div", { className: "flex flex-wrap gap-2", children: suggestions.map((s) => _jsx("button", { onClick: () => send(s), className: "rounded-full border border-line px-3 py-1 text-xs hover:border-teal", children: s }, s)) })] })), turns.map((t, i) => {
                        const pending = t.actions?.filter((a) => a.state === 'pending').length ?? 0;
                        return (_jsx("div", { className: cx('flex', t.role === 'user' ? 'justify-start' : 'justify-end'), children: _jsxs("div", { className: cx('max-w-[90%]', t.role === 'user' ? '' : 'w-full sm:w-auto'), children: [_jsxs("div", { className: cx('whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-7', t.role === 'user' ? 'rounded-ss-sm bg-teal text-white dark:text-[#0f1716]' : 'rounded-se-sm bg-surface-2'), children: [t.file && _jsxs("span", { className: "mb-1 flex items-center gap-1 text-xs font-bold opacity-90", children: [_jsx(FileSpreadsheet, { className: "size-3.5" }), t.file] }), t.text ?? t.content] }), t.links && t.links.length > 0 && _jsx("div", { className: "mt-1.5 flex flex-wrap gap-1.5", children: t.links.map((l) => _jsxs(Link, { to: l.to, onClick: onClose, className: "rounded-full border border-teal/40 bg-teal/5 px-3 py-1 text-xs font-semibold text-teal hover:bg-teal/10", children: [l.label, " \u2190"] }, l.to)) }), t.actions?.map((a) => _jsx(ActionCard, { a: a, onRun: () => run(i, a), onCancel: () => patch(i, a.id, { state: 'cancelled' }), onUndo: () => undo(i, a) }, a.id)), pending > 1 && _jsxs("button", { onClick: () => runAll(i), className: "mt-2 w-full rounded-xl bg-teal py-2 text-xs font-bold text-white dark:text-[#0f1716]", children: ["\u0646\u0641\u0651\u0630 \u0627\u0644\u0643\u0644 (", pending, ")"] })] }) }, i));
                    }), busy && _jsx("div", { className: "flex justify-end", children: _jsxs("div", { className: "rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted", children: ["\u0628\u064A\u0643\u062A\u0628", _jsx("span", { className: "animate-pulse", children: "\u2026" })] }) }), _jsx("div", { ref: end })] }), pendingFile && (_jsxs("div", { className: "mx-3 mb-1 flex items-center gap-2 rounded-xl border border-teal/40 bg-teal/5 px-3 py-2 text-xs", children: [_jsx(FileSpreadsheet, { className: "size-4 text-teal" }), _jsxs("span", { className: "flex-1 truncate font-semibold", children: [pendingFile.name, " \u2014 ", pendingFile.rows.length, " \u0635\u0641"] }), _jsx("button", { onClick: () => setPendingFile(null), "aria-label": "\u0634\u064A\u0644 \u0627\u0644\u0645\u0644\u0641", children: _jsx(X, { className: "size-4" }) })] })), _jsxs("form", { className: "flex gap-2 border-t border-line p-3", onSubmit: (e) => { e.preventDefault(); send(); }, children: [mgmt && (_jsxs(_Fragment, { children: [_jsx("input", { ref: fileInput, type: "file", accept: ".xlsx,.csv,.txt", className: "hidden", onChange: (e) => attach(e.target.files?.[0]) }), _jsx("button", { type: "button", onClick: () => fileInput.current?.click(), className: "grid size-11 shrink-0 place-items-center rounded-xl border border-line text-muted hover:border-teal hover:text-teal", "aria-label": "\u0625\u0631\u0641\u0627\u0642 \u0645\u0644\u0641 Excel", title: "\u0625\u0631\u0641\u0627\u0642 \u0645\u0644\u0641 Excel", children: _jsx(Paperclip, { className: "size-5" }) })] })), _jsx("input", { value: text, onChange: (e) => setText(e.target.value), placeholder: mgmt ? 'اسأل أو اطلب حاجة تتعمل…' : 'اكتب سؤالك…', "aria-label": "\u0631\u0633\u0627\u0644\u062A\u0643", className: "h-11 min-w-0 flex-1 rounded-xl border border-line bg-canvas px-3 text-sm focus:border-teal focus:outline-none" }), _jsx("button", { type: "submit", disabled: busy || (!text.trim() && !pendingFile), className: "grid size-11 shrink-0 place-items-center rounded-xl bg-teal text-white disabled:opacity-50 dark:text-[#0f1716]", "aria-label": "\u0625\u0631\u0633\u0627\u0644", children: _jsx(Send, { className: "size-5" }) })] })] }));
}
export function ChatWidget() {
    const [open, setOpen] = useState(false);
    return (_jsxs("div", { className: "no-print", children: [open && _jsx(ChatPanel, { onClose: () => setOpen(false), className: "fixed bottom-20 end-3 z-50 h-[min(70dvh,560px)] w-[min(94vw,380px)] overflow-hidden rounded-2xl border border-line shadow-2xl lg:bottom-5 lg:end-5" }), !open && (_jsxs("button", { onClick: () => setOpen(true), className: "fixed bottom-20 end-4 z-40 flex items-center gap-2 rounded-full bg-teal px-4 py-3 font-bold text-white shadow-xl hover:brightness-110 lg:bottom-6 lg:end-6 dark:text-[#0f1716]", "aria-label": "\u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0633\u0627\u0639\u062F", children: [_jsx(MessageCircle, { className: "size-5" }), _jsx("span", { className: "hidden sm:inline", children: "\u0627\u0633\u0623\u0644 \u0627\u0644\u0645\u0633\u0627\u0639\u062F" })] }))] }));
}
