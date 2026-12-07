import { useCallback, useEffect, useMemo, useState } from 'react';
import { Crown, Store, Users, Clock, Ban, CheckCircle2, RefreshCw, Search, Gift, CalendarPlus } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Checkbox, Input, PageHeader, Spinner, Stat, Textarea, useToast } from '@/components/ui';
import { PLANS, trialDaysLeft, type RestaurantPlan } from '@shared/plans';

type Row = {
  id: string; name: string; city: string; phone: string; ownerEmail: string | null; createdAtMs: number | null;
  plan: RestaurantPlan | null; active: boolean; branchCount: number; employees: number;
  suspended: boolean; approval: 'approved' | 'pending' | 'rejected'; joinCode: string; setupDone: boolean; note: string;
};
type Overview = { restaurants: Row[]; requireApproval: boolean };
type Filter = 'all' | 'review' | 'trial' | 'paid' | 'expired' | 'stopped';

const fmtDate = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }) : '—');

function planLabel(r: Row) {
  const p = r.plan;
  if (!p) return { text: 'بدون خطة', tone: 'neutral' as const };
  if (p.status === 'lifetime') return { text: 'مدى الحياة', tone: 'ok' as const };
  if (p.status === 'trial') return { text: r.active ? `تجربة — باقي ${trialDaysLeft(p)} يوم` : 'التجربة خلصت', tone: r.active ? ('gold' as const) : ('crimson' as const) };
  const name = PLANS[p.tier as 'starter' | 'pro']?.nameAr ?? p.tier;
  return { text: r.active ? `${name}${p.paidThroughMs ? ` لحد ${fmtDate(p.paidThroughMs)}` : ''}` : `${name} — منتهي`, tone: r.active ? ('teal' as const) : ('crimson' as const) };
}

const isPaid = (r: Row) => r.active && (r.plan?.status === 'active' || r.plan?.status === 'lifetime');

export default function PlatformAdmin() {
  const toast = useToast();
  const [data, setData] = useState<Overview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    try { setErr(null); setData(await call<Overview>('platformOverview')); } catch (e) { setErr(errorMessage(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = useCallback(async (payload: Record<string, unknown>, okMsg: string) => {
    try { await call('platformAction', payload); toast('ok', okMsg); await load(); } catch (e) { toast('error', errorMessage(e)); }
  }, [load, toast]);

  const rows = data?.restaurants ?? [];
  const counts = useMemo(() => ({
    all: rows.length,
    review: rows.filter((r) => r.approval === 'pending').length,
    trial: rows.filter((r) => r.plan?.status === 'trial' && r.active).length,
    paid: rows.filter(isPaid).length,
    expired: rows.filter((r) => !r.active).length,
    stopped: rows.filter((r) => r.suspended || r.approval === 'rejected').length,
    employees: rows.reduce((s, r) => s + r.employees, 0),
  }), [rows]);

  const shown = rows.filter((r) => {
    const t = q.trim().toLowerCase();
    if (t && !`${r.name} ${r.ownerEmail ?? ''} ${r.city} ${r.joinCode}`.toLowerCase().includes(t)) return false;
    switch (filter) {
      case 'review': return r.approval === 'pending';
      case 'trial': return r.plan?.status === 'trial' && r.active;
      case 'paid': return isPaid(r);
      case 'expired': return !r.active;
      case 'stopped': return r.suspended || r.approval === 'rejected';
      default: return true;
    }
  });

  if (err) return <Alert tone="error" title="تعذر تحميل اللوحة">{err}</Alert>;
  if (!data) return <Spinner label="بنجيب بيانات المطاعم…" />;

  const tabs: [Filter, string, number][] = [['all', 'الكل', counts.all], ['review', 'طلبات جديدة', counts.review], ['trial', 'تجربة', counts.trial], ['paid', 'مشتركين', counts.paid], ['expired', 'منتهي', counts.expired], ['stopped', 'موقوف', counts.stopped]];

  return (
    <div className="space-y-4">
      <PageHeader title="لوحة صاحب المنصة" subtitle="كل المطاعم المشتركة في Servio والتحكم فيها" icon={<Crown className="size-6" />}
        actions={<Button variant="secondary" size="sm" onClick={load}><RefreshCw className="size-4" />تحديث</Button>} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="المطاعم" value={counts.all} icon={<Store className="size-5" />} />
        <Stat label="مشتركين" value={counts.paid} icon={<CheckCircle2 className="size-5" />} />
        <Stat label="في التجربة" value={counts.trial} icon={<Clock className="size-5" />} tone="gold" />
        <Stat label="موظفين على المنصة" value={counts.employees} icon={<Users className="size-5" />} />
      </div>

      <Card title="تسجيل المطاعم الجديدة">
        <Checkbox checked={data.requireApproval} label="المطعم الجديد ميشتغلش غير بعد موافقتي"
          onChange={(v: boolean) => act({ action: 'setRequireApproval', value: v }, v ? 'المطاعم الجديدة هتستنى موافقتك' : 'المطاعم الجديدة هتشتغل علطول')} />
        <p className="mt-1 text-xs text-muted">لو مقفول: أي مطعم يسجل بياخد تجربة {14} يوم علطول.</p>
      </Card>

      {counts.review > 0 && <Alert tone="warn" title={`في ${counts.review} مطعم مستني موافقتك`}>اضغط "طلبات جديدة" تحت.</Alert>}

      <div className="flex flex-wrap items-center gap-2">
        {tabs.map(([k, label, n]) => (
          <button key={k} onClick={() => setFilter(k)} className={`rounded-full border px-3 py-1 text-sm font-semibold ${filter === k ? 'border-teal bg-teal-soft text-teal' : 'border-line text-muted'}`}>{label} <span className="num">({n})</span></button>
        ))}
        <div className="relative ms-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="دور باسم المطعم أو الإيميل" className="ps-9" />
        </div>
      </div>

      {shown.length === 0 ? <Card><p className="text-center text-sm text-muted">مفيش مطاعم هنا.</p></Card> : (
        <div className="grid gap-3 lg:grid-cols-2">
          {shown.map((r) => <RestaurantCard key={r.id} r={r} act={act} />)}
        </div>
      )}
    </div>
  );
}

function RestaurantCard({ r, act }: { r: Row; act: (p: Record<string, unknown>, ok: string) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [days, setDays] = useState('14');
  const [months, setMonths] = useState('1');
  const [note, setNote] = useState(r.note);
  const [open, setOpen] = useState(false);
  const pl = planLabel(r);
  const run = async (p: Record<string, unknown>, ok: string, confirmMsg?: string) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setBusy(true); await act({ rid: r.id, ...p }, ok); setBusy(false);
  };

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-lg font-bold">{r.name}</p>
          <p dir="ltr" className="truncate text-end text-xs text-muted">{r.ownerEmail ?? '—'}</p>
        </div>
        <div className="flex flex-wrap gap-1">
          {r.approval === 'pending' && <Badge tone="gold"><Clock className="size-3" />مستني موافقة</Badge>}
          {(r.suspended || r.approval === 'rejected') && <Badge tone="crimson"><Ban className="size-3" />موقوف</Badge>}
          <Badge tone={pl.tone}>{pl.text}</Badge>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-muted">الموظفين</dt><dd className="num font-semibold">{r.employees}</dd></div>
        <div><dt className="text-xs text-muted">الفروع</dt><dd className="num font-semibold">{r.branchCount}</dd></div>
        <div><dt className="text-xs text-muted">سجل في</dt><dd className="font-semibold">{fmtDate(r.createdAtMs)}</dd></div>
        <div><dt className="text-xs text-muted">كود الانضمام</dt><dd dir="ltr" className="text-end font-semibold sm:text-start">{r.joinCode || '—'}</dd></div>
        <div><dt className="text-xs text-muted">المدينة / التليفون</dt><dd className="font-semibold">{[r.city, r.phone].filter(Boolean).join(' · ') || '—'}</dd></div>
        <div><dt className="text-xs text-muted">الإعداد</dt><dd className="font-semibold">{r.setupDone ? 'خلص' : 'لسه'}</dd></div>
      </dl>

      <div className="mt-3 flex flex-wrap gap-2">
        {r.approval === 'pending' && <>
          <Button size="sm" loading={busy} onClick={() => run({ action: 'approve' }, 'المطعم اتفعل')}><CheckCircle2 className="size-4" />موافقة</Button>
          <Button size="sm" variant="secondary" loading={busy} onClick={() => run({ action: 'reject' }, 'اترفض', `ترفض "${r.name}"؟`)}>رفض</Button>
        </>}
        {r.approval !== 'pending' && (r.suspended || r.approval === 'rejected'
          ? <Button size="sm" loading={busy} onClick={() => run({ action: 'activate' }, 'المطعم رجع يشتغل')}>تفعيل المطعم</Button>
          : <Button size="sm" variant="secondary" loading={busy} onClick={() => run({ action: 'suspend' }, 'المطعم اتوقف', `توقف "${r.name}"؟ كل موظفينه مش هيقدروا يدخلوا.`)}><Ban className="size-4" />إيقاف</Button>)}
        <Button size="sm" variant="ghost" onClick={() => setOpen((v) => !v)}>{open ? 'إخفاء' : 'الاشتراك والملاحظات'}</Button>
      </div>

      {open && (
        <div className="mt-3 space-y-3 border-t border-line pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <CalendarPlus className="size-4 text-gold" /><span className="text-sm">مد التجربة</span>
            <Input type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} className="w-20" />
            <span className="text-sm text-muted">يوم</span>
            <Button size="sm" variant="secondary" loading={busy} onClick={() => run({ action: 'extendTrial', days: Number(days) }, `التجربة اتمدت ${days} يوم`)}>مد</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Gift className="size-4 text-teal" /><span className="text-sm">ادّيله اشتراك</span>
            <Input type="number" min={1} max={36} value={months} onChange={(e) => setMonths(e.target.value)} className="w-20" />
            <span className="text-sm text-muted">شهر</span>
            <Button size="sm" variant="secondary" loading={busy} onClick={() => run({ action: 'grant', tier: 'starter', months: Number(months) }, 'اتفعلت الأساسية')}>الأساسية</Button>
            <Button size="sm" variant="secondary" loading={busy} onClick={() => run({ action: 'grant', tier: 'pro', months: Number(months) }, 'اتفعلت الاحترافية')}>الاحترافية</Button>
            <Button size="sm" variant="secondary" loading={busy} onClick={() => run({ action: 'grant', tier: 'lifetime' }, 'بقى مدى الحياة', `تدي "${r.name}" اشتراك مجاني مدى الحياة؟`)}>مدى الحياة</Button>
          </div>
          <div className="space-y-2">
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="ملاحظة ليك عن المطعم ده (محدش غيرك بيشوفها)" />
            <Button size="sm" variant="ghost" loading={busy} onClick={() => run({ action: 'note', note }, 'الملاحظة اتحفظت')}>حفظ الملاحظة</Button>
          </div>
        </div>
      )}
    </Card>
  );
}
