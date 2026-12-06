import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { ref as sRef, uploadBytes } from 'firebase/storage';
import { Store, Copy, Plus, Sparkles, Upload, CreditCard, MessageCircle } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection } from '@/lib/hooks';
import { call, db, errorMessage, storage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Field, Input, PageHeader, Spinner, Textarea, useToast } from '@/components/ui';
import { PLANS, EXTRA_BRANCH_USD, trialDaysLeft, planActive, type RestaurantPlan } from '@shared/plans';

type RestaurantDoc = { name: string; joinCode: string; plan: RestaurantPlan; ownerUid: string; setup?: { status: string; profile?: { summaryAr?: string }; menuItems?: number } };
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
      </Card>

      <AiSetup done={r.setup?.status === 'done'} summary={r.setup?.profile?.summaryAr} items={r.setup?.menuItems} />

      <Card title="الفروع" subtitle="كل فرع ليه كود انضمام خاص — الموظف بيتسجل على فرعه تلقائي">
        {branches.loading ? <Spinner /> : (
          <ul className="divide-y divide-line">
            {branches.data.filter((b) => b.active).map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-medium">{b.nameAr}</span>
                <span className="flex items-center gap-2"><b dir="ltr">{b.code}</b><Button size="sm" variant="ghost" onClick={() => copy(joinLink(b.code))}><Copy className="size-4" />لينك</Button></span>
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

function AiSetup({ done, summary, items }: { done: boolean; summary?: string; items?: number }) {
  const { rid } = useAuth();
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try {
      let menuPath: string | undefined;
      if (file) {
        menuPath = `restaurants/${rid}/setup/menu-${Date.now()}.${file.type === 'application/pdf' ? 'pdf' : file.type.split('/')[1]}`;
        await uploadBytes(sRef(storage, menuPath), file, { contentType: file.type });
      }
      const r = await call<{ items: number; categories: number }>('setupRestaurantAI', { menuPath, description: desc });
      toast('ok', `تمام — اتضاف ${r.items} صنف في ${r.categories} قسم`);
      setTimeout(() => window.location.reload(), 1200);
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  return (
    <Card title="تجهيز الموقع لمطعمك بالذكاء الاصطناعي" subtitle="ارفع المنيو واكتب إزاي المطعم بيشتغل — والموقع هيتظبط لوحده (المنيو، الأسئلة، الخدمة والضريبة)">
      {done && <div className="mb-3"><Alert tone="ok" title="مطعمك متجهّز">{summary} {items ? `— ${items} صنف في المنيو.` : ''} تقدر تعيد التجهيز في أي وقت.</Alert></div>}
      <div className="space-y-3">
        <Field label="المنيو (PDF أو صورة)">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line p-3 text-sm">
            <Upload className="size-4" />{file ? file.name : 'اختار ملف المنيو'}
            <input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        </Field>
        <Field label="اوصف مطعمك وطريقة شغله" hint="نوع الأكل، طريقة الخدمة، الوظايف، قواعد مهمة (مثلاً: الويتر بيرحب في أول دقيقة، الطلب بيتأكد قدام الضيف…)">
          <Textarea rows={5} value={desc} onChange={(e) => setDesc(e.target.value)} />
        </Field>
        <Button loading={busy} onClick={run} disabled={!file && desc.trim().length < 20}><Sparkles className="size-4" />جهّز الموقع</Button>
        {busy && <p className="text-xs text-muted">ده ممكن ياخد دقيقة أو اتنين حسب حجم المنيو…</p>}
      </div>
    </Card>
  );
}
