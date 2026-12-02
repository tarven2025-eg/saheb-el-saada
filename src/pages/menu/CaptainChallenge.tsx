import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, RotateCcw } from 'lucide-react';
import { useProgress } from '@/lib/hooks';
import { useSection } from '@/lib/section';
import { usePrefs } from '@/lib/prefs';
import { Button, Card, PageHeader, Badge, cx, Progress } from '@/components/ui';
import { generateMenuQuestions } from '@shared/menuQuestions';
import { shuffle } from '@shared/exam';
import { XP_RULES } from '@shared/gamification';

const ROUNDS = 10;

export default function CaptainChallenge() {
  const { allowedItems } = useSection();
  const allowedIds = useMemo(() => new Set(allowedItems.map((i) => i.id)), [allowedItems]);
  const all = useMemo(() => generateMenuQuestions(Date.now() % 100000).filter((q) => (!q.menuItemId || allowedIds.has(q.menuItemId)) && (['guest', 'ingredient', 'tf'].includes(q.type) || q.id.startsWith('menu_desc_') || q.id.startsWith('menu_trap_'))), [allowedIds]);
  const [round, setRound] = useState(() => shuffle(all, Math.random).slice(0, ROUNDS));
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | boolean | null>(null);
  const [score, setScore] = useState(0);
  const { update, progress } = useProgress();
  const { play } = usePrefs();
  const q = round[i];
  const done = i >= round.length;

  async function answer(a: number | boolean) {
    if (picked !== null) return;
    setPicked(a);
    const ok = a === q.correct;
    play(ok ? 'ok' : 'bad');
    if (ok) setScore((s) => s + 1);
    if (ok) await update(() => ({}), XP_RULES.challengeCorrect);
  }
  async function next() {
    setPicked(null);
    const ni = i + 1;
    setI(ni);
    if (ni >= round.length) {
      play('done');
      if (score > (progress.challengeBest ?? 0)) await update(() => ({ challengeBest: score }));
    }
  }
  function restart() { setRound(shuffle(all, Math.random).slice(0, ROUNDS)); setI(0); setScore(0); setPicked(null); }

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title="تحدي الكابتن" subtitle="هل تعرف ما يجب سؤال الضيف عنه؟ ما يُقدَّم مع كل طبق؟" icon={<Crown className="size-6" />} actions={<Link to="/menu"><Button variant="secondary" size="sm">رجوع</Button></Link>} />
      <Card>
        <div className="flex justify-between text-sm text-muted mb-2"><span>السؤال <span className="num">{Math.min(i + 1, ROUNDS)}/{ROUNDS}</span></span><span>النتيجة <span className="num">{score}</span> · أفضل نتيجة <span className="num">{progress.challengeBest ?? 0}</span></span></div>
        <Progress value={(i / ROUNDS) * 100} tone="gold" />
      </Card>
      {done ? (
        <Card className="mt-4 text-center">
          <p className="text-4xl font-extrabold num">{score}/{ROUNDS}</p>
          <p className="mt-2 text-muted">{score >= 8 ? 'أداء كابتن محترف!' : score >= 5 ? 'جيد — راجع الأصناف التي أخطأت فيها.' : 'استمر في التدريب بالبطاقات التعليمية.'}</p>
          <Button className="mt-4" onClick={restart}><RotateCcw className="size-4" />تحدٍ جديد</Button>
        </Card>
      ) : (
        <Card className="mt-4">
          <Badge tone="neutral">{q.reference}</Badge>
          <p className="mt-3 text-lg font-bold">{q.prompt}</p>
          <div className="mt-4 grid gap-2">
            {q.type === 'tf' ? [true, false].map((v) => (
              <button key={String(v)} onClick={() => answer(v)} disabled={picked !== null} className={cx('rounded-lg border px-3 py-3 text-start font-semibold', picked !== null && v === q.correct ? 'border-ok bg-teal-soft text-ok' : picked === v ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal')}>{v ? 'صح' : 'خطأ'}</button>
            )) : q.choices!.map((c, idx) => (
              <button key={idx} onClick={() => answer(idx)} disabled={picked !== null} className={cx('rounded-lg border px-3 py-3 text-start text-sm font-semibold', picked !== null && idx === q.correct ? 'border-ok bg-teal-soft text-ok' : picked === idx ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal')}>{c}</button>
            ))}
          </div>
          {picked !== null && <><p className="mt-3 rounded-lg bg-surface-2 p-3 text-sm">{q.explanation}</p><Button className="mt-3 w-full" onClick={next}>التالي</Button></>}
        </Card>
      )}
    </div>
  );
}
