import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { Store, Copy, Plus, Sparkles, Upload, CreditCard, MessageCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection } from '@/lib/hooks';
import { call, db, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Checkbox, Field, Input, PageHeader, Spinner, Textarea, useToast } from '@/components/ui';
import { PLANS, EXTRA_BRANCH_USD, trialDaysLeft, planActive, type RestaurantPlan } from '@shared/plans';

type RestaurantDoc = { name: string; joinCode: string; plan: RestaurantPlan; ownerUid: string; joinPolicy?: { autoLink?: boolean }; setup?: { status: string; profile?: { summaryAr?: string }; menuItems?: number } };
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
      {!planActive(r.plan) && <Alert tone="error" title="الاشتراك انتهى">الموظفين مش هيقدروا يكملوا تدريب لحد ما تجدد الاشتراك.</Alert>}

      <Card title="انضمام الموظفين" subtitle="ابعت اللينك أو الكود للموظفين — كل واحد يدخل بجوجل ويكتب كوده مرة واحدة">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2"><span className="text-sm text-muted">كود المطعم:</span><b dir="ltr" className="text-xl tracking-widest">{r.joinCode}</b><Button size="sm" variant="ghost" onClick={() => copy(r.joinCode)}><Copy className="size-4" /></Button></div>
          <div className="flex flex-wrap items-center gap-2"><span dir="ltr" className="break-all text-sm">{joinLink(r.joinCode)}</span><Button size="sm" variant="secondary" onClick={() => copy(joinLink(r.joinCode))}><Copy className="size-4" />نسخ اللينك</Button>
            <a className="inline-flex items-center gap-1 text-sm text-teal" href={`https://wa.me/?text=${encodeURIComponent(`ادخل على تدريب ${r.name}: ${joinLink(r.joinCode)}`)}`} target="_blank" rel="noreferrer"><MessageCircle className="size-4" />واتساب</a></div>
          <p className="text-xs text-muted">المديرين: ضيفهم من صفحة الموظفين بإيميلهم، وهيدخلوا علطول بنفس الإيميل.</p>
        </div>
        <JoinSecurity autoLink={r.joinPolicy?.autoLink !== false} />
      </Card>

      <AiSetup done={r.setup?.status === 'done'} summary={r.setup?.profile?.summaryAr} items={r.setup?.menuItems} />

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

      <Card title="الاشتراك" subtitle="المدير بس هو اللي بيدفع — الموظفين مش بيشوفوا الصفحة دي">
        <div className="mb-3 flex items-center gap-2"><CreditCard className="size-5 text-gold" />
          {r.plan.status === 'trial' ? <Badge tone="gold">تجربة مجانية — باقي {days} يوم</Badge> : r.plan.status === 'lifetime' ? <Badge tone="ok">مفعّل دايمًا</Badge> : <Badge tone={planActive(r.plan) ? 'ok' : 'crimson'}>{PLANS[r.plan.tier as 'starter' | 'pro']?.nameAr ?? r.plan.tier}</Badge>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((k) => (
            <div key={k} className="rounded-xl border border-line p-3">
              <p className="font-bold">{PLANS[k].nameAr}</p>
              <p className="text-2xl font-black" dir="ltr">${PLANS[k].priceUsd}<span className="text-sm font-normal text-muted">/month</span></p>
              <ul className="mt-2 list-disc ps-5 text-sm text-muted">{PLANS[k].featuresAr.map((f) => <li key={f}>{f}</li>)}</ul>
              <Button className="mt-3 w-full" variant="secondary" disabled title="الدفع هيتفعل قريب">اشترك (قريبًا)</Button>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">كل فرع زيادة: ${EXTRA_BRANCH_USD} في الشهر.</p>
      </Card>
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

const toBase64 = (f: File) => new Promise<string>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1] ?? '');
  r.onerror = () => rej(r.error);
  r.readAsDataURL(f);
});
const MAX_BYTES = 7 * 1024 * 1024;

function AiSetup({ done, summary, items }: { done: boolean; summary?: string; items?: number }) {
  const toast = useToast();
  const [files, setFiles] = useState<File[]>([]);
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const total = files.reduce((n, f) => n + f.size, 0);
  async function run() {
    if (total > MAX_BYTES) { toast('error', 'الملفات أكبر من 7 ميجا. صوّر صفحات المنيو بجودة أقل أو قسّم الملف.'); return; }
    setBusy(true);
    try {
      const payload = await Promise.all(files.map(async (f) => ({ name: f.name, mimeType: f.type, data: await toBase64(f) })));
      const r = await call<{ items: number; categories: number }>('setupRestaurantAI', { files: payload, description: desc });
      toast('ok', r.items ? `تمام — اتضاف ${r.items} صنف في ${r.categories} قسم` : 'تمام — اتظبط ملف المطعم');
      setTimeout(() => window.location.reload(), 1200);
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  return (
    <Card title="تجهيز الموقع لمطعمك بالذكاء الاصطناعي" subtitle="ارفع المنيو واكتب إزاي المطعم بيشتغل — والموقع هيتظبط لوحده: المنيو بالأسعار، أسئلة التدريب اليومي على أصنافك، الخدمة والضريبة">
      {done && <div className="mb-3"><Alert tone="ok" title="مطعمك متجهّز">{summary} {items ? `— ${items} صنف في المنيو.` : ''} تقدر تعيد التجهيز في أي وقت.</Alert></div>}
      {!done && <div className="mb-3"><Alert tone="info" title="أول خطوة بعد ما عملت مطعمك">من غير المنيو، التدريب اليومي هيكون على الخدمة والوظايف بس. ارفعه والفريق يبدأ يتدرب على أصنافك إنت.</Alert></div>}
      <div className="space-y-3">
        <Field label="المنيو (PDF أو صور الصفحات — لحد 6 ملفات و7 ميجا)">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line p-3 text-sm">
            <Upload className="size-4" />{files.length ? files.map((f) => f.name).join('، ') : 'اختار ملف المنيو أو صور الصفحات'}
            <input type="file" multiple accept="application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 6))} />
          </label>
          {total > MAX_BYTES && <p className="mt-1 text-xs text-crimson">الحجم {(total / 1048576).toFixed(1)} ميجا — أكبر من المسموح.</p>}
        </Field>
        <Field label="اوصف مطعمك وطريقة شغله" hint="نوع الأكل، طريقة الخدمة، الوظايف، قواعد مهمة (مثلاً: الويتر بيرحب في أول دقيقة، الطلب بيتأكد قدام الضيف، الخدمة 12% والضريبة 14%…)">
          <Textarea rows={5} value={desc} onChange={(e) => setDesc(e.target.value)} />
        </Field>
        <Button loading={busy} onClick={run} disabled={!files.length && desc.trim().length < 20}><Sparkles className="size-4" />جهّز الموقع</Button>
        {busy && <p className="text-xs text-muted">الذكاء الاصطناعي بيقرا المنيو… ده ممكن ياخد دقيقة أو اتنين حسب حجمه، متقفلش الصفحة.</p>}
      </div>
    </Card>
  );
}
