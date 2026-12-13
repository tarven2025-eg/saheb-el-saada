import { useCallback, useEffect, useRef, useState } from 'react';
import { Briefcase, CheckCircle2, Timer } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Button, Spinner, cx } from '@/components/ui';
import type { SessionQuestion } from '@shared/exam';

type View =
  | { state: 'intro'; restaurantName: string; candidateName: string; positionAr: string; total: number; seconds: number }
  | { state: 'question'; restaurantName: string; index: number; total: number; question: SessionQuestion; deadlineMs: number; serverNowMs: number; seconds: number }
  | { state: 'done'; restaurantName: string; candidateName: string };

/** Public: /apply/<token>. A job candidate takes the test on his own phone — every question has a hard 20-second clock. */
export default function Apply() {
  const token = location.pathname.split('/')[2] ?? '';
  const [v, setV] = useState<View | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(0);
  const skew = useRef(0);
  const sent = useRef(-1);

  const run = useCallback(async (action: 'state' | 'start' | 'answer', extra: { index?: number; answer?: number | null } = {}) => {
    setBusy(true);
    try {
      const r = await call<View>('candidateTest', { token, action, ...extra });
      if (r.state === 'question') skew.current = r.serverNowMs - Date.now();
      setV(r);
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }, [token]);
  useEffect(() => { run('state'); }, [run]);

  // The clock: server deadline, corrected for this phone's clock.
  useEffect(() => {
    if (v?.state !== 'question') return;
    const tick = () => {
      const ms = v.deadlineMs - (Date.now() + skew.current);
      setLeft(Math.max(0, ms));
      if (ms <= 0 && sent.current !== v.index) { sent.current = v.index; run('answer', { index: v.index, answer: null }); }
    };
    tick();
    const t = setInterval(tick, 200);
    return () => clearInterval(t);
  }, [v, run]);

  const answer = (i: number) => {
    if (v?.state !== 'question' || busy || sent.current === v.index) return;
    sent.current = v.index;
    run('answer', { index: v.index, answer: i });
  };

  const shell = (children: React.ReactNode) => (
    <div dir="rtl" className="min-h-dvh bg-bg px-4 py-6">
      <div className="mx-auto max-w-lg space-y-4">
        <p className="text-center text-sm font-bold text-muted">{v?.restaurantName}</p>
        {children}
      </div>
    </div>
  );

  if (err) return shell(<Alert tone="error">{err}</Alert>);
  if (!v) return shell(<Spinner />);

  if (v.state === 'intro') return shell(
    <div className="glass rounded-3xl p-6 text-center">
      <Briefcase className="mx-auto size-12 text-gold" />
      <h1 className="mt-2 text-2xl font-black">أهلاً {v.candidateName}</h1>
      <p className="mt-1 text-muted">امتحان شغل لوظيفة <b>{v.positionAr}</b></p>
      <ul className="mt-4 space-y-2 text-right text-sm leading-7">
        <li>• <b className="num">{v.total}</b> سؤال من شغلك الحقيقي.</li>
        <li>• كل سؤال ليه <b className="num">{v.seconds}</b> ثانية بس — زي الشغل وقت الزحمة، مفيش وقت تدوّر.</li>
        <li>• لو الوقت خلص السؤال بيتحسب غلط ويعدّي للي بعده.</li>
        <li>• مرة واحدة بس، ومينفعش ترجع لسؤال فات. اقعد في مكان هادي.</li>
      </ul>
      <Button size="lg" className="mt-5 w-full" loading={busy} onClick={() => run('start')}>أنا جاهز — ابدأ</Button>
    </div>,
  );

  if (v.state === 'done') return shell(
    <div className="glass rounded-3xl p-6 text-center">
      <CheckCircle2 className="mx-auto size-14 text-teal" />
      <h1 className="mt-2 text-2xl font-black">شكراً يا {v.candidateName}</h1>
      <p className="mt-2 text-muted">إجاباتك وصلت للمطعم. هيكلموك للخطوة الجاية (الإنترفيو).</p>
    </div>,
  );

  const sec = Math.ceil(left / 1000);
  const pct = Math.min(100, (left / (v.seconds * 1000)) * 100);
  const q = v.question;
  return shell(
    <div className="glass rounded-3xl p-5">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-muted">سؤال <span className="num">{v.index + 1}</span> من <span className="num">{v.total}</span></span>
        <span className={cx('flex items-center gap-1 num text-lg', sec <= 5 ? 'text-crimson' : 'text-teal')}><Timer className="size-5" />{sec}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
        <div className={cx('h-full transition-[width] duration-200', sec <= 5 ? 'bg-crimson' : 'bg-teal')} style={{ width: `${pct}%` }} />
      </div>
      <h2 className="mt-4 text-lg font-extrabold leading-8">{q.prompt}</h2>
      <div className="mt-4 grid gap-2">
        {(q.choices ?? []).map((c, i) => (
          <button key={`${v.index}-${i}`} type="button" disabled={busy} onClick={() => answer(i)}
            className="rounded-2xl border border-line bg-surface p-3 text-right font-semibold transition hover:border-teal active:scale-[.99] disabled:opacity-60">
            {c}
          </button>
        ))}
      </div>
    </div>,
  );
}
