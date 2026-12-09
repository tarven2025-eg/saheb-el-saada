import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, TrendingUp, Plus, Trash2, Download } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Empty, Field, Input, Modal, PageHeader, Select, Spinner, Table, Tabs, cx, useToast, CountUp } from '@/components/ui';
import { fmtNum, monthLabel } from '@/lib/format';
import { localDate, monthKey, cycleRangeAr } from '@shared/dates';
import { ADJ_KINDS, type PayAdjustment, type PayLine, type PayResult } from '@shared/pay';
import { downloadCsv } from '@/lib/sheetFile';
import { toCsv } from '@shared/csv';

type MyPay = ({ enabled: true; name: string; position: string; month: string } & PayResult & { adjustments: (PayAdjustment & { id: string })[] }) | { enabled: false; month: string };
type SheetRow = PayResult & { employeeId: string; code: string; name: string; position: string; adjustments: (PayAdjustment & { id: string })[] };

const egp = (n: number) => `${fmtNum(n)} ج`;
const prevMonth = (m: string) => { const [y, mm] = m.split('-').map(Number); const d = new Date(y, mm - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

function Lines({ lines }: { lines: PayLine[] }) {
  return (
    <ul className="divide-y divide-line">
      {lines.map((l) => (
        <li key={l.key} className="flex items-start justify-between gap-3 py-2.5">
          <div className="min-w-0"><p className="font-semibold">{l.labelAr}</p>{l.noteAr && <p className="text-xs text-muted">{l.noteAr}</p>}</div>
          <span className={cx('num shrink-0 font-bold', l.amount < 0 ? 'text-crimson' : l.key === 'base' ? '' : 'text-teal')}>{l.amount > 0 && l.key !== 'base' ? '+' : ''}{egp(l.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

function MyPayView({ employeeId }: { employeeId?: string }) {
  const [month, setMonth] = useState(monthKey(localDate()));
  const [d, setD] = useState<MyPay | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { setD(null); setErr(''); call<MyPay>('myPay', { month, employeeId }).then(setD).catch((e) => setErr(errorMessage(e))); }, [month, employeeId]);
  const cur = monthKey(localDate());
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {[cur, prevMonth(cur), prevMonth(prevMonth(cur))].map((m) => <button key={m} onClick={() => setMonth(m)} className={cx('rounded-full border px-3 py-1 text-sm font-semibold', m === month ? 'border-teal bg-teal-soft text-teal' : 'border-line')}>{monthLabel(m)}</button>)}
      </div>
      {err && <Alert tone="error">{err}</Alert>}
      {!d && !err && <Spinner />}
      {d && !d.enabled && <Empty title="حساب المرتب مش مفعّل في المطعم ده" />}
      {d && d.enabled && !d.hasRate && <Empty title="مرتبك لسه متسجلش" icon={<Wallet className="size-8" />}>المدير لسه محددش المرتب لوظيفتك. أول ما يسجله هتلاقي حسابك هنا.</Empty>}
      {d && d.enabled && d.hasRate && (
        <>
          <Card>
            <p className="text-sm text-muted">{d.final ? 'مرتبك عن' : 'المتوقع لحد دلوقتي عن'} {monthLabel(d.month)}{cycleRangeAr(d.month) ? ` (${cycleRangeAr(d.month)})` : ''}</p>
            <p className="my-1 text-4xl font-extrabold text-teal num"><CountUp value={d.total} /> <span className="text-lg">جنيه</span></p>
            <Badge tone={d.final ? 'ok' : 'gold'}>{d.final ? 'نهائي — الشهر اتقفل' : 'تقديري — بيتحدث كل يوم'}</Badge>
            {d.kpiBonusMax > 0 && (
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs font-semibold"><span>حافز الـ KPI</span><span className="num">{egp(d.kpiBonusEarned)} من {egp(d.kpiBonusMax)}</span></div>
                <div className="h-2.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-gold" style={{ width: `${Math.round((d.kpiBonusEarned / d.kpiBonusMax) * 100)}%`, transition: 'width 1s' }} /></div>
              </div>
            )}
          </Card>
          {d.nextTier && (
            <Card className="border-gold/40">
              <div className="flex items-start gap-3">
                <TrendingUp className="mt-0.5 size-6 shrink-0 text-gold" />
                <div>
                  <p className="font-bold">لو وصلت {d.nextTier.atScore}% ({d.nextTier.gradeAr}) هتاخد <span className="num text-teal">+{egp(d.nextTier.extra)}</span> زيادة</p>
                  <p className="text-sm text-muted">أسرع طريقة: <Link to="/daily" className="font-semibold text-teal underline">تدريب النهارده</Link> كل يوم، والتزم بالحضور.</p>
                </div>
              </div>
            </Card>
          )}
          <Card title="التفاصيل"><Lines lines={d.lines} /><div className="mt-2 flex justify-between border-t border-line pt-3 text-lg font-extrabold"><span>الإجمالي</span><span className="num">{egp(d.total)}</span></div></Card>
          <p className="text-xs text-muted">الحساب ده تقديري لحد ما المدير يقفل الشهر. لو في حاجة مش مظبوطة كلم مديرك.</p>
        </>
      )}
    </div>
  );
}

function AdjustModal({ row, month, onClose, onDone }: { row: SheetRow | null; month: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [kind, setKind] = useState<PayAdjustment['kind']>('tip');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await call('addPayAdjustment', { employeeId: row!.employeeId, month, kind, amount: Number(amount), reasonAr: reason }); toast('ok', 'اتسجل ✅'); setAmount(''); setReason(''); onDone(); }
    catch (e) { toast('error', errorMessage(e)); } finally { setBusy(false); }
  };
  const del = async (id: string) => { try { await call('deletePayAdjustment', { id }); onDone(); } catch (e) { toast('error', errorMessage(e)); } };
  return (
    <Modal open={!!row} onClose={onClose} title={`إضافة / خصم — ${row?.name ?? ''}`} footer={<Button onClick={save} loading={busy} disabled={!Number(amount)}>سجّل</Button>}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="النوع"><Select value={kind} onChange={(e) => setKind(e.target.value as PayAdjustment['kind'])}>{Object.entries(ADJ_KINDS).map(([k, v]) => <option key={k} value={k}>{v.ar} ({v.sign > 0 ? '+' : '−'})</option>)}</Select></Field>
          <Field label="المبلغ (جنيه)"><Input type="number" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        </div>
        <Field label="السبب" hint="الموظف هيشوفه"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثلًا: تيبس الأسبوع / سلفة" /></Field>
        {!!row?.adjustments.length && (
          <div><p className="mb-1 text-sm font-semibold">المسجل الشهر ده</p>
            <ul className="space-y-1">{row.adjustments.map((a) => <li key={a.id} className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-1.5 text-sm"><span>{ADJ_KINDS[a.kind]?.ar} · <span className="num">{fmtNum(Math.abs(a.amount))}</span>{a.reasonAr ? ` — ${a.reasonAr}` : ''}</span><button onClick={() => del(a.id)} className="text-crimson" aria-label="حذف"><Trash2 className="size-4" /></button></li>)}</ul>
          </div>
        )}
      </div>
    </Modal>
  );
}

function PaySheet() {
  const [month, setMonth] = useState(monthKey(localDate()));
  const [rows, setRows] = useState<SheetRow[] | null>(null);
  const [err, setErr] = useState('');
  const [edit, setEdit] = useState<SheetRow | null>(null);
  const load = useCallback(() => { setErr(''); call<{ rows: SheetRow[] }>('paySheet', { month }).then((r) => { setRows(r.rows); setEdit((e) => (e ? r.rows.find((x) => x.employeeId === e.employeeId) ?? null : null)); }).catch((e) => setErr(errorMessage(e))); }, [month]);
  useEffect(() => { setRows(null); load(); }, [load]);
  const cur = monthKey(localDate());
  const total = rows?.filter((r) => r.hasRate).reduce((s, r) => s + r.total, 0) ?? 0;
  const missing = rows?.filter((r) => !r.hasRate).length ?? 0;
  const amt = (r: SheetRow, k: string) => r.lines.filter((l) => l.key === k || (k === 'adj' && l.key.startsWith('adj_'))).reduce((s, l) => s + l.amount, 0);
  const csv = () => downloadCsv(`مرتبات-${month}.csv`, toCsv([['الكود', 'الاسم', 'الوظيفة', 'الأساسي', 'حافز KPI', 'أجازات', 'غياب', 'تحدي', 'إضافات/خصومات', 'الإجمالي', 'الحالة'], ...(rows ?? []).map((r) => [r.code, r.name, r.position, amt(r, 'base'), amt(r, 'kpi'), amt(r, 'off'), amt(r, 'absence'), amt(r, 'challenge'), amt(r, 'adj'), r.hasRate ? r.total : '', r.hasRate ? (r.final ? 'نهائي' : 'تقديري') : 'مفيش مرتب متسجل'])]));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {[cur, prevMonth(cur), prevMonth(prevMonth(cur))].map((m) => <button key={m} onClick={() => setMonth(m)} className={cx('rounded-full border px-3 py-1 text-sm font-semibold', m === month ? 'border-teal bg-teal-soft text-teal' : 'border-line')}>{monthLabel(m)}</button>)}
        <Button variant="secondary" size="sm" onClick={csv} disabled={!rows?.length} className="ms-auto"><Download className="size-4" />تصدير Excel</Button>
      </div>
      {err && <Alert tone="error">{err}</Alert>}
      {!rows && !err && <Spinner />}
      {rows && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Card><p className="text-xs text-muted">إجمالي المرتبات</p><p className="text-2xl font-extrabold num">{egp(total)}</p></Card>
            <Card><p className="text-xs text-muted">الحوافز</p><p className="text-2xl font-extrabold num text-gold">{egp(rows.reduce((s, r) => s + r.kpiBonusEarned, 0))}</p></Card>
            {missing > 0 && <Card><p className="text-xs text-muted">من غير مرتب متسجل</p><p className="text-2xl font-extrabold num text-crimson">{missing}</p><Link to="/settings?tab=pay" className="text-xs font-semibold text-teal underline">سجّل المرتبات</Link></Card>}
          </div>
          <Table head={['الموظف', 'الأساسي', 'حافز KPI', 'أجازات/غياب', 'إضافات', 'الإجمالي', '']} empty={!rows.length}>
            {rows.map((r) => (
              <tr key={r.employeeId}>
                <td><p className="font-semibold">{r.name}</p><p className="text-xs text-muted">{r.position}</p></td>
                {r.hasRate ? (<>
                  <td className="num">{fmtNum(amt(r, 'base'))}</td>
                  <td className="num">{fmtNum(r.kpiBonusEarned)} <span className="text-xs text-muted">/ {fmtNum(r.kpiBonusMax)}</span></td>
                  <td className="num">{fmtNum(amt(r, 'off') + amt(r, 'absence'))}</td>
                  <td className="num">{fmtNum(amt(r, 'adj') + amt(r, 'challenge'))}</td>
                  <td className="num font-bold">{fmtNum(r.total)} {r.final ? '' : <Badge tone="gold">تقديري</Badge>}</td>
                </>) : <td colSpan={5} className="text-sm text-muted">مفيش مرتب متسجل لوظيفته</td>}
                <td><Button size="sm" variant="ghost" onClick={() => setEdit(r)}><Plus className="size-4" />تيبس/سلفة</Button></td>
              </tr>
            ))}
          </Table>
        </>
      )}
      <AdjustModal row={edit} month={month} onClose={() => setEdit(null)} onDone={load} />
    </div>
  );
}

export default function Pay() {
  const { can, employee } = useAuth();
  const mgr = can('manager');
  const [tab, setTab] = useState<'mine' | 'team'>(mgr ? 'team' : 'mine');
  return (
    <div className="space-y-5">
      <PageHeader title={mgr ? 'المرتبات' : 'فلوسي'} icon={<Wallet className="size-6" />} subtitle={mgr ? 'المرتب + حافز الـ KPI + الأجازات + التيبس والسلف — بيتحسب لوحده' : 'مرتبك المتوقع الشهر ده وإزاي تزوده'} />
      {mgr && employee?.accessRole !== 'gm' && <Tabs tabs={[{ id: 'team', label: 'الفريق' }, { id: 'mine', label: 'مرتبي' }]} value={tab} onChange={setTab} />}
      {mgr && tab === 'team' ? <PaySheet /> : <MyPayView />}
    </div>
  );
}
