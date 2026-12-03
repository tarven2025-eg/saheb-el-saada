import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, XCircle, Lock, ClipboardCheck } from 'lucide-react';
import { Button, Card, cx } from '@/components/ui';
import { usePrefs } from '@/lib/prefs';
import type { LearningPath, Lesson } from '@shared/academy';
import { lessonCheck, lessonMinSeconds } from '@shared/questionFactory';

const RETRY_WAIT = 20;

/**
 * End of lesson: he must actually read (a minimum time) and then pass a short check
 * (2 of 3) before the lesson counts. Every try brings new questions.
 */
export function LessonCheck({ path, lesson, done, last, onPass }: { path: LearningPath; lesson: Lesson; done: boolean; last: boolean; onPass: () => void }) {
  const { play } = usePrefs();
  const [wait, setWait] = useState(done ? 0 : lessonMinSeconds(lesson.minutes));
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<'read' | 'quiz' | 'failed'>('read');
  const qs = useMemo(() => lessonCheck(path, lesson.id, Math.random), [path, lesson.id, attempt]); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | boolean | null>(null);
  const [score, setScore] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const nextLabel = last ? 'إنهاء المسار' : 'الدرس التالي';
  if (done) return <div className="mt-4 flex justify-end"><Button onClick={onPass}><CheckCircle2 className="size-4" />مكتمل — {nextLabel}</Button></div>;

  if (phase === 'read') {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
        {wait > 0 && <span className="text-sm text-muted">اقرا الدرس كويس — الاختبار هيفتح بعد <span className="num font-bold">{wait}</span> ثانية</span>}
        <Button disabled={wait > 0} onClick={() => (qs.length ? setPhase('quiz') : onPass())}>
          {wait > 0 ? <Lock className="size-4" /> : <ClipboardCheck className="size-4" />}
          {qs.length ? 'اختبر نفسك عشان الدرس يتحسب' : `أنهيت الدرس — ${nextLabel}`}
        </Button>
      </div>
    );
  }

  if (phase === 'failed') {
    return (
      <Card className="mt-4">
        <p className="font-bold text-crimson">جبت {score} من {qs.length} — محتاج تراجع الدرس تاني.</p>
        <p className="mt-1 text-sm text-muted">ارجع اقرا، وبعد {RETRY_WAIT} ثانية تقدر تجرب بأسئلة جديدة.</p>
        <Button className="mt-3" variant="secondary" disabled={wait > 0} onClick={() => { setAttempt((a) => a + 1); setI(0); setScore(0); setPicked(null); setPhase('quiz'); }}>
          {wait > 0 ? <>استنى <span className="num">{wait}</span> ث</> : 'جرّب تاني'}
        </Button>
      </Card>
    );
  }

  const q = qs[i];
  const correct = q.correct;
  const answered = picked !== null;
  const ok = answered && picked === correct;
  function pick(v: number | boolean) {
    if (answered) return;
    setPicked(v);
    const good = v === correct;
    play(good ? 'ok' : 'bad');
    if (good) setScore((s) => s + 1);
  }
  function go() {
    if (i + 1 < qs.length) { setI(i + 1); setPicked(null); return; }
    const need = Math.max(1, qs.length - 1);
    if (score >= need) onPass();
    else { setPhase('failed'); setWait(RETRY_WAIT); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  }
  const opts: { v: number | boolean; t: string }[] = q.type === 'tf' ? [{ v: true, t: 'صح' }, { v: false, t: 'غلط' }] : (q.choices ?? []).map((t, k) => ({ v: k, t }));
  return (
    <Card className="mt-4" title={<span className="flex items-center gap-2"><ClipboardCheck className="size-4 text-gold" />اختبار الدرس — سؤال <span className="num">{i + 1}/{qs.length}</span></span>} subtitle="لازم تجاوب صح على الأقل على كل الأسئلة إلا واحد">
      <p className="mb-3 font-semibold leading-7">{q.prompt}</p>
      <div className="grid gap-2">
        {opts.map((o) => (
          <button key={String(o.v)} disabled={answered} onClick={() => pick(o.v)}
            className={cx('rounded-lg border px-3 py-2 text-start text-sm font-semibold transition', answered && o.v === correct ? 'border-ok bg-teal-soft text-ok' : answered && o.v === picked ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal')}>
            {o.t}
          </button>
        ))}
      </div>
      {answered && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className={cx('flex items-center gap-1 text-sm', ok ? 'text-ok' : 'text-crimson')}>{ok ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}{ok ? 'صح' : 'غلط'}</p>
          <Button onClick={go}>{i + 1 < qs.length ? 'السؤال اللي بعده' : 'النتيجة'}</Button>
        </div>
      )}
    </Card>
  );
}
