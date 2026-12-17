import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Timer, Play } from 'lucide-react';
import { useKpiOn, useProgress } from '@/lib/hooks';
import { usePrefs } from '@/lib/prefs';
import { Alert, Button, Card, Empty, PageHeader, cx } from '@/components/ui';
import { MENU_ITEMS } from '@shared/data/menu2026';
import { practiceQuestion } from '@shared/menuQuestions';
import { XP_RULES } from '@shared/gamification';
import { useSection } from '@/lib/section';

const DURATION = 60;

export default function RushHour() {
  const kpiOn = useKpiOn();
  const [state, setState] = useState<'idle' | 'run' | 'end'>('idle');
  const [left, setLeft] = useState(DURATION);
  const { allowedItems } = useSection();
  const enough = MENU_ITEMS.filter((i) => !i.isAddon).length >= 4;
  const next = () => (enough ? practiceQuestion(Math.random, allowedItems.length ? allowedItems : undefined) : null);
  const [q, setQ] = useState(next);
  const [stats, setStats] = useState({ ok: 0, bad: 0 });
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const { progress, update } = useProgress();
  const { play } = usePrefs();
  const statsRef = useRef(stats);
  statsRef.current = stats;

  useEffect(() => {
    if (state !== 'run') return;
    const t = setInterval(() => setLeft((l) => {
      if (l <= 1) { clearInterval(t); setState('end'); return 0; }
      if (l <= 6) play('tick');
      return l - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [state, play]);

  useEffect(() => {
    if (state !== 'end') return;
    play('done');
    const ok = statsRef.current.ok;
    const badges = progress.badges ?? [];
    update((p) => ({
      rushBest: Math.max(p.rushBest ?? 0, ok),
      badges: ok >= 15 && !badges.includes('rush_hero') ? [...badges, 'rush_hero'] : badges,
    }), ok * XP_RULES.rushPracticeCorrect);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  if (!q) return (
    <div className="max-w-2xl mx-auto">
      <PageHeader title="تحدي ساعة الذروة" icon={<Timer className="size-6" />} actions={<Link to="/menu"><Button variant="secondary" size="sm">رجوع</Button></Link>} />
      <Empty title="المنيو لسه مترفعش">التحدي ده بيشتغل على أصناف وأسعار منيو مطعمك. أول ما المدير يرفع المنيو هيتفتح.</Empty>
    </div>
  );

  function start() { setStats({ ok: 0, bad: 0 }); setLeft(DURATION); setQ(next()); setState('run'); }
  function answer(i: number) {
    if (!q) return;
    const ok = i === q.correctIndex;
    play(ok ? 'ok' : 'bad');
    setFlash(ok ? 'ok' : 'bad');
    setTimeout(() => setFlash(null), 250);
    setStats((s) => ({ ok: s.ok + (ok ? 1 : 0), bad: s.bad + (ok ? 0 : 1) }));
    setQ(next());
  }

  return (
    <div className="max-w-2xl mx-auto">
      <PageHeader title="تحدي ساعة الذروة" subtitle="60 ثانية: أسعار وأقسام المنيو بأسرع ما يمكن" icon={<Timer className="size-6" />} actions={<Link to="/menu"><Button variant="secondary" size="sm">رجوع</Button></Link>} />
      <Alert tone="info">{kpiOn ? 'هذا وضع تدريب. المحاولة الرسمية المحتسبة في KPI تتم من صفحة الاختبارات (أول محاولة رسمية فقط تُحتسب).' : 'هذا وضع تدريب — العب براحتك وزوّد سرعتك.'}</Alert>
      <Card className="mt-4">
        <div className="flex items-center justify-between">
          <p className={cx('text-5xl font-extrabold num', left <= 10 && state === 'run' ? 'text-crimson' : 'text-teal')}>{left}</p>
          <div className="text-end text-sm"><p>صحيح: <b className="num text-ok">{stats.ok}</b> · خطأ: <b className="num text-crimson">{stats.bad}</b></p><p className="text-muted">أفضل نتيجة: <span className="num">{progress.rushBest ?? 0}</span></p></div>
        </div>
        {state === 'idle' && <Button size="lg" className="mt-5 w-full" onClick={start}><Play className="size-5" />ابدأ</Button>}
        {state === 'run' && (
          <div className={cx('mt-5 rounded-2xl p-4 transition', flash === 'ok' && 'bg-teal-soft', flash === 'bad' && 'bg-crimson-soft')}>
            <p className="text-xl font-bold mb-3">{q.prompt}</p>
            <div className="grid grid-cols-2 gap-2">{q.choices.map((c, i) => <button key={i + c} onClick={() => answer(i)} className="rounded-xl border border-line bg-surface px-3 py-4 text-base font-bold hover:border-teal">{c}</button>)}</div>
          </div>
        )}
        {state === 'end' && (
          <div className="mt-5 text-center">
            <p className="text-lg">النتيجة النهائية: <b className="num text-3xl">{stats.ok}</b> إجابة صحيحة</p>
            {stats.ok >= 15 && <p className="text-gold font-bold mt-1">🏅 شارة بطل ساعة الذروة!</p>}
            <Button className="mt-4" onClick={start}>حاول مجددًا</Button>
          </div>
        )}
      </Card>
    </div>
  );
}
