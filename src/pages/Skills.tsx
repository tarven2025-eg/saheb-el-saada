import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Brain, Zap, Award, CheckCircle2, Circle, Lock, RefreshCw } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, PageHeader, Progress, Spinner, cx } from '@/components/ui';
import { STAGES, type SkillRow } from '@shared/skills';
import { DAILY_LENGTH_AR } from '@shared/daily';
import { RENEW_PRACTICAL_DAYS, type Onboarding, type Renewal } from '@shared/onboarding';

export interface MySkills { rows: SkillRow[]; weakest: string[]; onboarding: Onboarding; renewal?: Renewal | null; name: string }

const RUNGS: { key: 'knowPct' | 'understandPct' | 'applyPct'; ar: string; src: string }[] = [
  { key: 'knowPct', ar: 'عارف', src: 'إجابات التدريب' },
  { key: 'understandPct', ar: 'فاهم', src: 'المواقف' },
  { key: 'applyPct', ar: 'بيطبّق', src: 'تقييم المشرف' },
];

export function Rung({ v, label, src }: { v: number | null; label: string; src: string }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between text-[11px]"><span className="font-bold">{label}</span><span className="num text-muted">{v == null ? '—' : `${v}%`}</span></div>
      <Progress value={v ?? 0} tone={v == null ? 'teal' : v >= 75 ? 'teal' : v >= 50 ? 'gold' : 'crimson'} />
      <p className="mt-0.5 truncate text-[10px] text-muted">{src}</p>
    </div>
  );
}

/** The first 14 days: 4 steps, all from server data. */
export function OnboardingPath({ o, compact }: { o: Onboarding; compact?: boolean }) {
  const done = o.steps.filter((s) => s.done).length;
  return (
    <Card title={<span className="flex items-center gap-2"><Award className="size-4 text-gold" />أول 14 يوم ليك{o.day ? <span className="text-xs font-semibold text-muted">· يومك رقم <span className="num">{o.day}</span></span> : null}</span>}
      subtitle={o.certified ? 'خلّصت المسار — شهادتك جاهزة' : 'كمّل الـ 4 خطوات وتاخد شهادة «جاهز للصالة»'}>
      <Progress value={(done / o.steps.length) * 100} tone="gold" />
      <ul className="mt-3 space-y-2">
        {o.steps.map((s) => (
          <li key={s.id}>
            <Link to={s.link} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm hover:border-teal">
              {s.done ? <CheckCircle2 className="size-4 shrink-0 text-ok" /> : <Circle className="size-4 shrink-0 text-muted" />}
              <span className={cx('min-w-0 flex-1', s.done && 'text-muted line-through')}>{s.titleAr}</span>
              <span className="num text-xs font-bold">{s.progress}</span>
            </Link>
          </li>
        ))}
      </ul>
      {!compact && (o.certified
        ? <Link to="/certificate"><Button variant="gold" className="mt-3 w-full"><Award className="size-4" />افتح شهادتك</Button></Link>
        : <p className="mt-3 flex items-center gap-1 text-xs text-muted"><Lock className="size-3" />الشهادة بتتفتح لوحدها لما الخطوات كلها تخلص — مفيش زرار يتداس.</p>)}
      {compact && o.certified && <Link to="/certificate"><Button variant="gold" size="sm" className="mt-3 w-full">شهادتك جاهزة</Button></Link>}
    </Card>
  );
}

/** Keeping the certificate: checked continuously after the first weeks, from the same data. */
export function RenewalCard({ r }: { r: Renewal }) {
  return (
    <Card title={<span className="flex items-center gap-2"><RefreshCw className="size-4 text-teal" />تجديد شهادتك</span>}
      subtitle={r.valid ? 'شهادتك سارية — مستواك ثابت' : 'شهادتك محتاجة تجديد — كمّل الناقص وهتتجدد لوحدها'}>
      <ul className="space-y-2">
        {r.steps.map((s) => (
          <li key={s.id}>
            <Link to={s.link} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm hover:border-teal">
              {s.done ? <CheckCircle2 className="size-4 shrink-0 text-ok" /> : <Circle className="size-4 shrink-0 text-crimson" />}
              <span className="min-w-0 flex-1">{s.titleAr}</span>
              <span className="num text-xs font-bold">{s.progress}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-muted">زي الفنادق الكبيرة: الشهادة مش مرة وخلاص. بتتشيك كل يوم من تدريبك، والمشرف بيقيّمك عمليًا كل {RENEW_PRACTICAL_DAYS} يوم على الأقل.</p>
    </Card>
  );
}

export default function Skills() {
  const [d, setD] = useState<MySkills | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { call<MySkills>('getMySkills', {}).then(setD).catch((e) => setErr(errorMessage(e))); }, []);
  if (err) return <Alert tone="error">{err}</Alert>;
  if (!d) return <Spinner />;
  const weak = d.rows.filter((r) => d.weakest.includes(r.skill));
  const memorized = d.rows.filter((r) => r.stage === 'memorized');
  return (
    <div className="space-y-4">
      <PageHeader icon={<Brain className="size-5" />} title="مهاراتي" subtitle="كل مهارة بتتقاس على 3 درجات: عارف (إجابات) ← فاهم (مواقف) ← بيطبّق (المشرف شافك في الصالة). الحفظ لوحده مش كفاية." />
      {memorized.length > 0 && (
        <Alert tone="warn" title="بتجاوب صح… بس المشرف لسه مش شايفها في الصالة">
          {memorized.map((r) => r.labelAr).join('، ')} — دي أكتر حاجة بتفرق في تقييمك العملي. طبّقها قدام المشرف الأسبوع ده.
        </Alert>
      )}
      {weak.length > 0 && (
        <Card title="أضعف 3 مهارات عندك" subtitle="تدريب النهارده بيجيبلك أسئلة منهم أوتوماتيك لحد ما يتحسنوا">
          <div className="flex flex-wrap gap-2">{weak.map((r) => <Badge key={r.skill} tone={STAGES[r.stage].tone}>{r.labelAr} · {STAGES[r.stage].ar}</Badge>)}</div>
          <Link to="/daily"><Button className="mt-3 w-full"><Zap className="size-4" />درّبهم دلوقتي ({DAILY_LENGTH_AR})</Button></Link>
        </Card>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {d.rows.map((r) => (
          <Card key={r.skill}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="font-bold">{r.labelAr}</p>
              <Badge tone={STAGES[r.stage].tone}>{STAGES[r.stage].ar}</Badge>
            </div>
            <div className="grid grid-cols-3 gap-2">{RUNGS.map((g) => <Rung key={g.key} v={r[g.key]} label={g.ar} src={g.src} />)}</div>
            <p className="mt-2 text-[11px] text-muted">{STAGES[r.stage].hint} · <span className="num">{r.n}</span> إجابة{r.scnN ? <> · <span className="num">{r.scnN}</span> موقف</> : null}</p>
          </Card>
        ))}
      </div>
      {d.renewal?.due ? <RenewalCard r={d.renewal} /> : d.onboarding.isNew || d.onboarding.certified ? <OnboardingPath o={d.onboarding} /> : null}
      <p className="text-xs text-muted">الأرقام دي من السيرفر بس (إجاباتك المتصححة وتقييم المشرف) — مفيش ذكاء اصطناعي بيحكم عليك.</p>
    </div>
  );
}
