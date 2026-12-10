import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Award, BadgeCheck } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Spinner } from '@/components/ui';

interface Cert { name: string; restaurant: string; issued: string; days: number; accuracy: number | null; skills: string[] }

/** Anyone with the link can check the certificate is real (no sign-in). */
export default function PublicCertificate() {
  const { code } = useParams();
  const [c, setC] = useState<Cert | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { call<Cert>('getCertificate', { code }).then(setC).catch((e) => setErr(errorMessage(e))); }, [code]);
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas p-4">
      {err ? <p className="text-center font-bold">الشهادة مش موجودة أو اتلغت.</p> : !c ? <Spinner /> : (
        <section className="w-full max-w-xl rounded-3xl border-4 border-gold/60 bg-surface p-8 text-center shadow-xl">
          <Award className="mx-auto size-14 text-gold" />
          <p className="mt-2 text-sm font-bold text-muted">{c.restaurant}</p>
          <h1 className="mt-1 text-3xl font-black">شهادة «جاهز للصالة»</h1>
          <p className="mt-4 text-2xl font-extrabold text-teal">{c.name}</p>
          <p className="mt-3 text-sm leading-7">اتدرّب <b className="num">{c.days}</b> يوم بدقة <b className="num">{c.accuracy ?? '—'}%</b>، ونجح في تحدي صالة أكده المشرف، واتقيّم عمليًا.</p>
          {c.skills.length > 0 && <p className="mt-3 text-sm">مهارات ثابتة: {c.skills.join('، ')}</p>}
          <p className="mt-6 inline-flex items-center gap-1 rounded-full bg-teal-soft px-3 py-1 text-xs font-bold text-teal"><BadgeCheck className="size-4" />شهادة حقيقية · صدرت <span className="num">{c.issued}</span></p>
        </section>
      )}
    </div>
  );
}
