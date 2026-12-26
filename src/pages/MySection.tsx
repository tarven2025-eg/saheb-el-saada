import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Users, CheckCircle2, Gavel, Search, CalendarDays, Star, ListChecks, CalendarCheck, Pencil, UserCog } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Empty, Field, Input, Modal, PageHeader, Select, Spinner, useToast } from '@/components/ui';
import { StarScores, starsOf } from '@/components/StarScores';
import { LeavePermits } from '@/components/LeavePermits';
import { localDate, monthKey } from '@shared/dates';
import { monthLabel } from '@/lib/format';
import { dayLabel, EditDay, type Day } from './Attendance';
import { addDays } from '@shared/srs';
import { SECTION_RATING_CRITERIA, UPLOAD_SECTIONS, managerDuties, isSectionId, scorePercent, type SectionId } from '@shared/sections';

type Rated = { scores: Record<string, number>; percent: number; note: string; byName: string } | null;
type Member = { id: string; name: string; code: string; position: string; positionId: string | null; canFixJob: boolean; steward: boolean; isManager: boolean; canAct: boolean; current: Rated; count: number; avg: number | null };
type Board = {
  section: string; date: string; month: string; all: boolean; track: 'standard' | 'section' | 'shisha';
  sections: { id: string; ar: string }[]; managers: { id: string; name: string; linked: boolean }[];
  jobs: { id: string; ar: string }[]; members: Member[]; inspections: { id: string; date: string; percent: number; issues: string; byName: string }[];
};

const TRACK_AR = {
  section: 'التقييم هنا: 50% حضور والتزام (من البصمة) + 20% تقييمك + 30% تشييك مفاجئ من الإدارة على القسم كله.',
  shisha: 'التقييم هنا: 40% حضور والتزام (من البصمة) + 60% تقييمك.',
  standard: 'القسم ده بيتقيّم بالنظام العادي (تدريب + تقييم عملي + حضور).',
};

/** Somebody written under the wrong job (a waiter entered as a captain): pick the right one. Not a promotion. */
function FixJob({ m, jobs, onClose, onSaved }: { m: Member; jobs: Board['jobs']; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await call('correctPosition', { employeeId: m.id, positionId: to, note }); toast('ok', `وظيفة ${m.name} بقت «${jobs.find((j) => j.id === to)?.ar}» ✅`); onSaved(); onClose(); }
    catch (e) { toast('error', errorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={`صحّح وظيفة ${m.name}`} footer={<Button loading={busy} disabled={!to} onClick={save}>صحّح الوظيفة</Button>}>
      <div className="space-y-3">
        <p className="text-sm">مكتوب على الموقع: <b>{m.position || 'من غير وظيفة'}</b></p>
        <Field label="وظيفته الصح"><Select value={to} onChange={(e) => setTo(e.target.value)}><option value="">اختار…</option>{jobs.filter((j) => j.id !== m.positionId).map((j) => <option key={j.id} value={j.id}>{j.ar}</option>)}</Select></Field>
        <Field label="ملاحظة (اختياري)"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلًا: اتسجل غلط في الأول" /></Field>
        <Alert tone="info">ده تصحيح لغلطة في التسجيل، مش ترقية. تدريباته هتبقى على وظيفته الصح، ومرتبه مش هيتغيّر. الموظف والإدارة هيوصلهم إشعار.</Alert>
      </div>
    </Modal>
  );
}

function RateRow({ m, date, onSaved, standard, onFix }: { m: Member; date: string; onSaved: () => void; standard?: boolean; onFix?: () => void }) {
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
      {onFix && <Button size="sm" variant="ghost" className="-ms-2 mt-1" onClick={onFix}><UserCog className="size-4" /> صحّح الوظيفة</Button>}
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
type AttMember = { id: string; name: string; code: string; position: string; days: Day[] };

/** The team's attendance for a month: the section manager sees and fixes his people's days (uploading the file isn't his). */
function SectionAttendance({ section }: { section: string }) {
  const thisMonth = monthKey(localDate());
  const [y, mo] = thisMonth.split('-').map(Number);
  const lastMonth = mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`;
  const [month, setMonth] = useState(thisMonth);
  const [rows, setRows] = useState<AttMember[] | null>(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<Day | null>(null);
  const load = useCallback(() => {
    setErr('');
    call<{ members: AttMember[] }>('sectionAttendance', { section, month }).then((r) => setRows(r.members)).catch((e) => setErr(errorMessage(e)));
  }, [section, month]);
  useEffect(() => { setRows(null); load(); }, [load]);
  const count = (d: Day[]) => ({
    late: d.filter((x) => x.status !== 'absent' && x.status !== 'off' && x.lateMinutes > 0 && !x.excused).length,
    absent: d.filter((x) => x.status === 'absent' && !x.excused).length,
    off: d.filter((x) => x.status === 'off').length,
  });
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex items-center gap-1.5 font-bold"><CalendarCheck className="size-4 text-teal" /> حضور فريقك</h3>
        <Select value={month} onChange={(e) => setMonth(e.target.value)} className="ms-auto w-auto">
          <option value={thisMonth}>{monthLabel(thisMonth)}</option>
          <option value={lastMonth}>{monthLabel(lastMonth)}</option>
        </Select>
      </div>
      <p className="mt-1 text-xs text-muted">تقدر تعدّل يوم لحد من قسمك (إذن، أجازة، غياب). رفع ملف الحضور للمسؤول اللي المدير العام عيّنه.</p>
      {err && <Alert tone="error">{err}</Alert>}
      {!rows && !err ? <Spinner /> : rows && (!rows.length ? <Empty title="مفيش حضور متسجل للقسم الشهر ده" /> : (
        <ul className="mt-2 divide-y divide-line">
          {rows.map((m) => {
            const c = count(m.days);
            return (
              <li key={m.id} className="py-2">
                <button className="flex w-full flex-wrap items-center gap-2 text-start" onClick={() => setOpen(open === m.id ? null : m.id)}>
                  <span className="font-semibold">{m.name}</span><span className="text-xs text-muted">{m.position}</span>
                  <span className="ms-auto flex gap-1">
                    <Badge tone="ok">{m.days.length} يوم</Badge>
                    {c.late > 0 && <Badge tone="crimson">تأخير {c.late}</Badge>}
                    {c.absent > 0 && <Badge tone="black">غياب {c.absent}</Badge>}
                    {c.off > 0 && <Badge tone="neutral">أجازة {c.off}</Badge>}
                  </span>
                </button>
                {open === m.id && (
                  !m.days.length ? <p className="mt-2 text-sm text-muted">مفيش أيام متسجلة.</p> : (
                    <ul className="mt-2 space-y-1 text-sm">
                      {m.days.map((d) => {
                        const [label, tone] = dayLabel(d);
                        return (
                          <li key={d.id} className="flex items-center gap-2 rounded-lg bg-surface-2 px-2 py-1">
                            <span className="num">{d.date}</span>
                            {d.firstIn && <span className="num text-xs text-muted">{d.firstIn.slice(11, 16)}</span>}
                            <Badge tone={tone}>{label}</Badge>
                            {d.note && <span className="truncate text-xs text-muted">{d.note}</span>}
                            <Button size="sm" variant="ghost" className="ms-auto" onClick={() => setEdit(d)} aria-label="تعديل"><Pencil className="size-4" /></Button>
                          </li>
                        );
                      })}
                    </ul>
                  )
                )}
              </li>
            );
          })}
        </ul>
      ))}
      {edit && <EditDay day={edit} onClose={() => { setEdit(null); load(); }} />}
    </Card>
  );
}

export default function MySection() {
  const [date, setDate] = useState(localDate());
  const [sp] = useSearchParams();
  const [section, setSection] = useState<string>(sp.get('s') ?? '');
  const [data, setData] = useState<Board | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [fix, setFix] = useState<Member | null>(null);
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
              {UPLOAD_SECTIONS.includes(data.section as SectionId) && <Link to={`/off-schedule?s=${data.section}`}><Button size="sm" variant="secondary"><CalendarDays className="size-4" /> جدول الإجازات</Button></Link>}
            </div>
            {data.managers.length > 0 && <p className="mt-2 text-xs text-muted">مديرين القسم: {data.managers.map((m) => m.name).join('، ')}</p>}
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input className="ps-9" placeholder="دوّر بالاسم أو الكود" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            {!list.length ? <Empty title="مفيش موظفين في القسم ده لسه" /> : (
              <ul className="mt-2 divide-y divide-line">{list.map((m) => <RateRow key={`${date}-${data.section}-${m.id}`} m={m} date={date} onSaved={load} standard={data.track === 'standard'} onFix={m.canFixJob && data.jobs.length > 1 ? () => setFix(m) : undefined} />)}</ul>
            )}
          </Card>
          {fix && <FixJob m={fix} jobs={data.jobs} onClose={() => setFix(null)} onSaved={load} />}
          <LeavePermits section={data.section} />
          <SectionAttendance section={data.section} />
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
