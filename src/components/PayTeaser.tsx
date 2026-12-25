import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, ChevronLeft, CheckCircle2, Circle, Zap, Target } from 'lucide-react';
import { call } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { useDocData, useRestaurantProfile } from '@/lib/hooks';
import { CountUp, cx } from '@/components/ui';
import { fmtNum } from '@/lib/format';
import { localDate } from '@shared/dates';
import { DAILY_LENGTH_AR } from '@shared/daily';
import { missionWeek } from '@shared/mission';
import type { PayResult } from '@shared/pay';

type MyPay = PayResult & { enabled: boolean };

/**
 * What keeps the bonus safe today: the daily drill and the weekly mission.
 * Framed as "keep what is already yours" (loss aversion) with a clear, short to-do (goal gradient).
 */
export function TodayPlan({ light }: { light?: boolean }) {
  // The plan protects the incentive only where the KPI pays; elsewhere it is just the day's training.
  const money = useRestaurantProfile().profile.evalMode === 'kpi_bonus';
  const { eid } = useAuth();
  const today = localDate();
  const drill = useDocData<{ status: string }>(eid ? `dailyDrills/${eid}_${today}` : null);
  const mission = useDocData<{ best: number | null; status: string; attemptsUsed?: number }>(eid ? `missions/${eid}_${missionWeek(today)}` : null);
  const dailyDone = drill.data?.status === 'done';
  const mBest = mission.data?.best ?? null;
  // Done = a good score, or no attempts left. A low score with an attempt left stays open ("raise it").
  const missionDone = mBest != null && (mBest >= 80 || (mission.data?.attemptsUsed ?? 0) >= 2);
  const items: { done: boolean; to: string; icon: ReactNode; text: string }[] = [
    { done: dailyDone, to: '/daily', icon: <Zap className="size-4" />, text: dailyDone ? 'تدريب النهارده خلص' : `تدريب النهارده (${DAILY_LENGTH_AR})` },
    { done: missionDone, to: '/mission', icon: <Target className="size-4" />, text: missionDone ? `مهمة الأسبوع: ${mBest}%` : mBest != null ? `مهمة الأسبوع ${mBest}% — علّيها في المحاولة التانية` : 'مهمة الأسبوع لسه مستنياك' },
  ];
  const n = items.filter((i) => i.done).length;
  return (
    <div className={cx('rounded-xl p-3', light ? 'bg-white/15' : 'glass')}>
      <div className="mb-2 flex items-center justify-between text-xs font-bold"><span>{money ? 'عشان حافزك يفضل كامل' : 'تدريبك النهارده'}</span><span className="num">{n}/{items.length}</span></div>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {items.map((i) => (
          <Link key={i.to} to={i.to} onClick={(e) => e.stopPropagation()} className={cx('press flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold', light ? 'bg-white/15 hover:bg-white/25' : 'bg-surface-2/60 hover:bg-surface-2', i.done && 'opacity-80')}>
            {i.done ? <CheckCircle2 className="size-4 shrink-0" /> : <Circle className="size-4 shrink-0" />}
            <span className={cx('min-w-0 flex-1', i.done && 'line-through decoration-2')}>{i.text}</span>
            {!i.done && i.icon}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** The salary, always on the gold "money" panel: total, KPI bonus bar, what is still at stake, and today's plan. */
export function PayHero({ d, title, children, plan = true }: { d: MyPay; title?: ReactNode; children?: ReactNode; plan?: boolean }) {
  const pct = d.kpiBonusMax > 0 ? Math.round((d.kpiBonusEarned / d.kpiBonusMax) * 100) : 0;
  const atStake = Math.max(0, d.kpiBonusMax - d.kpiBonusEarned);
  const a = d.accrual;
  const minus = d.lines.filter((l) => l.amount < 0).reduce((s, l) => s - l.amount, 0);
  return (
    <div className="pay-hero rounded-2xl p-5">
      <p className="flex items-center gap-1.5 text-sm font-semibold opacity-90"><Wallet className="size-4" />{title ?? (a ? 'فلوسي — اتجمعلك لحد دلوقتي' : 'فلوسي — المتوقع الشهر ده')}</p>
      <p className="money my-1 text-5xl font-extrabold"><CountUp value={d.total} /> <span className="text-xl font-bold">جنيه</span></p>
      {a && (
        <div className="mt-2">
          {a.addedToday > 0 && <p className="text-sm font-bold">✨ +{fmtNum(a.addedToday)} جنيه يوميتك اتضافت النهارده</p>}
          <div className="mt-1.5 mb-1 flex justify-between text-xs font-bold"><span>يوم {a.daysDone} من {a.daysTotal}</span><span className="num">{fmtNum(a.perDay)} جنيه كل شيفت</span></div>
          <div className="h-2.5 overflow-hidden rounded-full bg-black/20"><div className="h-full rounded-full bg-white/80" style={{ width: `${Math.round((a.daysDone / a.daysTotal) * 100)}%`, transition: 'width 1.2s' }} /></div>
          {minus > 0 && <p className="mt-1.5 text-xs font-semibold opacity-90">بعد خصم {fmtNum(minus)} جنيه (سلف / جزاءات) — التفاصيل تحت</p>}
        </div>
      )}
      {d.kpiBonusMax > 0 && (
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-xs font-bold"><span>حافز الـ KPI</span><span className="num">{fmtNum(d.kpiBonusEarned)} من {fmtNum(d.kpiBonusMax)}</span></div>
          <div className="h-3 overflow-hidden rounded-full bg-black/20"><div className="shimmer-bar h-full rounded-full bg-gradient-to-l from-[#fff3d6] to-[#ffd27a]" style={{ width: `${pct}%`, transition: 'width 1.2s' }} /></div>
          {atStake > 0
            ? <p className="mt-2 text-sm font-bold">⚠️ لسه {fmtNum(atStake)} جنيه من حافزك ممكن تخسرهم. خدهم بالتدريب كل يوم.</p>
            : <p className="mt-2 text-sm font-bold">🏆 حافزك كامل! حافظ عليه لآخر الشهر.</p>}
          {d.nextTier && <p className="text-xs opacity-90">وصّل الـ KPI لـ {d.nextTier.atScore}% ({d.nextTier.gradeAr}) = +{fmtNum(d.nextTier.extra)} جنيه زيادة</p>}
        </div>
      )}
      {plan && <div className="mt-3"><TodayPlan light /></div>}
      {children}
    </div>
  );
}

/** Home card: expected pay this month on the gold panel. */
export function PayTeaser() {
  const [d, setD] = useState<MyPay | null | false>(null);
  useEffect(() => {
    const load = () => call<MyPay>('myPay').then(setD).catch(() => setD(false));
    load();
    const t = setInterval(load, 5 * 60_000);
    return () => clearInterval(t);
  }, []);
  if (d === null) return null;
  if (!d || !d.enabled || !d.hasRate) return <TodayPlan />;
  return (
    <PayHero d={d}>
      <Link to="/pay" className="mt-3 flex items-center justify-end gap-1 text-sm font-bold underline-offset-2 hover:underline">تفاصيل فلوسي<ChevronLeft className="size-4" /></Link>
    </PayHero>
  );
}
