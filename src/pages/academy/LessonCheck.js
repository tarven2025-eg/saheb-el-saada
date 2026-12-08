import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, XCircle, Lock, ClipboardCheck } from 'lucide-react';
import { Button, Card, cx } from '@/components/ui';
import { usePrefs } from '@/lib/prefs';
import { lessonCheck, lessonMinSeconds } from '@shared/questionFactory';
const RETRY_WAIT = 20;
/**
 * End of lesson: he must actually read (a minimum time) and then pass a short check
 * (2 of 3) before the lesson counts. Every try brings new questions.
 */
export function LessonCheck({ path, lesson, done, last, onPass }) {
    const { play } = usePrefs();
    const [wait, setWait] = useState(done ? 0 : lessonMinSeconds(lesson.minutes));
    const [attempt, setAttempt] = useState(0);
    const [phase, setPhase] = useState('read');
    const qs = useMemo(() => lessonCheck(path, lesson.id, Math.random), [path, lesson.id, attempt]); // eslint-disable-line react-hooks/exhaustive-deps
    const [i, setI] = useState(0);
    const [picked, setPicked] = useState(null);
    const [score, setScore] = useState(0);
    useEffect(() => {
        if (wait <= 0)
            return;
        const t = setTimeout(() => setWait((w) => w - 1), 1000);
        return () => clearTimeout(t);
    }, [wait]);
    const nextLabel = last ? 'إنهاء المسار' : 'الدرس التالي';
    if (done)
        return _jsx("div", { className: "mt-4 flex justify-end", children: _jsxs(Button, { onClick: onPass, children: [_jsx(CheckCircle2, { className: "size-4" }), "\u0645\u0643\u062A\u0645\u0644 \u2014 ", nextLabel] }) });
    if (phase === 'read') {
        return (_jsxs("div", { className: "mt-4 flex flex-wrap items-center justify-end gap-3", children: [wait > 0 && _jsxs("span", { className: "text-sm text-muted", children: ["\u0627\u0642\u0631\u0627 \u0627\u0644\u062F\u0631\u0633 \u0643\u0648\u064A\u0633 \u2014 \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631 \u0647\u064A\u0641\u062A\u062D \u0628\u0639\u062F ", _jsx("span", { className: "num font-bold", children: wait }), " \u062B\u0627\u0646\u064A\u0629"] }), _jsxs(Button, { disabled: wait > 0, onClick: () => (qs.length ? setPhase('quiz') : onPass()), children: [wait > 0 ? _jsx(Lock, { className: "size-4" }) : _jsx(ClipboardCheck, { className: "size-4" }), qs.length ? 'اختبر نفسك عشان الدرس يتحسب' : `أنهيت الدرس — ${nextLabel}`] })] }));
    }
    if (phase === 'failed') {
        return (_jsxs(Card, { className: "mt-4", children: [_jsxs("p", { className: "font-bold text-crimson", children: ["\u062C\u0628\u062A ", score, " \u0645\u0646 ", qs.length, " \u2014 \u0645\u062D\u062A\u0627\u062C \u062A\u0631\u0627\u062C\u0639 \u0627\u0644\u062F\u0631\u0633 \u062A\u0627\u0646\u064A."] }), _jsxs("p", { className: "mt-1 text-sm text-muted", children: ["\u0627\u0631\u062C\u0639 \u0627\u0642\u0631\u0627\u060C \u0648\u0628\u0639\u062F ", RETRY_WAIT, " \u062B\u0627\u0646\u064A\u0629 \u062A\u0642\u062F\u0631 \u062A\u062C\u0631\u0628 \u0628\u0623\u0633\u0626\u0644\u0629 \u062C\u062F\u064A\u062F\u0629."] }), _jsx(Button, { className: "mt-3", variant: "secondary", disabled: wait > 0, onClick: () => { setAttempt((a) => a + 1); setI(0); setScore(0); setPicked(null); setPhase('quiz'); }, children: wait > 0 ? _jsxs(_Fragment, { children: ["\u0627\u0633\u062A\u0646\u0649 ", _jsx("span", { className: "num", children: wait }), " \u062B"] }) : 'جرّب تاني' })] }));
    }
    const q = qs[i];
    const correct = q.correct;
    const answered = picked !== null;
    const ok = answered && picked === correct;
    function pick(v) {
        if (answered)
            return;
        setPicked(v);
        const good = v === correct;
        play(good ? 'ok' : 'bad');
        if (good)
            setScore((s) => s + 1);
    }
    function go() {
        if (i + 1 < qs.length) {
            setI(i + 1);
            setPicked(null);
            return;
        }
        const need = Math.max(1, qs.length - 1);
        if (score >= need)
            onPass();
        else {
            setPhase('failed');
            setWait(RETRY_WAIT);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }
    const opts = q.type === 'tf' ? [{ v: true, t: 'صح' }, { v: false, t: 'غلط' }] : (q.choices ?? []).map((t, k) => ({ v: k, t }));
    return (_jsxs(Card, { className: "mt-4", title: _jsxs("span", { className: "flex items-center gap-2", children: [_jsx(ClipboardCheck, { className: "size-4 text-gold" }), "\u0627\u062E\u062A\u0628\u0627\u0631 \u0627\u0644\u062F\u0631\u0633 \u2014 \u0633\u0624\u0627\u0644 ", _jsxs("span", { className: "num", children: [i + 1, "/", qs.length] })] }), subtitle: "\u0644\u0627\u0632\u0645 \u062A\u062C\u0627\u0648\u0628 \u0635\u062D \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644 \u0639\u0644\u0649 \u0643\u0644 \u0627\u0644\u0623\u0633\u0626\u0644\u0629 \u0625\u0644\u0627 \u0648\u0627\u062D\u062F", children: [_jsx("p", { className: "mb-3 font-semibold leading-7", children: q.prompt }), _jsx("div", { className: "grid gap-2", children: opts.map((o) => (_jsx("button", { disabled: answered, onClick: () => pick(o.v), className: cx('rounded-lg border px-3 py-2 text-start text-sm font-semibold transition', answered && o.v === correct ? 'border-ok bg-teal-soft text-ok' : answered && o.v === picked ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal'), children: o.t }, String(o.v)))) }), answered && (_jsxs("div", { className: "mt-3 flex flex-wrap items-center justify-between gap-2", children: [_jsxs("p", { className: cx('flex items-center gap-1 text-sm', ok ? 'text-ok' : 'text-crimson'), children: [ok ? _jsx(CheckCircle2, { className: "size-4" }) : _jsx(XCircle, { className: "size-4" }), ok ? 'صح' : 'غلط'] }), _jsx(Button, { onClick: go, children: i + 1 < qs.length ? 'السؤال اللي بعده' : 'النتيجة' })] }))] }));
}
