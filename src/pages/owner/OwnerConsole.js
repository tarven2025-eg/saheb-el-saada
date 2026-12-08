import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
/**
 * Servio owner console — a separate place for the platform owner only (like a store-platform admin):
 * every restaurant, new sign-ups, subscriptions, activity log and platform settings.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { LayoutDashboard, Store, Clock, CreditCard, ScrollText, Settings2, ArrowRightLeft, LogOut, RefreshCw, Search, Ban, CheckCircle2, Users, Gift, CalendarPlus, Menu as MenuIcon, TrendingUp, GraduationCap, Building2, ChevronLeft, Moon, Sun, } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { usePrefs } from '@/lib/prefs';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Checkbox, Input, Spinner, Stat, Textarea, cx, useToast } from '@/components/ui';
import { PLANS, EXTRA_BRANCH_USD, fmtEgp, trialDaysLeft } from '@shared/plans';
import { ServioLogo } from '@/components/ServioLogo';
const OwnerCtx = createContext(null);
const useOwner = () => useContext(OwnerCtx);
const fmtDate = (ms) => (ms ? new Date(ms).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }) : '—');
const fmtTime = (ms) => (ms ? new Date(ms).toLocaleString('ar-EG', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
const isPaid = (r) => r.active && (r.plan?.status === 'active' || r.plan?.status === 'lifetime');
const isStopped = (r) => r.suspended || r.approval === 'rejected';
const inTrial = (r) => r.plan?.status === 'trial' && r.active;
function planLabel(r) {
    const p = r.plan;
    if (!p)
        return { text: 'بدون خطة', tone: 'neutral' };
    if (p.status === 'lifetime')
        return { text: 'مدى الحياة', tone: 'ok' };
    if (p.status === 'trial')
        return { text: r.active ? `تجربة — باقي ${trialDaysLeft(p)} يوم` : 'التجربة خلصت', tone: r.active ? 'gold' : 'crimson' };
    const name = PLANS[p.tier]?.nameAr ?? p.tier;
    return { text: r.active ? `${name}${p.paidThroughMs ? ` لحد ${fmtDate(p.paidThroughMs)}` : ''}` : `${name} — منتهي`, tone: r.active ? 'teal' : 'crimson' };
}
const ACTION_AR = {
    approve: 'وافق على المطعم', reject: 'رفض المطعم', suspend: 'أوقف المطعم', activate: 'فعّل المطعم', extendTrial: 'مد التجربة',
    grant: 'ادّى اشتراك', note: 'كتب ملاحظة', setRequireApproval: 'غيّر شرط الموافقة', settings: 'غيّر إعدادات المنصة',
};
/* ───────────── shell ───────────── */
const NAV = [
    { to: '/admin', label: 'نظرة عامة', icon: _jsx(LayoutDashboard, { className: "size-4" }), end: true },
    { to: '/admin/restaurants', label: 'المطاعم', icon: _jsx(Store, { className: "size-4" }) },
    { to: '/admin/requests', label: 'طلبات جديدة', icon: _jsx(Clock, { className: "size-4" }), badge: 'review' },
    { to: '/admin/subscriptions', label: 'الاشتراكات والإيرادات', icon: _jsx(CreditCard, { className: "size-4" }) },
    { to: '/admin/log', label: 'سجل العمليات', icon: _jsx(ScrollText, { className: "size-4" }) },
    { to: '/admin/settings', label: 'إعدادات المنصة', icon: _jsx(Settings2, { className: "size-4" }) },
];
export default function OwnerConsole() {
    const toast = useToast();
    const [data, setData] = useState(null);
    const [err, setErr] = useState(null);
    const load = useCallback(async () => {
        try {
            setErr(null);
            setData(await call('platformOverview'));
        }
        catch (e) {
            setErr(errorMessage(e));
        }
    }, []);
    useEffect(() => { load(); }, [load]);
    const act = useCallback(async (payload, okMsg) => {
        try {
            await call('platformAction', payload);
            toast('ok', okMsg);
            await load();
            return true;
        }
        catch (e) {
            toast('error', errorMessage(e));
            return false;
        }
    }, [load, toast]);
    const value = useMemo(() => ({ data, err, load, act }), [data, err, load, act]);
    return (_jsx(OwnerCtx.Provider, { value: value, children: _jsx(Shell, { children: err ? _jsx(Alert, { tone: "error", title: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A", children: err }) : !data ? _jsx(Spinner, { label: "\u0628\u0646\u062C\u064A\u0628 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0646\u0635\u0629\u2026" }) : (_jsxs(Routes, { children: [_jsx(Route, { index: true, element: _jsx(OverviewPage, {}) }), _jsx(Route, { path: "restaurants", element: _jsx(RestaurantsPage, {}) }), _jsx(Route, { path: "restaurants/:rid", element: _jsx(RestaurantPage, {}) }), _jsx(Route, { path: "requests", element: _jsx(RestaurantsPage, { only: "review" }) }), _jsx(Route, { path: "subscriptions", element: _jsx(SubscriptionsPage, {}) }), _jsx(Route, { path: "log", element: _jsx(LogPage, {}) }), _jsx(Route, { path: "settings", element: _jsx(SettingsPage, {}) }), _jsx(Route, { path: "*", element: _jsx(Navigate, { to: "/admin", replace: true }) })] })) }) }));
}
function Shell({ children }) {
    const { user, signOut, status } = useAuth();
    const { dark, toggleDark } = usePrefs();
    const { data, load } = useOwner();
    const [drawer, setDrawer] = useState(false);
    const review = data?.restaurants.filter((r) => r.approval === 'pending').length ?? 0;
    const nav = (onClick) => (_jsxs("nav", { className: "space-y-1", children: [NAV.map((n) => (_jsxs(NavLink, { to: n.to, end: n.end, onClick: onClick, className: ({ isActive }) => cx('flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors', isActive ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'), children: [n.icon, _jsx("span", { className: "flex-1", children: n.label }), n.badge === 'review' && review > 0 && _jsx("span", { className: "grid min-w-5 place-items-center rounded-full bg-gold px-1.5 text-[11px] font-bold text-[#1d1500] num", children: review })] }, n.to))), status === 'active' && (_jsxs(NavLink, { to: "/manager", onClick: onClick, className: "mt-4 flex items-center gap-2.5 rounded-xl border border-white/20 px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/10", children: [_jsx(ArrowRightLeft, { className: "size-4" }), "\u0627\u062F\u062E\u0644 \u0645\u0637\u0639\u0645\u064A"] }))] }));
    const side = (onClick) => (_jsxs("div", { className: "flex h-full flex-col bg-gradient-to-b from-[#0b3d3a] to-[#082826] p-4 text-white", children: [_jsx("div", { className: "mb-6 flex items-center gap-2", children: _jsxs("div", { className: "leading-tight", children: [_jsx("img", { src: "/servio-logo-white.png", alt: "Servio", className: "h-10 w-auto" }), _jsx("p", { className: "mt-1 text-[11px] text-white/70", children: "\u0644\u0648\u062D\u0629 \u0635\u0627\u062D\u0628 \u0627\u0644\u0645\u0646\u0635\u0629" })] }) }), nav(onClick), _jsxs("div", { className: "mt-auto border-t border-white/15 pt-3 text-xs text-white/70", children: [_jsx("p", { className: "truncate", dir: "ltr", children: user?.email }), _jsxs("button", { onClick: signOut, className: "mt-2 flex items-center gap-1.5 text-white/85 hover:text-white", children: [_jsx(LogOut, { className: "size-4" }), "\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062E\u0631\u0648\u062C"] })] })] }));
    return (_jsxs("div", { className: "min-h-dvh bg-canvas lg:grid lg:grid-cols-[260px_1fr]", children: [_jsx("aside", { className: "sticky top-0 hidden h-dvh lg:block", children: side() }), drawer && _jsx("div", { className: "fixed inset-0 z-50 bg-black/50 lg:hidden", onClick: () => setDrawer(false), children: _jsx("aside", { className: "h-full w-72 max-w-[85vw]", onClick: (e) => e.stopPropagation(), children: side(() => setDrawer(false)) }) }), _jsxs("div", { className: "min-w-0", children: [_jsxs("header", { className: "sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-surface/95 px-3 backdrop-blur sm:px-6", children: [_jsx("button", { className: "rounded-lg p-2 hover:bg-surface-2 lg:hidden", onClick: () => setDrawer(true), "aria-label": "\u0627\u0644\u0642\u0627\u0626\u0645\u0629", children: _jsx(MenuIcon, { className: "size-5" }) }), _jsx(ServioLogo, { className: "h-7 lg:hidden" }), _jsxs("div", { className: "ms-auto flex items-center gap-1", children: [_jsx("button", { onClick: load, className: "rounded-lg p-2 hover:bg-surface-2", "aria-label": "\u062A\u062D\u062F\u064A\u062B", title: "\u062A\u062D\u062F\u064A\u062B", children: _jsx(RefreshCw, { className: "size-5" }) }), _jsx("button", { onClick: toggleDark, className: "rounded-lg p-2 hover:bg-surface-2", "aria-label": "\u062A\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0638\u0647\u0631", children: dark ? _jsx(Sun, { className: "size-5" }) : _jsx(Moon, { className: "size-5" }) })] })] }), _jsx("main", { className: "mx-auto max-w-6xl px-3 py-6 sm:px-6", children: children })] })] }));
}
function Title({ title, sub, actions }) {
    return (_jsxs("div", { className: "mb-5 flex flex-wrap items-end justify-between gap-3", children: [_jsxs("div", { children: [_jsx("h1", { className: "text-2xl font-black", children: title }), sub && _jsx("p", { className: "mt-0.5 text-sm text-muted", children: sub })] }), actions] }));
}
/* ───────────── pages ───────────── */
function OverviewPage() {
    const { data } = useOwner();
    const rows = data.restaurants;
    const review = rows.filter((r) => r.approval === 'pending');
    const ending = rows.filter((r) => inTrial(r) && (trialDaysLeft(r.plan) ?? 99) <= 3);
    const maxSignups = Math.max(1, ...data.signups.map((s) => s.count));
    return (_jsxs(_Fragment, { children: [_jsx(Title, { title: "\u0646\u0638\u0631\u0629 \u0639\u0627\u0645\u0629", sub: "\u062D\u0627\u0644\u0629 \u0627\u0644\u0645\u0646\u0635\u0629 \u0643\u0644\u0647\u0627 \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647" }), _jsxs("div", { className: "grid grid-cols-2 gap-3 lg:grid-cols-4", children: [_jsx(Stat, { label: "\u0643\u0644 \u0627\u0644\u0645\u0637\u0627\u0639\u0645", value: rows.length, icon: _jsx(Store, { className: "size-5" }) }), _jsx(Stat, { label: "\u0645\u0634\u062A\u0631\u0643\u064A\u0646", value: rows.filter(isPaid).length, icon: _jsx(CheckCircle2, { className: "size-5" }) }), _jsx(Stat, { label: "\u0641\u064A \u0627\u0644\u062A\u062C\u0631\u0628\u0629", value: rows.filter(inTrial).length, icon: _jsx(Clock, { className: "size-5" }), tone: "gold" }), _jsx(Stat, { label: "\u0627\u0644\u0625\u064A\u0631\u0627\u062F \u0627\u0644\u0634\u0647\u0631\u064A", value: _jsx("span", { children: fmtEgp(data.mrr) }), hint: "\u0645\u0646 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643\u0627\u062A \u0627\u0644\u0645\u062F\u0641\u0648\u0639\u0629", icon: _jsx(TrendingUp, { className: "size-5" }) })] }), _jsxs("div", { className: "mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4", children: [_jsx(Stat, { label: "\u0645\u0648\u0638\u0641\u064A\u0646 \u0639\u0644\u0649 \u0627\u0644\u0645\u0646\u0635\u0629", value: rows.reduce((s, r) => s + r.employees, 0), icon: _jsx(Users, { className: "size-5" }) }), _jsx(Stat, { label: "\u0645\u0633\u062A\u0646\u064A\u0629 \u0645\u0648\u0627\u0641\u0642\u062A\u0643", value: review.length, icon: _jsx(Clock, { className: "size-5" }), tone: review.length ? 'gold' : 'teal' }), _jsx(Stat, { label: "\u0645\u0646\u062A\u0647\u064A \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643", value: rows.filter((r) => !r.active).length, icon: _jsx(CreditCard, { className: "size-5" }), tone: "crimson" }), _jsx(Stat, { label: "\u0645\u0648\u0642\u0648\u0641\u0629", value: rows.filter(isStopped).length, icon: _jsx(Ban, { className: "size-5" }), tone: "crimson" })] }), _jsxs("div", { className: "mt-5 grid gap-4 lg:grid-cols-2", children: [_jsx(Card, { title: "\u0645\u0637\u0627\u0639\u0645 \u062C\u062F\u064A\u062F\u0629 \u0643\u0644 \u0634\u0647\u0631", children: _jsx("div", { className: "flex h-40 items-end gap-2", children: data.signups.map((s) => (_jsxs("div", { className: "flex flex-1 flex-col items-center gap-1", children: [_jsx("span", { className: "text-xs font-bold num", children: s.count }), _jsx("div", { className: "w-full rounded-t-lg bg-teal", style: { height: `${Math.max(4, (s.count / maxSignups) * 110)}px` } }), _jsxs("span", { className: "text-[11px] text-muted num", children: [s.month.slice(5), "/", s.month.slice(2, 4)] })] }, s.month))) }) }), _jsx(Card, { title: "\u0645\u062D\u062A\u0627\u062C \u0645\u0646\u0643 \u0627\u0646\u062A\u0628\u0627\u0647", children: !review.length && !ending.length ? _jsx("p", { className: "text-sm text-muted", children: "\u0643\u0644\u0647 \u062A\u0645\u0627\u0645 \uD83D\uDC4C" }) : (_jsxs("ul", { className: "divide-y divide-line text-sm", children: [review.map((r) => _jsx(AttnRow, { r: r, text: "\u0645\u0633\u062A\u0646\u064A \u0645\u0648\u0627\u0641\u0642\u062A\u0643", tone: "gold" }, r.id)), ending.map((r) => _jsx(AttnRow, { r: r, text: `التجربة بتخلص بعد ${trialDaysLeft(r.plan)} يوم`, tone: "crimson" }, r.id))] })) })] }), _jsx(Card, { title: "\u0622\u062E\u0631 \u0627\u0644\u0645\u0637\u0627\u0639\u0645 \u0627\u0644\u0645\u0633\u062C\u0644\u0629", className: "mt-4", children: _jsx(RestaurantTable, { rows: rows.slice(0, 8) }) })] }));
}
function AttnRow({ r, text, tone }) {
    return (_jsxs("li", { className: "flex items-center justify-between gap-2 py-2", children: [_jsx(NavLink, { to: `/admin/restaurants/${r.id}`, className: "font-semibold hover:text-teal", children: r.name }), _jsx(Badge, { tone: tone, children: text })] }));
}
function RestaurantTable({ rows }) {
    const nav = useNavigate();
    if (!rows.length)
        return _jsx("p", { className: "py-6 text-center text-sm text-muted", children: "\u0645\u0641\u064A\u0634 \u0645\u0637\u0627\u0639\u0645 \u0647\u0646\u0627." });
    return (_jsx("div", { className: "-mx-4 overflow-x-auto sm:mx-0", children: _jsxs("table", { className: "w-full min-w-[640px] text-sm", children: [_jsx("thead", { children: _jsxs("tr", { className: "border-b border-line text-start text-xs text-muted", children: [_jsx("th", { className: "px-3 py-2 text-start", children: "\u0627\u0644\u0645\u0637\u0639\u0645" }), _jsx("th", { className: "px-3 py-2 text-start", children: "\u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643" }), _jsx("th", { className: "px-3 py-2 text-start", children: "\u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646" }), _jsx("th", { className: "px-3 py-2 text-start", children: "\u0627\u0644\u0641\u0631\u0648\u0639" }), _jsx("th", { className: "px-3 py-2 text-start", children: "\u0633\u062C\u0644 \u0641\u064A" }), _jsx("th", {})] }) }), _jsx("tbody", { children: rows.map((r) => {
                        const pl = planLabel(r);
                        return (_jsxs("tr", { className: "cursor-pointer border-b border-line/60 hover:bg-surface-2", onClick: () => nav(`/admin/restaurants/${r.id}`), children: [_jsxs("td", { className: "px-3 py-2.5", children: [_jsx("p", { className: "font-bold", children: r.name }), _jsx("p", { className: "text-xs text-muted", dir: "ltr", children: r.ownerEmail ?? '—' })] }), _jsx("td", { className: "px-3 py-2.5", children: _jsxs("div", { className: "flex flex-wrap gap-1", children: [r.approval === 'pending' && _jsx(Badge, { tone: "gold", children: "\u0645\u0633\u062A\u0646\u064A \u0645\u0648\u0627\u0641\u0642\u0629" }), isStopped(r) && _jsx(Badge, { tone: "crimson", children: "\u0645\u0648\u0642\u0648\u0641" }), _jsx(Badge, { tone: pl.tone, children: pl.text })] }) }), _jsx("td", { className: "px-3 py-2.5 num", children: r.employees }), _jsx("td", { className: "px-3 py-2.5 num", children: r.branchCount }), _jsx("td", { className: "px-3 py-2.5", children: fmtDate(r.createdAtMs) }), _jsx("td", { className: "px-3 py-2.5 text-muted", children: _jsx(ChevronLeft, { className: "size-4" }) })] }, r.id));
                    }) })] }) }));
}
function RestaurantsPage({ only }) {
    const { data } = useOwner();
    const rows = data.restaurants;
    const [q, setQ] = useState('');
    const [filter, setFilter] = useState(only ?? 'all');
    useEffect(() => { setFilter(only ?? 'all'); }, [only]);
    const test = (r, f) => f === 'all' ? true : f === 'review' ? r.approval === 'pending' : f === 'trial' ? inTrial(r) : f === 'paid' ? isPaid(r) : f === 'expired' ? !r.active : isStopped(r);
    const shown = rows.filter((r) => test(r, filter) && (!q.trim() || `${r.name} ${r.ownerEmail ?? ''} ${r.city} ${r.joinCode}`.toLowerCase().includes(q.trim().toLowerCase())));
    const tabs = [['all', 'الكل'], ['review', 'طلبات جديدة'], ['trial', 'تجربة'], ['paid', 'مشتركين'], ['expired', 'منتهي'], ['stopped', 'موقوف']];
    return (_jsxs(_Fragment, { children: [_jsx(Title, { title: only === 'review' ? 'طلبات جديدة' : 'المطاعم', sub: only === 'review' ? 'مطاعم سجلت ومستنية موافقتك (لو شرط الموافقة مفعّل من الإعدادات)' : 'كل المطاعم المشتركة في Servio — اضغط على أي مطعم لتفاصيله والتحكم فيه' }), only === 'review' && !data.settings.requireApproval && _jsx("div", { className: "mb-4", children: _jsxs(Alert, { tone: "info", children: ["\u0634\u0631\u0637 \u0627\u0644\u0645\u0648\u0627\u0641\u0642\u0629 \u0645\u0642\u0641\u0648\u0644\u060C \u0641\u0627\u0644\u0645\u0637\u0627\u0639\u0645 \u0627\u0644\u062C\u062F\u064A\u062F\u0629 \u0628\u062A\u0634\u062A\u063A\u0644 \u0639\u0644\u0637\u0648\u0644. \u062A\u0642\u062F\u0631 \u062A\u0641\u0639\u0651\u0644\u0647 \u0645\u0646 ", _jsx(NavLink, { to: "/admin/settings", className: "underline", children: "\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0645\u0646\u0635\u0629" }), "."] }) }), _jsxs("div", { className: "mb-3 flex flex-wrap items-center gap-2", children: [!only && tabs.map(([k, label]) => (_jsxs("button", { onClick: () => setFilter(k), className: cx('rounded-full border px-3 py-1 text-sm font-semibold', filter === k ? 'border-teal bg-teal-soft text-teal' : 'border-line text-muted'), children: [label, " ", _jsxs("span", { className: "num", children: ["(", rows.filter((r) => test(r, k)).length, ")"] })] }, k))), _jsxs("div", { className: "relative ms-auto w-full sm:w-72", children: [_jsx(Search, { className: "pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" }), _jsx(Input, { value: q, onChange: (e) => setQ(e.target.value), placeholder: "\u062F\u0648\u0631 \u0628\u0627\u0644\u0627\u0633\u0645 \u0623\u0648 \u0627\u0644\u0625\u064A\u0645\u064A\u0644 \u0623\u0648 \u0627\u0644\u0643\u0648\u062F", className: "ps-9" })] })] }), only === 'review'
                ? (shown.length ? _jsx("div", { className: "grid gap-3 lg:grid-cols-2", children: shown.map((r) => _jsx(ReviewCard, { r: r }, r.id)) }) : _jsx(Card, { children: _jsx("p", { className: "text-center text-sm text-muted", children: "\u0645\u0641\u064A\u0634 \u0637\u0644\u0628\u0627\u062A \u062C\u062F\u064A\u062F\u0629." }) }))
                : _jsx(Card, { children: _jsx(RestaurantTable, { rows: shown }) })] }));
}
function ReviewCard({ r }) {
    const { act } = useOwner();
    const [busy, setBusy] = useState(false);
    const run = async (p, ok) => { setBusy(true); await act({ rid: r.id, ...p }, ok); setBusy(false); };
    return (_jsxs(Card, { children: [_jsx("p", { className: "text-lg font-bold", children: r.name }), _jsx("p", { className: "text-xs text-muted", dir: "ltr", children: r.ownerEmail }), _jsxs("p", { className: "mt-2 text-sm text-muted", children: [[r.city, r.phone].filter(Boolean).join(' · ') || 'من غير مدينة/تليفون', " \u00B7 \u0633\u062C\u0644 ", fmtDate(r.createdAtMs)] }), _jsxs("div", { className: "mt-3 flex gap-2", children: [_jsxs(Button, { size: "sm", loading: busy, onClick: () => run({ action: 'approve' }, 'المطعم اتفعل'), children: [_jsx(CheckCircle2, { className: "size-4" }), "\u0645\u0648\u0627\u0641\u0642\u0629"] }), _jsx(Button, { size: "sm", variant: "secondary", loading: busy, onClick: () => { if (window.confirm(`ترفض "${r.name}"؟`))
                            run({ action: 'reject' }, 'اترفض'); }, children: "\u0631\u0641\u0636" }), _jsx(NavLink, { to: `/admin/restaurants/${r.id}`, className: "ms-auto self-center text-sm text-teal underline", children: "\u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644" })] })] }));
}
function RestaurantPage() {
    const { rid = '' } = useParams();
    const { act } = useOwner();
    const [d, setD] = useState(null);
    const [err, setErr] = useState(null);
    const [busy, setBusy] = useState(false);
    const [days, setDays] = useState('14');
    const [months, setMonths] = useState('1');
    const [note, setNote] = useState('');
    const load = useCallback(async () => {
        try {
            const x = await call('platformRestaurant', { rid });
            setD(x);
            setNote(x.note);
        }
        catch (e) {
            setErr(errorMessage(e));
        }
    }, [rid]);
    useEffect(() => { load(); }, [load]);
    if (err)
        return _jsx(Alert, { tone: "error", children: err });
    if (!d)
        return _jsx(Spinner, {});
    const run = async (p, ok, confirmMsg) => {
        if (confirmMsg && !window.confirm(confirmMsg))
            return;
        setBusy(true);
        if (await act({ rid, ...p }, ok))
            await load();
        setBusy(false);
    };
    const pl = planLabel(d);
    const maxDay = Math.max(1, ...d.training.perDay.map((x) => x.count));
    const stopped = d.suspended || d.approval === 'rejected';
    return (_jsxs(_Fragment, { children: [_jsx(NavLink, { to: "/admin/restaurants", className: "mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-teal", children: "\u2192 \u0643\u0644 \u0627\u0644\u0645\u0637\u0627\u0639\u0645" }), _jsx(Title, { title: d.name, sub: `${d.ownerEmail ?? ''}${d.city ? ` · ${d.city}` : ''}${d.phone ? ` · ${d.phone}` : ''}`, actions: _jsxs("div", { className: "flex flex-wrap gap-1", children: [d.approval === 'pending' && _jsx(Badge, { tone: "gold", children: "\u0645\u0633\u062A\u0646\u064A \u0645\u0648\u0627\u0641\u0642\u0629" }), stopped && _jsx(Badge, { tone: "crimson", children: "\u0645\u0648\u0642\u0648\u0641" }), _jsx(Badge, { tone: pl.tone, children: pl.text })] }) }), _jsxs("div", { className: "grid grid-cols-2 gap-3 lg:grid-cols-4", children: [_jsx(Stat, { label: "\u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646", value: d.team.total, hint: `${d.team.linked} داخلين بحساباتهم`, icon: _jsx(Users, { className: "size-5" }) }), _jsx(Stat, { label: "\u0627\u062A\u062F\u0631\u0628\u0648\u0627 \u0622\u062E\u0631 7 \u0623\u064A\u0627\u0645", value: d.training.activeTrainees, icon: _jsx(GraduationCap, { className: "size-5" }) }), _jsx(Stat, { label: "\u0627\u0644\u0641\u0631\u0648\u0639", value: d.branches.filter((b) => b.active).length, icon: _jsx(Building2, { className: "size-5" }) }), _jsx(Stat, { label: "\u0623\u0635\u0646\u0627\u0641 \u0627\u0644\u0645\u0646\u064A\u0648", value: d.setup.menuItems, hint: d.setup.done ? 'متجهّز بالذكاء الاصطناعي' : 'لسه متجهزش', icon: _jsx(Store, { className: "size-5" }), tone: d.setup.done ? 'teal' : 'gold' })] }), _jsxs("div", { className: "mt-4 grid gap-4 lg:grid-cols-[1fr_360px]", children: [_jsxs("div", { className: "space-y-4", children: [_jsx(Card, { title: "\u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u064A\u0648\u0645\u064A \u0622\u062E\u0631 \u0623\u0633\u0628\u0648\u0639", children: _jsx("div", { className: "flex h-32 items-end gap-2", children: d.training.perDay.map((x) => (_jsxs("div", { className: "flex flex-1 flex-col items-center gap-1", children: [_jsx("span", { className: "text-xs font-bold num", children: x.count }), _jsx("div", { className: "w-full rounded-t-lg bg-gold", style: { height: `${Math.max(3, (x.count / maxDay) * 90)}px` } }), _jsx("span", { className: "text-[11px] text-muted num", children: x.date.slice(8) })] }, x.date))) }) }), _jsxs(Card, { title: "\u0627\u0644\u0625\u062F\u0627\u0631\u0629", children: [d.managers.length ? _jsx("ul", { className: "divide-y divide-line text-sm", children: d.managers.map((m) => (_jsxs("li", { className: "flex flex-wrap items-center justify-between gap-2 py-2", children: [_jsxs("span", { className: "font-semibold", children: [m.name, " ", _jsxs("span", { className: "text-xs text-muted", children: ["(", m.role === 'gm' ? 'مدير عام' : 'مدير', ")"] })] }), _jsxs("span", { className: "text-xs text-muted", dir: "ltr", children: [m.email ?? '—', " ", m.linked ? '✔' : ''] })] }, `${m.name}${m.email}`))) }) : _jsx("p", { className: "text-sm text-muted", children: "\u2014" }), _jsxs("p", { className: "mt-3 text-xs text-muted", children: ["\u0627\u0644\u0641\u0631\u064A\u0642: ", d.team.roles.supervisor ?? 0, " \u0645\u0634\u0631\u0641 \u00B7 ", d.team.roles.staff ?? 0, " \u0645\u0648\u0638\u0641 \u00B7 \u0637\u0644\u0628\u0627\u062A \u0627\u0646\u0636\u0645\u0627\u0645 \u0645\u0633\u062A\u0646\u064A\u0629: ", d.pendingRequests, " \u00B7 \u0627\u0644\u062F\u062E\u0648\u0644 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A \u0644\u0644\u0645\u0637\u0627\u0628\u0642\u064A\u0646: ", d.joinAutoLink ? 'شغال' : 'مقفول'] })] }), _jsx(Card, { title: "\u0627\u0644\u0641\u0631\u0648\u0639 \u0648\u0623\u0643\u0648\u0627\u062F \u0627\u0644\u0627\u0646\u0636\u0645\u0627\u0645", children: _jsx("ul", { className: "divide-y divide-line text-sm", children: d.branches.map((b) => (_jsxs("li", { className: "flex items-center justify-between py-2", children: [_jsxs("span", { children: [b.nameAr, " ", !b.active && _jsx(Badge, { children: "\u0645\u0642\u0641\u0648\u0644" })] }), _jsx("b", { dir: "ltr", children: b.code })] }, b.id))) }) }), _jsx(Card, { title: "\u0645\u0644\u0641 \u0627\u0644\u0645\u0637\u0639\u0645 (\u0645\u0646 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A)", children: d.setup.done ? (_jsxs("div", { className: "space-y-2 text-sm", children: [_jsx("p", { children: d.setup.summaryAr }), _jsxs("p", { className: "text-muted", children: ["\u0627\u0644\u0645\u0637\u0628\u062E: ", d.setup.cuisineAr || '—', " \u00B7 \u0627\u0644\u062E\u062F\u0645\u0629: ", d.setup.serviceStyleAr || '—'] }), d.setup.rulesAr.length > 0 && _jsx("ul", { className: "list-disc ps-5 text-muted", children: d.setup.rulesAr.map((x) => _jsx("li", { children: x }, x)) })] })) : _jsx("p", { className: "text-sm text-muted", children: "\u0627\u0644\u0645\u0637\u0639\u0645 \u0644\u0633\u0647 \u0645\u0631\u0641\u0639\u0634 \u0627\u0644\u0645\u0646\u064A\u0648 \u0648\u0644\u0627 \u0648\u0635\u0641 \u0627\u0644\u0645\u0637\u0639\u0645." }) })] }), _jsxs("div", { className: "space-y-4", children: [_jsx(Card, { title: "\u0627\u0644\u062A\u062D\u0643\u0645", children: _jsxs("div", { className: "space-y-2", children: [d.approval === 'pending' && _jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsxs(Button, { loading: busy, onClick: () => run({ action: 'approve' }, 'المطعم اتفعل'), children: [_jsx(CheckCircle2, { className: "size-4" }), "\u0645\u0648\u0627\u0641\u0642\u0629"] }), _jsx(Button, { variant: "secondary", loading: busy, onClick: () => run({ action: 'reject' }, 'اترفض', `ترفض "${d.name}"؟`), children: "\u0631\u0641\u0636" })] }), d.approval !== 'pending' && (stopped
                                            ? _jsx(Button, { className: "w-full", loading: busy, onClick: () => run({ action: 'activate' }, 'المطعم رجع يشتغل'), children: "\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0645\u0637\u0639\u0645" })
                                            : _jsxs(Button, { className: "w-full", variant: "secondary", loading: busy, onClick: () => run({ action: 'suspend' }, 'المطعم اتوقف', `توقف "${d.name}"؟ كل موظفينه مش هيقدروا يدخلوا لحد ما تفعّله.`), children: [_jsx(Ban, { className: "size-4" }), "\u0625\u064A\u0642\u0627\u0641 \u0627\u0644\u0645\u0637\u0639\u0645"] })), d.reason && _jsxs("p", { className: "text-xs text-muted", children: ["\u0627\u0644\u0633\u0628\u0628: ", d.reason] })] }) }), _jsx(Card, { title: "\u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643", children: _jsxs("div", { className: "space-y-3 text-sm", children: [_jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx(CalendarPlus, { className: "size-4 text-gold" }), "\u0645\u062F \u0627\u0644\u062A\u062C\u0631\u0628\u0629", _jsx(Input, { type: "number", min: 1, max: 365, value: days, onChange: (e) => setDays(e.target.value), className: "w-20" }), "\u064A\u0648\u0645", _jsx(Button, { size: "sm", variant: "secondary", loading: busy, onClick: () => run({ action: 'extendTrial', days: Number(days) }, `التجربة اتمدت ${days} يوم`), children: "\u0645\u062F" })] }), _jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx(Gift, { className: "size-4 text-teal" }), "\u0627\u0634\u062A\u0631\u0627\u0643 \u0645\u062C\u0627\u0646\u064A", _jsx(Input, { type: "number", min: 1, max: 36, value: months, onChange: (e) => setMonths(e.target.value), className: "w-20" }), "\u0634\u0647\u0631"] }), _jsxs("div", { className: "grid grid-cols-3 gap-2", children: [_jsx(Button, { size: "sm", variant: "secondary", loading: busy, onClick: () => run({ action: 'grant', tier: 'starter', months: Number(months) }, 'اتفعلت الأساسية'), children: "\u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629" }), _jsx(Button, { size: "sm", variant: "secondary", loading: busy, onClick: () => run({ action: 'grant', tier: 'pro', months: Number(months) }, 'اتفعلت الاحترافية'), children: "\u0627\u0644\u0627\u062D\u062A\u0631\u0627\u0641\u064A\u0629" }), _jsx(Button, { size: "sm", variant: "secondary", loading: busy, onClick: () => run({ action: 'grant', tier: 'lifetime' }, 'بقى مدى الحياة', `تدي "${d.name}" اشتراك مجاني مدى الحياة؟`), children: "\u0645\u062F\u0649 \u0627\u0644\u062D\u064A\u0627\u0629" })] })] }) }), _jsxs(Card, { title: "\u0645\u0644\u0627\u062D\u0638\u0627\u062A\u0643", subtitle: "\u0645\u062D\u062F\u0634 \u063A\u064A\u0631\u0643 \u0628\u064A\u0634\u0648\u0641\u0647\u0627", children: [_jsx(Textarea, { rows: 4, value: note, onChange: (e) => setNote(e.target.value), placeholder: "\u0645\u062B\u0644\u0627\u064B: \u0627\u062A\u0643\u0644\u0645\u062A \u0645\u0639\u0627\u0647 \u064A\u0648\u0645 \u0643\u0630\u0627\u060C \u0639\u0627\u064A\u0632 \u062E\u0635\u0645\u2026" }), _jsx(Button, { size: "sm", variant: "secondary", className: "mt-2", loading: busy, onClick: () => run({ action: 'note', note }, 'اتحفظت'), children: "\u062D\u0641\u0638" })] }), _jsx(Card, { title: "\u0628\u064A\u0627\u0646\u0627\u062A", children: _jsxs("dl", { className: "space-y-1 text-sm", children: [_jsxs("div", { className: "flex justify-between", children: [_jsx("dt", { className: "text-muted", children: "\u0633\u062C\u0644 \u0641\u064A" }), _jsx("dd", { children: fmtDate(d.createdAtMs) })] }), _jsxs("div", { className: "flex justify-between", children: [_jsx("dt", { className: "text-muted", children: "\u0643\u0648\u062F \u0627\u0644\u0645\u0637\u0639\u0645" }), _jsx("dd", { dir: "ltr", className: "font-bold", children: d.joinCode })] }), _jsxs("div", { className: "flex justify-between", children: [_jsx("dt", { className: "text-muted", children: "\u0627\u0644\u0645\u0639\u0631\u0651\u0641" }), _jsx("dd", { dir: "ltr", className: "text-xs", children: d.id })] })] }) })] })] })] }));
}
function SubscriptionsPage() {
    const { data } = useOwner();
    const rows = data.restaurants;
    const groups = [
        ['مشتركين (مدفوع أو مجاني)', rows.filter(isPaid), 'ok'],
        ['في التجربة', rows.filter(inTrial), 'gold'],
        ['اشتراكهم خلص', rows.filter((r) => !r.active), 'crimson'],
    ];
    return (_jsxs(_Fragment, { children: [_jsx(Title, { title: "\u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643\u0627\u062A \u0648\u0627\u0644\u0625\u064A\u0631\u0627\u062F\u0627\u062A", sub: "\u0645\u064A\u0646 \u062F\u0627\u0641\u0639\u060C \u0645\u064A\u0646 \u0628\u064A\u062C\u0631\u0628\u060C \u0648\u0645\u064A\u0646 \u0627\u0634\u062A\u0631\u0627\u0643\u0647 \u062E\u0644\u0635" }), _jsxs("div", { className: "grid grid-cols-2 gap-3 lg:grid-cols-4", children: [_jsx(Stat, { label: "\u0627\u0644\u0625\u064A\u0631\u0627\u062F \u0627\u0644\u0634\u0647\u0631\u064A \u0627\u0644\u0645\u062A\u0643\u0631\u0631", value: _jsx("span", { children: fmtEgp(data.mrr) }), icon: _jsx(TrendingUp, { className: "size-5" }) }), _jsx(Stat, { label: "\u0627\u0644\u0625\u064A\u0631\u0627\u062F \u0627\u0644\u0633\u0646\u0648\u064A \u0627\u0644\u0645\u062A\u0648\u0642\u0639", value: _jsx("span", { children: fmtEgp(data.mrr * 12) }), icon: _jsx(TrendingUp, { className: "size-5" }) }), _jsx(Stat, { label: "\u0646\u0633\u0628\u0629 \u0627\u0644\u062A\u062D\u0648\u064A\u0644", value: `${rows.length ? Math.round((rows.filter(isPaid).length / rows.length) * 100) : 0}%`, hint: "\u0645\u0646 \u0627\u0644\u062A\u062C\u0631\u0628\u0629 \u0644\u0627\u0634\u062A\u0631\u0627\u0643", icon: _jsx(CheckCircle2, { className: "size-5" }), tone: "gold" }), _jsx(Stat, { label: "\u0645\u0637\u0627\u0639\u0645 \u0645\u0646\u062A\u0647\u064A\u0629", value: rows.filter((r) => !r.active).length, icon: _jsx(CreditCard, { className: "size-5" }), tone: "crimson" })] }), _jsxs(Card, { title: "\u0627\u0644\u0628\u0627\u0642\u0627\u062A", className: "mt-4", children: [_jsxs("div", { className: "grid gap-3 sm:grid-cols-3", children: [Object.keys(PLANS).map((k) => (_jsxs("div", { className: "rounded-xl border border-line p-3", children: [_jsx("p", { className: "font-bold", children: PLANS[k].nameAr }), _jsxs("p", { className: "text-2xl font-black", children: [fmtEgp(PLANS[k].priceUsd), _jsx("span", { className: "text-sm font-normal text-muted", children: " / \u0634\u0647\u0631" })] }), _jsxs("p", { className: "text-xs text-muted", children: [rows.filter((r) => r.plan?.tier === k && r.active).length, " \u0645\u0637\u0639\u0645"] })] }, k))), _jsxs("div", { className: "rounded-xl border border-line p-3", children: [_jsx("p", { className: "font-bold", children: "\u0641\u0631\u0639 \u0632\u064A\u0627\u062F\u0629" }), _jsxs("p", { className: "text-2xl font-black", children: [fmtEgp(EXTRA_BRANCH_USD), _jsx("span", { className: "text-sm font-normal text-muted", children: " / \u0634\u0647\u0631" })] })] })] }), _jsx("p", { className: "mt-3 text-xs text-muted", children: "\u0627\u0644\u062F\u0641\u0639 \u0627\u0644\u0623\u0648\u0646\u0644\u0627\u064A\u0646 (PayPal) \u0644\u0633\u0647 \u0645\u062A\u0641\u0639\u0651\u0644\u0634 \u2014 \u0644\u062D\u062F \u0645\u0627 \u064A\u062A\u0641\u0639\u0644\u060C \u062A\u0642\u062F\u0631 \u062A\u062F\u064A \u0623\u064A \u0645\u0637\u0639\u0645 \u0627\u0634\u062A\u0631\u0627\u0643 \u064A\u062F\u0648\u064A \u0645\u0646 \u0635\u0641\u062D\u062A\u0647 \u0628\u0639\u062F \u0645\u0627 \u064A\u062F\u0641\u0639\u0644\u0643." })] }), groups.map(([t, list]) => _jsx(Card, { title: `${t} (${list.length})`, className: "mt-4", children: _jsx(RestaurantTable, { rows: list }) }, t))] }));
}
function LogPage() {
    const { data } = useOwner();
    return (_jsxs(_Fragment, { children: [_jsx(Title, { title: "\u0633\u062C\u0644 \u0627\u0644\u0639\u0645\u0644\u064A\u0627\u062A", sub: "\u0643\u0644 \u062D\u0627\u062C\u0629 \u0627\u062A\u0639\u0645\u0644\u062A \u0645\u0646 \u0627\u0644\u0644\u0648\u062D\u0629 \u062F\u064A \u2014 \u0645\u064A\u0646 \u0648\u0625\u0645\u062A\u0649" }), _jsx(Card, { children: !data.log.length ? _jsx("p", { className: "py-6 text-center text-sm text-muted", children: "\u0644\u0633\u0647 \u0645\u0641\u064A\u0634 \u0639\u0645\u0644\u064A\u0627\u062A." }) : (_jsx("ul", { className: "divide-y divide-line text-sm", children: data.log.map((l) => (_jsxs("li", { className: "flex flex-wrap items-center justify-between gap-2 py-2.5", children: [_jsxs("span", { children: [_jsx("b", { children: ACTION_AR[l.action] ?? l.action }), l.name ? _jsxs(_Fragment, { children: [" \u2014 ", _jsx(NavLink, { className: "text-teal hover:underline", to: `/admin/restaurants/${l.rid}`, children: l.name })] }) : '', l.action === 'extendTrial' && l.details.days ? ` (${String(l.details.days)} يوم)` : '', l.action === 'grant' && l.details.tier ? ` (${String(l.details.tier)}${l.details.months ? ` · ${String(l.details.months)} شهر` : ''})` : ''] }), _jsx("span", { className: "text-xs text-muted", children: fmtTime(l.atMs) })] }, l.id))) })) })] }));
}
function SettingsPage() {
    const { data, act } = useOwner();
    const s = data.settings;
    const [days, setDays] = useState(String(s.trialDays));
    return (_jsxs(_Fragment, { children: [_jsx(Title, { title: "\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0645\u0646\u0635\u0629", sub: "\u0628\u062A\u0633\u0631\u064A \u0639\u0644\u0649 \u0627\u0644\u0645\u0637\u0627\u0639\u0645 \u0627\u0644\u062C\u062F\u064A\u062F\u0629" }), _jsxs("div", { className: "grid gap-4 lg:grid-cols-2", children: [_jsx(Card, { title: "\u0627\u0644\u062A\u0633\u062C\u064A\u0644", children: _jsxs("div", { className: "space-y-3", children: [_jsx(Checkbox, { checked: s.signupsOpen, label: "\u0627\u0644\u062A\u0633\u062C\u064A\u0644 \u0645\u0641\u062A\u0648\u062D \u0644\u0645\u0637\u0627\u0639\u0645 \u062C\u062F\u064A\u062F\u0629", onChange: (v) => act({ action: 'settings', signupsOpen: v }, v ? 'التسجيل اتفتح' : 'التسجيل اتقفل') }), _jsx(Checkbox, { checked: s.requireApproval, label: "\u0627\u0644\u0645\u0637\u0639\u0645 \u0627\u0644\u062C\u062F\u064A\u062F \u0645\u064A\u0634\u062A\u063A\u0644\u0634 \u063A\u064A\u0631 \u0628\u0639\u062F \u0645\u0648\u0627\u0641\u0642\u062A\u064A", onChange: (v) => act({ action: 'settings', requireApproval: v }, v ? 'المطاعم الجديدة هتستنى موافقتك' : 'المطاعم الجديدة هتشتغل علطول') })] }) }), _jsxs(Card, { title: "\u0641\u062A\u0631\u0629 \u0627\u0644\u062A\u062C\u0631\u0628\u0629 \u0627\u0644\u0645\u062C\u0627\u0646\u064A\u0629", children: [_jsxs("div", { className: "flex items-center gap-2", children: [_jsx(Input, { type: "number", min: 1, max: 90, value: days, onChange: (e) => setDays(e.target.value), className: "w-24" }), _jsx("span", { className: "text-sm", children: "\u064A\u0648\u0645" }), _jsx(Button, { size: "sm", onClick: () => act({ action: 'settings', trialDays: Number(days) }, 'اتحفظت'), children: "\u062D\u0641\u0638" })] }), _jsx("p", { className: "mt-2 text-xs text-muted", children: "\u0628\u062A\u062A\u0637\u0628\u0642 \u0639\u0644\u0649 \u0627\u0644\u0645\u0637\u0627\u0639\u0645 \u0627\u0644\u0644\u064A \u0647\u062A\u0633\u062C\u0644 \u0645\u0646 \u062F\u0644\u0648\u0642\u062A\u064A. \u0644\u0645\u0637\u0639\u0645 \u0645\u0648\u062C\u0648\u062F \u0627\u0633\u062A\u062E\u062F\u0645 \"\u0645\u062F \u0627\u0644\u062A\u062C\u0631\u0628\u0629\" \u0645\u0646 \u0635\u0641\u062D\u062A\u0647." })] }), _jsx(KeysCard, {}), _jsx(Card, { title: "\u0627\u0644\u0623\u0645\u0627\u0646", children: _jsxs("ul", { className: "list-disc space-y-1 ps-5 text-sm text-muted", children: [_jsx("li", { children: "\u0627\u0644\u0644\u0648\u062D\u0629 \u062F\u064A \u0628\u062A\u0641\u062A\u062D \u0644\u0625\u064A\u0645\u064A\u0644\u0643 \u0628\u0633\u060C \u0648\u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0628\u064A\u0631\u0641\u0636 \u0623\u064A \u062D\u062F \u062A\u0627\u0646\u064A \u062D\u062A\u0649 \u0644\u0648 \u0639\u0631\u0641 \u0627\u0644\u0644\u064A\u0646\u0643." }), _jsx("li", { children: "\u0643\u0644 \u0645\u0637\u0639\u0645 \u0628\u064A\u0627\u0646\u0627\u062A\u0647 \u0645\u0646\u0641\u0635\u0644\u0629\u060C \u0648\u0643\u0644 \u062D\u0633\u0627\u0628 \u0645\u0631\u0628\u0648\u0637 \u0628\u0645\u0637\u0639\u0645 \u0648\u0627\u062D\u062F." }), _jsx("li", { children: "\u0623\u0643\u0648\u0627\u062F \u0627\u0644\u0627\u0646\u0636\u0645\u0627\u0645 \u0628\u062A\u062A\u0642\u0641\u0644 \u0639\u0644\u0649 \u0623\u064A \u062D\u0633\u0627\u0628 \u064A\u063A\u0644\u0637 \u0641\u064A\u0647\u0627 \u0643\u062A\u064A\u0631\u060C \u0648\u0627\u0644\u0645\u062F\u064A\u0631 \u064A\u0642\u062F\u0631 \u064A\u063A\u064A\u0631\u0647\u0627." })] }) })] })] }));
}
/** Gemini + PayPal keys: typed here (never in chat), stored on the server, shown back masked. */
function KeysCard() {
    const toast = useToast();
    const [info, setInfo] = useState(null);
    const [gem, setGem] = useState('');
    const [pid, setPid] = useState('');
    const [psec, setPsec] = useState('');
    const [mode, setMode] = useState('live');
    const [busy, setBusy] = useState(null);
    const [res, setRes] = useState({});
    const load = useCallback(async () => {
        try {
            const k = await call('platformKeysGet');
            setInfo(k);
            setMode(k.paypal.mode);
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
    }, [toast]);
    useEffect(() => { void load(); }, [load]);
    const save = async (k, data, after) => {
        setBusy(k);
        try {
            await call('platformKeysSet', data);
            after();
            toast('ok', 'اتحفظ');
            await load();
            await test(k);
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(null);
    };
    const test = async (which) => {
        setBusy('t' + which);
        try {
            const r = await call('platformKeysTest', { which });
            setRes((x) => ({ ...x, [which]: r }));
        }
        catch (e) {
            setRes((x) => ({ ...x, [which]: { ok: false, message: errorMessage(e) } }));
        }
        setBusy(null);
    };
    return (_jsx(Card, { title: "\u0627\u0644\u0631\u0628\u0637 \u0648\u0627\u0644\u0645\u0641\u0627\u062A\u064A\u062D", subtitle: "\u0628\u062A\u062A\u062D\u0641\u0638 \u0639\u0644\u0649 \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0628\u0633 \u2014 \u0645\u062D\u062F\u0634 \u064A\u0642\u062F\u0631 \u064A\u0634\u0648\u0641\u0647\u0627 \u062D\u062A\u0649 \u0625\u0646\u062A (\u0628\u062A\u0638\u0647\u0631 \u0645\u062A\u062E\u0628\u064A\u0629)", className: "lg:col-span-2", children: _jsxs("div", { className: "grid gap-5 md:grid-cols-2", children: [_jsxs("div", { className: "space-y-2", children: [_jsx("p", { className: "font-bold", children: "\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A (Google Gemini)" }), _jsxs("p", { className: "text-xs text-muted", children: ["\u0627\u0644\u062D\u0627\u0644\u064A: ", info ? (info.gemini.set ? _jsx("b", { dir: "ltr", children: info.gemini.masked }) : _jsx("span", { className: "text-crimson", children: "\u0645\u0634 \u0645\u062A\u062D\u0637" })) : '…'] }), _jsx(Input, { dir: "ltr", type: "password", placeholder: "AIza\u2026 \u0623\u0648 AQ.\u2026", value: gem, onChange: (e) => setGem(e.target.value), autoComplete: "off" }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { size: "sm", loading: busy === 'gemini', disabled: !gem.trim(), onClick: () => save('gemini', { geminiKey: gem.trim() }, () => setGem('')), children: "\u062D\u0641\u0638" }), _jsx(Button, { size: "sm", variant: "secondary", loading: busy === 'tgemini', onClick: () => test('gemini'), children: "\u0627\u062E\u062A\u0628\u0627\u0631" })] }), res.gemini && _jsx(Alert, { tone: res.gemini.ok ? 'ok' : 'error', children: res.gemini.message })] }), _jsxs("div", { className: "space-y-2", children: [_jsx("p", { className: "font-bold", children: "PayPal (\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643\u0627\u062A)" }), _jsxs("p", { className: "text-xs text-muted", children: ["\u0627\u0644\u062D\u0627\u0644\u064A: ", info ? (info.paypal.set ? _jsxs(_Fragment, { children: [_jsx("b", { dir: "ltr", children: info.paypal.clientId }), " \u2014 ", info.paypal.mode === 'live' ? 'حقيقي' : 'تجريبي'] }) : _jsx("span", { className: "text-crimson", children: "\u0645\u0634 \u0645\u062A\u062D\u0637" })) : '…'] }), _jsx(Input, { dir: "ltr", placeholder: "Client ID", value: pid, onChange: (e) => setPid(e.target.value), autoComplete: "off" }), _jsx(Input, { dir: "ltr", type: "password", placeholder: "Secret", value: psec, onChange: (e) => setPsec(e.target.value), autoComplete: "off" }), _jsx("div", { className: "flex gap-2 text-sm", children: ['live', 'sandbox'].map((m) => (_jsx("button", { type: "button", onClick: () => setMode(m), className: cx('rounded-lg border px-3 py-1', mode === m ? 'border-teal bg-teal-soft text-teal' : 'border-line'), children: m === 'live' ? 'حقيقي (Live)' : 'تجريبي (Sandbox)' }, m))) }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { size: "sm", loading: busy === 'paypal', disabled: !(pid.trim() && psec.trim()) && mode === info?.paypal.mode, onClick: () => save('paypal', { paypalClientId: pid.trim() || undefined, paypalSecret: psec.trim() || undefined, paypalMode: mode }, () => { setPid(''); setPsec(''); }), children: "\u062D\u0641\u0638" }), _jsx(Button, { size: "sm", variant: "secondary", loading: busy === 'tpaypal', onClick: () => test('paypal'), children: "\u0627\u062E\u062A\u0628\u0627\u0631" })] }), res.paypal && _jsx(Alert, { tone: res.paypal.ok ? 'ok' : 'error', children: res.paypal.message })] })] }) }));
}
