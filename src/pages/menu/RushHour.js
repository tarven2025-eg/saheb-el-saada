import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Timer, Play } from 'lucide-react';
import { useProgress } from '@/lib/hooks';
import { usePrefs } from '@/lib/prefs';
import { Alert, Button, Card, Empty, PageHeader, cx } from '@/components/ui';
import { MENU_ITEMS } from '@shared/data/menu2026';
import { practiceQuestion } from '@shared/menuQuestions';
import { XP_RULES } from '@shared/gamification';
import { useSection } from '@/lib/section';
const DURATION = 60;
export default function RushHour() {
    const [state, setState] = useState('idle');
    const [left, setLeft] = useState(DURATION);
    const { allowedItems } = useSection();
    const enough = MENU_ITEMS.filter((i) => !i.isAddon).length >= 4;
    const next = () => (enough ? practiceQuestion(Math.random, allowedItems.length ? allowedItems : undefined) : null);
    const [q, setQ] = useState(next);
    const [stats, setStats] = useState({ ok: 0, bad: 0 });
    const [flash, setFlash] = useState(null);
    const { progress, update } = useProgress();
    const { play } = usePrefs();
    const statsRef = useRef(stats);
    statsRef.current = stats;
    useEffect(() => {
        if (state !== 'run')
            return;
        const t = setInterval(() => setLeft((l) => {
            if (l <= 1) {
                clearInterval(t);
                setState('end');
                return 0;
            }
            if (l <= 6)
                play('tick');
            return l - 1;
        }), 1000);
        return () => clearInterval(t);
    }, [state, play]);
    useEffect(() => {
        if (state !== 'end')
            return;
        play('done');
        const ok = statsRef.current.ok;
        const badges = progress.badges ?? [];
        update((p) => ({
            rushBest: Math.max(p.rushBest ?? 0, ok),
            badges: ok >= 15 && !badges.includes('rush_hero') ? [...badges, 'rush_hero'] : badges,
        }), ok * XP_RULES.rushPracticeCorrect);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state]);
    if (!q)
        return (_jsxs("div", { className: "max-w-2xl mx-auto", children: [_jsx(PageHeader, { title: "\u062A\u062D\u062F\u064A \u0633\u0627\u0639\u0629 \u0627\u0644\u0630\u0631\u0648\u0629", icon: _jsx(Timer, { className: "size-6" }), actions: _jsx(Link, { to: "/menu", children: _jsx(Button, { variant: "secondary", size: "sm", children: "\u0631\u062C\u0648\u0639" }) }) }), _jsx(Empty, { title: "\u0627\u0644\u0645\u0646\u064A\u0648 \u0644\u0633\u0647 \u0645\u062A\u0631\u0641\u0639\u0634", children: "\u0627\u0644\u062A\u062D\u062F\u064A \u062F\u0647 \u0628\u064A\u0634\u062A\u063A\u0644 \u0639\u0644\u0649 \u0623\u0635\u0646\u0627\u0641 \u0648\u0623\u0633\u0639\u0627\u0631 \u0645\u0646\u064A\u0648 \u0645\u0637\u0639\u0645\u0643. \u0623\u0648\u0644 \u0645\u0627 \u0627\u0644\u0645\u062F\u064A\u0631 \u064A\u0631\u0641\u0639 \u0627\u0644\u0645\u0646\u064A\u0648 \u0647\u064A\u062A\u0641\u062A\u062D." })] }));
    function start() { setStats({ ok: 0, bad: 0 }); setLeft(DURATION); setQ(next()); setState('run'); }
    function answer(i) {
        if (!q)
            return;
        const ok = i === q.correctIndex;
        play(ok ? 'ok' : 'bad');
        setFlash(ok ? 'ok' : 'bad');
        setTimeout(() => setFlash(null), 250);
        setStats((s) => ({ ok: s.ok + (ok ? 1 : 0), bad: s.bad + (ok ? 0 : 1) }));
        setQ(next());
    }
    return (_jsxs("div", { className: "max-w-2xl mx-auto", children: [_jsx(PageHeader, { title: "\u062A\u062D\u062F\u064A \u0633\u0627\u0639\u0629 \u0627\u0644\u0630\u0631\u0648\u0629", subtitle: "60 \u062B\u0627\u0646\u064A\u0629: \u0623\u0633\u0639\u0627\u0631 \u0648\u0623\u0642\u0633\u0627\u0645 \u0627\u0644\u0645\u0646\u064A\u0648 \u0628\u0623\u0633\u0631\u0639 \u0645\u0627 \u064A\u0645\u0643\u0646", icon: _jsx(Timer, { className: "size-6" }), actions: _jsx(Link, { to: "/menu", children: _jsx(Button, { variant: "secondary", size: "sm", children: "\u0631\u062C\u0648\u0639" }) }) }), _jsx(Alert, { tone: "info", children: "\u0647\u0630\u0627 \u0648\u0636\u0639 \u062A\u062F\u0631\u064A\u0628. \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0627\u0644\u0631\u0633\u0645\u064A\u0629 \u0627\u0644\u0645\u062D\u062A\u0633\u0628\u0629 \u0641\u064A KPI \u062A\u062A\u0645 \u0645\u0646 \u0635\u0641\u062D\u0629 \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631\u0627\u062A (\u0623\u0648\u0644 \u0645\u062D\u0627\u0648\u0644\u0629 \u0631\u0633\u0645\u064A\u0629 \u0641\u0642\u0637 \u062A\u064F\u062D\u062A\u0633\u0628)." }), _jsxs(Card, { className: "mt-4", children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsx("p", { className: cx('text-5xl font-extrabold num', left <= 10 && state === 'run' ? 'text-crimson' : 'text-teal'), children: left }), _jsxs("div", { className: "text-end text-sm", children: [_jsxs("p", { children: ["\u0635\u062D\u064A\u062D: ", _jsx("b", { className: "num text-ok", children: stats.ok }), " \u00B7 \u062E\u0637\u0623: ", _jsx("b", { className: "num text-crimson", children: stats.bad })] }), _jsxs("p", { className: "text-muted", children: ["\u0623\u0641\u0636\u0644 \u0646\u062A\u064A\u062C\u0629: ", _jsx("span", { className: "num", children: progress.rushBest ?? 0 })] })] })] }), state === 'idle' && _jsxs(Button, { size: "lg", className: "mt-5 w-full", onClick: start, children: [_jsx(Play, { className: "size-5" }), "\u0627\u0628\u062F\u0623"] }), state === 'run' && (_jsxs("div", { className: cx('mt-5 rounded-2xl p-4 transition', flash === 'ok' && 'bg-teal-soft', flash === 'bad' && 'bg-crimson-soft'), children: [_jsx("p", { className: "text-xl font-bold mb-3", children: q.prompt }), _jsx("div", { className: "grid grid-cols-2 gap-2", children: q.choices.map((c, i) => _jsx("button", { onClick: () => answer(i), className: "rounded-xl border border-line bg-surface px-3 py-4 text-base font-bold hover:border-teal", children: c }, i + c)) })] })), state === 'end' && (_jsxs("div", { className: "mt-5 text-center", children: [_jsxs("p", { className: "text-lg", children: ["\u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u0629: ", _jsx("b", { className: "num text-3xl", children: stats.ok }), " \u0625\u062C\u0627\u0628\u0629 \u0635\u062D\u064A\u062D\u0629"] }), stats.ok >= 15 && _jsx("p", { className: "text-gold font-bold mt-1", children: "\uD83C\uDFC5 \u0634\u0627\u0631\u0629 \u0628\u0637\u0644 \u0633\u0627\u0639\u0629 \u0627\u0644\u0630\u0631\u0648\u0629!" }), _jsx(Button, { className: "mt-4", onClick: start, children: "\u062D\u0627\u0648\u0644 \u0645\u062C\u062F\u062F\u064B\u0627" })] }))] })] }));
}
