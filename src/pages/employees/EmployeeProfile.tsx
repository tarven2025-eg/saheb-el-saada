import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { where, orderBy, limit } from 'firebase/firestore';
import { shrinkImage } from '@/lib/image';
import { UserRound, Camera, Trophy, CheckCircle2, Circle, Sprout, ChevronLeft, Pencil, Brain, Gift, ArrowLeftRight } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useBranch } from '@/lib/branch';
import { QuickMove } from './QuickMove';
import { DutiesCard } from '@/components/DutiesCard';
import { BranchScopeCard } from '@/components/BranchScopeCard';
import { AdjustModal } from '@/components/PayAdjustModal';
import { PromotionCertsCard } from '@/pages/PromotionCertificates';
import { dutiesOf, dutyAr } from '@shared/duties';
import { useCollection, useDocData, useKpiOn, useRestaurantProfile, useShifts } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Badge, BarList, Button, Card, Empty, PageHeader, Progress, Select, Spinner, Table, cx, useToast } from '@/components/ui';
import { fmtDate, fmtDateTime, fmtNum, fmtPct, monthLabel } from '@/lib/format';
import { SECTIONS, sectionOf, isSectionId } from '@shared/sections';
import { ACCESS_ROLES, DEPARTMENTS, positionsFor, positionById, isStewardSection, STEWARD_AREAS, posKey, type StewardArea } from '@shared/roles';
import { growthPositions } from '@shared/positionFocus';
import { CAREER_LEVELS, careerLabel, readinessIndicators } from '@shared/career';
import { masteryPercent } from '@shared/srs';
import { MENU_ITEMS } from '@shared/data/menu2026';
import { BADGES, levelOf, ownWords } from '@shared/gamification';
import { allLessons } from '@shared/academy';
import { localDate, monthKey } from '@shared/dates';
import { summarizeMonth } from '@shared/attendance';
import { EXAM_KINDS } from '@shared/exam';
import type { EmployeeDoc, MonthlyKpiDoc, TrainingProgressDoc, ExamSessionDoc, AttendanceDayDoc } from '@shared/types';

const LEADERSHIP = ['team_leadership', 'staff_coaching', 'leadership', 'staff_development'];

export default function EmployeeProfile({ self }: { self?: boolean }) {
  const { id: paramId } = useParams();
  const { eid, can, user, role, rid } = useAuth();
  const { multi } = useBranch();
  const [moving, setMoving] = useState(false);
  const toast = useToast();
  const kpiOn = useKpiOn();
  const [bonus, setBonus] = useState(false);
  const id = self ? eid : paramId;
  const { data: emp, loading } = useDocData<EmployeeDoc>(id ? `employees/${id}` : null);
  const sup = useDocData<EmployeeDoc>(emp?.supervisorId && can('supervisor') ? `employees/${emp.supervisorId}` : null);
  const shift = useShifts(emp?.branchId).data.find((s) => s.id === emp?.shiftId);
  const prog = useDocData<TrainingProgressDoc>(id ? `trainingProgress/${id}` : null);
  const eq = [where('employeeId', '==', id ?? '')];
  const kpis = useCollection<MonthlyKpiDoc>(id ? 'monthlyKPI' : null, eq, `k${id}`);
  const exams = useCollection<ExamSessionDoc>(id ? 'examSessions' : null, eq, `x${id}`);
  const assess = useCollection<{ templateTitle: string; date: string; percent: number; evaluatorName: string; type: string; ratings: { competencyId: string; rating: number | null }[]; status: string }>(id ? 'practicalAssessments' : null, eq, `p${id}`);
  const [month, setMonth] = useState(monthKey(localDate()));
  const days = useCollection<AttendanceDayDoc>(id ? 'attendanceDays' : null, [...eq, where('month', '==', month)], `d${id}${month}`);
  const plans = useCollection<{ status: string }>(id ? 'developmentPlans' : null, eq, `pl${id}`);
  const assignments = useCollection<{ status: string }>(id ? 'trainingAssignments' : null, eq, `as${id}`);
  const history = useCollection<{ type: string; detailsAr: string; byName: string; at: unknown }>(id && (self || can('manager')) ? `employees/${id}/history` : null, [orderBy('at', 'desc'), limit(50)], `h${id}`);
  const [uploading, setUploading] = useState(false);

  const p = prog.data;
  const mainIds = MENU_ITEMS.filter((i) => !i.isAddon).map((i) => i.id);
  const mastery = masteryPercent(p?.cards ?? {}, mainIds);
  const lessons = allLessons();
  const lessonsDone = lessons.filter((l) => p?.lessonsDone?.[l.id]).length;
  const kpiHist = [...kpis.data].sort((a, b) => a.month.localeCompare(b.month));
  const official = assess.data.filter((a) => a.status !== 'voided');
  const compAvg = useMemo(() => {
    const m: Record<string, number[]> = {};
    official.forEach((a) => a.ratings.forEach((r) => { if (r.rating != null) (m[r.competencyId] ??= []).push((r.rating / 5) * 100); }));
    return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.reduce((s, x) => s + x, 0) / v.length]));
  }, [official]);
  const leadVals = Object.entries(compAvg).filter(([k]) => LEADERSHIP.includes(k)).map(([, v]) => v);
  const trainingCompletion = assignments.data.length ? (assignments.data.filter((a) => a.status === 'completed').length / assignments.data.length) * 100 : (lessonsDone / lessons.length) * 100;
  const readiness = readinessIndicators({
    kpiHistory: kpiHist.map((k) => ({ month: k.month, total: k.result.total })), kpiOn, practicalAvgByCompetency: compAvg, trainingCompletionPercent: trainingCompletion,
    menuMasteryPercent: mastery, leadershipAvg: leadVals.length ? leadVals.reduce((s, x) => s + x, 0) / leadVals.length : null, openImprovementPlans: plans.data.filter((x) => x.status === 'active').length,
  });
  const att = summarizeMonth(days.data);
  const [penalties, setPenalties] = useState<{ id: string; kind: 'penalty' | 'deduction'; days: number; amount: number; reasonAr: string; byName: string | null; at: number }[] | null>(null);
  useEffect(() => {
    setPenalties(null);
    if (!id || !(self || can('manager'))) return;
    call<{ rows: NonNullable<typeof penalties> }>('employeePenalties', { employeeId: self ? undefined : id, month }).then((r) => setPenalties(r.rows)).catch(() => setPenalties(null));
  }, [id, month, self]); // eslint-disable-line react-hooks/exhaustive-deps
  const branchList = useCollection<{ id: string; nameAr: string }>('branches', [], 'brn');

  const branchName = (id?: string | null) => branchList.data.find((b) => b.id === id)?.nameAr ?? (id === 'saada-main' ? 'الفرع الرئيسي' : id ?? '—');
  if (loading) return <Spinner />;
  if (!emp) return <Empty title="الملف غير متاح" />;
  const lvl = levelOf(p?.xp ?? 0);
  const careerIdx = CAREER_LEVELS.findIndex((l) => l.id === emp.careerLevel);

  async function upload(file: File) {
    if (!eid || !self) return;
    if (!file.type.startsWith('image/')) { toast('error', 'اختار صورة'); return; }
    setUploading(true);
    try {
      await call('updateMyProfile', { photoURL: await shrinkImage(file) });
      toast('ok', 'تم تحديث الصورة');
    } catch (e) { toast('error', errorMessage(e)); }
    setUploading(false);
  }

  return (
    <div className="space-y-4">
      <PageHeader title={self ? 'ملفي الشخصي' : 'ملف الموظف'} icon={<UserRound className="size-6" />} actions={!self && can('manager') ? <div className="flex flex-wrap gap-2">{emp && <Button size="sm" onClick={() => setBonus(true)}><Gift className="size-4" />مكافأة / خصم</Button>}{multi && emp.accessRole !== 'gm' && (emp.accessRole !== 'manager' || role === 'gm') && <Button size="sm" variant="secondary" onClick={() => setMoving(true)}><ArrowLeftRight className="size-4" />نقل لفرع</Button>}<Link to="/employees"><Button variant="secondary" size="sm">الموظفون</Button></Link></div> : undefined} />
      {!self && can('manager') && emp && id && <AdjustModal row={bonus ? { employeeId: id, name: emp.fullName, adjustments: [] } : null} month={monthKey(localDate())} onClose={() => setBonus(false)} onDone={() => setBonus(false)} />}
      {moving && id && <QuickMove ids={[id]} onClose={() => setMoving(false)} />}
      {self && (
        <div className="grid grid-cols-2 gap-3">
          {[
            { to: '/leaderboard', icon: <Trophy className="size-6" />, title: 'لوحة الأبطال', sub: 'ترتيبك' },
            { to: '/development', icon: <Sprout className="size-6" />, title: 'تدريب الأسبوع', sub: 'أنشطتك' },
          ].map((t) => (
            <Link key={t.to} to={t.to} className="flex items-center gap-2 sm:gap-3 rounded-2xl border border-line bg-surface p-3 sm:p-4 hover:border-teal active:scale-[0.98] transition">
              <span className="grid size-9 sm:size-11 shrink-0 place-items-center rounded-xl bg-teal-soft text-teal">{t.icon}</span>
              <span className="min-w-0 flex-1"><span className="block text-sm sm:text-base font-bold leading-tight">{t.title}</span><span className="block truncate text-xs text-muted">{t.sub}</span></span>
              <ChevronLeft className="size-4 shrink-0 text-muted" />
            </Link>
          ))}
        </div>
      )}
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative">
            {emp.photoURL ? <img src={emp.photoURL} alt="" className="size-20 rounded-2xl object-cover" referrerPolicy="no-referrer" /> : <div className="grid size-20 place-items-center rounded-2xl bg-teal-soft text-3xl font-bold text-teal">{emp.fullName.slice(0, 1)}</div>}
            {self && <label className="absolute -bottom-2 -end-2 grid size-8 cursor-pointer place-items-center rounded-full bg-teal text-white dark:text-[#14171a]" title="تغيير الصورة"><Camera className="size-4" /><input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploading} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>}
          </div>
          <div className="flex-1 min-w-60">
            <h2 className="text-2xl font-bold">{emp.fullName}</h2>
            <div className="mt-1 flex flex-wrap gap-2"><Badge tone="teal">{positionById(emp.positionId)?.titleAr}</Badge>{dutiesOf(emp as never).map((d) => <Badge key={d} tone="gold">✨ {dutyAr(d)}</Badge>)}<Badge>{DEPARTMENTS[emp.department]?.ar}</Badge>{sectionOf(emp) && <Badge tone="teal">قسم {SECTIONS[sectionOf(emp)!].ar}</Badge>}{isSectionId(emp.managesSection) && <Badge tone="gold">🎖️ مدير قسم {SECTIONS[emp.managesSection].ar}</Badge>}<Badge>{ACCESS_ROLES[emp.accessRole]?.ar}</Badge><Badge tone="gold">{careerLabel(emp.careerLevel)}</Badge>{emp.isDemo && <Badge tone="crimson">بيانات تجريبية</Badge>}</div>
          </div>
        </div>
        <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <p><b>كود الموظف:</b> <span className="num">{emp.employeeCode}</span></p>
          <p><b>البريد:</b> <span dir="ltr">{(emp.id === eid && user?.email) || emp.email || '—'}</span></p>
          <p><b>تاريخ التعيين:</b> {emp.employmentDate ? fmtDate(emp.employmentDate) : '—'}</p>
          <p><b>الفرع:</b> {branchName(emp.branchId)}</p>
          <p><b>المشرف:</b> {sup.data?.fullName ?? (emp.supervisorId ? '—' : 'لا يوجد')}</p>
          <p><b>الوردية:</b> {shift ? `${shift.nameAr} (${shift.start}–${shift.end})` : 'غير محددة'}</p>
          <p><b>الحالة:</b> {emp.status}</p>
        </div>
        {self && (
          <Link to="/account" className="mt-4 flex items-center gap-3 rounded-xl border border-teal/40 bg-teal-soft/40 p-3 hover:border-teal active:scale-[0.99] transition">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal text-white dark:text-[#14171a]"><Pencil className="size-5" /></span>
            <span className="min-w-0 flex-1"><span className="block font-bold">عدّل بياناتي</span><span className="block text-xs text-muted">الباسورد، الإيميل، رقم الموبايل، تاريخ التعيين</span></span>
            <ChevronLeft className="size-4 shrink-0 text-muted" />
          </Link>
        )}
        {self && (
          <Link to="/skills" className="mt-2 flex items-center gap-3 rounded-xl border border-gold/40 bg-gold-soft/40 p-3 hover:border-gold active:scale-[0.99] transition">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold text-white"><Brain className="size-5" /></span>
            <span className="min-w-0 flex-1"><span className="block font-bold">مهاراتي</span><span className="block text-xs text-muted">عارف ← فاهم ← بيطبّق: فين إنت في كل مهارة</span></span>
            <ChevronLeft className="size-4 shrink-0 text-muted" />
          </Link>
        )}
      </Card>
      {isStewardSection(emp.positionId) && <StewardAreaCard area={emp.stewardArea ?? null} editable={!!self} />}
      {can('gm') && <DutiesCard key={'duties-' + emp.id} emp={emp as never} />}
      {can('gm') && !self && <BranchScopeCard key={'br-' + emp.id} emp={{ ...emp, id: emp.id }} />}

      {!self && can('manager') && emp?.selfPay && <SelfPayReview emp={emp} id={id!} />}
      {!self && can('manager') && emp && <PromotionGate emp={emp} id={id!} />}
      {(self || can('manager')) && id && <PromotionCertsCard key={'certs-' + id} employeeId={self ? undefined : id} manage={!self && can('manager')} />}

      <Card title="المسار الوظيفي" subtitle="مؤشرات استرشادية — الترقية قرار إداري ولا تتم تلقائيًا">
        <ol className="flex flex-wrap gap-2">
          {CAREER_LEVELS.map((l, i) => <li key={l.id} className={cx('flex items-center gap-1 rounded-full border px-3 py-1 text-sm', i === careerIdx ? 'border-teal bg-teal text-white dark:text-[#14171a] font-bold' : i < careerIdx ? 'border-teal text-teal' : 'border-line text-muted')}>{i < careerIdx ? <CheckCircle2 className="size-3.5" /> : <Circle className="size-3.5" />}{l.ar}</li>)}
        </ol>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {readiness.indicators.map((x) => <div key={x.labelAr} className={cx('rounded-xl border p-3 text-sm', x.met ? 'border-ok/40 bg-teal-soft/40' : 'border-line')}><p className="font-semibold">{x.met ? '✔' : '○'} {x.labelAr}</p><p className="num text-muted">{x.value}</p></div>)}
        </div>
        <p className="mt-3 text-sm font-semibold">{readiness.summaryAr}</p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="التدريب وإتقان المنيو" subtitle="بيانات تدريبية تحفيزية">
          <div className="space-y-3 text-sm">
            <div><div className="flex justify-between"><span>إتقان المنيو</span><span className="num">{mastery}%</span></div><Progress value={mastery} /></div>
            <div><div className="flex justify-between"><span>دروس الأكاديمية</span><span className="num">{lessonsDone}/{lessons.length}</span></div><Progress value={(lessonsDone / lessons.length) * 100} /></div>
            <div><div className="flex justify-between"><span>إكمال التدريب المُسند</span><span className="num">{Math.round(trainingCompletion)}%</span></div><Progress value={trainingCompletion} /></div>
            <p>المستوى: <b>{lvl.titleAr}</b> · <span className="num">{fmtNum(p?.xp ?? 0)}</span> XP</p>
            <div className="flex flex-wrap gap-1">{(p?.badges ?? []).map((b) => <Badge key={b} tone="gold"><Trophy className="size-3" />{ownWords(BADGES.find((x) => x.id === b)?.titleAr ?? '', rid)}</Badge>)}</div>
          </div>
        </Card>
        <Card title={`الحضور – ${monthLabel(month)}`}>
          <div className="grid grid-cols-3 gap-2 text-center text-sm">
            {[['حضور', att.presentDays], ['أيام تأخير', att.lateArrivals], ['غياب بدون إذن', att.unexcusedAbsences], ['أجازات', att.offDays], ['أجازات مش مأخوذة', att.offUnused]].map(([l, v]) => <div key={l as string} className="rounded-xl bg-surface-2 p-2"><p className="text-xl font-extrabold num">{v}</p><p className="text-xs text-muted">{l}</p></div>)}
            {penalties && (() => { const pn = penalties.filter((x) => x.kind !== 'deduction').length, dn = penalties.length - pn; return <>
              <div className={cx('rounded-xl p-2', pn ? 'bg-crimson-soft text-crimson' : 'bg-surface-2')}><p className="text-xl font-extrabold num">{pn}</p><p className="text-xs">جزاءات</p></div>
              <div className={cx('rounded-xl p-2', dn ? 'bg-crimson-soft text-crimson' : 'bg-surface-2')}><p className="text-xl font-extrabold num">{dn}</p><p className="text-xs">خصومات</p></div>
            </>; })()}
          </div>
          {!!penalties?.length && (
            <ul className="mt-3 space-y-2">
              {penalties.map((x) => (
                <li key={x.id} className="rounded-xl border border-crimson/30 bg-crimson-soft/40 p-3 text-sm">
                  <p className="font-bold text-crimson">{x.kind === 'deduction' ? 'خصم' : `جزاء ${fmtNum(x.days)} يوم`} · <span className="num">{fmtNum(x.amount)}</span> جنيه</p>
                  <p className="mt-1"><span className="text-muted">السبب: </span>{x.reasonAr}</p>
                  <p className="mt-1 text-xs text-muted">من: {x.byName ?? '—'}{x.at ? ` · ${fmtDate(new Date(x.at))}` : ''}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title={self ? 'حضوري يوم بيوم' : 'الحضور يوم بيوم'} subtitle="من ملف الحضور اللي بيرفعه المشرف كل يوم" actions={<input type="month" value={month} max={monthKey(localDate())} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-9 rounded-lg border border-line bg-canvas px-2 text-sm" aria-label="الشهر" />}>
        {days.data.length ? (
          <div className="divide-y divide-line rounded-xl border border-line">
            {[...days.data].sort((a, b) => b.date.localeCompare(a.date)).map((d) => {
              const [label, tone] = d.status === 'off' ? ['أجازة', 'neutral'] : d.status === 'absent' ? (d.excused ? ['غياب بإذن', 'green'] : ['غياب بدون إذن', 'black']) : d.lateMinutes > 0 ? (d.excused ? [`متأخر ${d.lateMinutes} د بإذن`, 'green'] : [`متأخر ${d.lateMinutes} د`, 'crimson']) : ['حاضر', 'ok'];
              const note = (d as { note?: string | null }).note;
              return (
                <div key={d.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1"><p className="font-semibold">{new Date(`${d.date}T12:00:00`).toLocaleDateString('ar-EG', { weekday: 'long' })}</p><p className="text-xs text-muted num">{d.date}{note ? ` · ${note}` : ''}</p></div>
                  <p className="w-14 text-center num text-base font-bold">{d.firstIn ? d.firstIn.slice(11, 16) : '—'}</p>
                  <Badge tone={tone as 'ok' | 'gold' | 'crimson' | 'neutral' | 'teal'}>{label}</Badge>
                </div>
              );
            })}
          </div>
        ) : <p className="text-sm text-muted">مفيش حضور متسجل للشهر ده لسه.</p>}
      </Card>

      {kpiOn && (
      <Card title="سجل KPI الشهري" subtitle="آخر 3 أشهر للاتجاه">
        {kpiHist.length ? (
          <>
            <BarList rows={kpiHist.slice(-3).map((k) => ({ label: monthLabel(k.month), value: k.result.total, hint: k.result.gradeAr }))} max={100} />
            <div className="mt-3"><Table head={['الشهر', 'الإجمالي', 'نظري', 'عملي', 'التقدير', 'الحالة']}>
              {[...kpiHist].reverse().map((k) => <tr key={k.month}><td className="px-3 py-2">{monthLabel(k.month)}</td><td className="px-3 py-2 num font-bold">{fmtNum(k.result.total, 1)}</td><td className="px-3 py-2 num">{fmtNum(k.result.theoretical, 1)}</td><td className="px-3 py-2 num">{fmtNum(k.result.practical, 1)}</td><td className="px-3 py-2">{k.result.gradeAr}</td><td className="px-3 py-2">{k.locked ? 'معتمد 🔒' : 'مبدئي'}</td></tr>)}
            </Table></div>
          </>
        ) : <p className="text-sm text-muted">لا توجد نتائج شهرية بعد.</p>}
      </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="الاختبارات الشهرية والرسمية">
          {exams.data.length ? <ul className="space-y-2 text-sm">{exams.data.filter((x) => x.mode === 'official').map((x) => <li key={x.id} className="flex justify-between gap-2"><span>{x.titleAr} <span className="text-xs text-muted">({EXAM_KINDS[x.kind]}{x.source === 'paper' ? ' – ورقي' : ''})</span></span><span className="num font-bold">{fmtPct(x.result?.percent)}</span></li>)}</ul> : <p className="text-sm text-muted">لا توجد</p>}
        </Card>
        <Card title="التقييمات العملية">
          {official.length ? <ul className="space-y-2 text-sm">{[...official].sort((a, b) => b.date.localeCompare(a.date)).map((a) => <li key={a.id} className="flex justify-between gap-2"><span>{a.templateTitle} · {a.date} <span className="text-xs text-muted">— {a.evaluatorName}</span></span><span className="num font-bold">{fmtPct(a.percent)}</span></li>)}</ul> : <p className="text-sm text-muted">لا توجد</p>}
        </Card>
      </div>

      {(self || can('manager')) && (
        <Card title={self ? 'كل اللي اتعمل في ملفك' : 'سجل الموظف'} subtitle="جزاءات، خصومات، سلف، تقييمات، إجازات، حضور، نقل وصلاحيات — وكل سطر مكتوب جنبه مين اللي عمله">
          {history.data.length ? <ul className="space-y-2 text-sm">{history.data.map((h) => <li key={h.id} className="border-s-2 border-teal ps-3"><p>{h.detailsAr}</p><p className="text-xs text-muted">من: {h.byName} · {fmtDateTime(h.at)}</p></li>)}</ul> : <p className="text-sm text-muted">لا يوجد سجل</p>}
        </Card>
      )}
    </div>
  );
}

/** The promotion exam stays closed until a manager opens it for this one employee. */
function PromotionGate({ emp, id }: { emp: EmployeeDoc; id: string }) {
  const toast = useToast();
  const growth = growthPositions(emp.positionId);
  const [target, setTarget] = useState(emp.promotionOpen?.target ?? growth[0] ?? '');
  const [busy, setBusy] = useState(false);
  async function save(t: string | null) {
    setBusy(true);
    try { await call('openPromotionExam', { employeeId: id, target: t }); toast('ok', t ? 'اتفتح الامتحان ليه، وهيوصله إشعار' : 'اتقفل الامتحان'); }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  const others = positionsFor(null).filter((p) => p.id !== emp.positionId); // no promotion exam into the kitchen (training-only) position
  return (
    <Card title="امتحان الترقية" subtitle="مقفول لكل الموظفين؛ بيتفتح من المدير بس لموظف معيّن ولوظيفة معيّنة">
      {emp.promotionReady && <p className="mb-2 text-sm font-bold text-ok">✔ نجح في امتحان {positionById(emp.promotionReady.target)?.titleAr} بنسبة {emp.promotionReady.percent}% ({emp.promotionReady.date})</p>}
      {emp.promotionOpen ? (
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="ok">مفتوح له: {positionById(emp.promotionOpen.target)?.titleAr}</Badge>
          <Button variant="secondary" size="sm" loading={busy} onClick={() => save(null)}>اقفل الامتحان</Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="الوظيفة الجديدة" className="max-w-xs">
            {growth.length > 0 && <optgroup label="الخطوة الطبيعية">{growth.map((p) => <option key={p} value={p}>{positionById(p)?.titleAr}</option>)}</optgroup>}
            <optgroup label="كل الوظايف">{others.filter((p) => !growth.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.titleAr}</option>)}</optgroup>
          </Select>
          <Button loading={busy} disabled={!target} onClick={() => save(target)}>افتح امتحان الترقية</Button>
        </div>
      )}
    </Card>
  );
}

/** Steward: where he works. He picks it himself; his training and promotion path follow it. */
function StewardAreaCard({ area, editable }: { area: StewardArea | null; editable: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState<StewardArea | null>(null);
  const pick = async (a: StewardArea) => {
    setBusy(a);
    try { await call('setMyStewardArea', { area: a }); toast('ok', `تمام — تدريبك بقى تدريب ${STEWARD_AREAS[a]}`); } catch (e) { toast('error', errorMessage(e)); } finally { setBusy(null); }
  };
  const next = area ? growthPositions(posKey('steward', area)).map((g) => positionById(g)?.titleAr).join(' / ') : '';
  return (
    <Card title="نوع شغلك كستيوارد" subtitle={editable ? 'اختار المكان اللي بتشتغل فيه — التدريبات والأسئلة هتبقى عن شغلك إنت بالظبط' : 'الستيوارد هو اللي بيحدده من ملفه'}>
      {!area && editable && <p className="mb-3 rounded-xl bg-gold-soft/50 p-3 text-sm font-semibold">لسه ما اخترتش — اختار دلوقتي عشان تدريبك يبقى على مقاسك.</p>}
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(STEWARD_AREAS) as StewardArea[]).map((a) => (
          <button key={a} disabled={!editable || !!busy} onClick={() => pick(a)}
            className={cx('rounded-xl border p-3 text-center font-bold transition', area === a ? 'border-teal bg-teal text-white dark:text-[#14171a]' : 'border-line bg-surface-2', editable && area !== a && 'hover:border-teal', busy === a && 'animate-pulse')}>
            {STEWARD_AREAS[a].replace('ستيوارد ', '')}
          </button>
        ))}
      </div>
      {area && next && <p className="mt-3 text-sm text-muted">طريق ترقيتك: <b className="text-ink">{next}</b> — هتلاقي مذاكرتها في الأكاديمية.</p>}
    </Card>
  );
}

/** Manager: confirm the salary the employee typed (it becomes his pay rate; KPI = 12%). */
function SelfPayReview({ emp, id }: { emp: EmployeeDoc; id: string }) {
  const toast = useToast();
  const kpiMoney = useRestaurantProfile().profile.evalMode === 'kpi_bonus';
  const sp = emp.selfPay!;
  const [base, setBase] = useState(String(sp.base));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (approve: boolean) => {
    setBusy(true);
    try { await call('reviewSelfPay', { employeeId: id, approve, base: Number(base), note }); toast('ok', approve ? 'اتأكد المرتب' : 'اترفض وهيكتبه تاني'); } catch (e) { toast('error', errorMessage(e)); } finally { setBusy(false); }
  };
  const n = Math.round(Number(base)) || 0;
  return (
    <Card className={sp.status === 'pending' ? 'border-gold' : ''} title="المرتب اللي الموظف كتبه" subtitle={kpiMoney ? 'الموظف كتب مرتبه بنفسه — الـ KPI بيبقى 12٪ منه. مبيدخلش في الجزاءات والمرتبات غير بعد تأكيدك.' : 'الموظف كتب مرتبه بنفسه — مبيدخلش في الجزاءات والمرتبات غير بعد تأكيدك.'}>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm"><span className="mb-1 block text-muted">المرتب (ج)</span><input value={base} onChange={(e) => setBase(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" className="h-10 w-32 rounded-lg border border-line bg-canvas px-2" /></label>
        {kpiMoney && <span className="pb-2 text-sm">KPI: <b className="num text-teal">{Math.round(n * 0.12)} ج</b></span>}
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="ملاحظة (اختياري)" className="h-10 min-w-40 flex-1 rounded-lg border border-line bg-canvas px-2 text-sm" />
        <Button disabled={busy || n < 1000} onClick={() => go(true)}>{sp.status === 'confirmed' ? 'حدّث' : 'أكّد'}</Button>
        {sp.status !== 'confirmed' && <Button variant="secondary" disabled={busy} onClick={() => go(false)}>ارفض</Button>}
      </div>
      <p className="mt-2 text-xs text-muted">الحالة: {sp.status === 'confirmed' ? 'متأكد ✅' : sp.status === 'rejected' ? 'مرفوض' : 'مستني تأكيدك'}</p>
    </Card>
  );
}
