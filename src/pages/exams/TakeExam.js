import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Clock, Send, CheckCircle2, XCircle } from 'lucide-react';
import { useDocData } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { usePrefs } from '@/lib/prefs';
import { Alert, Badge, Button, Card, Empty, Modal, Spinner, Textarea, cx, useToast } from '@/components/ui';
import { fmtPct } from '@/lib/format';
import { QUESTION_TYPES } from '@shared/exam';
export default function TakeExam() {
    const { sessionId } = useParams();
    const { data: s, loading, error } = useDocData(sessionId ? `examSessions/${sessionId}` : null);
    const [answers, setAnswers] = useState({});
    const [dirty, setDirty] = useState(false);
    const [offset, setOffset] = useState(0);
    const [calibrated, setCalibrated] = useState(false);
    const [now, setNow] = useState(Date.now());
    const [confirm, setConfirm] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const toast = useToast();
    const { play } = usePrefs();
    const loaded = useRef(false);
    const live = s?.status === 'in_progress';
    useEffect(() => { if (s && !loaded.current) {
        setAnswers(s.answers ?? {});
        loaded.current = true;
    } }, [s]);
    useEffect(() => { if (!live)
        return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [live]);
    // Calibrate the countdown against the server clock (never trust the device clock).
    useEffect(() => {
        if (!live || calibrated || !sessionId || !s)
            return;
        call('saveExamAnswers', { sessionId, answers: {} })
            .then((r) => { setOffset(s.expiresAtMs - r.remainingMs - Date.now()); setCalibrated(true); })
            .catch(() => setCalibrated(true));
    }, [live, calibrated, sessionId, s]);
    const save = useCallback(async () => {
        if (!sessionId || !dirty)
            return;
        try {
            const r = await call('saveExamAnswers', { sessionId, answers });
            setDirty(false);
            if (s)
                setOffset(s.expiresAtMs - r.remainingMs - Date.now());
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
    }, [sessionId, answers, dirty, s, toast]);
    useEffect(() => { if (!live)
        return; const t = setInterval(save, 15000); return () => clearInterval(t); }, [live, save]);
    useEffect(() => {
        if (!live || !sessionId)
            return;
        const h = () => { if (document.visibilityState === 'hidden')
            call('logIntegrityEvent', { sessionId, type: 'tab_hidden' }).catch(() => undefined); };
        document.addEventListener('visibilitychange', h);
        return () => document.removeEventListener('visibilitychange', h);
    }, [live, sessionId]);
    const remaining = s ? Math.max(0, s.expiresAtMs - (now + offset)) : 0;
    const submit = useCallback(async () => {
        if (!sessionId)
            return;
        setSubmitting(true);
        try {
            const r = await call('submitExam', { sessionId, answers });
            play('done');
            toast('ok', `تم التسليم. النتيجة: ${r.percent}%`);
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setSubmitting(false);
        setConfirm(false);
    }, [sessionId, answers, play, toast]);
    useEffect(() => { if (live && calibrated && remaining === 0 && !submitting)
        submit(); }, [live, calibrated, remaining, submitting, submit]);
    if (loading)
        return _jsx(Spinner, {});
    if (error || !s)
        return _jsx(Empty, { title: "\u0627\u0644\u062C\u0644\u0633\u0629 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D\u0629", children: error });
    const setA = (qid, v) => { setAnswers((a) => ({ ...a, [qid]: v })); setDirty(true); };
    const answered = s.questions.filter((q) => answers[q.qid] !== undefined && answers[q.qid] !== null && answers[q.qid] !== '').length;
    const mm = Math.floor(remaining / 60000), ss = Math.floor((remaining % 60000) / 1000);
    if (!live) {
        return (_jsxs("div", { className: "max-w-3xl mx-auto space-y-4", children: [_jsxs(Card, { title: s.titleAr, actions: _jsx(Link, { to: "/exams", children: _jsx(Button, { variant: "secondary", size: "sm", children: "\u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631\u0627\u062A" }) }), children: [_jsxs("div", { className: "flex flex-wrap items-center gap-4", children: [_jsx("p", { className: "text-5xl font-extrabold num", children: fmtPct(s.result?.percent) }), _jsxs("div", { className: "space-y-1 text-sm", children: [_jsxs("p", { children: [_jsx("span", { className: "num", children: s.result?.correctCount }), " \u0635\u062D\u064A\u062D \u0645\u0646 ", _jsx("span", { className: "num", children: s.result?.total })] }), s.result && s.result.pendingManual > 0 ? _jsxs(Badge, { tone: "gold", children: [s.result.pendingManual, " \u0633\u0624\u0627\u0644 \u0628\u0627\u0646\u062A\u0638\u0627\u0631 \u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0627\u0644\u064A\u062F\u0648\u064A"] }) : _jsx(Badge, { tone: s.result?.passed ? 'ok' : 'crimson', children: s.result?.passed ? 'ناجح' : 'لم يحقق درجة النجاح' }), s.status === 'voided' && _jsx(Badge, { tone: "crimson", children: "\u0623\u0644\u063A\u064A\u062A \u0627\u0644\u062C\u0644\u0633\u0629 \u0628\u0639\u062F \u0645\u0631\u0627\u062C\u0639\u0629 \u0628\u0634\u0631\u064A\u0629" })] })] }), s.oralFollowUps?.length ? _jsxs("p", { className: "mt-3 text-sm text-muted", children: ["\u0633\u064A\u062A\u0645 \u0633\u0624\u0627\u0644\u0643 \u0634\u0641\u0647\u064A\u064B\u0627 \u0639\u0646 ", s.oralFollowUps.length, " \u0645\u0646 \u0625\u062C\u0627\u0628\u0627\u062A\u0643 \u0644\u0644\u062A\u0623\u0643\u062F \u0645\u0646 \u0627\u0644\u0641\u0647\u0645."] }) : null] }), s.review ? s.review.map((r, i) => {
                    const q = s.questions.find((x) => x.qid === r.qid);
                    const shown = typeof r.answer === 'number' && q.choices ? q.choices[r.answer] : typeof r.answer === 'boolean' ? (r.answer ? 'صح' : 'خطأ') : r.answer ?? '—';
                    return (_jsxs(Card, { children: [_jsxs("p", { className: "font-semibold", children: [_jsxs("span", { className: "num text-muted", children: [i + 1, "."] }), " ", q.prompt] }), _jsxs("p", { className: cx('mt-2 text-sm flex items-center gap-1', r.correct ? 'text-ok' : r.correct === false ? 'text-crimson' : 'text-gold'), children: [r.correct ? _jsx(CheckCircle2, { className: "size-4" }) : _jsx(XCircle, { className: "size-4" }), "\u0625\u062C\u0627\u0628\u062A\u0643: ", String(shown)] }), !r.correct && _jsxs("p", { className: "text-sm", children: ["\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629: ", _jsx("b", { children: r.correctText })] }), _jsxs("p", { className: "mt-1 text-xs text-muted", children: [r.explanation, " \u2014 \u0627\u0644\u0645\u0631\u062C\u0639: ", r.reference] })] }, r.qid));
                }) : _jsx(Alert, { tone: "info", children: "\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0625\u062C\u0627\u0628\u0627\u062A \u063A\u064A\u0631 \u0645\u062A\u0627\u062D\u0629 \u0644\u0647\u0630\u0627 \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631." })] }));
    }
    return (_jsxs("div", { className: "max-w-3xl mx-auto", children: [_jsx("div", { className: "sticky top-16 z-20 -mx-3 mb-4 border-b border-line bg-canvas/95 px-3 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border", children: _jsxs("div", { className: "flex items-center justify-between gap-3", children: [_jsxs("div", { children: [_jsx("p", { className: "font-bold", children: s.titleAr }), _jsxs("p", { className: "text-xs text-muted", children: ["\u0623\u062C\u0628\u062A ", _jsxs("span", { className: "num", children: [answered, "/", s.questions.length] }), dirty ? ' · غير محفوظ' : ' · محفوظ'] })] }), _jsxs("p", { className: cx('flex items-center gap-1 text-2xl font-extrabold num', remaining < 60000 ? 'text-crimson' : 'text-teal'), children: [_jsx(Clock, { className: "size-5" }), mm, ":", String(ss).padStart(2, '0')] }), _jsxs(Button, { onClick: () => setConfirm(true), children: [_jsx(Send, { className: "size-4" }), "\u062A\u0633\u0644\u064A\u0645"] })] }) }), _jsx("div", { className: "space-y-4", children: s.questions.map((q, i) => (_jsxs(Card, { children: [_jsx("div", { className: "mb-2 flex gap-2", children: _jsx(Badge, { tone: "neutral", children: QUESTION_TYPES[q.type] }) }), _jsxs("p", { className: "font-semibold leading-7", children: [_jsxs("span", { className: "num text-muted", children: [i + 1, "."] }), " ", q.prompt] }), q.imageUrl && _jsx("img", { src: q.imageUrl, alt: "", className: "mt-2 max-h-64 rounded-lg" }), _jsx("div", { className: "mt-3 space-y-2", children: q.type === 'tf' ? [true, false].map((v) => (_jsxs("label", { className: cx('flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm', answers[q.qid] === v ? 'border-teal bg-teal-soft' : 'border-line'), children: [_jsx("input", { type: "radio", name: q.qid, checked: answers[q.qid] === v, onChange: () => setA(q.qid, v), className: "accent-[var(--teal)]" }), v ? 'صح' : 'خطأ'] }, String(v)))) : q.type === 'short' || q.type === 'oral' ? (_jsx(Textarea, { value: answers[q.qid] ?? '', onChange: (e) => setA(q.qid, e.target.value), placeholder: q.type === 'oral' ? 'دوّن نقاط إجابتك — سيقيّمها المدير شفهيًا' : 'اكتب إجابتك' })) : q.choices?.map((c, ci) => (_jsxs("label", { className: cx('flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm', answers[q.qid] === ci ? 'border-teal bg-teal-soft' : 'border-line'), children: [_jsx("input", { type: "radio", name: q.qid, checked: answers[q.qid] === ci, onChange: () => setA(q.qid, ci), className: "accent-[var(--teal)]" }), c] }, ci))) })] }, q.qid))) }), _jsx(Modal, { open: confirm, onClose: () => setConfirm(false), title: "\u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062A\u0633\u0644\u064A\u0645", footer: _jsxs(_Fragment, { children: [_jsx(Button, { variant: "secondary", onClick: () => setConfirm(false), children: "\u0631\u062C\u0648\u0639" }), _jsx(Button, { loading: submitting, onClick: submit, children: "\u062A\u0633\u0644\u064A\u0645 \u0646\u0647\u0627\u0626\u064A" })] }), children: _jsxs("p", { children: ["\u0623\u062C\u0628\u062A \u0639\u0644\u0649 ", _jsx("b", { className: "num", children: answered }), " \u0645\u0646 ", _jsx("b", { className: "num", children: s.questions.length }), " \u0633\u0624\u0627\u0644. \u0644\u0627 \u064A\u0645\u0643\u0646 \u0627\u0644\u062A\u0639\u062F\u064A\u0644 \u0628\u0639\u062F \u0627\u0644\u062A\u0633\u0644\u064A\u0645."] }) })] }));
}
