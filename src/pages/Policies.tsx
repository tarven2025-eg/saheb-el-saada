import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { SupportCard } from '@/components/SupportCard';
import { usePlatformConfig } from '@/lib/platformConfig';
import { SUPPORT, supportMailto } from '@shared/support';
import { TRIAL_DAYS, PLANS, EXTRA_BRANCH_EGP } from '@shared/plans';

const UPDATED = '14 ديسمبر 2026';

type Sec = { id: string; title: string; items: string[] };
/** The built-in policies (with today's prices and support contact). The owner can replace them from the owner console. */
export const defaultPolicies = (): Sec[] => [
  {
    id: 'terms', title: 'شروط الاستخدام', items: [
      'IVRA نظام لتدريب فريق المطعم ومتابعة أداؤه: تدريب يومي، امتحانات، حضور، تقييمات، KPI، طلبات أجازة، ومرتبات.',
      'الحساب شخصي: كل واحد يدخل بحسابه بس، وممنوع تدي حسابك أو باسوردك لحد.',
      'اللي بيعمل حساب مطعم لازم يكون صاحب المطعم أو مديره أو مفوَّض منه، والبيانات اللي بيكتبها عن المطعم لازم تكون صحيحة.',
      'إدارة المطعم مسؤولة عن صحة البيانات اللي بترفعها (الموظفين، الحضور، الخصومات، السلف، المرتبات). IVRA بيحسب من البيانات دي بس.',
      'أرقام المرتبات والـ KPI في الموقع وسيلة مساعدة للإدارة، والقرار النهائي في أي صرف أو جزاء بيرجع لإدارة المطعم.',
      'ممنوع استخدام الموقع في أي حاجة مخالفة للقانون، أو محاولة الدخول على بيانات مطعم تاني، أو تعطيل الخدمة.',
      'من حقنا نوقف أي حساب مطعم بيانات تسجيله مش حقيقية أو بيخالف الشروط دي، وهنبلّغ صاحبه بالسبب.',
    ],
  },
  {
    id: 'privacy', title: 'سياسة الخصوصية', items: [
      'بنجمع البيانات اللازمة للشغل بس: اسم المطعم وعنوانه ورقم التواصل، وبيانات الموظفين اللي الإدارة بتضيفها (الاسم، الكود، الوظيفة، الموبايل)، ونتايج التدريب والحضور والتقييمات والمرتبات.',
      'بيانات كل مطعم منفصلة تمامًا عن أي مطعم تاني، ومحدش يشوفها غير أصحاب الصلاحية جوه المطعم نفسه.',
      'الموظف بيشوف بياناته هو بس (درجاته، مرتبه، أجازاته، وكل اللي اتعمل في ملفه ومين عمله). المشرف بيشوف فريقه، والإدارة بتشوف الكل.',
      'بنسجّل إحصائيات زيارة عامة للموقع: البلد والمدينة التقريبية، ونوع الجهاز والمتصفح، والصفحة المفتوحة. المكان بيتعرف من عنوان الـIP عن طريق خدمة تحديد مواقع خارجية، ومش بنحفظ الـIP ومش بنستخدم الـGPS.',
      'مبنبيعش البيانات ومبنديهاش لأي حد. البيانات متخزنة على خوادم Google Firebase، والدخول عليها محمي بتسجيل الدخول والصلاحيات.',
      'المساعد الذكي بيستخدم بيانات المطعم عشان يجاوب على أسئلة الإدارة بس، ومش بيتعرض منه أي حاجة لمطعم تاني.',
      `تقدر تطلب نسخة من بيانات مطعمك أو حذفها في أي وقت من الدعم: ${SUPPORT.email}.`,
    ],
  },
  {
    id: 'billing', title: 'التجربة والاشتراك والإلغاء', items: [
      `أي مطعم جديد بياخد ${TRIAL_DAYS} يوم تجربة مجانية بكل المميزات، من غير ما يدفع حاجة.`,
      `الباقات: ${PLANS.starter.nameAr} ${PLANS.starter.priceEgp.toLocaleString('ar-EG')} جنيه في الشهر، و${PLANS.pro.nameAr} ${PLANS.pro.priceEgp.toLocaleString('ar-EG')} جنيه في الشهر. كل فرع زيادة ${EXTRA_BRANCH_EGP.toLocaleString('ar-EG')} جنيه في الشهر.`,
      'الاشتراك الشهري بيتجدد لوحده عن طريق PayPal، وتقدر تلغيه في أي وقت وهيفضل شغال لحد آخر المدة اللي دفعتها.',
      'لو اتخصم منك مبلغ بالغلط، كلمنا خلال 7 أيام وهنراجعه ونرجعهولك لو الغلط مننا.',
      'لو التجربة أو الاشتراك خلصوا، بيانات المطعم مش بتتمسح، وبترجع تشتغل أول ما تجدد.',
    ],
  },
  {
    id: 'accounts', title: 'مراجعة الحسابات الجديدة والحسابات المتوقفة', items: [
      'كل مطعم جديد بيتراجع من فريق IVRA قبل ما يتفعل، عشان نتأكد إنه مطعم حقيقي. ممكن نكلمك على الرقم اللي سجلته.',
      'الموظف مش محتاج يعمل مطعم: بيدخل بكود المطعم وكوده اللي بياخدهم من الإدارة.',
      'حساب المطعم التجريبي اللي ميتعملش فيه أي حاجة (مفيش موظفين اتضافوا) لمدة 14 يوم بيتوقف لوحده عشان الحسابات الوهمية. البيانات مش بتتمسح، وتقدر تكلمنا ونرجّعه في أي وقت.',
    ],
  },
  {
    id: 'changes', title: 'تعديل السياسات', items: [
      'ممكن نحدّث السياسات دي لما الخدمة تتطور. أي تغيير مهم هنبلّغ بيه مديري المطاعم جوه الموقع قبل ما يبدأ.',
      'استمرارك في استخدام الموقع بعد التحديث معناه موافقتك على السياسات الجديدة.',
    ],
  },
];

/** Public page: support contact + terms, privacy, billing and account policies. */
export function Policies() {
  const { cfg } = usePlatformConfig();
  const custom = cfg.policies?.length ? cfg.policies : null;
  const SECTIONS: Sec[] = custom ? custom.map((x, i) => ({ id: `p${i}`, title: x.title, items: x.items })) : defaultPolicies();
  const updated = custom && cfg.policiesAtMs ? new Date(cfg.policiesAtMs).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' }) : UPDATED;
  return (
    <div className="min-h-dvh bg-canvas px-4 py-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between gap-3">
          <BrandLogo className="h-12" />
          <Link to="/" className="inline-flex items-center gap-1 text-sm font-semibold text-teal"><ChevronRight className="size-4" />رجوع للموقع</Link>
        </div>
        <h1 className="text-3xl font-black">الدعم والسياسات</h1>
        <p className="mt-1 text-sm text-muted">آخر تحديث: {updated}</p>
        <SupportCard className="mt-5" />
        <nav className="mt-5 flex flex-wrap gap-2 text-sm">
          {SECTIONS.map((s) => <a key={s.id} href={`#${s.id}`} className="rounded-full border border-line px-3 py-1 hover:border-teal">{s.title}</a>)}
        </nav>
        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="mt-6 scroll-mt-6 rounded-2xl border border-line bg-surface p-5">
            <h2 className="text-xl font-bold">{s.title}</h2>
            <ul className="mt-3 space-y-2 text-sm leading-7">
              {s.items.map((t, i) => <li key={i} className="flex gap-2"><span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-teal" />{t}</li>)}
            </ul>
          </section>
        ))}
        <p className="mt-6 text-center text-xs text-muted">أي سؤال عن السياسات دي: <a className="underline" href={supportMailto()} dir="ltr">{SUPPORT.email}</a> · <a className="underline" href={SUPPORT.whatsapp} target="_blank" rel="noreferrer" dir="ltr">واتساب {SUPPORT.phone}</a></p>
      </div>
    </div>
  );
}
