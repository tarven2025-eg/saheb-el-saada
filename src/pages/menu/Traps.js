import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Split } from 'lucide-react';
import { Button, Card, PageHeader, Badge, Input, Tabs, cx } from '@/components/ui';
import { usePrefs } from '@/lib/prefs';
import { similarItemTraps } from '@shared/menuInsights';
import { categoryById } from '@shared/data/menu2026';
import { ingredientsOf } from '@shared/ingredients';
import { matchesQuery } from '@shared/arabic';
import { shuffle } from '@shared/exam';
import { useSection } from '@/lib/section';
import { useMenu } from '@/lib/hooks';
export default function Traps() {
    const { allowedItems, allowed } = useSection();
    const { overrides } = useMenu(); // loads the restaurant's approved recipes
    const traps = useMemo(() => (allowed === null ? similarItemTraps() : similarItemTraps(allowedItems)), [allowed, allowedItems]);
    const [tab, setTab] = useState('list');
    const [q, setQ] = useState('');
    // Quiz: tell the two apart by what's inside them (or by section) — not by price.
    const quiz = useMemo(() => shuffle(traps, Math.random).map((t) => {
        const target = Math.random() < 0.5 ? t.a : t.b;
        const other = target === t.a ? t.b : t.a;
        const ti = ingredientsOf(target)?.parts.join(' + ');
        if (ti && ti !== ingredientsOf(other)?.parts.join(' + '))
            return { ...t, target: target.id, ask: `أنهي فيهم مكوناته: ${ti}؟` };
        if (target.categoryId !== other.categoryId)
            return { ...t, target: target.id, ask: `أنهي فيهم في قسم ${categoryById(target.categoryId)?.nameAr}؟` };
        return null;
    }).filter((x) => !!x).slice(0, 10), [traps, overrides]);
    const [qi, setQi] = useState(0);
    const [ans, setAns] = useState(null);
    const [score, setScore] = useState(0);
    const { play } = usePrefs();
    const list = traps.filter((t) => matchesQuery([t.a.nameAr, t.a.nameEn, t.b.nameAr, t.b.nameEn], q));
    const cur = quiz[qi];
    const label = (x) => `${x.nameAr} – ${categoryById(x.categoryId)?.nameAr}`;
    return (_jsxs("div", { className: "max-w-4xl mx-auto", children: [_jsx(PageHeader, { title: "\u0627\u0644\u0623\u0635\u0646\u0627\u0641 \u0627\u0644\u0645\u062A\u0634\u0627\u0628\u0647\u0629 \u0648\u0627\u0644\u0641\u062E\u0627\u062E", subtitle: `${traps.length} زوجًا مستخرجًا تلقائيًا من المنيو الرسمي (نفس الاسم أو اسم متشابه — اعرف الفرق في المكونات والقسم)`, icon: _jsx(Split, { className: "size-6" }), actions: _jsx(Link, { to: "/menu", children: _jsx(Button, { variant: "secondary", size: "sm", children: "\u0631\u062C\u0648\u0639" }) }) }), _jsx(Tabs, { tabs: [{ id: 'list', label: 'القائمة' }, { id: 'quiz', label: 'اختبر نفسك' }], value: tab, onChange: setTab }), tab === 'list' ? (_jsxs(_Fragment, { children: [_jsx(Input, { placeholder: "\u0627\u0628\u062D\u062B \u0639\u0646 \u0635\u0646\u0641\u2026", value: q, onChange: (e) => setQ(e.target.value) }), _jsx("div", { className: "mt-3 grid gap-3 md:grid-cols-2", children: list.map((t) => (_jsxs(Card, { children: [_jsx(Badge, { tone: "gold", children: t.reasonAr }), _jsx("div", { className: "mt-2 grid grid-cols-2 gap-2 text-sm", children: [t.a, t.b].map((x) => _jsxs("div", { className: "rounded-lg bg-surface-2 p-2", children: [_jsx("p", { className: "font-bold", children: x.nameAr }), _jsx("p", { className: "text-muted", dir: "ltr", children: x.nameEn }), _jsx("p", { className: "text-muted", children: categoryById(x.categoryId)?.nameAr }), ingredientsOf(x) && _jsx("p", { className: "mt-1 font-semibold text-teal", children: ingredientsOf(x).parts.join(' + ') })] }, x.id)) }), _jsx("ul", { className: "mt-2 list-disc ps-5 text-xs text-muted", children: t.differences.map((d) => _jsx("li", { children: d }, d)) })] }, t.a.id + t.b.id))) })] })) : cur ? (_jsxs(Card, { children: [_jsxs("p", { className: "text-sm text-muted", children: ["\u0633\u0624\u0627\u0644 ", _jsxs("span", { className: "num", children: [qi + 1, "/", quiz.length] }), " \u00B7 \u0627\u0644\u0646\u062A\u064A\u062C\u0629 ", _jsx("span", { className: "num", children: score })] }), _jsx("p", { className: "mt-2 text-lg font-bold", children: cur.ask }), _jsx("div", { className: "mt-3 grid gap-2 sm:grid-cols-2", children: [cur.a, cur.b].map((x) => {
                            const higher = cur.target;
                            return _jsxs("button", { disabled: !!ans, onClick: () => { setAns(x.id); const ok = x.id === higher; play(ok ? 'ok' : 'bad'); if (ok)
                                    setScore((s) => s + 1); }, className: cx('rounded-xl border px-3 py-4 text-start font-semibold', ans && x.id === higher ? 'border-ok bg-teal-soft' : ans === x.id ? 'border-crimson bg-crimson-soft' : 'border-line hover:border-teal'), children: [label(x), ans && ingredientsOf(x) && _jsx("span", { className: "block text-sm text-teal", children: ingredientsOf(x).parts.join(' + ') })] }, x.id);
                        }) }), ans && _jsx(Button, { className: "mt-3 w-full", onClick: () => { setAns(null); setQi((i) => i + 1); }, children: "\u0627\u0644\u062A\u0627\u0644\u064A" })] })) : _jsxs(Card, { className: "text-center", children: [_jsxs("p", { className: "text-3xl font-extrabold num", children: [score, "/", quiz.length] }), _jsx(Button, { className: "mt-3", onClick: () => { setQi(0); setScore(0); }, children: "\u0625\u0639\u0627\u062F\u0629" })] })] }));
}
