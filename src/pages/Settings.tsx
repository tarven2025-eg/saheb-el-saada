import { useEffect, useState } from 'react';
import { Settings2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { isSaadaRules } from '@shared/roles';
import { useBillingPolicy, useCollection, useDocData, useKpiConfig, useRestaurantProfile } from '@/lib/hooks';
import { ProfileForm } from './ProfileSetup';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Checkbox, Field, Input, PageHeader, Select, Tabs, Textarea, useToast } from '@/components/ui';
import { computeBill, DEFAULT_BILLING_POLICY, type BillingPolicy } from '@shared/billing';
import { validateKpiConfig, type KpiConfig } from '@shared/kpi';
import { LEARNING_PATHS } from '@shared/academy';
import { PRACTICAL_TEMPLATES, PRACTICAL_CATEGORIES, type Competency } from '@shared/practical';
import { MENU_SOURCE } from '@shared/data/menu2026';
import { usesBuiltInMenu } from '@/lib/tenantMenu';
import { ALL, BranchNote, MAIN_BRANCH, SavesToMainNote, useBranch } from '@/lib/branch';
import { TOPICS } from '@shared/data/knowledgeBank';
import { themeOf, withChallengeDefaults, type ChallengeConfig } from '@shared/challenge';
import { localDate, monthKey, cycleStartDay, normalizeCycleStart, cycleRangeAr, monthLabel } from '@shared/dates';
import { payOf, type PayConfig, type PayDoc } from '@shared/pay';
import { positionsFor } from '@shared/roles';
import { useSearchParams } from 'react-router-dom';

function useSave() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return { busy, save: async (key: string, value: unknown) => { setBusy(true); try { await call('updateSettings', { key, value }); toast('ok', 'تم الحفظ وتسجيل التغيير في سجل التدقيق'); } catch (e) { toast('error', errorMessage(e)); } setBusy(false); } };
}

function Billing() {
  const { restaurant } = useAuth();
  const saada = !!restaurant?.isSaada && usesBuiltInMenu(); // not on a branch with a menu of its own
  const raw = useBillingPolicy();
  // The built-in notes/source describe Saheb El Saada's printed menu; other restaurants start clean.
  const cur = saada || raw.notes !== DEFAULT_BILLING_POLICY.notes ? raw : { ...raw, notes: '' };
  const [p, setP] = useState<BillingPolicy>(cur);
  useEffect(() => setP(cur), [cur.notes, cur.serviceRatePercent, cur.taxRatePercent, cur.taxBase, cur.showFeePerPerson, cur.verified]); // eslint-disable-line react-hooks/exhaustive-deps
  const { busy, save } = useSave();
  const sample = computeBill([{ itemId: 'x', nameAr: 'مثال', unitPrice: 1000, qty: 1 }], { guests: 2, attendingShow: p.showFeePerPerson != null }, { ...p, verified: true });
  return (
    <Card title="سياسة الفوترة (محاكي POS)" subtitle={saada ? `المصدر المطبوع: "${MENU_SOURCE.billingNoteAr}" — "${MENU_SOURCE.showFeeNoteAr}"` : 'نسب الخدمة والضريبة اللي بيتدرب عليها الفريق في محاكي الحساب'}>
      {!p.verified && <div className="mb-3"><Alert tone="warn">{saada ? 'ترتيب الحساب وقيمة رسوم الحفلة غير مذكورين في المنيو. أكّدها مع المحاسب ثم فعّل "معتمدة".' : 'راجع النسب وترتيب الحساب مع المحاسب، وبعدين فعّل "معتمدة".'}</Alert></div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="نسبة الخدمة %"><Input type="number" value={p.serviceRatePercent} onChange={(e) => setP({ ...p, serviceRatePercent: Number(e.target.value) })} /></Field>
        <Field label="نسبة الضريبة %"><Input type="number" value={p.taxRatePercent} onChange={(e) => setP({ ...p, taxRatePercent: Number(e.target.value) })} /></Field>
        <Field label="وعاء الضريبة (ترتيب الحساب)"><Select value={p.taxBase} onChange={(e) => setP({ ...p, taxBase: e.target.value as BillingPolicy['taxBase'] })}><option value="subtotal">على الأصناف فقط</option><option value="subtotal_plus_service">على الأصناف + الخدمة</option><option value="subtotal_plus_service_plus_fee">على الأصناف + الخدمة + رسوم الحفلة</option></Select></Field>
        <Field label={saada ? "رسوم الحفلة لكل فرد (ج.م)" : "رسوم إضافية لكل فرد (حفلة/عرض) ج.م"} hint="اتركها فارغة لو مفيش"><Input type="number" value={p.showFeePerPerson ?? ''} onChange={(e) => setP({ ...p, showFeePerPerson: e.target.value === '' ? null : Number(e.target.value) })} /></Field>
        <Field label="التقريب"><Select value={p.rounding} onChange={(e) => setP({ ...p, rounding: e.target.value as BillingPolicy['rounding'] })}><option value="none">بدون (قرشين)</option><option value="nearest_0_5">لأقرب 0.5</option><option value="nearest_1">لأقرب جنيه</option></Select></Field>
        <div className="flex flex-col justify-end gap-2"><Checkbox checked={p.serviceOnShowFee} onChange={(v) => setP({ ...p, serviceOnShowFee: v })} label="تطبيق الخدمة على رسوم الحفلة" /><Checkbox checked={p.verified} onChange={(v) => setP({ ...p, verified: v })} label="السياسة معتمدة من الإدارة/المحاسب" /></div>
        <Field label="ملاحظات" className="sm:col-span-2"><Textarea value={p.notes ?? ''} onChange={(e) => setP({ ...p, notes: e.target.value })} /></Field>
      </div>
      <p className="mt-3 text-sm text-muted">مثال: صنف بـ 1000 ج.م لفردين → خدمة {sample.service} · ضريبة {sample.tax} · رسوم {sample.showFee} · الإجمالي <b className="num">{sample.total}</b></p>
      {p.verifiedBy && <p className="text-xs text-muted">اعتمدها: {p.verifiedBy} · {p.verifiedAt?.slice(0, 10)}</p>}
      <SavesToMainNote className="mt-3" />
      <Button className="mt-3" loading={busy} onClick={() => save('billing', p)}>حفظ</Button>
    </Card>
  );
}

function KpiSettings() {
  const cur = useKpiConfig();
  const { rid } = useAuth();
  const tracksOn = isSaadaRules(rid);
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
            <Field label="مهمة الأسبوع"><Input type="number" value={c.daily.mission} onChange={(e) => setC({ ...c, daily: { ...c.daily, mission: Number(e.target.value) } })} /></Field>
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
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-5">
        <Field label="مصدر الدرجة العملية"><Select value={c.practicalSource} onChange={(e) => setC({ ...c, practicalSource: e.target.value as KpiConfig['practicalSource'] })}><option value="manual">تُدخل يدويًا (التقييم بره الموقع)</option><option value="assessments">من التقييمات العملية داخل الموقع + الحضور</option></Select></Field>
        <Field label="البيانات الناقصة" hint="إعادة التحجيم قد ترفع درجة من لم يؤدِ اختبارًا متاحًا — راجع السجلات المعلّمة (ناقصة) قبل القفل"><Select value={c.missingDataPolicy} onChange={(e) => setC({ ...c, missingDataPolicy: e.target.value as KpiConfig['missingDataPolicy'] })}><option value="renormalize">استبعاد وإعادة التحجيم</option><option value="zero">احتسابها صفرًا</option></Select></Field>
        <Field label="ممتاز من"><Input type="number" value={c.grades.excellent} onChange={(e) => setC({ ...c, grades: { ...c.grades, excellent: Number(e.target.value) } })} /></Field>
        <Field label="جيد جدًا من"><Input type="number" value={c.grades.veryGood} onChange={(e) => setC({ ...c, grades: { ...c.grades, veryGood: Number(e.target.value) } })} /></Field>
        <Field label="جيد من"><Input type="number" value={c.grades.good} onChange={(e) => setC({ ...c, grades: { ...c.grades, good: Number(e.target.value) } })} /></Field>
      </div>
      {tracksOn && (
        <>
          <p className="mt-4 mb-2 font-bold text-sm">أوزان الأقسام (المطبخ والبار والفطير) — المجموع 100</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="الحضور والمواعيد والغياب"><Input type="number" value={c.tracks.section.attendance} onChange={(e) => setC({ ...c, tracks: { ...c.tracks, section: { ...c.tracks.section, attendance: Number(e.target.value) } } })} /></Field>
            <Field label="تقييم مدير القسم"><Input type="number" value={c.tracks.section.manager} onChange={(e) => setC({ ...c, tracks: { ...c.tracks, section: { ...c.tracks.section, manager: Number(e.target.value) } } })} /></Field>
            <Field label="التشييك المفاجئ (على القسم كله)"><Input type="number" value={c.tracks.section.inspection} onChange={(e) => setC({ ...c, tracks: { ...c.tracks, section: { ...c.tracks.section, inspection: Number(e.target.value) } } })} /></Field>
          </div>
          <p className="mt-4 mb-2 font-bold text-sm">أوزان الشيشة — المجموع 100</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="الحضور والمواعيد والغياب"><Input type="number" value={c.tracks.shisha.attendance} onChange={(e) => setC({ ...c, tracks: { ...c.tracks, shisha: { ...c.tracks.shisha, attendance: Number(e.target.value) } } })} /></Field>
            <Field label="تقييم مدير الشيشة"><Input type="number" value={c.tracks.shisha.manager} onChange={(e) => setC({ ...c, tracks: { ...c.tracks, shisha: { ...c.tracks.shisha, manager: Number(e.target.value) } } })} /></Field>
          </div>
        </>
      )}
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
  const { restaurant } = useAuth();
  const gen = useDocData<{ aiEnabled: boolean; aiModel?: 'haiku' | 'sonnet' | 'opus'; restaurantNameAr: string }>('systemSettings/general');
  const branches = useCollection<{ code: string; nameAr: string; active: boolean }>('branches', [], 'br');
  const [g, setG] = useState<{ aiEnabled: boolean; aiModel: 'haiku' | 'sonnet' | 'opus'; restaurantNameAr: string }>({ aiEnabled: true, aiModel: 'haiku', restaurantNameAr: restaurant?.isSaada ? 'صاحب السعادة – مسرح ومطعم' : restaurant?.name ?? '' });
  useEffect(() => { if (gen.data) setG({ aiEnabled: gen.data.aiEnabled !== false, aiModel: gen.data.aiModel ?? 'haiku', restaurantNameAr: gen.data.restaurantNameAr || (restaurant?.name ?? '') }); }, [gen.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const { busy, save } = useSave();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="عام">
        <div className="space-y-3">
          <Field label="اسم المنشأة"><Input value={g.restaurantNameAr} onChange={(e) => setG({ ...g, restaurantNameAr: e.target.value })} /></Field>
          <Checkbox checked={g.aiEnabled} onChange={(v) => setG({ ...g, aiEnabled: v })} label="تفعيل المساعد الذكي للمدير والمشرفين" />
          <p className="text-xs text-muted">المساعد بيشتغل بالذكاء الاصطناعي على السيرفر. مساعد الموظفين ببلاش دايمًا (بيرد من بيانات الموقع).</p>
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

function ChallengeSettings() {
  const { data } = useDocData<Partial<ChallengeConfig>>('systemSettings/challenge');
  const [c, setC] = useState<ChallengeConfig>(withChallengeDefaults());
  useEffect(() => { if (data) setC(withChallengeDefaults(data)); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const { busy, save } = useSave();
  const month = monthKey(localDate());
  return (
    <Card title="تحدي الشهر" subtitle="هدف جديد كل شهر عشان الفريق يفضل يتدرب بعد ما يخلّص الأكاديمية. بيظهر للموظفين في الرئيسية ولوحة الأبطال.">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="موضوع الشهر" hint={`الشهر ده: ${themeOf(month, c).nameAr}. "تلقائي" بيغيّر الموضوع كل شهر لوحده.`}>
          <Select value={c.topic} onChange={(e) => setC({ ...c, topic: e.target.value as ChallengeConfig['topic'] })}>
            <option value="auto">تلقائي (يتغيّر كل شهر)</option>
            {TOPICS.map((t) => <option key={t.id} value={t.id}>{t.icon} {t.nameAr}</option>)}
          </Select>
        </Field>
        <Field label="الجايزة" hint="مثلًا: ٢٠٠ جنيه، أو وجبة، أو يوم أجازة زيادة. سيبها فاضية لو مفيش."><Input value={c.prizeAr} onChange={(e) => setC({ ...c, prizeAr: e.target.value })} /></Field>
        <Field label="عدد أيام التدريب المطلوبة"><Input type="number" min={1} max={31} value={c.targetDays} onChange={(e) => setC({ ...c, targetDays: Number(e.target.value) })} /></Field>
        <Field label="أقل دقة مطلوبة (%)"><Input type="number" min={0} max={100} value={c.minAccuracy} onChange={(e) => setC({ ...c, minAccuracy: Number(e.target.value) })} /></Field>
      </div>
      <Button className="mt-3" loading={busy} onClick={() => save('challenge', c)}>حفظ</Button>
    </Card>
  );
}

function PaySettings() {
  const { rid } = useAuth();
  const { selected } = useBranch();
  const branch = selected === ALL ? MAIN_BRANCH : selected;
  const { data } = useDocData<PayDoc>('systemSettings/pay');
  const [c, setC] = useState<PayConfig>(payOf(data, branch, isSaadaRules(rid)));
  useEffect(() => setC(payOf(data, branch, isSaadaRules(rid))), [data, branch, rid]); // eslint-disable-line react-hooks/exhaustive-deps
  const { busy, save } = useSave();
  const positions = positionsFor(null).filter((p) => p.defaultAccess !== 'gm'); // kitchen (training only) has no pay
  const setRate = (id: string, k: 'base' | 'kpiBonus', v: string) => setC({ ...c, rates: { ...c.rates, [id]: { base: c.rates[id]?.base ?? 0, kpiBonus: c.rates[id]?.kpiBonus ?? 0, [k]: Number(v) || 0 } } });
  const { restaurant } = useAuth();
  const toast = useToast();
  const [cycle, setCycle] = useState(cycleStartDay());
  const [cycleBusy, setCycleBusy] = useState(false);
  useEffect(() => setCycle(cycleStartDay()), [restaurant]); // eslint-disable-line react-hooks/exhaustive-deps
  const saveCycle = async () => {
    setCycleBusy(true);
    try { const r = await call<{ moved: number }>('setPayCycle', { startDay: cycle }); toast('ok', `اتحفظ ✅${r.moved ? ` — اتنقل ${r.moved} سجل للشهر الصح` : ''}`); }
    catch (e) { toast('error', errorMessage(e)); } finally { setCycleBusy(false); }
  };
  const tiers: [keyof PayConfig['bonusTiers'], string][] = [['excellent', 'ممتاز'], ['very_good', 'جيد جدًا'], ['good', 'جيد'], ['needs_improvement', 'يحتاج تحسين']];
  return (
    <Card title="المرتبات والحوافز" subtitle="الموظف بيشوف مرتبه المتوقع في صفحة «فلوسي» وبيتحدث كل يوم مع الـ KPI والحضور. مرتب كل واحد بيظهرله هو بس.">
      <BranchNote />
      <div className="space-y-5">
        <Checkbox checked={c.enabled} onChange={(v) => setC({ ...c, enabled: v })} label="تفعيل «فلوسي» للموظفين" />
        <div className="rounded-xl border border-line p-3">
          <div className="flex flex-wrap items-end gap-3">
            <Field label="الشهر بيبدأ يوم" hint={normalizeCycleStart(cycle) > 1 ? `من يوم ${normalizeCycleStart(cycle)} لحد يوم ${normalizeCycleStart(cycle) - 1} في الشهر اللي بعده — ${monthLabel(monthKey(localDate(), normalizeCycleStart(cycle)))} = ${cycleRangeAr(monthKey(localDate(), normalizeCycleStart(cycle)), normalizeCycleStart(cycle))}` : 'من أول الشهر لآخره'}>
              <Input type="number" min={1} max={28} className="w-28" value={cycle} onChange={(e) => setCycle(Number(e.target.value))} />
            </Field>
            <Button variant="secondary" loading={cycleBusy} onClick={saveCycle}>حفظ بداية الشهر</Button>
          </div>
          <p className="mt-1 text-xs text-muted">بيمشي على كل حاجة: الحضور والأجازات والتدريب اليومي والـ KPI والمرتب وتحدي الشهر.</p>
        </div>
        <div>
          <p className="mb-2 font-bold">الحافز حسب تقييم الـ KPI (% من الحافز الكامل)</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tiers.map(([k, ar]) => <Field key={k} label={ar}><Input type="number" min={0} max={100} value={c.bonusTiers[k]} onChange={(e) => setC({ ...c, bonusTiers: { ...c.bonusTiers, [k]: Number(e.target.value) } })} /></Field>)}
          </div>
          <p className="mt-1 text-xs text-muted">الحافز بيزيد بالتدريج عشان كل واحد يبقى عنده سبب يطلع درجة. اللي "يحتاج تحسين" مبياخدش حافز.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Checkbox checked={c.payUnusedOffDays} onChange={(v) => setC({ ...c, payUnusedOffDays: v })} label="أيام الأجازة اللي ماخدهاش تتحسب (يومية = الأساسي ÷ ٣٠)" />
          <Checkbox checked={c.deductUnexcusedAbsence} onChange={(v) => setC({ ...c, deductUnexcusedAbsence: v })} label="خصم الغياب: بدون إذن جزاء 3 أيام (المدير يقدر يقلله) · بإذن يوم" />
          <Field label="مكافأة تحدي الشهر (جنيه)" hint="٠ = مفيش"><Input type="number" min={0} value={c.challengeBonus} onChange={(e) => setC({ ...c, challengeBonus: Number(e.target.value) })} /></Field>
        </div>
        <div>
          <p className="mb-2 font-bold">المرتب لكل وظيفة</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead><tr className="text-muted"><th className="py-1 text-start">الوظيفة</th><th className="text-start">الأساسي</th><th className="text-start">الحافز الكامل</th></tr></thead>
              <tbody>
                {positions.map((p) => (
                  <tr key={p.id} className="border-t border-line">
                    <td className="py-1.5 font-semibold">{p.titleAr}</td>
                    <td className="py-1.5 pe-2"><Input type="number" min={0} className="h-9" value={c.rates[p.id]?.base || ''} placeholder="—" onChange={(e) => setRate(p.id, 'base', e.target.value)} /></td>
                    <td className="py-1.5"><Input type="number" min={0} className="h-9" value={c.rates[p.id]?.kpiBonus || ''} placeholder="—" onChange={(e) => setRate(p.id, 'kpiBonus', e.target.value)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-1 text-xs text-muted">الوظيفة اللي سايبها فاضية، موظفينها هيشوفوا "مرتبك لسه متسجلش".</p>
        </div>
      </div>
      <SavesToMainNote className="mt-3" />
      <Button className="mt-4" loading={busy} onClick={() => save('pay', c)}>حفظ</Button>
    </Card>
  );
}

export default function Settings() {
  const { role } = useAuth();
  const [sp] = useSearchParams();
  const { on: profileOn, profile } = useRestaurantProfile();
  const [tab, setTab] = useState<'academy' | 'billing' | 'kpi' | 'templates' | 'system' | 'challenge' | 'pay' | 'profile'>(role === 'gm' ? (sp.get('tab') === 'pay' ? 'pay' : sp.get('tab') === 'profile' && profileOn ? 'profile' : 'billing') : 'academy');
  const tabs = role === 'gm'
    ? [...(profileOn ? [{ id: 'profile' as const, label: 'مطعمي' }] : []), { id: 'billing' as const, label: 'الفوترة' }, ...(profile.evalMode === 'none' ? [] : [{ id: 'kpi' as const, label: 'KPI' }]), { id: 'pay' as const, label: 'المرتبات' }, { id: 'challenge' as const, label: 'تحدي الشهر' }, { id: 'templates' as const, label: 'نماذج التقييم' }, { id: 'system' as const, label: 'النظام والحضور' }, { id: 'academy' as const, label: 'اعتماد الأكاديمية' }]
    : [{ id: 'academy' as const, label: 'اعتماد الأكاديمية' }];
  return (
    <div>
      <PageHeader title="الإعدادات" subtitle={role === 'gm' ? 'كل تغيير يُسجَّل في سجل التدقيق مع القيم قبل وبعد' : 'إعدادات النظام متاحة للمدير العام فقط'} icon={<Settings2 className="size-6" />} />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'profile' && <ProfileForm flat />}
      {tab === 'billing' && <Billing />}
      {tab === 'kpi' && <KpiSettings />}
      {tab === 'challenge' && <ChallengeSettings />}
      {tab === 'pay' && <PaySettings />}
      {tab === 'templates' && <Templates />}
      {tab === 'system' && <SystemSettings />}
      {tab === 'academy' && <AcademyApproval />}
    </div>
  );
}
