import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { where, orderBy, limit } from 'firebase/firestore';
import { Home, Zap, ShieldCheck, BookOpen, GraduationCap, Sprout, FileCheck2, UserRound, Bot, ClipboardCheck, LayoutDashboard, Users, Library, Settings2, BarChart3, CalendarCheck, FileSpreadsheet, ScrollText, Moon, Sun, Trophy, Volume2, VolumeX, Search, Bell, LogOut, Menu as MenuIcon, X, Workflow, ListChecks, History, ClipboardList, Award, CalendarRange, Store, } from 'lucide-react';
import { promotionTarget } from '@/lib/promo';
import { useAuth } from '@/lib/auth';
import { usePrefs } from '@/lib/prefs';
import { useCollection } from '@/lib/hooks';
import { call, IS_DEMO } from '@/lib/firebase';
import { fmtDateTime } from '@/lib/format';
import { positionById, roleLabel } from '@shared/roles';
import { cx } from './ui';
import { isPlatformAdmin } from '@shared/platform';
import { trialDaysLeft, planActive } from '@shared/plans';
import { Crown, Lock } from 'lucide-react';
import { SearchPalette } from './SearchPalette';
import { ChatWidget } from './ChatWidget';
/** Managers only: finish the AI setup, trial days left, subscription ended. */
function ManagerBanners() {
    const { restaurant, can } = useAuth();
    const loc = useLocation();
    if (!restaurant || !can('manager') || restaurant.isSaada || loc.pathname === '/setup')
        return null;
    const days = trialDaysLeft(restaurant.plan);
    const ended = restaurant.plan && !planActive(restaurant.plan);
    const box = 'mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-sm no-print';
    return (_jsxs(_Fragment, { children: [ended && _jsxs("div", { className: cx(box, 'border-crimson/40 bg-crimson-soft'), children: [_jsx("span", { className: "font-semibold text-crimson", children: "\u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0627\u0646\u062A\u0647\u0649 \u2014 \u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646 \u0645\u0634 \u0647\u064A\u0642\u062F\u0631\u0648\u0627 \u064A\u062A\u062F\u0631\u0628\u0648\u0627." }), _jsx(NavLink, { to: "/setup", className: "font-bold text-crimson underline", children: "\u062C\u062F\u062F \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643" })] }), !ended && !restaurant.setupDone && _jsxs("div", { className: cx(box, 'border-teal/40 bg-teal-soft'), children: [_jsx("span", { className: "font-semibold text-teal", children: "\u2728 \u062E\u0637\u0648\u0629 \u0648\u0627\u062D\u062F\u0629 \u0628\u0627\u0642\u064A\u0629: \u0627\u0631\u0641\u0639 \u0627\u0644\u0645\u0646\u064A\u0648 \u0648\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u064A\u062C\u0647\u0632 \u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0639\u0644\u0649 \u0645\u0637\u0639\u0645\u0643." }), _jsx(NavLink, { to: "/setup", className: "font-bold text-teal underline", children: "\u062C\u0647\u0651\u0632 \u0645\u0637\u0639\u0645\u064A" })] }), !ended && days !== null && days <= 5 && _jsxs("div", { className: cx(box, 'border-gold/40 bg-gold-soft'), children: [_jsxs("span", { className: "font-semibold text-gold", children: ["\u0641\u0627\u0636\u0644 ", days, " \u064A\u0648\u0645 \u0641\u064A \u0627\u0644\u062A\u062C\u0631\u0628\u0629 \u0627\u0644\u0645\u062C\u0627\u0646\u064A\u0629."] }), _jsx(NavLink, { to: "/setup", className: "font-bold text-gold underline", children: "\u0627\u062E\u062A\u0627\u0631 \u0628\u0627\u0642\u062A\u0643" })] })] }));
}
/** Restaurant logo: Saheb El Saada has its own; every other restaurant gets its initial. */
export function RestaurantMark({ className }) {
    const { restaurant } = useAuth();
    if (!restaurant || restaurant.isSaada)
        return _jsx("img", { src: "/logo.png", alt: "\u0635\u0627\u062D\u0628 \u0627\u0644\u0633\u0639\u0627\u062F\u0629", className: cx('w-auto rounded-md', className) });
    return _jsx("span", { className: cx('grid aspect-square place-items-center rounded-xl bg-gradient-to-br from-teal to-teal-2 text-lg font-black text-white', className), children: restaurant.name.trim().charAt(0) || 'S' });
}
export const NAV = [
    { to: '/', label: 'الرئيسية', icon: _jsx(Home, { className: "size-4" }), min: 'staff', group: 'learn', learnerOnly: true },
    { to: '/menu', label: 'المنيو', icon: _jsx(BookOpen, { className: "size-4" }), min: 'staff', group: 'learn', learnerOnly: true },
    { to: '/academy', label: 'الأكاديمية', icon: _jsx(GraduationCap, { className: "size-4" }), min: 'staff', group: 'learn', learnerOnly: true },
    { to: '/development', label: 'تطويري المستمر', icon: _jsx(Sprout, { className: "size-4" }), min: 'staff', group: 'learn', learnerOnly: true, inMenu: false },
    { to: '/daily', label: 'تدريب النهارده', icon: _jsx(Zap, { className: "size-4" }), min: 'staff', group: 'learn', learnerOnly: true },
    { to: '/daily/history', label: 'سجل تدريبي ومراجعة', icon: _jsx(History, { className: "size-4" }), min: 'staff', group: 'learn', learnerOnly: true },
    { to: '/checklist', label: 'شيك ليست الوردية', icon: _jsx(ClipboardList, { className: "size-4" }), min: 'staff', group: 'learn', learnerOnly: true },
    { to: '/promotion', label: 'امتحان الترقية', icon: _jsx(Award, { className: "size-4" }), min: 'staff', group: 'learn', learnerOnly: true },
    { to: '/exams', label: 'الاختبارات', icon: _jsx(FileCheck2, { className: "size-4" }), min: 'staff', group: 'learn', learnerOnly: true, inMenu: false },
    { to: '/leaderboard', label: 'لوحة الأبطال', icon: _jsx(Trophy, { className: "size-4" }), min: 'supervisor', group: 'team' },
    { to: '/profile', label: 'ملفي', icon: _jsx(UserRound, { className: "size-4" }), min: 'staff', group: 'learn', learnerOnly: true },
    { to: '/ai', label: 'المساعد الذكي', icon: _jsx(Bot, { className: "size-4" }), min: 'manager', group: 'learn' },
    { to: '/weekly', label: 'التقرير الأسبوعي', icon: _jsx(CalendarRange, { className: "size-4" }), min: 'supervisor', group: 'team' },
    { to: '/manager', label: 'لوحة الأداء', icon: _jsx(LayoutDashboard, { className: "size-4" }), min: 'supervisor', group: 'team' },
    { to: '/attendance', label: 'الحضور', icon: _jsx(CalendarCheck, { className: "size-4" }), min: 'supervisor', group: 'team' },
    { to: '/evaluate', label: 'تقييم عملي', icon: _jsx(ClipboardCheck, { className: "size-4" }), min: 'supervisor', group: 'team' },
    { to: '/development/manage', label: 'إدارة التطوير', icon: _jsx(Workflow, { className: "size-4" }), min: 'supervisor', group: 'team' },
    { to: '/exams/review', label: 'مراجعة الاختبارات', icon: _jsx(ListChecks, { className: "size-4" }), min: 'supervisor', group: 'team', inMenu: false },
    { to: '/employees', label: 'الموظفون', icon: _jsx(Users, { className: "size-4" }), min: 'manager', group: 'admin' },
    { to: '/menu/reference', label: 'المنيو والمكونات', icon: _jsx(BookOpen, { className: "size-4" }), min: 'manager', group: 'admin' },
    { to: '/questions', label: 'بنك الأسئلة', icon: _jsx(Library, { className: "size-4" }), min: 'manager', group: 'admin' },
    { to: '/exams/admin', label: 'إدارة الاختبارات', icon: _jsx(FileCheck2, { className: "size-4" }), min: 'manager', group: 'admin', inMenu: false },
    { to: '/kpi', label: 'مؤشرات الأداء KPI', icon: _jsx(BarChart3, { className: "size-4" }), min: 'manager', group: 'admin' },
    { to: '/reports', label: 'التقارير والتصدير', icon: _jsx(FileSpreadsheet, { className: "size-4" }), min: 'manager', group: 'admin' },
    { to: '/audit', label: 'سجل التدقيق', icon: _jsx(ScrollText, { className: "size-4" }), min: 'manager', group: 'admin' },
    { to: '/account', label: 'حسابي والأمان', icon: _jsx(ShieldCheck, { className: "size-4" }), min: 'manager', group: 'admin' },
    { to: '/setup', label: 'مطعمي والاشتراك', icon: _jsx(Store, { className: "size-4" }), min: 'manager', group: 'admin' },
    { to: '/settings', label: 'الإعدادات', icon: _jsx(Settings2, { className: "size-4" }), min: 'manager', group: 'admin' },
];
const SHORT = { '/daily': 'تدريب اليوم', '/kpi': 'KPI', '/attendance': 'الحضور', '/reports': 'التقارير', '/manager': 'لوحة الأداء' };
const GROUPS = { learn: 'التعلم', team: 'الفريق', admin: 'الإدارة' };
const isManagement = (can) => can('manager');
/** Supervisors only upload the daily attendance file — nothing else. */
export const isSupervisorOnly = (can) => can('supervisor') && !can('manager');
/** Pages this role may open (also used by search). */
export const navFor = (can) => isSupervisorOnly(can) ? NAV.filter((n) => n.to === '/attendance') : NAV.filter((n) => can(n.min) && !(n.learnerOnly && isManagement(can)));
function NavList({ onNavigate }) {
    const { can, employee, user } = useAuth();
    const promo = employee;
    const owner = isPlatformAdmin(user?.email);
    const items = navFor(can).filter((n) => n.inMenu !== false);
    const promoLocked = !promotionTarget(promo) && !promo?.promotionReady;
    return (_jsxs("nav", { className: "space-y-4", children: [owner && (_jsxs(NavLink, { to: "/admin", onClick: onNavigate, className: ({ isActive }) => cx('flex items-center gap-2.5 rounded-xl border border-gold/40 px-3 py-2 text-sm font-bold transition-all', isActive ? 'bg-gold-soft text-gold' : 'text-gold hover:bg-gold-soft'), children: [_jsx(Crown, { className: "size-4" }), "\u0644\u0648\u062D\u0629 \u0635\u0627\u062D\u0628 \u0627\u0644\u0645\u0646\u0635\u0629"] })), Object.keys(GROUPS).map((g) => {
                const list = items.filter((i) => i.group === g);
                if (!list.length)
                    return null;
                return (_jsxs("div", { children: [_jsx("p", { className: "px-3 pb-1 text-xs font-bold text-muted", children: (g === 'learn' && isManagement(can) ? 'المساعد' : GROUPS[g]) }), list.map((n) => (_jsxs(NavLink, { to: n.to, end: n.to === '/' || n.to === '/exams' || n.to === '/development' || n.to === '/daily', onClick: onNavigate, className: ({ isActive }) => cx('relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-all duration-200', isActive ? 'bg-gradient-to-l from-teal-soft to-transparent text-teal before:absolute before:inset-y-1.5 before:start-0 before:w-1 before:rounded-full before:bg-teal' : 'text-ink/80 hover:bg-surface-2 hover:ps-4'), children: [n.icon, n.label, n.to === '/promotion' && promoLocked && _jsx(Lock, { className: "ms-auto size-3.5 text-muted", "aria-label": "\u0645\u0642\u0641\u0648\u0644" })] }, n.to)))] }, g));
            })] }));
}
function Notifications() {
    const { user } = useAuth();
    const [open, setOpen] = useState(false);
    const nav = useNavigate();
    const { data } = useCollection(user ? 'notifications' : null, user ? [where('uid', '==', user.uid), orderBy('createdAt', 'desc'), limit(30)] : [], user?.uid ?? 'x');
    const unread = data.filter((n) => !n.read).length;
    return (_jsxs("div", { className: "relative", children: [_jsxs("button", { onClick: () => setOpen((o) => !o), className: "relative rounded-lg p-2 hover:bg-surface-2", "aria-label": "\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A", children: [_jsx(Bell, { className: "size-5" }), unread > 0 && _jsx("span", { className: "absolute -top-0.5 -end-0.5 grid min-w-5 h-5 place-items-center rounded-full bg-crimson px-1 text-[11px] font-bold text-white num", children: unread })] }), open && (_jsxs("div", { className: "absolute end-0 z-50 mt-2 w-[min(92vw,22rem)] rounded-xl border border-line bg-surface shadow-xl", children: [_jsxs("div", { className: "flex items-center justify-between border-b border-line px-4 py-2", children: [_jsx("p", { className: "font-bold", children: "\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062A" }), unread > 0 && _jsx("button", { className: "text-xs text-teal font-semibold", onClick: () => call('markNotificationsRead'), children: "\u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0643\u0644 \u0643\u0645\u0642\u0631\u0648\u0621" })] }), _jsxs("ul", { className: "max-h-96 overflow-y-auto divide-y divide-line", children: [data.length === 0 && _jsx("li", { className: "p-4 text-sm text-muted", children: "\u0644\u0627 \u062A\u0648\u062C\u062F \u0625\u0634\u0639\u0627\u0631\u0627\u062A" }), data.map((n) => (_jsx("li", { children: _jsxs("button", { className: cx('w-full px-4 py-3 text-start hover:bg-surface-2', !n.read && 'bg-teal-soft/40'), onClick: () => { setOpen(false); call('markNotificationsRead', { ids: [n.id] }); nav(n.link || '/'); }, children: [_jsx("p", { className: "text-sm font-semibold", children: n.titleAr }), _jsx("p", { className: "text-xs text-muted", children: n.bodyAr }), _jsx("p", { className: "mt-1 text-[11px] text-muted", children: fmtDateTime(n.createdAt) })] }) }, n.id)))] })] }))] }));
}
const DEMO_BUTTONS = [['gm', 'الإدارة العليا'], ['generalManager', 'المدير العام'], ['attendance', 'المشرف (حضور بس)'], ['supervisor', 'سوبرفايزر'], ['captain', 'كابتن'], ['headBarista', 'هيد باريستا'], ['waiter', 'ويتر'], ['barista', 'باريستا'], ['bartender', 'بارتندر'], ['chef', 'شيف'], ['housekeeping', 'هاوس كيبنج'], ['steward', 'ستيورد']];
function DemoBanner() {
    const nav = useNavigate();
    const { employee, role } = useAuth();
    const sw = async (k) => { const m = await import('@/demo/auth'); await m.demoSwitchUser(k); nav('/'); };
    const [emails, setEmails] = useState({});
    useEffect(() => { import('@/demo/store').then((m) => setEmails(Object.fromEntries(Object.entries(m.DEMO_USERS).map(([k, v]) => [k, v.email])))); }, []);
    const active = (k) => (k === 'gm' ? role === 'gm' : !!employee?.email && emails[k] === employee.email);
    return (_jsxs("div", { className: "no-print flex flex-wrap items-center justify-center gap-1.5 bg-[#9e2228] px-3 py-1.5 text-xs text-white", children: [_jsx("span", { className: "font-bold", children: "\u0646\u0633\u062E\u0629 \u062A\u062C\u0631\u064A\u0628\u064A\u0629 \u0644\u0644\u0639\u0631\u0636 \u2014 \u0628\u064A\u0627\u0646\u0627\u062A \u0648\u0647\u0645\u064A\u0629 \u0648\u0645\u062D\u062F\u0634 \u0628\u064A\u062A\u062D\u0641\u0638" }), _jsx("span", { className: "opacity-80", children: "\u062C\u0631\u0651\u0628 \u0643\u0640:" }), DEMO_BUTTONS.map(([k, label]) => _jsx("button", { onClick: () => sw(k), className: cx('rounded-full px-3 py-0.5 font-bold', active(k) ? 'bg-white text-[#9e2228]' : 'bg-white/20'), children: label }, k))] }));
}
export function Layout() {
    const { employee, role, user, signOut, can, restaurant } = useAuth();
    const { dark, toggleDark, sound, toggleSound } = usePrefs();
    const [drawer, setDrawer] = useState(false);
    const [search, setSearch] = useState(false);
    const loc = useLocation();
    useEffect(() => setDrawer(false), [loc.pathname]);
    useEffect(() => {
        const h = (e) => { if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K' || e.key === 'ن')) {
            e.preventDefault();
            setSearch(true);
        } };
        window.addEventListener('keydown', h);
        return () => window.removeEventListener('keydown', h);
    }, []);
    const bottom = useMemo(() => {
        const want = isManagement(can) ? ['/manager', '/kpi', '/attendance', '/reports', '/employees'] : isSupervisorOnly(can) ? ['/attendance'] : ['/', '/menu', '/daily', '/academy', '/profile'];
        return want.map((t) => navFor(can).find((n) => n.to === t)).filter((n) => !!n);
    }, [can]);
    return (_jsxs("div", { className: "min-h-dvh", children: [_jsx("div", { className: "ambient", "aria-hidden": true }), IS_DEMO && _jsx(DemoBanner, {}), _jsx("header", { className: "sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur no-print", children: _jsxs("div", { className: "mx-auto flex h-16 max-w-[1500px] items-center gap-2 px-3 sm:px-4", children: [_jsx("button", { className: "lg:hidden rounded-lg p-2 hover:bg-surface-2", onClick: () => setDrawer(true), "aria-label": "\u0627\u0644\u0642\u0627\u0626\u0645\u0629", children: _jsx(MenuIcon, { className: "size-5" }) }), _jsxs(NavLink, { to: "/", className: "flex items-center gap-2", children: [_jsx(RestaurantMark, { className: "h-9" }), _jsxs("span", { className: "hidden sm:block leading-tight", children: [_jsx("span", { className: "block max-w-56 truncate font-display text-lg font-bold text-teal", children: restaurant?.isSaada ? 'صاحب السعادة' : restaurant?.name ?? '' }), _jsx("span", { className: "block text-[11px] text-muted", children: "\u0646\u0638\u0627\u0645 \u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0648\u0627\u0644\u0623\u062F\u0627\u0621 \u00B7 Servio" })] })] }), _jsxs("button", { onClick: () => setSearch(true), className: "ms-auto sm:ms-4 flex h-10 items-center gap-2 rounded-lg border border-line bg-canvas px-3 text-sm text-muted hover:border-teal sm:w-72", children: [_jsx(Search, { className: "size-4" }), _jsx("span", { className: "hidden sm:inline", children: "\u0627\u0628\u062D\u062B \u0641\u064A \u0627\u0644\u0645\u0646\u064A\u0648 \u0648\u0627\u0644\u0635\u0641\u062D\u0627\u062A\u2026" }), _jsx("kbd", { className: "ms-auto hidden sm:inline rounded border border-line px-1.5 text-[11px] num", children: "Ctrl K" })] }), _jsxs("div", { className: "flex items-center gap-1 sm:ms-auto", children: [_jsx("button", { onClick: toggleSound, className: "rounded-lg p-2 hover:bg-surface-2", "aria-label": sound ? 'كتم الأصوات' : 'تشغيل الأصوات', children: sound ? _jsx(Volume2, { className: "size-5" }) : _jsx(VolumeX, { className: "size-5" }) }), _jsx("button", { onClick: toggleDark, className: "rounded-lg p-2 hover:bg-surface-2", "aria-label": "\u062A\u0628\u062F\u064A\u0644 \u0627\u0644\u0645\u0638\u0647\u0631", children: dark ? _jsx(Sun, { className: "size-5" }) : _jsx(Moon, { className: "size-5" }) }), _jsx(Notifications, {}), _jsxs(Link, { to: "/account", title: "\u062D\u0633\u0627\u0628\u064A", className: "hidden md:flex items-center gap-2 border-s border-line ps-3 ms-1 rounded-lg hover:bg-surface-2", children: [user?.photoURL ? _jsx("img", { src: user.photoURL, alt: "", className: "size-8 rounded-full", referrerPolicy: "no-referrer" }) : _jsx("div", { className: "size-8 rounded-full bg-teal-soft" }), _jsxs("div", { className: "leading-tight", children: [_jsx("p", { className: "text-sm font-semibold max-w-40 truncate", children: employee?.fullName ?? user?.displayName }), _jsxs("p", { className: "text-[11px] text-muted", children: [roleLabel(role, true), " \u00B7 ", positionById(employee?.positionId)?.titleAr ?? ''] })] })] }), _jsx("button", { onClick: signOut, className: "rounded-lg p-2 hover:bg-surface-2", "aria-label": "\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062E\u0631\u0648\u062C", children: _jsx(LogOut, { className: "size-5" }) })] })] }) }), _jsxs("div", { className: "mx-auto flex max-w-[1500px]", children: [_jsx("aside", { className: "sticky top-16 hidden h-[calc(100dvh-4rem)] w-60 shrink-0 overflow-y-auto border-e border-line p-3 lg:block no-print", children: _jsx(NavList, {}) }), _jsxs("main", { className: "min-w-0 flex-1 px-3 py-5 pb-24 sm:px-6 lg:pb-8", children: [_jsx(ManagerBanners, {}), _jsx("div", { className: "page-enter", children: _jsx(Outlet, {}) }, loc.pathname), _jsxs("footer", { className: "mt-10 border-t border-line pt-4 text-center text-xs text-muted no-print", children: [restaurant?.isSaada ? 'صاحب السعادة – مسرح ومطعم' : restaurant?.name, " \u00B7 \u0646\u0638\u0627\u0645 \u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0648\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0623\u062F\u0627\u0621 \u00B7 ", _jsx("span", { className: "font-semibold", dir: "ltr", children: "Servio" })] })] })] }), _jsx("nav", { className: "fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/90 backdrop-blur-md lg:hidden no-print", style: { paddingBottom: 'env(safe-area-inset-bottom)' }, children: bottom.map((n) => (_jsx(NavLink, { to: n.to, end: n.to === '/' || n.to === '/daily', className: ({ isActive }) => cx('press flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition-colors', isActive ? 'text-teal' : 'text-muted'), children: ({ isActive }) => (_jsxs(_Fragment, { children: [_jsx("span", { className: cx('grid h-7 w-12 place-items-center rounded-full transition-all duration-300', isActive && 'bg-teal-soft scale-110'), children: n.icon }), _jsx("span", { className: "truncate max-w-full px-1", children: SHORT[n.to] ?? n.label })] })) }, n.to))) }), drawer && (_jsx("div", { className: "fixed inset-0 z-50 bg-black/40 lg:hidden", onClick: () => setDrawer(false), children: _jsxs("aside", { className: "h-full w-72 max-w-[85vw] overflow-y-auto bg-surface p-3", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "mb-3 flex items-center justify-between", children: [_jsx(RestaurantMark, { className: "h-9" }), _jsx("button", { onClick: () => setDrawer(false), className: "rounded-lg p-2 hover:bg-surface-2", "aria-label": "\u0625\u063A\u0644\u0627\u0642", children: _jsx(X, { className: "size-5" }) })] }), _jsxs(Link, { to: "/account", onClick: () => setDrawer(false), className: "mb-3 block rounded-lg px-3 py-1 text-sm hover:bg-surface-2", children: [_jsx("span", { className: "font-semibold", children: employee?.fullName }), _jsx("br", {}), _jsxs("span", { className: "text-xs text-muted", children: [roleLabel(role, true), " \u00B7 \u062D\u0633\u0627\u0628\u064A"] })] }), _jsx(NavList, { onNavigate: () => setDrawer(false) })] }) })), search && _jsx(SearchPalette, { onClose: () => setSearch(false) }), loc.pathname !== '/ai' && !isSupervisorOnly(can) && _jsx(ChatWidget, {})] }));
}
