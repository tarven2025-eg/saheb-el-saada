import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Award, Printer, ChevronLeft } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { LogoImg } from '@/lib/brand';
import { Alert, Button, Card, PageHeader, Spinner, useToast } from '@/components/ui';
import { fmtDate } from '@/lib/format';
import type { PromotionCert } from '@shared/promotionCert';

/** List of promotion certificates (the employee's own, or one employee's for management). */
export function PromotionCertsCard({ employeeId, manage }: { employeeId?: string; manage?: boolean }) {
  const [certs, setCerts] = useState<PromotionCert[] | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const load = () => call<{ certs: PromotionCert[] }>('listPromotionCerts', employeeId ? { employeeId } : {}).then((r) => setCerts(r.certs)).catch(() => setCerts([]));
  useEffect(() => { void load(); }, [employeeId]); // eslint-disable-line react-hooks/exhaustive-deps
  async function issue() {
    const fromAr = window.prompt('كان شغال إيه قبل الترقية؟ (سيبها فاضية لو مش عايز تكتبها)') ?? null;
    if (fromAr === null) return;
    setBusy(true);
    try { await call('issueCurrentPromotionCert', { employeeId, fromAr }); toast('ok', 'الشهادة اتعملت — اطبعها واختمها'); await load(); } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  return (
    <Card title={<span className="flex items-center gap-2"><Award className="size-4 text-gold" />شهادات الترقية</span>} subtitle="بتطلع لوحدها مع كل ترقية — بتتطبع وتتختم بختم المطعم"
      actions={manage ? <Button size="sm" variant="secondary" loading={busy} onClick={issue}>شهادة للوظيفة الحالية</Button> : undefined}>
      {!certs ? <Spinner /> : certs.length === 0 ? <p className="text-sm text-muted">لسه مفيش شهادات ترقية.</p> : (
        <ul className="divide-y divide-line">
          {certs.map((c) => (
            <li key={c.id}>
              <Link to={`/certificates/${c.id}`} className="flex items-center gap-3 py-2.5 hover:text-teal">
                <Award className="size-5 shrink-0 text-gold" />
                <span className="flex-1 text-sm"><b>{c.toAr}</b>{c.fromAr ? <span className="text-muted"> — من {c.fromAr}</span> : null}<span className="block text-xs text-muted num">{fmtDate(c.date)} · رقم <bdi dir="ltr">{c.serial}</bdi></span></span>
                <Printer className="size-4 text-muted" /><ChevronLeft className="size-4 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function PromotionCertificates() {
  const { id } = useParams();
  if (id) return <CertView id={id} />;
  return (
    <div className="space-y-4">
      <PageHeader title="شهاداتي" icon={<Award className="size-6" />} />
      <PromotionCertsCard />
    </div>
  );
}

const arDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });

function CertView({ id }: { id: string }) {
  const [c, setC] = useState<PromotionCert | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { call<PromotionCert>('getPromotionCert', { id }).then(setC).catch((e) => setErr(errorMessage(e))); }, [id]);
  if (err) return <Alert tone="error">{err}</Alert>;
  if (!c) return <Spinner />;
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">اطبعها على ورق A4 بالعرض، وبعدين اختمها بختم المطعم في الدايرة.</p>
        <Button onClick={() => window.print()}><Printer className="size-4" />اطبع الشهادة</Button>
      </div>
      <PromotionCertSheet c={c} />
    </div>
  );
}

/** The promotion certificate itself (also used by the manager's preview). */
export function PromotionCertSheet({ c }: { c: Pick<PromotionCert, 'restaurantName' | 'brandBranch' | 'logo' | 'logoTone' | 'employeeName' | 'employeeCode' | 'kind' | 'fromAr' | 'toAr' | 'date' | 'serial'> }) {
  const { restaurant } = useAuth();
  const name = c.restaurantName || restaurant?.name || '';
  const own = !!c.brandBranch; // issued in the name of a branch that goes by its own name and logo
  const saada = !own && !!restaurant?.isSaada;
  const logo = own ? c.logo : restaurant?.logo, tone = own ? c.logoTone : restaurant?.logoTone;
  const unit = c.kind === 'level' ? 'مستوى' : 'وظيفة';
  // The sheet is a fixed 1050px A4 page; on narrow screens shrink it to fit (print ignores this).
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setZoom(Math.min(1, el.clientWidth / 1050));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="w-full">
      <section className="promo-cert print-area" dir="rtl" style={{ zoom }}>
        <div className="promo-cert-inner">
          <span className="pc-corner pc-tr">✦</span><span className="pc-corner pc-tl">✦</span><span className="pc-corner pc-br">✦</span><span className="pc-corner pc-bl">✦</span>
          <div className="pc-head">
            {saada ? <img src="/brand/saada-logo.webp" alt={name} className="pc-logo" /> : logo ? <><LogoImg logo={logo} tone={tone} name={name} on="paper" className="pc-logo" /><p className="pc-rname">{name}</p></> : <p className="pc-rname">{name}</p>}
          </div>
          <h1 className="pc-title">شهادة ترقية</h1>
          <p className="pc-line">يتشرّف {saada ? 'مطعم ومسرح صاحب السعادة' : name} بمنح هذه الشهادة إلى</p>
          <p className="pc-name">{c.employeeName}</p>
          {c.employeeCode && <p className="pc-code">كود الموظف: <span className="num">{c.employeeCode}</span></p>}
          <p className="pc-line">
            بمناسبة ترقيته {c.fromAr ? <>من {unit} <b>{c.fromAr}</b> </> : null}إلى {unit} <b className="pc-to">{c.toAr}</b>
          </p>
          <p className="pc-small">تقديرًا للتميّز في الأداء والالتزام، مع خالص التمنيات بدوام التوفيق والنجاح.</p>
          <div className="pc-foot">
            <div className="pc-sign"><span className="pc-sign-line" /><p>توقيع المدير العام</p></div>
            <div className="pc-stamp" aria-label="مكان الختم"><span>مكان الختم</span></div>
            <div className="pc-meta"><p>التاريخ: {arDate(c.date)}</p><p>رقم الشهادة: <bdi dir="ltr" className="num">{c.serial}</bdi></p></div>
          </div>
        </div>
      </section>
    </div>
  );
}
