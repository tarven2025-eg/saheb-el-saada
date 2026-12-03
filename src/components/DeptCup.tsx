import { useEffect } from 'react';
import { Trophy } from 'lucide-react';
import { call, IS_DEMO } from '@/lib/firebase';
import { useDocData } from '@/lib/hooks';
import { Card, cx } from '@/components/ui';
import { weekStart, type DeptRow } from '@shared/competition';
import { focusGroup } from '@shared/positionFocus';
import { localDate } from '@shared/dates';

/** This week's section cup: bar vs floor vs kitchen … (fair: averages, not totals). */
export function DeptCup({ positionId, compact }: { positionId?: string | null; compact?: boolean }) {
  const from = weekStart(localDate());
  const { data } = useDocData<{ rows: DeptRow[] }>(`leaderboard/week_${from}`);
  useEffect(() => { if (IS_DEMO) call('refreshLeaderboardNow').catch(() => undefined); }, []);
  const rows = data?.rows ?? [];
  if (!rows.length) return null;
  const mine = positionId === undefined ? null : focusGroup(positionId);
  const myIdx = rows.findIndex((r) => r.group === mine);
  const medal = ['🥇', '🥈', '🥉'];
  return (
    <Card title={<span className="flex items-center gap-2"><Trophy className="size-5 text-gold" />كاس الأقسام — الأسبوع ده</span>}
      subtitle={mine && myIdx === 0 ? 'قسمك في الأول! حافظوا عليه 🏆' : mine && myIdx > 0 ? `قسمك رقم ${myIdx + 1} — تدريبك النهارده بيرفع قسمك كله` : 'النتيجة = 70% دقة الإجابات + 30% الالتزام بالتدريب اليومي'}>
      <ol className="space-y-2">
        {(compact ? rows.slice(0, 4) : rows).map((r, i) => (
          <li key={r.group} className={cx('flex items-center gap-3 rounded-xl border p-2', r.group === mine ? 'border-teal bg-teal-soft/50' : 'border-line')}>
            <span className="w-7 text-center text-xl">{medal[i] ?? <span className="num text-sm font-bold text-muted">{i + 1}</span>}</span>
            <div className="flex-1 min-w-0">
              <p className="font-bold">{r.label}{r.group === mine && ' (قسمك)'}</p>
              <p className="text-xs text-muted">دقة {r.accuracy}% · التزام {r.participation}% · {r.members} موظف</p>
            </div>
            <span className="num text-lg font-extrabold text-teal">{r.score}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
