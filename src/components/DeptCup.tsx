import { useEffect } from 'react';
import { Trophy } from 'lucide-react';
import { call, IS_DEMO } from '@/lib/firebase';
import { useDocData } from '@/lib/hooks';
import { useMyBranch } from '@/lib/branch';
import { Card, cx } from '@/components/ui';
import { CUP_ORDER, CUP_TEAMS, cupTeam, weekStart, type DeptRow } from '@shared/competition';
import { localDate } from '@shared/dates';

/** This week's section cup: bar vs floor vs kitchen … inside the branch (fair: averages, not totals). */
export function DeptCup({ positionId }: { positionId?: string | null; compact?: boolean }) {
  const from = weekStart(localDate());
  const { data } = useDocData<{ rows: DeptRow[]; branches?: Record<string, DeptRow[]> }>(`leaderboard/week_${from}`);
  const branch = useMyBranch();
  useEffect(() => { if (IS_DEMO) call('refreshLeaderboardNow').catch(() => undefined); }, []);
  // Older saved boards had 3 teams: always show all four sections.
  const saved = (branch && data?.branches ? data.branches[branch] : data?.rows) ?? [];
  if (!data) return null;
  const rows: DeptRow[] = [...saved, ...CUP_ORDER.filter((t) => !saved.some((r) => r.group === t)).map((t) => ({ group: t, label: CUP_TEAMS[t], members: 0, trainedDays: 0, accuracy: 0, participation: 0, score: 0 }))];
  const mine = positionId === undefined ? null : cupTeam(positionId);
  const myIdx = rows.findIndex((r) => r.group === mine);
  const medal = ['🥇', '🥈', '🥉'];
  return (
    <Card title={<span className="flex items-center gap-2"><Trophy className="size-5 text-gold" />كاس الأقسام: صالة · بار · مطبخ · فطير</span>}
      subtitle={mine && myIdx === 0 ? 'قسمك في الأول! حافظوا عليه 🏆' : mine && myIdx > 0 ? `قسمك رقم ${myIdx + 1} — تدريبك النهارده بيرفع قسمك كله` : 'النتيجة = 70% دقة الإجابات + 30% الالتزام بالتدريب اليومي'}>
      <ol className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.group} className={cx('flex items-center gap-3 rounded-xl border p-2', r.group === mine ? 'border-teal bg-teal-soft/50' : 'border-line')}>
            <span className="w-7 text-center text-xl">{r.members ? (medal[i] ?? <span className="num text-sm font-bold text-muted">{i + 1}</span>) : <span className="text-sm text-muted">—</span>}</span>
            <div className="flex-1 min-w-0">
              <p className="font-bold">{r.label}{r.group === mine && ' (قسمك)'}</p>
              <p className="text-xs text-muted">{r.members ? `دقة ${r.accuracy}% · التزام ${r.participation}% · ${r.members} موظف` : 'لسه مفيش موظفين في القسم ده'}</p>
            </div>
            <span className="num text-lg font-extrabold text-teal">{r.score}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
