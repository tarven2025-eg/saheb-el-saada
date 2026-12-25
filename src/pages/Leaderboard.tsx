import { useEffect } from 'react';
import { Trophy, Flame } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useDocData } from '@/lib/hooks';
import { ALL, ofBranch, useBranch, useMyBranch } from '@/lib/branch';
import { call } from '@/lib/firebase';
import { Card, Empty, PageHeader, cx } from '@/components/ui';
import { KotaAvatar } from '@/components/Kota';
import { DeptCup } from '@/components/DeptCup';
import { MonthlyChallenge } from '@/components/MonthlyChallenge';
import { monthLabel } from '@/lib/format';
import { localDate, monthKey } from '@shared/dates';

type Row = { eid: string; branchId?: string; name: string; position: string; xp: number; streak: number; badges: number; days?: number; won?: boolean };

export default function Leaderboard() {
  const { eid } = useAuth();
  const month = monthKey(localDate());
  const { data } = useDocData<{ rows: Row[] }>(`leaderboard/${month}`);
  useEffect(() => { call('refreshLeaderboardNow').catch(() => undefined); }, []);
  const { multi, selected, nameOf } = useBranch();
  const rows = ofBranch(data?.rows, useMyBranch()); // everyone races the people of his own branch
  const me = rows.findIndex((r) => r.eid === eid);
  const medal = ['🥇', '🥈', '🥉'];
  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title="لوحة الأبطال" subtitle={`ترتيب ${monthLabel(month)} حسب نقاط تدريب اليوم (10 لكل إجابة صح + 10 لكل يوم) — السلسلة بتتحسب بس للأيام اللي جبت فيها 60% أو أكتر`} icon={<Trophy className="size-6" />} />
      <div className="mb-4"><MonthlyChallenge /></div>
      <div className="mb-4"><DeptCup /></div>
      <Card className="mb-4">
        <div className="flex items-center gap-3">
          <KotaAvatar size={48} />
          <p className="text-sm">{me === 0 ? 'إنت الأول يا بطل! كمّل كده 🏆' : me > 0 ? `إنت رقم ${me + 1}. ${rows[me - 1].name} قدامك بـ ${rows[me - 1].xp - rows[me].xp} نقطة بس… هتسيبه؟ 😏` : 'ابدأ تدريب النهارده وادخل الترتيب 💪'}</p>
        </div>
      </Card>
      {rows.length === 0 ? <Empty title="لسه محدش بدأ الشهر ده" /> : (
        <ol className="space-y-2">
          {rows.map((r, i) => (
            <li key={r.eid} className={cx('flex items-center gap-3 rounded-2xl border p-3', r.eid === eid ? 'border-teal bg-teal-soft/50' : 'border-line bg-surface', i < 3 && 'shadow-sm')}>
              <span className="w-8 text-center text-2xl">{medal[i] ?? <span className="num text-base font-bold text-muted">{i + 1}</span>}</span>
              <div className="flex-1 min-w-0"><p className="font-bold truncate">{r.name}{r.eid === eid && ' (إنت)'}</p><p className="text-xs text-muted">{r.position}{multi && selected === ALL ? ` · ${nameOf(r.branchId)}` : ''}{r.days ? <> · <span className="num">{r.days}</span> يوم تدريب</> : null}</p></div>
              {r.won && <span title="كسب تحدي الشهر" className="rounded-full bg-gold-soft px-2 py-0.5 text-xs font-bold text-gold">🏆 التحدي</span>}
              {r.streak > 0 && <span className="flex items-center gap-0.5 text-xs font-bold text-gold"><Flame className="size-4" />{r.streak}</span>}
              <span className="num text-lg font-extrabold text-teal">{r.xp}<span className="text-xs text-muted"> XP</span></span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
