import { useMemo, useState } from 'react';
import { Target, CheckCircle2, XCircle } from 'lucide-react';
import { useProgress } from '@/lib/hooks';
import { usePrefs } from '@/lib/prefs';
import { Card, cx } from '@/components/ui';
import { localDate } from '@shared/dates';
import { focusMenuItems } from '@shared/positionFocus';
import { proQuestions } from '@shared/proKnowledge';
import { XP_RULES } from '@shared/gamification';
import { mulberry32, shuffle } from '@shared/exam';
import { practiceQuestion } from '@shared/menuQuestions';

/** Today's one question: from his own part of the menu, or from his department's craft if he has no menu (steward, stores). */
export function DailyChallenge({ positionId }: { positionId?: string | null }) {
  const today = localDate();
  const { progress, update } = useProgress();
  const { play } = usePrefs();
  const seed = Number(today.replace(/-/g, ''));
  const q = useMemo(() => {
    const rand = mulberry32(seed);
    const items = focusMenuItems(positionId);
    if (items.length) return practiceQuestion(rand, items);
    const pro = proQuestions().filter((x) => x.type === 'mcq' && x.positions?.includes(positionId ?? ''));
    if (!pro.length) return practiceQuestion(rand);
    const p = pro[Math.floor(rand() * pro.length)];
    const order = shuffle(p.choices!.map((_, i) => i), rand);
    return { prompt: p.prompt, choices: order.map((i) => p.choices![i]), correctIndex: order.indexOf(p.correct as number) };
  }, [seed, positionId]);
  const hasMenu = useMemo(() => focusMenuItems(positionId).length > 0, [positionId]);
  const done = progress.exercisesDone?.[`daily_${today}`];
  const [picked, setPicked] = useState<number | null>(null);
  async function answer(i: number) {
    if (done || picked != null) return;
    setPicked(i);
    const ok = i === q.correctIndex;
    play(ok ? 'ok' : 'bad');
    await update((p) => ({ exercisesDone: { ...p.exercisesDone, [`daily_${today}`]: { at: today, score: ok ? 1 : 0 } } }), ok ? XP_RULES.challengeCorrect * 2 : 2);
  }
  const shown = done ? (done.score ? q.correctIndex : -1) : picked;
  return (
    <Card title={<span className="flex items-center gap-2"><Target className="size-4 text-gold" />تحدي الوردية اليومي</span>} subtitle={`سؤال واحد يوميًا ${hasMenu ? 'من المنيو الرسمي' : 'من شغل قسمك'} — تدريب تحفيزي لا يدخل في التقييم الرسمي`}>
      <p className="mb-3 font-semibold">{q.prompt}</p>
      <div className="grid grid-cols-2 gap-2">
        {q.choices.map((c, i) => (
          <button key={i} disabled={!!done || picked != null} onClick={() => answer(i)}
            className={cx('rounded-lg border px-3 py-2 text-sm font-semibold text-start transition',
              shown != null && i === q.correctIndex ? 'border-ok bg-teal-soft text-ok' : shown === i ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal')}>
            {c}
          </button>
        ))}
      </div>
      {(done || picked != null) && <p className="mt-3 text-sm text-muted">{(done?.score ?? (picked === q.correctIndex ? 1 : 0)) ? <span className="text-ok flex items-center gap-1"><CheckCircle2 className="size-4" />إجابة صحيحة! عد غدًا لتحدٍ جديد.</span> : <span className="text-crimson flex items-center gap-1"><XCircle className="size-4" />الإجابة الصحيحة: {q.choices[q.correctIndex]}</span>}</p>}
    </Card>
  );
}

