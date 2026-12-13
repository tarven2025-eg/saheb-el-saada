import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, TrendingUp, Plus, Trash2, Download, Printer, FileText, FileSpreadsheet } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { call, errorMessage } from '@/lib/firebase';
import { PayHero } from '@/components/PayTeaser';
import { Alert, Badge, Button, Card, Empty, Field, Input, Modal, PageHeader, Select, Spinner, Table, Tabs, cx, useToast } from '@/components/ui';
import { fmtNum, monthLabel } from '@/lib/format';
import { localDate, monthDays, monthKey, cycleRangeAr } from '@shared/dates';
import { ADJ_KINDS, selfKpiBonus, SELF_PAY_KPI_PCT, SELF_PAY_MIN, SELF_PAY_MAX, type PayAdjustment, type PayLine, type PayResult } from '@shared/pay';
import { downloadCsv } from '@/lib/sheetFile';
import { toCsv } from '@shared/csv';
import { isSaadaRules } from '@shared/roles';
import type { PayslipLine } from '@shared/payslip';
import { PayslipUpload } from '@/components/PayslipUpload';
import { SHEET_HEAD, sheetRow, type PayRow } from '@shared/payReport';
import { downloadXlsx } from '@/lib/xlsxWrite';

type SelfPay = { canSet: true; base: number | null; kpiBonus: number | null; status: 'pending' | 'confirmed' | 'rejected' | null; note: string | null } | null;
type Payslip = { month: string; lines: PayslipLine[]; net: number; atMs: number };
type Slip = { payslip?: Payslip | null; lastPayslipMonth?: string | null };
type MyPay = (({ enabled: true; name: string; position: string; month: string; selfPay?: SelfPay } & PayResult & { adjustments: (PayAdjustment & { id: string })[] }) | { enabled: false; hidden?: boolean; month: string }) & Slip;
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

/** The payslip the GM uploaded from the salary file. */
function PayslipCard({ p }: { p: Payslip }) {
  const shown = p.lines.filter((l) => l.kind !== 'net');
  return (
    <Card className="border-gold/50" title={`قسيمة مرتب ${monthLabel(p.month)}`} subtitle="من ملف المرتبات اللي الإدارة رفعته — ده اللي هتقبضه">
      <ul className="divide-y divide-line">
        {shown.map((l, i) => (
          <li key={i} className="flex items-center justify-between gap-3 py-2">
            <span className={cx('font-semibold', l.kind === 'total' && 'text-muted')}>{l.label}</span>
            <span className={cx('num shrink-0 font-bold', l.kind === 'deduct' ? 'text-crimson' : l.kind === 'add' ? 'text-teal' : '')}>{l.kind === 'add' ? '+' : ''}{egp(l.amount)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-center justify-between rounded-2xl bg-gold/15 px-3 py-3 text-lg font-extrabold"><span>الصافي</span><span className="num">{egp(p.net)}</span></div>
      <p className="mt-2 text-xs text-muted">لو في رقم مش مظبوط كلم الإدارة.</p>
    </Card>
  );
}

function MyPayView({ employeeId }: { employeeId?: string }) {
  const [month, setMonth] = useState(monthKey(localDate()));
  const [d, setD] = useState<MyPay | null>(null);
  const [err, setErr] = useState('');
  const loadRef = useRef<() => void>(() => {});
  useEffect(() => {
    setD(null); setErr('');
    const load = () => call<MyPay>('myPay', { month, employeeId }).then(setD).catch((e) => setErr(errorMessage(e)));
    loadRef.current = load;
    load();
    const t = setInterval(load, 5 * 60_000); // live: the day's wage shows up as soon as the shift ends
    return () => clearInterval(t);
  }, [month, employeeId]);
  const cur = monthKey(localDate());
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {[cur, prevMonth(cur), prevMonth(prevMonth(cur))].map((m) => <button key={m} onClick={() => setMonth(m)} className={cx('rounded-full border px-3 py-1 text-sm font-semibold', m === month ? 'border-teal bg-teal-soft text-teal' : 'border-line')}>{monthLabel(m)}</button>)}
      </div>
      {err && <Alert tone="error">{err}</Alert>}
      {!d && !err && <Spinner />}
      {d?.payslip && <PayslipCard p={d.payslip} />}
      {d && !d.payslip && d.lastPayslipMonth && d.lastPayslipMonth !== month && (
        <button onClick={() => setMonth(d.lastPayslipMonth!)} className="w-full rounded-2xl border border-gold/50 p-3 text-start text-sm font-bold">💰 قسيمة مرتب {monthLabel(d.lastPayslipMonth)} موجودة — افتحها</button>
      )}
      {d && !d.enabled && !d.payslip && <Empty title={d.hidden ? 'فلوسي مش متاحة لوظيفتك' : 'حساب المرتب مش مفعّل في المطعم ده'} />}
      {d && d.enabled && d.selfPay && !employeeId && <SelfSalaryCard s={d.selfPay} onSaved={() => loadRef.current()} />}
      {d && d.enabled && !d.hasRate && !d.selfPay && !d.payslip && <Empty title="مرتبك لسه متسجلش" icon={<Wallet className="size-8" />}>المدير لسه محددش المرتب لوظيفتك. أول ما يسجله هتلاقي حسابك هنا.</Empty>}
      {d && d.enabled && d.hasRate && !d.payslip && (
        <>
          <PayHero d={d} plan={!employeeId && !d.final} title={<>{d.final ? 'مرتبك عن' : 'المتوقع لحد دلوقتي عن'} {monthLabel(d.month)}{cycleRangeAr(d.month) ? ` (${cycleRangeAr(d.month)})` : ''}</>}>
            <span className="mt-3 inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-bold">{d.final ? 'نهائي — الشهر اتقفل' : d.accrual ? 'يوميتك بتتضاف أول ما الشيفت يخلص' : 'تقديري — بيتحدث كل يوم'}</span>
          </PayHero>
          {d.nextTier && (
            <Card className="border-gold/40">
              <div className="flex items-start gap-3">
                <TrendingUp className="mt-0.5 size-6 shrink-0 text-gold" />
                <div>
                  <p className="font-bold">لو وصلت {d.nextTier.atScore}% ({d.nextTier.gradeAr}) هتاخد <span className="num text-teal">+{egp(d.nextTier.extra)}</span> زيادة</p>
                  <p className="text-sm text-muted">أسرع طريقة: <Link to="/daily" className="font-semibold text-teal underline">تدريب النهارده</Link> كل يوم + <Link to="/mission" className="font-semibold text-teal underline">مهمة الأسبوع</Link>، والتزم بالحضور.</p>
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

/** Positions the restaurant hasn't priced: the employee types his salary; KPI = 12% of it; a manager confirms it. */
function SelfSalaryCard({ s, onSaved }: { s: NonNullable<SelfPay>; onSaved: () => void }) {
  const toast = useToast();
  const [edit, setEdit] = useState(!s.base || s.status === 'rejected');
  const [val, setVal] = useState(s.base ? String(s.base) : '');
  const [busy, setBusy] = useState(false);
  const n = Math.round(Number(val));
  const valid = Number.isFinite(n) && n >= SELF_PAY_MIN && n <= SELF_PAY_MAX;
  const save = async () => {
    setBusy(true);
    try { await call('setMySalary', { base: n }); toast('ok', 'اتسجل — مستني المدير يأكده'); setEdit(false); onSaved(); } catch (e) { toast('error', errorMessage(e)); } finally { setBusy(false); }
  };
  const tone = s.status === 'confirmed' ? 'teal' : s.status === 'rejected' ? 'crimson' : 'gold';
  return (
    <Card className="border-gold/50" title={<span className="flex items-center gap-2"><Wallet className="size-5 text-gold" />مرتبك والـ KPI بتاعك</span>}
      subtitle={`اكتب مرتبك الأساسي اللي بتقبضه — الموقع بيحسبلك الـ KPI بتاعك (${SELF_PAY_KPI_PCT}٪ من المرتب) ويزوّده عليه`}>
      {s.base && !edit ? (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-muted">مرتبك</p><p className="num text-lg font-extrabold">{egp(s.base)}</p></div>
            <div className="rounded-xl bg-teal-soft/60 p-3"><p className="text-xs text-muted">الـ KPI الكامل</p><p className="num text-lg font-extrabold text-teal">+{egp(s.kpiBonus ?? selfKpiBonus(s.base))}</p></div>
            <div className="rounded-xl bg-gold-soft/60 p-3"><p className="text-xs text-muted">لو قفلت الـ KPI</p><p className="num text-lg font-extrabold">{egp(s.base + (s.kpiBonus ?? selfKpiBonus(s.base)))}</p></div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={tone as never}>{s.status === 'confirmed' ? 'المدير أكّده ✅' : s.status === 'rejected' ? 'المدير ما أكّدوش' : 'مستني تأكيد المدير'}</Badge>
            {s.note && <span className="text-xs text-muted">ملاحظة المدير: {s.note}</span>}
            <Button size="sm" variant="secondary" onClick={() => setEdit(true)}>عدّل</Button>
          </div>
          <p className="text-xs text-muted">الـ KPI بتاعك بيتحسب من تدريبك ومهمتك وتقييمك العملي وحضورك — كل ما تقييمك يعلى، تاخد نسبة أكبر من الـ {egp(s.kpiBonus ?? selfKpiBonus(s.base))}.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {s.status === 'rejected' && <Alert tone="error">المدير ما أكّدش الرقم اللي كتبته{s.note ? `: ${s.note}` : ''} — اكتبه تاني صح.</Alert>}
          <Field label="مرتبك الأساسي في الشهر (جنيه)"><Input inputMode="numeric" value={val} onChange={(e) => setVal(e.target.value.replace(/[^\d]/g, ''))} placeholder="مثلًا 5500" /></Field>
          {valid && <p className="rounded-xl bg-teal-soft/50 p-3 text-sm">الـ KPI بتاعك: <b className="num text-teal">{egp(selfKpiBonus(n))}</b> — يعني لو قفلت الـ KPI هتاخد <b className="num">{egp(n + selfKpiBonus(n))}</b></p>}
          <div className="flex gap-2"><Button disabled={!valid || busy} onClick={save}>{busy ? 'بيتسجل…' : 'سجّل مرتبي'}</Button>{s.base && <Button variant="secondary" onClick={() => setEdit(false)}>إلغاء</Button>}</div>
          <p className="text-xs text-muted">الرقم ده بيتراجع من المدير، ومبيدخلش في الحسابات غير بعد ما يأكده.</p>
        </div>
      )}
    </Card>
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
  const csv = () => downloadCsv(`مرتبات-${month}.csv`, toCsv([SHEET_HEAD, ...(rows ?? []).map((r) => sheetRow(r as unknown as PayRow, monthDays(month).length))]));
  const printUrl = (mode: 'slips' | 'sheet', id?: string) => `/payroll/print?month=${month}&mode=${mode}${id ? `&id=${id}` : ''}`;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {[cur, prevMonth(cur), prevMonth(prevMonth(cur))].map((m) => <button key={m} onClick={() => setMonth(m)} className={cx('rounded-full border px-3 py-1 text-sm font-semibold', m === month ? 'border-teal bg-teal-soft text-teal' : 'border-line')}>{monthLabel(m)}</button>)}
      </div>
      {rows && rows.length > 0 && (
        <Card className="flex flex-wrap items-center gap-2">
          <p className="me-auto text-sm font-semibold">طباعة وتحميل مرتبات {monthLabel(month)}</p>
          <Link to={printUrl('slips')}><Button size="sm"><Printer className="size-4" />ورق القبض (كل الموظفين)</Button></Link>
          <Link to={printUrl('sheet')}><Button size="sm" variant="secondary"><FileText className="size-4" />الكشف الكامل / PDF</Button></Link>
          <Button size="sm" variant="secondary" onClick={() => downloadXlsx(`كشف-مرتبات-${month}.xlsx`, `مرتبات ${month}`, [SHEET_HEAD, ...rows.map((r) => sheetRow(r as unknown as PayRow, monthDays(month).length))])}><FileSpreadsheet className="size-4" />Excel</Button>
          <Button size="sm" variant="ghost" onClick={csv}><Download className="size-4" />CSV</Button>
        </Card>
      )}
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
                <td className="whitespace-nowrap"><Button size="sm" variant="ghost" onClick={() => setEdit(r)}><Plus className="size-4" />تيبس/سلفة</Button>{r.hasRate && <Link to={printUrl('slips', r.employeeId)} className="ms-1 inline-flex items-center gap-1 text-xs font-semibold text-teal underline"><Printer className="size-3.5" />ورقة قبض</Link>}</td>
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
  const { can, employee, restaurant } = useAuth();
  const mgr = can('manager');
  const gm = employee?.accessRole === 'gm';
  const upload = gm && isSaadaRules(restaurant?.id);
  const [tab, setTab] = useState<'mine' | 'team' | 'upload'>(mgr ? 'team' : 'mine');
  return (
    <div className="space-y-5">
      <PageHeader title={mgr ? 'المرتبات' : 'فلوسي'} icon={<Wallet className="size-6" />} subtitle={mgr ? 'المرتب + حافز الـ KPI + الأجازات + التيبس والسلف — بيتحسب لوحده' : 'مرتبك المتوقع الشهر ده وإزاي تزوده'} />
      {mgr && (!gm || upload) && <Tabs tabs={[{ id: 'team' as const, label: 'الفريق' }, ...(upload ? [{ id: 'upload' as const, label: 'رفع ملف المرتبات' }] : []), ...(gm ? [] : [{ id: 'mine' as const, label: 'مرتبي' }])]} value={tab} onChange={setTab} />}
      {mgr && tab === 'upload' && upload ? <PayslipUpload /> : mgr && tab === 'team' ? <PaySheet /> : <MyPayView />}
    </div>
  );
}
