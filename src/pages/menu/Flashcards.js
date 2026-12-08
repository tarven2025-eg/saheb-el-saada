import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Layers, RotateCcw, Shuffle } from 'lucide-react';
import { useMenu, useProgress } from '@/lib/hooks';
import { useSection } from '@/lib/section';
import { usePrefs } from '@/lib/prefs';
import { Button, Card, PageHeader, Select, Badge, Empty, cx, Progress } from '@/components/ui';
import { MENU_ITEMS, MENU_CATEGORIES, categoryById } from '@shared/data/menu2026';
import { ingredientsOf, SOURCE_LABEL } from '@shared/ingredients';
import { buildQueue, newCard, review, isWeak } from '@shared/srs';
import { shuffle } from '@shared/exam';
import { XP_RULES } from '@shared/gamification';
import { localDate } from '@shared/dates';
import { mandatoryGuestQuestions } from '@shared/menuInsights';
function ItemDetails({ item }) {
    const qs = mandatoryGuestQuestions(item);
    const ing = ingredientsOf(item);
    return (_jsxs("div", { className: "space-y-2 text-sm", children: [ing ? (_jsxs("div", { children: [_jsx("p", { className: "mb-1 font-bold", children: "\u0627\u0644\u0645\u0643\u0648\u0646\u0627\u062A:" }), _jsx("ul", { className: "flex flex-wrap gap-1.5", children: ing.parts.map((p) => _jsx("li", { className: "rounded-full bg-teal-soft px-3 py-1 font-semibold text-teal", children: p }, p)) }), _jsxs("p", { className: "mt-1 text-xs text-muted", children: ["\u0627\u0644\u0645\u0635\u062F\u0631: ", SOURCE_LABEL[ing.source]] })] })) : item.descAr ? _jsx("p", { className: "font-semibold", children: item.descAr }) : _jsx("p", { className: "text-muted", children: "\u0627\u0644\u0645\u0646\u064A\u0648 \u0645\u0643\u062A\u0648\u0628\u0634 \u0645\u0643\u0648\u0646\u0627\u062A \u0644\u0644\u0635\u0646\u0641 \u062F\u0647 \u2014 \u0627\u0644\u0645\u062F\u064A\u0631 \u064A\u0642\u062F\u0631 \u064A\u0636\u064A\u0641\u0647\u0627 \u0645\u0646 \u0645\u0631\u062C\u0639 \u0627\u0644\u0645\u0646\u064A\u0648." }), _jsxs("p", { className: "text-muted", children: [categoryById(item.categoryId)?.nameAr, " \u00B7 \u0635\u0641\u062D\u0629 ", _jsx("span", { className: "num", children: item.page }), item.serves === 2 && ' · يكفي فردين', " \u00B7 ", _jsx("span", { className: "num", children: item.price }), " \u062C.\u0645"] }), qs.length > 0 && _jsx("ul", { className: "list-disc ps-5 text-gold", children: qs.map((q) => _jsx("li", { children: q }, q)) })] }));
}
export default function Flashcards() {
    const [params, setParams] = useSearchParams();
    const sec = useSection();
    const asked = params.get('category');
    const category = asked && sec.options.some((o) => o.value === asked) ? asked : sec.defaultValue;
    const [level, setLevel] = useState(1);
    const [mode, setMode] = useState('due');
    const { progress, update, loading } = useProgress();
    const { overrides } = useMenu(); // loads the restaurant's approved recipes
    void overrides;
    const { play } = usePrefs();
    const today = localDate();
    const pool = useMemo(() => MENU_ITEMS.filter((i) => !i.isAddon && sec.matches(category, i.categoryId)), [category, sec]);
    const [queue, setQueue] = useState([]);
    const [idx, setIdx] = useState(0);
    const [flipped, setFlipped] = useState(false);
    const [picked, setPicked] = useState(null);
    const [session, setSession] = useState({ seen: 0, correct: 0 });
    function rebuild() {
        const cards = progress.cards ?? {};
        const ids = pool.map((i) => i.id);
        let q;
        if (mode === 'weak')
            q = shuffle(ids.filter((id) => isWeak(cards[id])), Math.random);
        else if (mode === 'random')
            q = shuffle(ids, Math.random).slice(0, 20);
        else
            q = buildQueue(ids, cards, today, { limit: 25, newLimit: 10 });
        setQueue(q);
        setIdx(0);
        setFlipped(false);
        setPicked(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { if (!loading)
        rebuild(); }, [loading, category, mode]);
    const item = MENU_ITEMS.find((i) => i.id === queue[idx]);
    const options = useMemo(() => {
        if (!item)
            return [];
        if (level === 2) {
            const ing = ingredientsOf(item);
            if (ing) {
                const part = ing.parts[Math.floor(Math.random() * ing.parts.length)];
                const foreign = Array.from(new Set(MENU_ITEMS.filter((x) => x.id !== item.id && categoryById(x.categoryId)?.group === categoryById(item.categoryId)?.group).flatMap((x) => ingredientsOf(x)?.parts ?? []))).filter((p) => !ing.parts.includes(p));
                if (foreign.length >= 3)
                    return shuffle([part, ...shuffle(foreign, Math.random).slice(0, 3)], Math.random).map((p) => ({ label: p, ok: p === part }));
            }
            const cats = shuffle(MENU_CATEGORIES.filter((c) => c.id !== item.categoryId && c.group !== 'addons'), Math.random).slice(0, 3).map((c) => c.nameAr);
            const right = categoryById(item.categoryId)?.nameAr ?? '';
            return shuffle([right, ...cats], Math.random).map((c) => ({ label: c, ok: c === right }));
        }
        if (level === 3) {
            const others = shuffle(MENU_ITEMS.filter((x) => !x.isAddon && x.id !== item.id && x.categoryId === item.categoryId), Math.random).slice(0, 3);
            const fill = others.length < 3 ? shuffle(MENU_ITEMS.filter((x) => !x.isAddon && x.id !== item.id && !others.includes(x)), Math.random).slice(0, 3 - others.length) : [];
            return shuffle([item, ...others, ...fill], Math.random).map((x) => ({ label: `${x.nameAr} (${x.nameEn})`, ok: x.id === item.id }));
        }
        return [];
    }, [item, level, overrides]);
    async function grade(g) {
        if (!item)
            return;
        const cards = progress.cards ?? {};
        const next = review(cards[item.id] ?? newCard(today), g, today);
        setSession((s) => ({ seen: s.seen + 1, correct: s.correct + (g >= 2 ? 1 : 0) }));
        await update((p) => ({ cards: { ...p.cards, [item.id]: next } }), XP_RULES.flashcardReview + (g >= 2 ? XP_RULES.flashcardCorrect : 0));
        if (g === 0 && mode !== 'random')
            setQueue((q) => [...q, item.id]); // see again this session
        setIdx((i) => i + 1);
        setFlipped(false);
        setPicked(null);
    }
    function choose(i) {
        if (picked != null)
            return;
        setPicked(i);
        setFlipped(true);
        play(options[i].ok ? 'ok' : 'bad');
    }
    const ing2 = item && ingredientsOf(item);
    const prompt = item && (level === 3 ? (ing2 ? ing2.parts.join(' + ') : item.descAr ?? categoryById(item.categoryId)?.nameAr ?? '') : level === 2 ? (ing2 ? `أنهي مكوّن موجود في "${item.nameAr}"؟` : `"${item.nameAr}" في أنهي قسم؟`) : `${item.nameAr}`);
    return (_jsxs("div", { className: "max-w-3xl mx-auto", children: [_jsx(PageHeader, { title: "\u0627\u0644\u0628\u0637\u0627\u0642\u0627\u062A \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629", subtitle: "\u062A\u0643\u0631\u0627\u0631 \u0645\u062A\u0628\u0627\u0639\u062F: \u0627\u0644\u0623\u0635\u0646\u0627\u0641 \u0627\u0644\u062A\u064A \u062A\u062E\u0637\u0626 \u0641\u064A\u0647\u0627 \u062A\u0639\u0648\u062F \u0644\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0623\u0633\u0631\u0639", icon: _jsx(Layers, { className: "size-6" }), actions: _jsx(Link, { to: "/menu", children: _jsx(Button, { variant: "secondary", size: "sm", children: "\u0631\u062C\u0648\u0639" }) }) }), _jsxs(Card, { children: [_jsxs("div", { className: "grid gap-2 sm:grid-cols-3", children: [_jsx(Select, { value: category, onChange: (e) => setParams({ category: e.target.value }), "aria-label": "\u0627\u0644\u0642\u0633\u0645", children: sec.options.map((o) => _jsx("option", { value: o.value, children: o.label }, o.value)) }), _jsxs(Select, { value: level, onChange: (e) => { setLevel(Number(e.target.value)); setFlipped(false); setPicked(null); }, "aria-label": "\u0627\u0644\u0635\u0639\u0648\u0628\u0629", children: [_jsx("option", { value: 1, children: "\u0627\u0644\u0645\u0633\u062A\u0648\u0649 1: \u062A\u0630\u0643\u0651\u0631 \u0648\u0642\u0644\u0628 \u0627\u0644\u0628\u0637\u0627\u0642\u0629" }), _jsx("option", { value: 2, children: "\u0627\u0644\u0645\u0633\u062A\u0648\u0649 2: \u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u0645\u0643\u0648\u0651\u0646 \u0627\u0644\u0635\u062D" }), _jsx("option", { value: 3, children: "\u0627\u0644\u0645\u0633\u062A\u0648\u0649 3: \u0645\u0646 \u0627\u0644\u0645\u0643\u0648\u0646\u0627\u062A \u0644\u0627\u0633\u0645 \u0627\u0644\u0635\u0646\u0641" })] }), _jsxs(Select, { value: mode, onChange: (e) => setMode(e.target.value), "aria-label": "\u0627\u0644\u0648\u0636\u0639", children: [_jsx("option", { value: "due", children: "\u0627\u0644\u0645\u0633\u062A\u062D\u0642 \u0644\u0644\u0645\u0631\u0627\u062C\u0639\u0629 + \u062C\u062F\u064A\u062F" }), _jsx("option", { value: "weak", children: "\u0627\u0644\u0623\u0635\u0646\u0627\u0641 \u0627\u0644\u0636\u0639\u064A\u0641\u0629 \u0641\u0642\u0637" }), _jsx("option", { value: "random", children: "\u0645\u0631\u0627\u062C\u0639\u0629 \u0639\u0634\u0648\u0627\u0626\u064A\u0629" })] })] }), _jsxs("div", { className: "mt-3 flex items-center justify-between text-sm text-muted", children: [_jsxs("span", { children: ["\u0627\u0644\u0628\u0637\u0627\u0642\u0629 ", _jsx("span", { className: "num", children: Math.min(idx + 1, queue.length) }), " \u0645\u0646 ", _jsx("span", { className: "num", children: queue.length })] }), _jsxs("span", { children: ["\u062C\u0644\u0633\u0629: ", _jsxs("span", { className: "num", children: [session.correct, "/", session.seen] }), " \u0635\u062D\u064A\u062D"] })] }), _jsx("div", { className: "mt-2", children: _jsx(Progress, { value: queue.length ? (idx / queue.length) * 100 : 0 }) })] }), !item ? (_jsx("div", { className: "mt-4", children: _jsxs(Empty, { title: queue.length ? 'أنهيت الجلسة 🎉' : 'لا توجد بطاقات في هذا الوضع', children: [queue.length ? `أجبت ${session.correct} من ${session.seen} بشكل صحيح.` : 'جرّب وضعًا أو قسمًا آخر.', _jsxs("div", { className: "mt-3 flex justify-center gap-2", children: [_jsxs(Button, { size: "sm", onClick: rebuild, children: [_jsx(RotateCcw, { className: "size-4" }), "\u062C\u0644\u0633\u0629 \u062C\u062F\u064A\u062F\u0629"] }), _jsxs(Button, { size: "sm", variant: "secondary", onClick: () => setMode('random'), children: [_jsx(Shuffle, { className: "size-4" }), "\u0639\u0634\u0648\u0627\u0626\u064A"] })] })] }) })) : (_jsxs(Card, { className: "mt-4", children: [_jsxs("div", { className: "mb-2 flex flex-wrap gap-2", children: [_jsx(Badge, { tone: "neutral", children: categoryById(item.categoryId)?.nameAr }), isWeak(progress.cards?.[item.id]) && _jsx(Badge, { tone: "crimson", children: "\u0635\u0646\u0641 \u0636\u0639\u064A\u0641" }), !progress.cards?.[item.id] && _jsx(Badge, { tone: "gold", children: "\u062C\u062F\u064A\u062F" })] }), _jsxs("button", { className: "w-full min-h-40 rounded-2xl border-2 border-dashed border-line p-6 text-center", onClick: () => level === 1 && setFlipped(true), "aria-label": "\u0627\u0642\u0644\u0628 \u0627\u0644\u0628\u0637\u0627\u0642\u0629", children: [_jsx("p", { className: cx('font-bold', level === 3 ? 'text-lg' : 'text-3xl font-display'), children: prompt }), level !== 3 && _jsx("p", { className: "mt-1 text-muted", dir: "ltr", children: item.nameEn }), level === 1 && !flipped && _jsx("p", { className: "mt-4 text-sm text-teal", children: "\u0627\u0636\u063A\u0637 \u0644\u0625\u0638\u0647\u0627\u0631 \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644" })] }), options.length > 0 && (_jsx("div", { className: "mt-4 grid gap-2 sm:grid-cols-2", children: options.map((o, i) => (_jsx("button", { onClick: () => choose(i), disabled: picked != null, className: cx('rounded-lg border px-3 py-3 text-start text-sm font-semibold', picked != null && o.ok ? 'border-ok bg-teal-soft text-ok' : picked === i ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal'), children: o.label }, i))) })), flipped && _jsx("div", { className: "mt-4 rounded-xl bg-surface-2 p-4", children: _jsx(ItemDetails, { item: item }) }), flipped && (level === 1 ? (_jsxs("div", { className: "mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2", children: [_jsx(Button, { variant: "danger", onClick: () => grade(0), children: "\u0644\u0645 \u0623\u062A\u0630\u0643\u0631" }), _jsx(Button, { variant: "secondary", onClick: () => grade(1), children: "\u0635\u0639\u0628" }), _jsx(Button, { onClick: () => grade(2), children: "\u062A\u0630\u0643\u0631\u062A" }), _jsx(Button, { variant: "gold", onClick: () => grade(3), children: "\u0633\u0647\u0644 \u062C\u062F\u064B\u0627" })] })) : (_jsx(Button, { className: "mt-4 w-full", onClick: () => grade(options[picked]?.ok ? 2 : 0), children: "\u0627\u0644\u062A\u0627\u0644\u064A" })))] }))] }));
}
