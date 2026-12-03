import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarRange, ChevronRight, ChevronLeft } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Empty, PageHeader, Spinner, Stat } from '@/components/ui';
import { WEEKLY_TAGS, type DeptRow, type WeeklyRow, type WeeklyTag } from '@shared/competition';

type Report = { from: string; to: string; rows: WeeklyRow[]; depts: DeptRow[] };
const TONE: Record<WeeklyTag, 'ok' | 'teal' | 'gold' | 'crimson'> = { star: 'ok', ok: 'teal', needs_training: 'gold', lazy: 'crimson' };
const fmt = (d: string) => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' }).format(new Date(`${d}T12:00:00`));

export default function WeeklyReport() {
  const [back, setBack] = useState(0);
  const [rep, setRep] = useState<Report | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    setRep(null); setErr(null);
    call<Report>('getWeeklyReport', { weeksAgo: back }).then(setRep).catch((e) => setErr(errorMessage(e)));
  }, [back]);
  const count = (t: WeeklyTag) => rep?.rows.filter((r) => r.tag === t).length ?? 0;

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader title="التقرير الأسبوعي" subtitle={rep ? `من ${fmt(rep.from)} لـ ${fmt(rep.to)}` : 'مين بيتعلم، مين مكسّل، ومين محتاج تدريب'} icon={<CalendarRange className="size-6" />}
        actions={<div className="flex gap-1"><Button size="sm" variant="secondary" disabled={back >= 8} onClick={() => setBack(back + 1)}><ChevronRight className="size-4" />الأسبوع اللي قبله</Button><Button size="sm" variant="secondary" disabled={back === 0} onClick={() => setBack(back - 1)}>اللي بعده<ChevronLeft className="size-4" /></Button></div>} />
      {err && <Alert tone="error">{err}</Alert>}
      {!rep && !err && <Spinner />}
      {rep && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="نجوم الأسبوع" value={count('star')} tone="teal" />
            <Stat label="كويسين" value={count('ok')} tone="teal" />
            <Stat label="محتاجين تدريب" value={count('needs_training')} tone="gold" />
            <Stat label="مكسّلين" value={count('lazy')} tone="crimson" />
          </div>
          {rep.depts[0] && <Alert tone="ok" title="كاس الأقسام">الأول: {rep.depts.map((d, i) => `${i + 1}. ${d.label} (${d.score})`).join(' · ')}</Alert>}
          {!rep.rows.length ? <Empty title="مفيش موظفين في التقرير" /> : (
            <div className="mt-3 space-y-2">
              {rep.rows.map((r) => (
                <Card key={r.eid}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <Link to={`/employees/${r.eid}`} className="font-bold hover:text-teal">{r.name}</Link>
                      <p className="text-xs text-muted">{r.position} · {r.group}</p>
                    </div>
                    <Badge tone={TONE[r.tag]}>{WEEKLY_TAGS[r.tag]}</Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <span>اتدرب <b className="num">{r.days}</b> من <span className="num">{r.possible}</span> يوم</span>
                    <span>الدقة: <b className="num">{r.accuracy === null ? '—' : `${r.accuracy}%`}</b></span>
                    <span>شيك ليست: <b className="num">{r.checklists}</b>{r.checklistMisses ? <span className="text-crimson"> ({r.checklistMisses} بند ناقص)</span> : null}</span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
