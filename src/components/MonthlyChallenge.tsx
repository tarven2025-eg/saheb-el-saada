import { Link } from 'react-router-dom';
import { Target, Gift } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useDocData } from '@/lib/hooks';
import { ofBranch, useMyBranch } from '@/lib/branch';
import { Card } from '@/components/ui';
import { monthLabel } from '@/lib/format';
import { localDate, monthKey, dayInMonth } from '@shared/dates';
import { challengeProgress, themeOf, withChallengeDefaults, type ChallengeConfig } from '@shared/challenge';

type Row = { eid: string; branchId?: string; days?: number; accuracy?: number; won?: boolean };
type Board = { rows: Row[]; challenge?: ChallengeConfig & { topicAr: string; icon: string; winners: number } };

/** "تحدي الشهر": the month's theme, the goal, the prize and the employee's own progress. */
export function MonthlyChallenge({ compact }: { compact?: boolean }) {
  const { eid } = useAuth();
  const today = localDate();
  const month = monthKey(today);
  const { data } = useDocData<Board>(`leaderboard/${month}`);
  const { data: saved } = useDocData<Partial<ChallengeConfig>>('systemSettings/challenge');
  const cfg = withChallengeDefaults(data?.challenge ?? saved);
  const theme = themeOf(month, withChallengeDefaults(saved ?? data?.challenge));
  const me = data?.rows?.find((r) => r.eid === eid);
  const p = challengeProgress(me?.days ?? 0, me?.accuracy ?? 0, me ? 100 : 0, cfg);
  const daysLeft = dayInMonth(today).left;
  const winners = ofBranch(data?.rows, useMyBranch()).filter((r) => r.won).length;
  const body = (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gold-soft text-2xl">{theme.icon}</span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-gold">تحدي {monthLabel(month)}</p>
          <p className="font-bold">موضوع الشهر: {theme.nameAr}</p>
          <p className="text-xs text-muted">كل يوم في تدريبك سؤال من موضوع الشهر. اتدرب <b className="num">{cfg.targetDays}</b> يوم بدقة <b className="num">{cfg.minAccuracy}%</b> أو أكتر وتكسب التحدي.</p>
        </div>
      </div>
      {cfg.prizeAr && <p className="flex items-center gap-2 rounded-xl bg-gold-soft px-3 py-2 text-sm font-semibold"><Gift className="size-4 text-gold" />الجايزة: {cfg.prizeAr}</p>}
      {eid ? (
        <div>
          <div className="mb-1 flex justify-between text-xs font-semibold"><span>{p.won ? '🏆 كسبت التحدي!' : <>اتدربت <span className="num">{p.days}</span> من <span className="num">{cfg.targetDays}</span> يوم</>}</span><span className="num">دقتك {p.accuracy}%</span></div>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-2"><div className={`h-full rounded-full ${p.won ? 'bg-gold' : 'bg-teal'}`} style={{ width: `${p.pct}%`, transition: 'width 1s' }} /></div>
          {!p.won && <p className="mt-1 text-xs text-muted">فاضل <span className="num">{Math.max(0, daysLeft)}</span> يوم في الشهر{p.accuracy < cfg.minAccuracy && p.days > 0 ? ` — ركّز، الدقة لازم توصل ${cfg.minAccuracy}%` : ''}.</p>}
        </div>
      ) : null}
      <p className="text-xs text-muted"><span className="num">{winners}</span> {winners === 1 ? 'واحد كسب' : 'كسبوا'} التحدي لحد دلوقتي.</p>
    </div>
  );
  if (compact) return <Link to="/leaderboard" className="block"><Card title={<span className="flex items-center gap-2"><Target className="size-5 text-gold" />تحدي الشهر</span>}>{body}</Card></Link>;
  return <Card title={<span className="flex items-center gap-2"><Target className="size-5 text-gold" />تحدي الشهر</span>}>{body}</Card>;
}
