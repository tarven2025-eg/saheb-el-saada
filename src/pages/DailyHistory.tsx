import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { History, CheckCircle2, XCircle, Timer, RotateCcw, Dumbbell, ChevronDown } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection } from '@/lib/hooks';
import { usePrefs } from '@/lib/prefs';
import { Alert, Badge, Button, Card, Empty, PageHeader, Tabs, cx } from '@/components/ui';
import type { ReviewItem } from '@shared/daily';
import type { Question } from '@shared/exam';
import { factoryQuestions } from '@shared/questionFactory';
import { proQuestions } from '@shared/proKnowledge';
import { jobQuestions } from '@shared/jobTrack';
import { focusMenuIds } from '@shared/positionFocus';
import { familyOfPosition } from '@shared/roles';
import { shuffle } from '@shared/exam';

interface Drill { date: string; status: string; correct?: number; total: number; review?: ReviewItem[] }

const dayLabel = (d: string) => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${d}T12:00:00`));

/** A practice card: a question, pick an answer, see the right one. Practice only — never counts in the KPI. */
interface PCard { id: string; prompt: string; options: string[]; correct: number; explanation: string }

function fromReview(r: ReviewItem): PCard {
  const options = r.choices?.length ? r.choices : ['صح', 'خطأ'];
  return { id: r.qid, prompt: r.prompt, options, correct: Math.max(0, options.indexOf(r.correctText)), explanation: r.explanation };
}
function fromQuestion(q: Question): PCard {
  if (q.type === 'tf') return { id: q.id, prompt: q.prompt, options: ['صح', 'خطأ'], correct: q.correct ? 0 : 1, explanation: q.explanation };
  const order = shuffle(q.choices!.map((_, i) => i), Math.random);
  return { id: q.id, prompt: q.prompt, options: order.map((i) => q.choices![i]), correct: order.indexOf(q.correct as number), explanation: q.explanation };
}

function Practice({ deck, onExit, title }: { deck: () => PCard[]; onExit: () => void; title: string }) {
  const { play } = usePrefs();
  const [cards, setCards] = useState(deck);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState({ ok: 0, all: 0 });
  const c = cards[i];
  if (!c) return <Card><p className="font-bold">خلصت! جبت {score.ok} من {score.all}.</p><div className="mt-3 flex gap-2"><Button onClick={() => { setCards(deck()); setI(0); setScore({ ok: 0, all: 0 }); }}><RotateCcw className="size-4" />تاني بأسئلة جديدة</Button><Button variant="secondary" onClick={onExit}>رجوع</Button></div></Card>;
  function pick(k: number) {
    if (picked !== null) return;
    setPicked(k);
    const ok = k === c.correct;
    play(ok ? 'ok' : 'bad');
    setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), all: s.all + 1 }));
  }
  return (
    <Card title={title} subtitle={`سؤال ${i + 1} من ${cards.length} · صح ${score.ok} — تمرين بس، مش داخل في التقييم`} actions={<Button size="sm" variant="ghost" onClick={onExit}>إنهاء</Button>}>
      <p className="mb-3 font-semibold leading-7">{c.prompt}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {c.options.map((o, k) => (
          <button key={k} disabled={picked !== null} onClick={() => pick(k)}
            className={cx('rounded-lg border px-3 py-2 text-start text-sm font-semibold', picked !== null && k === c.correct ? 'border-ok bg-teal-soft text-ok' : picked === k ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal')}>{o}</button>
        ))}
      </div>
      {picked !== null && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted">{c.explanation}</p>
          <Button onClick={() => { setI(i + 1); setPicked(null); }}>التالي</Button>
        </div>
      )}
    </Card>
  );
}

export default function DailyHistory() {
  const { eid, employee } = useAuth();
  const drills = useCollection<Drill>(eid ? 'dailyDrills' : null, [where('employeeId', '==', eid ?? '')], `hist${eid}`);
  const [tab, setTab] = useState<'days' | 'mistakes' | 'free'>('days');
  const [open, setOpen] = useState<string | null>(null);
  const [mode, setMode] = useState<null | 'mistakes' | 'free'>(null);
  const days = useMemo(() => drills.data.filter((d) => d.status === 'done').sort((a, b) => b.date.localeCompare(a.date)), [drills.data]);
  const mistakes = useMemo(() => {
    const seen = new Set<string>();
    return days.flatMap((d) => d.review ?? []).filter((r) => !r.correct && !seen.has(r.qid) && (seen.add(r.qid), true));
  }, [days]);
  // His own bank: same filters as the daily training (his section + his job), thousands of questions.
  const myBank = useMemo(() => {
    const pid = employee?.positionId;
    const fam = familyOfPosition(pid);
    const menu = focusMenuIds(pid);
    return [...factoryQuestions(), ...proQuestions(), ...jobQuestions()].filter((q) =>
      (q.roles.includes('all') || q.roles.includes(fam)) && (!q.positions?.length || (!!pid && q.positions.includes(pid)))
      && (q.competency !== 'menu' || !menu || (!!q.menuItemId && menu.has(q.menuItemId))));
  }, [employee?.positionId]);

  if (mode === 'mistakes') return <div className="max-w-3xl mx-auto"><Practice title="ذاكر غلطاتك" deck={() => shuffle(mistakes, Math.random).slice(0, 15).map(fromReview)} onExit={() => setMode(null)} /></div>;
  if (mode === 'free') return <div className="max-w-3xl mx-auto"><Practice title="تمرّن براحتك" deck={() => shuffle(myBank, Math.random).slice(0, 10).map(fromQuestion)} onExit={() => setMode(null)} /></div>;

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title="سجل تدريبي" subtitle="ارجع لأي يوم فات بأسئلته وإجاباته، وذاكر الحاجات اللي غلطت فيها" icon={<History className="size-6" />} actions={<Link to="/daily"><Button variant="secondary" size="sm">تدريب النهارده</Button></Link>} />
      <Tabs tabs={[{ id: 'days' as const, label: 'الأيام اللي فاتت', count: days.length }, { id: 'mistakes' as const, label: 'غلطاتي', count: mistakes.length }, { id: 'free' as const, label: 'تمرين حر' }]} value={tab} onChange={setTab} />
      {tab === 'days' && (
        days.length ? (
          <div className="space-y-3">
            {days.map((d) => {
              const id = d.date;
              const isOpen = open === id;
              return (
                <Card key={id}>
                  <button className="flex w-full items-center justify-between gap-2 text-start" onClick={() => setOpen(isOpen ? null : id)}>
                    <span className="font-bold">{dayLabel(d.date)}</span>
                    <span className="flex items-center gap-2"><Badge tone={(d.correct ?? 0) >= d.total - 1 ? 'ok' : (d.correct ?? 0) >= d.total / 2 ? 'gold' : 'crimson'}><span className="num">{d.correct ?? 0}/{d.total}</span></Badge><ChevronDown className={cx('size-4 transition', isOpen && 'rotate-180')} /></span>
                  </button>
                  {isOpen && (
                    d.review?.length ? (
                      <ol className="mt-3 space-y-3">
                        {d.review.map((r, k) => (
                          <li key={r.qid} className="rounded-xl border border-line p-3 text-sm">
                            <p className="font-semibold leading-7"><span className="num text-muted me-1">{k + 1}.</span>{r.prompt}</p>
                            <p className="mt-1 flex items-center gap-1 text-ok"><CheckCircle2 className="size-4 shrink-0" />الإجابة الصح: {r.correctText}</p>
                            {!r.correct && <p className="mt-1 flex items-center gap-1 text-crimson">{r.timedOut ? <><Timer className="size-4 shrink-0" />الوقت خلص</> : <><XCircle className="size-4 shrink-0" />إجابتك: {r.answerText ?? '—'}</>}</p>}
                            {r.explanation && <p className="mt-1 text-muted">{r.explanation}</p>}
                          </li>
                        ))}
                      </ol>
                    ) : <p className="mt-2 text-sm text-muted">الأيام القديمة قبل التحديث ده مفيهاش تفاصيل الأسئلة.</p>
                  )}
                </Card>
              );
            })}
          </div>
        ) : <Empty title="لسه مفيش أيام تدريب">ابدأ تدريب النهارده وهيتسجل هنا بأسئلته.</Empty>
      )}
      {tab === 'mistakes' && (
        <Card title="ذاكر غلطاتك" subtitle="كل سؤال غلطت فيه قبل كده — والسؤال اللي بتغلط فيه بيرجعلك في التدريب اليومي كمان">
          {mistakes.length ? <Button onClick={() => setMode('mistakes')}><RotateCcw className="size-4" />ابدأ ({mistakes.length} سؤال)</Button> : <p className="text-sm text-muted">مفيش غلطات — برافو 👏</p>}
        </Card>
      )}
      {tab === 'free' && (
        <Card title="تمرين حر" subtitle={`${myBank.length.toLocaleString('ar-EG')} سؤال من قسمك ووظيفتك — كل مرة أسئلة مختلفة`}>
          <Alert tone="info">التمرين الحر للمذاكرة بس ومش داخل في التقييم. التقييم من تدريب النهارده (5 أسئلة بتوقيت).</Alert>
          <Button className="mt-3" onClick={() => setMode('free')}><Dumbbell className="size-4" />ابدأ 10 أسئلة</Button>
        </Card>
      )}
    </div>
  );
}
