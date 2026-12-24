/**
 * IVRA owner console — a separate place for the platform owner only (like a store-platform admin):
 * every restaurant, new sign-ups, subscriptions, activity log and platform settings.
 */
import { choiceLabel } from '@shared/signup';
import { MoodToggle } from '../../components/MoodToggle';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import {
  LayoutDashboard, Store, Clock, CreditCard, ScrollText, Settings2, ArrowRightLeft, LogOut, RefreshCw, Search, Ban, CheckCircle2,
  Users, Gift, CalendarPlus, Menu as MenuIcon, TrendingUp, GraduationCap, Building2, ChevronLeft, Trash2, RotateCcw,
  Palette, ToggleRight, Megaphone, FileText, Lightbulb, Activity, Smartphone, Monitor, Tablet,
} from 'lucide-react';
import { FEEDBACK_KINDS, FEEDBACK_REPLY_MAX, FEEDBACK_STATUS, type FeedbackItem, type FeedbackKind, type FeedbackStatus } from '@shared/feedback';
import { roleLabel, type AccessRole } from '@shared/roles';
import { AnnouncementsPage, ContentPage, FeaturesPage, RestaurantControls, ThemePage } from './OwnerControls';
import { useAuth } from '@/lib/auth';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Checkbox, Input, Spinner, Stat, Textarea, cx, useToast } from '@/components/ui';
import { PLANS, EXTRA_BRANCH_EGP, fmtEgp, trialDaysLeft, type RestaurantPlan } from '@shared/plans';
import { BrandLogo } from '@/components/BrandLogo';

/* ───────────── data ───────────── */

export type Row = {
  id: string; name: string; city: string; phone: string; ownerEmail: string | null; createdAtMs: number | null;
  plan: RestaurantPlan | null; active: boolean; branchCount: number; employees: number; trainedToday?: number;
  suspended: boolean; approval: 'approved' | 'pending' | 'rejected'; joinCode: string; setupDone: boolean; note: string;
  featureOverrides?: Record<string, boolean>; hasTheme?: boolean;
};
type LogRow = { id: string; rid: string | null; name: string | null; action: string; details: Record<string, unknown>; byEmail: string; atMs: number | null };
type Overview = {
  restaurants: Row[]; deleted?: { id: string; name: string; deletedAtMs: number | null }[]; mrr: number; signups: { month: string; count: number }[]; log: LogRow[];
  errors?: { id: string; message: string; path: string; kind: string; count: number; name: string | null; lastAtMs: number }[];
  settings: { requireApproval: boolean; signupsOpen: boolean; trialDays: number };
  feedbackNew?: number;
};
type Ctx = { data: Overview | null; err: string | null; load: () => Promise<void>; act: (p: Record<string, unknown>, ok: string) => Promise<boolean> };
const OwnerCtx = createContext<Ctx>(null as never);
const useOwner = () => useContext(OwnerCtx);

const fmtDate = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }) : '—');
const fmtTime = (ms: number | null) => (ms ? new Date(ms).toLocaleString('ar-EG', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
const isPaid = (r: Row) => r.active && (r.plan?.status === 'active' || r.plan?.status === 'lifetime');
const isStopped = (r: Row) => r.suspended || r.approval === 'rejected';
const inTrial = (r: Row) => r.plan?.status === 'trial' && r.active;

function planLabel(r: Pick<Row, 'plan' | 'active'>) {
  const p = r.plan;
  if (!p) return { text: 'بدون خطة', tone: 'neutral' as const };
  if (p.status === 'lifetime') return { text: 'مدى الحياة', tone: 'ok' as const };
  if (p.status === 'trial') return { text: r.active ? `تجربة — باقي ${trialDaysLeft(p)} يوم` : 'التجربة خلصت', tone: r.active ? ('gold' as const) : ('crimson' as const) };
  const name = PLANS[p.tier as 'starter' | 'pro']?.nameAr ?? p.tier;
  return { text: r.active ? `${name}${p.paidThroughMs ? ` لحد ${fmtDate(p.paidThroughMs)}` : ''}` : `${name} — منتهي`, tone: r.active ? ('teal' as const) : ('crimson' as const) };
}

const ACTION_AR: Record<string, string> = {
  approve: 'وافق على المطعم', reject: 'رفض المطعم', suspend: 'أوقف المطعم', activate: 'فعّل المطعم', extendTrial: 'مد التجربة', freeBranches: 'ادّى فروع مجانية',
  auto_archive: 'اتوقف لوحده (مفيش موظفين 14 يوم)', grant: 'ادّى اشتراك', note: 'كتب ملاحظة', delete: 'حذف المطعم', restore: 'استرجع المطعم', setRequireApproval: 'غيّر شرط الموافقة', settings: 'غيّر إعدادات المنصة',
  feedback: 'رد على اقتراح', config: 'غيّر إعدادات الموقع', restaurantConfig: 'غيّر شكل/مميزات المطعم', peek: 'اتفرج على المطعم من جوه', keys: 'غيّر المفاتيح',
};

/* ───────────── shell ───────────── */

const NAV = [
  { to: '/admin', label: 'نظرة عامة', icon: <LayoutDashboard className="size-4" />, end: true },
  { to: '/admin/visitors', label: 'الزوار — لايف', icon: <Activity className="size-4" /> },
  { to: '/admin/restaurants', label: 'المطاعم', icon: <Store className="size-4" /> },
  { to: '/admin/requests', label: 'طلبات جديدة', icon: <Clock className="size-4" />, badge: 'review' as const },
  { to: '/admin/feedback', label: 'الاقتراحات', icon: <Lightbulb className="size-4" />, badge: 'feedback' as const },
  { to: '/admin/subscriptions', label: 'الاشتراكات والإيرادات', icon: <CreditCard className="size-4" /> },
  { to: '/admin/theme', label: 'الثيم والشكل', icon: <Palette className="size-4" /> },
  { to: '/admin/features', label: 'المميزات', icon: <ToggleRight className="size-4" /> },
  { to: '/admin/announcements', label: 'الإعلانات', icon: <Megaphone className="size-4" /> },
  { to: '/admin/content', label: 'الأسعار والنصوص', icon: <FileText className="size-4" /> },
  { to: '/admin/log', label: 'سجل العمليات', icon: <ScrollText className="size-4" /> },
  { to: '/admin/settings', label: 'إعدادات المنصة', icon: <Settings2 className="size-4" /> },
];

export default function OwnerConsole() {
  const toast = useToast();
  const [data, setData] = useState<Overview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => {
    try { setErr(null); setData(await call<Overview>('platformOverview')); } catch (e) { setErr(errorMessage(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const act = useCallback(async (payload: Record<string, unknown>, okMsg: string) => {
    try { await call('platformAction', payload); toast('ok', okMsg); await load(); return true; } catch (e) { toast('error', errorMessage(e)); return false; }
  }, [load, toast]);
  const value = useMemo(() => ({ data, err, load, act }), [data, err, load, act]);

  return (
    <OwnerCtx.Provider value={value}>
      <Shell>
        {err ? <Alert tone="error" title="تعذر تحميل البيانات">{err}</Alert> : !data ? <Spinner label="بنجيب بيانات المنصة…" /> : (
          <Routes>
            <Route index element={<OverviewPage />} />
            <Route path="visitors" element={<VisitorsPage />} />
            <Route path="restaurants" element={<RestaurantsPage />} />
            <Route path="restaurants/:rid" element={<RestaurantPage />} />
            <Route path="requests" element={<RestaurantsPage only="review" />} />
            <Route path="feedback" element={<FeedbackPage />} />
            <Route path="subscriptions" element={<SubscriptionsPage />} />
            <Route path="theme" element={<ThemePage />} />
            <Route path="features" element={<FeaturesPage restaurants={data.restaurants} />} />
            <Route path="announcements" element={<AnnouncementsPage restaurants={data.restaurants} />} />
            <Route path="content" element={<ContentPage />} />
            <Route path="log" element={<LogPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        )}
      </Shell>
    </OwnerCtx.Provider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { user, signOut, status } = useAuth();
  const { data, load } = useOwner();
  const [drawer, setDrawer] = useState(false);
  const review = data?.restaurants.filter((r) => r.approval === 'pending').length ?? 0;
  const fbNew = data?.feedbackNew ?? 0;
  const nav = (onClick?: () => void) => (
    <nav className="space-y-1">
      {NAV.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.end} onClick={onClick}
          className={({ isActive }) => cx('flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors', isActive ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white')}>
          {n.icon}<span className="flex-1">{n.label}</span>
          {n.badge === 'review' && review > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-gold px-1.5 text-[11px] font-bold text-[#1d1500] num">{review}</span>}
          {n.badge === 'feedback' && fbNew > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-gold px-1.5 text-[11px] font-bold text-[#1d1500] num">{fbNew}</span>}
        </NavLink>
      ))}
      {status === 'active' && (
        <NavLink to="/manager" onClick={onClick} className="mt-4 flex items-center gap-2.5 rounded-xl border border-white/20 px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/10">
          <ArrowRightLeft className="size-4" />ادخل مطعمي
        </NavLink>
      )}
    </nav>
  );
  const side = (onClick?: () => void) => (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#0b3d3a] to-[#082826] p-4 text-white">
      <div className="mb-6 flex items-center gap-2">
        <div className="leading-tight"><img src="/ivra-logo-white.png" alt="IVRA" className="h-10 w-auto" /><p className="mt-1 text-[11px] text-white/70">لوحة صاحب المنصة</p></div>
      </div>
      {nav(onClick)}
      <div className="mt-auto border-t border-white/15 pt-3 text-xs text-white/70">
        <p className="truncate" dir="ltr">{user?.email}</p>
        <button onClick={signOut} className="mt-2 flex items-center gap-1.5 text-white/85 hover:text-white"><LogOut className="size-4" />تسجيل الخروج</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="sticky top-0 hidden h-dvh lg:block">{side()}</aside>
      {drawer && <div className="fixed inset-0 z-50 bg-black/50 lg:hidden" onClick={() => setDrawer(false)}><aside className="h-full w-72 max-w-[85vw]" onClick={(e) => e.stopPropagation()}>{side(() => setDrawer(false))}</aside></div>}
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-surface/95 px-3 backdrop-blur sm:px-6">
          <button className="rounded-lg p-2 hover:bg-surface-2 lg:hidden" onClick={() => setDrawer(true)} aria-label="القائمة"><MenuIcon className="size-5" /></button>
          <BrandLogo className="h-7 lg:hidden" />
          <div className="ms-auto flex items-center gap-1">
            <button onClick={load} className="rounded-lg p-2 hover:bg-surface-2" aria-label="تحديث" title="تحديث"><RefreshCw className="size-5" /></button>
            <MoodToggle className="mx-1" />
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-3 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}

function Title({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-black">{title}</h1>{sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}</div>
      {actions}
    </div>
  );
}

/* ───────────── pages ───────────── */

function OverviewPage() {
  const { data } = useOwner();
  const rows = data!.restaurants;
  const review = rows.filter((r) => r.approval === 'pending');
  const ending = rows.filter((r) => inTrial(r) && (trialDaysLeft(r.plan) ?? 99) <= 3);
  const maxSignups = Math.max(1, ...data!.signups.map((s) => s.count));
  return (
    <>
      <Title title="نظرة عامة" sub="حالة المنصة كلها النهارده" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="كل المطاعم" value={rows.length} icon={<Store className="size-5" />} />
        <Stat label="مشتركين" value={rows.filter(isPaid).length} icon={<CheckCircle2 className="size-5" />} />
        <Stat label="في التجربة" value={rows.filter(inTrial).length} icon={<Clock className="size-5" />} tone="gold" />
        <Stat label="الإيراد الشهري" value={<span>{fmtEgp(data!.mrr)}</span>} hint="من الاشتراكات المدفوعة" icon={<TrendingUp className="size-5" />} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="موظفين على المنصة" value={rows.reduce((s, r) => s + r.employees, 0)} hint={`اتدرب النهارده: ${rows.reduce((s, r) => s + (r.trainedToday ?? 0), 0)}`} icon={<Users className="size-5" />} />
        <Stat label="مستنية موافقتك" value={review.length} icon={<Clock className="size-5" />} tone={review.length ? 'gold' : 'teal'} />
        <Stat label="منتهي الاشتراك" value={rows.filter((r) => !r.active).length} icon={<CreditCard className="size-5" />} tone="crimson" />
        <Stat label="موقوفة" value={rows.filter(isStopped).length} icon={<Ban className="size-5" />} tone="crimson" />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Card title="مطاعم جديدة كل شهر">
          <div className="flex h-40 items-end gap-2">
            {data!.signups.map((s) => (
              <div key={s.month} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs font-bold num">{s.count}</span>
                <div className="w-full rounded-t-lg bg-teal" style={{ height: `${Math.max(4, (s.count / maxSignups) * 110)}px` }} />
                <span className="text-[11px] text-muted num">{s.month.slice(5)}/{s.month.slice(2, 4)}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card title="محتاج منك انتباه">
          {!review.length && !ending.length ? <p className="text-sm text-muted">كله تمام 👌</p> : (
            <ul className="divide-y divide-line text-sm">
              {review.map((r) => <AttnRow key={r.id} r={r} text="مستني موافقتك" tone="gold" />)}
              {ending.map((r) => <AttnRow key={r.id} r={r} text={`التجربة بتخلص بعد ${trialDaysLeft(r.plan)} يوم`} tone="crimson" />)}
            </ul>
          )}
        </Card>
      </div>
      <Card title="أخطاء الموقع" subtitle="أخطاء ظهرت عند الناس في آخر 7 أيام — نفس الخطأ في نفس الصفحة بيتعد مرة كل يوم" className="mt-4">
        {!data!.errors?.length ? <p className="text-sm text-muted">مفيش أخطاء متسجلة 👌</p> : (
          <ul className="divide-y divide-line text-sm">
            {data!.errors.map((e) => (
              <li key={e.id} className="py-2">
                <p className="font-semibold break-words" dir="ltr">{e.message}</p>
                <p className="text-xs text-muted"><span dir="ltr">{e.path}</span> · {e.name ?? 'بدون مطعم'} · <span className="num">{e.count}</span> مرة · {new Date(e.lastAtMs).toLocaleString('ar-EG')}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="آخر المطاعم المسجلة" className="mt-4">
        <RestaurantTable rows={rows.slice(0, 8)} />
      </Card>
    </>
  );
}

function AttnRow({ r, text, tone }: { r: Row; text: string; tone: 'gold' | 'crimson' }) {
  return (
    <li className="flex items-center justify-between gap-2 py-2">
      <NavLink to={`/admin/restaurants/${r.id}`} className="font-semibold hover:text-teal">{r.name}</NavLink>
      <Badge tone={tone}>{text}</Badge>
    </li>
  );
}

function RestaurantTable({ rows }: { rows: Row[] }) {
  const nav = useNavigate();
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted">مفيش مطاعم هنا.</p>;
  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-[640px] text-sm">
        <thead><tr className="border-b border-line text-start text-xs text-muted">
          <th className="px-3 py-2 text-start">المطعم</th><th className="px-3 py-2 text-start">الاشتراك</th><th className="px-3 py-2 text-start">الموظفين</th><th className="px-3 py-2 text-start">اتدربوا النهارده</th><th className="px-3 py-2 text-start">الفروع</th><th className="px-3 py-2 text-start">سجل في</th><th />
        </tr></thead>
        <tbody>
          {rows.map((r) => {
            const pl = planLabel(r);
            return (
              <tr key={r.id} className="cursor-pointer border-b border-line/60 hover:bg-surface-2" onClick={() => nav(`/admin/restaurants/${r.id}`)}>
                <td className="px-3 py-2.5">
                  <p className="font-bold">{r.name}</p>
                  <p className="text-xs text-muted" dir="ltr">{r.ownerEmail ?? '—'}</p>
                </td>
                <td className="px-3 py-2.5"><div className="flex flex-wrap gap-1">
                  {r.approval === 'pending' && <Badge tone="gold">مستني موافقة</Badge>}
                  {isStopped(r) && <Badge tone="crimson">موقوف</Badge>}
                  <Badge tone={pl.tone}>{pl.text}</Badge>
                </div></td>
                <td className="px-3 py-2.5 num">{r.employees}</td>
                <td className="px-3 py-2.5 num">{r.trainedToday ?? 0}{r.employees ? <span className="text-xs text-muted"> ({Math.round(((r.trainedToday ?? 0) / r.employees) * 100)}%)</span> : null}</td>
                <td className="px-3 py-2.5 num">{r.branchCount}</td>
                <td className="px-3 py-2.5">{fmtDate(r.createdAtMs)}</td>
                <td className="px-3 py-2.5 text-muted"><ChevronLeft className="size-4" /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

type Filter = 'all' | 'review' | 'trial' | 'paid' | 'expired' | 'stopped';
function RestaurantsPage({ only }: { only?: Filter }) {
  const { data } = useOwner();
  const rows = data!.restaurants;
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>(only ?? 'all');
  useEffect(() => { setFilter(only ?? 'all'); }, [only]);
  const test = (r: Row, f: Filter) => f === 'all' ? true : f === 'review' ? r.approval === 'pending' : f === 'trial' ? inTrial(r) : f === 'paid' ? isPaid(r) : f === 'expired' ? !r.active : isStopped(r);
  const shown = rows.filter((r) => test(r, filter) && (!q.trim() || `${r.name} ${r.ownerEmail ?? ''} ${r.city} ${r.joinCode}`.toLowerCase().includes(q.trim().toLowerCase())));
  const tabs: [Filter, string][] = [['all', 'الكل'], ['review', 'طلبات جديدة'], ['trial', 'تجربة'], ['paid', 'مشتركين'], ['expired', 'منتهي'], ['stopped', 'موقوف']];
  return (
    <>
      <Title title={only === 'review' ? 'طلبات جديدة' : 'المطاعم'} sub={only === 'review' ? 'مطاعم سجلت ومستنية موافقتك (لو شرط الموافقة مفعّل من الإعدادات)' : 'كل المطاعم المشتركة في IVRA — اضغط على أي مطعم لتفاصيله والتحكم فيه'} />
      {only === 'review' && !data!.settings.requireApproval && <div className="mb-4"><Alert tone="info">شرط الموافقة مقفول، فالمطاعم الجديدة بتشتغل علطول. تقدر تفعّله من <NavLink to="/admin/settings" className="underline">إعدادات المنصة</NavLink>.</Alert></div>}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {!only && tabs.map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)} className={cx('rounded-full border px-3 py-1 text-sm font-semibold', filter === k ? 'border-teal bg-teal-soft text-teal' : 'border-line text-muted')}>{label} <span className="num">({rows.filter((r) => test(r, k)).length})</span></button>
        ))}
        <div className="relative ms-auto w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="دور بالاسم أو الإيميل أو الكود" className="ps-9" />
        </div>
      </div>
      {only === 'review'
        ? (shown.length ? <div className="grid gap-3 lg:grid-cols-2">{shown.map((r) => <ReviewCard key={r.id} r={r} />)}</div> : <Card><p className="text-center text-sm text-muted">مفيش طلبات جديدة.</p></Card>)
        : <Card><RestaurantTable rows={shown} /></Card>}
      {!only && <DeletedRestaurants />}
    </>
  );
}

function DeleteRestaurant({ name, busy, onDelete }: { name: string; busy: boolean; onDelete: (confirmName: string) => void }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  if (!open) return <Button className="w-full" variant="ghost" onClick={() => setOpen(true)}><Trash2 className="size-4 text-crimson" /><span className="text-crimson">حذف المطعم</span></Button>;
  return (
    <div className="space-y-2 rounded-xl border border-crimson/40 bg-crimson-soft p-3">
      <p className="text-sm">المطعم هيختفي من المنصة، وكل موظفينه ومديره مش هيقدروا يدخلوا، وكود الانضمام بتاعه هيبطل. بياناته بتفضل محفوظة وتقدر تسترجعه من تحت قايمة المطاعم.</p>
      <p className="text-sm font-semibold">علشان تأكد، اكتب اسم المطعم: <b>{name}</b></p>
      <Input value={typed} onChange={(e) => setTyped(e.target.value)} />
      <div className="flex gap-2">
        <Button variant="danger" loading={busy} disabled={typed.trim() !== name.trim()} onClick={() => onDelete(typed)}><Trash2 className="size-4" />احذف نهائيًا</Button>
        <Button variant="secondary" onClick={() => { setOpen(false); setTyped(''); }}>إلغاء</Button>
      </div>
    </div>
  );
}

function DeletedRestaurants() {
  const { data, act } = useOwner();
  const [busy, setBusy] = useState<string | null>(null);
  const list = data?.deleted ?? [];
  if (!list.length) return null;
  return (
    <Card title="مطاعم محذوفة" subtitle="بياناتها محفوظة — تقدر ترجّعها تشتغل تاني" className="mt-4">
      <div className="divide-y divide-line">
        {list.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-2 py-2 text-sm">
            <span><b>{r.name}</b>{r.deletedAtMs ? <span className="ms-2 text-xs text-muted">اتحذف {fmtDate(r.deletedAtMs)}</span> : null}</span>
            <Button size="sm" variant="secondary" loading={busy === r.id} onClick={async () => { setBusy(r.id); await act({ rid: r.id, action: 'restore' }, 'المطعم رجع'); setBusy(null); }}><RotateCcw className="size-4" />استرجاع</Button>
          </div>
        ))}
      </div>
    </Card>
  );
}

function ReviewCard({ r }: { r: Row }) {
  const { act } = useOwner();
  const [busy, setBusy] = useState(false);
  const run = async (p: Record<string, unknown>, ok: string) => { setBusy(true); await act({ rid: r.id, ...p }, ok); setBusy(false); };
  return (
    <Card>
      <p className="text-lg font-bold">{r.name}</p>
      <p className="text-xs text-muted" dir="ltr">{r.ownerEmail}</p>
      <p className="mt-2 text-sm text-muted">{[r.city, r.phone].filter(Boolean).join(' · ') || 'من غير مدينة/تليفون'} · سجل {fmtDate(r.createdAtMs)}</p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" loading={busy} onClick={() => run({ action: 'approve' }, 'المطعم اتفعل')}><CheckCircle2 className="size-4" />موافقة</Button>
        <Button size="sm" variant="secondary" loading={busy} onClick={() => { if (window.confirm(`ترفض "${r.name}"؟`)) run({ action: 'reject' }, 'اترفض'); }}>رفض</Button>
        <NavLink to={`/admin/restaurants/${r.id}`} className="ms-auto self-center text-sm text-teal underline">التفاصيل</NavLink>
      </div>
    </Card>
  );
}

type Detail = {
  id: string; name: string; city: string; phone: string; ownerEmail: string | null; createdAtMs: number | null; plan: RestaurantPlan | null; active: boolean;
  suspended: boolean; approval: 'approved' | 'pending' | 'rejected'; joinCode: string; note: string; reason: string; joinAutoLink: boolean;
  ownerName: string; address: string; autoArchived: boolean;
  signup: { ownerRole: string; venueType: string; staffCount: string; branches: string; whatsapp: boolean; link: string | null } | null;
  setup: { done: boolean; summaryAr: string; cuisineAr: string; serviceStyleAr: string; rulesAr: string[]; menuItems: number };
  managers: { name: string; email: string | null; role: string; linked: boolean }[];
  branches: { id: string; nameAr: string; code: string; active: boolean }[];
  team: { total: number; linked: number; roles: Record<string, number> };
  training: { perDay: { date: string; count: number }[]; activeTrainees: number };
  pendingRequests: number;
  platformTheme: unknown; platformFeatures: Record<string, boolean>;
};

function RestaurantPage() {
  const { rid = '' } = useParams();
  const { act } = useOwner();
  const nav = useNavigate();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [days, setDays] = useState('14');
  const [months, setMonths] = useState('1');
  const [note, setNote] = useState('');
  const [freeB, setFreeB] = useState('0');
  const load = useCallback(async () => {
    try { const x = await call<Detail>('platformRestaurant', { rid }); setD(x); setNote(x.note); setFreeB(String(x.plan?.freeBranches ?? 0)); } catch (e) { setErr(errorMessage(e)); }
  }, [rid]);
  useEffect(() => { load(); }, [load]);
  if (err) return <Alert tone="error">{err}</Alert>;
  if (!d) return <Spinner />;
  const run = async (p: Record<string, unknown>, ok: string, confirmMsg?: string) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setBusy(true); if (await act({ rid, ...p }, ok)) await load(); setBusy(false);
  };
  const pl = planLabel(d);
  const maxDay = Math.max(1, ...d.training.perDay.map((x) => x.count));
  const stopped = d.suspended || d.approval === 'rejected';
  return (
    <>
      <NavLink to="/admin/restaurants" className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-teal">→ كل المطاعم</NavLink>
      <Title title={d.name} sub={`${d.ownerEmail ?? ''}${d.city ? ` · ${d.city}` : ''}${d.phone ? ` · ${d.phone}` : ''}`} actions={
        <div className="flex flex-wrap gap-1">
          {d.approval === 'pending' && <Badge tone="gold">مستني موافقة</Badge>}
          {stopped && <Badge tone="crimson">{d.autoArchived ? 'اتوقف لوحده (مفيش نشاط)' : 'موقوف'}</Badge>}
          <Badge tone={pl.tone}>{pl.text}</Badge>
        </div>
      } />
      <Card title="بيانات التسجيل" className="mb-4">
        {d.signup ? (
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div><dt className="text-muted">صاحب الحساب</dt><dd className="font-semibold">{d.ownerName || '—'} · {choiceLabel('ownerRole', d.signup.ownerRole)}</dd></div>
            <div><dt className="text-muted">الموبايل</dt><dd className="font-semibold"><a href={`tel:${d.phone}`} dir="ltr">{d.phone}</a>{d.signup.whatsapp && <> · <a className="text-teal underline" target="_blank" rel="noreferrer" href={`https://wa.me/${d.phone.replace(/^\+/, '').replace(/^0/, '20')}`}>واتساب</a></>}</dd></div>
            <div><dt className="text-muted">نوع المكان</dt><dd className="font-semibold">{choiceLabel('venueType', d.signup.venueType)}</dd></div>
            <div><dt className="text-muted">الحجم</dt><dd className="font-semibold">{choiceLabel('staffCount', d.signup.staffCount)} موظف · {choiceLabel('branches', d.signup.branches)}</dd></div>
            <div className="sm:col-span-2"><dt className="text-muted">العنوان</dt><dd className="font-semibold">{d.city}{d.address ? ` — ${d.address}` : ''}</dd></div>
            <div className="sm:col-span-2"><dt className="text-muted">صفحة المطعم</dt><dd className="font-semibold">{d.signup.link ? <a className="text-teal underline break-all" href={d.signup.link} target="_blank" rel="noreferrer" dir="ltr">{d.signup.link}</a> : 'مكتبش لينك'}</dd></div>
          </dl>
        ) : <p className="text-sm text-muted">المطعم ده اتسجل قبل ما نضيف بيانات التسجيل الزيادة.</p>}
      </Card>

      <RestaurantControls rid={rid} name={d.name} isSaada={rid === 'saada' || rid === 'demo'} theme={d.platformTheme} features={d.platformFeatures ?? {}} onChanged={() => { void load(); }} />

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="الموظفين" value={d.team.total} hint={`${d.team.linked} داخلين بحساباتهم`} icon={<Users className="size-5" />} />
        <Stat label="اتدربوا آخر 7 أيام" value={d.training.activeTrainees} icon={<GraduationCap className="size-5" />} />
        <Stat label="الفروع" value={d.branches.filter((b) => b.active).length} icon={<Building2 className="size-5" />} />
        <Stat label="أصناف المنيو" value={d.setup.menuItems} hint={d.setup.done ? 'متجهّز بالذكاء الاصطناعي' : 'لسه متجهزش'} icon={<Store className="size-5" />} tone={d.setup.done ? 'teal' : 'gold'} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Card title="التدريب اليومي آخر أسبوع">
            <div className="flex h-32 items-end gap-2">
              {d.training.perDay.map((x) => (
                <div key={x.date} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-xs font-bold num">{x.count}</span>
                  <div className="w-full rounded-t-lg bg-gold" style={{ height: `${Math.max(3, (x.count / maxDay) * 90)}px` }} />
                  <span className="text-[11px] text-muted num">{x.date.slice(8)}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card title="الإدارة">
            {d.managers.length ? <ul className="divide-y divide-line text-sm">{d.managers.map((m) => (
              <li key={`${m.name}${m.email}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-semibold">{m.name} <span className="text-xs text-muted">({m.role === 'gm' ? 'مدير عام' : 'مدير'})</span></span>
                <span className="text-xs text-muted" dir="ltr">{m.email ?? '—'} {m.linked ? '✔' : ''}</span>
              </li>))}</ul> : <p className="text-sm text-muted">—</p>}
            <p className="mt-3 text-xs text-muted">الفريق: {d.team.roles.supervisor ?? 0} مشرف · {d.team.roles.staff ?? 0} موظف · طلبات انضمام مستنية: {d.pendingRequests} · الدخول التلقائي للمطابقين: {d.joinAutoLink ? 'شغال' : 'مقفول'}</p>
          </Card>
          <Card title="الفروع وأكواد الانضمام">
            <ul className="divide-y divide-line text-sm">{d.branches.map((b) => (
              <li key={b.id} className="flex items-center justify-between py-2"><span>{b.nameAr} {!b.active && <Badge>مقفول</Badge>}</span><b dir="ltr">{b.code}</b></li>
            ))}</ul>
          </Card>
          <Card title="ملف المطعم (من الذكاء الاصطناعي)">
            {d.setup.done ? (
              <div className="space-y-2 text-sm">
                <p>{d.setup.summaryAr}</p>
                <p className="text-muted">المطبخ: {d.setup.cuisineAr || '—'} · الخدمة: {d.setup.serviceStyleAr || '—'}</p>
                {d.setup.rulesAr.length > 0 && <ul className="list-disc ps-5 text-muted">{d.setup.rulesAr.map((x) => <li key={x}>{x}</li>)}</ul>}
              </div>
            ) : <p className="text-sm text-muted">المطعم لسه مرفعش المنيو ولا وصف المطعم.</p>}
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="التحكم">
            <div className="space-y-2">
              {d.approval === 'pending' && <div className="grid grid-cols-2 gap-2">
                <Button loading={busy} onClick={() => run({ action: 'approve' }, 'المطعم اتفعل')}><CheckCircle2 className="size-4" />موافقة</Button>
                <Button variant="secondary" loading={busy} onClick={() => run({ action: 'reject' }, 'اترفض', `ترفض "${d.name}"؟`)}>رفض</Button>
              </div>}
              {d.approval !== 'pending' && (stopped
                ? <Button className="w-full" loading={busy} onClick={() => run({ action: 'activate' }, 'المطعم رجع يشتغل')}>تفعيل المطعم</Button>
                : <Button className="w-full" variant="secondary" loading={busy} onClick={() => run({ action: 'suspend' }, 'المطعم اتوقف', `توقف "${d.name}"؟ كل موظفينه مش هيقدروا يدخلوا لحد ما تفعّله.`)}><Ban className="size-4" />إيقاف المطعم</Button>)}
              {d.reason && <p className="text-xs text-muted">السبب: {d.reason}</p>}
              <DeleteRestaurant name={d.name} busy={busy} onDelete={async (confirmName) => { setBusy(true); const ok = await act({ rid, action: 'delete', confirmName }, 'المطعم اتحذف'); setBusy(false); if (ok) nav('/admin/restaurants'); }} />
            </div>
          </Card>
          <Card title="الاشتراك">
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <CalendarPlus className="size-4 text-gold" />مد التجربة
                <Input type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} className="w-20" />يوم
                <Button size="sm" variant="secondary" loading={busy} onClick={() => run({ action: 'extendTrial', days: Number(days) }, `التجربة اتمدت ${days} يوم`)}>مد</Button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Gift className="size-4 text-teal" />اشتراك مجاني
                <Input type="number" min={1} max={36} value={months} onChange={(e) => setMonths(e.target.value)} className="w-20" />شهر
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Button size="sm" variant="secondary" loading={busy} onClick={() => run({ action: 'grant', tier: 'starter', months: Number(months) }, 'اتفعلت الأساسية')}>الأساسية</Button>
                <Button size="sm" variant="secondary" loading={busy} onClick={() => run({ action: 'grant', tier: 'pro', months: Number(months) }, 'اتفعلت الاحترافية')}>الاحترافية</Button>
                <Button size="sm" variant="secondary" loading={busy} onClick={() => run({ action: 'grant', tier: 'lifetime' }, 'بقى مدى الحياة', `تدي "${d.name}" اشتراك مجاني مدى الحياة؟`)}>مدى الحياة</Button>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <Gift className="size-4 text-gold" />فروع زيادة مجانًا
                <Input type="number" min={0} max={10} value={freeB} onChange={(e) => setFreeB(e.target.value)} className="w-20" />فرع
                <Button size="sm" variant="secondary" loading={busy} onClick={() => run({ action: 'freeBranches', n: Number(freeB) }, `بقى عنده ${freeB} فرع زيادة مجانًا`)}>حفظ</Button>
                <p className="w-full text-[11px] text-muted">غير الفرع الأساسي. أي فرع بعدهم بيتدفع.</p>
              </div>
            </div>
          </Card>
          <Card title="ملاحظاتك" subtitle="محدش غيرك بيشوفها">
            <Textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً: اتكلمت معاه يوم كذا، عايز خصم…" />
            <Button size="sm" variant="secondary" className="mt-2" loading={busy} onClick={() => run({ action: 'note', note }, 'اتحفظت')}>حفظ</Button>
          </Card>
          <Card title="بيانات">
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-muted">سجل في</dt><dd>{fmtDate(d.createdAtMs)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">كود المطعم</dt><dd dir="ltr" className="font-bold">{d.joinCode}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">المعرّف</dt><dd dir="ltr" className="text-xs">{d.id}</dd></div>
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}

function SubscriptionsPage() {
  const { data } = useOwner();
  const rows = data!.restaurants;
  const groups: [string, Row[], 'teal' | 'gold' | 'crimson' | 'ok'][] = [
    ['مشتركين (مدفوع أو مجاني)', rows.filter(isPaid), 'ok'],
    ['في التجربة', rows.filter(inTrial), 'gold'],
    ['اشتراكهم خلص', rows.filter((r) => !r.active), 'crimson'],
  ];
  return (
    <>
      <Title title="الاشتراكات والإيرادات" sub="مين دافع، مين بيجرب، ومين اشتراكه خلص" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="الإيراد الشهري المتكرر" value={<span>{fmtEgp(data!.mrr)}</span>} icon={<TrendingUp className="size-5" />} />
        <Stat label="الإيراد السنوي المتوقع" value={<span>{fmtEgp(data!.mrr * 12)}</span>} icon={<TrendingUp className="size-5" />} />
        <Stat label="نسبة التحويل" value={`${rows.length ? Math.round((rows.filter(isPaid).length / rows.length) * 100) : 0}%`} hint="من التجربة لاشتراك" icon={<CheckCircle2 className="size-5" />} tone="gold" />
        <Stat label="مطاعم منتهية" value={rows.filter((r) => !r.active).length} icon={<CreditCard className="size-5" />} tone="crimson" />
      </div>
      <Card title="الباقات" className="mt-4">
        <div className="grid gap-3 sm:grid-cols-3">
          {(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((k) => (
            <div key={k} className="rounded-xl border border-line p-3">
              <p className="font-bold">{PLANS[k].nameAr}</p>
              <p className="text-2xl font-black">{fmtEgp(PLANS[k].priceEgp)}<span className="text-sm font-normal text-muted"> / شهر</span></p>
              <p className="text-xs text-muted">{rows.filter((r) => r.plan?.tier === k && r.active).length} مطعم</p>
            </div>
          ))}
          <div className="rounded-xl border border-line p-3"><p className="font-bold">فرع زيادة</p><p className="text-2xl font-black">{fmtEgp(EXTRA_BRANCH_EGP)}<span className="text-sm font-normal text-muted"> / شهر</span></p></div>
        </div>
        <p className="mt-3 text-xs text-muted">الدفع الأونلاين (PayPal) لسه متفعّلش — لحد ما يتفعل، تقدر تدي أي مطعم اشتراك يدوي من صفحته بعد ما يدفعلك.</p>
      </Card>
      {groups.map(([t, list]) => <Card key={t} title={`${t} (${list.length})`} className="mt-4"><RestaurantTable rows={list} /></Card>)}
    </>
  );
}

/* ───────────── feedback ───────────── */

type FbFilter = 'open' | FeedbackStatus | 'all';
function FeedbackPage() {
  const { load: reloadOverview } = useOwner();
  const toast = useToast();
  const [items, setItems] = useState<FeedbackItem[] | null>(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState<FbFilter>('open');
  const [kind, setKind] = useState<FeedbackKind | 'all'>('all');
  const [q, setQ] = useState('');
  const load = useCallback(() => { call<{ items: FeedbackItem[] }>('platformFeedback').then((r) => setItems(r.items)).catch((e) => setErr(errorMessage(e))); }, []);
  useEffect(load, [load]);
  const save = async (x: FeedbackItem, patch: { status?: FeedbackStatus; reply?: string }) => {
    try {
      const r = await call<{ notified: boolean }>('platformFeedbackSet', { id: x.id, ...patch });
      toast('ok', r.notified ? 'اتحفظ — وصاحب الرسالة جاله إشعار' : 'اتحفظ');
      load(); reloadOverview();
    } catch (e) { toast('error', errorMessage(e)); }
  };
  if (err) return <Alert tone="error">{err}</Alert>;
  if (!items) return <Spinner label="بنجيب الاقتراحات…" />;
  const count = (f: FbFilter) => items.filter((x) => f === 'all' || (f === 'open' ? x.status === 'new' || x.status === 'doing' : x.status === f)).length;
  const qq = q.trim();
  const shown = items.filter((x) => (tab === 'all' || (tab === 'open' ? x.status === 'new' || x.status === 'doing' : x.status === tab))
    && (kind === 'all' || x.kind === kind)
    && (!qq || x.text.includes(qq) || x.restaurantName.includes(qq) || x.name.includes(qq)));
  const tabs: [FbFilter, string][] = [['open', 'مفتوح'], ['new', 'جديد'], ['doing', 'بنشتغل عليه'], ['done', 'اتعمل'], ['declined', 'مش دلوقتي'], ['all', 'الكل']];
  return (
    <>
      <Title title="الاقتراحات" sub="اللي بيكتبه الموظفين والمديرين من جوه التطبيق — مدير المطعم مش بيشوفها" actions={<Button variant="secondary" size="sm" onClick={load}><RefreshCw className="size-4" />تحديث</Button>} />
      <div className="mb-3 flex flex-wrap gap-2">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cx('rounded-full px-3 py-1.5 text-sm font-semibold', tab === k ? 'bg-teal text-white' : 'glass text-ink hover:bg-surface-2')}>{l} <span className="num opacity-80">({count(k)})</span></button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <select className="glass rounded-xl px-3 py-2 text-sm" value={kind} onChange={(e) => setKind(e.target.value as FeedbackKind | 'all')}>
          <option value="all">كل الأنواع</option>
          {(Object.keys(FEEDBACK_KINDS) as FeedbackKind[]).map((k) => <option key={k} value={k}>{FEEDBACK_KINDS[k].ar}</option>)}
        </select>
        <div className="relative min-w-48 flex-1"><Search className="absolute end-3 top-2.5 size-4 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="دوّر في الكلام أو المطعم أو الاسم" /></div>
      </div>
      {!shown.length ? <Card><p className="py-6 text-center text-sm text-muted">مفيش رسايل هنا.</p></Card> : (
        <div className="grid gap-3 lg:grid-cols-2">{shown.map((x) => <FeedbackCard key={x.id} x={x} onSave={save} />)}</div>
      )}
    </>
  );
}

function FeedbackCard({ x, onSave }: { x: FeedbackItem; onSave: (x: FeedbackItem, p: { status?: FeedbackStatus; reply?: string }) => Promise<void> }) {
  const [reply, setReply] = useState(x.reply);
  const [busy, setBusy] = useState(false);
  const run = async (p: { status?: FeedbackStatus; reply?: string }) => { setBusy(true); await onSave(x, p); setBusy(false); };
  const st = FEEDBACK_STATUS[x.status];
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Badge tone={st.tone}>{st.ar}</Badge>
        <Badge tone={x.kind === 'bug' ? 'crimson' : x.kind === 'feature' ? 'teal' : 'neutral'}>{FEEDBACK_KINDS[x.kind]?.ar ?? x.kind}</Badge>
        <span className="ms-auto text-xs text-muted">{fmtTime(x.createdAtMs)}</span>
      </div>
      <p className="whitespace-pre-wrap text-sm leading-relaxed">{x.text}</p>
      <p className="mt-2 text-xs text-muted">
        <b className="text-ink">{x.name || '—'}</b> · {roleLabel(x.role as AccessRole)}{x.position ? ` · ${x.position}` : ''} · <NavLink className="text-teal hover:underline" to={`/admin/restaurants/${x.rid}`}>{x.restaurantName}</NavLink>
        {x.path ? <> · من صفحة <span dir="ltr">{x.path}</span></> : null}
      </p>
      <Textarea className="mt-3" rows={2} maxLength={FEEDBACK_REPLY_MAX} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="ردك (اختياري) — بيوصله إشعار" />
      <div className="mt-2 flex flex-wrap gap-2">
        {reply !== x.reply && <Button size="sm" variant="secondary" loading={busy} onClick={() => run({ reply })}>ابعت الرد</Button>}
        {x.status !== 'doing' && <Button size="sm" variant="secondary" disabled={busy} onClick={() => run({ status: 'doing', reply })}>بنشتغل عليه</Button>}
        {x.status !== 'done' && <Button size="sm" disabled={busy} onClick={() => run({ status: 'done', reply })}><CheckCircle2 className="size-4" />اتعمل</Button>}
        {x.status !== 'declined' && <Button size="sm" variant="ghost" disabled={busy} onClick={() => run({ status: 'declined', reply })}>مش دلوقتي</Button>}
      </div>
    </Card>
  );
}

function LogPage() {
  const { data } = useOwner();
  return (
    <>
      <Title title="سجل العمليات" sub="كل حاجة اتعملت من اللوحة دي — مين وإمتى" />
      <Card>
        {!data!.log.length ? <p className="py-6 text-center text-sm text-muted">لسه مفيش عمليات.</p> : (
          <ul className="divide-y divide-line text-sm">
            {data!.log.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span><b>{ACTION_AR[l.action] ?? l.action}</b>{l.name ? <> — <NavLink className="text-teal hover:underline" to={`/admin/restaurants/${l.rid}`}>{l.name}</NavLink></> : ''}
                  {l.action === 'extendTrial' && l.details.days ? ` (${String(l.details.days)} يوم)` : ''}{l.action === 'freeBranches' ? ` (${String(l.details.n)} فرع)` : ''}{l.action === 'grant' && l.details.tier ? ` (${String(l.details.tier)}${l.details.months ? ` · ${String(l.details.months)} شهر` : ''})` : ''}</span>
                <span className="text-xs text-muted">{fmtTime(l.atMs)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function SettingsPage() {
  const { data, act } = useOwner();
  const s = data!.settings;
  const [days, setDays] = useState(String(s.trialDays));
  return (
    <>
      <Title title="إعدادات المنصة" sub="بتسري على المطاعم الجديدة" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="التسجيل">
          <div className="space-y-3">
            <Checkbox checked={s.signupsOpen} label="التسجيل مفتوح لمطاعم جديدة" onChange={(v) => act({ action: 'settings', signupsOpen: v }, v ? 'التسجيل اتفتح' : 'التسجيل اتقفل')} />
            <Checkbox checked={s.requireApproval} label="المطعم الجديد ميشتغلش غير بعد موافقتي" onChange={(v) => act({ action: 'settings', requireApproval: v }, v ? 'المطاعم الجديدة هتستنى موافقتك' : 'المطاعم الجديدة هتشتغل علطول')} />
          </div>
        </Card>
        <Card title="فترة التجربة المجانية">
          <div className="flex items-center gap-2">
            <Input type="number" min={1} max={90} value={days} onChange={(e) => setDays(e.target.value)} className="w-24" /><span className="text-sm">يوم</span>
            <Button size="sm" onClick={() => act({ action: 'settings', trialDays: Number(days) }, 'اتحفظت')}>حفظ</Button>
          </div>
          <p className="mt-2 text-xs text-muted">بتتطبق على المطاعم اللي هتسجل من دلوقتي. لمطعم موجود استخدم "مد التجربة" من صفحته.</p>
        </Card>
        <KeysCard />
        <Card title="الأمان">
          <ul className="list-disc space-y-1 ps-5 text-sm text-muted">
            <li>اللوحة دي بتفتح لإيميلك بس، والسيرفر بيرفض أي حد تاني حتى لو عرف اللينك.</li>
            <li>كل مطعم بياناته منفصلة، وكل حساب مربوط بمطعم واحد.</li>
            <li>أكواد الانضمام بتتقفل على أي حساب يغلط فيها كتير، والمدير يقدر يغيرها.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}

type KeysInfo = { claude?: { set: boolean; masked: string }; gemini: { set: boolean; masked: string }; paypal: { set: boolean; clientId: string; mode: 'live' | 'sandbox' }; eleven?: { set: boolean; masked: string; voiceId: string; model: string } };

/** Gemini + PayPal + ElevenLabs keys: typed here (never in chat), stored on the server, shown back masked. */
function KeysCard() {
  const toast = useToast();
  const [info, setInfo] = useState<KeysInfo | null>(null);
  const [gem, setGem] = useState('');
  const [cl, setCl] = useState('');
  const [pid, setPid] = useState('');
  const [psec, setPsec] = useState('');
  const [ek, setEk] = useState('');
  const [ev, setEv] = useState('');
  const [mode, setMode] = useState<'live' | 'sandbox'>('live');
  const [busy, setBusy] = useState<string | null>(null);
  const [res, setRes] = useState<Record<string, { ok: boolean; message: string }>>({});
  const load = useCallback(async () => {
    try { const k = await call<KeysInfo>('platformKeysGet'); setInfo(k); setMode(k.paypal.mode); } catch (e) { toast('error', errorMessage(e)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);
  const save = async (k: string, data: Record<string, unknown>, after: () => void) => {
    setBusy(k);
    try { await call('platformKeysSet', data); after(); toast('ok', 'اتحفظ'); await load(); await test(k as 'claude' | 'gemini' | 'paypal' | 'eleven'); }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy(null);
  };
  const test = async (which: 'claude' | 'gemini' | 'paypal' | 'eleven') => {
    setBusy('t' + which);
    try { const r = await call<{ ok: boolean; message: string }>('platformKeysTest', { which }); setRes((x) => ({ ...x, [which]: r })); }
    catch (e) { setRes((x) => ({ ...x, [which]: { ok: false, message: errorMessage(e) } })); }
    setBusy(null);
  };
  return (
    <Card title="الربط والمفاتيح" subtitle="بتتحفظ على السيرفر بس — محدش يقدر يشوفها حتى إنت (بتظهر متخبية)" className="lg:col-span-2">
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <p className="font-bold">الذكاء الاصطناعي (Claude) — الأساسي</p>
          <p className="text-xs text-muted">الحالي: {info ? (info.claude?.set ? <b dir="ltr">{info.claude.masked}</b> : <span className="text-crimson">مش متحط</span>) : '…'}</p>
          <p className="text-xs text-muted">لما يتحط، كل خدمات الذكاء الاصطناعي (المساعد، قراءة المنيو، صور الجداول والسلف) بتشتغل بيه بدل Gemini. مفتاح API من console.anthropic.com بيبدأ بـ sk-ant-api.</p>
          <Input dir="ltr" type="password" placeholder="sk-ant-api…" value={cl} onChange={(e) => setCl(e.target.value)} autoComplete="off" />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" loading={busy === 'claude'} disabled={!cl.trim()} onClick={() => save('claude', { claudeKey: cl.trim() }, () => setCl(''))}>حفظ</Button>
            <Button size="sm" variant="secondary" loading={busy === 'tclaude'} onClick={() => test('claude')}>اختبار</Button>
          </div>
          {res.claude && <Alert tone={res.claude.ok ? 'ok' : 'error'}>{res.claude.message}</Alert>}
        </div>
        <div className="space-y-2">
          <p className="font-bold">الذكاء الاصطناعي (Google Gemini){info?.claude?.set ? ' — احتياطي' : ''}</p>
          <p className="text-xs text-muted">الحالي: {info ? (info.gemini.set ? <b dir="ltr">{info.gemini.masked}</b> : <span className="text-crimson">مش متحط</span>) : '…'}</p>
          <Input dir="ltr" type="password" placeholder="AIza… أو AQ.…" value={gem} onChange={(e) => setGem(e.target.value)} autoComplete="off" />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" loading={busy === 'gemini'} disabled={!gem.trim()} onClick={() => save('gemini', { geminiKey: gem.trim() }, () => setGem(''))}>حفظ</Button>
            <Button size="sm" variant="secondary" loading={busy === 'tgemini'} onClick={() => test('gemini')}>اختبار</Button>
          </div>
          {res.gemini && <Alert tone={res.gemini.ok ? 'ok' : 'error'}>{res.gemini.message}</Alert>}
        </div>
        <div className="space-y-2">
          <p className="font-bold">PayPal (استقبال الاشتراكات)</p>
          <p className="text-xs text-muted">الحالي: {info ? (info.paypal.set ? <><b dir="ltr">{info.paypal.clientId}</b> — {info.paypal.mode === 'live' ? 'حقيقي' : 'تجريبي'}</> : <span className="text-crimson">مش متحط</span>) : '…'}</p>
          <Input dir="ltr" placeholder="Client ID" value={pid} onChange={(e) => setPid(e.target.value)} autoComplete="off" />
          <Input dir="ltr" type="password" placeholder="Secret" value={psec} onChange={(e) => setPsec(e.target.value)} autoComplete="off" />
          <div className="flex gap-2 text-sm">
            {(['live', 'sandbox'] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)} className={cx('rounded-lg border px-3 py-1', mode === m ? 'border-teal bg-teal-soft text-teal' : 'border-line')}>{m === 'live' ? 'حقيقي (Live)' : 'تجريبي (Sandbox)'}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" loading={busy === 'paypal'} disabled={!(pid.trim() && psec.trim()) && mode === info?.paypal.mode}
              onClick={() => save('paypal', { paypalClientId: pid.trim() || undefined, paypalSecret: psec.trim() || undefined, paypalMode: mode }, () => { setPid(''); setPsec(''); })}>حفظ</Button>
            <Button size="sm" variant="secondary" loading={busy === 'tpaypal'} onClick={() => test('paypal')}>اختبار</Button>
          </div>
          {res.paypal && <Alert tone={res.paypal.ok ? 'ok' : 'error'}>{res.paypal.message}</Alert>}
        </div>
        <div className="space-y-2 md:col-span-2">
          <p className="font-bold">الصوت المصري (ElevenLabs)</p>
          <p className="text-xs text-muted">بيقرا الأسئلة وردود المساعد بصوت مصري طبيعي، وبيسمع الموظف لما يتكلم بالمايك. الحالي: {info ? (info.eleven?.set ? <b dir="ltr">{info.eleven.masked}</b> : <span className="text-crimson">مش متحط — الصوت مقفول</span>) : '…'}{info?.eleven && <> · الصوت: <b dir="ltr">{info.eleven.voiceId}</b></>}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input dir="ltr" type="password" placeholder="API Key (sk_…)" value={ek} onChange={(e) => setEk(e.target.value)} autoComplete="off" />
            <Input dir="ltr" placeholder="Voice ID (اختياري — سيبه فاضي للصوت المصري الافتراضي)" value={ev} onChange={(e) => setEv(e.target.value)} autoComplete="off" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" loading={busy === 'eleven'} disabled={!ek.trim() && !ev.trim()} onClick={() => save('eleven', { elevenKey: ek.trim() || undefined, elevenVoiceId: ev.trim() || undefined }, () => { setEk(''); setEv(''); })}>حفظ</Button>
            <Button size="sm" variant="secondary" loading={busy === 'televen'} onClick={() => test('eleven')}>اختبار</Button>
          </div>
          {res.eleven && <Alert tone={res.eleven.ok ? 'ok' : 'error'}>{res.eleven.message}</Alert>}
        </div>
      </div>
    </Card>
  );
}

/* ───────── Visitors (live) ───────── */

interface LiveVisitor { id: string; path: string; device: string; os: string; browser: string; country: string; city: string; geo: string; signedIn: boolean; role: string | null; restaurant: string | null; returning: boolean; startedMs: number; lastSeenMs: number; referrer: string }
interface VisitsData { nowMs: number; total: { sessions: number; visitors: number; since: string | null }; days: { day: string; sessions: number; newVisitors: number; byCountry: Record<string, number>; byDevice: Record<string, number> }[]; live: LiveVisitor[] }

const countryAr = (() => {
  let dn: Intl.DisplayNames | null = null;
  try { dn = new Intl.DisplayNames(['ar'], { type: 'region' }); } catch { /* old browser */ }
  return (cc: string) => (!cc || cc === 'unknown' ? 'غير معروف' : (dn?.of(cc.toUpperCase()) ?? cc));
})();
const flag = (cc: string) => (/^[A-Za-z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '🌐');
const DEVICE_AR: Record<string, string> = { mobile: 'موبايل', tablet: 'تابلت', desktop: 'كمبيوتر' };
const deviceIcon = (d: string) => (d === 'mobile' ? <Smartphone className="size-4" /> : d === 'tablet' ? <Tablet className="size-4" /> : <Monitor className="size-4" />);
const PAGE_AR: Record<string, string> = { '/': 'الرئيسية', '/about': 'صفحة التعريف', '/login': 'تسجيل الدخول', '/try': 'جرّب الديمو', '/pricing': 'الأسعار' };
const pageAr = (p: string) => PAGE_AR[p] ?? (p.startsWith('/try') ? 'جرّب الديمو' : p);
const ago = (ms: number) => { const m = Math.max(0, Math.round(ms / 60000)); return m < 1 ? 'لسه داخل' : m < 60 ? `من ${m} دقيقة` : `من ${Math.round(m / 60)} ساعة`; };

function VisitorsPage() {
  const [d, setD] = useState<VisitsData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    const load = () => call<VisitsData>('visitsOverview').then((x) => { if (on) { setD(x); setErr(null); } }).catch((e) => on && setErr(errorMessage(e)));
    load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 10_000);
    return () => { on = false; clearInterval(t); };
  }, []);
  if (err && !d) return <Alert tone="error">{err}</Alert>;
  if (!d) return <Spinner />;
  const todayKey = new Date(d.nowMs).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  const todayN = d.days.find((x) => x.day === todayKey)?.sessions ?? 0;
  const week = d.days.reduce((a, x) => a + x.sessions, 0);
  const sum = (k: 'byCountry' | 'byDevice') => {
    const m: Record<string, number> = {};
    d.days.forEach((x) => Object.entries(x[k]).forEach(([c, n]) => { m[c] = (m[c] ?? 0) + n; }));
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  };
  const countries = sum('byCountry'); const devices = sum('byDevice');
  const liveCountries = Object.entries(d.live.reduce<Record<string, number>>((m, v) => { const k = v.country || 'unknown'; m[k] = (m[k] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...d.days.map((x) => x.sessions));
  return (
    <>
      <Title title="الزوار — لايف" sub={`بيتحدّث لوحده كل 10 ثواني${d.total.since ? ` · العدّ شغال من ${d.total.since}` : ''}`} />
      <div className="grid gap-3 sm:grid-cols-4">
        <Card className="sm:col-span-1">
          <p className="text-sm text-muted">موجودين دلوقتي</p>
          <p className="mt-1 flex items-center gap-2 text-4xl font-extrabold num"><span className="relative flex size-3"><span className={cx('absolute inline-flex size-full rounded-full opacity-75', d.live.length ? 'animate-ping bg-emerald-500' : '')} /><span className={cx('relative inline-flex size-3 rounded-full', d.live.length ? 'bg-emerald-500' : 'bg-muted')} /></span>{d.live.length}</p>
        </Card>
        <Stat label="زيارات النهارده" value={todayN} />
        <Stat label="زيارات آخر 7 أيام" value={week} />
        <Stat label="إجمالي الزوار" value={`${d.total.visitors} زائر · ${d.total.sessions} زيارة`} />
      </div>

      <Card className="mt-4">
        <h3 className="mb-3 font-bold">مين في الموقع دلوقتي</h3>
        {liveCountries.length > 0 && <div className="mb-3 flex flex-wrap gap-2">{liveCountries.map(([c, n]) => <Badge key={c}>{flag(c)} {countryAr(c)} <span className="num">{n}</span></Badge>)}</div>}
        {!d.live.length ? <p className="py-6 text-center text-sm text-muted">مفيش حد في الموقع دلوقتي.</p> : (
          <ul className="divide-y divide-line text-sm">
            {d.live.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                <span className="min-w-40 font-semibold">{flag(v.country)} {countryAr(v.country)}{v.city ? ` — ${v.city}` : ''}{v.geo === 'tz' && <span className="text-[11px] font-normal text-muted"> (تقريبي)</span>}</span>
                <span className="flex items-center gap-1 text-muted">{deviceIcon(v.device)}{DEVICE_AR[v.device] ?? v.device} · {v.os} · {v.browser}</span>
                <span>{v.signedIn ? <Badge tone="teal">{v.restaurant ?? 'مسجّل'}{v.role ? ` · ${roleLabel(v.role as AccessRole)}` : ''}</Badge> : <Badge>{v.returning ? 'زائر راجع' : 'زائر جديد'}</Badge>}</span>
                <span className="text-muted">بيتفرج على: <b className="text-ink">{pageAr(v.path)}</b></span>
                {v.referrer && <span className="text-xs text-muted">جاي من {v.referrer}</span>}
                <span className="ms-auto text-xs text-muted">{ago(d.nowMs - v.startedMs)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card>
          <h3 className="mb-3 font-bold">الزيارات آخر 7 أيام</h3>
          {!d.days.length ? <p className="text-sm text-muted">لسه مفيش زيارات متسجلة.</p> : (
            <ul className="space-y-1.5 text-sm">{d.days.map((x) => (
              <li key={x.day} className="flex items-center gap-2"><span className="w-20 text-xs text-muted num">{x.day.slice(5)}</span><span className="h-3 rounded bg-teal" style={{ width: `${Math.max(4, (x.sessions / max) * 100)}%` }} /><span className="num">{x.sessions}</span></li>
            ))}</ul>
          )}
        </Card>
        <Card>
          <h3 className="mb-3 font-bold">أكتر البلاد (7 أيام)</h3>
          <ul className="space-y-1.5 text-sm">{countries.slice(0, 10).map(([c, n]) => <li key={c} className="flex justify-between"><span>{flag(c)} {countryAr(c)}</span><span className="num">{n}</span></li>)}</ul>
        </Card>
        <Card>
          <h3 className="mb-3 font-bold">الأجهزة (7 أيام)</h3>
          <ul className="space-y-1.5 text-sm">{devices.map(([k, n]) => <li key={k} className="flex items-center justify-between"><span className="flex items-center gap-1">{deviceIcon(k)}{DEVICE_AR[k] ?? k}</span><span className="num">{n}</span></li>)}</ul>
        </Card>
      </div>
      <p className="mt-3 text-xs text-muted">البلد والمدينة من عنوان الـIP عن طريق خدمة خارجية (من غير GPS، والـIP مش بيتحفظ عندنا). «تقريبي» = الخدمة مردتش فعرفناها من توقيت الجهاز. إنت مش بتتحسب في الأرقام.</p>
    </>
  );
}
