import { useCallback, useEffect, useState } from 'react';
import { HandCoins, Camera, CheckCircle2, AlertTriangle } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Button, Card, Empty, Input, PageHeader, Select, Spinner, cx, useToast } from '@/components/ui';
import { fmtNum, monthLabel } from '@/lib/format';

type Saved = { id: string; employeeId: string; name: string; position: string; amount: number; reasonAr: string };
type ReadRow = { nameRead: string; amount: number; employeeId: string | null; sure: boolean; candidates: string[] };
type Opt = { id: string; name: string; position: string };

/** Photo → JPEG base64, longest side 2000 px (enough for handwriting, small enough for one request). */
async function photo(f: File): Promise<{ mimeType: string; data: string }> {
  const bmp = await createImageBitmap(f);
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return { mimeType: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.85).split(',')[1] ?? '' };
}

/** The control desk (and the GM) upload the advances sheet on the 15th; it comes off the waiters' and captains' pay. */
export default function Advances() {
  const toast = useToast();
  const [state, setState] = useState<{ month: string; canUpload: boolean; rows: Saved[] } | null>(null);
  const [err, setErr] = useState('');
  const [reading, setReading] = useState(false);
  const [read, setRead] = useState<{ rows: ReadRow[]; options: Opt[] } | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => { call<{ month: string; canUpload: boolean; rows: Saved[] }>('listAdvances', {}).then(setState).catch((e) => setErr(errorMessage(e))); }, []);
  useEffect(load, [load]);

  const onFile = async (f?: File | null) => {
    if (!f) return;
    setReading(true); setErr(''); setRead(null);
    try { setRead(await call<{ rows: ReadRow[]; options: Opt[] }>('readAdvancesSheet', { image: await photo(f) })); }
    catch (e) { setErr(errorMessage(e)); } finally { setReading(false); }
  };
  const setRow = (i: number, p: Partial<ReadRow>) => setRead((r) => r && { ...r, rows: r.rows.map((x, j) => (j === i ? { ...x, ...p, sure: true } : x)) });
  const save = async () => {
    if (!read) return;
    setSaving(true);
    try {
      const r = await call<{ saved: number; total: number }>('saveAdvances', { rows: read.rows.filter((x) => x.employeeId).map((x) => ({ employeeId: x.employeeId, amount: x.amount, nameRead: x.nameRead })) });
      toast('ok', `اتسجلت ${r.saved} سلفة — الإجمالي ${fmtNum(r.total)} جنيه`);
      setRead(null); load();
    } catch (e) { toast('error', errorMessage(e)); } finally { setSaving(false); }
  };

  const total = state?.rows.reduce((s, r) => s + r.amount, 0) ?? 0;
  const ready = read?.rows.filter((x) => x.employeeId).length ?? 0;
  return (
    <div className="space-y-5">
      <PageHeader title="ورقة السلف" icon={<HandCoins className="size-6" />} subtitle="صوّر ورقة سلف يوم 15 — الموقع بيقرا الأسامي والمبالغ ويخصمها من مرتبات الويترز والكباتن على طول" />
      {err && <Alert tone="error">{err}</Alert>}
      {!state ? <Spinner /> : (
        <>
          {!state.canUpload && <Alert tone="warn">رفع ورقة السلف بيبقى يوم 15 في الشهر بس.</Alert>}
          {state.canUpload && !read && (
            <Card>
              <label className={cx('flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-gold/60 p-8 text-center', reading && 'pointer-events-none opacity-60')}>
                {reading ? <Spinner label="بنقرا الورقة…" /> : <><Camera className="size-10 text-gold" /><span className="text-lg font-bold">صوّر أو ارفع ورقة السلف</span><span className="text-sm text-muted">صورة واضحة في نور كويس ومن غير ميل</span></>}
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
              </label>
              {!!state.rows.length && <p className="mt-2 text-xs text-muted">رفع ورقة جديدة بيبدّل الورقة اللي اترفعت الشهر ده.</p>}
            </Card>
          )}
          {read && (
            <Card title="راجع قبل ما تسجّل" subtitle="الموقع بياخد الويترز والكباتن بس. اتأكد من كل اسم والمبلغ قصاده.">
              <ul className="divide-y divide-line">
                {read.rows.map((x, i) => (
                  <li key={i} className="grid gap-2 py-2.5 sm:grid-cols-[1fr_1.4fr_7rem] sm:items-center">
                    <p className="flex items-center gap-1.5 font-semibold">{x.employeeId && x.sure ? <CheckCircle2 className="size-4 shrink-0 text-teal" /> : <AlertTriangle className="size-4 shrink-0 text-gold" />}<span>مكتوب: {x.nameRead}</span></p>
                    <Select value={x.employeeId ?? ''} onChange={(e) => setRow(i, { employeeId: e.target.value || null })}>
                      <option value="">— مش ويتر/كابتن (هيتشال) —</option>
                      {[...x.candidates.map((id) => read.options.find((o) => o.id === id)!).filter(Boolean), ...read.options.filter((o) => !x.candidates.includes(o.id))].map((o) => <option key={o.id} value={o.id}>{o.name} — {o.position}</option>)}
                    </Select>
                    <Input type="number" inputMode="numeric" value={x.amount} onChange={(e) => setRow(i, { amount: Math.round(Number(e.target.value)) || 0 })} />
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button onClick={save} loading={saving} disabled={!ready}>سجّل {ready} سلفة واخصمها</Button>
                <Button variant="ghost" onClick={() => setRead(null)}>إلغاء</Button>
              </div>
            </Card>
          )}
          <Card title={`سلف ${monthLabel(state.month)}`} subtitle={state.rows.length ? `${state.rows.length} موظف — الإجمالي ${fmtNum(total)} جنيه` : undefined}>
            {!state.rows.length ? <Empty title="لسه مفيش سلف متسجلة الشهر ده" /> : (
              <ul className="divide-y divide-line">
                {state.rows.map((r) => <li key={r.id} className="flex items-center justify-between py-2"><span><b>{r.name}</b> <span className="text-xs text-muted">{r.position}</span></span><span className="num font-bold text-crimson">−{fmtNum(r.amount)} ج</span></li>)}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
