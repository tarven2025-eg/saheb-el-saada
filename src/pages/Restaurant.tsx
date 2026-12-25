import { SetupChecklist } from '@/components/SetupChecklist';
import { prepareMenuFiles } from '@/lib/menuFiles';
import { useEffect, useState, type ReactNode } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { Store, Copy, XCircle, Plus, Sparkles, Upload, CreditCard, MessageCircle, RefreshCw, ShieldCheck, ImagePlus, Trash2 } from 'lucide-react';
import { shrinkLogo, type ShrunkLogo } from '@/lib/image';
import { LogoImg } from '@/lib/brand';
import type { LogoTone } from '@shared/brand';
import { useAuth } from '@/lib/auth';
import { useDocData, useRestaurantProfile } from '@/lib/hooks';
import { ProfileForm } from './ProfileSetup';
import { normPhone } from '@shared/phone';
import { latinDigits } from '@shared/dailySheet';
import { useBranch, ALL, MAIN_BRANCH } from '@/lib/branch';
import { useCollection } from '@/lib/hooks';
import { call, db, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Checkbox, Field, Input, Modal, PageHeader, Spinner, Textarea, useToast } from '@/components/ui';
import { PLANS, EXTRA_BRANCH_EGP, fmtEgp, usdOf, trialDaysLeft, planActive, paidExtraBranches, freeBranchesOf, type RestaurantPlan } from '@shared/plans';

type RestaurantDoc = { name: string; joinCode: string; plan: RestaurantPlan; ownerUid: string; joinPolicy?: { autoLink?: boolean; codes?: boolean }; setup?: { status: string; profile?: { summaryAr?: string }; menuItems?: number }; logo?: string; logoTone?: LogoTone };
type Branch = { id: string; nameAr: string; code: string; active: boolean; content?: 'own' | 'main'; setup?: { status?: string; menuItems?: number }; staffCodes?: boolean; logo?: string | null; logoTone?: LogoTone };
type WizardBranch = { id: string; code: string; name: string; staffCodes: boolean };

const joinLink = (code: string) => `${window.location.origin}/join/${code}`;
const waLink = (name: string, code: string) => `https://wa.me/?text=${encodeURIComponent(`ادخل على تدريب ${name}: ${joinLink(code)}`)}`;
/** What happens to a new employee, by the branch's answer. */
const joinHint = (codes: boolean, autoLink: boolean) => (codes
  ? `الموظف يكتب كوده واسمه، ولو مطابقين لكشف الفرع ${autoLink ? 'يدخل علطول' : 'طلبه يوصلك توافق عليه'}.`
  : 'الموظف يكتب اسمه ورقمه ووظيفته، والطلب يوصلك توافق عليه بضغطة.');

export default function Restaurant() {
  const { rid, can, branchScope } = useAuth();
  const toast = useToast();
  const [r, setR] = useState<RestaurantDoc | null>(null);
  const branches = useCollection<Branch>('branches', [], 'branches');
  const [wizard, setWizard] = useState<WizardBranch | 'new' | null>(null);
  const [logoOf, setLogoOf] = useState<string | null>(null); // the branch whose logo is open
  // A branch is ready once it has its own menu; its staff have codes or not on their own, else like the restaurant.
  const branchReady = (b: Branch) => b.setup?.status === 'done' && !!b.setup.menuItems;
  const codesOf = (b: Branch) => (typeof b.staffCodes === 'boolean' ? b.staffCodes : r?.joinPolicy?.codes !== false);
  const openWizard = (b: Branch) => setWizard({ id: b.id, code: b.code ?? '', name: b.nameAr, staffCodes: codesOf(b) });
  const setContent = async (branchId: string, content: 'main' | 'own') => {
    if (!window.confirm(content === 'main' ? 'الفرع ده هيمشي على منيو وأسئلة وطريقة خدمة الفرع الرئيسي. نكمل؟' : 'الفرع ده هيبقى ليه منيو خاص، وهيبدأ فاضي لحد ما تجهزه. نكمل؟')) return false;
    try { await call('setBranchContent', { branchId, content }); toast('ok', 'اتغيّر'); return true; } catch (e) { toast('error', errorMessage(e)); return false; }
  };
  useEffect(() => (rid ? onSnapshot(doc(db, 'restaurants', rid), (s) => setR(s.exists() ? (s.data() as RestaurantDoc) : null), () => setR(null)) : undefined), [rid]);
  if (!r || (branches.loading && !branches.data.length)) return <Spinner />;
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); toast('ok', 'اتنسخ'); } catch { toast('error', 'انسخه يدوي'); } };
  const days = trialDaysLeft(r.plan);
  const active = branches.data.filter((b) => b.active);
  // Older restaurants have no document for their main branch: its code and its answer are the restaurant's.
  const mainBranch: Branch = { ...(active.find((b) => b.id === MAIN_BRANCH) ?? { id: MAIN_BRANCH, nameAr: 'الفرع الرئيسي', active: true }), code: r.joinCode };
  const all = [mainBranch, ...active.filter((b) => b.id !== MAIN_BRANCH)];
  const multi = all.length > 1;
  const branchCard = (
      <Card title="الفروع" subtitle={multi ? 'كل فرع ليه كود ولينك خاصين بيه، واللي يدخل بيهم بيتسجل على الفرع ده بس' : 'كل فرع ليه كود انضمام خاص — الموظف بيتسجل على فرعه تلقائي'}>
        {multi ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {all.filter((b) => !branchScope || branchScope === b.id).map((b) => (
              <BranchBox key={b.id} b={b} shareAs={b.id === MAIN_BRANCH ? r.name : b.nameAr} codes={codesOf(b)} autoLink={r.joinPolicy?.autoLink !== false} canChoose={!branchScope} onCopy={copy} onLogo={() => setLogoOf(b.id)}>
                {b.id !== MAIN_BRANCH && (
                  <div className="flex flex-wrap items-center gap-1 text-xs text-muted">
                    <span>{b.content === 'main' ? 'نفس منيو الرئيسي' : branchReady(b) ? 'منيو خاص — متجهّز' : 'منيو خاص — لسه محتاج تجهيز'}</span>
                    {can('gm') && b.content !== 'main' && !branchReady(b) && <>
                      <Button size="sm" variant="secondary" onClick={() => openWizard(b)}>كمّل تجهيز الفرع</Button>
                      <Button size="sm" variant="ghost" onClick={() => setContent(b.id, 'main')}>خليه نفس منيو الرئيسي</Button>
                    </>}
                    {can('gm') && b.content === 'main' && <Button size="sm" variant="ghost" onClick={async () => { if (await setContent(b.id, 'own') && !branchReady(b)) openWizard(b); }}>خليه بمنيو خاص</Button>}
                  </div>
                )}
              </BranchBox>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 flex-1 basis-40 font-medium">{mainBranch.nameAr}</span>
            {r.joinCode && <span className="flex items-center gap-2"><b dir="ltr">{r.joinCode}</b><Button size="sm" variant="ghost" onClick={() => copy(joinLink(r.joinCode))}><Copy className="size-4" />لينك</Button><RotateButton /></span>}
          </div>
        )}
        {can('gm') && <Button className="mt-3" onClick={() => setWizard('new')}><Plus className="size-4" />إضافة فرع جديد</Button>}
      </Card>
  );

  // Outside the cards: adding the second branch moves its card, and the open steps must not start over.
  const windows = <>
      {branches.data.filter((b) => b.id === logoOf).map((b) => (
        <Modal key={b.id} open onClose={() => setLogoOf(null)} title={`لوجو ${b.nameAr}`}>
          <LogoEditor name={b.nameAr} logo={b.logo} tone={b.logoTone} branchId={b.id} />
          <p className="mt-3 text-sm text-muted">{b.logo ? `كل اللي شغالين في الفرع ده بيشوفوا «${b.nameAr}» واللوجو ده بس: في الموقع وصفحة الانضمام والشهادات وورق القبض.` : `من غير لوجو خاص، الفرع بيظهر باسم ولوجو ${r.name}. أول ما ترفع لوجو هيظهر باسمه «${b.nameAr}» ولوجوه هو.`}</p>
        </Modal>
      ))}
      {wizard && <BranchWizard resume={wizard === 'new' ? undefined : wizard} codes={r.joinPolicy?.codes !== false} onClose={() => setWizard(null)} />}
  </>;

  return (<>
    <div className="space-y-4">
      <PageHeader title={r.name} subtitle="بيانات المطعم والفروع والاشتراك" icon={<Store className="size-6" />} />
      <SetupChecklist />
      {!planActive(r.plan) && <Alert tone="error" title="الاشتراك انتهى">الموظفين مش هيقدروا يكملوا تدريب لحد ما تجدد الاشتراك.</Alert>}

      {rid !== 'saada' && rid !== 'demo' && (
        <Card title="لوجو المطعم" subtitle="بيظهر لكل الموظفين فوق في الموقع، وفي صفحة الانضمام، والشهادات وورق القبض">
          <LogoEditor name={r.name} logo={r.logo} tone={r.logoTone} />
        </Card>
      )}

      {multi ? <>
        {branchCard}
        <Card title="انضمام الموظفين" subtitle="ابعت لكل موظف لينك أو كود فرعه — يدخل بجوجل ويكتب بياناته مرة واحدة">
          <p className="text-xs text-muted">المديرين: ضيفهم من صفحة الموظفين بإيميلهم، وهيدخلوا علطول بنفس الإيميل.</p>
          <JoinSecurity autoLink={r.joinPolicy?.autoLink !== false} codes={all.some(codesOf)} multi canChoose={!branchScope} />
        </Card>
      </> : (
        <Card title="انضمام الموظفين" subtitle="ابعت اللينك أو الكود للموظفين — كل واحد يدخل بجوجل ويكتب كوده مرة واحدة">
          <div className="space-y-2">
            {r.joinCode ? <>
            <div className="flex flex-wrap items-center gap-2"><span className="text-sm text-muted">كود المطعم:</span><b dir="ltr" className="text-xl tracking-widest">{r.joinCode}</b><Button size="sm" variant="ghost" onClick={() => copy(r.joinCode)}><Copy className="size-4" /></Button></div>
            <div className="flex flex-wrap items-center gap-2"><span dir="ltr" className="break-all text-sm">{joinLink(r.joinCode)}</span><Button size="sm" variant="secondary" onClick={() => copy(joinLink(r.joinCode))}><Copy className="size-4" />نسخ اللينك</Button>
              <a className="inline-flex items-center gap-1 text-sm text-teal" href={waLink(r.name, r.joinCode)} target="_blank" rel="noreferrer"><MessageCircle className="size-4" />واتساب</a></div>
            </> : <p className="text-sm text-muted">كود الانضمام لسه مش جاهز — دوس «كود جديد» تحت.</p>}
            <p className="text-xs text-muted">المديرين: ضيفهم من صفحة الموظفين بإيميلهم، وهيدخلوا علطول بنفس الإيميل.</p>
          </div>
          <JoinSecurity autoLink={r.joinPolicy?.autoLink !== false} codes={r.joinPolicy?.codes !== false} multi={false} canChoose={!branchScope} />
        </Card>
      )}

      <AiSetup main={r.setup} />

      {!multi && branchCard}

      {can('gm') && <Subscription plan={r.plan} days={days} branches={Math.max(1, active.length)} />}
    </div>
    {windows}
  </>);
}

/** «موظفينه ليهم أكواد؟»: one branch's own answer (the main branch's is the restaurant's). */
function CodesChoice({ value, branch }: { value: boolean; branch?: { id: string; nameAr: string } }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const pick = async (v: boolean) => {
    setBusy(true);
    const who = branch ? `موظفين ${branch.nameAr}` : 'الموظفين';
    try { await call('setJoinPolicy', { codes: v, ...(branch ? { branchId: branch.id } : {}) }); toast('ok', v ? `${who} هيدخلوا بأكوادهم` : `${who} هيبعتوا بياناتهم وإنت توافق عليهم`); }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  };
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={branch ? `موظفين ${branch.nameAr} ليهم أكواد؟` : 'موظفينك ليهم أكواد؟'}>
      {([[true, 'أيوه، ليهم أكواد'], [false, 'لأ، مفيش أكواد']] as const).map(([v, label]) => (
        <button key={label} type="button" aria-pressed={v === value} disabled={busy || v === value} onClick={() => pick(v)}
          className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${v === value ? 'border-teal bg-teal-soft text-teal' : 'border-line hover:border-teal'}`}>{label}</button>
      ))}
    </div>
  );
}

/** One branch: its own code and link, and its own answer to «موظفينه ليهم أكواد؟». */
function BranchBox({ b, shareAs, codes, autoLink, canChoose, onCopy, onLogo, children }: { b: Branch; /** the name in the WhatsApp message */ shareAs: string; codes: boolean; autoLink: boolean; canChoose: boolean; onCopy: (t: string) => void; onLogo: () => void; children?: ReactNode }) {
  const main = b.id === MAIN_BRANCH;
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-canvas p-3" aria-label={b.nameAr}>
      <div className="flex items-center gap-3">
        {!main && (
          <button type="button" onClick={onLogo} title="لوجو الفرع" className="grid h-12 w-20 shrink-0 place-items-center rounded-xl border border-dashed border-line bg-surface p-1 text-[11px] font-bold text-teal hover:border-teal">
            {b.logo ? <LogoImg logo={b.logo} tone={b.logoTone} name={`لوجو ${b.nameAr}`} className="max-h-10 max-w-full" /> : <span className="flex flex-col items-center gap-0.5"><ImagePlus className="size-4" />لوجو الفرع</span>}
          </button>
        )}
        <h3 className="min-w-0 flex-1 text-base font-bold">{b.nameAr}</h3>
      </div>
      {children}
      <div className="rounded-xl bg-surface p-3">
        <p className="text-xs font-semibold text-muted">كود الفرع</p>
        {b.code ? <>
          <div className="flex flex-wrap items-center gap-2"><b dir="ltr" className="text-2xl tracking-widest">{b.code}</b><Button size="sm" variant="ghost" onClick={() => onCopy(b.code)}><Copy className="size-4" />نسخ الكود</Button></div>
          <p dir="ltr" className="mt-1 break-all text-end text-xs text-muted">{joinLink(b.code)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => onCopy(joinLink(b.code))}><Copy className="size-4" />نسخ اللينك</Button>
            <a className="inline-flex items-center gap-1 px-1 text-sm text-teal" href={waLink(shareAs, b.code)} target="_blank" rel="noreferrer"><MessageCircle className="size-4" />واتساب</a>
            <RotateButton branchId={main ? undefined : b.id} />
          </div>
        </> : <div className="flex flex-wrap items-center gap-2 text-sm text-muted">لسه مفيش كود. <RotateButton branchId={main ? undefined : b.id} /></div>}
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">موظفين الفرع ده ليهم أكواد؟{!canChoose && <span className="font-normal text-muted"> {codes ? 'أيوه، ليهم أكواد' : 'لأ، مفيش أكواد'}</span>}</p>
        {canChoose && <CodesChoice value={codes} branch={b} />}
        <p className="mt-1.5 text-xs text-muted">{joinHint(codes, autoLink)}</p>
      </div>
    </section>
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

function JoinSecurity({ autoLink, codes, multi, canChoose }: { autoLink: boolean; /** with several branches: any of them has codes */ codes: boolean; multi: boolean; canChoose: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <div className="mt-4 space-y-2 rounded-xl border border-line bg-canvas p-3">
      <p className="flex items-center gap-2 text-sm font-bold"><ShieldCheck className="size-4 text-teal" />أمان الدخول</p>
      <ul className="list-disc space-y-1 ps-5 text-xs text-muted">
        {multi ? <li>كود الفرع لوحده مش بيدخّل حد: يا كود موظف موجود في كشفك واسمه مطابق، يا إما إنت توافق عليه من «طلبات الانضمام».</li>
          : codes ? <li>كود المطعم لوحده مش بيدخّل حد: لازم كود موظف موجود في كشفك واسمه مطابق.</li>
            : <li>مطعمك من غير أكواد: الموظف بيكتب اسمه ورقمه ووظيفته، ومحدش بيدخل غير لما توافق عليه من «طلبات الانضمام».</li>}
        <li>أي حساب يغلط في الكود كذا مرة بيتقفل ساعة.</li>
        <li>كل ما موظف يدخل بنفسه بيوصلك إشعار، ولو مش هو افصل حسابه من ملفه.</li>
        {multi && <li>كود فرع اتسرب؟ دوس «كود جديد» في مربع الفرع، والقديم يبطل في ساعتها.</li>}
      </ul>
      {!multi && (
        <div className="text-sm">
          <p className="mb-1 font-semibold">موظفينك ليهم أكواد في المطعم؟</p>
          <CodesChoice value={codes} />
        </div>
      )}
      {codes && canChoose && <Checkbox checked={!autoLink} disabled={busy} label={`ماحدش يدخل غير بموافقتي${multi ? ' في أي فرع' : ''} (حتى لو الكود والاسم مطابقين)`} onChange={async (v) => {
        setBusy(true);
        try { await call('setJoinPolicy', { autoLink: !v }); toast('ok', v ? 'كل طلب انضمام هيستنى موافقتك' : 'المطابقين للكشف هيدخلوا علطول'); }
        catch (e) { toast('error', errorMessage(e)); }
        setBusy(false);
      }} />}
      {!multi && <div className="flex flex-wrap items-center gap-2 text-xs text-muted">الكود اتسرب؟ <RotateButton /></div>}
    </div>
  );
}

/**
 * «إضافة فرع جديد»: a step-by-step setup, like opening a new account. The owner says whether the branch has the main
 * branch's menu and service; if not, the branch starts empty and is set up from scratch (service style, service & tax,
 * its own menu). It can be left half-way and finished later («كمّل تجهيز الفرع»).
 */
function BranchWizard({ resume, codes, onClose }: { resume?: WizardBranch; codes: boolean; onClose: () => void }) {
  const toast = useToast();
  const { on: profileOn } = useRestaurantProfile();
  const [step, setStep] = useState<'open' | 'info' | 'kind' | 'profile' | 'billing' | 'menu' | 'done'>(resume ? 'open' : 'info');
  const [f, setF] = useState({ nameAr: '', city: '', address: '', phone: '' });
  const [same, setSame] = useState<boolean | null>(null);
  const [staffCodes, setStaffCodes] = useState<boolean>(resume?.staffCodes ?? codes);
  const [logo, setLogo] = useState<ShrunkLogo | null>(null);
  const [made, setMade] = useState<{ id: string; code: string; name: string } | null>(resume ?? null);
  // What is already saved for this branch: shown again, so coming back never wipes it.
  const savedProfile = useDocData<{ setAtMs?: number }>(made && profileOn ? `systemSettings/profile_${made.id}` : null);
  const savedBill = useDocData<{ serviceRatePercent?: number; taxRatePercent?: number }>(made ? `systemSettings/billing_${made.id}` : null);
  const [typedBill, setBill] = useState<{ service: string; tax: string } | null>(null);
  const bill = typedBill ?? { service: String(savedBill.data?.serviceRatePercent ?? ''), tax: String(savedBill.data?.taxRatePercent ?? '') };
  // Coming back later opens the first step that is still missing.
  useEffect(() => {
    if (step === 'open' && !savedProfile.loading && !savedBill.loading) setStep(profileOn && !savedProfile.data?.setAtMs ? 'profile' : !savedBill.data ? 'billing' : 'menu');
  }, [step, profileOn, savedProfile.loading, savedProfile.data, savedBill.loading, savedBill.data]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const phoneBad = !!f.phone.trim() && !normPhone(f.phone);
  const steps = same === true ? ['البيانات', 'المنيو والخدمة', 'خلصنا'] : ['البيانات', 'المنيو والخدمة', ...(profileOn ? ['طريقة الخدمة'] : []), 'الخدمة والضريبة', 'المنيو', 'خلصنا'];
  const idx = { open: 2, info: 0, kind: 1, profile: 2, billing: profileOn ? 3 : 2, menu: profileOn ? 4 : 3, done: same === true ? 2 : steps.length - 1 }[step];
  const create = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await call<{ branchId: string; joinCode: string }>('addBranch', { ...f, phone: f.phone.trim() || undefined, sameAsMain: same === true, staffCodes, ...logo });
      setMade({ id: r.branchId, code: r.joinCode, name: f.nameAr.trim() });
      setStep(same ? 'done' : profileOn ? 'profile' : 'billing');
    } catch (e) { setErr(errorMessage(e)); }
    setBusy(false);
  };
  const saveBill = async () => {
    setBusy(true); setErr(null);
    try {
      await call('updateSettings', { key: 'billing', value: { serviceRatePercent: Number(bill.service || 0), taxRatePercent: Number(bill.tax || 0) }, branchId: made!.id });
      setStep('menu');
    } catch (e) { setErr(errorMessage(e)); }
    setBusy(false);
  };
  const link = made ? joinLink(made.code) : '';
  const pct = (v: string) => v === '' || (Number(v) >= 0 && Number(v) <= 50);
  const digits = (v: string) => latinDigits(v).replace(/[٫,]/g, '.').replace(/[^\d.]/g, ''); // «١٢» and «12%» are fine too
  return (
    <Modal open wide onClose={onClose} title={made ? `تجهيز ${made.name}` : 'إضافة فرع جديد'}>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {steps.map((t, i) => <span key={t} className={`rounded-full px-3 py-1 text-xs font-bold ${i === idx ? 'bg-teal text-white' : i < idx ? 'bg-teal/15 text-teal' : 'bg-line/60 text-muted'}`}>{i + 1}. {t}</span>)}
      </div>
      {step === 'open' && <Spinner />}
      {step === 'info' && (
        <div className="space-y-3">
          <p className="text-sm text-muted">هنجهّز الفرع خطوة بخطوة زي ما عملت حساب مطعمك أول مرة. تقدر تقفل في أي وقت وتكمّل بعدين.</p>
          <Field label="اسم الفرع" hint="الاسم اللي الموظفين هيشوفوه وهما بيسجلوا، مثلاً: بوبيني – التجمع"><Input value={f.nameAr} onChange={(e) => setF({ ...f, nameAr: e.target.value })} /></Field>
          <Field label="المدينة (اختياري)"><Input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder="مثلاً: القاهرة" /></Field>
          <Field label="عنوان الفرع (اختياري)"><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="الشارع، المنطقة" /></Field>
          <Field label="تليفون الفرع (اختياري)" error={phoneBad ? 'الرقم مش صحيح' : undefined}><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} dir="ltr" inputMode="tel" placeholder="01xxxxxxxxx" /></Field>
          <div>
            <p className="mb-1 text-sm font-semibold">لوجو الفرع (اختياري)</p>
            <div className="flex flex-wrap items-center gap-3">
              {logo && <span className="grid h-16 w-32 place-items-center rounded-xl border border-dashed border-line bg-canvas p-1"><LogoImg logo={logo.logo} tone={logo.logoTone} name="لوجو الفرع" className="max-h-14 max-w-full" /></span>}
              <PickLogo label={logo ? 'غيّر اللوجو' : 'ارفع لوجو الفرع'} onPick={setLogo} />
              {logo && <Button size="sm" variant="ghost" onClick={() => setLogo(null)}><Trash2 className="size-4" />شيله</Button>}
            </div>
            <p className="mt-1 text-xs text-muted">لو الفرع ليه اسم ولوجو لوحده ارفعه، وموظفينه هيشوفوا اسمه ولوجوه بس. لو سبته فاضي هيظهر اسم ولوجو المطعم.</p>
          </div>
          <div className="flex justify-end"><Button disabled={f.nameAr.trim().length < 2 || phoneBad} onClick={() => setStep('kind')}>التالي</Button></div>
        </div>
      )}
      {step === 'kind' && (
        <div className="space-y-4">
          <div>
            <p className="mb-2 font-bold">الفرع ده نفس منيو وطريقة خدمة الفرع الرئيسي؟</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {([[true, 'أيوه، نفس الرئيسي', 'نفس المنيو والأسئلة والتدريب وطريقة الخدمة. الموظفين والحضور والمرتبات بتاعته لوحده.'], [false, 'لأ، مختلف', 'مطعم تاني بمنيو وطريقة خدمة خاصين بيه. هيبدأ فاضي وتجهّزه من الأول، ومش هيظهر فيه أي حاجة من فرع تاني.']] as const).map(([v, t, d]) => (
                <button key={t} type="button" onClick={() => setSame(v)} className={`rounded-2xl border-2 p-3 text-start transition ${same === v ? 'border-teal bg-teal/10' : 'border-line hover:border-teal/50'}`}>
                  <b className="block">{t}</b><span className="text-xs text-muted">{d}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 font-bold">موظفين الفرع ده ليهم أكواد؟</p>
            <div className="flex flex-wrap gap-2">
              {([[true, 'أيوه، ليهم أكواد'], [false, 'لأ، مفيش أكواد']] as const).map(([v, t]) => (
                <button key={t} type="button" onClick={() => setStaffCodes(v)} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${staffCodes === v ? 'border-teal bg-teal-soft text-teal' : 'border-line hover:border-teal'}`}>{t}</button>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted">{joinHint(staffCodes, true)}</p>
          </div>
          {err && <Alert tone="error">{err}</Alert>}
          <div className="flex justify-between gap-2"><Button variant="ghost" onClick={() => setStep('info')}>رجوع</Button><Button loading={busy} disabled={same === null} onClick={create}>{same ? 'اعمل الفرع' : 'اعمل الفرع وكمّل التجهيز'}</Button></div>
        </div>
      )}
      {step === 'profile' && made && (
        <div className="space-y-2">
          <p className="text-sm text-muted">نوع المكان وطريقة الخدمة ونظام التقييم في {made.name}. التدريب والأسئلة بيتظبطوا عليهم.</p>
          <ProfileForm branchId={made.id} onSaved={() => setStep('billing')} />
          <Button variant="ghost" size="sm" onClick={() => setStep('billing')}>هظبطها بعدين</Button>
        </div>
      )}
      {step === 'billing' && made && (
        <div className="space-y-3">
          <p className="text-sm text-muted">نسبة الخدمة والضريبة في {made.name}. بتظهر للموظفين في المنيو وفي أسئلة الحساب. لو مفيش، سيبها فاضية.</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="الخدمة %" error={!pct(bill.service) ? 'من 0 لـ 50' : undefined}><Input value={bill.service} onChange={(e) => setBill({ ...bill, service: digits(e.target.value) })} inputMode="decimal" dir="ltr" placeholder="12" /></Field>
            <Field label="الضريبة %" error={!pct(bill.tax) ? 'من 0 لـ 50' : undefined}><Input value={bill.tax} onChange={(e) => setBill({ ...bill, tax: digits(e.target.value) })} inputMode="decimal" dir="ltr" placeholder="14" /></Field>
          </div>
          {err && <Alert tone="error">{err}</Alert>}
          <div className="flex flex-wrap justify-between gap-2"><span>{profileOn && <Button variant="ghost" onClick={() => setStep('profile')}>رجوع</Button>}<Button variant="ghost" onClick={() => setStep('menu')}>مش عارف دلوقتي</Button></span><Button loading={busy} disabled={!pct(bill.service) || !pct(bill.tax)} onClick={saveBill}>التالي</Button></div>
        </div>
      )}
      {step === 'menu' && made && (
        <div className="space-y-2">
          <p className="text-sm text-muted">ارفع منيو {made.name} واكتب وصفه. منه بيتعمل المنيو اللي الموظفين بيذاكروه، والأسئلة اليومية والتدريب وبنك الأسئلة على أصنافه هو بس. لو منيو الافتتاح مؤقت ارفعه دلوقتي، ولما الرسمي يجهز أعد التجهيز من الكارت.</p>
          <AiSetup main={undefined} fixedBranch={made.id} onDone={() => setStep('done')} />
          <Button variant="ghost" size="sm" onClick={() => setStep('billing')}>رجوع</Button>
          <Button variant="ghost" size="sm" onClick={() => setStep('done')}>هرفع المنيو بعدين</Button>
        </div>
      )}
      {step === 'done' && made && (
        <div className="space-y-3">
          <Alert tone="ok" title={`${made.name} اتعمل`}>كود انضمام الفرع: <b dir="ltr">{made.code}</b>. أي موظف يدخل بالكود أو اللينك ده بيتسجل على الفرع ده بس.</Alert>
          <div className="flex flex-wrap items-center gap-2"><span dir="ltr" className="break-all text-sm">{link}</span>
            <Button size="sm" variant="secondary" onClick={async () => { try { await navigator.clipboard.writeText(link); toast('ok', 'اتنسخ'); } catch { toast('error', 'انسخه يدوي'); } }}><Copy className="size-4" />نسخ اللينك</Button>
            <a className="inline-flex items-center gap-1 text-sm text-teal" href={waLink(made.name, made.code)} target="_blank" rel="noreferrer"><MessageCircle className="size-4" />واتساب</a></div>
          <p className="text-sm font-bold">الخطوات الجاية:</p>
          <ul className="list-disc space-y-1 ps-5 text-sm">
            <li>ابعت اللينك لموظفين الفرع.{staffCodes ? ' لو عندك كشف بأكوادهم ارفعه من صفحة الموظفين وإنت مختار الفرع ده.' : ' كل طلب هيوصلك في «طلبات الانضمام» توافق عليه.'}</li>
            <li>عندك مدير للفرع؟ ضيفه من صفحة الموظفين، ومن ملفه حدد «الفروع اللي يديرها» عشان يشوف فرعه بس.</li>
            <li>عشان تشوف الفرع ده وتشتغل عليه، اختاره من «الفرع» اللي فوق في أي صفحة.</li>
            {same === false && <li>المنيو أو الخدمة لسه ناقصين؟ هتلاقي «كمّل تجهيز الفرع» جنب اسمه في كارت الفروع.</li>}
          </ul>
          <div className="flex justify-end"><Button onClick={onClose}>تمام</Button></div>
        </div>
      )}
    </Modal>
  );
}

type SetupInfo = { status?: string; profile?: { summaryAr?: string }; menuItems?: number } | undefined;
function AiSetup({ main, fixedBranch, onDone }: { main: SetupInfo; fixedBranch?: string; onDone?: () => void }) {
  const toast = useToast();
  // Each branch can be set up on its own (its own menu, service and billing) — or follow the main branch.
  const { branches, selected } = useBranch();
  const [picked, setPicked] = useState(fixedBranch ?? '');
  // Several branches and none on screen: the manager says which one first, so a menu never lands on the wrong branch.
  const target = picked || (selected !== ALL ? selected : branches.length > 1 ? '' : MAIN_BRANCH);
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
      // Files were read but nothing came out of them: say so and stay here, instead of moving on without a menu.
      if (files.length && !r.items) { toast('error', 'مقدرناش نطلّع أصناف من الملف ده. جرّب PDF أوضح أو صور للصفحات.'); setBusy(false); setStep(''); return; }
      toast('ok', r.items ? `تمام — اتضاف ${r.items} صنف في ${r.categories} قسم` : 'تمام — اتظبط ملف المطعم');
      if (onDone) onDone(); else setTimeout(() => window.location.reload(), 1200);
    } catch (e) { toast('error', e instanceof Error && !('code' in e) ? e.message : errorMessage(e)); }
    setBusy(false); setStep('');
  }
  return (
    <Card title="تجهيز الموقع لمطعمك بالذكاء الاصطناعي" subtitle="ارفع المنيو واكتب إزاي المطعم بيشتغل — والموقع هيتظبط لوحده: المنيو بالأسعار، أسئلة التدريب اليومي على أصنافك، الخدمة والضريبة">
      {branches.length > 1 && !fixedBranch && (
        <label className="mb-3 block text-sm font-bold">
          التجهيز ده لـ
          <select className="mt-1 h-10 w-full rounded-xl border border-line bg-surface px-2" value={target} onChange={(e) => setPicked(e.target.value)} aria-label="الفرع اللي هتجهّزه">
            {!target && <option value="" disabled>اختار الفرع…</option>}
            {branches.map((b) => <option key={b.id} value={b.id}>{b.nameAr}</option>)}
          </select>
          <span className="mt-1 block text-xs font-normal text-muted">{!target ? 'اختار الفرع الأول، عشان المنيو يتحفظ في مكانه الصح.' : isMain ? 'الفرع الرئيسي — والفروع اللي اخترت إنها «نفس الرئيسي» بتمشي عليه.' : tb?.content === 'main' ? 'الفرع ده ماشي على منيو الفرع الرئيسي. لو جهزته هنا هيبقى ليه منيو وأسئلة وخدمة خاصين بيه.' : 'الفرع ده ليه منيو وطريقة خدمة خاصين بيه — موظفينه بيتدربوا ويتسألوا عليهم بس.'}</span>
        </label>
      )}
      {done && <div className="mb-3"><Alert tone="ok" title={isMain ? 'مطعمك متجهّز' : `${tb?.nameAr ?? 'الفرع'} متجهّز`}>{summary} {items ? `— ${items} صنف في المنيو.` : ''} تقدر تعيد التجهيز في أي وقت.</Alert></div>}
      {!done && !!target && <div className="mb-3"><Alert tone="info" title="أول خطوة بعد ما عملت مطعمك">من غير المنيو، التدريب اليومي هيكون على الخدمة والوظايف بس. ارفعه والفريق يبدأ يتدرب على أصنافك إنت.</Alert></div>}
      <div className="space-y-3">
        <Field label="المنيو (PDF أو صور الصفحات — أي حجم)">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line p-3 text-sm">
            <Upload className="size-4" />{files.length ? files.map((f) => f.name).join('، ') : 'اختار ملف المنيو أو صور الصفحات'}
            <input type="file" multiple accept="application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
          </label>
          {files.length > 0 && <p className="mt-1 text-xs text-muted">{files.length} ملف — {(total / 1048576).toFixed(1)} ميجا. الملفات الكبيرة بتتضغط لوحدها قبل الرفع.</p>}
        </Field>
        <Field label="اوصف مطعمك وطريقة شغله" hint="نوع الأكل، طريقة الخدمة، الوظايف، قواعد مهمة (مثلاً: الكابتن بيرحب بالضيف في أول دقيقة، الطلب بيتأكد قدام الضيف، الخدمة 12% والضريبة 14%…)">
          <Textarea rows={5} value={desc} onChange={(e) => setDesc(e.target.value)} />
        </Field>
        <Button loading={busy} onClick={run} disabled={!target || (!files.length && desc.trim().length < 20)}><Sparkles className="size-4" />جهّز الموقع</Button>
        {busy && step && <p className="text-xs text-muted">{step}</p>}
      </div>
    </Card>
  );
}

/** «ارفع لوجو»: picks a picture from the device and hands it back ready to save. */
function PickLogo({ label, busy, onPick }: { label: string; busy?: boolean; onPick: (l: ShrunkLogo) => unknown }) {
  const toast = useToast();
  const [reading, setReading] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    setReading(true);
    try { await onPick(await shrinkLogo(file)); } catch (e) { toast('error', errorMessage(e)); }
    setReading(false);
  };
  const wait = busy || reading;
  return (
    <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal px-4 py-2 text-sm font-bold text-white ${wait ? 'pointer-events-none opacity-60' : ''}`}>
      <ImagePlus className="size-4" />{wait ? 'لحظة…' : label}
      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
    </label>
  );
}

/** A logo with its upload / change / remove buttons: the restaurant's, or (branchId) one branch's own. */
function LogoEditor({ name, logo, tone, branchId }: { name: string; logo?: string | null; tone?: LogoTone; branchId?: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const save = async (l: ShrunkLogo | null) => {
    setBusy(true);
    try { await call('setRestaurantLogo', { ...(l ?? { logo: null }), branchId }); toast('ok', !l ? 'اللوجو اتشال' : branchId ? 'اللوجو اتحفظ — موظفين الفرع هيشوفوه دلوقتي' : 'اللوجو اتحفظ — الموظفين هيشوفوه دلوقتي'); }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  };
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="grid h-24 w-48 place-items-center rounded-xl border border-dashed border-line bg-canvas p-2">
        {logo ? <LogoImg logo={logo} tone={tone} name={name} className="max-h-20 max-w-full" /> : branchId ? <span className="text-xs text-muted">لسه مفيش لوجو خاص</span> : <span className="grid size-14 place-items-center rounded-xl bg-gradient-to-br from-teal to-teal-2 text-2xl font-black text-white">{name.trim().charAt(0) || 'S'}</span>}
      </div>
      <div className="space-y-2">
        <PickLogo label={logo ? 'غيّر اللوجو' : branchId ? 'ارفع لوجو الفرع' : 'ارفع لوجو المطعم'} busy={busy} onPick={save} />
        {logo && <Button size="sm" variant="ghost" disabled={busy} onClick={() => { if (confirm(branchId ? 'تشيل لوجو الفرع؟ هيرجع يظهر باسم ولوجو المطعم.' : 'تشيل اللوجو؟ هيرجع يظهر أول حرف من اسم المطعم.')) void save(null); }}><Trash2 className="size-4" />شيل اللوجو</Button>}
        <p className="text-xs text-muted">PNG أو JPG — الأحسن صورة بخلفية شفافة. الموقع بيصغّرها لوحده.</p>
      </div>
    </div>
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
