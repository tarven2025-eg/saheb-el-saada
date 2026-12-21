import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Printer, Lock, Share2 } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { Alert, Button, Card, Spinner, useToast } from '@/components/ui';
import { STAGES } from '@shared/skills';
import { localDate } from '@shared/dates';
import type { MySkills } from './Skills';

/** "Ready for the floor" certificate — shown only when the server says all onboarding steps are done. */
export default function Certificate() {
  const { restaurant } = useAuth();
  const [d, setD] = useState<MySkills | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();
  const [sharing, setSharing] = useState(false);
  async function share() {
    setSharing(true);
    try {
      const { code } = await call<{ code: string }>('issueCertificate', {});
      const url = `${location.origin}/c/${code}`;
      const text = `خلّصت تدريب «جاهز للصالة» في ${restaurant?.name ?? ''} — الشهادة هنا:`;
      if (navigator.share) await navigator.share({ title: 'شهادتي', text, url }).catch(() => undefined);
      else { await navigator.clipboard?.writeText(url).catch(() => undefined); window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank'); }
      toast('ok', 'اللينك جاهز — أي حد يفتحه يتأكد إن الشهادة حقيقية');
    } catch (e) { toast('error', errorMessage(e)); }
    setSharing(false);
  }
  useEffect(() => { call<MySkills>('getMySkills', {}).then(setD).catch((e) => setErr(errorMessage(e))); }, []);
  if (err) return <Alert tone="error">{err}</Alert>;
  if (!d) return <Spinner />;
  if (!d.onboarding.certified) return (
    <Card title={<span className="flex items-center gap-2"><Lock className="size-4" />الشهادة لسه مقفولة</span>}>
      <p className="text-sm">فاضلك {((n) => (n === 1 ? 'خطوة واحدة' : n === 2 ? 'خطوتين' : n <= 10 ? `${n} خطوات` : `${n} خطوة`))(d.onboarding.steps.filter((s) => !s.done).length)}. كل خطوة بتتحسب من شغلك الحقيقي.</p>
      <Link to="/skills"><Button className="mt-3">شوف الخطوات</Button></Link>
    </Card>
  );
  const strong = d.rows.filter((r) => ['mastered', 'applies', 'understands'].includes(r.stage));
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap justify-end gap-2"><Button loading={sharing} onClick={share}><Share2 className="size-4" />شارك الشهادة</Button><Button variant="secondary" onClick={() => window.print()}><Printer className="size-4" />اطبع / احفظ PDF</Button></div>
      {d.renewal?.due && !d.renewal.valid && <div className="no-print"><Alert tone="warn" title="شهادتك محتاجة تجديد">{d.renewal.steps.filter((s) => !s.done).map((s) => s.titleAr).join('، ')}. <Link to="/skills" className="underline">التفاصيل</Link></Alert></div>}
      <FloorCertSheet restaurantName={restaurant?.name ?? ''} name={d.name} days={d.onboarding.steps[0].progress.split('/')[0]} accuracy={d.onboarding.accuracy ?? null}
        strong={strong.map((r) => `${r.labelAr} (${STAGES[r.stage].ar})`)} date={localDate()} />
    </div>
  );
}

/** The "ready for the floor" certificate itself (also used by the manager's preview). */
function CertLogo() {
  const { restaurant } = useAuth();
  if (restaurant?.logo) return <img src={restaurant.logo} alt={restaurant.name} className="mx-auto max-h-16 max-w-[200px] object-contain" />;
  return <Award className="mx-auto size-14 text-gold" />;
}

export function FloorCertSheet({ restaurantName, name, days, accuracy, strong, date }: { restaurantName: string; name: string; days: string | number; accuracy: number | null; strong: string[]; date: string }) {
  return (
    <section className="print-area mx-auto max-w-2xl rounded-3xl border-4 border-gold/60 bg-surface p-8 text-center shadow-xl">
      <CertLogo />
      <p className="mt-2 text-sm font-bold text-muted">{restaurantName}</p>
      <h1 className="mt-1 text-3xl font-black">شهادة «جاهز للصالة»</h1>
      <p className="mt-4 text-lg">تشهد الإدارة إن</p>
      <p className="mt-1 text-2xl font-extrabold text-teal">{name}</p>
      <p className="mt-3 text-sm leading-7">خلّص مسار أول 14 يوم: اتدرّب <b className="num">{days}</b> أيام بدقة <b className="num">{accuracy ?? '—'}%</b>، ونجح في تحدي صالة أكده المشرف، واتقيّم عمليًا.</p>
      {strong.length > 0 && <p className="mt-3 text-sm">مهارات ثابتة: {strong.join('، ')}</p>}
      <p className="mt-6 text-xs text-muted num">{date} · محسوبة من بيانات السيرفر فقط</p>
    </section>
  );
}
