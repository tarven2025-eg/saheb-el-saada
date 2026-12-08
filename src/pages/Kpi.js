import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { where } from 'firebase/firestore';
import { BarChart3, Calculator, Lock, Unlock, Sparkles } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection, useKpiConfig } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Field, Input, PageHeader, SidePanel, Table, Textarea, useToast } from '@/components/ui';
import { fmtDateTime, fmtNum, monthLabel } from '@/lib/format';
import { localDate, monthKey, prevMonths } from '@shared/dates';
import { positionById } from '@shared/roles';
function PracticalEntry({ month, max }) {
    const toast = useToast();
    const emps = useCollection('employees', [], 'pe');
    const scores = useCollection('practicalScores', [where('month', '==', month)], `ps${month}`);
    const [draft, setDraft] = useState({});
    const [busy, setBusy] = useState(null);
    const list = emps.data.filter((e) => e.accessRole !== 'gm' && e.status !== 'suspended');
    async function save(id) {
        const d = draft[id];
        if (!d)
            return;
        setBusy(id);
        try {
            await call('setPracticalScore', { employeeId: id, month, score: d.score === '' ? null : Number(d.score), note: d.note });
            toast('ok', 'تم حفظ الدرجة');
            setDraft((x) => { const n = { ...x }; delete n[id]; return n; });
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(null);
    }
    const done = list.filter((e) => scores.data.some((s) => s.employeeId === e.id)).length;
    return (_jsx(Card, { className: "mt-4", title: `إدخال الدرجة العملية (من ${max}) — ${monthLabel(month)}`, subtitle: `التقييم العملي بيتعمل بره الموقع؛ اكتب درجة كل موظف هنا ثم اضغط "حساب الكل". تم إدخال ${done} من ${list.length}`, children: _jsx("div", { className: "space-y-2", children: list.map((e) => {
                const cur = scores.data.find((s) => s.employeeId === e.id);
                const d = draft[e.id] ?? { score: cur ? String(cur.score) : '', note: cur?.note ?? '' };
                const dirty = !!draft[e.id];
                return (_jsxs("div", { className: "grid items-center gap-2 rounded-xl border border-line p-2 sm:grid-cols-[1fr_110px_1fr_auto]", children: [_jsxs("div", { children: [_jsx("p", { className: "font-semibold text-sm", children: e.fullName }), _jsxs("p", { className: "text-xs text-muted", children: [positionById(e.positionId)?.titleAr, cur ? ` · أدخلها ${cur.enteredByName}` : ''] })] }), _jsx(Input, { type: "number", min: 0, max: max, step: "0.5", inputMode: "decimal", placeholder: `0 – ${max}`, value: d.score, onChange: (ev) => setDraft({ ...draft, [e.id]: { ...d, score: ev.target.value } }), "aria-label": "\u0627\u0644\u062F\u0631\u062C\u0629 \u0627\u0644\u0639\u0645\u0644\u064A\u0629" }), _jsx(Input, { placeholder: "\u0645\u0644\u0627\u062D\u0638\u0629 (\u0627\u062E\u062A\u064A\u0627\u0631\u064A)", value: d.note, onChange: (ev) => setDraft({ ...draft, [e.id]: { ...d, note: ev.target.value } }) }), _jsx(Button, { size: "sm", disabled: !dirty, loading: busy === e.id, onClick: () => save(e.id), children: "\u062D\u0641\u0638" })] }, e.id));
            }) }) }));
}
export default function Kpi() {
    const { role } = useAuth();
    const toast = useToast();
    const cfg = useKpiConfig();
    const [month, setMonth] = useState(monthKey(localDate()));
    const list = useCollection('monthlyKPI', [where('month', 'in', prevMonths(month, 3))], `k${month}`);
    const [busy, setBusy] = useState(false);
    const [open, setOpen] = useState(null);
    const [reason, setReason] = useState('');
    const cur = list.data.filter((k) => k.month === month).sort((a, b) => b.result.total - a.result.total);
    const run = async (fn, data, msg) => {
        setBusy(true);
        try {
            const r = await call(fn, data);
            const L = { computed: 'محسوب', skippedLocked: 'مقفل (لم يتغير)', locked: 'تم قفله', ok: '' };
            toast('ok', `${msg} ${Object.entries(r).filter(([k]) => L[k]).map(([k, v]) => `${L[k]}: ${v}`).join(' · ')}`);
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(false);
    };
    const [summary, setSummary] = useState(null);
    const [sumBusy, setSumBusy] = useState(false);
    const summarize = async () => {
        setSumBusy(true);
        setSummary(null);
        try {
            const r = await call('aiAssistant', { month, messages: [{ role: 'user', content: `لخّصلي KPI كل الموظفين لشهر ${monthLabel(month)}: درجة وتقدير كل موظف، أهم نقطة قوة وأهم حاجة محتاج يحسنها، الحضور والأجازات، وفي الآخر ملخص عام للفريق ومين محتاج متابعة.` }] });
            setSummary(r.answer);
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setSumBusy(false);
    };
    const hist = (eid) => prevMonths(month, 3).reverse().map((m) => list.data.find((k) => k.employeeId === eid && k.month === m));
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "\u0645\u0624\u0634\u0631\u0627\u062A \u0627\u0644\u0623\u062F\u0627\u0621 \u0627\u0644\u0634\u0647\u0631\u064A\u0629 (KPI)", subtitle: `نظري ${cfg.theoreticalSource === 'daily' ? `${cfg.daily.accuracy + cfg.daily.commitment} (التدريب اليومي)` : `${Object.values(cfg.theoretical).reduce((a, b) => a + b, 0)} (الاختبارات)`} + عملي ${cfg.practicalPoints} ${cfg.practicalSource === 'manual' ? '(يُدخل يدويًا)' : '(من التقييمات)'} نقطة · سياسة البيانات الناقصة: ${cfg.missingDataPolicy === 'renormalize' ? 'استبعاد وإعادة تحجيم' : 'صفر'}`, icon: _jsx(BarChart3, { className: "size-6" }), actions: _jsxs(_Fragment, { children: [_jsx(Input, { type: "month", value: month, onChange: (e) => setMonth(e.target.value), className: "w-44" }), _jsxs(Button, { loading: busy, onClick: () => run('computeMonthlyKpi', { month }, 'تم الحساب.'), children: [_jsx(Calculator, { className: "size-4" }), "\u062D\u0633\u0627\u0628 \u0627\u0644\u0643\u0644"] }), _jsxs(Button, { variant: "secondary", loading: busy, onClick: () => run('lockMonthlyKpi', { month }, 'تم القفل.'), children: [_jsx(Lock, { className: "size-4" }), "\u0642\u0641\u0644 \u0627\u0644\u0634\u0647\u0631"] }), _jsxs(Button, { variant: "secondary", loading: sumBusy, onClick: summarize, children: [_jsx(Sparkles, { className: "size-4" }), "\u0645\u0644\u062E\u0635 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A"] })] }) }), summary && _jsx(Card, { className: "mb-4", title: `ملخص الذكاء الاصطناعي — ${monthLabel(month)}`, actions: _jsx(Button, { size: "sm", variant: "ghost", onClick: () => setSummary(null), children: "\u0625\u062E\u0641\u0627\u0621" }), children: _jsx("div", { className: "whitespace-pre-wrap text-sm leading-7", children: summary }) }), _jsx(Alert, { tone: "info", children: "\u0627\u0644\u0640KPI \u0628\u064A\u062A\u062D\u0633\u0628 \u0644\u0648\u062D\u062F\u0647 \u0643\u0644 \u064A\u0648\u0645 \u0627\u0644\u0635\u0628\u062D: \u0627\u0644\u0646\u0638\u0631\u064A \u0645\u0646 \u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u064A\u0648\u0645\u064A (\u0627\u0644\u062F\u0642\u0629 + \u0627\u0644\u0627\u0644\u062A\u0632\u0627\u0645)\u060C \u0648\u0627\u0644\u0639\u0645\u0644\u064A \u0645\u0646 \u0627\u0644\u062F\u0631\u062C\u0629 \u0627\u0644\u0644\u064A \u0628\u062A\u062F\u062E\u0644\u0647\u0627 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 + \u0627\u0644\u062D\u0636\u0648\u0631 \u0645\u0646 \u0645\u0644\u0641 \u0627\u0644\u062D\u0636\u0648\u0631 \u0627\u0644\u064A\u0648\u0645\u064A. \u0646\u0642\u0627\u0637 XP \u0648\u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u062D\u0631 \u0644\u0627 \u062A\u062F\u062E\u0644. \u0627\u0644\u062A\u0642\u064A\u064A\u0645\u0627\u062A \u0627\u0644\u0645\u062A\u0643\u0631\u0631\u0629 \u062A\u064F\u062D\u0633\u0628 \u0628\u0627\u0644\u0645\u062A\u0648\u0633\u0637. \u0627\u0644\u062A\u0642\u062F\u064A\u0631 \u062A\u0648\u0635\u064A\u0629 \u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0625\u062F\u0627\u0631\u0629." }), cur.some((k) => k.result.incomplete && !k.locked) && _jsx("div", { className: "mt-3", children: _jsxs(Alert, { tone: "warn", children: [cur.filter((k) => k.result.incomplete).length, " \u0633\u062C\u0644 \u0628\u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0627\u0642\u0635\u0629 \u2014 \u0631\u0627\u062C\u0639 \"\u0643\u064A\u0641 \u062D\u064F\u0633\u0628\u061F\" \u0642\u0628\u0644 \u0627\u0644\u0642\u0641\u0644\u061B \u0642\u062F \u064A\u0643\u0648\u0646 \u0627\u0644\u0645\u0648\u0638\u0641 \u0644\u0645 \u064A\u0624\u062F\u0650 \u0627\u062E\u062A\u0628\u0627\u0631\u064B\u0627 \u0645\u062A\u0627\u062D\u064B\u0627."] }) }), cfg.practicalSource === 'manual' && _jsx(PracticalEntry, { month: month, max: cfg.practicalPoints }), _jsx(Card, { className: "mt-4", title: monthLabel(month), subtitle: `${cur.length} موظف · ${cur.filter((k) => k.locked).length} مقفل`, children: _jsx(Table, { head: ['الموظف', 'الوظيفة', 'الإجمالي', 'نظري', 'عملي', 'التقدير', 'بيانات', '3 أشهر', 'الحالة', ''], empty: !cur.length, children: cur.map((k) => (_jsxs("tr", { children: [_jsx("td", { className: "px-3 py-2 font-semibold", children: k.employeeName }), _jsx("td", { className: "px-3 py-2", children: positionById(k.positionId)?.titleAr }), _jsx("td", { className: "px-3 py-2 num font-extrabold", children: fmtNum(k.result.total, 1) }), _jsx("td", { className: "px-3 py-2 num", children: fmtNum(k.result.theoretical, 1) }), _jsx("td", { className: "px-3 py-2 num", children: fmtNum(k.result.practical, 1) }), _jsx("td", { className: "px-3 py-2", children: _jsx(Badge, { tone: k.result.total >= 80 ? 'ok' : k.result.total >= 70 ? 'gold' : 'crimson', children: k.result.gradeAr }) }), _jsx("td", { className: "px-3 py-2", children: k.result.incomplete ? _jsx(Badge, { tone: "gold", children: "\u0646\u0627\u0642\u0635\u0629" }) : _jsx(Badge, { tone: "ok", children: "\u0645\u0643\u062A\u0645\u0644\u0629" }) }), _jsx("td", { className: "px-3 py-2 num text-xs", children: hist(k.employeeId).map((h) => (h ? fmtNum(h.result.total, 0) : '—')).join(' ← ') }), _jsx("td", { className: "px-3 py-2", children: k.locked ? _jsxs(Badge, { tone: "neutral", children: [_jsx(Lock, { className: "size-3" }), "\u0645\u0642\u0641\u0644"] }) : _jsx(Badge, { tone: "teal", children: "\u0645\u0641\u062A\u0648\u062D" }) }), _jsx("td", { className: "px-3 py-2", children: _jsx(Button, { size: "sm", variant: "ghost", onClick: () => { setOpen(k); setReason(''); }, children: "\u0643\u064A\u0641 \u062D\u064F\u0633\u0628\u061F" }) })] }, k.id))) }) }), _jsx(SidePanel, { open: !!open, onClose: () => setOpen(null), title: open ? `${open.employeeName} — ${monthLabel(open.month)}` : '', children: open && (_jsxs(_Fragment, { children: [_jsxs(Card, { children: [_jsxs("p", { className: "text-4xl font-extrabold num", children: [fmtNum(open.result.total, 1), " ", _jsx("span", { className: "text-base text-muted", children: "/ 100" })] }), _jsxs("p", { className: "mt-1", children: [open.result.gradeAr, " \u00B7 \u0645\u0639\u0627\u0645\u0644 \u0627\u0644\u062A\u062D\u062C\u064A\u0645 ", _jsx("span", { className: "num", children: fmtNum(open.result.scaleFactor, 2) })] }), _jsxs("p", { className: "mt-1 text-xs text-muted", children: ["\u062D\u064F\u0633\u0628 \u0628\u0648\u0627\u0633\u0637\u0629 ", open.computedByName ?? open.computedBy, " \u00B7 ", fmtDateTime(open.computedAt), open.locked && ` · قُفل بواسطة ${open.lockedByName ?? ''}`] })] }), _jsx(Card, { title: "\u0627\u0644\u0645\u0643\u0648\u0646\u0627\u062A \u0648\u0627\u0644\u0645\u0639\u0627\u062F\u0644\u0627\u062A", children: _jsx("ul", { className: "space-y-2", children: open.result.components.map((c) => (_jsxs("li", { className: "rounded-xl border border-line p-3 text-sm", children: [_jsxs("div", { className: "flex justify-between gap-2", children: [_jsxs("b", { children: [c.labelAr, " ", _jsx(Badge, { tone: c.group === 'theoretical' ? 'teal' : 'gold', children: c.group === 'theoretical' ? 'نظري' : 'عملي' })] }), _jsxs("span", { className: "num font-bold", children: [c.earnedPoints == null ? 'لا بيانات' : fmtNum(c.earnedPoints, 1), " / ", fmtNum(c.maxPoints, 1)] })] }), _jsx("p", { className: "mt-1 text-xs text-muted", children: c.formulaAr }), c.sources.length > 0 && _jsxs("p", { className: "mt-1 text-[11px] text-muted", dir: "ltr", children: ["sources: ", c.sources.slice(0, 6).join(', '), c.sources.length > 6 ? '…' : ''] })] }, c.key))) }) }), _jsx(Card, { title: "\u0627\u0644\u0641\u0626\u0627\u062A \u0627\u0644\u0639\u0645\u0644\u064A\u0629 \u0627\u0644\u062E\u0645\u0633 (\u0645\u062A\u0648\u0633\u0637 \u0627\u0644\u062A\u0642\u064A\u064A\u0645\u0627\u062A)", children: _jsx("ul", { className: "space-y-1 text-sm", children: open.result.practicalByCategory.map((c) => _jsxs("li", { className: "flex justify-between", children: [_jsx("span", { children: c.labelAr }), _jsx("span", { className: "num", children: c.percent == null ? '—' : `${c.percent}%` })] }, c.category)) }) }), _jsx(Card, { children: open.result.notesAr.map((n) => _jsxs("p", { className: "text-sm text-muted", children: ["\u2022 ", n] }, n)) }), open.reopenHistory?.length ? _jsx(Card, { title: "\u0633\u062C\u0644 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0641\u062A\u062D", children: open.reopenHistory.map((h) => _jsxs("p", { className: "text-sm", children: [h.by, " \u00B7 ", h.at.slice(0, 16), " \u2014 ", h.reason] }, h.at)) }) : null, _jsx(Card, { children: !open.locked ? (_jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsxs(Button, { size: "sm", loading: busy, onClick: () => run('computeMonthlyKpi', { month: open.month, employeeId: open.employeeId }, 'تمت إعادة الحساب.'), children: [_jsx(Calculator, { className: "size-4" }), "\u0625\u0639\u0627\u062F\u0629 \u062D\u0633\u0627\u0628"] }), _jsxs(Button, { size: "sm", variant: "secondary", loading: busy, onClick: () => run('lockMonthlyKpi', { month: open.month, employeeId: open.employeeId }, 'تم القفل.'), children: [_jsx(Lock, { className: "size-4" }), "\u0642\u0641\u0644"] })] })) : role === 'gm' ? (_jsxs("div", { className: "space-y-2", children: [_jsx(Field, { label: "\u0633\u0628\u0628 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0641\u062A\u062D (\u064A\u064F\u0633\u062C\u0644 \u0641\u064A \u0627\u0644\u062A\u062F\u0642\u064A\u0642)", children: _jsx(Textarea, { value: reason, onChange: (e) => setReason(e.target.value) }) }), _jsxs(Button, { size: "sm", variant: "danger", disabled: !reason.trim(), loading: busy, onClick: async () => { await run('reopenMonthlyKpi', { month: open.month, employeeId: open.employeeId, reason }, 'تمت إعادة الفتح.'); setOpen(null); }, children: [_jsx(Unlock, { className: "size-4" }), "\u0625\u0639\u0627\u062F\u0629 \u0641\u062A\u062D"] })] })) : _jsx("p", { className: "text-sm text-muted", children: "\u0627\u0644\u0633\u062C\u0644 \u0645\u0642\u0641\u0644. \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0641\u062A\u062D \u062A\u062A\u0637\u0644\u0628 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0639\u0644\u064A\u0627 \u0645\u0639 \u0633\u0628\u0628 \u0645\u0648\u062B\u0642." }) })] })) })] }));
}
