import { useCallback, useEffect, useState } from 'react';
import { Star, CheckCircle2 } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { useKpiOn } from '@/lib/hooks';
import { Alert, Badge, Button, Card, Empty, Input, PageHeader, Spinner, cx, useToast } from '@/components/ui';
import { localDate } from '@shared/dates';
import { addDays } from '@shared/srs';
import { RATING_CRITERIA, ratingPercent, type RatingKey } from '@shared/dailyRating';

type Scores = Partial<Record<RatingKey, number>>;
type Emp = { id: string; name: string; code: string; position: string; shiftId?: string | null; rated: { scores: Scores; percent: number; note: string; byName: string } | null };

const starsOf = (p: number) => Math.round((1 + (p / 100) * 4) * 10) / 10;

function Row({ e, date, onSaved }: { e: Emp; date: string; onSaved: () => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(!e.rated);
  const [s, setS] = useState<Scores>(e.rated?.scores ?? {});
  const [note, setNote] = useState(e.rated?.note ?? '');
  const [busy, setBusy] = useState(false);
  const pct = ratingPercent(s);
  const save = async () => {
    setBusy(true);
    try { await call('saveDailyRating', { employeeId: e.id, date, scores: s, note }); toast('ok', `اتسجل تقييم ${e.name}`); setOpen(false); onSaved(); }
    catch (err) { toast('error', errorMessage(err)); }
    setBusy(false);
  };
  return (
    <li className="py-3">
      <button type="button" className="flex w-full items-center justify-between gap-2 text-start" onClick={() => setOpen((o) => !o)}>
        <span><b>{e.name}</b> <span className="text-xs text-muted">{e.position} · {e.code}</span></span>
        {e.rated ? <Badge tone="ok"><CheckCircle2 className="size-3.5" /> ⭐ {starsOf(e.rated.percent)}</Badge> : <Badge tone="gold">لسه</Badge>}
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          {RATING_CRITERIA.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm">{c.ar}</span>
              <span className="flex gap-1" dir="ltr">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" aria-label={`${n}`} onClick={() => setS({ ...s, [c.id]: n })} className="p-0.5">
                    <Star className={cx('size-7', (s[c.id] ?? 0) >= n ? 'fill-gold text-gold' : 'text-line')} />
                  </button>
                ))}
              </span>
            </div>
          ))}
          <Input placeholder="ملاحظة للموظف (اختياري) — هتوصله إشعار" value={note} onChange={(ev) => setNote(ev.target.value)} />
          <Button loading={busy} disabled={pct === null} onClick={save} className="w-full">{pct === null ? 'قيّم كل النقط' : `سجّل التقييم (⭐ ${starsOf(pct)})`}</Button>
        </div>
      )}
    </li>
  );
}

/** The supervisor on the floor rates his waiters and captains every day; the month's average is their practical KPI. */
export default function DailyRating() {
  const [date, setDate] = useState(localDate());
  const [data, setData] = useState<{ date: string; employees: Emp[] } | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [shift, setShift] = useState<'' | 'morning' | 'night'>('');
  const load = useCallback(() => { call<{ date: string; employees: Emp[] }>('dailyRatingBoard', { date }).then(setData).catch((e) => setErr(errorMessage(e))); }, [date]);
  useEffect(() => { setData(null); load(); }, [load]);
  const list = (data?.employees ?? []).filter((e) => (!shift || e.shiftId === shift) && (!q.trim() || e.name.includes(q.trim()) || e.code.includes(q.trim())));
  const done = data?.employees.filter((e) => e.rated).length ?? 0;
  const kpiOn = useKpiOn();
  return (
    <div className="space-y-5">
      <PageHeader title="التقييم اليومي" icon={<Star className="size-6" />} subtitle={kpiOn ? 'قيّم الويترز والكباتن اللي شغالين معاك النهارده — متوسط الشهر بيدخل في الـKPI بتاعهم لوحده' : 'قيّم الويترز والكباتن اللي شغالين معاك النهارده — الموظف بيشوف تقييمه وملاحظتك، والمتوسط بيبان في ملفه'} />
      {err && <Alert tone="error">{err}</Alert>}
      <Card>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={date === localDate() ? 'primary' : 'secondary'} onClick={() => setDate(localDate())}>النهارده</Button>
          <Button size="sm" variant={date !== localDate() ? 'primary' : 'secondary'} onClick={() => setDate(addDays(localDate(), -1))}>امبارح (شيفت الليل)</Button>
          {data && <Badge tone="teal">اتقيّم {done} من {data.employees.length}</Badge>}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {([['', 'كل الصالة'], ['morning', 'الشيفت الصباحي'], ['night', 'الشيفت الليلي']] as const).map(([k, l]) => (
            <Button key={k} size="sm" variant={shift === k ? 'primary' : 'secondary'} onClick={() => setShift(k)}>{l}</Button>
          ))}
        </div>
        <Input className="mt-3" placeholder="دوّر بالاسم أو الكود" value={q} onChange={(e) => setQ(e.target.value)} />
        {!data ? <Spinner /> : !list.length ? <Empty title="مفيش ويترز أو كباتن" /> : (
          <ul className="mt-2 divide-y divide-line">{list.map((e) => <Row key={`${date}-${e.id}`} e={e} date={date} onSaved={load} />)}</ul>
        )}
      </Card>
    </div>
  );
}
