import { useCallback, useEffect, useMemo, useState } from 'react';
import { Gavel, Trash2 } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Button, Card, Empty, Field, Input, PageHeader, Spinner, cx, useToast } from '@/components/ui';
import { fmtNum, monthLabel } from '@/lib/format';
import { PENALTY_DAYS, daysAr, penaltyAmount } from '@shared/pay';

type Target = { id: string; name: string; code: string; position: string; base: number };
type Row = { id: string; employeeId: string; name: string; days: number; amount: number; reasonAr: string; byName: string; at: number };

/** Managers / GM: give a penalty in days; the amount is worked out from the salary and comes off فلوسي. */
export default function Penalties() {
  const toast = useToast();
  const [emps, setEmps] = useState<Target[] | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [month, setMonth] = useState('');
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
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
  const list = useMemo(() => {
    const t = q.trim();
    return (emps ?? []).filter((e) => !t || e.name.includes(t) || e.code.includes(t)).slice(0, 30);
  }, [emps, q]);

  const save = async () => {
    if (!pick) return;
    setBusy(true);
    try {
      const r = await call<{ amount: number }>('addPenalty', { employeeId: pick.id, days: n, reasonAr: reason });
      toast('ok', `اتسجل الجزاء: ${fmtNum(r.amount)} جنيه على ${pick.name}`);
      setPick(null); setReason(''); setCustom(''); setDays(1); setQ(''); load();
    } catch (e) { toast('error', errorMessage(e)); } finally { setBusy(false); }
  };
  const remove = async (r: Row) => {
    if (!confirm(`تشيل الجزاء عن ${r.name}؟ الـ ${fmtNum(r.amount)} جنيه هترجع لمرتبه.`)) return;
    try { await call('deletePayAdjustment', { id: r.id }); toast('ok', 'اتشال الجزاء ✅'); load(); } catch (e) { toast('error', errorMessage(e)); }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="الجزاءات" icon={<Gavel className="size-6" />} subtitle="اختار الموظف ومدة الجزاء — المبلغ بيتحسب لوحده ويتخصم من مرتبه، والموظف بيوصله إشعار" />
      {err && <Alert tone="error">{err}</Alert>}
      <Card title="جزاء جديد">
        {!emps ? <Spinner /> : (
          <div className="space-y-4">
            {!pick ? (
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
            ) : (
              <div className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2">
                <div><p className="font-bold">{pick.name}</p><p className="text-xs text-muted">{pick.position} · المرتب {pick.base ? `${fmtNum(pick.base)} جنيه` : 'مش متسجل'}</p></div>
                <Button size="sm" variant="ghost" onClick={() => setPick(null)}>غيّر</Button>
              </div>
            )}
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
