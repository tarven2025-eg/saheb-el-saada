import { useMemo, useState } from 'react';
import { MonthlyChallenge } from '@/components/MonthlyChallenge';
import { PayTeaser } from '@/components/PayTeaser';
import { WeekCard } from '@/components/WeekCard';
import { MyOffDays } from '@/components/MyOffDays';
import { Link } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { BookOpen, GraduationCap, Trophy, Target, Bell, ClipboardList, Zap, Sprout, BarChart3, Sparkles, CheckCircle2, XCircle, Wrench, ListChecks, Swords, Ear, Award, Lock } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection, useProgress } from '@/lib/hooks';
import { usePrefs } from '@/lib/prefs';
import { Badge, Button, Card, CountUp, Progress, Stat, cx } from '@/components/ui';
import { fmtNum, fmtPct, monthLabel } from '@/lib/format';
import { masteryPercent, isWeak, buildQueue } from '@shared/srs';
import { focusMenuItems, focusOf, myLessons } from '@shared/positionFocus';
import { DeptCup } from '@/components/DeptCup';
import { proDeptsFor, proTrack, proQuestions } from '@shared/proKnowledge';
import { levelOf, XP_RULES, BADGES } from '@shared/gamification';
import { localDate, monthKey, isoWeek, prevMonths } from '@shared/dates';
import { mulberry32, shuffle } from '@shared/exam';
import { practiceQuestion } from '@shared/menuQuestions';
import { careerLabel } from '@shared/career';
import { KotaCard } from '@/components/Kota';
import { positionById, roleLabel } from '@shared/roles';
import { promotionTarget } from '@/lib/promo';
import { GRADE_LABELS, type GradeKey } from '@shared/kpi';
import type { MonthlyKpiDoc } from '@shared/types';

/** Today's one question: from his own part of the menu, or from his department's craft if he has no menu (steward, stores). */
function DailyChallenge({ positionId }: { positionId?: string | null }) {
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
    <Card title={<span className="flex items-center gap-2"><Target className="size-4 text-gold" />تحدي الوردية اليومي</span>} subtitle="سؤال واحد يوميًا من المنيو الرسمي — تدريب تحفيزي لا يدخل في التقييم الرسمي">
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

const TILE_COLORS = ['bg-gradient-to-br from-coral to-gold-2', 'bg-gradient-to-br from-teal to-teal-2', 'bg-gradient-to-br from-gold to-gold-2', 'bg-gradient-to-br from-[#23855a] to-teal-2', 'bg-gradient-to-br from-teal-2 to-[#3b82f6]', 'bg-gradient-to-br from-crimson to-coral', 'bg-gradient-to-br from-[#7c5cc4] to-teal-2', 'bg-gradient-to-br from-gold-2 to-coral'];

function timeGreeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { text: 'صباح الفل', emoji: '☀️' };
  if (h >= 12 && h < 17) return { text: 'نهارك سعيد', emoji: '🌤️' };
  if (h >= 17 && h < 22) return { text: 'مساء الورد', emoji: '🌙' };
  return { text: 'سهرانين للآخر', emoji: '✨' };
}

/** One warm line that changes with how he's doing — encouragement, never blame. */
function moodLine({ streak, due, studiedToday, firstName }: { streak: number; due: number; studiedToday: boolean; firstName: string }) {
  const n = firstName || 'يا بطل';
  if (studiedToday && streak >= 7) return `${streak} يوم ورا بعض يا ${n}! إنت كده من نجوم المكان 🌟`;
  if (studiedToday) return `برافو يا ${n}، خلصت تدريب النهارده. كل يوم بتفرق 💪`;
  if (streak >= 3) return `${streak} أيام ورا بعض — متكسرهاش النهارده يا ${n} 🔥 أقل من دقيقة`;
  if (due > 0) return `في ${due} صنف مستنيين مراجعتك يا ${n} — يلا نخليهم في دماغك 🧠`;
  return `يومك حلو يا ${n} ✨ ابدأ بتدريب النهارده وخلّي قسمك يكسب الكاس`;
}

export default function Home() {
  const { employee, eid, role, can } = useAuth();
  const { progress } = useProgress();
  const today = localDate();
  const month = monthKey(today);
  const week = isoWeek(today);
  const lvl = levelOf(progress.xp ?? 0);
  const focus = focusOf(employee?.positionId);
  const MAIN_ITEMS = useMemo(() => focusMenuItems(employee?.positionId).map((i) => i.id), [employee?.positionId]);
  const mastery = masteryPercent(progress.cards ?? {}, MAIN_ITEMS);
  const due = buildQueue(MAIN_ITEMS, progress.cards ?? {}, today, { limit: 999, newLimit: 0 }).length;
  const weak = MAIN_ITEMS.filter((id) => isWeak(progress.cards?.[id])).length;
  const lessons = myLessons(employee?.positionId);
  const pro = proDeptsFor(employee?.positionId).map(proTrack)[0];
  const proDone = pro ? pro.lessons.filter((l) => progress.lessonsDone?.[l.id]).length : 0;
  const lessonsDone = lessons.filter((l) => progress.lessonsDone?.[l.id]).length;

  const myKpi = useCollection<MonthlyKpiDoc>(eid ? 'monthlyKPI' : null, [where('employeeId', '==', eid ?? '')], `k${eid}`);
  const assignments = useCollection<{ titleAr: string; status: string; week: string; link?: string; minutes: number }>(eid ? 'trainingAssignments' : null, [where('employeeId', '==', eid ?? '')], `a${eid}`);
  const plans = useCollection<{ competencyLabel: string; status: string }>(eid ? 'developmentPlans' : null, [where('employeeId', '==', eid ?? '')], `p${eid}`);
  const teamKpi = useCollection<MonthlyKpiDoc>(can('supervisor') ? 'monthlyKPI' : null, can('manager') ? [where('month', '==', month)] : [where('month', '==', month), where('supervisorId', '==', eid ?? '')], `tk${month}${role}`);
  const teamAssess = useCollection<{ employeeId: string }>(can('supervisor') ? 'practicalAssessments' : null, can('manager') ? [where('month', '==', month)] : [where('month', '==', month), where('supervisorId', '==', eid ?? '')], `ta${month}${role}`);
  const team = useCollection<{ fullName: string; status: string; accessRole: string }>(can('supervisor') ? 'employees' : null, can('manager') ? [] : [where('supervisorId', '==', eid ?? '')], `te${role}`);

  const weekItems = assignments.data.filter((a) => a.week === week);
  const weekDone = weekItems.filter((a) => a.status === 'completed').length;
  const history = myKpi.data.filter((k) => prevMonths(month, 3).includes(k.month)).sort((a, b) => a.month.localeCompare(b.month));
  const current = myKpi.data.find((k) => k.month === month);
  const lastLocked = [...myKpi.data].filter((k) => k.locked).sort((a, b) => b.month.localeCompare(a.month))[0];
  const evaluated = new Set(teamAssess.data.map((a) => a.employeeId));
  const pendingEval = team.data.filter((e) => e.status === 'active' && e.accessRole !== 'gm' && e.id !== eid && !evaluated.has(e.id));
  const dist = (['excellent', 'very_good', 'good', 'needs_improvement'] as GradeKey[]).map((g) => ({ g, n: teamKpi.data.filter((k) => k.result?.grade === g).length }));

  const firstName = (employee?.fullName ?? '').split(/\s+/)[0];
  const greet = timeGreeting();
  const mood = moodLine({ streak: progress.streak ?? 0, due, studiedToday: progress.lastActiveDay === today, firstName });

  return (
    <div className="space-y-5 stagger">
      <section className="hero-glass relative overflow-hidden rounded-3xl p-5 text-white shadow-[0_20px_40px_-24px_var(--teal)] sm:p-7">
        <span aria-hidden className="pointer-events-none absolute -top-16 -end-10 size-56 rounded-full bg-white/10 blur-2xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-20 start-10 size-64 rounded-full bg-[var(--gold-2)]/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="flex-1 min-w-60">
            <p className="text-sm font-semibold text-white/85">{greet.text} {greet.emoji}</p>
            <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{firstName || employee?.fullName || ''}</h1>
            <p className="mt-2 max-w-md text-sm leading-6 text-white/90">{mood}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur">{positionById(employee?.positionId)?.titleAr}</span>
              <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur">{roleLabel(role, true)}</span>
              <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur">المسار: {careerLabel(employee?.careerLevel)}</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative grid size-28 place-items-center">
              <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
                <circle cx="50" cy="50" r="44" fill="none" stroke="rgb(255 255 255 / 0.18)" strokeWidth="8" />
                <circle cx="50" cy="50" r="44" fill="none" stroke="var(--gold-2)" strokeWidth="8" strokeLinecap="round" strokeDasharray={276.5} strokeDashoffset={276.5 * (1 - lvl.progress / 100)} style={{ transition: 'stroke-dashoffset 1.4s cubic-bezier(.2,.8,.2,1)' }} />
              </svg>
              <div className="text-center leading-tight">
                <p className="text-[11px] text-white/80">المستوى</p>
                <p className="text-3xl font-extrabold num"><CountUp value={lvl.level} ms={600} /></p>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-2xl font-extrabold num"><CountUp value={progress.xp ?? 0} /> <span className="text-sm font-semibold text-white/80">XP</span></p>
              <p className="text-sm font-semibold"><span className="flame">🔥</span> {(progress.streak ?? 0) > 0 ? <><span className="num">{progress.streak}</span> يوم ورا بعض</> : 'ابدأ سلسلتك النهارده'}</p>
              <p className="text-xs text-white/75">{lvl.titleAr}</p>
            </div>
          </div>
        </div>
        {(progress.badges ?? []).length > 0 && <div className="relative mt-4 flex flex-wrap gap-1.5">{(progress.badges ?? []).map((b) => <span key={b} className="glow-gold inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold"><Trophy className="size-3" />{BADGES.find((x) => x.id === b)?.titleAr}</span>)}</div>}
        <p className="relative mt-3 text-[11px] text-white/70">النقاط والشارات للتحفيز بس ومش داخلة في التقييم الرسمي.</p>
      </section>
      <MyOffDays />
      <WeekCard />
      <PayTeaser />
      <MonthlyChallenge compact />

      <KotaCard weekLeft={weekItems.length - weekDone} />
      {!can('manager') && <DeptCup positionId={employee?.positionId} compact />}

      <section aria-label="وصول سريع" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { to: '/daily', icon: <Zap className="size-7" />, title: 'تدريب النهارده', sub: 'أقل من دقيقة' },
          MAIN_ITEMS.length
            ? { to: '/menu/flashcards', icon: <BookOpen className="size-7" />, title: focus.categories ? 'راجع أصناف قسمك' : 'راجع المنيو', sub: due ? `${due} صنف مستني مراجعة` : 'ابدأ بطاقات اليوم' }
            : { to: pro ? `/academy/${pro.id}` : '/academy', icon: <Wrench className="size-7" />, title: 'احتراف قسمك', sub: pro ? `${proDone}/${pro.lessons.length} درس` : 'الأكاديمية' },
          { to: '/development', icon: <Bell className="size-7" />, title: 'تدريب الأسبوع', sub: weekItems.length ? `${weekItems.length - weekDone} نشاط فاضل` : 'مفيش أنشطة' },
          ...(can('manager') ? [] : [
            { to: '/checklist', icon: <ListChecks className="size-7" />, title: 'شيك ليست الوردية', sub: 'فتح وقفل' },
            ...(focus.group === 'steward' ? [] : [{ to: '/academy/scenarios', icon: <Swords className="size-7" />, title: 'مواقف الشغل', sub: 'تعمل إيه لو…؟' }]),
            ...(MAIN_ITEMS.length ? [{ to: '/menu/listen', icon: <Ear className="size-7" />, title: 'اسمع الطلب', sub: 'تدريب بالصوت' }] : []),
            promotionTarget(employee)
              ? { to: '/promotion', icon: <Award className="size-7" />, title: 'امتحان الترقية مفتوح ليك 🎯', sub: positionById(promotionTarget(employee)!)?.titleAr ?? '' }
              : { to: '/promotion', icon: <Lock className="size-7" />, title: 'امتحان الترقية 🔒', sub: 'بيتفتح لما المدير يسمحلك' },
          ]),
          ...(can('manager')
            ? [{ to: '/kpi', icon: <BarChart3 className="size-7" />, title: 'الدرجات والتقييم', sub: 'إدخال العملي وحساب الشهر' }]
            : can('supervisor')
              ? [{ to: '/evaluate', icon: <ClipboardList className="size-7" />, title: 'قيّم فريقك', sub: `${pendingEval.length} بانتظار تقييم` }]
              : [{ to: '/academy', icon: <GraduationCap className="size-7" />, title: 'كمّل تعلمك', sub: `${lessonsDone}/${lessons.length} درس` }]),
        ].map((t, i) => (
          <Link key={t.to} to={t.to} style={{ animationDelay: `${0.05 * i}s` }} className="lift press group flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface/95 p-4 text-center hover:border-teal [animation:rise_.5s_cubic-bezier(.2,.8,.2,1)_both]">
            <span className={cx('grid size-14 place-items-center rounded-2xl text-white shadow-md transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6', TILE_COLORS[i % TILE_COLORS.length])}>{t.icon}</span>
            <span className="text-base font-bold">{t.title}</span>
            <span className="text-xs text-muted">{t.sub}</span>
          </Link>
        ))}
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {pro && (
          <Card title={<span className="flex items-center gap-2"><Wrench className="size-4 text-gold" />{pro.titleAr}</span>} subtitle="أدوات ومصطلحات وتقنيات قسمك — بالاسم والاستخدام">
            <div className="flex items-end justify-between"><p className="text-3xl font-extrabold num">{proDone}/{pro.lessons.length}</p><p className="text-sm text-muted">دروس مكتملة</p></div>
            <div className="my-3"><Progress value={(proDone / pro.lessons.length) * 100} tone="gold" /></div>
            <p className="text-xs text-muted">{pro.lessons.map((l) => l.titleAr).join(' · ')}</p>
            <Link to={`/academy/${pro.id}`}><Button variant="gold" className="mt-4 w-full">{proDone ? 'كمّل' : 'ابدأ'}</Button></Link>
          </Card>
        )}
        {MAIN_ITEMS.length > 0 && <Card title={<span className="flex items-center gap-2"><BookOpen className="size-4 text-teal" />{focus.categories ? `منيو قسمك: ${focus.menuLabelAr}` : 'تعلم المنيو'}</span>} subtitle={`${MAIN_ITEMS.length} صنفًا من منيو 2026 الرسمي`}>
          <div className="flex items-end justify-between"><p className="text-3xl font-extrabold num">{mastery}%</p><p className="text-sm text-muted">نسبة الإتقان</p></div>
          <div className="my-3"><Progress value={mastery} /></div>
          <div className="flex flex-wrap gap-2 text-xs"><Badge tone="teal">مستحق للمراجعة: <span className="num">{due}</span></Badge><Badge tone="crimson">أصناف ضعيفة: <span className="num">{weak}</span></Badge></div>
          <Link to="/menu"><Button className="mt-4 w-full">ابدأ المراجعة</Button></Link>
        </Card>}
        <Card title={<span className="flex items-center gap-2"><GraduationCap className="size-4 text-teal" />أكاديمية التدريب</span>} subtitle="مسار وظيفتك + احتراف قسمك + المسارات اللي تهمّك">
          <div className="flex items-end justify-between"><p className="text-3xl font-extrabold num">{lessonsDone}/{lessons.length}</p><p className="text-sm text-muted">دروس مكتملة</p></div>
          <div className="my-3"><Progress value={(lessonsDone / lessons.length) * 100} /></div>
          <Link to="/academy"><Button variant="secondary" className="mt-4 w-full">متابعة التعلم</Button></Link>
        </Card>
        <DailyChallenge positionId={employee?.positionId} />

        <Card title={<span className="flex items-center gap-2"><BarChart3 className="size-4 text-teal" />ملخص أدائي الشهري</span>} subtitle={monthLabel(month)}>
          {current ? (
            <>
              <div className="flex items-end justify-between"><p className="text-3xl font-extrabold num">{fmtNum(current.result.total, 1)}</p><Badge tone={current.result.total >= 80 ? 'ok' : current.result.total >= 70 ? 'gold' : 'crimson'}>{current.result.gradeAr}</Badge></div>
              <p className="mt-1 text-xs text-muted">نظري {fmtNum(current.result.theoretical, 1)} / عملي {fmtNum(current.result.practical, 1)} · {current.locked ? 'معتمد' : 'مبدئي (غير مقفل)'}</p>
            </>
          ) : <p className="text-sm text-muted">لم يتم حساب تقييم هذا الشهر بعد.{lastLocked && <> آخر نتيجة معتمدة: <b className="num">{fmtNum(lastLocked.result.total, 1)}</b> ({monthLabel(lastLocked.month)})</>}</p>}
          {history.length > 0 && <ul className="mt-3 space-y-1 text-sm">{history.map((h) => <li key={h.month} className="flex justify-between"><span className="text-muted">{monthLabel(h.month)}</span><span className="num font-semibold">{fmtNum(h.result.total, 1)}</span></li>)}</ul>}
          <Link to="/profile"><Button variant="ghost" size="sm" className="mt-2">تفاصيل الحساب</Button></Link>
        </Card>

        <Card title={<span className="flex items-center gap-2"><Bell className="size-4 text-teal" />تدريب هذا الأسبوع</span>} subtitle={`${weekDone} من ${weekItems.length} مكتمل`}>
          {weekItems.length ? (
            <ul className="space-y-2">{weekItems.slice(0, 5).map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2 text-sm">
                <span className={cx('min-w-0 truncate', a.status === 'completed' && 'line-through text-muted')}>{a.titleAr}</span>
                <Badge tone={a.status === 'completed' ? 'ok' : 'neutral'}>{a.status === 'completed' ? 'تم' : `${a.minutes} د`}</Badge>
              </li>))}
            </ul>
          ) : <p className="text-sm text-muted">لا توجد أنشطة أسبوعية مُسندة بعد.</p>}
          <Link to="/development"><Button variant="ghost" size="sm" className="mt-2">كل الأنشطة</Button></Link>
        </Card>

        <Card title={<span className="flex items-center gap-2"><Sprout className="size-4 text-teal" />حالة التطوير</span>}>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl bg-surface-2 p-3"><p className="text-2xl font-extrabold num">{plans.data.filter((p) => p.status === 'active').length}</p><p className="text-xs text-muted">خطط تحسين نشطة</p></div>
            <div className="rounded-xl bg-surface-2 p-3"><p className="text-2xl font-extrabold num">{assignments.data.filter((a) => a.status !== 'completed').length}</p><p className="text-xs text-muted">مهام تدريبية مفتوحة</p></div>
          </div>
          <p className="mt-3 text-xs text-muted">خطط التحسين أداة تطوير وليست إجراءً تأديبيًا.</p>
        </Card>
      </div>

      {can('supervisor') && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Stat label={can('manager') ? 'الموظفون' : 'فريقي'} value={team.data.filter((e) => e.accessRole !== 'gm').length} icon={<ClipboardList className="size-4" />} />
          <Stat label="تقييمات عملية معلقة هذا الشهر" value={pendingEval.length} icon={<ClipboardList className="size-4" />} tone="gold" hint={pendingEval.slice(0, 3).map((e) => e.fullName).join('، ')} />
          <Stat label="متوسط KPI الشهر" value={teamKpi.data.length ? fmtNum(teamKpi.data.reduce((s, k) => s + k.result.total, 0) / teamKpi.data.length, 1) : '—'} icon={<Sparkles className="size-4" />} hint={`${teamKpi.data.length} موظف محسوب`} />
          <Card className="lg:col-span-3" title="لوحة مؤشرات الأداء" subtitle={`توزيع التقديرات – ${monthLabel(month)} (توصيات للمراجعة)`} actions={<Link to="/manager"><Button size="sm">فتح لوحة الأداء</Button></Link>}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {dist.map((d) => (
                <div key={d.g} className="rounded-xl border border-line p-3">
                  <p className="text-xs text-muted">{GRADE_LABELS[d.g]}</p>
                  <p className="text-2xl font-extrabold num">{d.n}</p>
                  <Progress value={teamKpi.data.length ? (d.n / teamKpi.data.length) * 100 : 0} />
                </div>
              ))}
            </div>
            {pendingEval.length > 0 && <p className="mt-3 text-sm">بانتظار تقييم عملي: {pendingEval.slice(0, 8).map((e) => <Link key={e.id} to={`/evaluate?employee=${e.id}`} className="ms-1 text-teal underline">{e.fullName}</Link>)}</p>}
            <p className="mt-2 text-xs text-muted">{fmtPct(teamKpi.data.length ? (dist[0].n + dist[1].n) / teamKpi.data.length * 100 : null)} بتقدير جيد جدًا فأعلى.</p>
          </Card>
        </div>
      )}
    </div>
  );
}
