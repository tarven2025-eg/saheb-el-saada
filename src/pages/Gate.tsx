import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { LogIn, Clock, ShieldOff, RefreshCw, Building2, UserRound, MailCheck, Eye } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { normPhone } from '@shared/phone';
import { call, db, errorMessage, IS_DEMO } from '@/lib/firebase';
import { Alert, Button, Card, Field, Input, useToast } from '@/components/ui';
import { BrandLogo } from '@/components/BrandLogo';
import { LogoImg } from '@/lib/brand';
import type { LogoTone } from '@shared/brand';
import { SupportCard } from '@/components/SupportCard';
import { SIGNUP_CHOICES, type SignupInfo } from '@shared/signup';
import { DINING_TYPES, EVAL_MODES, SERVICE_STYLES, STYLE_KEYS, type DiningType, type EvalMode, type ServiceStyle } from '@shared/profile';
import { featureOn } from '@shared/platformConfig';
import { POSITIONS } from '@shared/roles';

/** Jobs a new employee can pick when his restaurant has no staff codes (management is added by the manager). */
const JOIN_POSITIONS = POSITIONS.filter((p) => p.defaultAccess === 'staff');
import { usePlatformConfig } from '@/lib/platformConfig';

const JOIN_KEY = 'servio_join';
/** A join link (/join/CODE or ?join=CODE) is remembered across the Google sign-in. */
export function rememberJoinCode() {
  try {
    const m = window.location.pathname.match(/^\/join\/([A-Za-z0-9]{4,12})/) ?? window.location.search.match(/[?&]join=([A-Za-z0-9]{4,12})/);
    if (m) sessionStorage.setItem(JOIN_KEY, m[1].toUpperCase());
  } catch { /* storage blocked */ }
}
const savedJoin = () => { try { return sessionStorage.getItem(JOIN_KEY) ?? ''; } catch { return ''; } };

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh grid place-items-center p-4 bg-canvas">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <BrandLogo className="mx-auto h-20" />
          <h1 className="mt-3 text-2xl font-bold">نظام تدريب وأداء فريق المطعم</h1>
          <p className="mt-1 text-sm text-muted">تدريب يومي • امتحانات • حضور • KPI — لكل فروعك</p>
        </div>
        {children}
        <SupportCard compact className="mt-5" />
      </div>
    </div>
  );
}

export function Login() {
  const { signIn, error } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <Shell>
      <Card>
        {IS_DEMO && <div className="mb-3"><Alert tone="info" title="نسخة تجريبية">دوس على الزرار وهتدخل علطول من غير حساب جوجل ولا كود — عشان تتفرج على الموقع بس.</Alert></div>}
        {savedJoin() && <div className="mb-3"><Alert tone="ok" title="لينك انضمام">هتنضم لمطعم بالكود <b dir="ltr">{savedJoin()}</b> بعد ما تدخل.</Alert></div>}
        <p className="mb-4 text-sm text-muted">ادخل بحساب Google. أول مرة بس هتختار إنت مدير ولا موظف، وبعد كده هتدخل علطول.</p>
        {error && <div className="mb-3"><Alert tone="error">{error}</Alert></div>}
        <Button size="lg" className="w-full" loading={busy} onClick={async () => { setBusy(true); await signIn(); setBusy(false); }}>
          <LogIn className="size-5" /> الدخول بحساب Google
        </Button>
      </Card>
    </Shell>
  );
}

type Membership = { status: string; reason?: string | null; match?: string; matchedName?: string | null };
function useMembership() {
  const { user } = useAuth();
  const [m, setM] = useState<Membership | null>(null);
  useEffect(() => (user ? onSnapshot(doc(db, 'memberships', user.uid), (s) => setM(s.exists() ? (s.data() as Membership) : null), () => setM(null)) : undefined), [user]);
  return m;
}

function Footer() {
  const { signOut, refresh } = useAuth();
  return (
    <div className="mt-4 flex justify-between">
      <Button variant="ghost" size="sm" onClick={refresh}><RefreshCw className="size-4" />تحديث الحالة</Button>
      <Button variant="ghost" size="sm" onClick={signOut}>تسجيل الخروج</Button>
    </div>
  );
}

/** First sign-in only: who are you? (never shown again once the account is linked) */
export function Onboarding() {
  const { user, refresh } = useAuth();
  const m = useMembership();
  const join = savedJoin();
  const [who, setWho] = useState<'manager' | 'staff' | null>(join ? 'staff' : null);
  return (
    <Shell>
      <Card>
        <p className="text-sm text-muted mb-4">إنت داخل بحساب <b dir="ltr">{user?.email}</b>. السؤال ده <b>أول مرة بس</b>.</p>
        {m?.status === 'rejected' && <div className="mb-3"><Alert tone="error" title="طلبك اللي فات اترفض">{m.reason || 'كلّم الإدارة.'}</Alert></div>}
        {!who && (
          <div className="grid gap-3">
            <button className="rounded-xl border border-line p-4 text-start hover:border-teal" onClick={() => setWho('manager')}>
              <div className="flex items-center gap-2 font-bold"><Building2 className="size-5 text-teal" />أنا صاحب مطعم / مدير</div>
              <p className="mt-1 text-sm text-muted">اعمل مطعمك وجرّب 14 يوم مجانًا.</p>
            </button>
            <button className="rounded-xl border border-line p-4 text-start hover:border-teal" onClick={() => setWho('staff')}>
              <div className="flex items-center gap-2 font-bold"><UserRound className="size-5 text-gold" />أنا موظف في مطعم</div>
              <p className="mt-1 text-sm text-muted">مش هتعمل مطعم: هتكتب كود المطعم وكودك اللي من الإدارة.</p>
            </button>
            <a href="/try" className="rounded-xl border border-dashed border-line p-4 text-start hover:border-teal">
              <div className="flex items-center gap-2 font-bold"><Eye className="size-5 text-muted" />بتفرج بس / عاوز أشوف الموقع</div>
              <p className="mt-1 text-sm text-muted">ادخل النسخة التجريبية وجرّب كل الوظايف من غير ما تعمل حساب مطعم.</p>
            </a>
          </div>
        )}
        {who === 'manager' && <CreateRestaurant onBack={() => setWho(null)} onDone={refresh} />}
        {who === 'staff' && <JoinRestaurant initialCode={join} onBack={() => setWho(null)} onDone={refresh} />}
        <Footer />
      </Card>
    </Shell>
  );
}

function Chips<T extends string>({ value, options, onChange }: { value: T | ''; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([k, label]) => (
        <button key={k} type="button" onClick={() => onChange(k)}
          className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${value === k ? 'border-teal bg-teal-soft text-teal' : 'border-line hover:border-teal'}`}>{label}</button>
      ))}
    </div>
  );
}

function CreateRestaurant({ onBack, onDone }: { onBack: () => void; onDone: () => Promise<void> }) {
  const { user } = useAuth();
  const toast = useToast();
  const savedPhone = (() => { try { return localStorage.getItem('servio_signup_phone') ?? ''; } catch { return ''; } })();
  const [f, setF] = useState({ name: '', managerName: user?.displayName ?? '', city: '', address: '', phone: savedPhone });
  const [info, setInfo] = useState<{ [K in keyof SignupInfo]: SignupInfo[K] | '' } & { whatsapp: boolean; link: string }>({ ownerRole: '', venueType: '', staffCount: '', branches: '', whatsapp: true, link: '' });
  const [agree, setAgree] = useState(false);
  // Do the staff have codes in the restaurant? Without codes they join with their details and the manager approves them.
  const [staffCodes, setStaffCodes] = useState<'yes' | 'no' | ''>('');
  // «ظبّط إيفرا على مطعمك»: the service styles and the evaluation system are picked right here, when it is on.
  const { cfg } = usePlatformConfig();
  const profOn = featureOn('restaurantProfile', cfg.features, null);
  const [prof, setProf] = useState<{ diningType: DiningType | ''; primaryStyle: ServiceStyle | ''; otherStyles: ServiceStyle[]; evalMode: EvalMode | '' }>({ diningType: '', primaryStyle: '', otherStyles: [], evalMode: '' });
  const toggleOther = (s: ServiceStyle) => setProf((p) => ({ ...p, otherStyles: p.otherStyles.includes(s) ? p.otherStyles.filter((x) => x !== s) : p.otherStyles.length >= 4 ? p.otherStyles : [...p.otherStyles, s] }));
  const chosen = !!(info.ownerRole && info.venueType && info.staffCount && info.branches && staffCodes) && (!profOn || !!(prof.diningType && prof.primaryStyle && prof.evalMode));
  const ready = f.name.trim().length >= 2 && f.managerName.trim().length >= 2 && f.city.trim().length >= 2 && f.address.trim().length >= 5 && !!normPhone(f.phone) && chosen && agree;
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      const r = await call<{ approval?: string }>('createRestaurant', { ...f, ...info, agreedToPolicies: agree, staffCodes: staffCodes === 'yes', ...(profOn ? { profile: { ...prof, otherStyles: prof.otherStyles.filter((s) => s !== prof.primaryStyle) } } : {}) });
      toast('ok', r?.approval === 'pending' ? 'اتسجل مطعمك ✔ — هنراجعه ونفعّلهولك قريب' : 'مطعمك جاهز 🎉 عندك 14 يوم تجربة مجانية');
      await onDone();
      window.location.assign('/setup');
    } catch (e) { toast('error', errorMessage(e)); setBusy(false); }
  }
  return (
    <div className="space-y-3">
      <Alert tone="info">لو صاحب المطعم ضافك كمدير بإيميلك ده، مش محتاج تعمل مطعم — دوس «تحديث الحالة» وهتدخل علطول.</Alert>
      <Field label="إنت مين في المطعم؟"><Chips value={info.ownerRole} options={SIGNUP_CHOICES.ownerRole} onChange={(v) => setInfo({ ...info, ownerRole: v })} /></Field>
      <Field label="اسم المطعم"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="نوع المكان"><Chips value={info.venueType} options={SIGNUP_CHOICES.venueType} onChange={(v) => setInfo({ ...info, venueType: v })} /></Field>
      {profOn && (
        <>
          <Field label="نوع مطعمك بالظبط" hint={prof.diningType ? `الأنسب ليه غالبًا: ${DINING_TYPES[prof.diningType].suggest.map((s) => SERVICE_STYLES[s].ar).join(' أو ')}` : 'التدريب بيتظبط على طبيعة شغل مكانك.'}>
            <Chips value={prof.diningType} options={(Object.keys(DINING_TYPES) as DiningType[]).map((k) => [k, `${DINING_TYPES[k].icon} ${DINING_TYPES[k].ar}`] as const)} onChange={(v) => setProf({ ...prof, diningType: v, primaryStyle: prof.primaryStyle || DINING_TYPES[v].suggest[0] })} />
          </Field>
          <Field label="نوع الخدمة الأساسي في مطعمك" hint={prof.primaryStyle ? SERVICE_STYLES[prof.primaryStyle].short : 'التدريب بيركّز على النوع ده.'}>
            <Chips value={prof.primaryStyle} options={STYLE_KEYS.map((k) => [k, `${SERVICE_STYLES[k].icon} ${SERVICE_STYLES[k].ar}`] as const)} onChange={(v) => setProf({ ...prof, primaryStyle: v, otherStyles: prof.otherStyles.filter((x) => x !== v) })} />
          </Field>
          {prof.primaryStyle && (
            <Field label="بتستخدم أنواع خدمة تانية كمان؟ (اختياري)" hint="اختار لحد 4 — تقدر تغيّرهم بعدين من الإعدادات.">
              <div className="flex flex-wrap gap-2">
                {STYLE_KEYS.filter((k) => k !== prof.primaryStyle).map((k) => (
                  <button key={k} type="button" onClick={() => toggleOther(k)}
                    className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${prof.otherStyles.includes(k) ? 'border-teal bg-teal-soft text-teal' : 'border-line hover:border-teal'}`}>{SERVICE_STYLES[k].icon} {SERVICE_STYLES[k].ar}</button>
                ))}
              </div>
            </Field>
          )}
          <Field label="عندك تقييم KPI في مطعمك؟" hint={prof.evalMode ? EVAL_MODES[prof.evalMode].desc : 'لو مفيش، صفحات الـKPI والحافز بتختفي.'}>
            <Chips value={prof.evalMode} options={(Object.keys(EVAL_MODES) as EvalMode[]).map((k) => [k, EVAL_MODES[k].ar] as const)} onChange={(v) => setProf({ ...prof, evalMode: v })} />
          </Field>
        </>
      )}
      <Field label="عدد الموظفين تقريبًا"><Chips value={info.staffCount} options={SIGNUP_CHOICES.staffCount} onChange={(v) => setInfo({ ...info, staffCount: v })} /></Field>
      <Field label="موظفينك ليهم أكواد في المطعم؟" hint={staffCodes === 'yes' ? 'الموظف يكتب كوده واسمه، ولو مطابقين لكشفك يدخل علطول.' : staffCodes === 'no' ? 'الموظف يكتب اسمه ورقمه ووظيفته، والطلب يوصلك توافق عليه بضغطة.' : 'زي رقم الموظف في كشف المرتبات أو جهاز البصمة. تقدر تغيّره بعدين.'}>
        <Chips value={staffCodes} options={[['yes', 'أيوه، ليهم أكواد'], ['no', 'لأ، مفيش أكواد']] as const} onChange={setStaffCodes} />
      </Field>
      <Field label="عدد الفروع"><Chips value={info.branches} options={SIGNUP_CHOICES.branches} onChange={(v) => setInfo({ ...info, branches: v })} /></Field>
      <Field label="اسمك"><Input value={f.managerName} onChange={(e) => setF({ ...f, managerName: e.target.value })} /></Field>
      <Field label="رقم الموبايل"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} dir="ltr" inputMode="tel" placeholder="01xxxxxxxxx" /></Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--teal)]" checked={info.whatsapp} onChange={(e) => setInfo({ ...info, whatsapp: e.target.checked })} />الرقم ده عليه واتساب</label>
      <Field label="المدينة"><Input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder="مثلاً: القاهرة" /></Field>
      <Field label="عنوان المطعم"><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="الشارع، المنطقة" /></Field>
      <Field label="لينك صفحة المطعم (اختياري — بيخلّينا نفعّلك أسرع)"><Input value={info.link} onChange={(e) => setInfo({ ...info, link: e.target.value })} dir="ltr" inputMode="url" placeholder="فيسبوك أو إنستجرام أو جوجل ماب" /></Field>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-4 accent-[var(--teal)]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>موافق على <a href="/policies" target="_blank" rel="noreferrer" className="font-semibold text-teal underline">شروط الاستخدام وسياسة الخصوصية</a>، والبيانات اللي كتبتها صحيحة.</span></label>
      <p className="text-xs text-muted">كل الخانات مطلوبة ماعدا اللينك. فريق IVRA بيراجع المطعم قبل ما يتفعل، وممكن نكلمك على رقمك.</p>
      <Button className="w-full" loading={busy} onClick={submit} disabled={!ready}>اعمل المطعم وابدأ التجربة</Button>
      <Button variant="ghost" size="sm" onClick={onBack}>رجوع</Button>
    </div>
  );
}

/** More than a first name (the server checks it too; its rules would weigh on the first page). */
const isFullName = (s: string) => s.trim().split(/\s+/).length > 1;

function JoinRestaurant({ initialCode, onBack, onDone }: { initialCode: string; onBack: () => void; onDone: () => Promise<void> }) {
  const { user } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ restaurantCode: initialCode, employeeCode: '', fullName: user?.displayName ?? '', phone: '', shiftId: '', positionId: '' });
  const [found, setFound] = useState<{ restaurantName: string; logo?: string | null; logoTone?: LogoTone; branchName: string | null; codes?: boolean; shifts: { id: string; nameAr: string; start: string; end: string }[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function check(code = f.restaurantCode) {
    setBusy(true); setErr(null);
    try { setFound(await call<{ restaurantName: string; branchName: string | null; shifts: { id: string; nameAr: string; start: string; end: string }[] }>('lookupJoinCode', { code })); }
    catch (e) { setErr(errorMessage(e)); setFound(null); }
    setBusy(false);
  }
  useEffect(() => { if (initialCode) check(initialCode); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const noCodes = found?.codes === false;
  async function submit() {
    setBusy(true); setErr(null);
    try {
      const r = await call<{ linked?: boolean; matchedName?: string | null }>('requestAccess', noCodes ? { ...f, employeeCode: '' } : { ...f, positionId: '' });
      try { sessionStorage.removeItem(JOIN_KEY); } catch { /* ignore */ }
      if (r.linked) { toast('ok', `أهلًا ${r.matchedName ?? ''} 👋 اتعرّفنا عليك`); await onDone(); window.location.assign('/profile'); return; }
      toast('ok', 'تمام، طلبك وصل للمدير');
      await onDone();
    } catch (e) { setErr(errorMessage(e)); }
    setBusy(false);
  }

  if (!found) return (
    <div className="space-y-3">
      <p className="text-sm font-bold">خطوة 1 من 2 — كود المطعم أو الفرع</p>
      <Field label="كود المطعم أو الفرع" hint="خده من المدير، أو افتح لينك الانضمام اللي بعته"><Input value={f.restaurantCode} onChange={(e) => setF({ ...f, restaurantCode: e.target.value.toUpperCase() })} placeholder="مثال: K7M2QX" dir="ltr" /></Field>
      {err && <Alert tone="error">{err}</Alert>}
      <Button className="w-full" loading={busy} onClick={() => check()} disabled={f.restaurantCode.trim().length < 4}>التالي</Button>
      <Button variant="ghost" size="sm" onClick={onBack}>رجوع</Button>
    </div>
  );
  return (
    <div className="space-y-3">
      <p className="text-sm font-bold">خطوة 2 من 2 — بياناتك</p>
      {found.logo && <LogoImg logo={found.logo} tone={found.logoTone} name={found.restaurantName} className="mx-auto max-h-20 max-w-[220px]" />}
      <Alert tone="ok" title={found.restaurantName}>{found.branchName ? `فرع: ${found.branchName}. ` : ''}لو ده مش مطعمك <button className="underline" onClick={() => { setFound(null); setErr(null); }}>غيّر الكود</button>.</Alert>
      {noCodes && <Alert tone="info">مفيش أكواد للموظفين هنا. اكتب بياناتك، والطلب هيوصل للمدير يوافق عليه، وبعدها تبدأ تتدرب.</Alert>}
      {noCodes ? (
        <Field label="وظيفتك">
          <select className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm" value={f.positionId} onChange={(e) => setF({ ...f, positionId: e.target.value })} aria-label="وظيفتك">
            <option value="">اختار وظيفتك</option>
            {JOIN_POSITIONS.map((p) => <option key={p.id} value={p.id}>{p.titleAr}</option>)}
          </select>
        </Field>
      ) : <Field label="كودك في المطعم" hint="نفس الكود اللي في كشف الموظفين (اسأل المشرف لو مش عارفه)"><Input value={f.employeeCode} onChange={(e) => setF({ ...f, employeeCode: e.target.value })} placeholder="مثال: 105" dir="ltr" /></Field>}
      <Field label="اسمك بالكامل" error={f.fullName.trim() && !isFullName(f.fullName) ? 'اكتب اسمك بالكامل، مش الاسم الأول بس' : undefined} hint={noCodes ? 'اسمك الحقيقي عشان المدير يعرفك' : 'زي ما هو مكتوب في كشف المطعم، عشان نتأكد إن الكود بتاعك'}><Input value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
      <Field label="رقم الموبايل" error={f.phone.trim() && !normPhone(f.phone) ? 'الرقم مش صحيح' : undefined}><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} dir="ltr" inputMode="tel" placeholder="01xxxxxxxxx" /></Field>
      <div>
        <p className="mb-1 text-sm font-semibold">الشيفت بتاعك</p>
        <div className="grid grid-cols-2 gap-2">
          {(found.shifts ?? []).map((s) => (
            <button key={s.id} type="button" onClick={() => setF({ ...f, shiftId: s.id })}
              className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${f.shiftId === s.id ? 'border-teal bg-teal-soft text-teal' : 'border-line bg-surface hover:bg-surface-2'}`}>
              {s.nameAr}{s.start && s.end ? <span className="block text-xs font-normal text-muted" dir="ltr">{s.start} – {s.end}</span> : null}
            </button>
          ))}
        </div>
      </div>
      {err && <Alert tone="error">{err}</Alert>}
      <Button className="w-full" loading={busy} onClick={submit} disabled={(noCodes ? !f.positionId : !f.employeeCode.trim()) || !isFullName(f.fullName) || !normPhone(f.phone) || !f.shiftId}>{noCodes ? 'ابعت طلب الانضمام' : 'ادخل'}</Button>
      <Button variant="ghost" size="sm" onClick={onBack}>رجوع</Button>
    </div>
  );
}

export function Pending() {
  const { refresh } = useAuth();
  const m = useMembership();
  useEffect(() => { if (m?.status === 'active') refresh(); }, [m?.status, refresh]);
  return (
    <Shell>
      <Card>
        <div className="mb-3 flex items-center gap-2 text-gold"><Clock className="size-5" /><p className="font-bold">طلبك عند المدير</p></div>
        <Alert tone={m?.match === 'ok' ? 'ok' : 'info'}>
          {m?.match === 'ok' ? <>لقينا اسمك في كشف الموظفين ✔ — أول ما المدير يوافق هتدخل علطول.</> : m?.match === 'conflict' ? <>الكود ده اتكتب من حساب تاني كمان، فالمدير هيتأكد بنفسه قبل ما يوافق.</> : <>المدير هيراجع بياناتك ويوافق.</>}
        </Alert>
        <Footer />
      </Card>
    </Shell>
  );
}

export function Suspended() {
  const { signOut } = useAuth();
  return (
    <Shell>
      <Card>
        <div className="flex items-center gap-2 text-crimson mb-2"><ShieldOff className="size-5" /><p className="font-bold">الحساب موقوف</p></div>
        <p className="text-sm text-muted">تم إيقاف هذا الحساب من الإدارة. تواصل مع مديرك المباشر.</p>
        <Button variant="secondary" className="mt-4 w-full" onClick={signOut}>تسجيل الخروج</Button>
      </Card>
    </Shell>
  );
}

/** The platform owner is reviewing a new restaurant, or stopped it. */
export function RestaurantClosed({ review }: { review: boolean }) {
  const { signOut, refresh } = useAuth();
  return (
    <Shell>
      <Card>
        <div className={`mb-2 flex items-center gap-2 ${review ? 'text-gold' : 'text-crimson'}`}>{review ? <Clock className="size-5" /> : <ShieldOff className="size-5" />}<p className="font-bold">{review ? 'مطعمك تحت المراجعة' : 'المطعم موقوف'}</p></div>
        <p className="text-sm text-muted">{review ? 'سجلنا مطعمك ✔ — فريق IVRA بيراجعه وهيتفعل قريب. عاوز نفعّلك أسرع؟ كلّمنا واتساب.' : 'الخدمة متوقفة للمطعم ده حاليًا. تواصل مع فريق IVRA.'}</p>
        <SupportCard className="mt-4" />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={refresh}>تحديث الحالة</Button>
          <Button variant="ghost" onClick={signOut}>تسجيل الخروج</Button>
        </div>
      </Card>
    </Shell>
  );
}

export function AuthError() {
  const { error, refresh, signOut } = useAuth();
  return (
    <Shell>
      <Card>
        <Alert tone="error" title="تعذر التحقق من الحساب">{error}</Alert>
        <div className="mt-4 flex gap-2"><Button onClick={refresh} className="flex-1">إعادة المحاولة</Button><Button variant="secondary" onClick={signOut}>خروج</Button></div>
      </Card>
    </Shell>
  );
}

/** A new email/password account: confirm the email (link sent on sign-up) before using the site. */
export function VerifyEmail() {
  const { user, refresh, resendVerification, signOut } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error' | 'info'; text: string } | null>(null);
  useEffect(() => {
    // pick up the confirmation automatically when the user comes back to this tab
    const f = () => { if (document.visibilityState === 'visible') void refresh(); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [refresh]);
  return (
    <Shell>
      <Card>
        <div className="mb-3 flex items-center gap-2 text-teal"><MailCheck className="size-5" /><p className="font-bold">أكّد الإيميل بتاعك</p></div>
        <p className="text-sm text-muted">بعتنا لينك تأكيد على <b dir="ltr">{user?.email}</b>. افتحه من الإيميل (لو مش لاقيه بص في Spam)، وبعدين ارجع هنا ودوس "أكدت".</p>
        {msg && <div className="mt-3"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button loading={busy === 'check'} onClick={async () => {
            setBusy('check'); setMsg(null);
            await refresh();
            setBusy(null);
            setMsg({ tone: 'info', text: 'لسه الإيميل متأكدش — افتح اللينك اللي في الإيميل الأول.' });
          }}><RefreshCw className="size-4" />أكدت</Button>
          <Button variant="secondary" loading={busy === 'send'} onClick={async () => {
            setBusy('send'); setMsg(null);
            try { await resendVerification(); setMsg({ tone: 'ok', text: 'بعتنا اللينك تاني ✔' }); } catch (e) { setMsg({ tone: 'error', text: (e as Error).message }); }
            setBusy(null);
          }}>ابعت اللينك تاني</Button>
          <Button variant="ghost" onClick={signOut}>تسجيل الخروج</Button>
        </div>
      </Card>
    </Shell>
  );
}
