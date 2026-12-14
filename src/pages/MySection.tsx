import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Users, CheckCircle2, Gavel, Search, CalendarDays, HandCoins, Star, ListChecks } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Empty, Input, PageHeader, Select, Spinner, useToast } from '@/components/ui';
import { StarScores, starsOf } from '@/components/StarScores';
import { localDate } from '@shared/dates';
import { addDays } from '@shared/srs';
import { SECTION_RATING_CRITERIA, UPLOAD_SECTIONS, managerDuties, isSectionId, scorePercent, type SectionId } from '@shared/sections';

type Rated = { scores: Record<string, number>; percent: number; note: string; byName: string } | null;
type Member = { id: string; name: string; code: string; position: string; steward: boolean; isManager: boolean; canAct: boolean; current: Rated; count: number; avg: number | null };
type Board = {
  section: string; date: string; month: string; all: boolean; track: 'standard' | 'section' | 'shisha';
  sections: { id: string; ar: string }[]; managers: { id: string; name: string; linked: boolean }[];
  members: Member[]; inspections: { id: string; date: string; percent: number; issues: string; byName: string }[];
};

const TRACK_AR = {
  section: 'التقييم هنا: 50% حضور والتزام (من البصمة) + 20% تقييمك + 30% تشييك مفاجئ من الإدارة على القسم كله.',
  shisha: 'التقييم هنا: 40% حضور والتزام (من البصمة) + 60% تقييمك.',
  standard: 'القسم ده بيتقيّم بالنظام العادي (تدريب + تقييم عملي + حضور).',
};

function RateRow({ m, date, onSaved, standard }: { m: Member; date: string; onSaved: () => void; standard?: boolean }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [s, setS] = useState<Record<string, number>>(m.current?.scores ?? {});
  const [note, setNote] = useState(m.current?.note ?? '');
  const [busy, setBusy] = useState(false);
  const pct = scorePercent(SECTION_RATING_CRITERIA, s);
  const save = async () => {
    setBusy(true);
    try { await call('saveSectionRating', { employeeId: m.id, date, scores: s, note }); toast('ok', `اتسجل تقييم ${m.name}`); setOpen(false); onSaved(); }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  };
  return (
    <li className="py-3">
      <button type="button" className="flex w-full items-center justify-between gap-2 text-start" onClick={() => m.canAct && setOpen((o) => !o)}>
        <span>
          <b>{m.name}</b> <span className="text-xs text-muted">{m.position} · {m.code}</span>
          <span className="mt-0.5 block text-xs text-muted">
            {m.isManager ? 'مدير قسم — تقييمه من الإدارة' : standard ? 'بيتقيّم بالنظام العادي (تدريب + تقييم يومي + حضور)' : m.steward ? `تقييم يومي · اتقيّم ${m.count} مرة الشهر ده${m.avg != null ? ` · المتوسط ⭐ ${starsOf(m.avg)}` : ''}` : 'تقييم مرة في الشهر'}
          </span>
        </span>
        {m.isManager ? <Badge>مدير</Badge> : standard ? null : m.current ? <Badge tone="ok"><CheckCircle2 className="size-3.5" /> ⭐ {starsOf(m.current.percent)}</Badge> : <Badge tone="gold">{m.steward ? 'لسه النهارده' : 'لسه الشهر ده'}</Badge>}
      </button>
      {open && m.canAct && (
        <div className="mt-3 space-y-2">
          <StarScores criteria={SECTION_RATING_CRITERIA} scores={s} onChange={setS} />
          <Input placeholder="ملاحظة للموظف (اختياري) — هتوصله إشعار" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button loading={busy} disabled={pct === null} onClick={save} className="w-full">{pct === null ? 'قيّم كل النقط' : `سجّل التقييم (⭐ ${starsOf(pct)})`}</Button>
        </div>
      )}
    </li>
  );
}

/** The section manager's page: his people only — daily rating for stewards, a monthly rating for the rest. */
export default function MySection() {
  const [date, setDate] = useState(localDate());
  const [sp] = useSearchParams();
  const [section, setSection] = useState<string>(sp.get('s') ?? '');
  const [data, setData] = useState<Board | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const load = useCallback(() => {
    setErr('');
    call<Board>('sectionBoard', { date, section: section || undefined }).then(setData).catch((e) => setErr(errorMessage(e)));
  }, [date, section]);
  useEffect(() => { setData(null); load(); }, [load]);
  const list = (data?.members ?? []).filter((m) => !q.trim() || m.name.includes(q.trim()) || m.code.includes(q.trim()));
  const ratable = (data?.members ?? []).filter((m) => m.canAct && !m.isManager);
  const done = ratable.filter((m) => m.current).length;
  const t = localDate();
  return (
    <div className="space-y-5">
      <PageHeader title={data ? `قسم ${data.sections.find((x) => x.id === data.section)?.ar ?? ''}` : 'قسمي'} icon={<Users className="size-6" />} subtitle="فريقك بس: قيّمهم، وادّي جزاء أو خصم لقسمك من صفحة الجزاءات" />
      {err && <Alert tone="error">{err}</Alert>}
      {!data && !err ? <Spinner /> : data && (
        <>
          <Alert tone="info">{TRACK_AR[data.track]}{data.track !== 'standard' && ' الاستيورد بيتقيّم كل يوم، والباقي مرة في الشهر.'}</Alert>
          {isSectionId(data.section) && (
            <Card>
              <p className="flex items-center gap-1.5 font-bold"><ListChecks className="size-4 text-teal" /> مدير القسم مسؤول عن:</p>
              <ul className="mt-2 space-y-1.5 text-sm">{managerDuties(data.section).map((d, i) => <li key={i}>• {d}</li>)}</ul>
            </Card>
          )}
          <Card>
            <div className="flex flex-wrap items-center gap-2">
              {data.all && (
                <Select value={data.section} onChange={(e) => setSection(e.target.value)} className="w-auto">
                  {data.sections.map((s) => <option key={s.id} value={s.id}>{s.ar}</option>)}
                </Select>
              )}
              <Button size="sm" variant={date === t ? 'primary' : 'secondary'} onClick={() => setDate(t)}>النهارده</Button>
              <Button size="sm" variant={date !== t ? 'primary' : 'secondary'} onClick={() => setDate(addDays(t, -1))}>امبارح (شيفت الليل)</Button>
              {data.track !== 'standard' && <Badge tone="teal">اتقيّم {done} من {ratable.length}</Badge>}
              {data.track === 'standard' && data.section === 'floor' && <Link to="/daily-rating"><Button size="sm"><Star className="size-4" /> التقييم اليومي للويترز والكباتن</Button></Link>}
              <Link to="/penalties" className="ms-auto"><Button size="sm" variant="secondary"><Gavel className="size-4" /> جزاء / خصم</Button></Link>
              {UPLOAD_SECTIONS.includes(data.section as SectionId) && <>
                <Link to={`/off-schedule?s=${data.section}`}><Button size="sm" variant="secondary"><CalendarDays className="size-4" /> جدول الإجازات</Button></Link>
                <Link to={`/advances?s=${data.section}`}><Button size="sm" variant="secondary"><HandCoins className="size-4" /> السلف</Button></Link>
              </>}
            </div>
            {data.managers.length > 0 && <p className="mt-2 text-xs text-muted">مديرين القسم: {data.managers.map((m) => m.name).join('، ')}</p>}
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input className="ps-9" placeholder="دوّر بالاسم أو الكود" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            {!list.length ? <Empty title="مفيش موظفين في القسم ده لسه" /> : (
              <ul className="mt-2 divide-y divide-line">{list.map((m) => <RateRow key={`${date}-${data.section}-${m.id}`} m={m} date={date} onSaved={load} standard={data.track === 'standard'} />)}</ul>
            )}
          </Card>
          {data.track === 'section' && <Card>
            <h3 className="font-bold">التشييك المفاجئ على القسم الشهر ده</h3>
            <p className="mt-1 text-xs text-muted">الإدارة بتشيّك من غير ميعاد، والدرجة بتنزل على القسم كله — حافظ على قسمك نضيف ومظبوط كل يوم.</p>
            {!data.inspections.length ? <p className="mt-3 text-sm text-muted">لسه مفيش تشييك الشهر ده.</p> : (
              <ul className="mt-2 divide-y divide-line">
                {data.inspections.map((i) => (
                  <li key={i.id} className="py-2 text-sm">
                    <div className="flex items-center justify-between gap-2"><span className="num">{i.date}</span><Badge tone={i.percent >= 80 ? 'ok' : i.percent >= 60 ? 'gold' : 'crimson'}>{i.percent}%</Badge></div>
                    {i.issues && <p className="mt-1 text-muted">الملاحظات: {i.issues}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>}
        </>
      )}
    </div>
  );
}
