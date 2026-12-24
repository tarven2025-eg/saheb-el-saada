import { SetupChecklist } from '@/components/SetupChecklist';
import { prepareMenuFiles } from '@/lib/menuFiles';
import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { Store, Copy, XCircle, Plus, Sparkles, Upload, CreditCard, MessageCircle, RefreshCw, ShieldCheck, ImagePlus, Trash2 } from 'lucide-react';
import { shrinkLogo } from '@/lib/image';
import { useAuth } from '@/lib/auth';
import { useBranch, ALL, MAIN_BRANCH } from '@/lib/branch';
import { useCollection } from '@/lib/hooks';
import { call, db, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Checkbox, Field, Input, PageHeader, Spinner, Textarea, useToast } from '@/components/ui';
import { PLANS, EXTRA_BRANCH_EGP, fmtEgp, usdOf, trialDaysLeft, planActive, paidExtraBranches, freeBranchesOf, type RestaurantPlan } from '@shared/plans';

type RestaurantDoc = { name: string; joinCode: string; plan: RestaurantPlan; ownerUid: string; joinPolicy?: { autoLink?: boolean }; setup?: { status: string; profile?: { summaryAr?: string }; menuItems?: number }; logo?: string };
type Branch = { id: string; nameAr: string; code: string; active: boolean };

const joinLink = (code: string) => `${window.location.origin}/join/${code}`;

export default function Restaurant() {
  const { rid, can } = useAuth();
  const toast = useToast();
  const [r, setR] = useState<RestaurantDoc | null>(null);
  const branches = useCollection<Branch>('branches', [], 'branches');
  useEffect(() => (rid ? onSnapshot(doc(db, 'restaurants', rid), (s) => setR(s.exists() ? (s.data() as RestaurantDoc) : null), () => setR(null)) : undefined), [rid]);
  if (!r) return <Spinner />;
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); toast('ok', 'اتنسخ'); } catch { toast('error', 'انسخه يدوي'); } };
  const days = trialDaysLeft(r.plan);

  return (
    <div className="space-y-4">
      <PageHeader title={r.name} subtitle="بيانات المطعم والفروع والاشتراك" icon={<Store className="size-6" />} />
      <SetupChecklist />
      {!planActive(r.plan) && <Alert tone="error" title="الاشتراك انتهى">الموظفين مش هيقدروا يكملوا تدريب لحد ما تجدد الاشتراك.</Alert>}

      {rid !== 'saada' && rid !== 'demo' && <LogoCard name={r.name} logo={typeof r.logo === 'string' ? r.logo : null} />}

      <Card title="انضمام الموظفين" subtitle="ابعت اللينك أو الكود للموظفين — كل واحد يدخل بجوجل ويكتب كوده مرة واحدة">
        <div className="space-y-2">
          {r.joinCode ? <>
          <div className="flex flex-wrap items-center gap-2"><span className="text-sm text-muted">كود المطعم:</span><b dir="ltr" className="text-xl tracking-widest">{r.joinCode}</b><Button size="sm" variant="ghost" onClick={() => copy(r.joinCode)}><Copy className="size-4" /></Button></div>
          <div className="flex flex-wrap items-center gap-2"><span dir="ltr" className="break-all text-sm">{joinLink(r.joinCode)}</span><Button size="sm" variant="secondary" onClick={() => copy(joinLink(r.joinCode))}><Copy className="size-4" />نسخ اللينك</Button>
            <a className="inline-flex items-center gap-1 text-sm text-teal" href={`https://wa.me/?text=${encodeURIComponent(`ادخل على تدريب ${r.name}: ${joinLink(r.joinCode)}`)}`} target="_blank" rel="noreferrer"><MessageCircle className="size-4" />واتساب</a></div>
          </> : <p className="text-sm text-muted">كود الانضمام لسه مش جاهز — دوس «كود جديد» تحت.</p>}
          <p className="text-xs text-muted">المديرين: ضيفهم من صفحة الموظفين بإيميلهم، وهيدخلوا علطول بنفس الإيميل.</p>
        </div>
        <JoinSecurity autoLink={r.joinPolicy?.autoLink !== false} />
      </Card>

      <AiSetup main={r.setup} />

      <Card title="الفروع" subtitle="كل فرع ليه كود انضمام خاص — الموظف بيتسجل على فرعه تلقائي">
        {branches.loading ? <Spinner /> : (
          <ul className="divide-y divide-line">
            {branches.data.filter((b) => b.active).map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-medium">{b.nameAr}</span>
                <span className="flex items-center gap-2"><b dir="ltr">{b.code}</b><Button size="sm" variant="ghost" onClick={() => copy(joinLink(b.code))}><Copy className="size-4" />لينك</Button><RotateButton branchId={b.id} /></span>
              </li>
            ))}
          </ul>
        )}
        {can('gm') && <AddBranch />}
      </Card>

      {can('gm') && <Subscription plan={r.plan} days={days} branches={Math.max(1, branches.data?.filter((b) => b.active).length ?? 1)} />}
    </div>
  );
}

function RotateButton({ branchId }: { branchId?: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button size="sm" variant="ghost" loading={busy} title="كود جديد — القديم يبطل" onClick={async () => {
      if (!window.confirm('هنعمل كود جديد والقديم هيبطل فورًا. الموظفين اللي دخلوا قبل كده مش هيتأثروا. نكمل؟')) return;
      setBusy(true);
      try { const r = await call<{ joinCode: string }>('rotateJoinCode', branchId ? { branchId } : {}); toast('ok', `الكود الجديد: ${r.joinCode}`); }
      catch (e) { toast('error', errorMessage(e)); }
      setBusy(false);
    }}><RefreshCw className="size-4" />كود جديد</Button>
  );
}

function JoinSecurity({ autoLink }: { autoLink: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <div className="mt-4 space-y-2 rounded-xl border border-line bg-canvas p-3">
      <p className="flex items-center gap-2 text-sm font-bold"><ShieldCheck className="size-4 text-teal" />أمان الدخول</p>
      <ul className="list-disc space-y-1 ps-5 text-xs text-muted">
        <li>كود المطعم لوحده مش بيدخّل حد: لازم كود موظف موجود في كشفك واسمه مطابق.</li>
        <li>أي حساب يغلط في الكود كذا مرة بيتقفل ساعة.</li>
        <li>كل ما موظف يدخل بنفسه بيوصلك إشعار، ولو مش هو افصل حسابه من ملفه.</li>
      </ul>
      <Checkbox checked={!autoLink} disabled={busy} label="ماحدش يدخل غير بموافقتي (حتى لو الكود والاسم مطابقين)" onChange={async (v) => {
        setBusy(true);
        try { await call('setJoinPolicy', { autoLink: !v }); toast('ok', v ? 'كل طلب انضمام هيستنى موافقتك' : 'المطابقين للكشف هيدخلوا علطول'); }
        catch (e) { toast('error', errorMessage(e)); }
        setBusy(false);
      }} />
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">الكود اتسرب؟ <RotateButton /></div>
    </div>
  );
}

function AddBranch() {
  const toast = useToast();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="mt-3 flex gap-2">
      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الفرع الجديد" />
      <Button loading={busy} disabled={name.trim().length < 2} onClick={async () => {
        setBusy(true);
        try { const r = await call<{ joinCode: string }>('addBranch', { nameAr: name }); toast('ok', `الفرع اتعمل — كوده ${r.joinCode}`); setName(''); }
        catch (e) { toast('error', errorMessage(e)); }
        setBusy(false);
      }}><Plus className="size-4" />إضافة فرع</Button>
    </div>
  );
}

type SetupInfo = { status?: string; profile?: { summaryAr?: string }; menuItems?: number } | undefined;
function AiSetup({ main }: { main: SetupInfo }) {
  const toast = useToast();
  // Each branch can be set up on its own (its own menu, service and billing) — or follow the main branch.
  const { branches, selected } = useBranch();
  const [target, setTarget] = useState(selected !== ALL ? selected : MAIN_BRANCH);
  const tb = branches.find((b) => b.id === target);
  const isMain = target === MAIN_BRANCH;
  const info: SetupInfo = isMain ? main : tb?.setup;
  const done = info?.status === 'done', summary = info?.profile?.summaryAr, items = info?.menuItems;
  const [files, setFiles] = useState<File[]>([]);
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState('');
  const total = files.reduce((n, f) => n + f.size, 0);
  async function run() {
    setBusy(true);
    try {
      const payload = files.length ? await prepareMenuFiles(files, setStep) : [];
      setStep('الذكاء الاصطناعي بيقرا المنيو… ده ممكن ياخد دقيقة أو اتنين، متقفلش الصفحة.');
      const r = await call<{ items: number; categories: number }>('setupRestaurantAI', { files: payload, description: desc, branchId: isMain ? null : target });
      toast('ok', r.items ? `تمام — اتضاف ${r.items} صنف في ${r.categories} قسم` : 'تمام — اتظبط ملف المطعم');
      setTimeout(() => window.location.reload(), 1200);
    } catch (e) { toast('error', e instanceof Error && !('code' in e) ? e.message : errorMessage(e)); }
    setBusy(false); setStep('');
  }
  return (
    <Card title="تجهيز الموقع لمطعمك بالذكاء الاصطناعي" subtitle="ارفع المنيو واكتب إزاي المطعم بيشتغل — والموقع هيتظبط لوحده: المنيو بالأسعار، أسئلة التدريب اليومي على أصنافك، الخدمة والضريبة">
      {branches.length > 1 && (
        <label className="mb-3 block text-sm font-bold">
          التجهيز ده لـ
          <select className="mt-1 h-10 w-full rounded-xl border border-line bg-surface px-2" value={target} onChange={(e) => setTarget(e.target.value)} aria-label="الفرع اللي هتجهّزه">
            {branches.map((b) => <option key={b.id} value={b.id}>{b.nameAr}</option>)}
          </select>
          <span className="mt-1 block text-xs font-normal text-muted">{isMain ? 'الفرع الرئيسي — وكل فرع ما اتجهزش لوحده بيمشي عليه.' : tb?.content === 'own' ? 'الفرع ده ليه منيو وطريقة خدمة خاصين بيه — موظفينه بيتدربوا ويتسألوا عليهم.' : 'الفرع ده لسه ماشي على منيو الفرع الرئيسي. جهّزه هنا وهيبقى ليه منيو وأسئلة وخدمة خاصين بيه.'}</span>
        </label>
      )}
      {done && <div className="mb-3"><Alert tone="ok" title={isMain ? 'مطعمك متجهّز' : `${tb?.nameAr ?? 'الفرع'} متجهّز`}>{summary} {items ? `— ${items} صنف في المنيو.` : ''} تقدر تعيد التجهيز في أي وقت.</Alert></div>}
      {!done && <div className="mb-3"><Alert tone="info" title="أول خطوة بعد ما عملت مطعمك">من غير المنيو، التدريب اليومي هيكون على الخدمة والوظايف بس. ارفعه والفريق يبدأ يتدرب على أصنافك إنت.</Alert></div>}
      <div className="space-y-3">
        <Field label="المنيو (PDF أو صور الصفحات — أي حجم)">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line p-3 text-sm">
            <Upload className="size-4" />{files.length ? files.map((f) => f.name).join('، ') : 'اختار ملف المنيو أو صور الصفحات'}
            <input type="file" multiple accept="application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
          </label>
          {files.length > 0 && <p className="mt-1 text-xs text-muted">{files.length} ملف — {(total / 1048576).toFixed(1)} ميجا. الملفات الكبيرة بتتضغط لوحدها قبل الرفع.</p>}
        </Field>
        <Field label="اوصف مطعمك وطريقة شغله" hint="نوع الأكل، طريقة الخدمة، الوظايف، قواعد مهمة (مثلاً: الويتر بيرحب في أول دقيقة، الطلب بيتأكد قدام الضيف، الخدمة 12% والضريبة 14%…)">
          <Textarea rows={5} value={desc} onChange={(e) => setDesc(e.target.value)} />
        </Field>
        <Button loading={busy} onClick={run} disabled={!files.length && desc.trim().length < 20}><Sparkles className="size-4" />جهّز الموقع</Button>
        {busy && step && <p className="text-xs text-muted">{step}</p>}
      </div>
    </Card>
  );
}

/** Restaurant logo: the manager / GM uploads it once and every employee sees it. */
function LogoCard({ name, logo }: { name: string; logo: string | null }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try { await call('setRestaurantLogo', { logo: await shrinkLogo(file) }); toast('ok', 'اللوجو اتحفظ — الموظفين هيشوفوه دلوقتي'); }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  };
  const remove = async () => {
    if (!confirm('تشيل اللوجو؟ هيرجع يظهر أول حرف من اسم المطعم.')) return;
    setBusy(true);
    try { await call('setRestaurantLogo', { logo: null }); toast('ok', 'اللوجو اتشال'); } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  };
  return (
    <Card title="لوجو المطعم" subtitle="بيظهر لكل الموظفين فوق في الموقع، وفي صفحة الانضمام، والشهادات وورق القبض">
      <div className="flex flex-wrap items-center gap-4">
        <div className="grid h-24 w-48 place-items-center rounded-xl border border-dashed border-line bg-canvas p-2">
          {logo ? <img src={logo} alt={name} className="max-h-20 max-w-full object-contain" /> : <span className="grid size-14 place-items-center rounded-xl bg-gradient-to-br from-teal to-teal-2 text-2xl font-black text-white">{name.trim().charAt(0) || 'S'}</span>}
        </div>
        <div className="space-y-2">
          <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal px-4 py-2 text-sm font-bold text-white ${busy ? 'pointer-events-none opacity-60' : ''}`}>
            <ImagePlus className="size-4" />{busy ? 'بنحفظ…' : logo ? 'غيّر اللوجو' : 'ارفع لوجو المطعم'}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {logo && <Button size="sm" variant="ghost" disabled={busy} onClick={remove}><Trash2 className="size-4" />شيل اللوجو</Button>}
          <p className="text-xs text-muted">PNG أو JPG — الأحسن صورة بخلفية شفافة. الموقع بيصغّرها لوحده.</p>
        </div>
      </div>
    </Card>
  );
}

/** Lifetime (free) account: the first branch is free, each extra branch is a monthly PayPal subscription. */
function LifetimeBranches({ plan, branches, extra, setExtra, busy, subscribe, cancel }: {
  plan: RestaurantPlan; branches: number; extra: number; setExtra: (n: number) => void; busy: string | null;
  subscribe: (t: 'branches') => void; cancel: () => void;
}) {
  const paid = paidExtraBranches(plan);
  const free = 1 + freeBranchesOf(plan);
  const running = !!plan.paypalSubscriptionId && paid > 0;
  const until = plan.branchesPaidThroughMs ? new Date(plan.branchesPaidThroughMs).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const n = Math.max(1, extra);
  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted">مطعمك مفعّل مدى الحياة — <b className="text-ink">{free > 1 ? `أول ${free} فروع مجانًا` : 'الفرع الأول مجاني'}</b>. كل فرع زيادة بـ <b className="text-ink">{fmtEgp(EXTRA_BRANCH_EGP)}</b> في الشهر.</p>
      <p>الفروع دلوقتي: <b>{branches}</b> — المسموح: <b>{free + paid}</b>{paid > 0 && until && <span className="text-xs text-muted"> ({running ? 'التجديد الجاي' : 'شغال لحد'} {until})</span>}</p>
      {running ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">مشترك في {paid} فرع زيادة. عايز تغير العدد؟ الغي الاشتراك الحالي وبعدين اشترك بالعدد الجديد.
          <Button size="sm" variant="ghost" loading={busy === 'cancel'} onClick={cancel}><XCircle className="size-4" />إلغاء اشتراك الفروع</Button></div>
      ) : (
        <div className="rounded-xl border border-line p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span>عدد الفروع الزيادة:</span>
            <Input type="number" min={1} max={20} value={n} onChange={(e) => setExtra(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} className="w-20" />
          </div>
          <p className="mt-2 text-2xl font-black">{fmtEgp(n * EXTRA_BRANCH_EGP)}<span className="text-sm font-normal text-muted"> / شهر</span></p>
          <p className="text-[11px] text-muted">بيتدفع على PayPal بما يعادلها: <span dir="ltr">${usdOf(n * EXTRA_BRANCH_EGP)}</span></p>
          <Button className="mt-3 w-full" loading={busy === 'branches'} disabled={!!busy} onClick={() => subscribe('branches')}>اشترك في الفروع بـ PayPal</Button>
        </div>
      )}
    </div>
  );
}

/** Plans + PayPal checkout. Only the restaurant's GM sees it. */
function Subscription({ plan, days, branches }: { plan: RestaurantPlan; days: number | null; branches: number }) {
  const toast = useToast();
  const [extra, setExtra] = useState(Math.max(0, branches - 1 - freeBranchesOf(plan)));
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ tone: 'ok' | 'info' | 'error'; text: string } | null>(null);
  const live = plan.status === 'active' && !!plan.paypalSubscriptionId && planActive(plan);

  // back from PayPal: confirm the subscription
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const back = q.get('paypal');
    if (!back) return;
    window.history.replaceState(null, '', window.location.pathname);
    if (back === 'cancel') { setNote({ tone: 'info', text: 'لغيت الدفع — مفيش فلوس اتسحبت.' }); return; }
    setBusy('confirm');
    call<{ status: string }>('paypalConfirm', { subscriptionId: q.get('subscription_id') ?? undefined })
      .then((r) => setNote(r.status === 'active' ? { tone: 'ok', text: 'الاشتراك اتفعّل ✔ شكرًا!' } : { tone: 'info', text: 'PayPal لسه بيأكد الدفع — هيتفعل لوحده خلال دقايق.' }))
      .catch((e) => setNote({ tone: 'error', text: errorMessage(e) }))
      .finally(() => setBusy(null));
  }, []);

  const subscribe = async (tier: 'starter' | 'pro' | 'branches') => {
    setBusy(tier);
    try {
      const r = await call<{ approveUrl: string }>('paypalSubscribe', { tier, extraBranches: extra, origin: window.location.origin });
      window.location.href = r.approveUrl;
    } catch (e) { toast('error', errorMessage(e)); setBusy(null); }
  };
  const cancel = async () => {
    if (!confirm('متأكد إنك عايز تلغي الاشتراك؟ هيفضل شغال لحد آخر يوم مدفوع.')) return;
    setBusy('cancel');
    try { await call('paypalCancel'); toast('ok', 'الاشتراك اتلغى — شغال لحد آخر يوم مدفوع'); } catch (e) { toast('error', errorMessage(e)); }
    setBusy(null);
  };
  const until = plan.paidThroughMs ? new Date(plan.paidThroughMs).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }) : null;

  return (
    <Card title="الاشتراك" subtitle="الدفع بـ PayPal أو أي كارت فيزا/ماستر — بيتجدد كل شهر لوحده وتقدر تلغيه في أي وقت">
      <div className="mb-3 flex flex-wrap items-center gap-2"><CreditCard className="size-5 text-gold" />
        {plan.status === 'trial' ? <Badge tone="gold">تجربة مجانية — باقي {days} يوم</Badge>
          : plan.status === 'lifetime' ? <Badge tone="ok">مفعّل دايمًا</Badge>
          : <Badge tone={planActive(plan) ? 'ok' : 'crimson'}>{PLANS[plan.tier as 'starter' | 'pro']?.nameAr ?? plan.tier}{plan.status === 'canceled' ? ' — ملغي' : ''}</Badge>}
        {until && plan.status !== 'trial' && plan.status !== 'lifetime' && <span className="text-xs text-muted">{plan.status === 'canceled' ? 'شغال لحد' : 'التجديد الجاي'} {until}</span>}
      </div>
      {busy === 'confirm' && <Alert tone="info">بنأكد الدفع مع PayPal…</Alert>}
      {note && <div className="mb-3"><Alert tone={note.tone}>{note.text}</Alert></div>}
      {plan.status === 'lifetime' ? <LifetimeBranches plan={plan} branches={branches} extra={extra} setExtra={setExtra} busy={busy} subscribe={subscribe} cancel={cancel} /> : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span>فروع زيادة عن الأول:</span>
            <Input type="number" min={0} max={20} value={extra} onChange={(e) => setExtra(Math.max(0, Math.min(20, Number(e.target.value) || 0)))} className="w-20" disabled={live} />
            <span className="text-xs text-muted">({fmtEgp(EXTRA_BRANCH_EGP)} لكل فرع في الشهر)</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((k) => {
              const current = live && plan.tier === k;
              return (
                <div key={k} className={`rounded-xl border p-3 ${current ? 'border-teal bg-teal-soft/40' : 'border-line'}`}>
                  <p className="font-bold">{PLANS[k].nameAr} {current && <Badge tone="teal">باقتك</Badge>}</p>
                  <p className="text-2xl font-black">{fmtEgp(PLANS[k].priceEgp + extra * EXTRA_BRANCH_EGP)}<span className="text-sm font-normal text-muted"> / شهر</span></p><p className="text-[11px] text-muted">بيتدفع على PayPal بما يعادلها: <span dir="ltr">${usdOf(PLANS[k].priceEgp + extra * EXTRA_BRANCH_EGP)}</span></p>
                  <ul className="mt-2 list-disc ps-5 text-sm text-muted">{PLANS[k].featuresAr.map((f) => <li key={f}>{f}</li>)}</ul>
                  {!current && <Button className="mt-3 w-full" loading={busy === k} disabled={!!busy || live} onClick={() => subscribe(k)}>اشترك بـ PayPal</Button>}
                </div>
              );
            })}
          </div>
          {live && <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">عايز تغير الباقة؟ الغي الحالية الأول وبعدين اشترك في الجديدة.
            <Button size="sm" variant="ghost" loading={busy === 'cancel'} onClick={cancel}><XCircle className="size-4" />إلغاء الاشتراك</Button></div>}
        </>
      )}
    </Card>
  );
}
