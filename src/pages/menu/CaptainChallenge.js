import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, RotateCcw } from 'lucide-react';
import { useProgress } from '@/lib/hooks';
import { useSection } from '@/lib/section';
import { usePrefs } from '@/lib/prefs';
import { Button, Card, PageHeader, Badge, cx, Progress } from '@/components/ui';
import { generateMenuQuestions } from '@shared/menuQuestions';
import { shuffle } from '@shared/exam';
import { XP_RULES } from '@shared/gamification';
const ROUNDS = 10;
export default function CaptainChallenge() {
    const { allowedItems } = useSection();
    const allowedIds = useMemo(() => new Set(allowedItems.map((i) => i.id)), [allowedItems]);
    const all = useMemo(() => generateMenuQuestions(Date.now() % 100000).filter((q) => (!q.menuItemId || allowedIds.has(q.menuItemId)) && (['guest', 'ingredient', 'tf'].includes(q.type) || q.id.startsWith('menu_desc_') || q.id.startsWith('menu_trap_'))), [allowedIds]);
    const [round, setRound] = useState(() => shuffle(all, Math.random).slice(0, ROUNDS));
    const [i, setI] = useState(0);
    const [picked, setPicked] = useState(null);
    const [score, setScore] = useState(0);
    const { update, progress } = useProgress();
    const { play } = usePrefs();
    const q = round[i];
    const done = i >= round.length;
    async function answer(a) {
        if (picked !== null)
            return;
        setPicked(a);
        const ok = a === q.correct;
        play(ok ? 'ok' : 'bad');
        if (ok)
            setScore((s) => s + 1);
        if (ok)
            await update(() => ({}), XP_RULES.challengeCorrect);
    }
    async function next() {
        setPicked(null);
        const ni = i + 1;
        setI(ni);
        if (ni >= round.length) {
            play('done');
            if (score > (progress.challengeBest ?? 0))
                await update(() => ({ challengeBest: score }));
        }
    }
    function restart() { setRound(shuffle(all, Math.random).slice(0, ROUNDS)); setI(0); setScore(0); setPicked(null); }
    return (_jsxs("div", { className: "max-w-3xl mx-auto", children: [_jsx(PageHeader, { title: "\u062A\u062D\u062F\u064A \u0627\u0644\u0643\u0627\u0628\u062A\u0646", subtitle: "\u0647\u0644 \u062A\u0639\u0631\u0641 \u0645\u0627 \u064A\u062C\u0628 \u0633\u0624\u0627\u0644 \u0627\u0644\u0636\u064A\u0641 \u0639\u0646\u0647\u061F \u0645\u0627 \u064A\u064F\u0642\u062F\u064E\u0651\u0645 \u0645\u0639 \u0643\u0644 \u0637\u0628\u0642\u061F", icon: _jsx(Crown, { className: "size-6" }), actions: _jsx(Link, { to: "/menu", children: _jsx(Button, { variant: "secondary", size: "sm", children: "\u0631\u062C\u0648\u0639" }) }) }), _jsxs(Card, { children: [_jsxs("div", { className: "flex justify-between text-sm text-muted mb-2", children: [_jsxs("span", { children: ["\u0627\u0644\u0633\u0624\u0627\u0644 ", _jsxs("span", { className: "num", children: [Math.min(i + 1, ROUNDS), "/", ROUNDS] })] }), _jsxs("span", { children: ["\u0627\u0644\u0646\u062A\u064A\u062C\u0629 ", _jsx("span", { className: "num", children: score }), " \u00B7 \u0623\u0641\u0636\u0644 \u0646\u062A\u064A\u062C\u0629 ", _jsx("span", { className: "num", children: progress.challengeBest ?? 0 })] })] }), _jsx(Progress, { value: (i / ROUNDS) * 100, tone: "gold" })] }), done ? (_jsxs(Card, { className: "mt-4 text-center", children: [_jsxs("p", { className: "text-4xl font-extrabold num", children: [score, "/", ROUNDS] }), _jsx("p", { className: "mt-2 text-muted", children: score >= 8 ? 'أداء كابتن محترف!' : score >= 5 ? 'جيد — راجع الأصناف التي أخطأت فيها.' : 'استمر في التدريب بالبطاقات التعليمية.' }), _jsxs(Button, { className: "mt-4", onClick: restart, children: [_jsx(RotateCcw, { className: "size-4" }), "\u062A\u062D\u062F\u064D \u062C\u062F\u064A\u062F"] })] })) : (_jsxs(Card, { className: "mt-4", children: [_jsx(Badge, { tone: "neutral", children: q.reference }), _jsx("p", { className: "mt-3 text-lg font-bold", children: q.prompt }), _jsx("div", { className: "mt-4 grid gap-2", children: q.type === 'tf' ? [true, false].map((v) => (_jsx("button", { onClick: () => answer(v), disabled: picked !== null, className: cx('rounded-lg border px-3 py-3 text-start font-semibold', picked !== null && v === q.correct ? 'border-ok bg-teal-soft text-ok' : picked === v ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal'), children: v ? 'صح' : 'خطأ' }, String(v)))) : q.choices.map((c, idx) => (_jsx("button", { onClick: () => answer(idx), disabled: picked !== null, className: cx('rounded-lg border px-3 py-3 text-start text-sm font-semibold', picked !== null && idx === q.correct ? 'border-ok bg-teal-soft text-ok' : picked === idx ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal'), children: c }, idx))) }), picked !== null && _jsxs(_Fragment, { children: [_jsx("p", { className: "mt-3 rounded-lg bg-surface-2 p-3 text-sm", children: q.explanation }), _jsx(Button, { className: "mt-3 w-full", onClick: next, children: "\u0627\u0644\u062A\u0627\u0644\u064A" })] })] }))] }));
}
