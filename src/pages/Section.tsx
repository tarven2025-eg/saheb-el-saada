import { useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { Zap, Target, GraduationCap, Wrench, Swords, Ear, ListChecks, Brain, Bell, History, FileCheck2, Award, Lock, ScrollText, BarChart3, ArrowRight } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection, useKpiOn, useProgress } from '@/lib/hooks';
import { Badge, Button, Card, PageHeader } from '@/components/ui';
import { fmtNum, monthLabel } from '@/lib/format';
import { DailyChallenge } from '@/components/DailyChallenge';
import { MonthlyChallenge } from '@/components/MonthlyChallenge';
import { WeekCard } from '@/components/WeekCard';
import { DeptCup } from '@/components/DeptCup';
import { KotaCard } from '@/components/Kota';
import { TileGrid, TILE_BG, useAllowed, type Tile } from '@/pages/StaffHome';
import { focusMenuItems, myLessons } from '@shared/positionFocus';
import { proDeptsFor, proTrack } from '@shared/proKnowledge';
import { localDate, monthKey, isoWeek } from '@shared/dates';
import { positionById } from '@shared/roles';
import { DAILY_LENGTH_AR } from '@shared/daily';
import { kpiTrackFor, TRACK_NOTE } from '@shared/sections';
import { promotionTarget } from '@/lib/promo';
import type { MonthlyKpiDoc } from '@shared/types';

/** A staff section: its pages as big tiles, then the cards that belong to it. */
export default function Section() {
  const { id } = useParams();
  const { employee, eid, rid } = useAuth();
  const kpiTrack = kpiTrackFor(employee, rid);
  const kpiOn = useKpiOn();
  const { progress } = useProgress();
  const allowed = useAllowed();
  const today = localDate();
  const month = monthKey(today);
  const hasMenu = useMemo(() => focusMenuItems(employee?.positionId).length > 0, [employee?.positionId]);
  const pro = proDeptsFor(employee?.positionId).map(proTrack)[0];
  const lessons = myLessons(employee?.positionId);
  const lessonsDone = lessons.filter((l) => progress.lessonsDone?.[l.id]).length;
  const assignments = useCollection<{ status: string; week: string }>(eid && id === 'training' ? 'trainingAssignments' : null, [where('employeeId', '==', eid ?? '')], `sa${eid}`);
  const myKpi = useCollection<MonthlyKpiDoc>(eid && id === 'tests' ? 'monthlyKPI' : null, [where('employeeId', '==', eid ?? '')], `sk${eid}`);
  const weekItems = assignments.data.filter((a) => a.week === isoWeek(today));
  const weekLeft = weekItems.filter((a) => a.status !== 'completed').length;

  if (id !== 'training' && id !== 'tests') return <Navigate to="/" replace />;
  const back = <Link to="/"><Button variant="secondary" size="sm"><ArrowRight className="size-4" />الرئيسية</Button></Link>;

  if (id === 'training') {
    const tiles: Tile[] = [
      { to: '/daily', icon: <Zap className="size-7" />, title: 'تدريب النهارده', sub: `${DAILY_LENGTH_AR} بس`, color: TILE_BG.coral },
      { to: '/mission', icon: <Target className="size-7" />, title: 'مهمة الأسبوع', sub: 'مهمة عملية في الشغل', color: TILE_BG.gold },
      { to: '/academy', icon: <GraduationCap className="size-7" />, title: 'الأكاديمية', sub: `${lessonsDone}/${lessons.length} درس`, color: TILE_BG.teal },
      ...(pro ? [{ to: `/academy/${pro.id}`, icon: <Wrench className="size-7" />, title: 'احتراف قسمك', sub: pro.titleAr, color: TILE_BG.green }] : []),
      { to: '/academy/scenarios', icon: <Swords className="size-7" />, title: 'مواقف الشغل', sub: 'تعمل إيه لو…؟', color: TILE_BG.crimson },
      ...(hasMenu ? [{ to: '/menu/listen', icon: <Ear className="size-7" />, title: 'اسمع الطلب', sub: 'تدريب بالصوت', color: TILE_BG.blue }] : []),
      { to: '/checklist', icon: <ListChecks className="size-7" />, title: 'شيك ليست الوردية', sub: 'فتح وقفل', color: TILE_BG.purple },
      { to: '/skills', icon: <Brain className="size-7" />, title: 'مهاراتي', sub: 'قوّي أضعف حاجة', color: TILE_BG.teal },
      { to: '/development', icon: <Bell className="size-7" />, title: 'تدريبات المشرف', sub: weekItems.length ? `${weekLeft} فاضل الأسبوع ده` : 'مفيش حاجة دلوقتي', color: TILE_BG.gold },
      { to: '/daily/history', icon: <History className="size-7" />, title: 'سجل تدريبي', sub: 'اللي خلصته', color: TILE_BG.green },
    ].filter((t) => allowed(t.to));
    return (
      <div className="space-y-5">
        <PageHeader title="التدريبات" icon={<Zap className="size-6" />} subtitle="كل التدريب في مكان واحد — اختار وابدأ" actions={back} />
        <TileGrid tiles={tiles} />
        <KotaCard weekLeft={weekLeft} />
        <div className="grid gap-4 md:grid-cols-2">
          <DailyChallenge positionId={employee?.positionId} />
          <WeekCard />
          <MonthlyChallenge compact />
          <DeptCup positionId={employee?.positionId} compact />
        </div>
      </div>
    );
  }

  const target = promotionTarget(employee);
  const current = myKpi.data.find((k) => k.month === month);
  const tiles: Tile[] = [
    { to: '/exams', icon: <FileCheck2 className="size-7" />, title: 'امتحاناتي', sub: 'الامتحانات المطلوبة منك', color: TILE_BG.purple },
    target
      ? { to: '/promotion', icon: <Award className="size-7" />, title: 'امتحان الترقية 🎯', sub: `مفتوح ليك: ${positionById(target)?.titleAr ?? ''}`, color: TILE_BG.gold }
      : { to: '/promotion', icon: <Lock className="size-7" />, title: 'امتحان الترقية 🔒', sub: 'بيتفتح لما المدير يسمحلك', color: TILE_BG.gold },
    { to: '/certificates', icon: <ScrollText className="size-7" />, title: 'شهاداتي', sub: 'شهادات الترقية', color: TILE_BG.teal },
    { to: '/certificate', icon: <Award className="size-7" />, title: 'شهادة التدريب', sub: 'لما تخلّص مسارك', color: TILE_BG.green },
  ].filter((t) => allowed(t.to));
  return (
    <div className="space-y-5">
      <PageHeader title="الاختبارات" icon={<FileCheck2 className="size-6" />} subtitle="امتحاناتك وتقييمك وشهاداتك" actions={back} />
      <TileGrid tiles={tiles} />
      {kpiOn && (
      <Card title={<span className="flex items-center gap-2"><BarChart3 className="size-4 text-teal" />تقييمي الشهر ده (KPI)</span>} subtitle={monthLabel(month)}>
        {current ? (
          <div className="flex items-end justify-between">
            <p className="text-3xl font-extrabold num">{fmtNum(current.result.total, 1)}%</p>
            <Badge tone={current.result.total >= 80 ? 'ok' : current.result.total >= 70 ? 'gold' : 'crimson'}>{current.result.gradeAr}</Badge>
          </div>
        ) : <p className="text-sm text-muted">{kpiTrack === 'standard' ? 'التقييم بيتحسب آخر الشهر. كل تدريب بتعمله بيرفعه.' : TRACK_NOTE[kpiTrack]}</p>}
      </Card>
      )}
    </div>
  );
}
