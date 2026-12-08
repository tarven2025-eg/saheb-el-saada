import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Zap, Timer, CheckCircle2, XCircle, Award, BookOpen, Flame, History } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useDocData } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { usePrefs } from '@/lib/prefs';
import { Alert, Button, Card, PageHeader, Progress, Spinner, cx } from '@/components/ui';
import { localDate, monthKey } from '@shared/dates';
import { DAILY_QUESTIONS, DAILY_SECONDS, AMBASSADOR_DAYS, AMBASSADOR_ACCURACY } from '@shared/daily';
const PRAISE = ['إيه الحلاوة دي 🔥', 'برافو عليك 👏', 'كده الشغل 😎', 'جامد جدًا 💪'];
const CHEER = ['ولا يهمك، بكرة أحسن 💪', 'اتعلمت حاجة جديدة النهارده 👍', 'قربت! كمّل كل يوم 😉'];
export default function Daily() {
    const { eid } = useAuth();
    const { play } = usePrefs();
    const [v, setV] = useState(null);
    const [err, setErr] = useState(null);
    const [busy, setBusy] = useState(false);
    const [fb, setFb] = useState(null);
    const [picked, setPicked] = useState(undefined);
    const [left, setLeft] = useState(DAILY_SECONDS);
    const offset = useRef(0); // server clock − device clock
    const month = monthKey(localDate());
    const stats = useDocData(eid ? `dailyStats/${eid}_${month}` : null);
    const totals = useDocData(eid ? `dailyTotals/${eid}` : null);
    const load = useCallback(async (opts = {}) => {
        setBusy(true);
        setErr(null);
        try {
            const r = await call('getDailyDrill', opts);
            if (r.serverNowMs)
                offset.current = r.serverNowMs - Date.now();
            setV(r);
            setFb(null);
            setPicked(undefined);
        }
        catch (e) {
            setErr(errorMessage(e));
        }
        setBusy(false);
    }, []);
    useEffect(() => { load({ peek: true }); }, [load]);
    const answer = useCallback(async (a) => {
        if (!v?.drillId || fb || busy)
            return;
        setBusy(true);
        setPicked(a);
        try {
            const r = await call('answerDailyQuestion', { drillId: v.drillId, index: v.index, answer: a });
            setFb(r);
            play(r.correct ? 'ok' : 'bad');
            if (r.done)
                play('done');
        }
        catch (e) {
            setErr(errorMessage(e));
        }
        setBusy(false);
    }, [v, fb, busy, play]);
    // Countdown from the server deadline; at zero the question is sent as unanswered.
    useEffect(() => {
        if (!v?.question || !v.deadlineMs || fb)
            return;
        const tick = () => {
            const s = Math.max(0, Math.ceil((v.deadlineMs - (Date.now() + offset.current)) / 1000));
            setLeft(s);
            if (s <= 0)
                answer(null);
            else if (s <= 5)
                play('tick');
        };
        tick();
        const t = setInterval(tick, 1000);
        return () => clearInterval(t);
    }, [v, fb, answer, play]);
    const n = v?.total ?? DAILY_QUESTIONS;
    const answered = (v?.results?.length ?? 0) + (fb ? 1 : 0);
    const score = (v?.correct ?? 0) + (fb?.correct ? 1 : 0);
    const finished = v?.status === 'done' || fb?.done;
    const lastTimedOut = v?.status === 'in_progress' && !v.question && v.results?.length ? v.results[v.results.length - 1].timedOut : false;
    const allDays = totals.data?.days ?? 0;
    const allAcc = totals.data?.total ? Math.round((totals.data.correct / totals.data.total) * 100) : 0;
    const monthAcc = stats.data?.total ? Math.round((stats.data.correct / stats.data.total) * 100) : null;
    return (_jsxs("div", { className: "mx-auto max-w-2xl space-y-4", children: [_jsx(PageHeader, { title: "\u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647", subtitle: `${DAILY_QUESTIONS} أسئلة · ${DAILY_SECONDS} ثواني لكل سؤال · أقل من دقيقة`, icon: _jsx(Zap, { className: "size-6" }) }), err && _jsx(Alert, { tone: "error", children: err }), !v && !err && _jsx("div", { className: "grid place-items-center py-16", children: _jsx(Spinner, { label: "\u0628\u0646\u062C\u0647\u0632 \u062A\u062F\u0631\u064A\u0628\u0643\u2026" }) }), v?.status === 'not_started' && (_jsx(Card, { children: _jsxs("div", { className: "space-y-4 text-center", children: [_jsx("span", { className: "mx-auto grid size-20 place-items-center rounded-3xl bg-teal-soft text-teal", children: _jsx(Zap, { className: "size-10" }) }), _jsx("h2", { className: "text-2xl font-bold", children: "\u062C\u0627\u0647\u0632\u061F \u062F\u0642\u064A\u0642\u062A\u064A\u0646 \u0628\u0633 \uD83D\uDCAA" }), _jsxs("ul", { className: "mx-auto max-w-sm space-y-1 text-start text-sm text-muted", children: [_jsxs("li", { children: ["\u2022 ", DAILY_QUESTIONS, " \u0623\u0633\u0626\u0644\u0629 \u0639\u0646 \u0627\u0644\u0645\u0646\u064A\u0648 \u0648\u0627\u0644\u062E\u062F\u0645\u0629."] }), _jsxs("li", { children: ["\u2022 \u0643\u0644 \u0633\u0624\u0627\u0644 \u0644\u064A\u0647 ", DAILY_SECONDS, " \u062B\u0648\u0627\u0646\u064A\u060C \u0641\u0631\u0643\u0651\u0632 \u0645\u0646 \u0623\u0648\u0644 \u0645\u0627 \u062A\u0628\u062F\u0623."] }), _jsx("li", { children: "\u2022 \u0628\u0639\u062F \u0643\u0644 \u0633\u0624\u0627\u0644 \u0647\u062A\u0639\u0631\u0641 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D \u0639\u0644\u0649 \u0637\u0648\u0644." })] }), _jsx(Button, { size: "lg", className: "w-full", loading: busy, onClick: () => load(), children: "\u064A\u0644\u0627 \u0646\u0628\u062F\u0623" })] }) })), v?.status === 'in_progress' && (!finished || fb) && (_jsxs(Card, { children: [_jsxs("div", { className: "mb-3 flex items-center justify-between text-sm", children: [_jsxs("span", { className: "font-bold", children: ["\u0633\u0624\u0627\u0644 ", _jsx("span", { className: "num", children: Math.min(answered + (fb ? 0 : 1), n) }), " \u0645\u0646 ", _jsx("span", { className: "num", children: n })] }), v.question && !fb && _jsxs("span", { className: cx('flex items-center gap-1 font-bold num', left <= 5 ? 'text-crimson' : 'text-teal'), children: [_jsx(Timer, { className: "size-4" }), left] })] }), v.question && !fb && _jsx("div", { className: "mb-4", children: _jsx(Progress, { value: (left / DAILY_SECONDS) * 100, tone: left <= 5 ? 'crimson' : 'teal', label: "\u0627\u0644\u0648\u0642\u062A \u0627\u0644\u0645\u062A\u0628\u0642\u064A" }) }), v.question ? (_jsxs(_Fragment, { children: [_jsx("p", { className: "text-lg font-bold leading-8", children: v.question.prompt }), _jsx("div", { className: "mt-4 grid gap-2", children: v.question.type === 'tf'
                                    ? [true, false].map((b) => (_jsx("button", { disabled: !!fb || busy, onClick: () => answer(b), className: cx('rounded-xl border-2 px-4 py-3 text-start font-semibold transition', picked === b ? 'border-teal bg-teal-soft' : 'border-line hover:border-teal'), children: b ? 'صح' : 'خطأ' }, String(b))))
                                    : (v.question.choices ?? []).map((c, i) => (_jsx("button", { disabled: !!fb || busy, onClick: () => answer(i), className: cx('rounded-xl border-2 px-4 py-3 text-start font-semibold transition', picked === i ? 'border-teal bg-teal-soft' : 'border-line hover:border-teal'), children: c }, i))) })] })) : lastTimedOut ? (_jsx(Alert, { tone: "warn", children: "\u0627\u0644\u0648\u0642\u062A \u062E\u0644\u0635 \u0641\u064A \u0627\u0644\u0633\u0624\u0627\u0644 \u0627\u0644\u0644\u064A \u0641\u0627\u062A \u23F0 \u0648\u0644\u0627 \u064A\u0647\u0645\u0643\u060C \u0643\u0645\u0651\u0644." })) : null, fb && (_jsxs("div", { className: cx('mt-4 rounded-xl p-4', fb.correct ? 'bg-teal-soft' : 'bg-crimson-soft'), children: [_jsx("p", { className: "flex items-center gap-2 font-bold", children: fb.correct ? _jsxs(_Fragment, { children: [_jsx(CheckCircle2, { className: "size-5 text-teal" }), "\u0635\u062D! \uD83D\uDC4F"] }) : fb.timedOut ? _jsxs(_Fragment, { children: [_jsx(XCircle, { className: "size-5 text-crimson" }), "\u0627\u0644\u0648\u0642\u062A \u062E\u0644\u0635 \u23F0"] }) : _jsxs(_Fragment, { children: [_jsx(XCircle, { className: "size-5 text-crimson" }), "\u0645\u0634 \u062F\u064A"] }) }), !fb.correct && fb.correctText && _jsxs("p", { className: "mt-1 text-sm", children: ["\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D: ", _jsx("b", { children: fb.correctText })] }), fb.explanation && _jsx("p", { className: "mt-1 text-sm text-muted", children: fb.explanation })] })), (fb || !v.question) && !fb?.done && _jsx(Button, { size: "lg", className: "mt-4 w-full", loading: busy, onClick: () => load(), children: "\u0627\u0644\u0633\u0624\u0627\u0644 \u0627\u0644\u0644\u064A \u0628\u0639\u062F\u0647" })] })), finished && (_jsx(Card, { children: _jsxs("div", { className: "space-y-3 text-center", children: [_jsxs("p", { className: "text-5xl font-extrabold num", children: [score, _jsxs("span", { className: "text-2xl text-muted", children: ["/", n] })] }), _jsx("p", { className: "text-xl font-bold", children: score >= n - 1 ? PRAISE[score % PRAISE.length] : CHEER[score % CHEER.length] }), _jsx("p", { className: "text-sm text-muted", children: "\u062E\u0644\u0635\u062A \u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647. \u0627\u0633\u062A\u0646\u0627\u0646\u0627 \u0628\u0643\u0631\u0629 \uD83D\uDE09" }), _jsx(Link, { to: "/daily/history", children: _jsxs(Button, { variant: "gold", className: "w-full", children: [_jsx(History, { className: "size-4" }), "\u0631\u0627\u062C\u0639 \u0625\u062C\u0627\u0628\u0627\u062A \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647 \u0648\u062A\u062F\u0631\u064A\u0628\u0627\u062A\u0643 \u0627\u0644\u0644\u064A \u0641\u0627\u062A\u062A"] }) }), _jsx(Link, { to: "/menu/flashcards", children: _jsxs(Button, { variant: "secondary", className: "w-full", children: [_jsx(BookOpen, { className: "size-4" }), "\u0639\u0627\u0648\u0632 \u062A\u0631\u0627\u062C\u0639 \u0623\u0643\u062A\u0631\u061F \u0628\u0637\u0627\u0642\u0627\u062A \u0627\u0644\u0645\u0646\u064A\u0648"] }) })] }) })), _jsxs("div", { className: "grid grid-cols-2 gap-3", children: [_jsxs(Card, { children: [_jsxs("p", { className: "flex items-center gap-1 text-sm text-muted", children: [_jsx(Flame, { className: "size-4 text-gold" }), "\u0627\u0644\u0634\u0647\u0631 \u062F\u0647"] }), _jsxs("p", { className: "mt-1 text-2xl font-extrabold num", children: [stats.data?.days ?? 0, " ", _jsx("span", { className: "text-sm font-normal text-muted", children: "\u064A\u0648\u0645" })] }), _jsx("p", { className: "text-xs text-muted", children: monthAcc == null ? 'لسه مبدأتش' : `إجاباتك الصح ${monthAcc}%` })] }), _jsxs(Card, { children: [_jsxs("p", { className: "flex items-center gap-1 text-sm text-muted", children: [_jsx(Award, { className: "size-4 text-gold" }), "\u0633\u0641\u064A\u0631 \u0627\u0644\u0633\u0639\u0627\u062F\u0629"] }), _jsxs("p", { className: "mt-1 text-2xl font-extrabold num", children: [Math.min(allDays, AMBASSADOR_DAYS), _jsxs("span", { className: "text-sm font-normal text-muted", children: ["/", AMBASSADOR_DAYS, " \u064A\u0648\u0645"] })] }), _jsx("div", { className: "mt-1", children: _jsx(Progress, { value: (Math.min(allDays, AMBASSADOR_DAYS) / AMBASSADOR_DAYS) * 100, tone: "gold", label: "\u0627\u0644\u062A\u0642\u062F\u0645 \u0644\u0634\u0627\u0631\u0629 \u0633\u0641\u064A\u0631 \u0627\u0644\u0633\u0639\u0627\u062F\u0629" }) }), _jsxs("p", { className: "mt-1 text-xs text-muted", children: ["\u0645\u062D\u062A\u0627\u062C \u062F\u0642\u0629 ", AMBASSADOR_ACCURACY, "%", allDays ? ` · دقتك ${allAcc}%` : ''] })] })] })] }));
}
