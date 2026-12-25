import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Target, Timer, CheckCircle2, XCircle, BookOpen, Trophy, Lock, Wallet } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { usePrefs } from '@/lib/prefs';
import { useRestaurantProfile } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import { kpiTrackFor } from '@shared/sections';
import { Alert, Button, Card, PageHeader, Progress, Spinner, cx } from '@/components/ui';
import { SayLine } from '@/components/SayLine';
import { missionLessons } from '@shared/mission';
import { topicById } from '@shared/data/knowledgeBank';
import { localDate } from '@shared/dates';
import type { SessionQuestion, Answer } from '@shared/exam';

interface Mine {
  status: 'in_progress' | 'done'; attempt: number; best: number | null; attempts: number; index: number; total: number;
  question: SessionQuestion | null; deadlineMs: number | null; serverNowMs: number; seconds: number; correct: number; lastPercent: number | null;
}
interface MissionView { week: string; weekEnd: string; topic: { id: string; nameAr: string; icon: string }; maxAttempts: number; questions: number; seconds: number; mine: Mine | null }
interface Feedback { correct: boolean; timedOut: boolean; correctText: string; explanation: string; say?: string | null; done: boolean }

const daysTo = (to: string) => Math.max(0, Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${localDate()}T12:00:00Z`)) / 86400000));

/** The lessons of one topic: each fact with the right answer and why (what he studies before the quiz). */
function Lessons({ topicId, compact }: { topicId: string; compact?: boolean }) {
  const lessons = useMemo(() => missionLessons(topicId), [topicId]);
  const key = `mission-read-${topicId}`;
  const [read, setRead] = useState<Set<number>>(() => { try { return new Set(JSON.parse(localStorage.getItem(key) ?? '[]')); } catch { return new Set(); } });
  const toggle = (i: number) => setRead((s) => {
    const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i);
    try { localStorage.setItem(key, JSON.stringify([...n])); } catch { /* private mode */ }
    return n;
  });
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm"><span className="font-bold">ذاكرت {read.size} من {lessons.length}</span><span className="text-muted">علّم على اللي فهمته</span></div>
      <Progress value={lessons.length ? (read.size / lessons.length) * 100 : 0} />
      <ol className={cx('space-y-2', compact && 'max-h-[60vh] overflow-y-auto pe-1')}>
        {lessons.map((l, i) => (
          <li key={l.id}>
            <button onClick={() => toggle(i)} className={cx('glass w-full rounded-xl p-3 text-start transition', read.has(i) && 'ring-2 ring-teal')}>
              <p className="text-sm font-semibold">{i + 1}. {l.prompt}</p>
              <p className="mt-1 text-sm"><CheckCircle2 className="me-1 inline size-4 text-teal" /><b>{l.correct}</b></p>
              <p className="mt-1 text-xs text-muted">{l.explanation}</p>
              <SayLine say={l.say} className="text-xs" />
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function Mission() {
  const [params] = useSearchParams();
  const study = params.get('study');
  const { play } = usePrefs();
  const { employee, rid } = useAuth();
  const { profile } = useRestaurantProfile();
  // The mission counts in the KPI only where the restaurant works with a KPI.
  const inKpi = kpiTrackFor(employee, rid) === 'standard' && profile.evalMode !== 'none';
  const [v, setV] = useState<MissionView | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fb, setFb] = useState<Feedback | null>(null);
  const [picked, setPicked] = useState<Answer | undefined>(undefined);
  const [left, setLeft] = useState(30);
  const [tab, setTab] = useState<'study' | 'quiz'>('study');
  const offset = useRef(0);

  const load = useCallback(async (opts: { start?: boolean; next?: boolean } = {}) => {
    setBusy(true); setErr(null);
    try {
      const r = await call<MissionView>('getMission', opts);
      if (r.mine?.serverNowMs) offset.current = r.mine.serverNowMs - Date.now();
      setV(r); setFb(null); setPicked(undefined);
      if (r.mine?.status === 'in_progress') setTab('quiz');
    } catch (e) { setErr(errorMessage(e)); }
    setBusy(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const answer = useCallback(async (a: Answer) => {
    if (!v?.mine?.question || fb || busy) return;
    setBusy(true); setPicked(a);
    try {
      const r = await call<Feedback>('answerMissionQuestion', { index: v.mine.index, answer: a });
      setFb(r); play(r.correct ? 'ok' : 'bad');
      if (r.done) { play('done'); await load(); setFb(r); }
    } catch (e) { setErr(errorMessage(e)); }
    setBusy(false);
  }, [v, fb, busy, play, load]);

  useEffect(() => {
    const m = v?.mine;
    if (!m?.question || !m.deadlineMs || fb) return;
    const tick = () => {
      const s = Math.max(0, Math.ceil((m.deadlineMs! - (Date.now() + offset.current)) / 1000));
      setLeft(s);
      if (s <= 0) answer(null);
      else if (s <= 5) play('tick');
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [v, fb, answer, play]);

  // Study mode for another topic (opened from a wrong answer in the daily drill).
  if (study && study !== v?.topic.id) {
    const t = topicById(study);
    return (
      <div className="space-y-4">
        <PageHeader title={`${t?.icon ?? '📖'} ذاكر: ${t?.nameAr ?? 'الموضوع'}`} subtitle="المعلومات دي بتيجي في تدريب النهارده. اقراها مرة وارجع جاوب." />
        {t ? <Card><Lessons topicId={study} /></Card> : <Alert tone="warn">الموضوع ده مش موجود.</Alert>}
        <Link to="/mission"><Button variant="secondary" className="w-full"><Target className="size-4" />روح لمهمة الأسبوع</Button></Link>
      </div>
    );
  }

  if (!v) return <div className="py-16 text-center">{err ? <Alert tone="error">{err}</Alert> : <Spinner />}</div>;
  const m = v.mine;
  const used = m?.attempts ?? 0;
  const attemptsLeft = Math.max(0, v.maxAttempts - used);
  const best = m?.best ?? null;
  const days = daysTo(v.weekEnd);
  const inQuiz = m?.status === 'in_progress';
  const answered = (m?.index ?? 0) + (fb && !fb.done ? 1 : 0);

  return (
    <div className="space-y-4">
      <PageHeader title="🎯 مهمة الأسبوع" subtitle={inKpi ? "ذاكر الموضوع، وبعدين اختبار قصير. أحسن درجة من محاولتين بتتحسب في الـ KPI." : "ذاكر الموضوع، وبعدين اختبار قصير — عشان تتعلم وتطور نفسك."} />

      <div className="hero-glass rounded-2xl p-5 text-white">
        <p className="text-sm opacity-90">موضوع الأسبوع للفريق كله</p>
        <p className="mt-1 text-2xl font-extrabold">{v.topic.icon} {v.topic.nameAr}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
          <span className="rounded-full bg-white/20 px-3 py-1">{days === 0 ? 'آخر يوم النهارده ⏳' : `فاضل ${days} يوم`}</span>
          <span className="rounded-full bg-white/20 px-3 py-1">{v.questions} أسئلة × {v.seconds} ثانية</span>
          <span className="rounded-full bg-white/20 px-3 py-1">محاولات فاضلة: {attemptsLeft}</span>
          {best != null && <span className="rounded-full bg-gold px-3 py-1 text-ink">أحسن درجة: {best}%</span>}
        </div>
        <p className="mt-3 flex items-center gap-1 text-sm"><Wallet className="size-4" />{inKpi ? <>{profile.evalMode === 'kpi_bonus' ? 'المهمة جزء من الـ KPI يعني جزء من حافز آخر الشهر.' : 'المهمة جزء من تقييمك الشهري.'} {best == null ? 'لو مدخلتهاش بتتحسب صفر.' : best >= 90 ? 'ممتاز، حافظت على نقطها 👏' : 'تقدر تعلّي درجتك في المحاولة التانية.'}</> : profile.evalMode === 'none' ? 'المهمة للتعلم — ذاكر وجرّب نفسك.' : 'المهمة للتعلم — مش داخلة في الـ KPI بتاع قسمك.'}</p>
      </div>

      {err && <Alert tone="error">{err}</Alert>}

      {!inQuiz && (
        <div className="flex gap-2">
          <Button variant={tab === 'study' ? 'primary' : 'secondary'} className="flex-1" onClick={() => setTab('study')}><BookOpen className="size-4" />1. ذاكر</Button>
          <Button variant={tab === 'quiz' ? 'primary' : 'secondary'} className="flex-1" onClick={() => setTab('quiz')}><Target className="size-4" />2. الاختبار</Button>
        </div>
      )}

      {tab === 'study' && !inQuiz && (
        <Card>
          <Lessons topicId={v.topic.id} compact />
          <Button size="lg" className="mt-4 w-full" onClick={() => setTab('quiz')}>خلصت مذاكرة؟ يلا على الاختبار</Button>
        </Card>
      )}

      {(tab === 'quiz' || inQuiz) && (
        <Card>
          {inQuiz && m ? (
            <>
              <div className="mb-3 flex items-center justify-between text-sm font-bold">
                <span>سؤال {Math.min(answered + (fb ? 0 : 1), m.total)} من {m.total} · محاولة {m.attempt}</span>
                {m.question && !fb && <span className={cx('flex items-center gap-1', left <= 5 && 'text-crimson')}><Timer className="size-4" />{left}</span>}
              </div>
              <Progress value={(answered / m.total) * 100} />
              {m.question ? (
                <>
                  <p className="mt-4 text-lg font-bold">{m.question.prompt}</p>
                  <div className="mt-3 grid gap-2">
                    {(m.question.choices ?? []).map((c, i) => (
                      <button key={i} disabled={!!fb || busy} onClick={() => answer(i)} className={cx('glass rounded-xl border-2 px-4 py-3 text-start font-semibold transition', picked === i ? 'border-teal' : 'border-transparent hover:border-teal')}>{c}</button>
                    ))}
                  </div>
                </>
              ) : <Alert tone="warn">الوقت خلص في السؤال اللي فات ⏰ كمّل.</Alert>}
              {fb && (
                <div className={cx('mt-4 rounded-xl p-4', fb.correct ? 'bg-teal-soft' : 'bg-crimson-soft')}>
                  <p className="flex items-center gap-2 font-bold">{fb.correct ? <><CheckCircle2 className="size-5 text-teal" />صح 👏</> : <><XCircle className="size-5 text-crimson" />{fb.timedOut ? 'الوقت خلص' : 'مش دي'}</>}</p>
                  {!fb.correct && <p className="mt-1 text-sm">الصح: <b>{fb.correctText}</b></p>}
                  {fb.explanation && <p className="mt-1 text-sm text-muted">{fb.explanation}</p>}
                  <SayLine say={fb.say} />
                </div>
              )}
              {(fb || !m.question) && <Button size="lg" className="mt-4 w-full" loading={busy} onClick={() => load({ next: true })}>اللي بعده</Button>}
            </>
          ) : (
            <div className="space-y-3 text-center">
              {m?.status === 'done' && m.lastPercent != null && (
                <>
                  <Trophy className="mx-auto size-10 text-gold" />
                  <p className="text-4xl font-extrabold num">{m.lastPercent}%</p>
                  <p className="font-bold">{m.lastPercent >= 90 ? 'إيه الحلاوة دي! نقط المهمة كاملة تقريبًا 🔥' : m.lastPercent >= 60 ? 'كويس! ذاكر الغلطات وعلّي درجتك 💪' : 'ولا يهمك، ذاكر الدروس تاني وجرّب المحاولة التانية'}</p>
                </>
              )}
              {attemptsLeft > 0 ? (
                <>
                  <p className="text-sm text-muted">{v.questions} أسئلة، كل سؤال {v.seconds} ثانية. اختار إجابة قبل ما الوقت يخلص.</p>
                  <Button size="lg" className="w-full" loading={busy} onClick={() => load({ start: true })}><Target className="size-4" />{used === 0 ? 'ابدأ المهمة' : 'ابدأ المحاولة التانية'}</Button>
                  {used === 0 && <button className="text-sm text-teal underline" onClick={() => setTab('study')}>لسه مذاكرتش؟ ارجع للدروس</button>}
                </>
              ) : <p className="flex items-center justify-center gap-1 text-sm text-muted"><Lock className="size-4" />خلّصت محاولاتك للأسبوع ده. مهمة جديدة يوم السبت.</p>}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
