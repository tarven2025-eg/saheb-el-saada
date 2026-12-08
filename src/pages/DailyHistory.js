import { jsxs as _jsxs, jsx as _jsx, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { History, CheckCircle2, XCircle, Timer, RotateCcw, Dumbbell, ChevronDown } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection } from '@/lib/hooks';
import { usePrefs } from '@/lib/prefs';
import { Alert, Badge, Button, Card, Empty, PageHeader, Tabs, cx } from '@/components/ui';
import { shuffle } from '@shared/exam';
import { positionBank } from '@shared/promotion';
const dayLabel = (d) => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${d}T12:00:00`));
function fromReview(r) {
    const options = r.choices?.length ? r.choices : ['صح', 'خطأ'];
    return { id: r.qid, prompt: r.prompt, options, correct: Math.max(0, options.indexOf(r.correctText)), explanation: r.explanation };
}
function fromQuestion(q) {
    if (q.type === 'tf')
        return { id: q.id, prompt: q.prompt, options: ['صح', 'خطأ'], correct: q.correct ? 0 : 1, explanation: q.explanation };
    const order = shuffle(q.choices.map((_, i) => i), Math.random);
    return { id: q.id, prompt: q.prompt, options: order.map((i) => q.choices[i]), correct: order.indexOf(q.correct), explanation: q.explanation };
}
function Practice({ deck, onExit, title }) {
    const { play } = usePrefs();
    const [cards, setCards] = useState(deck);
    const [i, setI] = useState(0);
    const [picked, setPicked] = useState(null);
    const [score, setScore] = useState({ ok: 0, all: 0 });
    const c = cards[i];
    if (!c)
        return _jsxs(Card, { children: [_jsxs("p", { className: "font-bold", children: ["\u062E\u0644\u0635\u062A! \u062C\u0628\u062A ", score.ok, " \u0645\u0646 ", score.all, "."] }), _jsxs("div", { className: "mt-3 flex gap-2", children: [_jsxs(Button, { onClick: () => { setCards(deck()); setI(0); setScore({ ok: 0, all: 0 }); }, children: [_jsx(RotateCcw, { className: "size-4" }), "\u062A\u0627\u0646\u064A \u0628\u0623\u0633\u0626\u0644\u0629 \u062C\u062F\u064A\u062F\u0629"] }), _jsx(Button, { variant: "secondary", onClick: onExit, children: "\u0631\u062C\u0648\u0639" })] })] });
    function pick(k) {
        if (picked !== null)
            return;
        setPicked(k);
        const ok = k === c.correct;
        play(ok ? 'ok' : 'bad');
        setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), all: s.all + 1 }));
    }
    return (_jsxs(Card, { title: title, subtitle: `سؤال ${i + 1} من ${cards.length} · صح ${score.ok} — تمرين بس، مش داخل في التقييم`, actions: _jsx(Button, { size: "sm", variant: "ghost", onClick: onExit, children: "\u0625\u0646\u0647\u0627\u0621" }), children: [_jsx("p", { className: "mb-3 font-semibold leading-7", children: c.prompt }), _jsx("div", { className: "grid gap-2 sm:grid-cols-2", children: c.options.map((o, k) => (_jsx("button", { disabled: picked !== null, onClick: () => pick(k), className: cx('rounded-lg border px-3 py-2 text-start text-sm font-semibold', picked !== null && k === c.correct ? 'border-ok bg-teal-soft text-ok' : picked === k ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal'), children: o }, k))) }), picked !== null && (_jsxs("div", { className: "mt-3 flex flex-wrap items-center justify-between gap-2", children: [_jsx("p", { className: "text-sm text-muted", children: c.explanation }), _jsx(Button, { onClick: () => { setI(i + 1); setPicked(null); }, children: "\u0627\u0644\u062A\u0627\u0644\u064A" })] }))] }));
}
export default function DailyHistory() {
    const { eid, employee } = useAuth();
    const drills = useCollection(eid ? 'dailyDrills' : null, [where('employeeId', '==', eid ?? '')], `hist${eid}`);
    const [tab, setTab] = useState('days');
    const [open, setOpen] = useState(null);
    const [mode, setMode] = useState(null);
    const days = useMemo(() => drills.data.filter((d) => d.status === 'done').sort((a, b) => b.date.localeCompare(a.date)), [drills.data]);
    const mistakes = useMemo(() => {
        const seen = new Set();
        return days.flatMap((d) => d.review ?? []).filter((r) => !r.correct && !seen.has(r.qid) && (seen.add(r.qid), true));
    }, [days]);
    // His own bank: same filters as the daily training (his section + his job), thousands of questions.
    const myBank = useMemo(() => positionBank(employee?.positionId), [employee?.positionId]);
    if (mode === 'mistakes')
        return _jsx("div", { className: "max-w-3xl mx-auto", children: _jsx(Practice, { title: "\u0630\u0627\u0643\u0631 \u063A\u0644\u0637\u0627\u062A\u0643", deck: () => shuffle(mistakes, Math.random).slice(0, 15).map(fromReview), onExit: () => setMode(null) }) });
    if (mode === 'free')
        return _jsx("div", { className: "max-w-3xl mx-auto", children: _jsx(Practice, { title: "\u062A\u0645\u0631\u0651\u0646 \u0628\u0631\u0627\u062D\u062A\u0643", deck: () => shuffle(myBank, Math.random).slice(0, 10).map(fromQuestion), onExit: () => setMode(null) }) });
    return (_jsxs("div", { className: "max-w-3xl mx-auto", children: [_jsx(PageHeader, { title: "\u0633\u062C\u0644 \u062A\u062F\u0631\u064A\u0628\u064A", subtitle: "\u0627\u0631\u062C\u0639 \u0644\u0623\u064A \u064A\u0648\u0645 \u0641\u0627\u062A \u0628\u0623\u0633\u0626\u0644\u062A\u0647 \u0648\u0625\u062C\u0627\u0628\u0627\u062A\u0647\u060C \u0648\u0630\u0627\u0643\u0631 \u0627\u0644\u062D\u0627\u062C\u0627\u062A \u0627\u0644\u0644\u064A \u063A\u0644\u0637\u062A \u0641\u064A\u0647\u0627", icon: _jsx(History, { className: "size-6" }), actions: _jsx(Link, { to: "/daily", children: _jsx(Button, { variant: "secondary", size: "sm", children: "\u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647" }) }) }), _jsx(Tabs, { tabs: [{ id: 'days', label: 'الأيام اللي فاتت', count: days.length }, { id: 'mistakes', label: 'غلطاتي', count: mistakes.length }, { id: 'free', label: 'تمرين حر' }], value: tab, onChange: setTab }), tab === 'days' && (days.length ? (_jsx("div", { className: "space-y-3", children: days.map((d) => {
                    const id = d.date;
                    const isOpen = open === id;
                    return (_jsxs(Card, { children: [_jsxs("button", { className: "flex w-full items-center justify-between gap-2 text-start", onClick: () => setOpen(isOpen ? null : id), children: [_jsx("span", { className: "font-bold", children: dayLabel(d.date) }), _jsxs("span", { className: "flex items-center gap-2", children: [_jsx(Badge, { tone: (d.correct ?? 0) >= d.total - 1 ? 'ok' : (d.correct ?? 0) >= d.total / 2 ? 'gold' : 'crimson', children: _jsxs("span", { className: "num", children: [d.correct ?? 0, "/", d.total] }) }), _jsx(ChevronDown, { className: cx('size-4 transition', isOpen && 'rotate-180') })] })] }), isOpen && (d.review?.length ? (_jsx("ol", { className: "mt-3 space-y-3", children: d.review.map((r, k) => (_jsxs("li", { className: "rounded-xl border border-line p-3 text-sm", children: [_jsxs("p", { className: "font-semibold leading-7", children: [_jsxs("span", { className: "num text-muted me-1", children: [k + 1, "."] }), r.prompt] }), _jsxs("p", { className: "mt-1 flex items-center gap-1 text-ok", children: [_jsx(CheckCircle2, { className: "size-4 shrink-0" }), "\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D: ", r.correctText] }), !r.correct && _jsx("p", { className: "mt-1 flex items-center gap-1 text-crimson", children: r.timedOut ? _jsxs(_Fragment, { children: [_jsx(Timer, { className: "size-4 shrink-0" }), "\u0627\u0644\u0648\u0642\u062A \u062E\u0644\u0635"] }) : _jsxs(_Fragment, { children: [_jsx(XCircle, { className: "size-4 shrink-0" }), "\u0625\u062C\u0627\u0628\u062A\u0643: ", r.answerText ?? '—'] }) }), r.explanation && _jsx("p", { className: "mt-1 text-muted", children: r.explanation })] }, r.qid))) })) : _jsx("p", { className: "mt-2 text-sm text-muted", children: "\u0627\u0644\u0623\u064A\u0627\u0645 \u0627\u0644\u0642\u062F\u064A\u0645\u0629 \u0642\u0628\u0644 \u0627\u0644\u062A\u062D\u062F\u064A\u062B \u062F\u0647 \u0645\u0641\u064A\u0647\u0627\u0634 \u062A\u0641\u0627\u0635\u064A\u0644 \u0627\u0644\u0623\u0633\u0626\u0644\u0629." }))] }, id));
                }) })) : _jsx(Empty, { title: "\u0644\u0633\u0647 \u0645\u0641\u064A\u0634 \u0623\u064A\u0627\u0645 \u062A\u062F\u0631\u064A\u0628", children: "\u0627\u0628\u062F\u0623 \u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647 \u0648\u0647\u064A\u062A\u0633\u062C\u0644 \u0647\u0646\u0627 \u0628\u0623\u0633\u0626\u0644\u062A\u0647." })), tab === 'mistakes' && (_jsx(Card, { title: "\u0630\u0627\u0643\u0631 \u063A\u0644\u0637\u0627\u062A\u0643", subtitle: "\u0643\u0644 \u0633\u0624\u0627\u0644 \u063A\u0644\u0637\u062A \u0641\u064A\u0647 \u0642\u0628\u0644 \u0643\u062F\u0647 \u2014 \u0648\u0627\u0644\u0633\u0624\u0627\u0644 \u0627\u0644\u0644\u064A \u0628\u062A\u063A\u0644\u0637 \u0641\u064A\u0647 \u0628\u064A\u0631\u062C\u0639\u0644\u0643 \u0641\u064A \u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u064A\u0648\u0645\u064A \u0643\u0645\u0627\u0646", children: mistakes.length ? _jsxs(Button, { onClick: () => setMode('mistakes'), children: [_jsx(RotateCcw, { className: "size-4" }), "\u0627\u0628\u062F\u0623 (", mistakes.length, " \u0633\u0624\u0627\u0644)"] }) : _jsx("p", { className: "text-sm text-muted", children: "\u0645\u0641\u064A\u0634 \u063A\u0644\u0637\u0627\u062A \u2014 \u0628\u0631\u0627\u0641\u0648 \uD83D\uDC4F" }) })), tab === 'free' && (_jsxs(Card, { title: "\u062A\u0645\u0631\u064A\u0646 \u062D\u0631", subtitle: `${myBank.length.toLocaleString('ar-EG')} سؤال من قسمك ووظيفتك — كل مرة أسئلة مختلفة`, children: [_jsx(Alert, { tone: "info", children: "\u0627\u0644\u062A\u0645\u0631\u064A\u0646 \u0627\u0644\u062D\u0631 \u0644\u0644\u0645\u0630\u0627\u0643\u0631\u0629 \u0628\u0633 \u0648\u0645\u0634 \u062F\u0627\u062E\u0644 \u0641\u064A \u0627\u0644\u062A\u0642\u064A\u064A\u0645. \u0627\u0644\u062A\u0642\u064A\u064A\u0645 \u0645\u0646 \u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647 (5 \u0623\u0633\u0626\u0644\u0629 \u0628\u062A\u0648\u0642\u064A\u062A)." }), _jsxs(Button, { className: "mt-3", onClick: () => setMode('free'), children: [_jsx(Dumbbell, { className: "size-4" }), "\u0627\u0628\u062F\u0623 10 \u0623\u0633\u0626\u0644\u0629"] })] }))] }));
}
