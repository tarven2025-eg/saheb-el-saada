import { SetupChecklist } from '@/components/SetupChecklist';
import { useBranch } from '@/lib/branch';
import { ManagerToDo } from '@/components/ManagerToDo';
import { normName } from '@shared/dailySheet';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { LayoutDashboard, Users, UserCheck, Clock3, UserX, ClipboardList, TrendingUp, LayoutGrid, Rows3, Zap, BellRing } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { useCollection, useRestaurantProfile } from '@/lib/hooks';
import { Badge, BarList, Button, Card, Input, PageHeader, Select, SidePanel, Stat, Table, Empty, Progress, cx, useToast } from '@/components/ui';
import { fmtNum, monthLabel } from '@/lib/format';
import { localDate, monthKey, prevMonths } from '@shared/dates';
import { DEPARTMENTS, positionsFor, positionById, type DepartmentId } from '@shared/roles';
import { GRADE_LABELS, trendOf, type GradeKey } from '@shared/kpi';
import { isWeak, type CardState } from '@shared/srs';
import { careerLabel } from '@shared/career';
import type { EmployeeDoc, MonthlyKpiDoc } from '@shared/types';

interface Row { emp: EmployeeDoc & { id: string }; kpi?: MonthlyKpiDoc; prev?: MonthlyKpiDoc; assessments: number; late: number; absent: number; missing: number; weak: number | null; trend: ReturnType<typeof trendOf> }

export default function ManagerDashboard() {
  const { can, eid, rid, role } = useAuth();
  const { profile, needsSetup } = useRestaurantProfile();
  const noKpi = profile.evalMode === 'none';
  const [month, setMonth] = useState(monthKey(localDate()));
  const months = prevMonths(month, 3);
  const scope = can('manager') ? [] : [where('supervisorId', '==', eid ?? '')];
  const k = `${month}${can('manager')}`;
  const emps = useCollection<EmployeeDoc>('employees', scope, `e${k}`);
  const kpis = useCollection<MonthlyKpiDoc>('monthlyKPI', [...scope, where('month', 'in', months)], `k${k}`);
  const assess = useCollection<{ employeeId: string; status: string }>('practicalAssessments', [...scope, where('month', '==', month)], `a${k}`);
  const days = useCollection<{ employeeId: string; lateMinutes: number; status: string; excused?: boolean; corrected?: boolean }>('attendanceDays', [...scope, where('month', '==', month)], `d${k}`);
  const progress = useCollection<{ cards: Record<string, CardState> }>(can('manager') ? 'trainingProgress' : null, [], `tp${k}`);
  const todayStr = localDate();
  const drills = useCollection<{ employeeId: string; status: string; correct?: number }>('dailyDrills', [...scope, where('date', '==', todayStr)], `dr${k}${todayStr}`);
  const dstats = useCollection<{ employeeId: string; days: number; correct: number; total: number }>('dailyStats', [...scope, where('month', '==', month)], `ds${k}`);
  const toast = useToast();
  const [reminding, setReminding] = useState(false);
  const [view, setView] = useState<'table' | 'cards'>('table');
  const [f, setF] = useState({ q: '', dept: 'all', pos: 'all', status: 'all', grade: 'all' });
  const [open, setOpen] = useState<Row | null>(null);

  const { inBranch } = useBranch();
  const rows: Row[] = useMemo(() => emps.data.filter(inBranch).filter((e) => e.accessRole !== 'gm' && e.id !== eid).map((emp) => {
    const kpi = kpis.data.find((x) => x.employeeId === emp.id && x.month === month);
    const hist = kpis.data.filter((x) => x.employeeId === emp.id).map((x) => ({ month: x.month, total: x.result.total }));
    const d = days.data.filter((x) => x.employeeId === emp.id);
    const prog = progress.data.find((p) => p.id === emp.id);
    return {
      emp, kpi, prev: kpis.data.find((x) => x.employeeId === emp.id && x.month === months[1]),
      assessments: assess.data.filter((a) => a.employeeId === emp.id && a.status !== 'voided').length,
      late: d.filter((x) => x.lateMinutes > 0 && !x.excused).length, absent: d.filter((x) => x.status === 'absent' && !x.excused).length,
      missing: d.filter((x) => (x.status === 'missing_in' || x.status === 'missing_out') && !x.corrected).length,
      weak: prog ? Object.values(prog.cards ?? {}).filter(isWeak).length : can('manager') ? 0 : null,
      trend: trendOf(hist),
    };
  }), [emps.data, kpis.data, days.data, assess.data, progress.data, month, months, eid, can, inBranch]);

  const filtered = rows.filter((r) => (f.dept === 'all' || r.emp.department === f.dept) && (f.pos === 'all' || r.emp.positionId === f.pos) &&
    (f.status === 'all' || r.emp.status === f.status) && (f.grade === 'all' || r.kpi?.result.grade === f.grade || (f.grade === 'none' && !r.kpi)) &&
    (!f.q.trim() || normName(r.emp.fullName).includes(normName(f.q)) || String(r.emp.employeeCode ?? '').includes(f.q.trim()) || String(r.emp.deviceUserId ?? '').includes(f.q.trim())));
  const active = rows.filter((r) => r.emp.status === 'active');
  const withKpi = rows.filter((r) => r.kpi);
  const needTraining = rows.filter((r) => (!noKpi && r.kpi && r.kpi.result.total < 70) || (r.weak ?? 0) >= 10);
  const improving = rows.filter((r) => r.trend.direction === 'up').sort((a, b) => b.trend.delta - a.trend.delta);
  const top = [...withKpi].sort((a, b) => b.kpi!.result.total - a.kpi!.result.total).slice(0, 5);
  const pendingEval = active.filter((r) => r.assessments === 0);
  const deptRows = (Object.keys(DEPARTMENTS) as DepartmentId[]).map((d) => {
    const xs = withKpi.filter((r) => r.emp.department === d);
    return { label: DEPARTMENTS[d].ar, value: xs.length ? xs.reduce((s, r) => s + r.kpi!.result.total, 0) / xs.length : null, hint: `${xs.length} موظف` };
  }).filter((r) => r.value != null);
  const grades: GradeKey[] = ['excellent', 'very_good', 'good', 'needs_improvement'];

  return (
    <div>
      <PageHeader title={can('manager') ? 'لوحة الأداء' : 'لوحة أداء فريقي'} subtitle={`${monthLabel(month)} · التقديرات توصيات لمراجعة الإدارة وليست قرارات وظيفية`} icon={<LayoutDashboard className="size-6" />}
        actions={<Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" aria-label="الشهر" />} />
      {can('manager') && <ManagerToDo />}
      {needsSetup && role === 'gm' && (
        <Link to="/setup/profile" className="lift mb-4 block rounded-3xl border-2 border-gold bg-gold/10 p-4">
          <span className="block text-lg font-extrabold">⚙️ ظبّط إيفرا على مطعمك</span>
          <span className="block text-sm text-muted">3 أسئلة: نوع المكان، نوع الخدمة، ونظام التقييم — والتدريب كله يتشكّل على طريقة شغلك.</span>
        </Link>
      )}
      {can('manager') && <SetupChecklist />}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-6">
        <Stat label="عدد الموظفين" value={rows.length} icon={<Users className="size-4" />} />
        <Stat label="النشطون" value={active.length} icon={<UserCheck className="size-4" />} />
        <Stat label="أيام تأخير" value={rows.reduce((s, r) => s + r.late, 0)} icon={<Clock3 className="size-4" />} tone="gold" />
        <Stat label="غياب بدون إذن" value={rows.reduce((s, r) => s + r.absent, 0)} icon={<UserX className="size-4" />} tone="crimson" />
        <Stat label="تقييمات عملية معلقة" value={pendingEval.length} icon={<ClipboardList className="size-4" />} tone="gold" />
        <Stat label="أداء في تحسن" value={improving.length} icon={<TrendingUp className="size-4" />} />
      </div>

      {(() => {
        const learners = rows.filter((r) => r.emp.status === 'active' && !['gm', 'manager'].includes(r.emp.accessRole));
        const done = new Set(drills.data.filter((x) => x.status === 'done').map((x) => x.employeeId));
        const notYet = learners.filter((r) => !done.has(r.emp.id));
        return (
          <Card className="mt-4" title={<span className="flex items-center gap-2"><Zap className="size-4 text-teal" />تدريب النهارده</span>} subtitle="مين دخل اتدرب النهارده ومين لأ — والتذكير بيروح على موبايلاتهم"
            actions={<Button size="sm" loading={reminding} disabled={!notYet.length} onClick={async () => { setReminding(true); try { const r = await call<{ reminded: number; pushed: number }>('remindUntrained', {}); toast('ok', `اتبعت تذكير لـ ${r.reminded} موظف — وصل إشعار على موبايل ${r.pushed} منهم${r.reminded > r.pushed ? '، والباقي لسه مفعّلوش الإشعارات' : ''}`); } catch (e) { toast('error', errorMessage(e)); } setReminding(false); }}><BellRing className="size-4" />فكّر اللي متدربوش</Button>}>
            <div className="flex items-center gap-3"><span className="text-2xl font-extrabold num">{learners.length - notYet.length}<span className="text-base font-normal text-muted">/{learners.length}</span></span><div className="flex-1"><Progress value={learners.length ? ((learners.length - notYet.length) / learners.length) * 100 : 0} label="نسبة اللي اتدربوا النهارده" /></div></div>
            {notYet.length > 0 ? <p className="mt-2 text-sm text-muted">لسه متدربوش: {notYet.map((r) => r.emp.fullName.split(/\s–\s|–/).pop()?.trim() ?? r.emp.fullName).join('، ')}</p> : learners.length > 0 && <p className="mt-2 text-sm text-ok">الكل اتدرب النهارده 👏</p>}
            <p className="mt-1 text-xs text-muted">الموقع بيبعت تذكير لوحده الساعة 1 الضهر و9:30 بالليل للي لسه متدربش{noKpi ? '.' : '، والالتزام بالتدريب داخل في الـKPI.'}</p>
          </Card>
        );
      })()}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {!noKpi && <>
        <Card title="توزيع تقديرات KPI" subtitle={`${withKpi.length} موظف محسوب`}>
          <BarList rows={grades.map((g) => ({ label: GRADE_LABELS[g], value: withKpi.filter((r) => r.kpi!.result.grade === g).length }))} />
        </Card>
        <Card title="مقارنة الأقسام" subtitle="متوسط KPI">
          <BarList rows={deptRows as { label: string; value: number; hint: string }[]} max={100} emptyText="لم يتم حساب KPI لهذا الشهر" />
        </Card>
        <Card title="الأعلى أداءً">
          {top.length ? <ol className="space-y-2">{top.map((r, i) => <li key={r.emp.id} className="flex justify-between text-sm"><span><span className="num text-muted">{i + 1}.</span> {r.emp.fullName}</span><b className="num">{fmtNum(r.kpi!.result.total, 1)}</b></li>)}</ol> : <p className="text-sm text-muted">لا توجد بيانات</p>}
        </Card>
        </>}
        <Card title="يحتاجون تدريبًا إضافيًا" subtitle={noKpi ? '10+ أصناف منيو ضعيفة' : 'KPI أقل من 70 أو 10+ أصناف منيو ضعيفة'}>
          {needTraining.length ? <ul className="space-y-1 text-sm">{needTraining.slice(0, 8).map((r) => <li key={r.emp.id} className="flex justify-between"><button className="text-teal" onClick={() => setOpen(r)}>{r.emp.fullName}</button><span className="text-muted num">{r.kpi ? fmtNum(r.kpi.result.total, 1) : '—'} · ضعيف {r.weak ?? '—'}</span></li>)}</ul> : <p className="text-sm text-muted">لا يوجد</p>}
        </Card>
        <Card title="أداء في تحسن" subtitle="مقارنة بالشهر السابق">
          {improving.length ? <ul className="space-y-1 text-sm">{improving.slice(0, 8).map((r) => <li key={r.emp.id} className="flex justify-between"><span>{r.emp.fullName}</span><span className="num text-ok">+{fmtNum(r.trend.delta, 1)}</span></li>)}</ul> : <p className="text-sm text-muted">لا توجد بيانات مقارنة</p>}
        </Card>
        <Card title="بانتظار تقييم عملي" subtitle="هذا الشهر">
          {pendingEval.length ? <div className="flex flex-wrap gap-1">{pendingEval.slice(0, 20).map((r) => <Link key={r.emp.id} to={`/evaluate?employee=${r.emp.id}`}><Badge tone="gold">{r.emp.fullName}</Badge></Link>)}</div> : <p className="text-sm text-muted">تم تقييم الجميع</p>}
        </Card>
      </div>

      <Card className="mt-4" title="الموظفون" actions={<div className="flex gap-1"><Button size="sm" variant={view === 'table' ? 'primary' : 'secondary'} onClick={() => setView('table')} aria-label="جدول"><Rows3 className="size-4" /></Button><Button size="sm" variant={view === 'cards' ? 'primary' : 'secondary'} onClick={() => setView('cards')} aria-label="بطاقات"><LayoutGrid className="size-4" /></Button></div>}>
        <div className="mb-3 grid gap-2 sm:grid-cols-5">
          <Input placeholder="بحث بالاسم أو الكود" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <Select value={f.dept} onChange={(e) => setF({ ...f, dept: e.target.value })}><option value="all">كل الأقسام</option>{Object.entries(DEPARTMENTS).map(([k2, v]) => <option key={k2} value={k2}>{v.ar}</option>)}</Select>
          <Select value={f.pos} onChange={(e) => setF({ ...f, pos: e.target.value })}><option value="all">كل الوظائف</option>{positionsFor(rid).map((p) => <option key={p.id} value={p.id}>{p.titleAr}</option>)}</Select>
          <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="all">كل الحالات</option><option value="active">نشط</option><option value="invited">مدعو</option><option value="unlinked">غير مرتبط بحساب</option><option value="suspended">موقوف</option></Select>
          <Select value={f.grade} onChange={(e) => setF({ ...f, grade: e.target.value })}><option value="all">كل التقديرات</option>{grades.map((g) => <option key={g} value={g}>{GRADE_LABELS[g]}</option>)}<option value="none">غير محسوب</option></Select>
        </div>
        {filtered.length === 0 ? <Empty title="لا توجد نتائج" /> : view === 'table' ? (
          <Table head={['الموظف', 'الوظيفة', ...(noKpi ? [] : ['KPI', 'التقدير', 'نظري/عملي']), 'الاتجاه', 'أيام التدريب', 'تقييمات', 'تأخير', '']}>
            {filtered.map((r) => (
              <tr key={r.emp.id} className="hover:bg-surface-2 cursor-pointer" onClick={() => setOpen(r)}>
                <td className="px-3 py-2 font-semibold">{r.emp.fullName}<span className="block text-xs text-muted num">{r.emp.employeeCode}</span></td>
                <td className="px-3 py-2">{positionById(r.emp.positionId)?.titleAr}</td>
                {!noKpi && <>
                <td className="px-3 py-2 num font-bold">{r.kpi ? fmtNum(r.kpi.result.total, 1) : '—'}{r.kpi?.locked && ' 🔒'}</td>
                <td className="px-3 py-2">{r.kpi ? <Badge tone={r.kpi.result.total >= 80 ? 'ok' : r.kpi.result.total >= 70 ? 'gold' : 'crimson'}>{r.kpi.result.gradeAr}</Badge> : '—'}</td>
                <td className="px-3 py-2 num text-xs">{r.kpi ? `${fmtNum(r.kpi.result.theoretical, 1)} / ${fmtNum(r.kpi.result.practical, 1)}` : '—'}</td>
                </>}
                <td className={cx('px-3 py-2 num', r.trend.direction === 'up' ? 'text-ok' : r.trend.direction === 'down' ? 'text-crimson' : 'text-muted')}>{r.trend.direction === 'none' ? '—' : `${r.trend.delta > 0 ? '+' : ''}${fmtNum(r.trend.delta, 1)}`}</td>
                <td className="px-3 py-2 num">{dstats.data.find((x) => x.employeeId === r.emp.id)?.days ?? 0}</td>
                <td className="px-3 py-2 num">{r.assessments}</td><td className="px-3 py-2 num">{r.late}</td>
                <td className="px-3 py-2 text-teal text-xs">التفاصيل</td>
              </tr>
            ))}
          </Table>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((r) => (
              <button key={r.emp.id} onClick={() => setOpen(r)} className="rounded-xl border border-line p-3 text-start hover:border-teal">
                <div className="flex justify-between"><div><p className="font-bold">{r.emp.fullName}</p><p className="text-xs text-muted">{positionById(r.emp.positionId)?.titleAr}</p></div><p className="text-2xl font-extrabold num">{r.kpi ? fmtNum(r.kpi.result.total, 1) : '—'}</p></div>
                <div className="mt-2 flex flex-wrap gap-1">{r.kpi && <Badge tone="teal">{r.kpi.result.gradeAr}</Badge>}<Badge>تقييمات {r.assessments}</Badge><Badge>تأخير {r.late}</Badge>{r.weak != null && <Badge tone={r.weak >= 10 ? 'crimson' : 'neutral'}>منيو ضعيف {r.weak}</Badge>}</div>
              </button>
            ))}
          </div>
        )}
      </Card>

      <SidePanel open={!!open} onClose={() => setOpen(null)} title={open?.emp.fullName ?? ''}>
        {open && (
          <>
            <Card>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <p><b>الكود:</b> <span className="num">{open.emp.employeeCode}</span></p><p><b>الوظيفة:</b> {positionById(open.emp.positionId)?.titleAr}</p>
                <p><b>القسم:</b> {DEPARTMENTS[open.emp.department]?.ar}</p><p><b>المستوى الوظيفي:</b> {careerLabel(open.emp.careerLevel)}</p>
                <p><b>الحالة:</b> {open.emp.status}</p><p><b>أيام تأخير/غياب:</b> <span className="num">{open.late}/{open.absent}</span></p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to={`/employees/${open.emp.id}`}><Button size="sm">الملف الكامل</Button></Link>
                <Link to={`/evaluate?employee=${open.emp.id}`}><Button size="sm" variant="secondary">تقييم عملي</Button></Link>
                <Link to="/development/manage"><Button size="sm" variant="secondary">خطة تحسين</Button></Link>
              </div>
            </Card>
            <Card title={`KPI – ${monthLabel(month)}`} subtitle={open.kpi ? `${open.kpi.result.gradeAr} · ${open.kpi.locked ? 'مقفل' : 'غير مقفل'}` : 'غير محسوب'}>
              {open.kpi ? (
                <ul className="space-y-2 text-sm">
                  {open.kpi.result.components.map((c) => (
                    <li key={c.key} className="rounded-lg bg-surface-2 p-2">
                      <div className="flex justify-between"><b>{c.labelAr}</b><span className="num">{c.earnedPoints == null ? '—' : fmtNum(c.earnedPoints, 1)} / {fmtNum(c.maxPoints, 1)}</span></div>
                      <p className="text-xs text-muted">{c.formulaAr}</p>
                    </li>
                  ))}
                  {open.kpi.result.notesAr.map((n) => <li key={n} className="text-xs text-muted">• {n}</li>)}
                </ul>
              ) : <p className="text-sm text-muted">احسب KPI من صفحة مؤشرات الأداء.</p>}
              {open.prev && <p className="mt-2 text-xs text-muted">الشهر السابق: <span className="num">{fmtNum(open.prev.result.total, 1)}</span></p>}
            </Card>
          </>
        )}
      </SidePanel>
    </div>
  );
}
