import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { Swords, RotateCcw, Lightbulb } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { usePrefs } from '@/lib/prefs';
import { Button, Card, PageHeader, cx } from '@/components/ui';
import { scenariosFor } from '@shared/scenarios';
import { growthPositions } from '@shared/positionFocus';
import { shuffle } from '@shared/exam';
const deal = (list) => shuffle(list, Math.random).slice(0, 8).map((s) => ({ s, order: shuffle([0, 1, 2, 3], Math.random) }));
export default function Scenarios() {
    const { employee, can } = useAuth();
    const { play } = usePrefs();
    const pid = employee?.positionId;
    const pool = useMemo(() => {
        const seen = new Set();
        return [...scenariosFor(pid, { all: can('manager') }), ...growthPositions(pid).flatMap((g) => scenariosFor(g))].filter((s) => !seen.has(s.id) && (seen.add(s.id), true));
    }, [pid, can]);
    const [rounds, setRounds] = useState(() => deal(pool));
    const [i, setI] = useState(0);
    const [picked, setPicked] = useState(null);
    const [ok, setOk] = useState(0);
    const r = rounds[i];
    return (_jsxs("div", { className: "max-w-3xl mx-auto", children: [_jsx(PageHeader, { title: "\u0645\u0648\u0627\u0642\u0641 \u0627\u0644\u0634\u063A\u0644", subtitle: `لو حصل كده… تعمل إيه؟ ${pool.length} موقف حقيقي من قسمك`, icon: _jsx(Swords, { className: "size-6" }) }), !r ? (_jsxs(Card, { children: [_jsxs("p", { className: "font-bold", children: ["\u062E\u0644\u0635\u062A! \u062A\u0635\u0631\u0641\u062A \u0635\u062D \u0641\u064A ", ok, " \u0645\u0646 ", rounds.length, " \u0645\u0648\u0627\u0642\u0641."] }), _jsxs(Button, { className: "mt-3", onClick: () => { setRounds(deal(pool)); setI(0); setOk(0); setPicked(null); }, children: [_jsx(RotateCcw, { className: "size-4" }), "\u0645\u0648\u0627\u0642\u0641 \u062A\u0627\u0646\u064A\u0629"] })] })) : (_jsxs(Card, { title: r.s.title, subtitle: `موقف ${i + 1} من ${rounds.length} · صح ${ok}`, children: [_jsx("p", { className: "mb-3 rounded-xl bg-gold-soft/60 p-3 font-semibold leading-7", children: r.s.situation }), _jsx("p", { className: "mb-2 text-sm text-muted", children: "\u062A\u0639\u0645\u0644 \u0625\u064A\u0647\u061F" }), _jsx("div", { className: "grid gap-2", children: r.order.map((k) => (_jsx("button", { disabled: picked !== null, onClick: () => { setPicked(k); const good = k === r.s.best; play(good ? 'ok' : 'bad'); if (good)
                                setOk(ok + 1); }, className: cx('rounded-lg border px-3 py-2 text-start text-sm font-semibold leading-6', picked !== null && k === r.s.best ? 'border-ok bg-teal-soft text-ok' : picked === k ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal'), children: r.s.choices[k] }, k))) }), picked !== null && (_jsxs("div", { className: "mt-3 space-y-2", children: [_jsxs("p", { className: "flex gap-2 text-sm leading-6", children: [_jsx(Lightbulb, { className: "size-4 shrink-0 text-gold mt-1" }), r.s.why] }), _jsx(Button, { onClick: () => { setI(i + 1); setPicked(null); }, children: "\u0627\u0644\u062A\u0627\u0644\u064A" })] }))] }))] }));
}
