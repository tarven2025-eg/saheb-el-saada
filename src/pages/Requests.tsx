import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Check, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Empty, Field, Input, PageHeader, Select, Spinner, Tabs, useToast } from '@/components/ui';
import { localDate } from '@shared/dates';
import { addDays } from '@shared/srs';
import { REQUEST_STATUS, REQUEST_TYPES, type RequestAction, type StaffRequest, type StaffRequestType } from '@shared/requests';

type Req = StaffRequest & { id: string };
type Data = {
  mine: Req[]; toMe: Req[]; manage: Req[];
  colleagues: { id: string; name: string; position: string; shift: string; hasAccount?: boolean }[];
  myShift: { nameAr: string; start: string; end: string } | null;
  offAllowance: number; approvedOffThisMonth: number;
};

const dayLabel = (d: string) => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${d}T12:00:00`));
const toneOf = { warn: 'gold', ok: 'ok', bad: 'crimson', muted: 'neutral' } as const;

function ReqCard({ r, actions, who }: { r: Req; actions?: React.ReactNode; who?: boolean }) {
  const st = REQUEST_STATUS[r.status];
  return (
    <div className="rounded-xl border border-line p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-lg">{REQUEST_TYPES[r.type].icon}</span>
        <p className="font-bold">{REQUEST_TYPES[r.type].ar}{who ? ` — ${r.employeeName}` : ''}</p>
        <Badge tone={toneOf[st.tone]} className="ms-auto">{st.ar}</Badge>
      </div>
      <p className="mt-1 text-sm">{dayLabel(r.date)}{r.type === 'swap' && <> · مع <b>{r.withName}</b>{r.returnDate ? ` ويرجعلك يوم ${dayLabel(r.returnDate)}` : ''}</>}</p>
      {r.note && <p className="text-xs text-muted">«{r.note}»</p>}
      {r.decidedByName && <p className="text-xs text-muted">{r.status === 'approved' ? 'وافق' : 'رفض'}: {r.decidedByName}{r.decisionNote ? ` — ${r.decisionNote}` : ''}</p>}
      {actions && <div className="mt-2 flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export default function Requests() {
  const { can } = useAuth();
  const toast = useToast();
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState<'mine' | 'manage'>('mine');
  const [type, setType] = useState<StaffRequestType>('off_day');
  const [date, setDate] = useState(addDays(localDate(), 1));
  const [withId, setWithId] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => call<Data>('listStaffRequests').then((x) => { setD(x); setErr(''); }).catch((e) => setErr(errorMessage(e))), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (d?.manage.length && can('supervisor')) setTab('manage'); }, [d?.manage.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (id: string, action: RequestAction) => {
    try { await call('respondStaffRequest', { id, action }); toast('ok', 'تمام ✅'); load(); } catch (e) { toast('error', errorMessage(e)); }
  };
  const send = async () => {
    setBusy(true);
    try {
      await call('createStaffRequest', { type, date, withEmployeeId: type === 'swap' ? withId : undefined, returnDate: type === 'swap' ? returnDate : undefined, note });
      toast('ok', type === 'swap' ? 'اتبعت لزميلك ✅' : 'اتبعت للمدير ✅');
      setNote(''); setWithId(''); setReturnDate(''); load();
    } catch (e) { toast('error', errorMessage(e)); } finally { setBusy(false); }
  };
  const today = localDate();
  const over = d && type === 'off_day' && d.approvedOffThisMonth >= d.offAllowance;

  return (
    <div className="space-y-5">
      <PageHeader title="الشيفتات والطلبات" icon={<CalendarClock className="size-6" />} subtitle="اطلب أجازة أو بدّل شيفتك مع زميل — من غير ما تدوّر على المدير" />
      {err && <Alert tone="error">{err}</Alert>}
      {!d && !err && <Spinner />}
      {d && (
        <>
          {can('supervisor') && <Tabs tabs={[{ id: 'mine', label: 'طلباتي' }, { id: 'manage', label: 'محتاج موافقتك', count: d.manage.length }]} value={tab} onChange={setTab} />}
          {tab === 'manage' ? (
            <Card title="طلبات مستنية ردك">
              {d.manage.length ? <div className="space-y-2">{d.manage.map((r) => (
                <ReqCard key={r.id} r={r} who actions={<>
                  {r.status === 'pending' && <Button size="sm" onClick={() => act(r.id, 'approve')}><Check className="size-4" />موافق</Button>}
                  <Button size="sm" variant="secondary" onClick={() => act(r.id, 'reject')}><X className="size-4" />رفض</Button>
                </>} />
              ))}</div> : <Empty title="مفيش طلبات مستنية 👌" />}
            </Card>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Card><p className="text-xs text-muted">شيفتك</p><p className="text-lg font-bold">{d.myShift ? d.myShift.nameAr : 'مش متحدد'}</p>{d.myShift && <p className="num text-sm text-muted">{d.myShift.start} ← {d.myShift.end}</p>}</Card>
                <Card><p className="text-xs text-muted">أجازاتك المتوافق عليها الشهر ده</p><p className="text-lg font-bold num">{d.approvedOffThisMonth} من {d.offAllowance}</p><p className="text-xs text-muted">اللي مش هتاخده بيتحسبلك في المرتب</p></Card>
              </div>
              {!!d.toMe.filter((r) => r.status === 'waiting_peer').length && (
                <Card title="زمايلك طالبين منك 🔁">
                  <div className="space-y-2">{d.toMe.filter((r) => r.status === 'waiting_peer').map((r) => (
                    <ReqCard key={r.id} r={r} who actions={<>
                      <Button size="sm" onClick={() => act(r.id, 'peer_accept')}><Check className="size-4" />موافق أغطّي</Button>
                      <Button size="sm" variant="secondary" onClick={() => act(r.id, 'peer_decline')}>مش هقدر</Button>
                    </>} />
                  ))}</div>
                </Card>
              )}
              <Card title="طلب جديد">
                <div className="mb-3 flex gap-2">
                  {(Object.keys(REQUEST_TYPES) as StaffRequestType[]).map((t) => <button key={t} onClick={() => setType(t)} className={`flex-1 rounded-xl border px-3 py-2 font-semibold ${type === t ? 'border-teal bg-teal-soft text-teal' : 'border-line'}`}>{REQUEST_TYPES[t].icon} {REQUEST_TYPES[t].ar}</button>)}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={type === 'swap' ? 'اليوم اللي عاوز حد يغطيه' : 'يوم الأجازة'}><Input type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
                  {type === 'swap' && (
                    <>
                      <Field label="الزميل"><Select value={withId} onChange={(e) => setWithId(e.target.value)}><option value="">اختار…</option>{d.colleagues.map((c) => <option key={c.id} value={c.id}>{c.name}{c.position ? ` — ${c.position}` : ''}{c.shift ? ` (${c.shift})` : ''}</option>)}</Select></Field>
                      {(() => { const p = d.colleagues.find((c) => c.id === withId); return p && !p.hasAccount ? <p className="-mt-2 text-xs text-muted">{p.name} لسه معملش حساب على الموقع، فالطلب هيروح للمشرف على طول وهو يتأكد منه.</p> : null; })()}
                      <Field label="هتغطيله يوم (اختياري)"><Input type="date" min={today} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} /></Field>
                    </>
                  )}
                  <Field label="ملاحظة (اختياري)"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلًا: عندي مشوار ضروري" /></Field>
                </div>
                {over && <div className="mt-3"><Alert tone="warn">إنت خدت أجازاتك كلها الشهر ده ({d.offAllowance} أيام). تقدر تطلب، بس الموافقة ترجع للمدير.</Alert></div>}
                <Button className="mt-3" loading={busy} onClick={send} disabled={!date || (type === 'swap' && !withId)}>ابعت الطلب</Button>
              </Card>
              <Card title="طلباتي">
                {d.mine.length ? <div className="space-y-2">{d.mine.map((r) => (
                  <ReqCard key={r.id} r={r} actions={['waiting_peer', 'pending'].includes(r.status) ? <Button size="sm" variant="ghost" onClick={() => act(r.id, 'cancel')}>إلغاء الطلب</Button> : undefined} />
                ))}</div> : <Empty title="مفيش طلبات لسه" />}
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
