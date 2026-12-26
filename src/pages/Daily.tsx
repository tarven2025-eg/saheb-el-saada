import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Zap, Timer, CheckCircle2, XCircle, Award, BookOpen, Flame, History } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { SpeakButton } from '@/components/Voice';
import { SayLine } from '@/components/SayLine';
import { speak, voiceAvailable } from '@/lib/voice';
import { useDocData } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { usePrefs } from '@/lib/prefs';
import { Alert, Button, Card, PageHeader, Progress, Spinner, cx } from '@/components/ui';
import { localDate, monthKey } from '@shared/dates';
import { DAILY_QUESTIONS, DAILY_SECONDS, DAILY_LENGTH_AR, EASY_READ_EXTRA_SECONDS, AMBASSADOR_DAYS, AMBASSADOR_ACCURACY } from '@shared/daily';
import { ownWords } from '@shared/gamification';
import { ladderName } from '@shared/ladderLevels';
import type { SessionQuestion, Answer } from '@shared/exam';

interface Result { qid: string; correct: boolean; timedOut: boolean }
interface View {
  drillId: string | null; date: string; status: 'not_started' | 'in_progress' | 'done';
  index?: number; total?: number; question?: SessionQuestion | null; deadlineMs?: number | null; serverNowMs?: number; seconds?: number;
  results?: Result[]; correct?: number;
  ladderLevel?: number | null; ladderTitle?: string | null; ladderMove?: { from: number; to: number } | null;
}
const ORD = ['الأول', 'التاني', 'التالت', 'الرابع', 'الخامس', 'السادس'];
/** What the voice says for a question: the question, then each choice with its number. */
function questionSpeech(q: SessionQuestion) {
  const opts = q.type === 'tf' ? ['صح', 'غلط'] : (q.choices ?? []);
  return `${q.prompt}\n${opts.map((c, i) => `الاختيار ${ORD[i] ?? i + 1}: ${c}.`).join('\n')}`;
}

interface Feedback { correct: boolean; timedOut: boolean; correctText: string; explanation: string; say?: string | null; done: boolean; studyLink?: { to: string; label: string } | null }

const PRAISE = ['إيه الحلاوة دي 🔥', 'برافو عليك 👏', 'كده الشغل 😎', 'جامد جدًا 💪'];
const CHEER = ['ولا يهمك، بكرة أحسن 💪', 'اتعلمت حاجة جديدة النهارده 👍', 'قربت! كمّل كل يوم 😉'];

export default function Daily() {
  const { eid, employee, rid } = useAuth();
  const easy = (employee as { easyRead?: boolean } | null)?.easyRead === true;
  const { play } = usePrefs();
  const [v, setV] = useState<View | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fb, setFb] = useState<Feedback | null>(null);
  const [picked, setPicked] = useState<Answer | undefined>(undefined);
  const [left, setLeft] = useState(DAILY_SECONDS);
  // easy reading: each new question is read aloud as soon as it shows
  const spokenQ = useRef<string | null>(null);
  useEffect(() => {
    const q = v?.question;
    if (!easy || !q || spokenQ.current === q.qid) return;
    spokenQ.current = q.qid;
    void voiceAvailable().then((on) => { if (on) speak(questionSpeech(q), `q-${q.qid}`).catch(() => undefined); });
  }, [easy, v?.question]);
  const offset = useRef(0); // server clock − device clock
  const month = monthKey(localDate());
  const stats = useDocData<{ days: number; correct: number; total: number }>(eid ? `dailyStats/${eid}_${month}` : null);
  const totals = useDocData<{ days: number; correct: number; total: number }>(eid ? `dailyTotals/${eid}` : null);

  const load = useCallback(async (opts: { peek?: boolean } = {}) => {
    setBusy(true); setErr(null);
    try {
      const r = await call<View>('getDailyDrill', opts);
      if (r.serverNowMs) offset.current = r.serverNowMs - Date.now();
      setV(r); setFb(null); setPicked(undefined);
    } catch (e) { setErr(errorMessage(e)); }
    setBusy(false);
  }, []);
  useEffect(() => { load({ peek: true }); }, [load]);

  const answer = useCallback(async (a: Answer) => {
    if (!v?.drillId || fb || busy) return;
    setBusy(true); setPicked(a);
    try {
      const r = await call<Feedback>('answerDailyQuestion', { drillId: v.drillId, index: v.index, answer: a });
      setFb(r); play(r.correct ? 'ok' : 'bad');
      // the day is over: fetch only the ladder result, keep the last answer on screen
      if (r.done) { play('done'); call<View>('getDailyDrill', { peek: true }).then((x) => setV((o) => (o ? { ...o, ladderMove: x.ladderMove ?? null } : o))).catch(() => undefined); }
    } catch (e) { setErr(errorMessage(e)); }
    setBusy(false);
  }, [v, fb, busy, play]);

  // Countdown from the server deadline; at zero the question is sent as unanswered.
  useEffect(() => {
    if (!v?.question || !v.deadlineMs || fb) return;
    const tick = () => {
      const s = Math.max(0, Math.ceil((v.deadlineMs! - (Date.now() + offset.current)) / 1000));
      setLeft(s);
      if (s <= 0) answer(null);
      else if (s <= 5) play('tick');
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [v, fb, answer, play]);

  const n = v?.total ?? DAILY_QUESTIONS;
  const answered = (v?.results?.length ?? 0) + (fb ? 1 : 0);
  const score = (v?.correct ?? 0) + (fb?.correct ? 1 : 0);
  const finished = v?.status === 'done' || fb?.done;
  const lastTimedOut = v?.status === 'in_progress' && !v.question && v.results?.length ? v.results[v.results.length - 1].timedOut : false;
  const allDays = totals.data?.days ?? 0;
  const allAcc = totals.data?.total ? Math.round((totals.data.correct / totals.data.total) * 100) : 0;
  const monthAcc = stats.data?.total ? Math.round((stats.data.correct / stats.data.total) * 100) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="تدريب النهارده" subtitle={`${DAILY_QUESTIONS} أسئلة من شغلك · حوالي ${DAILY_LENGTH_AR}`} icon={<Zap className="size-6" />} />
      {err && <Alert tone="error">{err}</Alert>}
      {!!v?.ladderLevel && (
        <div className="flex items-center justify-between rounded-2xl border border-gold/40 bg-gold-soft px-4 py-2.5 text-sm">
          <span className="font-bold">🪜 {v.ladderTitle ?? 'سلّم الاحتراف'}: مستوى <span className="num">{v.ladderLevel}</span> من 5 — {ladderName(v.ladderLevel)}</span>
          <span className="flex gap-1">{[1, 2, 3, 4, 5].map((i) => <span key={i} className={cx('h-2 w-5 rounded-full', i <= v.ladderLevel! ? 'bg-gold' : 'bg-line')} />)}</span>
        </div>
      )}
      {!v && !err && <div className="grid place-items-center py-16"><Spinner label="بنجهز تدريبك…" /></div>}

      {v?.status === 'not_started' && (
        <Card>
          <div className="space-y-4 text-center">
            <span className="mx-auto grid size-20 place-items-center rounded-3xl bg-teal-soft text-teal"><Zap className="size-10" /></span>
            <h2 className="text-2xl font-bold">جاهز؟ {DAILY_LENGTH_AR} بس 💪</h2>
            {easy && <p className="text-sm text-teal">🔊 وضع القراءة السهلة شغال: الأسئلة هتتقري بصوت، ومعاك {EASY_READ_EXTRA_SECONDS} ثواني زيادة في كل سؤال.</p>}
            <ul className="mx-auto max-w-sm space-y-1 text-start text-sm text-muted">
              <li>• {DAILY_QUESTIONS} أسئلة من شغلك والمنيو بتاعك.</li>
              <li>• كل سؤال ليه وقت على قد طوله، فركّز من أول ما تبدأ.</li>
              <li>• بعد كل سؤال هتعرف الصح وليه.</li>
            </ul>
            <Button size="lg" className="w-full" loading={busy} onClick={() => load()}>يلا نبدأ</Button>
          </div>
        </Card>
      )}

      {v?.status === 'in_progress' && (!finished || fb) && (
        <Card>
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="font-bold">سؤال <span className="num">{Math.min(answered + (fb ? 0 : 1), n)}</span> من <span className="num">{n}</span></span>
            {v.question && !fb && <span className={cx('flex items-center gap-1 font-bold num', left <= 5 ? 'text-crimson' : 'text-teal')}><Timer className="size-4" />{left}</span>}
          </div>
          {v.question && !fb && <div className="mb-4"><Progress value={(left / (v.seconds ?? DAILY_SECONDS)) * 100} tone={left <= 5 ? 'crimson' : 'teal'} label="الوقت المتبقي" /></div>}

          {v.question ? (
            <>
              <div className="flex items-start gap-2">
                <p className="flex-1 text-lg font-bold leading-8">{v.question.prompt}</p>
                <SpeakButton text={questionSpeech(v.question)} id={`q-${v.question.qid}`} label={null} className="mt-1 p-2" />
              </div>
              <div className="mt-4 grid gap-2">
                {v.question.type === 'tf'
                  ? ([true, false] as const).map((b) => (
                    <button key={String(b)} disabled={!!fb || busy} onClick={() => answer(b)} className={cx('rounded-xl border-2 px-4 py-3 text-start font-semibold transition', picked === b ? 'border-teal bg-teal-soft' : 'border-line hover:border-teal')}>{b ? 'صح' : 'خطأ'}</button>
                  ))
                  : (v.question.choices ?? []).map((c, i) => (
                    <button key={i} disabled={!!fb || busy} onClick={() => answer(i)} className={cx('rounded-xl border-2 px-4 py-3 text-start font-semibold transition', picked === i ? 'border-teal bg-teal-soft' : 'border-line hover:border-teal')}>{c}</button>
                  ))}
              </div>
            </>
          ) : lastTimedOut ? (
            <Alert tone="warn">الوقت خلص في السؤال اللي فات ⏰ ولا يهمك، كمّل.</Alert>
          ) : null}

          {fb && (
            <div className={cx('mt-4 rounded-xl p-4', fb.correct ? 'bg-teal-soft' : 'bg-crimson-soft')}>
              <p className="flex items-center gap-2 font-bold">{fb.correct ? <><CheckCircle2 className="size-5 text-teal" />صح! 👏</> : fb.timedOut ? <><XCircle className="size-5 text-crimson" />الوقت خلص ⏰</> : <><XCircle className="size-5 text-crimson" />مش دي</>}</p>
              {!fb.correct && fb.correctText && <p className="mt-1 text-sm">الإجابة الصح: <b>{fb.correctText}</b></p>}
              {fb.explanation && <p className="mt-1 text-sm leading-7 text-muted">{fb.explanation}</p>}
              <SayLine say={fb.say} />
              {!fb.correct && fb.studyLink && <Link to={fb.studyLink.to} target="_blank" className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white/70 px-3 py-1.5 text-sm font-bold text-teal underline-offset-2 hover:underline dark:bg-white/10"><BookOpen className="size-4" />📖 {fb.studyLink.label} (بتتفتح في صفحة جديدة)</Link>}
            </div>
          )}
          {(fb || !v.question) && !fb?.done && <Button size="lg" className="mt-4 w-full" loading={busy} onClick={() => load()}>السؤال اللي بعده</Button>}
        </Card>
      )}

      {finished && (
        <Card>
          <div className="space-y-3 text-center">
            <p className="text-5xl font-extrabold num">{score}<span className="text-2xl text-muted">/{n}</span></p>
            <p className="text-xl font-bold">{score >= n - 1 ? PRAISE[score % PRAISE.length] : CHEER[score % CHEER.length]}</p>
            {v?.ladderMove && (v.ladderMove.to > v.ladderMove.from
              ? <p className="rounded-xl bg-gold-soft p-3 font-bold text-gold">🎉 طلعت مستوى! بقيت «{ladderName(v.ladderMove.to)}» في {v.ladderTitle ?? 'سلّم الاحتراف'}. الأسئلة هتصعب معاك.</p>
              : <p className="rounded-xl bg-surface-2 p-3 font-semibold">نزلت لمستوى «{ladderName(v.ladderMove.to)}» عشان تثبّت الأساس. ركّز كام يوم وهترجع تطلع.</p>)}
            <p className="text-sm text-muted">خلصت تدريب النهارده. استنانا بكرة 😉</p>
            <Link to="/daily/history"><Button variant="gold" className="w-full"><History className="size-4" />راجع إجابات النهارده وتدريباتك اللي فاتت</Button></Link>
            <Link to="/menu/flashcards"><Button variant="secondary" className="w-full"><BookOpen className="size-4" />عاوز تراجع أكتر؟ بطاقات المنيو</Button></Link>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Card>
          <p className="flex items-center gap-1 text-sm text-muted"><Flame className="size-4 text-gold" />الشهر ده</p>
          <p className="mt-1 text-2xl font-extrabold num">{stats.data?.days ?? 0} <span className="text-sm font-normal text-muted">يوم</span></p>
          <p className="text-xs text-muted">{monthAcc == null ? 'لسه مبدأتش' : `إجاباتك الصح ${monthAcc}%`}</p>
        </Card>
        <Card>
          <p className="flex items-center gap-1 text-sm text-muted"><Award className="size-4 text-gold" />{ownWords('سفير الضيافة', rid)}</p>
          <p className="mt-1 text-2xl font-extrabold num">{Math.min(allDays, AMBASSADOR_DAYS)}<span className="text-sm font-normal text-muted">/{AMBASSADOR_DAYS} يوم</span></p>
          <div className="mt-1"><Progress value={(Math.min(allDays, AMBASSADOR_DAYS) / AMBASSADOR_DAYS) * 100} tone="gold" label={ownWords('التقدم لشارة سفير الضيافة', rid)} /></div>
          <p className="mt-1 text-xs text-muted">محتاج دقة {AMBASSADOR_ACCURACY}%{allDays ? ` · دقتك ${allAcc}%` : ''}</p>
        </Card>
      </div>
    </div>
  );
}
