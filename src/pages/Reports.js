import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { where } from 'firebase/firestore';
import { FileSpreadsheet, FileText, Printer, Download, Mail } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { useCollection, useKpiConfig } from '@/lib/hooks';
import { Button, Card, Field, Input, PageHeader, Select, Table, useToast } from '@/components/ui';
import { monthLabel } from '@/lib/format';
import { localDate, monthKey, prevMonths } from '@shared/dates';
import { toCsv, toTxtReport } from '@shared/csv';
import { DEPARTMENTS, positionById } from '@shared/roles';
import { summarizeMonth } from '@shared/attendance';
import { masteryPercent } from '@shared/srs';
import { MENU_ITEMS } from '@shared/data/menu2026';
import { allLessons } from '@shared/academy';
const REPORTS = {
    performance: 'تقرير الأداء الشهري للموظفين',
    department: 'تقرير الأقسام',
    attendance: 'تقرير الحضور والانصراف',
    training: 'تقرير إكمال التدريب',
    trend: 'مقارنة ثلاثة أشهر',
};
function download(name, content, type) {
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
    const [report, setReport] = useState('performance');
    const [month, setMonth] = useState(monthKey(localDate()));
    const months = prevMonths(month, 3).reverse();
    const emps = useCollection('employees', [], 'e');
    const kpis = useCollection('monthlyKPI', [where('month', 'in', months)], `k${month}`);
    const days = useCollection('attendanceDays', [where('month', '==', month)], `d${month}`);
    const assigns = useCollection('trainingAssignments', [where('month', '==', month)], `a${month}`);
    const prog = useCollection('trainingProgress', [], 'p');
    const staff = emps.data.filter((e) => e.accessRole !== 'gm');
    const lessons = allLessons();
    const mainIds = MENU_ITEMS.filter((i) => !i.isAddon).map((i) => i.id);
    const k = (eid, m = month) => kpis.data.find((x) => x.employeeId === eid && x.month === m);
    const comp = (x, key) => x?.result.components.find((c) => c.key === key)?.earnedPoints ?? null;
    const n = (v) => (v == null ? '—' : String(Math.round(v * 10) / 10));
    const table = useMemo(() => {
        switch (report) {
            case 'performance':
                return {
                    head: ['الكود', 'الموظف', 'الوظيفة', `دقة التدريب اليومي /${cfg.daily.accuracy}`, `الالتزام بالتدريب /${cfg.daily.commitment}`, 'نظري', 'التقييم العملي', 'الحضور', 'عملي', 'الإجمالي', 'التقدير', 'الحالة'],
                    rows: staff.map((e) => { const x = k(e.id); return [e.employeeCode, e.fullName, positionById(e.positionId)?.titleAr ?? '', n(comp(x, 'dailyAccuracy')), n(comp(x, 'dailyCommitment')), n(x?.result.theoretical), n(comp(x, 'practicalManual') ?? comp(x, 'practicalEvaluations')), n(comp(x, 'attendance')), n(x?.result.practical), n(x?.result.total), x?.result.gradeAr ?? 'غير محسوب', x ? (x.locked ? 'معتمد' : 'مبدئي') : '—']; }),
                };
            case 'department':
                return {
                    head: ['القسم', 'عدد الموظفين', 'محسوب', 'متوسط KPI', 'أعلى', 'أدنى', 'ممتاز', 'يحتاج تحسين'],
                    rows: Object.keys(DEPARTMENTS).map((d) => {
                        const es = staff.filter((e) => e.department === d);
                        const ks = es.map((e) => k(e.id)).filter(Boolean);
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
                    rows: staff.map((e) => { const v = months.map((m) => k(e.id, m)?.result.total ?? null); const a = v.filter((x) => x != null); return [e.employeeCode, e.fullName, ...v.map(n), a.length >= 2 ? n(a[a.length - 1] - a[a.length - 2]) : '—']; }),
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
    return (_jsxs("div", { children: [_jsxs("div", { className: "no-print", children: [_jsx(PageHeader, { title: "\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631 \u0648\u0627\u0644\u062A\u0635\u062F\u064A\u0631", subtitle: "\u0646\u0641\u0633 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0639\u0631\u0648\u0636\u0629 \u0641\u064A \u0644\u0648\u062D\u0627\u062A \u0627\u0644\u0646\u0638\u0627\u0645 \u2014 CSV \u0628\u062A\u0631\u0645\u064A\u0632 UTF-8 BOM\u060C TXT\u060C \u0648\u0637\u0628\u0627\u0639\u0629 PDF (A4 \u0623\u0641\u0642\u064A)", icon: _jsx(FileSpreadsheet, { className: "size-6" }) }), _jsx(Card, { children: _jsxs("div", { className: "grid gap-3 sm:grid-cols-[1fr_200px_auto]", children: [_jsx(Field, { label: "\u0646\u0648\u0639 \u0627\u0644\u062A\u0642\u0631\u064A\u0631", children: _jsx(Select, { value: report, onChange: (e) => setReport(e.target.value), children: Object.entries(REPORTS).map(([k2, v]) => _jsx("option", { value: k2, children: v }, k2)) }) }), _jsx(Field, { label: "\u0627\u0644\u0634\u0647\u0631", children: _jsx(Input, { type: "month", value: month, onChange: (e) => setMonth(e.target.value) }) }), _jsxs("div", { className: "flex flex-wrap items-end gap-2", children: [_jsxs(Button, { onClick: exportCsv, children: [_jsx(Download, { className: "size-4" }), "CSV"] }), _jsxs(Button, { variant: "secondary", onClick: exportTxt, children: [_jsx(FileText, { className: "size-4" }), "TXT"] }), _jsxs(Button, { variant: "secondary", onClick: () => window.print(), children: [_jsx(Printer, { className: "size-4" }), "\u0637\u0628\u0627\u0639\u0629 / PDF"] }), _jsxs(Button, { variant: "secondary", onClick: async () => { try {
                                                const r = await call('sendMonthlyReportNow', { month });
                                                toast('ok', `اتبعت التقرير لـ ${r.recipients} مدير`);
                                            }
                                            catch (e) {
                                                toast('error', errorMessage(e));
                                            } }, children: [_jsx(Mail, { className: "size-4" }), "\u0627\u0628\u0639\u062A \u0628\u0627\u0644\u0625\u064A\u0645\u064A\u0644 \u0644\u0644\u0625\u062F\u0627\u0631\u0629"] })] })] }) })] }), _jsxs("div", { className: "mt-4 print-area", children: [_jsxs("div", { className: "print-only mb-4", children: [_jsxs("div", { className: "flex items-center justify-between border-b-2 border-black pb-2", children: [_jsxs("div", { children: [_jsx("h1", { className: "text-2xl font-bold", children: brand }), _jsx("p", { children: title })] }), _jsx("img", { src: "/logo.png", alt: "", className: "h-14" })] }), _jsxs("p", { className: "mt-1 text-xs", children: ["\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0625\u0646\u0634\u0627\u0621: ", generatedAt, " \u00B7 \u0623\u0646\u0634\u0623\u0647: ", employee?.fullName] })] }), _jsx(Table, { head: table.head, children: table.rows.map((r, i) => _jsx("tr", { children: r.map((c, j) => _jsx("td", { className: "px-3 py-1.5 num whitespace-nowrap", children: c }, j)) }, i)) }), _jsx("p", { className: "mt-2 text-xs text-muted no-print", children: "\u0627\u0644\u062A\u0642\u0631\u064A\u0631 \u0627\u0644\u0634\u0647\u0631\u064A \u0628\u064A\u062A\u0628\u0639\u062A \u0644\u0644\u0625\u062F\u0627\u0631\u0629 \u0628\u0627\u0644\u0625\u064A\u0645\u064A\u0644 \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627 \u0623\u0648\u0644 \u0643\u0644 \u0634\u0647\u0631." }), _jsx("p", { className: "mt-2 text-xs text-muted", children: "\u0627\u0644\u062A\u0642\u062F\u064A\u0631\u0627\u062A \u062A\u0648\u0635\u064A\u0627\u062A \u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0648\u0644\u064A\u0633\u062A \u0642\u0631\u0627\u0631\u0627\u062A \u0648\u0638\u064A\u0641\u064A\u0629 \u062A\u0644\u0642\u0627\u0626\u064A\u0629." }), _jsx("div", { className: "mt-10 grid gap-8 text-sm sm:grid-cols-3", children: ['إعداد: ____________________', 'مراجعة مدير المطعم: ____________________', 'اعتماد المدير العام: ____________________'].map((s) => _jsxs("div", { className: "border-t border-line pt-2", children: [s, _jsx("p", { className: "mt-4 text-xs text-muted", children: "\u0627\u0644\u062A\u0627\u0631\u064A\u062E: ____ / ____ / ________" })] }, s)) })] })] }));
}
