import { useCallback, useEffect, useState } from 'react';
import { LineChart, Save } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { ALL, useBranch } from '@/lib/branch';
import { Alert, Button, Card, Field, Input, PageHeader, Spinner, Table, useToast } from '@/components/ui';
import { monthLabel } from '@/lib/format';
import { localDate } from '@shared/dates';

interface Row { month: string; trainees: number; trainingDays: number; accuracy: number | null; orders: number | null; orderErrors: number | null; complaints: number | null; errorRate: number | null; note: string | null }

/** Training next to the restaurant's own operations numbers. We only show the numbers side by side; no invented percentages. */
export default function Impact() {
  const toast = useToast();
  const { multi, selected } = useBranch();
  const [d, setD] = useState<{ rows: Row[]; staff: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [f, setF] = useState({ month: localDate().slice(0, 7), orders: '', orderErrors: '', complaints: '', note: '' });
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => call<{ rows: Row[]; staff: number }>('getImpact', {}).then(setD).catch((e) => setErr(errorMessage(e))), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const r = d?.rows.find((x) => x.month === f.month);
    if (r) setF((x) => ({ ...x, orders: r.orders?.toString() ?? '', orderErrors: r.orderErrors?.toString() ?? '', complaints: r.complaints?.toString() ?? '', note: r.note ?? '' }));
  }, [d, f.month]);

  async function save() {
    setBusy(true);
    const n = (v: string) => (v.trim() === '' ? undefined : Number(v));
    try { await call('saveOpsMetrics', { month: f.month, orders: n(f.orders), orderErrors: n(f.orderErrors), complaints: n(f.complaints), note: f.note }); toast('ok', 'اتحفظ'); await load(); }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  if (err) return <Alert tone="error">{err}</Alert>;
  if (!d) return <Spinner />;
  const withBoth = d.rows.filter((r) => r.accuracy != null && r.errorRate != null);
  const best = withBoth.length >= 2 ? [...withBoth].sort((a, b) => (b.accuracy ?? 0) - (a.accuracy ?? 0)) : [];
  const hi = best[0], lo = best[best.length - 1];
  const maxAcc = 100, maxErr = Math.max(1, ...d.rows.map((r) => r.errorRate ?? 0));

  return (
    <div className="space-y-4">
      <PageHeader icon={<LineChart className="size-5" />} title="أثر التدريب على التشغيل" subtitle="دقة التدريب من السيرفر، جنب أرقام مطعمك الحقيقية (أخطاء الطلبات والشكاوى) اللي إنت بتكتبها." />
      {hi && lo && hi.month !== lo.month ? (
        <Alert tone={hi.errorRate! <= lo.errorRate! ? 'ok' : 'info'} title="من أرقامك إنت">
          أعلى شهر دقة ({monthLabel(hi.month)}: <b className="num">{hi.accuracy}%</b>) كان فيه أخطاء طلبات <b className="num">{hi.errorRate}%</b>،
          وأقل شهر دقة ({monthLabel(lo.month)}: <b className="num">{lo.accuracy}%</b>) كان فيه <b className="num">{lo.errorRate}%</b>.
          {hi.errorRate! <= lo.errorRate! ? ' كل نقطة دقة ضايعة بتتدفع في الصالة.' : ' الرقمين مش ماشيين مع بعض الشهور دي — كمّل سجّل كل شهر عشان الصورة تبان.'}
        </Alert>
      ) : <Alert tone="info">سجّل أرقام شهرين على الأقل (عدد الطلبات والأخطاء) عشان تشوف المقارنة. الأرقام دي من دفترك أو السيستم بتاع الكاشير.</Alert>}

      {multi && selected === ALL ? <Alert tone="info">الأرقام اللي تحت مجموع كل الفروع. عشان تسجّل أرقام فرع، اختاره من فوق الأول.</Alert> : <Card title="سجّل أرقام الشهر">
        <div className="grid gap-3 sm:grid-cols-5">
          <Field label="الشهر"><Input type="month" value={f.month} onChange={(e) => setF({ ...f, month: e.target.value })} /></Field>
          <Field label="عدد الطلبات"><Input inputMode="numeric" value={f.orders} onChange={(e) => setF({ ...f, orders: e.target.value.replace(/\D/g, '') })} /></Field>
          <Field label="طلبات غلط/مرتجعة"><Input inputMode="numeric" value={f.orderErrors} onChange={(e) => setF({ ...f, orderErrors: e.target.value.replace(/\D/g, '') })} /></Field>
          <Field label="شكاوى ضيوف"><Input inputMode="numeric" value={f.complaints} onChange={(e) => setF({ ...f, complaints: e.target.value.replace(/\D/g, '') })} /></Field>
          <Field label="ملاحظة"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="مثلاً: موسم رمضان" /></Field>
        </div>
        <Button className="mt-3" loading={busy} onClick={save}><Save className="size-4" />احفظ</Button>
      </Card>}

      <Card title="آخر 6 شهور">
        <Table head={['الشهر', 'اتدربوا', 'أيام تدريب', 'دقة التدريب', 'الطلبات', 'نسبة الأخطاء', 'الشكاوى']}>
          {d.rows.map((r) => (
            <tr key={r.month}>
              <td className="whitespace-nowrap">{monthLabel(r.month)}</td>
              <td className="num whitespace-nowrap">{r.trainees}/{d.staff}</td>
              <td className="num">{r.trainingDays}</td>
              <td><div className="flex items-center gap-2"><span className="num w-10">{r.accuracy ?? '—'}{r.accuracy != null && '%'}</span><span className="h-2 w-20 rounded bg-surface-2"><span className="block h-2 rounded bg-teal" style={{ width: `${((r.accuracy ?? 0) / maxAcc) * 100}%` }} /></span></div></td>
              <td className="num">{r.orders ?? '—'}</td>
              <td><div className="flex items-center gap-2"><span className="num w-12">{r.errorRate ?? '—'}{r.errorRate != null && '%'}</span><span className="h-2 w-20 rounded bg-surface-2"><span className="block h-2 rounded bg-crimson" style={{ width: `${((r.errorRate ?? 0) / maxErr) * 100}%` }} /></span></div></td>
              <td className="num">{r.complaints ?? '—'}</td>
            </tr>
          ))}
        </Table>
        <p className="mt-2 text-xs text-muted">المقارنة دي بتوريك الأرقام جنب بعض بس — مش بتقول إن التدريب لوحده هو السبب.</p>
      </Card>
    </div>
  );
}
