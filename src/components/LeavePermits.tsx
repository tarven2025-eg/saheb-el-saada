import { useCallback, useEffect, useState } from 'react';
import { CalendarOff, X } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Field, Input, Select, Spinner, useToast } from '@/components/ui';
import { localDate } from '@shared/dates';
import { LEAVE_MAX_DAYS, LEAVE_REASONS, leaveDays, leaveLabel, type LeavePermit, type LeaveReason } from '@shared/leaves';

type Data = { leaves: (LeavePermit & { id: string; canCancel?: boolean })[]; employees: { id: string; name: string; code: string; section: string | null }[]; all: boolean; section: string | null };

/** إذن غياب لفترة: the section manager (his people) or management marks days ahead, e.g. exams. */
export function LeavePermits({ section }: { section?: string }) {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState('');
  const t = localDate();
  const [f, setF] = useState<{ employeeId: string; from: string; to: string; reason: LeaveReason; note: string }>({ employeeId: '', from: t, to: t, reason: 'exams', note: '' });
  const load = useCallback(() => { call<Data>('listLeaves', {}).then(setData).catch((e) => setErr(errorMessage(e))); }, []);
  useEffect(load, [load]);

  const inSec = <T extends { section: string | null }>(x: T) => !data?.all || !section || x.section === section;
  const emps = (data?.employees ?? []).filter(inSec);
  const leaves = (data?.leaves ?? []).filter(inSec);
  const active = leaves.filter((p) => p.status === 'active');
  const past = leaves.filter((p) => p.status !== 'active').slice(0, 10);
  const n = f.from && f.to && f.to >= f.from ? leaveDays(f.from, f.to) : 0;

  const grant = async () => {
    setBusy('grant');
    try {
      const r = await call<{ id: string; marked: number }>('grantLeave', f);
      toast('ok', `اتسجل الإذن (${n} يوم)${r.marked ? ` — ${r.marked} يوم غياب اتعدّلوا لغياب بإذن` : ''}`);
      setOpen(false); setF({ ...f, employeeId: '', note: '' }); load();
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy('');
  };
  const cancel = async (p: LeavePermit & { id: string }) => {
    if (!confirm(`إلغاء إذن ${p.employeeName} (${p.from} → ${p.to})؟ أي غياب في الأيام دي هيرجع يتحسب عادي.`)) return;
    setBusy(p.id);
    try { await call('cancelLeave', { id: p.id }); toast('ok', 'الإذن اتلغى'); load(); }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy('');
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 font-bold"><CalendarOff className="size-4 text-teal" /> إذن غياب لفترة</p>
        {data && emps.length > 0 && <Button size="sm" variant={open ? 'secondary' : 'primary'} onClick={() => setOpen((o) => !o)}>{open ? 'إقفل' : '+ إذن جديد'}</Button>}
      </div>
      <p className="mt-1 text-xs text-muted">موظف عنده امتحانات أو ظرف؟ سجّله إذن قبلها. أيام الغياب في الفترة دي بتاخد من رصيد أجازاته الشهرية الأول، والباقي «غياب بإذن» (خصم يوم) — مش جزاء 3 أيام.</p>
      {err && <div className="mt-2"><Alert tone="error">{err}</Alert></div>}
      {!data && !err && <Spinner />}
      {open && data && (
        <div className="mt-3 grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-2">
          <Field label="الموظف" className="sm:col-span-2">
            <Select value={f.employeeId} onChange={(e) => setF({ ...f, employeeId: e.target.value })}>
              <option value="">اختار…</option>
              {emps.map((e) => <option key={e.id} value={e.id}>{e.name} · {e.code}</option>)}
            </Select>
          </Field>
          <Field label="من"><Input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value, to: f.to < e.target.value ? e.target.value : f.to })} /></Field>
          <Field label="لحد"><Input type="date" value={f.to} min={f.from} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
          <div className="sm:col-span-2">
            <p className="mb-1 text-sm font-semibold">السبب</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(LEAVE_REASONS) as LeaveReason[]).map((k) => (
                <Button key={k} size="sm" variant={f.reason === k ? 'primary' : 'secondary'} onClick={() => setF({ ...f, reason: k })}>{LEAVE_REASONS[k].icon} {LEAVE_REASONS[k].ar}</Button>
              ))}
            </div>
          </div>
          <Field label={f.reason === 'other' ? 'اكتب السبب' : 'ملاحظة (اختياري)'} className="sm:col-span-2"><Input value={f.note} maxLength={200} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          <Button className="sm:col-span-2" loading={busy === 'grant'} disabled={!f.employeeId || !n || n > LEAVE_MAX_DAYS || (f.reason === 'other' && !f.note.trim())} onClick={grant}>
            {n > LEAVE_MAX_DAYS ? `أقصى مدة ${LEAVE_MAX_DAYS} يوم` : `سجّل الإذن${n ? ` (${n} يوم)` : ''}`}
          </Button>
        </div>
      )}
      {data && (
        <ul className="mt-3 divide-y divide-line">
          {!active.length && <li className="py-2 text-sm text-muted">مفيش أذونات شغالة دلوقتي.</li>}
          {[...active, ...past].map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span>
                <b>{p.employeeName}</b> <span className="num text-xs text-muted">{p.from} → {p.to} ({leaveDays(p.from, p.to)} يوم)</span>
                <span className="block text-xs text-muted">{LEAVE_REASONS[p.reason]?.icon} {leaveLabel(p)} · سجّله {p.byName}{p.status !== 'active' && p.cancelledByName ? ` · لغاه ${p.cancelledByName}` : ''}</span>
              </span>
              {p.status !== 'active' ? <Badge>اتلغى</Badge>
                : p.canCancel ? <Button size="sm" variant="ghost" loading={busy === p.id} onClick={() => cancel(p)}><X className="size-4" /> إلغاء</Button>
                : <Badge tone="teal">شغال</Badge>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
