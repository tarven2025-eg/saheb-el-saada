import { useMemo, useState } from 'react';
import { Swords, RotateCcw, Lightbulb } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { usePrefs } from '@/lib/prefs';
import { Button, Card, PageHeader, cx } from '@/components/ui';
import { scenariosFor, type Scenario } from '@shared/scenarios';
import { growthPositions } from '@shared/positionFocus';
import { shuffle } from '@shared/exam';

interface Round { s: Scenario; order: number[] }
const deal = (list: Scenario[]): Round[] => shuffle(list, Math.random).slice(0, 8).map((s) => ({ s, order: shuffle([0, 1, 2, 3], Math.random) }));

export default function Scenarios() {
  const { employee, can } = useAuth();
  const { play } = usePrefs();
  const pid = employee?.positionId;
  const pool = useMemo(() => {
    const seen = new Set<string>();
    return [...scenariosFor(pid, { all: can('manager') }), ...growthPositions(pid).flatMap((g) => scenariosFor(g))].filter((s) => !seen.has(s.id) && (seen.add(s.id), true));
  }, [pid, can]);
  const [rounds, setRounds] = useState(() => deal(pool));
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [ok, setOk] = useState(0);
  const r = rounds[i];

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title="مواقف الشغل" subtitle={`لو حصل كده… تعمل إيه؟ ${pool.length} موقف حقيقي من قسمك`} icon={<Swords className="size-6" />} />
      {!r ? (
        <Card>
          <p className="font-bold">خلصت! تصرفت صح في {ok} من {rounds.length} مواقف.</p>
          <Button className="mt-3" onClick={() => { setRounds(deal(pool)); setI(0); setOk(0); setPicked(null); }}><RotateCcw className="size-4" />مواقف تانية</Button>
        </Card>
      ) : (
        <Card title={r.s.title} subtitle={`موقف ${i + 1} من ${rounds.length} · صح ${ok}`}>
          <p className="mb-3 rounded-xl bg-gold-soft/60 p-3 font-semibold leading-7">{r.s.situation}</p>
          <p className="mb-2 text-sm text-muted">تعمل إيه؟</p>
          <div className="grid gap-2">
            {r.order.map((k) => (
              <button key={k} disabled={picked !== null}
                onClick={() => { setPicked(k); const good = k === r.s.best; play(good ? 'ok' : 'bad'); if (good) setOk(ok + 1); }}
                className={cx('rounded-lg border px-3 py-2 text-start text-sm font-semibold leading-6', picked !== null && k === r.s.best ? 'border-ok bg-teal-soft text-ok' : picked === k ? 'border-crimson bg-crimson-soft text-crimson' : 'border-line hover:border-teal')}>{r.s.choices[k]}</button>
            ))}
          </div>
          {picked !== null && (
            <div className="mt-3 space-y-2">
              <p className="flex gap-2 text-sm leading-6"><Lightbulb className="size-4 shrink-0 text-gold mt-1" />{r.s.why}</p>
              <Button onClick={() => { setI(i + 1); setPicked(null); }}>التالي</Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
