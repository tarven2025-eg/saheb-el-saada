import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { X, Loader2, AlertTriangle, CheckCircle2, Info, Inbox } from 'lucide-react';
export const cx = (...c) => c.filter(Boolean).join(' ');
export function Button({ variant = 'primary', size = 'md', loading, className, children, ...p }) {
    const v = {
        primary: 'bg-gradient-to-l from-teal to-teal-2 text-white shadow-[0_6px_16px_-8px_var(--teal)] hover:shadow-[0_10px_22px_-8px_var(--teal)] hover:brightness-105 dark:text-[#0f1716]',
        secondary: 'bg-surface text-ink border border-line hover:bg-surface-2',
        ghost: 'text-ink hover:bg-surface-2',
        danger: 'bg-crimson text-white hover:brightness-110 dark:text-[#0f1716]',
        gold: 'bg-gradient-to-l from-gold to-gold-2 text-white shadow-[0_6px_16px_-8px_var(--gold)] hover:brightness-105 dark:text-[#0f1716]',
    }[variant];
    const s = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm', lg: 'h-12 px-6 text-base' }[size];
    return (_jsxs("button", { ...p, disabled: p.disabled || loading, className: cx('press inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap', v, s, className), children: [loading && _jsx(Loader2, { className: "size-4 animate-spin" }), children] }));
}
export function Card({ className, children, title, actions, subtitle }) {
    return (_jsxs("section", { className: cx('min-w-0 rounded-2xl border border-line bg-surface/95 p-4 sm:p-5 shadow-[0_1px_0_rgb(0_0_0/0.02),0_8px_24px_-18px_rgb(13_122_115/0.35)] backdrop-blur-sm print-area', className), children: [(title || actions) && (_jsxs("header", { className: "mb-4 flex flex-wrap items-start justify-between gap-2", children: [_jsxs("div", { children: [title && _jsx("h3", { className: "text-base font-bold text-ink font-sans", children: title }), subtitle && _jsx("p", { className: "text-sm text-muted mt-0.5", children: subtitle })] }), actions && _jsx("div", { className: "flex flex-wrap gap-2 no-print", children: actions })] })), children] }));
}
export function PageHeader({ title, subtitle, actions, icon }) {
    return (_jsxs("div", { className: "mb-5 flex flex-wrap items-end justify-between gap-3", children: [_jsxs("div", { className: "flex items-center gap-3", children: [icon && _jsx("div", { className: "floaty grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-teal to-teal-2 text-white shadow-[0_8px_20px_-8px_var(--teal)]", children: icon }), _jsxs("div", { children: [_jsx("h1", { className: "text-2xl sm:text-3xl font-bold leading-tight", children: title }), subtitle && _jsx("p", { className: "text-sm text-muted mt-1", children: subtitle })] })] }), actions && _jsx("div", { className: "flex flex-wrap gap-2 no-print", children: actions })] }));
}
export function Badge({ tone = 'neutral', children, className }) {
    const t = { neutral: 'bg-surface-2 text-muted', teal: 'bg-teal-soft text-teal', gold: 'bg-gold-soft text-gold', crimson: 'bg-crimson-soft text-crimson', ok: 'bg-teal-soft text-ok', green: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200', black: 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900' }[tone];
    return _jsx("span", { className: cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', t, className), children: children });
}
export function Field({ label, hint, error, children, className }) {
    return (_jsxs("label", { className: cx('block', className), children: [_jsx("span", { className: "mb-1 block text-sm font-semibold text-ink", children: label }), children, hint && _jsx("span", { className: "mt-1 block text-xs text-muted", children: hint }), error && _jsx("span", { className: "mt-1 block text-xs text-crimson", children: error })] }));
}
const inputCls = 'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-teal focus:outline-none';
export const Input = (p) => _jsx("input", { ...p, className: cx(inputCls, 'h-10', p.className) });
export const Textarea = (p) => _jsx("textarea", { rows: 3, ...p, className: cx(inputCls, p.className) });
export const Select = ({ children, ...p }) => _jsx("select", { ...p, className: cx(inputCls, 'h-10', p.className), children: children });
export function Checkbox({ checked, onChange, label, disabled }) {
    return (_jsxs("label", { className: "inline-flex cursor-pointer items-center gap-2 text-sm", children: [_jsx("input", { type: "checkbox", disabled: disabled, checked: checked, onChange: (e) => onChange(e.target.checked), className: "size-4 accent-[var(--teal)]" }), _jsx("span", { children: label })] }));
}
export function Modal({ open, onClose, title, children, footer, wide }) {
    useEffect(() => {
        if (!open)
            return;
        const h = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', h);
        return () => window.removeEventListener('keydown', h);
    }, [open, onClose]);
    if (!open)
        return null;
    return (_jsx("div", { className: "fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4", onMouseDown: onClose, role: "dialog", "aria-modal": true, children: _jsxs("div", { onMouseDown: (e) => e.stopPropagation(), className: cx('toast-in flex max-h-[92vh] w-full flex-col rounded-t-2xl sm:rounded-2xl border border-line bg-surface shadow-xl', wide ? 'sm:max-w-4xl' : 'sm:max-w-xl'), children: [_jsxs("div", { className: "flex items-center justify-between border-b border-line px-5 py-3", children: [_jsx("h2", { className: "text-lg font-bold font-sans", children: title }), _jsx("button", { onClick: onClose, className: "rounded-lg p-1.5 hover:bg-surface-2", "aria-label": "\u0625\u063A\u0644\u0627\u0642", children: _jsx(X, { className: "size-5" }) })] }), _jsx("div", { className: "overflow-y-auto px-5 py-4", children: children }), footer && _jsx("div", { className: "flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3", children: footer })] }) }));
}
export function SidePanel({ open, onClose, title, children }) {
    if (!open)
        return null;
    return (_jsx("div", { className: "fixed inset-0 z-40 flex bg-black/30", onMouseDown: onClose, children: _jsxs("aside", { onMouseDown: (e) => e.stopPropagation(), className: "ms-auto h-full w-full max-w-2xl overflow-y-auto border-s border-line bg-canvas shadow-2xl", children: [_jsxs("div", { className: "sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-5 py-3", children: [_jsx("h2", { className: "text-lg font-bold font-sans", children: title }), _jsx("button", { onClick: onClose, className: "rounded-lg p-1.5 hover:bg-surface-2", "aria-label": "\u0625\u063A\u0644\u0627\u0642", children: _jsx(X, { className: "size-5" }) })] }), _jsx("div", { className: "p-4 sm:p-5 space-y-4", children: children })] }) }));
}
export function Tabs({ tabs, value, onChange }) {
    return (_jsx("div", { className: "mb-4 flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1 no-print", role: "tablist", children: tabs.map((t) => (_jsxs("button", { role: "tab", "aria-selected": value === t.id, onClick: () => onChange(t.id), className: cx('press shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold transition-all duration-200', value === t.id ? 'bg-gradient-to-l from-teal to-teal-2 text-white shadow-sm dark:text-[#0f1716]' : 'text-muted hover:bg-surface-2'), children: [t.label, t.count != null && _jsxs("span", { className: "ms-1.5 num opacity-80", children: ["(", t.count, ")"] })] }, t.id))) }));
}
export function Spinner({ label = 'جارٍ التحميل…' }) {
    return _jsxs("div", { className: "flex items-center justify-center gap-2 py-10 text-muted", children: [_jsx(Loader2, { className: "size-5 animate-spin" }), label] });
}
export function Empty({ title, children, icon }) {
    return (_jsxs("div", { className: "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line px-4 py-10 text-center", children: [_jsx("div", { className: "text-muted", children: icon ?? _jsx(Inbox, { className: "size-8" }) }), _jsx("p", { className: "font-semibold", children: title }), children && _jsx("div", { className: "text-sm text-muted max-w-md", children: children })] }));
}
export function Alert({ tone = 'info', children, title }) {
    const map = {
        info: ['border-teal/30 bg-teal-soft', _jsx(Info, { className: "size-5 text-teal shrink-0" }, "i")],
        warn: ['border-gold/40 bg-gold-soft', _jsx(AlertTriangle, { className: "size-5 text-gold shrink-0" }, "w")],
        error: ['border-crimson/40 bg-crimson-soft', _jsx(AlertTriangle, { className: "size-5 text-crimson shrink-0" }, "e")],
        ok: ['border-ok/30 bg-teal-soft', _jsx(CheckCircle2, { className: "size-5 text-ok shrink-0" }, "o")],
    };
    return (_jsxs("div", { className: cx('flex gap-3 rounded-xl border p-3 text-sm', map[tone][0]), role: tone === 'error' ? 'alert' : 'status', children: [map[tone][1], _jsxs("div", { children: [title && _jsx("p", { className: "font-bold mb-0.5", children: title }), _jsx("div", { className: "text-ink/90", children: children })] })] }));
}
export function Stat({ label, value, hint, icon, tone = 'teal' }) {
    const t = { teal: 'bg-teal-soft text-teal', gold: 'bg-gold-soft text-gold', crimson: 'bg-crimson-soft text-crimson' }[tone];
    return (_jsxs("div", { className: "lift rounded-2xl border border-line bg-surface p-4", children: [_jsxs("div", { className: "flex items-center justify-between gap-2", children: [_jsx("p", { className: "text-sm text-muted", children: label }), icon && _jsx("span", { className: cx('grid size-8 place-items-center rounded-lg', t), children: icon })] }), _jsx("p", { className: "mt-2 text-2xl font-extrabold num", children: typeof value === 'number' ? _jsx(CountUp, { value: value }) : value }), hint && _jsx("p", { className: "mt-1 text-xs text-muted", children: hint })] }));
}
export function Progress({ value, tone = 'teal', label }) {
    const c = { teal: 'bg-gradient-to-l from-teal to-teal-2', gold: 'bg-gradient-to-l from-gold to-gold-2', crimson: 'bg-gradient-to-l from-crimson to-coral' }[tone];
    const v = Math.max(0, Math.min(100, value || 0));
    const [shown, setShown] = useState(0);
    useEffect(() => { const t = requestAnimationFrame(() => setShown(v)); return () => cancelAnimationFrame(t); }, [v]);
    return (_jsx("div", { "aria-label": label, role: "progressbar", "aria-valuenow": Math.round(v), "aria-valuemin": 0, "aria-valuemax": 100, children: _jsx("div", { className: "h-2.5 w-full overflow-hidden rounded-full bg-surface-2", children: _jsx("div", { className: cx('relative h-full overflow-hidden rounded-full transition-[width] duration-1000 ease-out', c), style: { width: `${shown}%` }, children: shown > 0 && shown < 100 && _jsx("span", { className: "shimmer-bar absolute inset-0" }) }) }) }));
}
/** Single-series horizontal bars (one hue, direct labels in text ink, native tooltip). */
export function BarList({ rows, max, unit = '', emptyText = 'لا توجد بيانات' }) {
    const m = max ?? Math.max(1, ...rows.map((r) => r.value ?? 0));
    if (!rows.length)
        return _jsx("p", { className: "text-sm text-muted", children: emptyText });
    return (_jsx("ul", { className: "space-y-2", children: rows.map((r) => (_jsxs("li", { className: "grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm", title: `${r.label}: ${r.value ?? '—'}${unit}${r.hint ? ' — ' + r.hint : ''}`, children: [_jsx("span", { className: "truncate text-muted", children: r.label }), _jsx("span", { className: "h-3 rounded bg-surface-2", children: _jsx("span", { className: "block h-3 rounded bg-teal", style: { width: `${!r.value ? 0 : Math.max(2, (r.value / m) * 100)}%` } }) }), _jsx("span", { className: "num font-semibold w-14 text-start", children: r.value == null ? '—' : `${Math.round(r.value * 10) / 10}${unit}` })] }, r.label))) }));
}
/** Numbers that count up when they appear (XP, scores) — small thing, feels alive. */
export function CountUp({ value, ms = 900 }) {
    const [n, setN] = useState(0);
    useEffect(() => {
        if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
            setN(value);
            return;
        }
        let raf = 0;
        const start = performance.now();
        const from = 0;
        const step = (t) => { const k = Math.min(1, (t - start) / ms); const e = 1 - Math.pow(1 - k, 3); setN(Math.round(from + (value - from) * e)); if (k < 1)
            raf = requestAnimationFrame(step); };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [value, ms]);
    return _jsx(_Fragment, { children: n.toLocaleString('en-US') });
}
const ToastCtx = createContext(() => undefined);
export function ToastProvider({ children }) {
    const [items, setItems] = useState([]);
    const push = useCallback((tone, text) => {
        const id = Date.now() + Math.random();
        setItems((x) => [...x, { id, tone, text }]);
        setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4500);
    }, []);
    return (_jsxs(ToastCtx.Provider, { value: push, children: [children, _jsx("div", { className: "fixed bottom-20 sm:bottom-4 inset-x-4 sm:inset-x-auto sm:start-4 z-[60] flex flex-col gap-2 no-print", "aria-live": "polite", children: items.map((t) => (_jsxs("div", { className: cx('toast-in flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-xl backdrop-blur sm:max-w-sm', t.tone === 'ok' ? 'border-ok/30 bg-surface/95 text-ok' : t.tone === 'error' ? 'border-crimson/40 bg-surface/95 text-crimson' : 'border-line bg-surface/95 text-ink'), children: [t.tone === 'ok' ? _jsx(CheckCircle2, { className: "size-5 shrink-0" }) : t.tone === 'error' ? _jsx(AlertTriangle, { className: "size-5 shrink-0" }) : _jsx(Info, { className: "size-5 shrink-0" }), t.text] }, t.id))) })] }));
}
export const useToast = () => useContext(ToastCtx);
export function Table({ head, children, empty }) {
    return (_jsxs("div", { className: "overflow-x-auto rounded-xl border border-line", children: [_jsxs("table", { className: "w-full min-w-[640px] text-sm", children: [_jsx("thead", { className: "bg-surface-2 text-muted", children: _jsx("tr", { children: head.map((h, i) => _jsx("th", { className: "px-3 py-2 text-start font-semibold whitespace-nowrap", children: h }, i)) }) }), _jsx("tbody", { className: "divide-y divide-line", children: children })] }), empty && _jsx("p", { className: "p-6 text-center text-sm text-muted", children: "\u0644\u0627 \u062A\u0648\u062C\u062F \u0628\u064A\u0627\u0646\u0627\u062A" })] }));
}
