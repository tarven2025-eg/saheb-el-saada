import { useEffect, useState } from 'react';
import { Settings2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useBillingPolicy, useCollection, useDocData, useKpiConfig } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Checkbox, Field, Input, PageHeader, Select, Tabs, Textarea, useToast } from '@/components/ui';
import { computeBill, type BillingPolicy } from '@shared/billing';
import { validateKpiConfig, type KpiConfig } from '@shared/kpi';
import { LEARNING_PATHS } from '@shared/academy';
import { PRACTICAL_TEMPLATES, PRACTICAL_CATEGORIES, type Competency } from '@shared/practical';
import { MENU_SOURCE } from '@shared/data/menu2026';

function useSave() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return { busy, save: async (key: string, value: unknown) => { setBusy(true); try { await call('updateSettings', { key, value }); toast('ok', 'تم الحفظ وتسجيل التغيير في سجل التدقيق'); } catch (e) { toast('error', errorMessage(e)); } setBusy(false); } };
}

function Billing() {
  const cur = useBillingPolicy();
  const [p, setP] = useState<BillingPolicy>(cur);
  useEffect(() => setP(cur), [cur.serviceRatePercent, cur.taxRatePercent, cur.taxBase, cur.showFeePerPerson, cur.verified]); // eslint-disable-line react-hooks/exhaustive-deps
  const { busy, save } = useSave();
  const sample = computeBill([{ itemId: 'x', nameAr: 'مثال', unitPrice: 1000, qty: 1 }], { guests: 2, attendingShow: p.showFeePerPerson != null }, { ...p, verified: true });
  return (
    <Card title="سياسة الفوترة (محاكي POS)" subtitle={`المصدر المطبوع: "${MENU_SOURCE.billingNoteAr}" — "${MENU_SOURCE.showFeeNoteAr}"`}>
      {!p.verified && <div className="mb-3"><Alert tone="warn">ترتيب الحساب وقيمة رسوم الحفلة غير مذكورين في المنيو. أكّدها مع المحاسب ثم فعّل "معتمدة".</Alert></div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="نسبة الخدمة %"><Input type="number" value={p.serviceRatePercent} onChange={(e) => setP({ ...p, serviceRatePercent: Number(e.target.value) })} /></Field>
        <Field label="نسبة الضريبة %"><Input type="number" value={p.taxRatePercent} onChange={(e) => setP({ ...p, taxRatePercent: Number(e.target.value) })} /></Field>
        <Field label="وعاء الضريبة (ترتيب الحساب)"><Select value={p.taxBase} onChange={(e) => setP({ ...p, taxBase: e.target.value as BillingPolicy['taxBase'] })}><option value="subtotal">على الأصناف فقط</option><option value="subtotal_plus_service">على الأصناف + الخدمة</option><option value="subtotal_plus_service_plus_fee">على الأصناف + الخدمة + رسوم الحفلة</option></Select></Field>
        <Field label="رسوم الحفلة لكل فرد (ج.م)" hint="اتركها فارغة إن لم تُحدد"><Input type="number" value={p.showFeePerPerson ?? ''} onChange={(e) => setP({ ...p, showFeePerPerson: e.target.value === '' ? null : Number(e.target.value) })} /></Field>
        <Field label="التقريب"><Select value={p.rounding} onChange={(e) => setP({ ...p, rounding: e.target.value as BillingPolicy['rounding'] })}><option value="none">بدون (قرشين)</option><option value="nearest_0_5">لأقرب 0.5</option><option value="nearest_1">لأقرب جنيه</option></Select></Field>
        <div className="flex flex-col justify-end gap-2"><Checkbox checked={p.serviceOnShowFee} onChange={(v) => setP({ ...p, serviceOnShowFee: v })} label="تطبيق الخدمة على رسوم الحفلة" /><Checkbox checked={p.verified} onChange={(v) => setP({ ...p, verified: v })} label="السياسة معتمدة من الإدارة/المحاسب" /></div>
        <Field label="ملاحظات" className="sm:col-span-2"><Textarea value={p.notes ?? ''} onChange={(e) => setP({ ...p, notes: e.target.value })} /></Field>
      </div>
      <p className="mt-3 text-sm text-muted">مثال: صنف بـ 1000 ج.م لفردين → خدمة {sample.service} · ضريبة {sample.tax} · رسوم {sample.showFee} · الإجمالي <b className="num">{sample.total}</b></p>
      {p.verifiedBy && <p className="text-xs text-muted">اعتمدها: {p.verifiedBy} · {p.verifiedAt?.slice(0, 10)}</p>}
      <Button className="mt-3" loading={busy} onClick={() => save('billing', p)}>حفظ</Button>
    </Card>
  );
}

function KpiSettings() {
  const cur = useKpiConfig();
  const [c, setC] = useState<KpiConfig>(cur);
  useEffect(() => setC(cur), [JSON.stringify(cur)]); // eslint-disable-line react-hooks/exhaustive-deps
  const { busy, save } = useSave();
  const errs = validateKpiConfig(c);
  const t = c.theoretical;
  const setT = (k: keyof KpiConfig['theoretical'], v: number) => setC({ ...c, theoretical: { ...t, [k]: v } });
  const setA = (k: keyof KpiConfig['attendance'], v: number | boolean) => setC({ ...c, attendance: { ...c.attendance, [k]: v } });
  return (
    <Card title="إعدادات KPI" subtitle="الإعداد الافتراضي: 50 نظري من التدريب اليومي (35 دقة + 15 التزام) و 50 عملي">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="مصدر الجزء النظري"><Select value={c.theoreticalSource} onChange={(e) => setC({ ...c, theoreticalSource: e.target.value as KpiConfig['theoreticalSource'] })}><option value="daily">التدريب اليومي (مستحسن)</option><option value="exams">الاختبارات الرسمية</option></Select></Field>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {c.theoreticalSource === 'daily' ? (
          <>
            <Field label="دقة التدريب اليومي"><Input type="number" value={c.daily.accuracy} onChange={(e) => setC({ ...c, daily: { ...c.daily, accuracy: Number(e.target.value) } })} /></Field>
            <Field label="الالتزام بالتدريب"><Input type="number" value={c.daily.commitment} onChange={(e) => setC({ ...c, daily: { ...c.daily, commitment: Number(e.target.value) } })} /></Field>
          </>
        ) : ([['menuMastery', 'إتقان المنيو'], ['examAccuracy', 'دقة الاختبارات'], ['rushHour', 'ساعة الذروة'], ['academy', 'الأكاديمية'], ['finalExam', 'الاختبار النهائي']] as const).map(([k, l]) => <Field key={k} label={l}><Input type="number" value={t[k]} onChange={(e) => setT(k, Number(e.target.value))} /></Field>)}
        <Field label="العملي"><Input type="number" value={c.practicalPoints} onChange={(e) => setC({ ...c, practicalPoints: Number(e.target.value) })} /></Field>
      </div>
      <p className="mt-4 mb-2 font-bold text-sm">الحضور (مدخل شفاف داخل الجزء العملي)</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Checkbox checked={c.attendance.enabled} onChange={(v) => setA('enabled', v)} label="احتساب الحضور" />
        <Field label="أيام الأجازة في الشهر" hint="اللي مياخدهاش بتتحسبله في المرتب"><Input type="number" min={0} max={10} value={c.attendance.monthlyOffDays} onChange={(e) => setA('monthlyOffDays', Number(e.target.value))} /></Field>
        <Field label="حصة الحضور من العملي (0–1)"><Input type="number" step="0.05" value={c.attendance.shareOfPractical} onChange={(e) => setA('shareOfPractical', Number(e.target.value))} /></Field>
        <Field label="خصم الغياب بدون إذن (نقاط من 100)"><Input type="number" value={c.attendance.deductPerUnexcusedAbsence} onChange={(e) => setA('deductPerUnexcusedAbsence', Number(e.target.value))} /></Field>
        <Field label="خصم يوم التأخير"><Input type="number" value={c.attendance.deductPerLateArrival} onChange={(e) => setA('deductPerLateArrival', Number(e.target.value))} /></Field>
        <Field label="خصم الانصراف المبكر"><Input type="number" value={c.attendance.deductPerEarlyDeparture} onChange={(e) => setA('deductPerEarlyDeparture', Number(e.target.value))} /></Field>
        <Field label="خصم البصمة الناقصة غير المصححة" hint="افتراضيًا 0 لأنها قد تكون خطأ جهاز"><Input type="number" value={c.attendance.deductPerUnresolvedMissingPunch} onChange={(e) => setA('deductPerUnresolvedMissingPunch', Number(e.target.value))} /></Field>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-5">
        <Field label="مصدر الدرجة العملية"><Select value={c.practicalSource} onChange={(e) => setC({ ...c, practicalSource: e.target.value as KpiConfig['practicalSource'] })}><option value="manual">تُدخل يدويًا (التقييم بره الموقع)</option><option value="assessments">من التقييمات العملية داخل الموقع + الحضور</option></Select></Field>
        <Field label="البيانات الناقصة" hint="إعادة التحجيم قد ترفع درجة من لم يؤدِ اختبارًا متاحًا — راجع السجلات المعلّمة (ناقصة) قبل القفل"><Select value={c.missingDataPolicy} onChange={(e) => setC({ ...c, missingDataPolicy: e.target.value as KpiConfig['missingDataPolicy'] })}><option value="renormalize">استبعاد وإعادة التحجيم</option><option value="zero">احتسابها صفرًا</option></Select></Field>
        <Field label="ممتاز من"><Input type="number" value={c.grades.excellent} onChange={(e) => setC({ ...c, grades: { ...c.grades, excellent: Number(e.target.value) } })} /></Field>
        <Field label="جيد جدًا من"><Input type="number" value={c.grades.veryGood} onChange={(e) => setC({ ...c, grades: { ...c.grades, veryGood: Number(e.target.value) } })} /></Field>
        <Field label="جيد من"><Input type="number" value={c.grades.good} onChange={(e) => setC({ ...c, grades: { ...c.grades, good: Number(e.target.value) } })} /></Field>
      </div>
      {errs.length > 0 && <div className="mt-3"><Alert tone="error">{errs.join(' · ')}</Alert></div>}
      <Button className="mt-3" loading={busy} disabled={errs.length > 0} onClick={() => save('kpi', c)}>حفظ</Button>
    </Card>
  );
}

function Templates() {
  const { data } = useDocData<Record<string, { competencies: Competency[] }>>('systemSettings/practicalTemplates');
  const [tid, setTid] = useState(PRACTICAL_TEMPLATES[0].id);
  const base = PRACTICAL_TEMPLATES.find((t) => t.id === tid)!;
  const [comps, setComps] = useState<Competency[]>(base.competencies);
  useEffect(() => setComps(data?.[tid]?.competencies ?? base.competencies), [tid, data]); // eslint-disable-line react-hooks/exhaustive-deps
  const { busy, save } = useSave();
  const sum = comps.reduce((s, c) => s + Number(c.weight), 0);
  return (
    <Card title="تخصيص نماذج التقييم العملي" subtitle="تعديل الكفاءات وأوزانها لكل وظيفة (المجموع = 100)">
      <Select value={tid} onChange={(e) => setTid(e.target.value)} className="max-w-sm">{PRACTICAL_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.titleAr}</option>)}</Select>
      <div className="mt-3 space-y-2">
        {comps.map((c, i) => (
          <div key={c.id} className="grid gap-2 sm:grid-cols-[1fr_220px_90px_40px]">
            <Input value={c.labelAr} onChange={(e) => setComps(comps.map((x, j) => (j === i ? { ...x, labelAr: e.target.value } : x)))} />
            <Select value={c.category} onChange={(e) => setComps(comps.map((x, j) => (j === i ? { ...x, category: e.target.value as Competency['category'] } : x)))}>{Object.entries(PRACTICAL_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            <Input type="number" value={c.weight} onChange={(e) => setComps(comps.map((x, j) => (j === i ? { ...x, weight: Number(e.target.value) } : x)))} />
            <Button size="sm" variant="ghost" onClick={() => setComps(comps.filter((_, j) => j !== i))}>✕</Button>
          </div>
        ))}
        <Button size="sm" variant="secondary" onClick={() => setComps([...comps, { id: `custom_${Date.now()}`, labelAr: 'كفاءة جديدة', category: 'speed_standards', weight: 0, observeAr: '' }])}>+ كفاءة</Button>
      </div>
      <p className={`mt-2 text-sm num ${Math.abs(sum - 100) > 0.5 ? 'text-crimson' : 'text-ok'}`}>المجموع: {sum}</p>
      <div className="mt-3 flex gap-2">
        <Button loading={busy} disabled={Math.abs(sum - 100) > 0.5} onClick={() => save('practicalTemplates', { ...(data ?? {}), [tid]: { competencies: comps } })}>حفظ النموذج</Button>
        <Button variant="secondary" onClick={() => setComps(base.competencies)}>استعادة الافتراضي</Button>
      </div>
    </Card>
  );
}

function SystemSettings() {
  const att = useDocData<{ admsEnabled: boolean; allowedIps: string[]; doubleTapMinutes: number }>('systemSettings/attendance');
  const gen = useDocData<{ aiEnabled: boolean; restaurantNameAr: string }>('systemSettings/general');
  const branches = useCollection<{ code: string; nameAr: string; active: boolean }>('branches', [], 'br');
  const [a, setA] = useState({ admsEnabled: false, allowedIps: '', doubleTapMinutes: 2 });
  const [g, setG] = useState({ aiEnabled: true, restaurantNameAr: 'صاحب السعادة – مسرح ومطعم' });
  useEffect(() => { if (att.data) setA({ admsEnabled: att.data.admsEnabled, allowedIps: (att.data.allowedIps ?? []).join(', '), doubleTapMinutes: att.data.doubleTapMinutes ?? 2 }); }, [att.data]);
  useEffect(() => { if (gen.data) setG({ aiEnabled: gen.data.aiEnabled !== false, restaurantNameAr: gen.data.restaurantNameAr }); }, [gen.data]);
  const { busy, save } = useSave();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="تكامل الحضور (ADMS)">
        <Alert tone="warn">فعّل ADMS فقط بعد التحقق من دعم موديل الجهاز ووضع بوابة آمنة. قيّد عناوين IP المسموحة.</Alert>
        <div className="mt-3 space-y-3">
          <Checkbox checked={a.admsEnabled} onChange={(v) => setA({ ...a, admsEnabled: v })} label="تفعيل استقبال ADMS Push" />
          <Field label="عناوين IP المسموحة (افصل بفاصلة)"><Input dir="ltr" value={a.allowedIps} onChange={(e) => setA({ ...a, allowedIps: e.target.value })} /></Field>
          <Button loading={busy} onClick={() => save('attendance', { ...a, allowedIps: a.allowedIps.split(',').map((x) => x.trim()).filter(Boolean) })}>حفظ</Button>
        </div>
      </Card>
      <Card title="عام">
        <div className="space-y-3">
          <Field label="اسم المنشأة"><Input value={g.restaurantNameAr} onChange={(e) => setG({ ...g, restaurantNameAr: e.target.value })} /></Field>
          <Checkbox checked={g.aiEnabled} onChange={(v) => setG({ ...g, aiEnabled: v })} label="تفعيل المساعد الذكي" />
          <Button loading={busy} onClick={() => save('general', g)}>حفظ</Button>
        </div>
        <div className="mt-4 border-t border-line pt-3 text-sm">
          <p className="font-bold mb-1">الفروع</p>
          {branches.data.length ? branches.data.map((b) => <p key={b.id}>{b.nameAr} — كود الفرع <code dir="ltr" className="num">{b.code}</code> {b.active ? <Badge tone="ok">نشط</Badge> : <Badge>متوقف</Badge>}</p>) : <p className="text-muted">يُنشأ الفرع الافتراضي (SAADA2026) عند أول دخول للمدير العام.</p>}
          <p className="mt-1 text-xs text-muted">كود الفرع يُستخدم فقط لتقديم طلب انضمام يحتاج موافقة مدير.</p>
        </div>
      </Card>
    </div>
  );
}

function AcademyApproval() {
  const toast = useToast();
  const mods = useCollection<{ approved: boolean; notes: string; reviewedBy: string }>('learningModules', [], 'lm');
  const [notes, setNotes] = useState<Record<string, string>>({});
  return (
    <Card title="اعتماد محتوى الأكاديمية" subtitle="المحتوى الحالي عام؛ راجعه وعدّل التوقيتات حسب معيار المطعم ثم اعتمده">
      <div className="space-y-3">
        {LEARNING_PATHS.map((p) => {
          const m = mods.data.find((x) => x.id === p.id);
          return (
            <div key={p.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
              <div className="flex-1 min-w-52"><p className="font-bold">{p.number}. {p.titleAr}</p><p className="text-xs text-muted">{m ? `${m.approved ? 'معتمد' : 'غير معتمد'} بواسطة ${m.reviewedBy}${m.notes ? ' — ' + m.notes : ''}` : 'لم تتم المراجعة'}</p></div>
              <Input className="max-w-xs" placeholder="ملاحظات المراجعة" value={notes[p.id] ?? ''} onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })} />
              <Button size="sm" onClick={() => call('approveLearningModule', { pathId: p.id, approved: true, notes: notes[p.id] }).then(() => toast('ok', 'تم الاعتماد')).catch((e) => toast('error', errorMessage(e)))}>اعتماد</Button>
              <Button size="sm" variant="secondary" onClick={() => call('approveLearningModule', { pathId: p.id, approved: false, notes: notes[p.id] }).then(() => toast('ok', 'تم الحفظ')).catch((e) => toast('error', errorMessage(e)))}>يحتاج تعديل</Button>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export default function Settings() {
  const { role } = useAuth();
  const [tab, setTab] = useState<'academy' | 'billing' | 'kpi' | 'templates' | 'system'>(role === 'gm' ? 'billing' : 'academy');
  const tabs = role === 'gm'
    ? [{ id: 'billing' as const, label: 'الفوترة' }, { id: 'kpi' as const, label: 'KPI' }, { id: 'templates' as const, label: 'نماذج التقييم' }, { id: 'system' as const, label: 'النظام والحضور' }, { id: 'academy' as const, label: 'اعتماد الأكاديمية' }]
    : [{ id: 'academy' as const, label: 'اعتماد الأكاديمية' }];
  return (
    <div>
      <PageHeader title="الإعدادات" subtitle={role === 'gm' ? 'كل تغيير يُسجَّل في سجل التدقيق مع القيم قبل وبعد' : 'إعدادات النظام متاحة للمدير العام فقط'} icon={<Settings2 className="size-6" />} />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'billing' && <Billing />}
      {tab === 'kpi' && <KpiSettings />}
      {tab === 'templates' && <Templates />}
      {tab === 'system' && <SystemSettings />}
      {tab === 'academy' && <AcademyApproval />}
    </div>
  );
}
