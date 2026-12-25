import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Zap, ClipboardCheck, Wallet, CalendarClock, UserRound, ChevronLeft, PartyPopper, History } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useProgress, useRestaurantProfile } from '@/lib/hooks';
import { CountUp, cx } from '@/components/ui';
import { PayTeaser } from '@/components/PayTeaser';
import { MyOffDays } from '@/components/MyOffDays';
import { TRAINING_ONLY_PAGES } from '@/components/Layout';
import { localDate } from '@shared/dates';
import { DAILY_LENGTH_AR } from '@shared/daily';
import { buildQueue, masteryPercent } from '@shared/srs';
import { focusMenuItems, hasMenuToLearn } from '@shared/positionFocus';
import { levelOf } from '@shared/gamification';
import { positionById, isTrainingOnly } from '@shared/roles';

export type Tile = { to: string; icon: ReactNode; title: string; sub: string; color: string };

export const TILE_BG = {
  teal: 'bg-gradient-to-br from-teal to-teal-2',
  gold: 'bg-gradient-to-br from-gold to-gold-2',
  coral: 'bg-gradient-to-br from-coral to-gold-2',
  green: 'bg-gradient-to-br from-[#23855a] to-teal-2',
  blue: 'bg-gradient-to-br from-teal-2 to-[#3b82f6]',
  crimson: 'bg-gradient-to-br from-crimson to-coral',
  purple: 'bg-gradient-to-br from-[#7c5cc4] to-teal-2',
};

/** Cashier / kitchen only see the training pages. */
export function useAllowed() {
  const { employee, restaurant } = useAuth();
  const limited = isTrainingOnly(employee?.positionId, restaurant?.id);
  return (to: string) => !limited || TRAINING_ONLY_PAGES.some((p) => p !== '/' && (to === p || to.startsWith(p + '/')));
}

export function TileGrid({ tiles, big }: { tiles: Tile[]; big?: boolean }) {
  return (
    <section className={cx('grid gap-3', big ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4')}>
      {tiles.map((t, i) => (
        <Link key={t.to} to={t.to} style={{ animationDelay: `${0.04 * i}s` }} className={cx('lift press group flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface/95 text-center hover:border-teal [animation:rise_.5s_cubic-bezier(.2,.8,.2,1)_both]', big ? 'p-5' : 'p-4')}>
          <span className={cx('grid place-items-center rounded-2xl text-white shadow-md transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6', big ? 'size-16' : 'size-14', t.color)}>{t.icon}</span>
          <span className={cx('font-bold', big ? 'text-lg' : 'text-base')}>{t.title}</span>
          <span className="text-xs text-muted">{t.sub}</span>
        </Link>
      ))}
    </section>
  );
}

/** Staff home: one clear "do this now" button, then a few big sections. Everything else lives inside its section. */
export function StaffHome() {
  const kpiMoney = useRestaurantProfile().profile.evalMode === 'kpi_bonus';
  const { employee, restaurant } = useAuth();
  const { progress } = useProgress();
  const allowed = useAllowed();
  const today = localDate();
  const items = useMemo(() => focusMenuItems(employee?.positionId).map((i) => i.id), [employee?.positionId]);
  const due = buildQueue(items, progress.cards ?? {}, today, { limit: 999, newLimit: 0 }).length;
  const mastery = masteryPercent(progress.cards ?? {}, items);
  const lvl = levelOf(progress.xp ?? 0);
  const firstName = (employee?.fullName ?? '').split(/\s+/)[0];
  const trainedToday = progress.lastActiveDay === today;
  const limited = isTrainingOnly(employee?.positionId, restaurant?.id);

  const mission = !trainedToday
    ? { to: '/daily', title: 'تدريب النهارده', sub: `${DAILY_LENGTH_AR} بس — دوس وابدأ`, icon: <Zap className="size-8" /> }
    : due > 0
      ? { to: '/menu/flashcards', title: `راجع ${due} صنف`, sub: 'عشان ميطيروش من دماغك', icon: <BookOpen className="size-8" /> }
      : null;

  const tiles: Tile[] = [
    { to: '/menu', icon: <BookOpen className="size-8" />, title: 'حفظ المنيو', sub: items.length ? `حافظ ${mastery}%` : 'المنيو والأصناف', color: TILE_BG.teal },
    { to: '/section/training', icon: <Zap className="size-8" />, title: 'التدريبات', sub: 'دروس ومواقف وتحديات', color: TILE_BG.coral },
    { to: '/section/tests', icon: <ClipboardCheck className="size-8" />, title: 'الاختبارات', sub: 'امتحانات وتقييمي وشهاداتي', color: TILE_BG.purple },
    { to: '/pay', icon: <Wallet className="size-8" />, title: 'فلوسي', sub: kpiMoney ? 'مرتبي وحافزي' : 'مرتبي بالتفصيل', color: TILE_BG.gold },
    { to: '/requests', icon: <CalendarClock className="size-8" />, title: 'أجازاتي وطلباتي', sub: 'أجازة · تبديل شيفت', color: TILE_BG.blue },
    limited
      ? { to: '/daily/history', icon: <History className="size-8" />, title: 'سجل تدريبي', sub: 'اللي خلصته', color: TILE_BG.green }
      : { to: '/profile', icon: <UserRound className="size-8" />, title: 'ملفي', sub: 'بياناتي ومستوايا', color: TILE_BG.green },
  ].filter((t) => allowed(t.to) && (t.to !== '/menu' || hasMenuToLearn(employee?.positionId)));

  return (
    <div className="space-y-5 stagger">
      <section className="hero-glass relative overflow-hidden rounded-3xl p-5 text-white shadow-[0_20px_40px_-24px_var(--teal)]">
        <span aria-hidden className="pointer-events-none absolute -top-16 -end-10 size-56 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white/85">أهلًا يا</p>
            <h1 className="truncate text-3xl font-bold">{firstName || employee?.fullName || ''}</h1>
            <p className="mt-1 text-xs text-white/80">{positionById(employee?.positionId)?.titleAr}</p>
          </div>
          <div className="shrink-0 text-center">
            <p className="text-[11px] text-white/80">المستوى</p>
            <p className="text-3xl font-extrabold num"><CountUp value={lvl.level} ms={600} /></p>
            <p className="text-xs font-semibold"><span className="flame">🔥</span> <span className="num">{progress.streak ?? 0}</span> يوم</p>
          </div>
        </div>

        {mission ? (
          <Link to={mission.to} className="press relative mt-4 flex items-center gap-4 rounded-2xl bg-white dark:bg-[#efe6d4] p-4 text-[#1d1f1c] shadow-lg">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-gold to-gold-2 text-white">{mission.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold text-teal">مهمتك النهارده 👇</span>
              <span className="block text-xl font-extrabold">{mission.title}</span>
              <span className="block text-xs text-[#6b6b66]">{mission.sub}</span>
            </span>
            <ChevronLeft className="size-6 shrink-0 text-teal" />
          </Link>
        ) : (
          <div className="relative mt-4 flex items-center gap-3 rounded-2xl bg-white/15 p-4">
            <PartyPopper className="size-8 shrink-0" />
            <p className="text-sm font-semibold">خلصت مهمة النهارده 👏 عايز تزود؟ ادخل على «التدريبات».</p>
          </div>
        )}
      </section>

      <MyOffDays />
      <TileGrid tiles={tiles} big />
      {!limited && <PayTeaser />}
    </div>
  );
}
