import { useEffect, useMemo, useState } from 'react';
import { useBranch } from '@/lib/branch';
import { where } from 'firebase/firestore';
import { FileSpreadsheet, FileText, Printer, Download, Mail } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { useCollection, useKpiConfig, useKpiOn } from '@/lib/hooks';
import { Button, Card, Field, Input, PageHeader, Select, Table, useToast } from '@/components/ui';
import { monthLabel } from '@/lib/format';
import { localDate, monthKey, prevMonths } from '@shared/dates';
import { toCsv, toTxtReport } from '@shared/csv';
import { DEPARTMENTS, positionById, type DepartmentId } from '@shared/roles';
import { summarizeMonth } from '@shared/attendance';
import { masteryPercent } from '@shared/srs';
import { MENU_ITEMS } from '@shared/data/menu2026';
import { allLessons } from '@shared/academy';
import { RestaurantMark } from '@/components/Layout';
import type { EmployeeDoc, MonthlyKpiDoc, AttendanceDayDoc, TrainingProgressDoc } from '@shared/types';

type ReportId = 'performance' | 'department' | 'attendance' | 'training' | 'trend';
const REPORTS: Record<ReportId, string> = {
  performance: 'تقرير الأداء الشهري للموظفين',
  department: 'تقرير الأقسام',
  attendance: 'تقرير الحضور والانصراف',
  training: 'تقرير إكمال التدريب',
  trend: 'مقارنة ثلاثة أشهر',
};

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Reports() {
  const { employee, restaurant } = useAuth();
  const toast = useToast();
  const cfg = useKpiConfig();
  const [report, setReport] = useState<ReportId>('performance');
  // Without a KPI the monthly-score reports have nothing to show: only attendance and training stay.
  const kpiOn = useKpiOn();
  const KPI_REPORTS: ReportId[] = ['performance', 'department', 'trend'];
  useEffect(() => { if (!kpiOn && KPI_REPORTS.includes(report)) setReport('attendance'); }, [kpiOn, report]); // eslint-disable-line react-hooks/exhaustive-deps
  const [month, setMonth] = useState(monthKey(localDate()));
  const months = prevMonths(month, 3).reverse();
  const emps = useCollection<EmployeeDoc>('employees', [], 'e');
  const kpis = useCollection<MonthlyKpiDoc>('monthlyKPI', [where('month', 'in', months)], `k${month}`);
  const days = useCollection<AttendanceDayDoc>('attendanceDays', [where('month', '==', month)], `d${month}`);
  const assigns = useCollection<{ employeeId: string; status: string }>('trainingAssignments', [where('month', '==', month)], `a${month}`);
  const prog = useCollection<TrainingProgressDoc>('trainingProgress', [], 'p');

  const { inBranch } = useBranch();
  const staff = emps.data.filter(inBranch).filter((e) => e.accessRole !== 'gm');
  const lessons = allLessons();
  const mainIds = MENU_ITEMS.filter((i) => !i.isAddon).map((i) => i.id);
  const k = (eid: string, m = month) => kpis.data.find((x) => x.employeeId === eid && x.month === m);
  const comp = (x: MonthlyKpiDoc | undefined, key: string) => x?.result.components.find((c) => c.key === key)?.earnedPoints ?? null;
  const n = (v: number | null | undefined) => (v == null ? '—' : String(Math.round(v * 10) / 10));

  const table = useMemo<{ head: string[]; rows: (string | number)[][] }>(() => {
    switch (report) {
      case 'performance':
        return {
          head: ['الكود', 'الموظف', 'الوظيفة', `دقة التدريب اليومي /${cfg.daily.accuracy}`, `الالتزام بالتدريب /${cfg.daily.commitment}`, `مهمة الأسبوع /${cfg.daily.mission}`, 'نظري', 'التقييم العملي', 'الحضور', 'عملي', 'الإجمالي', 'التقدير', 'الحالة'],
          rows: staff.map((e) => { const x = k(e.id); return [e.employeeCode, e.fullName, positionById(e.positionId)?.titleAr ?? '', n(comp(x, 'dailyAccuracy')), n(comp(x, 'dailyCommitment')), n(comp(x, 'weeklyMission')), n(x?.result.theoretical), n(comp(x, 'practicalManual') ?? comp(x, 'practicalEvaluations')), n(comp(x, 'attendance')), n(x?.result.practical), n(x?.result.total), x?.result.gradeAr ?? 'غير محسوب', x ? (x.locked ? 'معتمد' : 'مبدئي') : '—']; }),
        };
      case 'department':
        return {
          head: ['القسم', 'عدد الموظفين', 'محسوب', 'متوسط KPI', 'أعلى', 'أدنى', 'ممتاز', 'يحتاج تحسين'],
          rows: (Object.keys(DEPARTMENTS) as DepartmentId[]).map((d) => {
            const es = staff.filter((e) => e.department === d);
            const ks = es.map((e) => k(e.id)).filter(Boolean) as MonthlyKpiDoc[];
            const t = ks.map((x) => x.result.total);
            return [DEPARTMENTS[d].ar, es.length, ks.length, t.length ? n(t.reduce((a, b) => a + b, 0) / t.length) : '—', t.length ? n(Math.max(...t)) : '—', t.length ? n(Math.min(...t)) : '—', ks.filter((x) => x.result.grade === 'excellent').length, ks.filter((x) => x.result.grade === 'needs_improvement').length];
          }).filter((r) => Number(r[1]) > 0),
        };
      case 'attendance':
        return {
          head: ['الكود', 'الموظف', 'حضور', 'أيام تأخير', 'دقائق التأخير', 'أجازات', 'أجازات مش مأخوذة (بتتحسب في المرتب)', 'غياب بإذن', 'غياب بدون إذن'],
          rows: staff.map((e) => { const ds = days.data.filter((d) => d.employeeId === e.id); const s = summarizeMonth(ds, cfg.attendance.monthlyOffDays); return [e.employeeCode, e.fullName, s.presentDays, s.lateArrivals, s.lateMinutes, s.offDays, s.offUnused, ds.filter((d) => d.status === 'absent' && d.excused).length, s.unexcusedAbsences]; }),
        };
      case 'training':
        return {
          head: ['الكود', 'الموظف', 'مهام مُسندة', 'مكتملة', 'نسبة الإكمال', 'دروس الأكاديمية', 'إتقان المنيو (تدريب)'],
          rows: staff.map((e) => { const a = assigns.data.filter((x) => x.employeeId === e.id); const done = a.filter((x) => x.status === 'completed').length; const p = prog.data.find((x) => x.id === e.id); return [e.employeeCode, e.fullName, a.length, done, a.length ? `${Math.round((done / a.length) * 100)}%` : '—', `${lessons.filter((l) => p?.lessonsDone?.[l.id]).length}/${lessons.length}`, `${masteryPercent(p?.cards ?? {}, mainIds)}%`]; }),
        };
      case 'trend':
        return {
          head: ['الكود', 'الموظف', ...months.map(monthLabel), 'التغير'],
          rows: staff.map((e) => { const v = months.map((m) => k(e.id, m)?.result.total ?? null); const a = v.filter((x): x is number => x != null); return [e.employeeCode, e.fullName, ...v.map(n), a.length >= 2 ? n(a[a.length - 1] - a[a.length - 2]) : '—']; }),
        };
    }
  }, [report, staff, kpis.data, days.data, assigns.data, prog.data, month, cfg]); // eslint-disable-line react-hooks/exhaustive-deps

  const title = `${REPORTS[report]} — ${monthLabel(month)}`;
  const brand = restaurant?.isSaada ? 'صاحب السعادة – مسرح ومطعم' : (restaurant?.name ?? '');
  const generatedAt = new Date().toLocaleString('ar-EG-u-nu-latn');
  const exportCsv = () => download(`${report}-${month}.csv`, toCsv([[title], [`${brand} · أُنشئ ${generatedAt}`], [], table.head, ...table.rows]), 'text/csv;charset=utf-8');
  const exportTxt = () => download(`${report}-${month}.txt`, toTxtReport(`${brand} – ${title}`, [
    { heading: 'بيانات التقرير', lines: [`تاريخ الإنشاء: ${generatedAt}`, `أنشأه: ${employee?.fullName ?? ''}`, 'التقديرات توصيات لمراجعة الإدارة وليست قرارات وظيفية تلقائية.'] },
    { heading: 'البيانات', lines: table.rows.map((r) => r.map((c, i) => `${table.head[i]}: ${c}`).join(' | ')) },
  ]), 'text/plain;charset=utf-8');

  return (
    <div>
      <div className="no-print">
        <PageHeader title="التقارير والتصدير" subtitle="نفس البيانات المعروضة في لوحات النظام — CSV بترميز UTF-8 BOM، TXT، وطباعة PDF (A4 أفقي)" icon={<FileSpreadsheet className="size-6" />} />
        <Card>
          <div className="grid gap-3 sm:grid-cols-[1fr_200px_auto]">
            <Field label="نوع التقرير"><Select value={report} onChange={(e) => setReport(e.target.value as ReportId)}>{Object.entries(REPORTS).filter(([k2]) => kpiOn || !KPI_REPORTS.includes(k2 as ReportId)).map(([k2, v]) => <option key={k2} value={k2}>{v}</option>)}</Select></Field>
            <Field label="الشهر"><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></Field>
            <div className="flex flex-wrap items-end gap-2"><Button onClick={exportCsv}><Download className="size-4" />CSV</Button><Button variant="secondary" onClick={exportTxt}><FileText className="size-4" />TXT</Button><Button variant="secondary" onClick={() => window.print()}><Printer className="size-4" />طباعة / PDF</Button><Button variant="secondary" onClick={async () => { try { const r = await call<{ recipients: number }>('sendMonthlyReportNow', { month }); toast('ok', `اتبعت التقرير لـ ${r.recipients} مدير`); } catch (e) { toast('error', errorMessage(e)); } }}><Mail className="size-4" />ابعت بالإيميل للإدارة</Button></div>
          </div>
        </Card>
      </div>
      <div className="mt-4 print-area">
        <div className="print-only mb-4">
          <div className="flex items-center justify-between border-b-2 border-black pb-2">
            <div><h1 className="text-2xl font-bold">{brand}</h1><p>{title}</p></div>
            <RestaurantMark className="h-14" />
          </div>
          <p className="mt-1 text-xs">تاريخ الإنشاء: {generatedAt} · أنشأه: {employee?.fullName}</p>
        </div>
        <Table head={table.head}>
          {table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="px-3 py-1.5 num whitespace-nowrap">{c}</td>)}</tr>)}
        </Table>
        <p className="mt-2 text-xs text-muted no-print">التقرير الشهري بيتبعت للإدارة بالإيميل تلقائيًا أول كل شهر.</p>
        <p className="mt-2 text-xs text-muted">التقديرات توصيات لمراجعة الإدارة وليست قرارات وظيفية تلقائية.</p>
        <div className="mt-10 grid gap-8 text-sm sm:grid-cols-3">
          {['إعداد: ____________________', 'مراجعة مدير المطعم: ____________________', 'اعتماد المدير العام: ____________________'].map((s) => <div key={s} className="border-t border-line pt-2">{s}<p className="mt-4 text-xs text-muted">التاريخ: ____ / ____ / ________</p></div>)}
        </div>
      </div>
    </div>
  );
}
