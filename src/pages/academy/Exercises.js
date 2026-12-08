import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, CheckCircle2 } from 'lucide-react';
import { useProgress } from '@/lib/hooks';
import { usePrefs } from '@/lib/prefs';
import { Badge, Button, Checkbox, cx } from '@/components/ui';
import { SERVICE_STEPS, RED_FLAGS, GUEST_SCENARIOS, GUEST_PERSONALITIES, HACCP_HAZARDS, EQUIPMENT_CHECKLIST } from '@shared/academy';
import { shuffle } from '@shared/exam';
import { MENU_ITEMS } from '@shared/data/menu2026';
import { XP_RULES } from '@shared/gamification';
import { localDate } from '@shared/dates';
function useFinish(id) {
    const { progress, update } = useProgress();
    const { play } = usePrefs();
    const prev = progress.exercisesDone?.[id];
    return {
        prev,
        finish: async (score) => {
            play(score >= 0.7 ? 'done' : 'bad');
            await update((p) => ({ exercisesDone: { ...p.exercisesDone, [id]: { at: localDate(), score: Math.round(score * 100) } } }), prev ? 0 : XP_RULES.exerciseCompleted);
        },
    };
}
function Shell({ title, children, prev }) {
    return (_jsxs("div", { className: "rounded-2xl border-2 border-teal/30 bg-teal-soft/30 p-4", children: [_jsxs("div", { className: "mb-3 flex flex-wrap items-center justify-between gap-2", children: [_jsxs("p", { className: "font-bold text-teal", children: ["\uD83E\uDDE9 \u062A\u0645\u0631\u064A\u0646 \u062A\u0641\u0627\u0639\u0644\u064A: ", title] }), prev && _jsxs(Badge, { tone: "ok", children: [_jsx(CheckCircle2, { className: "size-3" }), "\u0622\u062E\u0631 \u0646\u062A\u064A\u062C\u0629 ", _jsxs("span", { className: "num", children: [prev.score ?? 0, "%"] })] })] }), children] }));
}
function Reorder({ items, correct, onDone }) {
    const [order, setOrder] = useState(items);
    const [checked, setChecked] = useState(false);
    const move = (i, d) => setOrder((o) => { const x = [...o]; const j = i + d; if (j < 0 || j >= x.length)
        return o; [x[i], x[j]] = [x[j], x[i]]; return x; });
    const score = order.filter((s, i) => s === correct[i]).length / correct.length;
    return (_jsxs("div", { children: [_jsx("ol", { className: "space-y-1", children: order.map((s, i) => (_jsxs("li", { className: cx('flex items-center gap-2 rounded-lg border bg-surface px-2 py-1.5 text-sm', checked ? (s === correct[i] ? 'border-ok' : 'border-crimson') : 'border-line'), children: [_jsx("span", { className: "num w-6 text-muted", children: i + 1 }), _jsx("span", { className: "flex-1", children: s }), _jsx("button", { className: "rounded p-1 hover:bg-surface-2", onClick: () => move(i, -1), "aria-label": "\u0644\u0623\u0639\u0644\u0649", children: _jsx(ArrowUp, { className: "size-4" }) }), _jsx("button", { className: "rounded p-1 hover:bg-surface-2", onClick: () => move(i, 1), "aria-label": "\u0644\u0623\u0633\u0641\u0644", children: _jsx(ArrowDown, { className: "size-4" }) })] }, s))) }), _jsxs("div", { className: "mt-3 flex items-center gap-3", children: [_jsx(Button, { size: "sm", onClick: () => { setChecked(true); onDone(score); }, children: "\u062A\u062D\u0642\u0642" }), checked && _jsxs("span", { className: "text-sm font-semibold", children: ["\u0627\u0644\u0646\u062A\u064A\u062C\u0629: ", _jsxs("span", { className: "num", children: [Math.round(score * 100), "%"] }), " ", score < 1 && '— الأماكن الحمراء تحتاج تعديل'] })] }), checked && score < 1 && _jsxs("p", { className: "mt-2 text-xs text-muted", children: ["\u0627\u0644\u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u0635\u062D\u064A\u062D: ", correct.join(' ← ')] })] }));
}
function Seating() {
    const { prev, finish } = useFinish('seating_priority');
    const correct = ['ضيف الشرف', 'سيدة (65 سنة)', 'سيدة (30 سنة)', 'رجل (70 سنة)', 'رجل (35 سنة)', 'المضيف صاحب الدعوة'];
    const items = useMemo(() => shuffle(correct, Math.random), []); // eslint-disable-line react-hooks/exhaustive-deps
    return _jsx(Shell, { title: "\u0631\u062A\u0651\u0628 \u0623\u0648\u0644\u0648\u064A\u0629 \u0627\u0644\u062A\u0642\u062F\u064A\u0645 \u0639\u0644\u0649 \u0627\u0644\u0637\u0627\u0648\u0644\u0629 (\u062D\u0633\u0628 \u0627\u0644\u0645\u0639\u064A\u0627\u0631 \u0627\u0644\u0634\u0627\u0626\u0639)", prev: prev, children: _jsx(Reorder, { items: items, correct: correct, onDone: finish }) });
}
function StepsOrder() {
    const { prev, finish } = useFinish('service_steps_order');
    const correct = SERVICE_STEPS.map((s) => s.title);
    const items = useMemo(() => shuffle(correct, Math.random), []); // eslint-disable-line react-hooks/exhaustive-deps
    return _jsx(Shell, { title: "\u0631\u062A\u0651\u0628 \u0627\u0644\u062E\u0637\u0648\u0627\u062A \u0627\u0644\u062E\u0645\u0633 \u0639\u0634\u0631\u0629 \u0644\u0644\u062E\u062F\u0645\u0629", prev: prev, children: _jsx(Reorder, { items: items, correct: correct, onDone: finish }) });
}
function RedFlags() {
    const { prev, finish } = useFinish('red_flags');
    const neutral = ['الضيف يشكر الويتر ويبتسم', 'الضيف يطلب حلوًا إضافيًا', 'الضيف يسأل عن اسم الطبق ليطلبه مرة أخرى', 'الضيف يمدح العرض الفني'];
    const items = useMemo(() => shuffle([...shuffle(RED_FLAGS, Math.random).slice(0, 6).map((t) => ({ t, flag: true })), ...neutral.map((t) => ({ t, flag: false }))], Math.random), []); // eslint-disable-line react-hooks/exhaustive-deps
    const [sel, setSel] = useState(new Set());
    const [checked, setChecked] = useState(false);
    const score = items.filter((i) => sel.has(i.t) === i.flag).length / items.length;
    return (_jsxs(Shell, { title: "\u062D\u062F\u062F \u0639\u0644\u0627\u0645\u0627\u062A \u0627\u0644\u0625\u0646\u0630\u0627\u0631 (Red Flags)", prev: prev, children: [_jsx("div", { className: "grid gap-2 sm:grid-cols-2", children: items.map((i) => (_jsxs("label", { className: cx('flex items-center gap-2 rounded-lg border bg-surface p-2 text-sm', checked && (sel.has(i.t) === i.flag ? 'border-ok' : 'border-crimson'), !checked && 'border-line'), children: [_jsx("input", { type: "checkbox", className: "accent-[var(--teal)]", checked: sel.has(i.t), onChange: (e) => { const s = new Set(sel); if (e.target.checked)
                                s.add(i.t);
                            else
                                s.delete(i.t); setSel(s); } }), i.t] }, i.t))) }), _jsxs("div", { className: "mt-3 flex items-center gap-3", children: [_jsx(Button, { size: "sm", onClick: () => { setChecked(true); finish(score); }, children: "\u062A\u062D\u0642\u0642" }), checked && _jsxs("span", { className: "text-sm font-semibold num", children: [Math.round(score * 100), "%"] })] })] }));
}
function Scenarios() {
    const { prev, finish } = useFinish('guest_scenarios');
    const [ans, setAns] = useState({});
    const all = Object.keys(ans).length === GUEST_SCENARIOS.length;
    const score = GUEST_SCENARIOS.filter((s) => s.options[ans[s.id]]?.best).length / GUEST_SCENARIOS.length;
    return (_jsxs(Shell, { title: "\u062B\u0644\u0627\u062B\u0629 \u0645\u0648\u0627\u0642\u0641 \u0645\u0639 \u0627\u0644\u0636\u064A\u0648\u0641 \u2014 \u0627\u062E\u062A\u0631 \u0623\u0641\u0636\u0644 \u062A\u0635\u0631\u0641", prev: prev, children: [_jsx("div", { className: "space-y-4", children: GUEST_SCENARIOS.map((s, n) => (_jsxs("div", { className: "rounded-xl bg-surface p-3", children: [_jsxs("p", { className: "font-bold", children: [n + 1, ". ", s.titleAr] }), _jsx("p", { className: "text-sm text-muted mb-2", children: s.situationAr }), _jsx("div", { className: "space-y-2", children: s.options.map((o, i) => (_jsxs("button", { disabled: ans[s.id] != null, onClick: () => setAns({ ...ans, [s.id]: i }), className: cx('w-full rounded-lg border p-2 text-start text-sm', ans[s.id] != null && o.best ? 'border-ok bg-teal-soft' : ans[s.id] === i ? 'border-crimson bg-crimson-soft' : 'border-line hover:border-teal'), children: [o.ar, ans[s.id] != null && (o.best || ans[s.id] === i) && _jsx("span", { className: "block text-xs text-muted mt-1", children: o.whyAr })] }, i))) })] }, s.id))) }), all && _jsxs(Button, { size: "sm", className: "mt-3", onClick: () => finish(score), children: ["\u062D\u0641\u0638 \u0627\u0644\u0646\u062A\u064A\u062C\u0629 (", _jsxs("span", { className: "num", children: [Math.round(score * 100), "%"] }), ")"] })] }));
}
function Personalities() {
    const { prev, finish } = useFinish('personalities_match');
    const approaches = useMemo(() => shuffle(GUEST_PERSONALITIES.map((p) => ({ id: p.id, text: p.approach[0] + '، ' + p.approach[1] })), Math.random), []);
    const [ans, setAns] = useState({});
    const [checked, setChecked] = useState(false);
    const score = GUEST_PERSONALITIES.filter((p) => ans[p.id] === p.id).length / GUEST_PERSONALITIES.length;
    return (_jsxs(Shell, { title: "\u0637\u0627\u0628\u0642 \u0643\u0644 \u0634\u062E\u0635\u064A\u0629 \u0636\u064A\u0641 \u0645\u0639 \u0623\u0633\u0644\u0648\u0628 \u0627\u0644\u062A\u0639\u0627\u0645\u0644 \u0627\u0644\u0645\u0646\u0627\u0633\u0628", prev: prev, children: [_jsx("div", { className: "space-y-2", children: GUEST_PERSONALITIES.map((p) => (_jsxs("div", { className: cx('grid gap-2 rounded-lg border bg-surface p-2 sm:grid-cols-[180px_1fr] items-center', checked ? (ans[p.id] === p.id ? 'border-ok' : 'border-crimson') : 'border-line'), children: [_jsx("span", { className: "font-semibold text-sm", children: p.title }), _jsxs("select", { className: "h-9 rounded-lg border border-line bg-surface px-2 text-sm", value: ans[p.id] ?? '', onChange: (e) => setAns({ ...ans, [p.id]: e.target.value }), children: [_jsx("option", { value: "", children: "\u0627\u062E\u062A\u0631 \u0627\u0644\u0623\u0633\u0644\u0648\u0628\u2026" }), approaches.map((a) => _jsx("option", { value: a.id, children: a.text }, a.id))] })] }, p.id))) }), _jsxs("div", { className: "mt-3 flex items-center gap-3", children: [_jsx(Button, { size: "sm", disabled: Object.keys(ans).length < GUEST_PERSONALITIES.length, onClick: () => { setChecked(true); finish(score); }, children: "\u062A\u062D\u0642\u0642" }), checked && _jsxs("span", { className: "text-sm font-semibold num", children: [Math.round(score * 100), "%"] })] })] }));
}
function Upsell() {
    const { prev, finish } = useFinish('upsell_simulator');
    const p = (id) => MENU_ITEMS.find((i) => i.id === id);
    const cases = [
        { situation: `ضيف طلب "${p('single_espresso').nameAr}" (${p('single_espresso').price} ج.م).`, options: [
                { t: `"تحبها ${p('double_espresso').nameAr}؟" (${p('double_espresso').price} ج.م)`, best: true, why: 'ترقية صغيرة لنفس الاختيار (Upgrade).' },
                { t: '"عايز حاجة تانية؟"', best: false, why: 'سؤال مغلق يسهل رفضه.' },
                { t: 'ترشيح طبق رئيسي كبير', best: false, why: 'لا يناسب احتياج الضيف الحالي.' }
            ] },
        { situation: 'طاولة 4 أفراد انتهت من الشواية وتنتظر الفاتورة.', options: [
                { t: `"تحبوا تختموا بـ ${p('om_ali_classic').nameAr} ولا ${p('cheesecake').nameAr}؟"`, best: true, why: 'اختيار بين بديلين في لحظة مناسبة.' },
                { t: 'تقديم الفاتورة فورًا دون عرض شيء', best: false, why: 'فرصة بيع ضائعة إن لم يكن الضيف مستعجلًا.' },
                { t: '"عندنا حلويات كتير، شوفوا المنيو"', best: false, why: 'لا يساعد الضيف على القرار.' }
            ] },
        { situation: `ضيف طلب "${p('nutella_banana_feteer').nameAr}".`, options: [
                { t: `"تحب نضيف ${p('addon_sf_ishta').nameAr} عليها؟" (+${p('addon_sf_ishta').price} ج.م)`, best: true, why: 'إضافة مكملة من قائمة الإضافات الرسمية (Add-on).' },
                { t: 'اقتراح تغيير الطلب لفطيرة أغلى', best: false, why: 'يغيّر اختيار الضيف بدل تكميله.' },
                { t: 'عدم اقتراح شيء', best: false, why: 'لا يوجد ضغط في عرض إضافة مناسبة بلطف.' }
            ] },
    ];
    const opts = useMemo(() => cases.map((c) => shuffle(c.options, Math.random)), []); // eslint-disable-line react-hooks/exhaustive-deps
    const [ans, setAns] = useState({});
    const score = cases.filter((_, i) => opts[i][ans[i]]?.best).length / cases.length;
    return (_jsxs(Shell, { title: "\u0645\u062D\u0627\u0643\u064A \u0627\u0644\u0628\u064A\u0639 \u0627\u0644\u0625\u0636\u0627\u0641\u064A (\u0623\u0633\u0639\u0627\u0631 \u0645\u0646 \u0627\u0644\u0645\u0646\u064A\u0648 \u0627\u0644\u0631\u0633\u0645\u064A)", prev: prev, children: [_jsx("div", { className: "space-y-3", children: cases.map((c, i) => (_jsxs("div", { className: "rounded-xl bg-surface p-3", children: [_jsx("p", { className: "font-semibold text-sm mb-2", children: c.situation }), opts[i].map((o, j) => (_jsxs("button", { disabled: ans[i] != null, onClick: () => setAns({ ...ans, [i]: j }), className: cx('mb-1 w-full rounded-lg border p-2 text-start text-sm', ans[i] != null && o.best ? 'border-ok bg-teal-soft' : ans[i] === j ? 'border-crimson bg-crimson-soft' : 'border-line hover:border-teal'), children: [o.t, ans[i] != null && (o.best || ans[i] === j) && _jsx("span", { className: "block text-xs text-muted", children: o.why })] }, j)))] }, i))) }), Object.keys(ans).length === cases.length && _jsxs(Button, { size: "sm", className: "mt-3", onClick: () => finish(score), children: ["\u062D\u0641\u0638 \u0627\u0644\u0646\u062A\u064A\u062C\u0629 (", _jsxs("span", { className: "num", children: [Math.round(score * 100), "%"] }), ")"] })] }));
}
function Hazards() {
    const { prev, finish } = useFinish('haccp_hazards');
    const items = useMemo(() => shuffle(HACCP_HAZARDS, Math.random), []);
    const [ans, setAns] = useState({});
    const [checked, setChecked] = useState(false);
    const label = { physical: 'فيزيائي', chemical: 'كيميائي', biological: 'بيولوجي' };
    const score = items.filter((h) => ans[h.item] === h.type).length / items.length;
    return (_jsxs(Shell, { title: "\u0635\u0646\u0651\u0641 \u0643\u0644 \u062E\u0637\u0631: \u0641\u064A\u0632\u064A\u0627\u0626\u064A / \u0643\u064A\u0645\u064A\u0627\u0626\u064A / \u0628\u064A\u0648\u0644\u0648\u062C\u064A", prev: prev, children: [_jsx("div", { className: "space-y-2", children: items.map((h) => (_jsxs("div", { className: cx('flex flex-wrap items-center gap-2 rounded-lg border bg-surface p-2 text-sm', checked ? (ans[h.item] === h.type ? 'border-ok' : 'border-crimson') : 'border-line'), children: [_jsx("span", { className: "flex-1 min-w-48", children: h.item }), Object.keys(label).map((t) => _jsx("button", { onClick: () => setAns({ ...ans, [h.item]: t }), className: cx('rounded-full border px-3 py-1 text-xs font-semibold', ans[h.item] === t ? 'border-teal bg-teal text-white dark:text-[#0f1716]' : 'border-line'), children: label[t] }, t)), checked && ans[h.item] !== h.type && _jsxs("span", { className: "text-xs text-crimson", children: ["\u0627\u0644\u0635\u062D\u064A\u062D: ", label[h.type]] })] }, h.item))) }), _jsxs("div", { className: "mt-3 flex items-center gap-3", children: [_jsx(Button, { size: "sm", disabled: Object.keys(ans).length < items.length, onClick: () => { setChecked(true); finish(score); }, children: "\u062A\u062D\u0642\u0642" }), checked && _jsxs("span", { className: "text-sm font-semibold num", children: [Math.round(score * 100), "%"] })] })] }));
}
function Checklist() {
    const { prev, finish } = useFinish('equipment_checklist');
    const [sel, setSel] = useState(new Set());
    return (_jsxs(Shell, { title: "\u0642\u0627\u0626\u0645\u0629 \u0623\u062F\u0648\u0627\u062A \u0627\u0644\u0643\u0627\u0628\u062A\u0646 \u0642\u0628\u0644 \u0627\u0644\u0648\u0631\u062F\u064A\u0629", prev: prev, children: [_jsx("div", { className: "grid gap-2 sm:grid-cols-2", children: EQUIPMENT_CHECKLIST.map((e, i) => _jsx(Checkbox, { checked: sel.has(i), onChange: (v) => { const s = new Set(sel); if (v)
                        s.add(i);
                    else
                        s.delete(i); setSel(s); }, label: e }, e)) }), _jsx(Button, { size: "sm", className: "mt-3", disabled: sel.size < EQUIPMENT_CHECKLIST.length, onClick: () => finish(1), children: "\u062C\u0627\u0647\u0632 \u0644\u0644\u0648\u0631\u062F\u064A\u0629 \u2714" })] }));
}
export function Exercise({ id }) {
    switch (id) {
        case 'seating_priority': return _jsx(Seating, {});
        case 'service_steps_order': return _jsx(StepsOrder, {});
        case 'red_flags': return _jsx(RedFlags, {});
        case 'guest_scenarios': return _jsx(Scenarios, {});
        case 'personalities_match': return _jsx(Personalities, {});
        case 'upsell_simulator': return _jsx(Upsell, {});
        case 'haccp_hazards': return _jsx(Hazards, {});
        case 'equipment_checklist': return _jsx(Checklist, {});
    }
}
