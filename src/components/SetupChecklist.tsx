import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, Rocket } from 'lucide-react';
import { call } from '@/lib/firebase';
import { Card, Progress, cx } from '@/components/ui';

interface Step { id: string; titleAr: string; done: boolean; link: string; hint: string }

/** "Ready in 10 minutes": what is left before the restaurant is fully running. Hides itself when everything is done. */
export function SetupChecklist({ always }: { always?: boolean }) {
  const [steps, setSteps] = useState<Step[] | null>(null);
  useEffect(() => { call<{ steps: Step[] }>('getSetupProgress', {}).then((r) => setSteps(r.steps)).catch(() => undefined); }, []);
  if (!steps) return null;
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length && !always) return null;
  const next = steps.find((s) => !s.done);
  return (
    <Card className="mb-4" title={<span className="flex items-center gap-2"><Rocket className="size-4 text-gold" />جهّز مطعمك في 10 دقايق</span>}
      subtitle={done === steps.length ? 'كله جاهز 👏' : `خلصت ${done} من ${steps.length} — كل خطوة ناقصة = موظفين مش بيتدربوا النهارده`}>
      <Progress value={(done / steps.length) * 100} tone="gold" />
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {steps.map((s) => (
          <li key={s.id}>
            <Link to={s.link} className={cx('flex items-start gap-2 rounded-xl border p-2.5 text-sm hover:border-teal', s.id === next?.id ? 'border-gold bg-gold-soft/40' : 'border-line')}>
              {s.done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" /> : <Circle className="mt-0.5 size-4 shrink-0 text-muted" />}
              <span className="min-w-0"><span className={cx('block font-bold', s.done && 'text-muted line-through')}>{s.titleAr}</span>{!s.done && <span className="block text-xs text-muted">{s.hint}</span>}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
