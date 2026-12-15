import { useState, type ReactNode } from 'react';
import { SupportCard } from '@/components/SupportCard';
import {
  LogIn, GraduationCap, CalendarCheck, BarChart3, Trophy, ShieldCheck, Bot, Building2, UserRound, Check,
  FileUp, Users, Zap, ChevronDown, Smartphone, Lock, Award, Menu as MenuIcon, X,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AuthDialog, type AuthMode } from '@/components/AuthDialog';
import { IS_DEMO } from '@/lib/firebase';
import { Alert, Button } from '@/components/ui';
import { PLANS, EXTRA_BRANCH_EGP, TRIAL_DAYS, fmtEgp } from '@shared/plans';
import { BrandLogo } from '@/components/BrandLogo';
import { usePlatformConfig } from '@/lib/platformConfig';

const JOIN_KEY = 'servio_join';
const savedJoin = () => { try { return sessionStorage.getItem(JOIN_KEY) ?? ''; } catch { return ''; } };

function GoogleButton({ label, size = 'lg', className, mode = 'signup', secondary }: { label: string; size?: 'md' | 'lg'; className?: string; mode?: AuthMode; secondary?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size={size} variant={secondary ? 'secondary' : 'primary'} className={className} onClick={() => setOpen(true)}>
        <LogIn className="size-5" /> {label}
      </Button>
      {open && <AuthDialog open initial={mode} onClose={() => setOpen(false)} />}
    </>
  );
}

const FEATURES: { icon: ReactNode; title: string; body: string }[] = [
  { icon: <Bot className="size-6" />, title: 'الذكاء الاصطناعي بيجهز كل حاجة', body: 'ارفع المنيو واكتب إزاي مطعمك بيشتغل، والسيستم يبني المنيو والأسئلة وقواعد الشغل لوحده.' },
  { icon: <Zap className="size-6" />, title: 'تدريب يومي 5 دقايق', body: 'كل موظف بياخد أسئلة يومية على المنيو والخدمة حسب وظيفته، ومستواه بيتحسب لوحده.' },
  { icon: <GraduationCap className="size-6" />, title: 'أكاديمية كاملة للمهنة', body: 'مسارات للويتر والكابتن والكاشير والمطبخ والمشرفين، ودروس ومواقف حقيقية مع الضيوف.' },
  { icon: <Award className="size-6" />, title: 'امتحانات ترقية', body: 'امتحان رسمي لكل مستوى وظيفي، وتقييم عملي من المشرف، وسجل تطور لكل موظف.' },
  { icon: <CalendarCheck className="size-6" />, title: 'حضور وانصراف وأجازات', body: 'ارفع ملف جهاز البصمة، والسيستم يحسب التأخير والغياب والأجازات والإضافي.' },
  { icon: <BarChart3 className="size-6" />, title: 'KPI وتقارير شهرية', body: 'تقييم أداء شهري تلقائي لكل موظف، وتقارير تتطبع أو تتبعت بالإيميل للإدارة.' },
  { icon: <Trophy className="size-6" />, title: 'منافسة وتحفيز', body: 'لوحة أبطال وشارات ونقاط، فالفريق بيتدرب لأنه عايز مش لأنه مجبر.' },
  { icon: <Building2 className="size-6" />, title: 'كل فروعك في مكان واحد', body: 'كل فرع ليه كود، والموظف بيتسجل على فرعه، وإنت شايف الكل من لوحة واحدة.' },
];

const STEPS: { icon: ReactNode; title: string; body: string }[] = [
  { icon: <Building2 className="size-6" />, title: 'اعمل مطعمك', body: 'اعمل حساب (بالإيميل أو Google) واعمل مطعمك في دقيقة — فترة تجربة مجانية من غير فيزا.' },
  { icon: <FileUp className="size-6" />, title: 'ارفع المنيو', body: 'الذكاء الاصطناعي يقرا المنيو بالأسعار والمكونات ويجهز التدريب على مطعمك إنت.' },
  { icon: <Users className="size-6" />, title: 'ابعت اللينك للفريق', body: 'كل موظف يدخل بكود المطعم وكوده، ويبدأ يتدرب من موبايله علطول.' },
];

const FAQ: [string, string][] = [
  ['الموظف بيدخل إزاي؟', 'بيعمل حساب بإيميله أو بحساب Google، وبيكتب كود المطعم (من المدير) وكوده في كشف الموظفين. أول مرة بس — بعد كده بيدخل علطول.'],
  ['لو كود المطعم اتسرب، حد غريب يقدر يدخل؟', 'لأ. الكود لوحده مش كفاية: لازم كود موظف موجود فعلًا في كشف مطعمك واسمه مطابق، وإلا الطلب بيروح للمدير يوافق أو يرفض. وتقدر تغيّر كود المطعم في أي وقت، وتقفل الدخول التلقائي خالص.'],
  ['هل مطعم تاني يقدر يشوف بياناتي؟', 'مستحيل. كل مطعم بياناته منفصلة تمامًا، وكل حساب مربوط بمطعم واحد بس، والسيرفر بيرفض أي طلب على مطعم مش بتاعك.'],
  ['محتاج أجهزة أو برامج؟', 'لأ. الموقع بيشتغل من أي موبايل أو كمبيوتر، ويتثبت على الموبايل زي التطبيق.'],
  ['بعد التجربة المجانية إيه اللي بيحصل؟', 'بتختار الباقة اللي تناسبك. لو مشتركتش، بياناتك بتفضل محفوظة لحد ما تشترك.'],
  ['ينفع أكتر من فرع؟', `أيوه. كل باقة فيها فرع، وكل فرع زيادة بـ ${fmtEgp(EXTRA_BRANCH_EGP)} في الشهر.`],
];

export function Landing() {
  const { error } = useAuth();
  const L = usePlatformConfig().cfg.landing ?? {};
  const [menu, setMenu] = useState(false);
  const join = savedJoin();
  if (join) return <JoinLanding code={join} />;
  const nav = [['#features', 'المميزات'], ['#how', 'إزاي بيشتغل'], ['#pricing', 'الباقات'], ['#faq', 'أسئلة']];

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <div className="ambient" aria-hidden />
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <a href="#top" aria-label="Brigenza"><BrandLogo className="h-10" /></a>
          <nav className="ms-6 hidden items-center gap-5 text-sm font-semibold text-muted md:flex">
            {nav.map(([h, l]) => <a key={h} href={h} className="hover:text-teal">{l}</a>)}
          </nav>
          <div className="ms-auto hidden items-center gap-2 md:flex"><a href="/login" className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-bold hover:border-teal"><LogIn className="size-4" />تسجيل الدخول</a><GoogleButton label="حساب جديد" size="md" /></div>
          <button className="ms-auto rounded-lg p-2 md:hidden" onClick={() => setMenu((v) => !v)} aria-label="القائمة">{menu ? <X className="size-5" /> : <MenuIcon className="size-5" />}</button>
        </div>
        {menu && (
          <div className="border-t border-line bg-surface px-4 py-3 md:hidden">
            {nav.map(([h, l]) => <a key={h} href={h} onClick={() => setMenu(false)} className="block py-2 font-semibold">{l}</a>)}
            <a href="/login" className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface text-sm font-bold"><LogIn className="size-4" />تسجيل الدخول</a>
            <GoogleButton label="حساب جديد" size="md" className="mt-2 w-full" />
          </div>
        )}
      </header>

      <main id="top">
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-20">
          <div>
            <h1 className="mt-4 text-4xl font-black leading-tight md:text-5xl">{L.heroTitle ? <span className="text-teal">{L.heroTitle}</span> : <>فريق مطعمك متدرب<br /><span className="text-teal">كل يوم، من غير مجهود منك</span></>}</h1>
            <p className="mt-4 text-lg text-muted">{L.heroSub || 'Brigenza بيدرّب الويترز والكباتن والمطبخ على منيو مطعمك إنت، ويتابع الحضور والأداء والترقيات — كله من الموبايل.'}</p>
            {IS_DEMO && <div className="mt-4"><Alert tone="info" title="نسخة تجريبية">دوس دخول وهتتفرج على الموقع من غير حساب.</Alert></div>}
            {error && <div className="mt-4"><Alert tone="error">{error}</Alert></div>}
            <div className="mt-6 flex flex-wrap gap-3">
              <GoogleButton label={L.cta || `ابدأ تجربة ${TRIAL_DAYS} يوم مجانًا`} />
              <a href="/login" className="inline-flex h-12 items-center gap-2 rounded-xl border border-line bg-surface px-5 font-semibold hover:bg-surface-2"><UserRound className="size-5" />أنا موظف — ادخل</a>
            </div>
            <p className="mt-3 text-xs text-muted">من غير فيزا • تلغي في أي وقت • بيانات كل مطعم منفصلة ومحمية</p>
          </div>
          <HeroMock />
        </section>

        {/* Features */}
        <section id="features" className="border-y border-line bg-surface/60 py-16">
          <div className="mx-auto max-w-6xl px-4">
            <SectionTitle kicker="كل اللي مطعمك محتاجه" title="سيستم تدريب وأداء كامل" />
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f) => (
                <div key={f.title} className="lift rounded-2xl border border-line bg-surface p-5">
                  <div className="grid size-11 place-items-center rounded-xl bg-teal-soft text-teal">{f.icon}</div>
                  <h3 className="mt-3 font-bold">{f.title}</h3>
                  <p className="mt-1 text-sm text-muted">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How */}
        <section id="how" className="mx-auto max-w-6xl px-4 py-16">
          <SectionTitle kicker="3 خطوات بس" title="مطعمك يشتغل في نفس اليوم" />
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="relative rounded-2xl border border-line bg-surface p-6">
                <span className="absolute -top-3 start-5 grid size-7 place-items-center rounded-full bg-teal text-sm font-black text-white num">{i + 1}</span>
                <div className="text-teal">{s.icon}</div>
                <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Staff */}
        <section id="staff" className="border-y border-line bg-surface/60 py-16">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 md:grid-cols-2">
            <div>
              <SectionTitle kicker="للموظفين" title="بتشتغل في مطعم بيستخدم Brigenza؟" start />
              <ol className="mt-6 space-y-3 text-sm">
                {['خد كود المطعم أو لينك الانضمام من مديرك.', 'اعمل حساب بإيميلك أو ادخل بحساب Google.', 'اكتب كود المطعم — هيظهرلك اسم المطعم تتأكد منه.', 'اكتب كودك في كشف الموظفين واسمك، وابدأ تتدرب.'].map((t, i) => (
                  <li key={t} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-gold-soft text-xs font-black text-gold num">{i + 1}</span>{t}</li>
                ))}
              </ol>
              <a href="/login" className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl bg-teal px-5 font-bold text-white"><LogIn className="size-5" />دخول الموظفين</a>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-6">
              <div className="flex items-center gap-2 font-bold"><Lock className="size-5 text-teal" />دخول آمن</div>
              <ul className="mt-3 space-y-2 text-sm text-muted">
                <li className="flex gap-2"><ShieldCheck className="size-4 shrink-0 text-ok" />كود المطعم لوحده مش بيدخّل حد — لازم كود موظف حقيقي من كشف المطعم.</li>
                <li className="flex gap-2"><ShieldCheck className="size-4 shrink-0 text-ok" />أي حاجة مش مطابقة بتروح للمدير يوافق عليها بنفسه.</li>
                <li className="flex gap-2"><ShieldCheck className="size-4 shrink-0 text-ok" />المحاولات الكتير الغلط بتتقفل تلقائي.</li>
                <li className="flex gap-2"><ShieldCheck className="size-4 shrink-0 text-ok" />كل حساب مربوط بمطعم واحد، ومحدش يشوف بيانات مطعم تاني.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl px-4 py-16">
          <SectionTitle kicker="أسعار واضحة" title="اختار الباقة اللي تناسب مطعمك" />
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <PriceCard name="تجربة مجانية" price="0 ج.م" period={`${TRIAL_DAYS} يوم`} features={['كل مميزات الباقة الاحترافية مفتوحة', 'من غير فيزا ولا أي التزام', 'جهّز مطعمك من ملف المنيو في دقايق', 'بياناتك بتفضل محفوظة لما تشترك', 'دعم مباشر على واتساب']} cta="ابدأ دلوقتي" />
            <PriceCard name={PLANS.starter.nameAr} price={fmtEgp(PLANS.starter.priceEgp)} period="في الشهر" features={PLANS.starter.featuresAr} cta="ابدأ بالتجربة" />
            <PriceCard name={PLANS.pro.nameAr} price={fmtEgp(PLANS.pro.priceEgp)} period="في الشهر" features={PLANS.pro.featuresAr} cta="ابدأ بالتجربة" featured />
          </div>
          <p className="mt-4 text-center text-sm text-muted">كل فرع زيادة: <b>{fmtEgp(EXTRA_BRANCH_EGP)}</b> في الشهر.</p>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-t border-line bg-surface/60 py-16">
          <div className="mx-auto max-w-3xl px-4">
            <SectionTitle kicker="أسئلة بتتسأل كتير" title="عندك سؤال؟" />
            <div className="mt-8 space-y-2">{FAQ.map(([q, a]) => <Faq key={q} q={q} a={a} />)}</div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 text-center">
          <h2 className="text-3xl font-black">جاهز تخلّي فريقك أحسن فريق في المنطقة؟</h2>
          <p className="mt-2 text-muted">ابدأ النهارده — {TRIAL_DAYS} يوم مجانًا.</p>
          <GoogleButton label="ابدأ مجانًا" className="mt-6" />
        </section>
      </main>

      <footer className="border-t border-line py-6 text-center text-xs text-muted">
        <span dir="ltr" className="font-bold text-teal">Brigenza</span> · نظام تدريب وأداء فرق المطاعم · <span className="inline-flex items-center gap-1"><Smartphone className="size-3" />يشتغل من أي موبايل</span>
        <SupportCard compact className="mt-3" />
      </footer>
    </div>
  );
}

function SectionTitle({ kicker, title, start }: { kicker: string; title: string; start?: boolean }) {
  return (
    <div className={start ? '' : 'text-center'}>
      <p className="text-sm font-bold text-gold">{kicker}</p>
      <h2 className="mt-1 text-3xl font-black">{title}</h2>
    </div>
  );
}

function PriceCard({ name, price, period, features, cta, featured }: { name: string; price: string; period: string; features: string[]; cta: string; featured?: boolean }) {
  return (
    <div className={`relative flex flex-col rounded-2xl border bg-surface p-6 ${featured ? 'border-teal shadow-[0_10px_30px_-15px_var(--teal)]' : 'border-line'}`}>
      {featured && <span className="absolute -top-3 start-6 rounded-full bg-teal px-3 py-0.5 text-xs font-bold text-white">الأكثر طلبًا</span>}
      <p className="font-bold">{name}</p>
      <p className="mt-2 text-4xl font-black" dir="ltr">{price}</p>
      <p className="text-sm text-muted">{period}</p>
      <ul className="mb-6 mt-4 space-y-2 text-sm">{features.map((f) => <li key={f} className="flex gap-2"><Check className="size-4 shrink-0 text-ok" />{f}</li>)}</ul>
      <GoogleButton label={cta} size="md" className="mt-auto w-full" />
    </div>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-line bg-surface">
      <button className="flex w-full items-center justify-between gap-3 p-4 text-start font-semibold" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {q}<ChevronDown className={`size-5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <p className="px-4 pb-4 text-sm text-muted">{a}</p>}
    </div>
  );
}

/** A small product preview drawn with plain markup (no screenshots to keep up to date). */
const SAMPLE_QUESTIONS: { cat: string; q: string; opts: string[]; ok: number }[] = [
  { cat: 'المنيو', q: 'الضيف طلب طبق من غير جلوتين — تقترح عليه إيه؟', opts: ['سلطة سيزر بالكروتون', 'مشويات مشكلة مع خضار سوتيه', 'باستا ألفريدو'], ok: 1 },
  { cat: 'الخدمة', q: 'الضيف قعد على الترابيزة — تروحله إمتى؟', opts: ['خلال دقيقة أو اتنين', 'بعد 10 دقايق', 'لما ينادي عليك'], ok: 0 },
  { cat: 'النظافة', q: 'أقل مدة لغسيل الإيدين بالصابون؟', opts: ['5 ثواني', '20 ثانية', 'دقيقتين'], ok: 1 },
  { cat: 'الشكاوى', q: 'ضيف اشتكى إن الأكل بارد — أول حاجة تعملها؟', opts: ['تقوله المطبخ زحمة', 'تعتذر وترجّع الطبق فورًا', 'تستنى المدير'], ok: 1 },
  { cat: 'سلامة الغذاء', q: 'الأكل السخن لازم يتحفظ على درجة حرارة كام على الأقل؟', opts: ['40°', '63°', '25°'], ok: 1 },
  { cat: 'البيع', q: 'الضيف طلب مشويات — تقترح عليه إيه معاها؟', opts: ['مشروب أو سلطة جانبية', 'طبق مشويات تاني', 'ولا حاجة'], ok: 0 },
  { cat: 'الخدمة', q: 'التقديم بيبدأ بمين على الترابيزة؟', opts: ['صاحب العزومة', 'الستات والكبار الأول', 'الأقرب للمطبخ'], ok: 1 },
  { cat: 'الحساسية', q: 'ضيف عنده حساسية مكسرات — تعمل إيه؟', opts: ['تقوله الأكل مفيهوش', 'تبلغ المطبخ وتتأكد من المكونات', 'تشيل المكسرات من فوق الطبق'], ok: 1 },
  { cat: 'الزحمة', q: 'المطعم زحمة والضيف مستني الحساب — تعمل إيه؟', opts: ['تخليه يستنى', 'تطمنه وتجيب الحساب بسرعة', 'تبعت حد تاني من غير ما تقول'], ok: 1 },
  { cat: 'المطبخ', q: 'اللحمة النية تتحط فين في التلاجة؟', opts: ['أعلى رف', 'تحت الأكل المطبوخ', 'جنب الخضار'], ok: 1 },
  { cat: 'الخدمة', q: 'إمتى تسأل الضيف عن رأيه في الأكل؟', opts: ['بعد أول دقيقتين من التقديم', 'وهو بيدفع', 'مش لازم تسأل'], ok: 0 },
  { cat: 'البار', q: 'العصير الفريش بيتعمل إمتى؟', opts: ['من الصبح ويتحط في التلاجة', 'وقت الطلب', 'من امبارح'], ok: 1 },
  { cat: 'الشكاوى', q: 'ضيف زعلان وبيعلّي صوته — تعمل إيه؟', opts: ['تعلّي صوتك زيه', 'تسمعه بهدوء وتحل المشكلة', 'تمشي وتسيبه'], ok: 1 },
  { cat: 'النظافة', q: 'لو عندك جرح في إيدك وانت شغال في المطبخ؟', opts: ['تكمل عادي', 'تغطيه بلاصق وتلبس جوانتي', 'تغسله بمية بس'], ok: 1 },
];
/** A different sample question every day (same one for everybody on that day). */
function todaysSample() {
  const d = new Date();
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
  return SAMPLE_QUESTIONS[day % SAMPLE_QUESTIONS.length];
}

function HeroMock() {
  const sample = todaysSample();
  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden>
      <div className="rounded-3xl border border-line bg-surface p-5 shadow-[0_30px_60px_-30px_rgb(11_71_32/0.5)]">
        <div className="flex items-center justify-between">
          <p className="font-bold">تدريب النهارده</p>
          <span className="rounded-full bg-gold-soft px-2 py-0.5 text-xs font-bold text-gold">🔥 7 أيام ورا بعض</span>
        </div>
        <div className="mt-4 rounded-2xl bg-canvas p-4">
          <p className="text-xs text-muted">سؤال 3 من 5 · {sample.cat}</p>
          <p className="mt-1 font-semibold">{sample.q}</p>
          <div className="mt-3 space-y-2 text-sm">
            {sample.opts.map((o, i) => i === sample.ok
              ? <div key={o} className="rounded-lg border border-teal bg-teal-soft px-3 py-2 font-semibold text-teal">{o} ✔</div>
              : <div key={o} className="rounded-lg border border-line bg-surface px-3 py-2">{o}</div>)}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[['92%', 'دقة'], ['1,240', 'نقطة'], ['#2', 'في الفريق']].map(([v, l]) => (
            <div key={l} className="rounded-xl bg-canvas p-2"><p className="text-lg font-black text-teal num">{v}</p><p className="text-[11px] text-muted">{l}</p></div>
          ))}
        </div>
      </div>
      <div className="absolute -bottom-5 -start-4 hidden rounded-2xl border border-line bg-surface px-4 py-3 shadow-lg sm:block">
        <p className="text-xs text-muted">KPI الشهر</p><p className="text-xl font-black text-ok num">A · 88</p>
      </div>
    </div>
  );
}

/** Opened from a join link: one clear step for the employee. */
function JoinLanding({ code }: { code: string }) {
  const { error } = useAuth();
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas p-4">
      <div className="w-full max-w-md text-center">
        <BrandLogo className="mx-auto h-20" />
        <div className="mt-6 rounded-2xl border border-line bg-surface p-6 text-start">
          <p className="text-lg font-bold">اتعزمت تنضم لفريق مطعمك 👋</p>
          <p className="mt-1 text-sm text-muted">كود المطعم: <b dir="ltr" className="tracking-widest">{code}</b>. ادخل بحساب Google بتاعك، وبعدها هتكتب كودك في المطعم.</p>
          {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
          <GoogleButton label="ادخل أو اعمل حساب" className="mt-5 w-full" />
          <button className="mt-3 w-full text-xs text-muted underline" onClick={() => { try { sessionStorage.removeItem(JOIN_KEY); } catch { /* ignore */ } window.location.assign('/'); }}>مش موظف؟ اعرف أكتر عن Brigenza</button>
        </div>
      </div>
    </div>
  );
}
