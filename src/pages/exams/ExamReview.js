import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { where, documentId } from 'firebase/firestore';
import { ListChecks, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { fetchAll, useCollection, useDocData } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Empty, Field, Input, PageHeader, Select, Spinner, Table, Textarea, useToast } from '@/components/ui';
import { fmtDateTime, fmtPct } from '@/lib/format';
import { EXAM_KINDS } from '@shared/exam';
function needsAttention(s) {
    return s.status === 'submitted' || s.needsHumanReview || (s.oralFollowUps ?? []).some((o) => o.outcome === null);
}
function Detail({ id }) {
    const { can } = useAuth();
    const toast = useToast();
    const nav = useNavigate();
    const { data: s, loading } = useDocData(`examSessions/${id}`);
    const [bank, setBank] = useState({});
    const [manual, setManual] = useState({});
    const [oral, setOral] = useState({});
    const [note, setNote] = useState('');
    const [voidReason, setVoidReason] = useState('');
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        if (!s || !can('manager') || !s.questions.length)
            return;
        const ids = s.questions.map((q) => q.qid);
        (async () => {
            const out = {};
            for (let i = 0; i < ids.length; i += 30)
                (await fetchAll('questionBank', [where(documentId(), 'in', ids.slice(i, i + 30))])).forEach((q) => { out[q.id] = q; });
            setBank(out);
        })().catch(() => undefined);
    }, [s, can]);
    if (loading)
        return _jsx(Spinner, {});
    if (!s)
        return _jsx(Empty, { title: "\u0627\u0644\u062C\u0644\u0633\u0629 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629" });
    async function saveReview(clearFlag = false) {
        setBusy(true);
        try {
            await call('reviewExamSession', {
                sessionId: id, manualGrades: Object.entries(manual).map(([qid, correct]) => ({ qid, correct })),
                oral: Object.entries(oral).map(([qid, o]) => ({ qid, ...o })), humanReviewNote: note || undefined, clearFlag,
            });
            toast('ok', 'تم حفظ المراجعة');
            setManual({});
            setOral({});
            setNote('');
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(false);
    }
    async function voidIt() {
        setBusy(true);
        try {
            await call('voidExamSession', { sessionId: id, reason: voidReason });
            toast('ok', 'تم إلغاء الجلسة');
            nav('/exams/review');
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(false);
    }
    const answerText = (qid) => {
        const q = s.questions.find((x) => x.qid === qid);
        const a = (s.answers ?? {})[qid];
        if (a === undefined || a === null || a === '')
            return '— لم يُجب —';
        if (typeof a === 'number' && q.choices)
            return q.choices[a];
        if (typeof a === 'boolean')
            return a ? 'صح' : 'خطأ';
        return String(a);
    };
    const correctText = (qid) => {
        const r = s.review?.find((x) => x.qid === qid);
        if (r)
            return r.correctText;
        const q = bank[qid];
        if (!q)
            return null;
        if (typeof q.correct === 'number' && q.choices)
            return q.choices[q.correct];
        if (typeof q.correct === 'boolean')
            return q.correct ? 'صح' : 'خطأ';
        return Array.isArray(q.correct) ? q.correct.join(' / ') : String(q.correct ?? '');
    };
    return (_jsxs("div", { className: "space-y-4", children: [_jsxs(Card, { title: `${s.titleAr} — ${s.employeeName ?? ''}`, subtitle: `${EXAM_KINDS[s.kind]} · المحاولة ${s.attemptNo} · ${fmtDateTime(s.submittedAt)}`, actions: _jsx(Link, { to: "/exams/review", children: _jsx(Button, { size: "sm", variant: "secondary", children: "\u0627\u0644\u0642\u0627\u0626\u0645\u0629" }) }), children: [_jsxs("div", { className: "flex flex-wrap gap-2 items-center", children: [_jsx("p", { className: "text-3xl font-extrabold num", children: fmtPct(s.result?.percent) }), s.result?.pendingManual ? _jsxs(Badge, { tone: "gold", children: [s.result.pendingManual, " \u0628\u0627\u0646\u062A\u0638\u0627\u0631 \u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0627\u0644\u064A\u062F\u0648\u064A"] }) : null, s.needsHumanReview && _jsxs(Badge, { tone: "crimson", children: [_jsx(ShieldAlert, { className: "size-3" }), "\u064A\u062D\u062A\u0627\u062C \u0645\u0631\u0627\u062C\u0639\u0629 \u0628\u0634\u0631\u064A\u0629"] })] }), (s.integrityEvents?.length ?? 0) > 0 && _jsx("div", { className: "mt-3", children: _jsxs(Alert, { tone: "warn", title: "\u0625\u0634\u0627\u0631\u0627\u062A \u0627\u0644\u0645\u062A\u0635\u0641\u062D (\u0644\u064A\u0633\u062A \u062F\u0644\u064A\u0644 \u063A\u0634)", children: ["\u062A\u0645 \u062A\u0633\u062C\u064A\u0644 ", s.integrityEvents.length, " \u062D\u062F\u062B \u0645\u063A\u0627\u062F\u0631\u0629 \u0644\u0644\u062A\u0628\u0648\u064A\u0628 \u0623\u062B\u0646\u0627\u0621 \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631. \u0647\u0630\u0647 \u0645\u0624\u0634\u0631\u0627\u062A \u0644\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0641\u0642\u0637 \u2014 \u0627\u0633\u0623\u0644 \u0627\u0644\u0645\u0648\u0638\u0641 \u0648\u0627\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u0634\u0641\u0647\u064A\u0629 \u0642\u0628\u0644 \u0623\u064A \u0642\u0631\u0627\u0631."] }) }), s.humanReviewNotes?.map((n) => _jsxs("p", { className: "mt-2 text-sm text-muted", children: ["\uD83D\uDCDD ", n.by, ": ", n.note] }, n.at))] }), s.questions.map((q, i) => {
                const g = s.graded?.find((x) => x.qid === q.qid);
                const oralItem = s.oralFollowUps?.find((o) => o.qid === q.qid);
                return (_jsxs(Card, { children: [_jsxs("p", { className: "font-semibold", children: [_jsxs("span", { className: "num text-muted", children: [i + 1, "."] }), " ", q.prompt] }), _jsxs("p", { className: "mt-2 text-sm", children: ["\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0645\u0648\u0638\u0641: ", _jsx("b", { children: answerText(q.qid) }), " ", g && (g.correct === null ? _jsx(Badge, { tone: "gold", children: "\u064A\u062F\u0648\u064A" }) : g.correct ? _jsx(Badge, { tone: "ok", children: "\u0635\u062D\u064A\u062D" }) : _jsx(Badge, { tone: "crimson", children: "\u062E\u0637\u0623" }))] }), correctText(q.qid) && _jsxs("p", { className: "text-sm text-muted", children: ["\u0627\u0644\u0645\u0631\u062C\u0639/\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0645\u0639\u062A\u0645\u062F\u0629: ", correctText(q.qid)] }), can('manager') && g && (g.correct === null || q.type === 'short') && (_jsxs("div", { className: "mt-2 flex gap-2", children: [_jsx("span", { className: "text-sm", children: "\u062A\u0635\u062D\u064A\u062D \u064A\u062F\u0648\u064A:" }), _jsx(Button, { size: "sm", variant: manual[q.qid] === true ? 'primary' : 'secondary', onClick: () => setManual({ ...manual, [q.qid]: true }), children: "\u0635\u062D\u064A\u062D" }), _jsx(Button, { size: "sm", variant: manual[q.qid] === false ? 'danger' : 'secondary', onClick: () => setManual({ ...manual, [q.qid]: false }), children: "\u062E\u0637\u0623" })] })), oralItem && (_jsxs("div", { className: "mt-3 rounded-xl bg-gold-soft p-3 text-sm", children: [_jsx("p", { className: "font-bold", children: "\u0633\u0624\u0627\u0644 \u0645\u062A\u0627\u0628\u0639\u0629 \u0634\u0641\u0647\u064A: \u0627\u0637\u0644\u0628 \u0645\u0646 \u0627\u0644\u0645\u0648\u0638\u0641 \u0634\u0631\u062D \u0633\u0628\u0628 \u0625\u062C\u0627\u0628\u062A\u0647." }), oralItem.outcome ? _jsxs("p", { children: ["\u0627\u0644\u0646\u062A\u064A\u062C\u0629: ", oralItem.outcome === 'confirmed' ? 'أكد الفهم' : 'لم يؤكد الفهم', " ", oralItem.notes && `— ${oralItem.notes}`] }) : (_jsxs("div", { className: "mt-2 grid gap-2 sm:grid-cols-[180px_1fr]", children: [_jsxs(Select, { value: oral[q.qid]?.outcome ?? '', onChange: (e) => setOral({ ...oral, [q.qid]: { outcome: e.target.value, notes: oral[q.qid]?.notes ?? '' } }), children: [_jsx("option", { value: "", children: "\u0627\u0644\u0646\u062A\u064A\u062C\u0629\u2026" }), _jsx("option", { value: "confirmed", children: "\u0623\u0643\u062F \u0627\u0644\u0641\u0647\u0645" }), _jsx("option", { value: "not_confirmed", children: "\u0644\u0645 \u064A\u0624\u0643\u062F \u0627\u0644\u0641\u0647\u0645" })] }), _jsx(Input, { placeholder: "\u0645\u0644\u0627\u062D\u0638\u0627\u062A", value: oral[q.qid]?.notes ?? '', onChange: (e) => setOral({ ...oral, [q.qid]: { outcome: oral[q.qid]?.outcome ?? 'confirmed', notes: e.target.value } }) })] }))] }))] }, q.qid));
            }), _jsxs(Card, { title: "\u062D\u0641\u0638 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629", children: [_jsx(Field, { label: "\u0645\u0644\u0627\u062D\u0638\u0629 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0628\u0634\u0631\u064A\u0629 (\u0627\u062E\u062A\u064A\u0627\u0631\u064A)", children: _jsx(Textarea, { value: note, onChange: (e) => setNote(e.target.value) }) }), _jsxs("div", { className: "mt-3 flex flex-wrap gap-2", children: [_jsx(Button, { loading: busy, onClick: () => saveReview(false), children: "\u062D\u0641\u0638" }), can('manager') && s.needsHumanReview && _jsx(Button, { variant: "secondary", loading: busy, onClick: () => saveReview(true), children: "\u062D\u0641\u0638 \u0648\u0625\u0632\u0627\u0644\u0629 \u0639\u0644\u0627\u0645\u0629 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629" })] }), can('manager') && s.status !== 'voided' && (_jsxs("div", { className: "mt-5 border-t border-line pt-4", children: [_jsx("p", { className: "text-sm font-bold text-crimson mb-2", children: "\u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u062C\u0644\u0633\u0629 (\u0641\u0642\u0637 \u0628\u0639\u062F \u0645\u0631\u0627\u062C\u0639\u0629 \u0628\u0634\u0631\u064A\u0629 \u0645\u0648\u062B\u0642\u0629)" }), _jsxs("div", { className: "flex gap-2", children: [_jsx(Input, { placeholder: "\u0627\u0644\u0633\u0628\u0628 \u0627\u0644\u0645\u0648\u062B\u0642", value: voidReason, onChange: (e) => setVoidReason(e.target.value) }), _jsx(Button, { variant: "danger", disabled: !voidReason.trim(), loading: busy, onClick: voidIt, children: "\u0625\u0644\u063A\u0627\u0621" })] })] }))] })] }));
}
export default function ExamReview() {
    const { sessionId } = useParams();
    const { can, eid } = useAuth();
    const sessions = useCollection('examSessions', can('manager') ? [where('mode', '==', 'official')] : [where('supervisorId', '==', eid ?? '')], `r${can('manager')}`);
    const [all, setAll] = useState(false);
    const list = useMemo(() => sessions.data.filter((s) => s.source !== 'paper' && s.status !== 'in_progress' && (all || needsAttention(s))).sort((a, b) => (Number(b.submittedAtMs) || 0) - (Number(a.submittedAtMs) || 0)), [sessions.data, all]);
    if (sessionId)
        return _jsx("div", { className: "max-w-4xl mx-auto", children: _jsx(Detail, { id: sessionId }) });
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631\u0627\u062A", subtitle: "\u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0627\u0644\u064A\u062F\u0648\u064A\u060C \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u0634\u0641\u0647\u064A\u0629\u060C \u0648\u062D\u0627\u0644\u0627\u062A \u062A\u062D\u062A\u0627\u062C \u0645\u0631\u0627\u062C\u0639\u0629 \u0628\u0634\u0631\u064A\u0629", icon: _jsx(ListChecks, { className: "size-6" }), actions: _jsx(Button, { variant: "secondary", size: "sm", onClick: () => setAll((a) => !a), children: all ? 'ما يحتاج متابعة فقط' : 'عرض الكل' }) }), sessions.loading ? _jsx(Spinner, {}) : (_jsx(Table, { head: ['الموظف', 'الاختبار', 'النتيجة', 'المتابعة المطلوبة', ''], empty: !list.length, children: list.map((s) => (_jsxs("tr", { children: [_jsx("td", { className: "px-3 py-2 font-semibold", children: s.employeeName }), _jsx("td", { className: "px-3 py-2", children: s.titleAr }), _jsx("td", { className: "px-3 py-2 num", children: fmtPct(s.result?.percent) }), _jsxs("td", { className: "px-3 py-2 space-x-1 space-x-reverse", children: [s.status === 'submitted' && _jsx(Badge, { tone: "gold", children: "\u062A\u0635\u062D\u064A\u062D \u064A\u062F\u0648\u064A" }), (s.oralFollowUps ?? []).some((o) => o.outcome === null) && _jsx(Badge, { tone: "teal", children: "\u0634\u0641\u0647\u064A" }), s.needsHumanReview && _jsx(Badge, { tone: "crimson", children: "\u0645\u0631\u0627\u062C\u0639\u0629 \u0628\u0634\u0631\u064A\u0629" }), s.status === 'voided' && _jsx(Badge, { tone: "crimson", children: "\u0645\u0644\u063A\u0649" })] }), _jsx("td", { className: "px-3 py-2", children: _jsx(Link, { className: "text-teal font-semibold text-sm", to: `/exams/review/${s.id}`, children: "\u0641\u062A\u062D" }) })] }, s.id))) }))] }));
}
