import { PushPrompt } from './PushPrompt';
import { useContentVersion } from '@/lib/tenantMenu';
import { MoodToggle } from './MoodToggle';
import { BranchBar, BranchContentSync } from '@/lib/branch';
import { LogoImg, useBrand } from '@/lib/brand';
import { brandOf } from '@shared/brand';
import { ErrorBoundary } from './ErrorBoundary';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { where, orderBy, limit } from 'firebase/firestore';
import {
  Wallet, CalendarClock,
  Home, Zap, ShieldCheck, BookOpen, GraduationCap, Sprout, FileCheck2, UserRound, Bot, ClipboardCheck, LayoutDashboard, Users, Library, Settings2,
  BarChart3, CalendarCheck, FileSpreadsheet, ScrollText, Trophy, Volume2, VolumeX, Search, Bell, LogOut, Menu as MenuIcon, X, Workflow, ListChecks,
  History, ClipboardList, Award, CalendarRange,
  Store,
} from 'lucide-react';
import { promotionTarget } from '@/lib/promo';
import { useAuth } from '@/lib/auth';
import { usePrefs } from '@/lib/prefs';
import { useCollection } from '@/lib/hooks';
import { call, IS_DEMO } from '@/lib/firebase';
import { fmtDateTime } from '@/lib/format';
import { positionById, roleLabel, isTrainingOnly, isSaadaRules, PENALTY_POSITIONS, type AccessRole } from '@shared/roles';
import { cx } from './ui';
import { isPlatformAdmin } from '@shared/platform';
import { trialDaysLeft, planActive, GRACE_DAYS, hasPro, proFeatureOfPath, PRO_FEATURES } from '@shared/plans';
import { useNavExtra } from '@/lib/duties';
import { Lightbulb, Crown, Lock, Palette, Pencil, ChevronDown, UserPlus, Target, MessageCircle, Brain, Grid3x3, LineChart, BellRing, Gavel, HandCoins, CalendarDays, Star, Layers } from 'lucide-react';
import { DEFAULT_PAY } from '@shared/pay';
import { ChatWidget, openChat } from './ChatLauncher';
import { SupportCard } from './SupportCard';
import { FeatureOff, PlatformAnnouncement } from './PlatformAnnouncement';
import { featureOfPath } from '@shared/platformConfig';
import { hasMenuToLearn } from '@shared/positionFocus';
import { LIVE_DEMO_ACCOUNTS } from '@shared/liveDemo';
import { saveLastLogin } from '@/lib/lastLogin';
import { applyStyle, useUiChoice } from '@/lib/uiStyle';
import { effectiveStyle } from '@shared/uiStyle';
import { StylePicker } from './StylePicker';
const SearchPalette = lazy(() => import('./SearchPalette').then((m) => ({ default: m.SearchPalette })));

/**
 * learnerOnly: training pages — hidden for management (GM / restaurant manager), who follow up instead of studying.
 * inMenu false: reachable (home tiles, profile, search) but kept out of the side menu so staff only see the basics.
 */
interface NavItem { to: string; label: string; icon: ReactNode; min: AccessRole; group: 'learn' | 'more' | 'team' | 'admin'; learnerOnly?: true; inMenu?: false; /** Extra rule on the employee's position. */ only?: (pos: string | undefined, can: (r: AccessRole) => boolean, x: NavExtra) => boolean }
export interface NavExtra { /** Features the platform owner switched off. */ off?: string[]; duties?: string[]; uploadAttendance?: boolean; viewAttendance?: boolean; rid?: string | null; payVisible?: string[]; managesSection?: string | null; uploadsSection?: boolean; /** The restaurant works without the KPI (restaurant profile). */ noKpi?: boolean; /** Manager tied to one branch: restaurant-wide pages are hidden. */ branchManager?: boolean }
const hasD = (x: NavExtra, d: string) => !!x.duties?.includes(d);
/** Managers only: finish the AI setup, trial days left, subscription ended. */
function ManagerBanners() {
  const { restaurant, can } = useAuth();
  const loc = useLocation();
  if (!restaurant || !can('manager') || restaurant.isSaada || loc.pathname === '/setup') return null;
  const days = trialDaysLeft(restaurant.plan);
  const ended = restaurant.plan && !planActive(restaurant.plan);
  // after the trial ends the site keeps working for GRACE_DAYS, then closes
  const graceLeft = Math.max(1, Math.ceil(((restaurant.plan?.trialEndsAtMs ?? 0) + GRACE_DAYS * 86400000 - Date.now()) / 86400000));
  const box = 'mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-sm no-print';
  return (
    <>
      {ended && <div className={cx(box, 'border-crimson/40 bg-crimson-soft')}><span className="font-semibold text-crimson">الاشتراك انتهى — الموظفين مش هيقدروا يتدربوا.</span><NavLink to="/setup" className="font-bold text-crimson underline">جدد الاشتراك</NavLink></div>}
      {!ended && !restaurant.setupDone && <div className={cx(box, 'border-teal/40 bg-teal-soft')}><span className="font-semibold text-teal">✨ خطوة واحدة باقية: ارفع المنيو والذكاء الاصطناعي يجهز التدريب على مطعمك.</span><NavLink to="/setup" className="font-bold text-teal underline">جهّز مطعمي</NavLink></div>}
      {!ended && days === 0 && <div className={cx(box, 'border-crimson/40 bg-crimson-soft')}><span className="font-semibold text-crimson">⛔ التجربة المجانية خلصت — الموقع هيقفل خلال {graceLeft} {graceLeft === 1 ? 'يوم' : 'أيام'} وفريقك هيقف تدريب. اختار باقتك عشان الشغل ميقفش.</span><NavLink to="/setup" className="rounded-xl bg-crimson px-3 py-1.5 font-bold text-white">اختار باقتك دلوقتي</NavLink></div>}
      {!ended && days !== null && days > 0 && days <= 5 && <div className={cx(box, 'border-gold/40 bg-gold-soft')}><span className="font-semibold text-gold">فاضل {days} يوم في التجربة المجانية.</span><NavLink to="/setup" className="font-bold text-gold underline">اختار باقتك</NavLink></div>}
    </>
  );
}

/** The logo of the place on screen: a branch's own if it has one, else the restaurant's (Saheb El Saada's is built in; no logo = the initial). */
export function RestaurantMark({ className, on = 'page' }: { className?: string; on?: 'page' | 'header' | 'paper' }) {
  const { restaurant } = useAuth();
  const brand = useBrand();
  if (brand.loading || !restaurant) return <span className={cx('inline-block aspect-square', className)} aria-hidden />;
  if (brand.own) return <LogoImg logo={brand.logo!} tone={brand.tone} name={brand.name} on={on} className={cx('w-auto max-w-[160px] rounded-md', className)} />;
  if (restaurant.isSaada) return <img src="/brand/saada-logo.webp" alt="صاحب السعادة" width={420} height={144} className={cx('w-auto', className)} />;
  if (brand.logo) return <LogoImg logo={brand.logo} tone={brand.tone} name={brand.name} on={on} className={cx('w-auto max-w-[160px] rounded-md', className)} />;
  return <span className={cx('grid aspect-square place-items-center rounded-xl bg-gradient-to-br from-teal to-teal-2 text-lg font-black text-white', className)}>{restaurant.name.trim().charAt(0) || 'S'}</span>;
}

export const NAV: NavItem[] = [
  { to: '/', label: 'الرئيسية', icon: <Home className="size-4" />, min: 'staff', group: 'learn', learnerOnly: true },
  { to: '/menu', label: 'المنيو', icon: <BookOpen className="size-4" />, min: 'staff', group: 'learn', learnerOnly: true, only: (p, can) => hasMenuToLearn(p, can('supervisor')) },
  { to: '/section/training', label: 'التدريبات', icon: <Zap className="size-4" />, min: 'staff', group: 'learn', learnerOnly: true, only: (_p, can) => !can('supervisor') },
  { to: '/section/tests', label: 'الاختبارات', icon: <FileCheck2 className="size-4" />, min: 'staff', group: 'learn', learnerOnly: true, only: (_p, can) => !can('supervisor') },
  { to: '/academy', label: 'الأكاديمية', icon: <GraduationCap className="size-4" />, min: 'staff', group: 'learn', learnerOnly: true },
  { to: '/development', label: 'تطويري المستمر', icon: <Sprout className="size-4" />, min: 'staff', group: 'learn', learnerOnly: true, inMenu: false },
  { to: '/daily', label: 'تدريب النهارده', icon: <Zap className="size-4" />, min: 'staff', group: 'learn', learnerOnly: true },
  { to: '/skills', label: 'مهاراتي', icon: <Brain className="size-4" />, min: 'staff', group: 'learn', learnerOnly: true },
  { to: '/mission', label: 'مهمة الأسبوع', icon: <Target className="size-4" />, min: 'staff', group: 'learn', learnerOnly: true },
  { to: '/daily/history', label: 'سجل تدريبي ومراجعة', icon: <History className="size-4" />, min: 'staff', group: 'more', learnerOnly: true },
  { to: '/checklist', label: 'شيك ليست الوردية', icon: <ClipboardList className="size-4" />, min: 'staff', group: 'more', learnerOnly: true },
  { to: '/certificates', label: 'شهاداتي', icon: <Award className="size-4" />, min: 'staff', group: 'more', learnerOnly: true },
  { to: '/promotion', label: 'امتحان الترقية', icon: <Award className="size-4" />, min: 'staff', group: 'more', learnerOnly: true },
  { to: '/exams', label: 'الاختبارات', icon: <FileCheck2 className="size-4" />, min: 'staff', group: 'learn', learnerOnly: true, inMenu: false },
  { to: '/pay', label: 'فلوسي', icon: <Wallet className="size-4" />, min: 'staff', group: 'learn', learnerOnly: true, only: (pos, can, x) => { const v = x.payVisible ?? DEFAULT_PAY.visiblePositions; return can('supervisor') || !v.length || (!!pos && v.includes(pos)) || (isSaadaRules(x.rid) && !isTrainingOnly(pos, x.rid)); } },
  { to: '/my-section', label: 'قسمي', icon: <Users className="size-4" />, min: 'staff', group: 'team', only: (_p, can, x) => !can('manager') && !!x.managesSection },
  { to: '/daily-rating', label: 'التقييم اليومي', icon: <Star className="size-4" />, min: 'staff', group: 'team', only: (pos, can, x) => can('supervisor') || pos === 'supervisor' || x.managesSection === 'floor' },
  { to: '/off-schedule', label: 'جدول الإجازات', icon: <CalendarDays className="size-4" />, min: 'staff', group: 'more', only: (_p, can, x) => hasD(x, 'off_schedule') || can('gm') || !!x.uploadsSection },
  { to: '/advances', label: 'ورقة السلف', icon: <HandCoins className="size-4" />, min: 'staff', group: 'more', only: (pos, can, x) => (pos === 'control' && (can('manager') || !x.managesSection)) || hasD(x, 'advances') || can('gm') },
  { to: '/requests', label: 'الشيفتات والطلبات', icon: <CalendarClock className="size-4" />, min: 'staff', group: 'more', learnerOnly: true },
  { to: '/leaderboard', label: 'لوحة الأبطال', icon: <Trophy className="size-4" />, min: 'supervisor', group: 'team' },
  { to: '/profile', label: 'ملفي', icon: <UserRound className="size-4" />, min: 'staff', group: 'learn', learnerOnly: true },
  { to: '/ai', label: 'المساعد الذكي', icon: <Bot className="size-4" />, min: 'manager', group: 'learn' },
  { to: '/team-skills', label: 'مهارات الفريق', icon: <Grid3x3 className="size-4" />, min: 'supervisor', group: 'team' },
  { to: '/weekly', label: 'التقرير الأسبوعي', icon: <CalendarRange className="size-4" />, min: 'supervisor', group: 'team' },
  { to: '/manager', label: 'لوحة الأداء', icon: <LayoutDashboard className="size-4" />, min: 'supervisor', group: 'team' },
  { to: '/attendance', label: 'الحضور', icon: <CalendarCheck className="size-4" />, min: 'staff', group: 'team', only: (_p, can, x) => can('manager') || !!x.uploadAttendance || !!x.viewAttendance },
  { to: '/requests/manage', label: 'طلبات الأجازة والتبديل', icon: <CalendarClock className="size-4" />, min: 'manager', group: 'team' },
  { to: '/evaluate', label: 'تقييم عملي', icon: <ClipboardCheck className="size-4" />, min: 'supervisor', group: 'team' },
  { to: '/development/manage', label: 'إدارة التطوير', icon: <Workflow className="size-4" />, min: 'supervisor', group: 'team' },
  { to: '/exams/review', label: 'مراجعة الاختبارات', icon: <ListChecks className="size-4" />, min: 'supervisor', group: 'team', inMenu: false },
  { to: '/sections', label: 'الأقسام والتشييك', icon: <Layers className="size-4" />, min: 'manager', group: 'admin' },
  { to: '/employees', label: 'الموظفون', icon: <Users className="size-4" />, min: 'manager', group: 'admin' },
  { to: '/hiring', label: 'التوظيف (امتحان + إنترفيو)', icon: <UserPlus className="size-4" />, min: 'manager', group: 'admin' },
  { to: '/certificates/preview', label: 'شكل الشهادات', icon: <Award className="size-4" />, min: 'manager', group: 'admin' },
  { to: '/menu/reference', label: 'المنيو والمكونات', icon: <BookOpen className="size-4" />, min: 'manager', group: 'admin' },
  { to: '/questions', label: 'بنك الأسئلة', icon: <Library className="size-4" />, min: 'manager', group: 'admin' },
  { to: '/exams/admin', label: 'إدارة الاختبارات', icon: <FileCheck2 className="size-4" />, min: 'manager', group: 'admin', inMenu: false },
  { to: '/impact', label: 'أثر التدريب على التشغيل', icon: <LineChart className="size-4" />, min: 'manager', group: 'admin' },
  { to: '/kpi', label: 'مؤشرات الأداء KPI', icon: <BarChart3 className="size-4" />, min: 'manager', group: 'admin' },

  { to: '/payroll', label: 'المرتبات', icon: <Wallet className="size-4" />, min: 'manager', group: 'admin' },
  { to: '/penalties', label: 'الجزاءات والخصومات', icon: <Gavel className="size-4" />, min: 'staff', group: 'admin', only: (pos, can, x) => can('manager') || hasD(x, 'penalties') || !!x.managesSection || can('supervisor') || (!!pos && PENALTY_POSITIONS.includes(pos)) },
  { to: '/reports', label: 'التقارير والتصدير', icon: <FileSpreadsheet className="size-4" />, min: 'manager', group: 'admin' },
  { to: '/audit', label: 'سجل التدقيق', icon: <ScrollText className="size-4" />, min: 'manager', group: 'admin' },
  { to: '/account', label: 'حسابي والأمان', icon: <ShieldCheck className="size-4" />, min: 'manager', group: 'admin' },
  { to: '/setup', label: 'مطعمي والاشتراك', icon: <Store className="size-4" />, min: 'manager', group: 'admin' },
  { to: '/settings', label: 'الإعدادات', icon: <Settings2 className="size-4" />, min: 'manager', group: 'admin' },
  { to: '/feedback', label: 'اقتراحاتك لـ IVRA', icon: <Lightbulb className="size-4" />, min: 'staff', group: 'more' },
];
const SHORT: Record<string, string> = { '/daily': 'تدريب اليوم', '/kpi': 'KPI', '/attendance': 'الحضور', '/reports': 'التقارير', '/manager': 'لوحة الأداء', '/hiring': 'التوظيف', '/certificates/preview': 'الشهادات', '/daily-rating': 'التقييم', '/my-section': 'قسمي', '/sections': 'الأقسام', '/off-schedule': 'الإجازات', '/advances': 'السلف', '/penalties': 'الجزاءات', '/team-skills': 'المهارات', '/requests': 'الطلبات', '/requests/manage': 'طلبات الفريق', '/daily/history': 'سجلي', '/menu/reference': 'المنيو', '/payroll': 'المرتبات' };
const GROUPS = { learn: 'التعلم', more: 'المزيد', team: 'الفريق', admin: 'الإدارة' };
const isManagement = (can: (r: AccessRole) => boolean) => can('manager');
/** Supervisors only upload the daily attendance file — nothing else. */
export const isSupervisorOnly = (can: (r: AccessRole) => boolean) => can('supervisor') && !can('manager');
/** Pages this role may open (also used by search). */
export const navFor = (can: (r: AccessRole) => boolean, pos?: string, x: NavExtra = {}) =>
  (isSupervisorOnly(can) ? NAV.filter((n) => ['/daily-rating', '/my-section', '/attendance', '/off-schedule', '/advances', '/penalties', '/team-skills', '/requests', '/pay', '/profile', '/feedback'].includes(n.to)) : NAV.filter((n) => can(n.min) && !(n.learnerOnly && isManagement(can))))
    .filter((n) => !n.only || n.only(pos, can, x))
    // Kitchen: training only (no attendance, pay, KPI, requests…).
    .filter((n) => can('supervisor') || !isTrainingOnly(pos, x.rid) || TRAINING_ONLY_PAGES.includes(n.to) || (!!x.uploadsSection && n.to === '/off-schedule'))
    .filter((n) => { const f = featureOfPath(n.to); return !f || !x.off?.includes(f); })
    .filter((n) => !(x.noKpi && n.to === '/kpi'))
    .filter((n) => !(x.branchManager && ['/settings', '/audit', '/setup', '/account', '/devices'].includes(n.to)));
export const TRAINING_ONLY_PAGES = ['/', '/menu', '/academy', '/development', '/daily', '/skills', '/mission', '/daily/history', '/exams', '/section', '/section/training', '/section/tests', '/profile', '/feedback'];

/** Pages that show the shortcuts row at the top. */
const QUICK_ON = ['/', '/manager', '/daily-rating'];
const DEFAULT_PINS = {
  manager: ['/hiring', '/employees', '/attendance', '/payroll', '/penalties', '/requests/manage', '/kpi', '/certificates/preview'],
  supervisor: ['/daily-rating', '/attendance', '/team-skills', '/off-schedule', '/requests', '/pay'],
  staff: ['/daily', '/menu', '/pay', '/requests', '/off-schedule', '/certificates', '/profile', '/promotion'],
};
const pinKey = () => `quickPins:${location.host}`;
const PIN_EVENT = 'quickpins';
/** The user's own shortcuts (this browser); null = role defaults. */
function usePins(): [string[] | null, (v: string[] | null) => void] {
  const read = () => { try { const v = localStorage.getItem(pinKey()); return v ? (JSON.parse(v) as string[]) : null; } catch { return null; } };
  const [pins, setPins] = useState<string[] | null>(read);
  useEffect(() => { const h = () => setPins(read()); window.addEventListener(PIN_EVENT, h); return () => window.removeEventListener(PIN_EVENT, h); }, []);
  const save = (v: string[] | null) => { try { if (v) localStorage.setItem(pinKey(), JSON.stringify(v)); else localStorage.removeItem(pinKey()); } catch { /* private mode */ } window.dispatchEvent(new Event(PIN_EVENT)); };
  return [pins, save];
}

const pinned = (can: (r: AccessRole) => boolean, all: NavItem[], pins: string[] | null) => {
  const defaults = isManagement(can) ? DEFAULT_PINS.manager : isSupervisorOnly(can) ? DEFAULT_PINS.supervisor : DEFAULT_PINS.staff;
  return (pins ?? defaults).map((t) => all.find((n) => n.to === t)).filter((n): n is NavItem => !!n);
};
/**
 * Management menu, grouped by what the manager is doing (not by page type), so the list stays short.
 * Every page stays reachable: anything not listed here falls into the last section.
 */
const MGMT_TOP = ['/manager', '/ai'];
const MGMT_SECTIONS: { id: string; label: string; pages: string[] }[] = [
  { id: 'people', label: 'الموظفين والتوظيف', pages: ['/employees', '/hiring', '/requests/manage', '/off-schedule'] },
  { id: 'money', label: 'الحضور والمرتبات', pages: ['/attendance', '/payroll', '/penalties', '/advances'] },
  { id: 'perf', label: 'التقييم والأداء', pages: ['/daily-rating', '/evaluate', '/kpi', '/weekly', '/leaderboard', '/team-skills', '/development/manage', '/impact'] },
  { id: 'content', label: 'المنيو والتدريب', pages: ['/menu/reference', '/questions', '/certificates/preview'] },
  { id: 'settings', label: 'التقارير والإعدادات', pages: ['/reports', '/setup', '/settings', '/account', '/audit'] },
];
type Section = { id: string; label: string; list: NavItem[] };
function sectionsFor(items: NavItem[], mgmt: boolean, label: (g: keyof typeof GROUPS) => string): { top: NavItem[]; sections: Section[] } {
  if (!mgmt) return { top: [], sections: (Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((g) => ({ id: g, label: label(g), list: items.filter((i) => i.group === g) })) };
  const by = new Map(items.map((n) => [n.to, n]));
  const top = MGMT_TOP.map((t) => by.get(t)).filter((n): n is NavItem => !!n);
  const used = new Set([...MGMT_TOP, ...MGMT_SECTIONS.flatMap((x) => x.pages)]);
  const sections = MGMT_SECTIONS.map((x) => ({ id: x.id, label: x.label, list: x.pages.map((t) => by.get(t)).filter((n): n is NavItem => !!n) }));
  sections[sections.length - 1].list.push(...items.filter((n) => !used.has(n.to)));
  return { top, sections };
}
const OPEN_KEY = 'navOpenSection';
const readOpen = (): string | null => { try { return localStorage.getItem(OPEN_KEY); } catch { return null; } };

/** One-tap shortcuts row (staff and managers), editable: the same pins feed the phone's bottom bar. */
function QuickBar() {
  const { can, employee } = useAuth();
  const navX = useNavExtra();
  const [pins, setPins] = usePins();
  const [edit, setEdit] = useState(false);
  const all = navFor(can, employee?.positionId, navX);
  const chosen = pinned(can, all, pins);
  const toggle = (to: string) => { const cur = chosen.map((n) => n.to); setPins(cur.includes(to) ? cur.filter((t) => t !== to) : [...cur, to].slice(0, 10)); };
  return (
    <section className="mb-4 no-print" aria-label="اختصارات">
      <div className="mb-1.5 flex items-center justify-between">
        <h2 className="text-xs font-bold text-muted">⚡ وصول سريع</h2>
        <button onClick={() => setEdit((e) => !e)} className="flex items-center gap-1 text-xs font-bold text-teal"><Pencil className="size-3" />{edit ? 'خلصت' : 'عدّل اختصاراتي'}</button>
      </div>
      {!edit ? (
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {chosen.map((n) => (
            <Link key={n.to} to={n.to} className="press glass flex min-w-[5.5rem] shrink-0 flex-col items-center gap-1 rounded-2xl px-2 py-2.5 text-center text-[11px] font-bold hover:border-teal">
              <span className="grid size-8 place-items-center rounded-xl bg-teal-soft text-teal">{n.icon}</span>
              <span className="line-clamp-1">{SHORT[n.to] ?? n.label}</span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="glass rounded-2xl p-3">
          <p className="mb-2 text-xs text-muted">اختار الصفحات اللي بتفتحها كتير (لحد 10). أول 4 بيظهروا كمان في الشريط اللي تحت على الموبايل.</p>
          <div className="flex flex-wrap gap-1.5">
            {all.map((n) => { const on = chosen.some((c) => c.to === n.to); return (
              <button key={n.to} onClick={() => toggle(n.to)} className={cx('flex items-center gap-1 rounded-xl border px-2 py-1 text-xs font-semibold', on ? 'border-teal bg-teal text-white' : 'border-line')}>{n.icon}{SHORT[n.to] ?? n.label}</button>
            ); })}
          </div>
          <button onClick={() => setPins(null)} className="mt-2 text-xs text-muted underline">رجّع الاختصارات الأصلية</button>
        </div>
      )}
    </section>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { can, employee, user, restaurant } = useAuth();
  const navX = useNavExtra();
  const loc = useLocation();
  const [pins] = usePins();
  const [openG, setOpenG] = useState<string | null>(readOpen);
  const promo = employee;
  const owner = isPlatformAdmin(user?.email);
  const all = navFor(can, employee?.positionId, navX);
  const items = all.filter((n) => n.inMenu !== false);
  const mine = pinned(can, all, pins);
  const promoLocked = !promotionTarget(promo) && !promo?.promotionReady;
  const proLocked = !hasPro(restaurant?.plan, !!restaurant?.isSaada);
  const isHere = (to: string) => (to === '/' ? loc.pathname === '/' : loc.pathname === to || loc.pathname.startsWith(to + '/'));
  // one section open at a time, so the menu never turns into a long wall of links
  const toggle = (g: string, open: boolean) => { const v = open ? '' : g; setOpenG(v); try { localStorage.setItem(OPEN_KEY, v); } catch { /* ignore */ } };
  const link = (n: NavItem) => (
    <NavLink key={n.to} to={n.to} end={n.to === '/' || n.to === '/exams' || n.to === '/development' || n.to === '/daily'} onClick={onNavigate}
      className={({ isActive }) => cx('relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-all duration-200', isActive ? 'bg-gradient-to-l from-teal-soft to-transparent text-teal before:absolute before:inset-y-1.5 before:start-0 before:w-1 before:rounded-full before:bg-teal' : 'text-ink/80 hover:bg-surface-2 hover:ps-4')}>
      {n.icon}{n.label}{n.to === '/promotion' && promoLocked && <Lock className="ms-auto size-3.5 text-muted" aria-label="مقفول" />}{proLocked && proFeatureOfPath(n.to) && <span className="ms-auto inline-flex items-center gap-0.5 rounded-full bg-gold-soft px-1.5 py-0.5 text-[10px] font-bold text-gold"><Lock className="size-3" />احترافية</span>}
    </NavLink>
  );
  const label = (g: keyof typeof GROUPS) => GROUPS[g];
  const { top, sections } = sectionsFor(items, isManagement(can), label);
  const all2: Section[] = [...(mine.length ? [{ id: 'pins', label: '⚡ اختصاراتي', list: mine }] : []), ...sections.filter((x) => x.list.length)];
  // the section holding the current page opens by itself; otherwise the last one he opened
  const here = sections.find((x) => x.list.some((n) => isHere(n.to)))?.id ?? null;
  useEffect(() => { if (here) setOpenG(here); }, [here, loc.pathname]);
  const openId = openG || null;
  return (
    <nav className="space-y-3">
      {owner && (
        <NavLink to="/admin" onClick={onNavigate} className={({ isActive }) => cx('flex items-center gap-2.5 rounded-xl border border-gold/40 px-3 py-2 text-sm font-bold transition-all', isActive ? 'bg-gold-soft text-gold' : 'text-gold hover:bg-gold-soft')}>
          <Crown className="size-4" />لوحة صاحب المنصة
        </NavLink>
      )}
      {top.length > 0 && <div className="space-y-0.5">{top.map(link)}</div>}
      <div className="space-y-1">
        {all2.map((x) => {
          const open = openId === x.id;
          return (
            <div key={x.id} className={cx('rounded-2xl', open && 'bg-surface-2/50 pb-1')}>
              <button type="button" onClick={() => toggle(x.id, open)} aria-expanded={open}
                className={cx('flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold hover:bg-surface-2', x.id === 'pins' ? 'text-teal' : 'text-ink/90')}>
                <ChevronDown className={cx('size-4 text-muted transition-transform', !open && 'rotate-90')} />
                {x.label}<span className="ms-auto rounded-full bg-surface-2 px-2 text-[11px] text-muted num">{x.list.length}</span>
              </button>
              {open && <div className="ms-2 border-s border-line/60 ps-1">{x.list.map(link)}</div>}
            </div>
          );
        })}
      </div>
    </nav>
  );
}

function Notifications() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const { data } = useCollection<{ titleAr: string; bodyAr: string; link: string; read: boolean; createdAt: unknown }>(
    user ? 'notifications' : null, user ? [where('uid', '==', user.uid), orderBy('createdAt', 'desc'), limit(30)] : [], user?.uid ?? 'x');
  const unread = data.filter((n) => !n.read).length;
  const btn = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number }>({ top: 64, left: 8, width: 352 });
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const r = btn.current?.getBoundingClientRect();
      const vw = window.innerWidth;
      const width = Math.min(vw - 16, 352);
      const left = Math.min(Math.max(8, r ? r.left : 8), vw - width - 8);
      setPos({ top: (r ? r.bottom : 56) + 8, left, width });
    };
    place();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('resize', place);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="relative">
      <button ref={btn} onClick={() => setOpen((o) => !o)} className="relative rounded-lg p-2 hover:bg-surface-2" aria-label="الإشعارات" aria-expanded={open}>
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute -top-0.5 -end-0.5 grid min-w-5 h-5 place-items-center rounded-full bg-crimson px-1 text-[11px] font-bold text-white num">{unread}</span>}
      </button>
      {open && createPortal(
        <>
          {/* Rendered outside the header so its light-on-dark text colours don't wash the list out. */}
          <div className="fixed inset-0 z-[60]" onClick={() => setOpen(false)} aria-hidden />
          <div dir="rtl" role="dialog" aria-label="الإشعارات" style={{ top: pos.top, left: pos.left, width: pos.width }}
            className="fixed z-[61] overflow-hidden rounded-xl border border-line bg-surface text-ink shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <p className="font-bold text-ink">الإشعارات</p>
              {unread > 0 && <button className="text-xs text-teal font-semibold" onClick={() => call('markNotificationsRead')}>تحديد الكل كمقروء</button>}
            </div>
            <button onClick={() => { setOpen(false); nav('/account'); }} className="flex w-full items-center gap-2 border-b border-line bg-gold-soft/60 px-4 py-2 text-start text-xs font-bold text-gold">
              <BellRing className="size-4" />إشعارات الموبايل: {typeof Notification !== 'undefined' && Notification.permission === 'granted' ? 'مفعّلة ✔ — جرّبها' : 'مش مفعّلة — فعّلها من هنا'}
            </button>
            <ul className="max-h-[min(24rem,calc(100dvh-10rem))] overflow-y-auto divide-y divide-line">
              {data.length === 0 && <li className="p-4 text-sm text-muted">لا توجد إشعارات</li>}
              {data.map((n) => (
                <li key={n.id}>
                  <button className={cx('w-full px-4 py-3 text-start hover:bg-surface-2', !n.read && 'bg-teal-soft/50')} onClick={() => { setOpen(false); call('markNotificationsRead', { ids: [n.id] }); nav(n.link || '/'); }}>
                    <p className={cx('text-sm text-ink', n.read ? 'font-semibold' : 'font-extrabold')}>{n.titleAr}</p>
                    <p className="mt-0.5 text-xs leading-5 text-ink/75">{n.bodyAr}</p>
                    <p className="mt-1 text-[11px] text-muted">{fmtDateTime(n.createdAt)}</p>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>, document.body)}
    </div>
  );
}

const DEMO_BUTTONS: [string, string][] = [['gm', 'الإدارة العليا'], ['generalManager', 'المدير العام'], ['attendance', 'المشرف (حضور بس)'], ['supervisor', 'سوبرفايزر'], ['captain', 'كابتن'], ['headBarista', 'هيد باريستا'], ['waiter', 'ويتر'], ['barista', 'باريستا'], ['bartender', 'بارتندر'], ['chef', 'شيف'], ['housekeeping', 'هاوس كيبنج'], ['steward', 'ستيورد']];

function DemoBanner() {
  const nav = useNavigate();
  const { employee, role } = useAuth();
  const sw = async (k: string) => { const m = await import('@/demo/auth'); await m.demoSwitchUser(k as never); nav('/'); };
  const [emails, setEmails] = useState<Record<string, string>>({});
  useEffect(() => { import('@/demo/store').then((m) => setEmails(Object.fromEntries(Object.entries(m.DEMO_USERS).map(([k, v]) => [k, v.email])))); }, []);
  const active = (k: string) => (k === 'gm' ? role === 'gm' : !!employee?.email && emails[k] === employee.email);
  return (
    <div className="no-print flex flex-wrap items-center justify-center gap-1.5 bg-[#9e2228] px-3 py-1.5 text-xs text-white">
      <span className="font-bold">نسخة تجريبية للعرض — بيانات وهمية ومحدش بيتحفظ</span>
      <span className="opacity-80">جرّب كـ:</span>
      {DEMO_BUTTONS.map(([k, label]) => <button key={k} onClick={() => sw(k)} className={cx('rounded-full px-3 py-0.5 font-bold', active(k) ? 'bg-white text-[#9e2228]' : 'bg-white/20')}>{label}</button>)}
    </div>
  );
}

/** Live demo restaurant: switch position in one tap (real site, fake staff, separate from the real restaurant). */
function LiveDemoBanner() {
  const { employee } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const sw = async (k: string) => { setBusy(k); try { const m = await import('@/lib/liveDemo'); await m.liveDemoSignIn(k); location.assign('/'); } catch { setBusy(null); } };
  return (
    <div className="no-print flex flex-wrap items-center justify-center gap-1.5 bg-[#9e2228] px-3 py-1.5 text-xs text-white">
      <span className="font-bold">نسخة تجريبية — موظفين وهميين ومنفصلة عن المطعم الحقيقي</span>
      <span className="opacity-80">جرّب كـ:</span>
      {LIVE_DEMO_ACCOUNTS.map((a) => <button key={a.key} disabled={!!busy} onClick={() => sw(a.key)} className={cx('rounded-full px-3 py-0.5 font-bold', employee?.email === a.email ? 'bg-white text-[#9e2228]' : 'bg-white/20', busy === a.key && 'animate-pulse')}>{a.label}</button>)}
    </div>
  );
}

export function Layout() {
  const { employee, role, user, signOut, can, restaurant, branchScope } = useAuth();
  const brand = useBrand();
  const contentV = useContentVersion();
  const navX = useNavExtra();
  const navKey = JSON.stringify(navX);
  const { sound, toggleSound } = usePrefs();
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [styles, setStyles] = useState(false);
  const [uiChoice] = useUiChoice();
  const loc = useLocation();
  const kitchenBlocked = !can('supervisor') && isTrainingOnly(employee?.positionId, navX.rid) && !TRAINING_ONLY_PAGES.some((p) => p === '/' ? loc.pathname === '/' : loc.pathname === p || loc.pathname.startsWith(p + '/'));
  const pageFeature = featureOfPath(loc.pathname);
  const pageOff = !!pageFeature && !!navX.off?.includes(pageFeature);
  const proPage = proFeatureOfPath(loc.pathname);
  const pageLocked = !!proPage && !hasPro(restaurant?.plan, !!restaurant?.isSaada);
  // the AI assistant switch hides the AI chat for management; staff keep their free built-in helper
  const aiOff = !!navX.off?.includes('ai') && can('supervisor');
  useEffect(() => setDrawer(false), [loc.pathname]);
  // The look: my own pick, else the restaurant's (mixed = playful for staff, classic for management).
  useEffect(() => { applyStyle(effectiveStyle(uiChoice, restaurant?.uiStyle, can('supervisor'))); }, [uiChoice, restaurant?.uiStyle, can]);
  // Remember this account on this device → one-tap sign-in next time (never for the shared live demo).
  useEffect(() => {
    if (!user?.email || restaurant?.id === 'demo' || brand.loading) return;
    const google = user.providerData.some((p) => p.providerId === 'google.com');
    const home = can('manager') && !branchScope ? brandOf(restaurant) : brand; // a manager of every branch belongs to none of them
    saveLastLogin({ name: employee?.fullName?.split(/\s–\s|–/).pop()?.trim() || user.displayName || user.email, email: user.email, photo: user.photoURL ?? null, method: google ? 'google' : 'password', restaurant: home.name || null, restaurantId: restaurant?.id ?? null, ...(home.own ? { logo: home.logo, logoTone: home.tone } : {}) });
  }, [user, employee?.fullName, restaurant?.id, restaurant?.name, branchScope, brand.loading, brand.name, brand.own, brand.logo, brand.tone]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K' || e.key === 'ن')) { e.preventDefault(); setSearch(true); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
  const [pins] = usePins();
  const bottom = useMemo(() => {
    const all = navFor(can, employee?.positionId, navX);
    // Staff: the bottom bar mirrors the home sections, so it's always the same few places.
    if (!can('supervisor')) return ['/', '/menu', '/section/training', '/section/tests'].map((t) => all.find((n) => n.to === t)).filter((n): n is NavItem => !!n);
    if (pins?.length) { const mine = pins.map((t) => all.find((n) => n.to === t)).filter((n): n is NavItem => !!n).slice(0, 4); if (mine.length >= 3) return mine; }
    const want = isManagement(can) ? ['/manager', '/kpi', '/attendance', '/reports', '/employees'] : isSupervisorOnly(can) ? ['/daily-rating', '/attendance', '/off-schedule', '/advances', '/penalties', '/team-skills', '/requests', '/pay'] : ['/', '/daily-rating', '/menu', '/daily', '/academy', '/pay', '/advances', '/off-schedule', '/attendance', '/penalties'];
    return want.map((t) => navFor(can, employee?.positionId, navX).find((n) => n.to === t)).filter((n): n is NavItem => !!n).slice(0, 4);
  }, [can, employee?.positionId, navKey, pins]);

  return (
    <div className="min-h-dvh overflow-x-clip">
      <div className="ambient" aria-hidden />
      {IS_DEMO && <DemoBanner />}
      {!IS_DEMO && restaurant?.id === 'demo' && <LiveDemoBanner />}
      <header className="glass-bar sticky top-0 z-30 border-b border-line/60 no-print">
        <div className="mx-auto flex h-16 max-w-[1500px] items-center gap-1.5 px-2 sm:gap-2 sm:px-4">
          <button className="lg:hidden rounded-lg p-2 hover:bg-surface-2" onClick={() => setDrawer(true)} aria-label="القائمة"><MenuIcon className="size-5" /></button>
          <NavLink to="/" className="flex min-w-0 shrink items-center gap-2">
            <RestaurantMark on="header" className="h-9 max-w-[32vw] object-contain" />
            <span className="hidden sm:block leading-tight">
              <span className="block max-w-56 truncate font-display text-lg font-bold text-teal">{brand.loading ? '' : brand.short}</span>
              <span className="block text-[11px] text-muted">نظام التدريب والأداء · IVRA</span>
            </span>
          </NavLink>
          <button onClick={() => setSearch(true)} className="ms-auto sm:ms-4 flex h-10 shrink-0 items-center gap-2 rounded-lg border border-line bg-canvas px-2.5 sm:px-3 text-sm text-muted hover:border-teal sm:w-72">
            <Search className="size-4" /><span className="hidden sm:inline">ابحث في المنيو والصفحات…</span>
            <kbd className="ms-auto hidden sm:inline rounded border border-line px-1.5 text-[11px] num">Ctrl K</kbd>
          </button>
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1 sm:ms-auto">
            {loc.pathname !== '/ai' && !isSupervisorOnly(can) && !aiOff && <button onClick={openChat} className="lg:hidden rounded-lg p-2 text-teal hover:bg-surface-2" aria-label="اسأل المساعد"><MessageCircle className="size-5" /></button>}
            <button onClick={toggleSound} className="hidden sm:block rounded-lg p-2 hover:bg-surface-2" aria-label={sound ? 'كتم الأصوات' : 'تشغيل الأصوات'}>{sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}</button>
            <button onClick={() => setStyles(true)} className="hidden sm:block rounded-lg p-2 hover:bg-surface-2" aria-label="شكل الموقع" title="شكل الموقع"><Palette className="size-5" /></button>
            <span className="mx-1 hidden min-[400px]:inline-flex"><MoodToggle /></span>
            <Notifications />
            <Link to="/account" title="حسابي" className="hidden lg:flex items-center gap-2 border-s border-line ps-3 ms-1 rounded-lg hover:bg-surface-2">
              {user?.photoURL ? <img src={user.photoURL} alt="" className="size-8 rounded-full" referrerPolicy="no-referrer" /> : <div className="size-8 rounded-full bg-teal-soft" />}
              <div className="leading-tight">
                <p className="text-sm font-semibold max-w-40 truncate">{employee?.fullName ?? user?.displayName}</p>
                <p className="text-[11px] text-muted">{roleLabel(role, true)} · {positionById(employee?.positionId)?.titleAr ?? ''}</p>
              </div>
            </Link>
            <button onClick={signOut} className="hidden sm:block rounded-lg p-2 hover:bg-surface-2" aria-label="تسجيل الخروج"><LogOut className="size-5" /></button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1500px]">
        <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-60 shrink-0 overflow-y-auto border-e border-line/50 p-3 lg:block no-print"><NavList /></aside>
        <main className="min-w-0 flex-1 px-3 py-5 pb-24 sm:px-6 lg:pb-8">
          <PlatformAnnouncement />
          {!['/admin', '/account'].includes(loc.pathname) && <BranchBar />}
          <ManagerBanners />
          <PushPrompt />
          {QUICK_ON.includes(loc.pathname) && !kitchenBlocked && !(loc.pathname === '/' && !can('supervisor')) && <QuickBar />}
          <BranchContentSync />
          <div key={`${loc.pathname}:${contentV}`} className="page-enter"><ErrorBoundary>{kitchenBlocked ? <Navigate to="/" replace /> : pageOff ? <FeatureOff /> : pageLocked && proPage ? <ProLocked feature={proPage} manager={can('manager')} /> : <Outlet />}</ErrorBoundary></div>
          <footer className="mt-10 border-t border-line pt-4 text-center text-xs text-muted no-print">
            {brand.loading ? '' : `${brand.full} · `}نظام التدريب وإدارة الأداء · <span className="font-semibold" dir="ltr">IVRA</span>
            <SupportCard compact className="mt-2" />
          </footer>
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 glass-bar border-t border-line/60 lg:hidden no-print" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {bottom.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/' || n.to === '/daily'} className={({ isActive }) => cx('press flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition-colors', isActive ? 'text-teal' : 'text-muted')}>
            {({ isActive }) => (<>
              <span className={cx('grid h-7 w-full max-w-12 place-items-center rounded-full transition-all duration-300', isActive && 'bg-teal-soft scale-110')}>{n.icon}</span>
              <span className="truncate max-w-full px-1">{SHORT[n.to] ?? n.label}</span>
            </>)}
          </NavLink>
        ))}
        <button type="button" onClick={() => setDrawer(true)} className="press flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-muted">
          <span className="grid h-7 w-full max-w-12 place-items-center rounded-full"><MenuIcon className="size-4" /></span>
          <span className="truncate max-w-full px-1">كل الصفحات</span>
        </button>
      </nav>

      {drawer && (
        <div className="fixed inset-0 z-50 bg-black/40 lg:hidden" onClick={() => setDrawer(false)}>
          <aside className="glass-bar h-full w-72 max-w-[85vw] overflow-y-auto p-3" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <RestaurantMark className="h-9" />
              <button onClick={() => setDrawer(false)} className="rounded-lg p-2 hover:bg-surface-2" aria-label="إغلاق"><X className="size-5" /></button>
            </div>
            <div className="mb-3 flex items-center gap-1 sm:hidden">
              <button onClick={toggleSound} className="rounded-lg p-2 hover:bg-surface-2" aria-label={sound ? 'كتم الأصوات' : 'تشغيل الأصوات'}>{sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}</button>
              <button onClick={() => { setDrawer(false); setStyles(true); }} className="rounded-lg p-2 hover:bg-surface-2" aria-label="شكل الموقع"><Palette className="size-5" /></button>
              <span className="ms-auto min-[400px]:hidden"><MoodToggle /></span>
              <button onClick={signOut} className="rounded-lg p-2 hover:bg-surface-2 min-[400px]:ms-auto" aria-label="تسجيل الخروج" title="تسجيل الخروج"><LogOut className="size-5" /></button>
            </div>
            <Link to="/account" onClick={() => setDrawer(false)} className="mb-3 block rounded-lg px-3 py-1 text-sm hover:bg-surface-2"><span className="font-semibold">{employee?.fullName}</span><br /><span className="text-xs text-muted">{roleLabel(role, true)} · حسابي</span></Link>
            <NavList onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}
      {styles && <StylePicker onClose={() => setStyles(false)} />}
      {search && <Suspense fallback={null}><SearchPalette onClose={() => setSearch(false)} /></Suspense>}
      {loc.pathname !== '/ai' && !isSupervisorOnly(can) && !aiOff && <ChatWidget />}
    </div>
  );
}

/** A professional-plan page opened on the basic plan: what it does and how to unlock it. */
function ProLocked({ feature, manager }: { feature: keyof typeof PRO_FEATURES; manager: boolean }) {
  return (
    <div className="mx-auto mt-8 max-w-lg rounded-3xl border border-gold/40 bg-gold-soft p-6 text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-gold text-white"><Lock className="size-7" /></div>
      <h2 className="mt-4 text-xl font-extrabold">{PRO_FEATURES[feature].ar}</h2>
      <p className="mt-2 text-sm text-muted">الميزة دي في <b>الباقة الاحترافية</b>. باقتك الحالية هي الأساسية.</p>
      <p className="mt-1 text-sm text-muted">من غيرها إنت بتدير الحتة دي بالورق والتخمين.</p>
      {manager
        ? <NavLink to="/setup" className="mt-5 inline-block rounded-xl bg-gold px-5 py-2.5 font-bold text-white">رقّي للاحترافية</NavLink>
        : <p className="mt-5 text-sm font-semibold">اطلب من مدير المطعم يرقّي الباقة.</p>}
    </div>
  );
}
