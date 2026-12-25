import { useCallback, useEffect, useMemo, useState } from 'react';
import { Gavel, Minus, Plus, Trash2, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Button, Card, Empty, Field, Input, PageHeader, Spinner, Tabs, cx, useToast } from '@/components/ui';
import { useMenu, useBillingPolicy } from '@/lib/hooks';
import { DEDUCTION_TYPES, DISCOUNT_CHOICES, orderBill, type DeductionType } from '@shared/deductions';
import { DEFAULT_BILLING_POLICY } from '@shared/billing';
import { usesBuiltInMenu } from '@/lib/tenantMenu';
import { useAuth } from '@/lib/auth';
import { fmtNum, monthLabel } from '@/lib/format';
import { PENALTY_DAYS, daysAr, penaltyAmount } from '@shared/pay';
import { SECTIONS, isSectionId, type SectionId } from '@shared/sections';

type Target = { id: string; name: string; code: string; position: string; base: number };
type Row = { id: string; employeeId: string; name: string; days: number; amount: number; reasonAr: string; byName: string; at: number };

type Tab = 'penalties' | 'deductions';
/** Penalties (in days) and deductions (a menu item or a fixed amount) — both come off فلوسي. */
export default function Penalties() {
  const [sp, setSp] = useSearchParams();
  const { can, employee } = useAuth();
  const ms = employee?.managesSection;
  const sectionMgr = !can('manager') && isSectionId(ms);
  const mgr = can('manager') || sectionMgr; // deductions: restaurant manager + GM, and a section manager on his section
  const tab: Tab = mgr && sp.get('tab') === 'deductions' ? 'deductions' : 'penalties';
  return (
    <div className="space-y-5">
      <PageHeader title={mgr ? 'الجزاءات والخصومات' : 'الجزاءات'} icon={<Gavel className="size-6" />} subtitle="اللي بتسجله بيتخصم من مرتب الموظف على طول، وبيوصله إشعار بالسبب" />
      {sectionMgr && <Alert tone="info">إنت مدير قسم {SECTIONS[ms as SectionId].ar}: بتشوف وتدي جزاء أو خصم لموظفين قسمك بس.</Alert>}
      {mgr && <Tabs<Tab> tabs={[{ id: 'penalties', label: 'جزاءات (بالأيام)' }, { id: 'deductions', label: 'خصومات (مبلغ / صنف من المنيو)' }]} value={tab} onChange={(t) => setSp(t === 'deductions' ? { tab: t } : {}, { replace: true })} />}
      {tab === 'penalties' ? <PenaltiesPanel /> : <DeductionsPanel />}
    </div>
  );
}

/** Search box → one employee. */
function EmployeePick({ emps, pick, setPick, showBase }: { emps: Target[]; pick: Target | null; setPick: (t: Target | null) => void; showBase?: boolean }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const t = q.trim();
    return emps.filter((e) => !t || e.name.includes(t) || e.code.includes(t)).slice(0, 30);
  }, [emps, q]);
  if (pick) return (
    <div className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2">
      <div><p className="font-bold">{pick.name}</p><p className="text-xs text-muted">{pick.position}{showBase ? ` · المرتب ${pick.base ? `${fmtNum(pick.base)} جنيه` : 'مش متسجل'}` : ` · ${pick.code}`}</p></div>
      <Button size="sm" variant="ghost" onClick={() => { setPick(null); setQ(''); }}>غيّر</Button>
    </div>
  );
  return (
    <Field label="الموظف">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="اكتب الاسم أو الكود" />
      {q.trim() && (
        <ul className="mt-2 max-h-64 divide-y divide-line overflow-auto rounded-xl border border-line">
          {list.map((e) => (
            <li key={e.id}><button onClick={() => setPick(e)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-start hover:bg-surface-2">
              <span className="font-semibold">{e.name}</span><span className="text-xs text-muted">{e.position} · {e.code}</span>
            </button></li>
          ))}
          {!list.length && <li className="px-3 py-2 text-sm text-muted">مفيش حد بالاسم ده</li>}
        </ul>
      )}
    </Field>
  );
}

function PenaltiesPanel() {
  const toast = useToast();
  const [emps, setEmps] = useState<Target[] | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [month, setMonth] = useState('');
  const [err, setErr] = useState('');
  const [pick, setPick] = useState<Target | null>(null);
  const [days, setDays] = useState<number>(1);
  const [custom, setCustom] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    call<{ rows: Row[]; month: string }>('listPenalties', {}).then((r) => { setRows(r.rows); setMonth(r.month); }).catch((e) => setErr(errorMessage(e)));
  }, []);
  useEffect(() => { call<{ employees: Target[] }>('penaltyTargets', {}).then((r) => setEmps(r.employees)).catch((e) => setErr(errorMessage(e))); load(); }, [load]);

  const n = custom ? Number(custom) : days;
  const amount = pick?.base ? penaltyAmount(pick.base, n || 0) : 0;

  const save = async () => {
    if (!pick) return;
    setBusy(true);
    try {
      const r = await call<{ amount: number }>('addPenalty', { employeeId: pick.id, days: n, reasonAr: reason });
      toast('ok', `اتسجل الجزاء: ${fmtNum(r.amount)} جنيه على ${pick.name}`);
      setPick(null); setReason(''); setCustom(''); setDays(1); load();
    } catch (e) { toast('error', errorMessage(e)); } finally { setBusy(false); }
  };
  const remove = async (r: Row) => {
    if (!confirm(`تشيل الجزاء عن ${r.name}؟ الـ ${fmtNum(r.amount)} جنيه هترجع لمرتبه.`)) return;
    try { await call('deletePayAdjustment', { id: r.id }); toast('ok', 'اتشال الجزاء ✅'); load(); } catch (e) { toast('error', errorMessage(e)); }
  };

  return (
    <div className="space-y-5">
      {err && <Alert tone="error">{err}</Alert>}
      <Card title="جزاء جديد">
        {!emps ? <Spinner /> : (
          <div className="space-y-4">
            <EmployeePick emps={emps} pick={pick} setPick={setPick} showBase />
            <Field label="مدة الجزاء">
              <div className="flex flex-wrap gap-2">
                {PENALTY_DAYS.map((d) => (
                  <button key={d} onClick={() => { setDays(d); setCustom(''); }} className={cx('rounded-full border px-4 py-1.5 text-sm font-bold', !custom && days === d ? 'border-crimson bg-crimson/10 text-crimson' : 'border-line')}>{daysAr(d)}</button>
                ))}
                <Input type="number" inputMode="decimal" min={0.25} max={30} step={0.25} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="عدد تاني" className="w-28" />
              </div>
            </Field>
            <Field label="السبب" hint="الموظف هيشوفه"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثلًا: تأخير متكرر / مخالفة تعليمات" /></Field>
            {pick && pick.base > 0 && n > 0 && (
              <Alert tone="warn">هيتخصم <b className="num">{fmtNum(amount)} جنيه</b> من مرتب {pick.name} ({daysAr(n)} × {fmtNum(Math.round(pick.base / 30))} جنيه في اليوم)</Alert>
            )}
            <Button onClick={save} loading={busy} disabled={!pick || !pick.base || !(n >= 0.25) || !reason.trim()}>سجّل الجزاء</Button>
          </div>
        )}
      </Card>
      <Card title={`جزاءات ${month ? monthLabel(month) : 'الشهر ده'}`}>
        {!rows ? <Spinner /> : !rows.length ? <Empty title="مفيش جزاءات الشهر ده" /> : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0"><p className="font-semibold">{r.name} — {daysAr(r.days)}</p><p className="text-xs text-muted">{r.reasonAr} · من {r.byName}</p></div>
                <div className="flex shrink-0 items-center gap-2"><span className="num font-bold text-crimson">−{fmtNum(r.amount)} ج</span>
                  <button onClick={() => remove(r)} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-crimson" aria-label="شيل الجزاء" title="شيل الجزاء"><Trash2 className="size-4" /></button></div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

type DRow = { id: string; employeeId: string; name: string; type: DeductionType; amount: number; reasonAr: string; byName: string; at: number };
type Line = { itemId: string; nameAr: string; price: number; qty: number };

function DeductionsPanel() {
  const toast = useToast();
  const { items: menu } = useMenu();
  const [emps, setEmps] = useState<Target[] | null>(null);
  const [rows, setRows] = useState<DRow[] | null>(null);
  const [month, setMonth] = useState('');
  const [err, setErr] = useState('');
  const [pick, setPick] = useState<Target | null>(null);
  const [type, setType] = useState<DeductionType>('menu_item');
  const [lines, setLines] = useState<Line[]>([]);
  const [discount, setDiscount] = useState<number>(0);
  const [mq, setMq] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    call<{ rows: DRow[]; month: string }>('listDeductions', {}).then((r) => { setRows(r.rows); setMonth(r.month); }).catch((e) => setErr(errorMessage(e)));
  }, []);
  useEffect(() => { call<{ employees: Target[] }>('penaltyTargets', {}).then((r) => setEmps(r.employees)).catch((e) => setErr(errorMessage(e))); load(); }, [load]);

  const found = useMemo(() => {
    const t = mq.trim();
    return t ? menu.filter((i) => i.nameAr.includes(t) || i.nameEn.toLowerCase().includes(t.toLowerCase())).slice(0, 20) : [];
  }, [menu, mq]);
  const addItem = (i: { id: string; nameAr: string; effectivePrice: number }) => {
    setLines((ls) => ls.some((l) => l.itemId === i.id) ? ls.map((l) => l.itemId === i.id ? { ...l, qty: Math.min(50, l.qty + 1) } : l) : [...ls, { itemId: i.id, nameAr: i.nameAr, price: i.effectivePrice, qty: 1 }]);
    setMq('');
  };
  const setQty = (id: string, d: number) => setLines((ls) => ls.map((l) => l.itemId === id ? { ...l, qty: Math.max(0, Math.min(50, l.qty + d)) } : l).filter((l) => l.qty > 0));
  const billing = useBillingPolicy();
  const rates = usesBuiltInMenu() ? DEFAULT_BILLING_POLICY : billing;
  const bill = orderBill(lines, discount, rates);
  const total = type === 'menu_item' ? bill.total : Math.round(Number(amount) || 0);
  const ready = !!pick && total >= 1 && (type === 'menu_item' ? lines.length > 0 : true) && (type !== 'other' || !!note.trim());

  const save = async () => {
    if (!pick) return;
    setBusy(true);
    try {
      const r = await call<{ amount: number }>('addDeduction', { employeeId: pick.id, type, items: type === 'menu_item' ? lines.map((l) => ({ itemId: l.itemId, qty: l.qty })) : undefined, discount, amount: type === 'menu_item' ? undefined : total, note });
      toast('ok', `اتسجل الخصم: ${fmtNum(r.amount)} جنيه على ${pick.name}`);
      setPick(null); setLines([]); setAmount(''); setNote(''); setDiscount(0); load();
    } catch (e) { toast('error', errorMessage(e)); } finally { setBusy(false); }
  };
  const remove = async (r: DRow) => {
    if (!confirm(`تشيل الخصم عن ${r.name}؟ الـ ${fmtNum(r.amount)} جنيه هترجع لمرتبه.`)) return;
    try { await call('deletePayAdjustment', { id: r.id }); toast('ok', 'اتشال الخصم ✅'); load(); } catch (e) { toast('error', errorMessage(e)); }
  };

  return (
    <div className="space-y-5">
      {err && <Alert tone="error">{err}</Alert>}
      <Card title="خصم جديد">
        {!emps ? <Spinner /> : (
          <div className="space-y-4">
            <EmployeePick emps={emps} pick={pick} setPick={setPick} />
            <Field label="نوع الخصم" hint={DEDUCTION_TYPES[type].hint}>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(DEDUCTION_TYPES) as DeductionType[]).map((t) => (
                  <button key={t} onClick={() => setType(t)} className={cx('rounded-full border px-4 py-1.5 text-sm font-bold', type === t ? 'border-crimson bg-crimson/10 text-crimson' : 'border-line')}>{DEDUCTION_TYPES[t].ar}</button>
                ))}
              </div>
            </Field>
            {type === 'menu_item' ? (
              <>
                <Field label="الصنف">
                  <Input value={mq} onChange={(e) => setMq(e.target.value)} placeholder="اكتب اسم الصنف من المنيو" />
                  {mq.trim() && (
                    <ul className="mt-2 max-h-64 divide-y divide-line overflow-auto rounded-xl border border-line">
                      {found.map((i) => (
                        <li key={i.id}><button onClick={() => addItem(i)} disabled={!(i.effectivePrice > 0)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-start hover:bg-surface-2 disabled:hover:bg-transparent">
                          <span className="font-semibold">{i.nameAr}</span><span className="num text-xs text-muted">{i.effectivePrice > 0 ? `${fmtNum(i.effectivePrice)} ج` : `من غير سعر في المنيو: سجّله من «${DEDUCTION_TYPES.other.ar}» بالمبلغ`}</span>
                        </button></li>
                      ))}
                      {!found.length && <li className="px-3 py-2 text-sm text-muted">مفيش صنف بالاسم ده</li>}
                    </ul>
                  )}
                </Field>
                {!!lines.length && (
                  <ul className="divide-y divide-line rounded-xl border border-line">
                    {lines.map((l) => (
                      <li key={l.itemId} className="flex items-center justify-between gap-2 px-3 py-2">
                        <div className="min-w-0"><p className="font-semibold">{l.nameAr}</p><p className="num text-xs text-muted">{fmtNum(l.price)} ج × {l.qty} = {fmtNum(l.price * l.qty)} ج</p></div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button onClick={() => setQty(l.itemId, -1)} className="rounded-lg border border-line p-1" aria-label="أقل"><Minus className="size-4" /></button>
                          <span className="num w-6 text-center font-bold">{l.qty}</span>
                          <button onClick={() => setQty(l.itemId, 1)} className="rounded-lg border border-line p-1" aria-label="أكتر"><Plus className="size-4" /></button>
                          <button onClick={() => setQty(l.itemId, -99)} className="rounded-lg p-1 text-muted hover:text-crimson" aria-label="شيل الصنف"><X className="size-4" /></button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <Field label="خصم للموظف على الأوردر">
                  <div className="flex flex-wrap gap-2">
                    {DISCOUNT_CHOICES.map((d) => (
                      <button key={d} onClick={() => setDiscount(d)} className={cx('rounded-full border px-4 py-1.5 text-sm font-bold', discount === d ? 'border-teal bg-teal/10 text-teal' : 'border-line')}>{d ? `${d}٪` : 'من غير خصم'}</button>
                    ))}
                  </div>
                </Field>
                {!!lines.length && (
                  <div className="space-y-1 rounded-xl bg-surface-2 p-3 text-sm">
                    <p className="flex justify-between"><span>الأصناف</span><span className="num">{fmtNum(bill.subtotal)} ج</span></p>
                    {discount > 0 && <p className="flex justify-between text-teal"><span>خصم {discount}٪</span><span className="num">−{fmtNum(bill.discount)} ج</span></p>}
                    {rates.serviceRatePercent > 0 && <p className="flex justify-between text-muted"><span>خدمة {rates.serviceRatePercent}٪</span><span className="num">+{fmtNum(bill.service)} ج</span></p>}
                    {rates.taxRatePercent > 0 && <p className="flex justify-between text-muted"><span>ضريبة {rates.taxRatePercent}٪</span><span className="num">+{fmtNum(bill.tax)} ج</span></p>}
                    <p className="flex justify-between border-t border-line pt-1 font-bold"><span>على الموظف</span><span className="num">{fmtNum(bill.total)} ج</span></p>
                  </div>
                )}
              </>
            ) : (
              <Field label="المبلغ (جنيه)"><Input type="number" inputMode="numeric" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="مثلًا 150" className="w-40" /></Field>
            )}
            <Field label={type === 'other' ? 'السبب' : 'ملاحظة (اختياري)'} hint="الموظف هيشوفها"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={type === 'menu_item' ? 'مثلًا: وقع من الصينية / اتعمل غلط' : 'اكتب التفاصيل'} /></Field>
            {pick && total >= 1 && <Alert tone="warn">هيتخصم <b className="num">{fmtNum(total)} جنيه</b> من مرتب {pick.name}</Alert>}
            <Button onClick={save} loading={busy} disabled={!ready}>سجّل الخصم</Button>
          </div>
        )}
      </Card>
      <Card title={`خصومات ${month ? monthLabel(month) : 'الشهر ده'}`}>
        {!rows ? <Spinner /> : !rows.length ? <Empty title="مفيش خصومات الشهر ده" /> : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0"><p className="font-semibold">{r.name}</p><p className="text-xs text-muted">{r.reasonAr} · من {r.byName}</p></div>
                <div className="flex shrink-0 items-center gap-2"><span className="num font-bold text-crimson">−{fmtNum(r.amount)} ج</span>
                  <button onClick={() => remove(r)} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-crimson" aria-label="شيل الخصم" title="شيل الخصم"><Trash2 className="size-4" /></button></div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
