import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { where, orderBy, limit } from 'firebase/firestore';
import { shrinkImage } from '@/lib/image';
import { UserRound, Camera, Trophy, CheckCircle2, Circle, Sprout, ChevronLeft } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection, useDocData } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Badge, BarList, Button, Card, Empty, PageHeader, Progress, Select, Spinner, Table, cx, useToast } from '@/components/ui';
import { fmtDate, fmtDateTime, fmtNum, fmtPct, monthLabel } from '@/lib/format';
import { ACCESS_ROLES, DEPARTMENTS, POSITIONS, positionById } from '@shared/roles';
import { growthPositions } from '@shared/positionFocus';
import { CAREER_LEVELS, careerLabel, readinessIndicators } from '@shared/career';
import { masteryPercent } from '@shared/srs';
import { MENU_ITEMS } from '@shared/data/menu2026';
import { BADGES, levelOf } from '@shared/gamification';
import { allLessons } from '@shared/academy';
import { localDate, monthKey } from '@shared/dates';
import { summarizeMonth } from '@shared/attendance';
import { EXAM_KINDS } from '@shared/exam';
const LEADERSHIP = ['team_leadership', 'staff_coaching', 'leadership', 'staff_development'];
export default function EmployeeProfile({ self }) {
    const { id: paramId } = useParams();
    const { eid, can, user } = useAuth();
    const toast = useToast();
    const id = self ? eid : paramId;
    const { data: emp, loading } = useDocData(id ? `employees/${id}` : null);
    const sup = useDocData(emp?.supervisorId && can('supervisor') ? `employees/${emp.supervisorId}` : null);
    const shift = useDocData(emp?.shiftId ? `shifts/${emp.shiftId}` : null);
    const prog = useDocData(id ? `trainingProgress/${id}` : null);
    const eq = [where('employeeId', '==', id ?? '')];
    const kpis = useCollection(id ? 'monthlyKPI' : null, eq, `k${id}`);
    const exams = useCollection(id ? 'examSessions' : null, eq, `x${id}`);
    const assess = useCollection(id ? 'practicalAssessments' : null, eq, `p${id}`);
    const [month, setMonth] = useState(monthKey(localDate()));
    const days = useCollection(id ? 'attendanceDays' : null, [...eq, where('month', '==', month)], `d${id}${month}`);
    const plans = useCollection(id ? 'developmentPlans' : null, eq, `pl${id}`);
    const assignments = useCollection(id ? 'trainingAssignments' : null, eq, `as${id}`);
    const history = useCollection(id && (self || can('manager')) ? `employees/${id}/history` : null, [orderBy('at', 'desc'), limit(50)], `h${id}`);
    const [uploading, setUploading] = useState(false);
    const p = prog.data;
    const mainIds = MENU_ITEMS.filter((i) => !i.isAddon).map((i) => i.id);
    const mastery = masteryPercent(p?.cards ?? {}, mainIds);
    const lessons = allLessons();
    const lessonsDone = lessons.filter((l) => p?.lessonsDone?.[l.id]).length;
    const kpiHist = [...kpis.data].sort((a, b) => a.month.localeCompare(b.month));
    const official = assess.data.filter((a) => a.status !== 'voided');
    const compAvg = useMemo(() => {
        const m = {};
        official.forEach((a) => a.ratings.forEach((r) => { if (r.rating != null)
            (m[r.competencyId] ??= []).push((r.rating / 5) * 100); }));
        return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.reduce((s, x) => s + x, 0) / v.length]));
    }, [official]);
    const leadVals = Object.entries(compAvg).filter(([k]) => LEADERSHIP.includes(k)).map(([, v]) => v);
    const trainingCompletion = assignments.data.length ? (assignments.data.filter((a) => a.status === 'completed').length / assignments.data.length) * 100 : (lessonsDone / lessons.length) * 100;
    const readiness = readinessIndicators({
        kpiHistory: kpiHist.map((k) => ({ month: k.month, total: k.result.total })), practicalAvgByCompetency: compAvg, trainingCompletionPercent: trainingCompletion,
        menuMasteryPercent: mastery, leadershipAvg: leadVals.length ? leadVals.reduce((s, x) => s + x, 0) / leadVals.length : null, openImprovementPlans: plans.data.filter((x) => x.status === 'active').length,
    });
    const att = summarizeMonth(days.data);
    const branchList = useCollection('branches', [], 'brn');
    const branchName = (id) => branchList.data.find((b) => b.id === id)?.nameAr ?? (id === 'saada-main' ? 'الفرع الرئيسي' : id ?? '—');
    if (loading)
        return _jsx(Spinner, {});
    if (!emp)
        return _jsx(Empty, { title: "\u0627\u0644\u0645\u0644\u0641 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D" });
    const lvl = levelOf(p?.xp ?? 0);
    const careerIdx = CAREER_LEVELS.findIndex((l) => l.id === emp.careerLevel);
    async function upload(file) {
        if (!eid || !self)
            return;
        if (!file.type.startsWith('image/')) {
            toast('error', 'اختار صورة');
            return;
        }
        setUploading(true);
        try {
            await call('updateMyProfile', { photoURL: await shrinkImage(file) });
            toast('ok', 'تم تحديث الصورة');
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setUploading(false);
    }
    return (_jsxs("div", { className: "space-y-4", children: [_jsx(PageHeader, { title: self ? 'ملفي الشخصي' : 'ملف الموظف', icon: _jsx(UserRound, { className: "size-6" }), actions: !self && can('manager') ? _jsx(Link, { to: "/employees", children: _jsx(Button, { variant: "secondary", size: "sm", children: "\u0627\u0644\u0645\u0648\u0638\u0641\u0648\u0646" }) }) : undefined }), self && (_jsx("div", { className: "grid grid-cols-2 gap-3", children: [
                    { to: '/leaderboard', icon: _jsx(Trophy, { className: "size-6" }), title: 'لوحة الأبطال', sub: 'ترتيبك' },
                    { to: '/development', icon: _jsx(Sprout, { className: "size-6" }), title: 'تدريب الأسبوع', sub: 'أنشطتك' },
                ].map((t) => (_jsxs(Link, { to: t.to, className: "flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 hover:border-teal active:scale-[0.98] transition", children: [_jsx("span", { className: "grid size-11 shrink-0 place-items-center rounded-xl bg-teal-soft text-teal", children: t.icon }), _jsxs("span", { className: "min-w-0 flex-1", children: [_jsx("span", { className: "block font-bold", children: t.title }), _jsx("span", { className: "block truncate text-xs text-muted", children: t.sub })] }), _jsx(ChevronLeft, { className: "size-4 shrink-0 text-muted" })] }, t.to))) })), _jsxs(Card, { children: [_jsxs("div", { className: "flex flex-wrap items-center gap-4", children: [_jsxs("div", { className: "relative", children: [emp.photoURL ? _jsx("img", { src: emp.photoURL, alt: "", className: "size-20 rounded-2xl object-cover", referrerPolicy: "no-referrer" }) : _jsx("div", { className: "grid size-20 place-items-center rounded-2xl bg-teal-soft text-3xl font-bold text-teal", children: emp.fullName.slice(0, 1) }), self && _jsxs("label", { className: "absolute -bottom-2 -end-2 grid size-8 cursor-pointer place-items-center rounded-full bg-teal text-white dark:text-[#0f1716]", title: "\u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u0635\u0648\u0631\u0629", children: [_jsx(Camera, { className: "size-4" }), _jsx("input", { type: "file", accept: "image/png,image/jpeg,image/webp", className: "hidden", disabled: uploading, onChange: (e) => e.target.files?.[0] && upload(e.target.files[0]) })] })] }), _jsxs("div", { className: "flex-1 min-w-60", children: [_jsx("h2", { className: "text-2xl font-bold", children: emp.fullName }), _jsxs("div", { className: "mt-1 flex flex-wrap gap-2", children: [_jsx(Badge, { tone: "teal", children: positionById(emp.positionId)?.titleAr }), _jsx(Badge, { children: DEPARTMENTS[emp.department]?.ar }), _jsx(Badge, { children: ACCESS_ROLES[emp.accessRole]?.ar }), _jsx(Badge, { tone: "gold", children: careerLabel(emp.careerLevel) }), emp.isDemo && _jsx(Badge, { tone: "crimson", children: "\u0628\u064A\u0627\u0646\u0627\u062A \u062A\u062C\u0631\u064A\u0628\u064A\u0629" })] })] })] }), _jsxs("div", { className: "mt-4 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4", children: [_jsxs("p", { children: [_jsx("b", { children: "\u0643\u0648\u062F \u0627\u0644\u0645\u0648\u0638\u0641:" }), " ", _jsx("span", { className: "num", children: emp.employeeCode })] }), _jsxs("p", { children: [_jsx("b", { children: "\u0627\u0644\u0628\u0631\u064A\u062F:" }), " ", _jsx("span", { dir: "ltr", children: (emp.id === eid && user?.email) || emp.email || '—' })] }), _jsxs("p", { children: [_jsx("b", { children: "\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u062A\u0639\u064A\u064A\u0646:" }), " ", emp.employmentDate ? fmtDate(emp.employmentDate) : '—'] }), _jsxs("p", { children: [_jsx("b", { children: "\u0627\u0644\u0641\u0631\u0639:" }), " ", branchName(emp.branchId)] }), _jsxs("p", { children: [_jsx("b", { children: "\u0627\u0644\u0645\u0634\u0631\u0641:" }), " ", sup.data?.fullName ?? (emp.supervisorId ? '—' : 'لا يوجد')] }), _jsxs("p", { children: [_jsx("b", { children: "\u0627\u0644\u0648\u0631\u062F\u064A\u0629:" }), " ", shift.data ? `${shift.data.nameAr} (${shift.data.start}–${shift.data.end})` : 'غير محددة'] }), _jsxs("p", { children: [_jsx("b", { children: "\u0627\u0644\u062D\u0627\u0644\u0629:" }), " ", emp.status] })] })] }), !self && can('manager') && emp && _jsx(PromotionGate, { emp: emp, id: id }), _jsxs(Card, { title: "\u0627\u0644\u0645\u0633\u0627\u0631 \u0627\u0644\u0648\u0638\u064A\u0641\u064A", subtitle: "\u0645\u0624\u0634\u0631\u0627\u062A \u0627\u0633\u062A\u0631\u0634\u0627\u062F\u064A\u0629 \u2014 \u0627\u0644\u062A\u0631\u0642\u064A\u0629 \u0642\u0631\u0627\u0631 \u0625\u062F\u0627\u0631\u064A \u0648\u0644\u0627 \u062A\u062A\u0645 \u062A\u0644\u0642\u0627\u0626\u064A\u064B\u0627", children: [_jsx("ol", { className: "flex flex-wrap gap-2", children: CAREER_LEVELS.map((l, i) => _jsxs("li", { className: cx('flex items-center gap-1 rounded-full border px-3 py-1 text-sm', i === careerIdx ? 'border-teal bg-teal text-white dark:text-[#0f1716] font-bold' : i < careerIdx ? 'border-teal text-teal' : 'border-line text-muted'), children: [i < careerIdx ? _jsx(CheckCircle2, { className: "size-3.5" }) : _jsx(Circle, { className: "size-3.5" }), l.ar] }, l.id)) }), _jsx("div", { className: "mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3", children: readiness.indicators.map((x) => _jsxs("div", { className: cx('rounded-xl border p-3 text-sm', x.met ? 'border-ok/40 bg-teal-soft/40' : 'border-line'), children: [_jsxs("p", { className: "font-semibold", children: [x.met ? '✔' : '○', " ", x.labelAr] }), _jsx("p", { className: "num text-muted", children: x.value })] }, x.labelAr)) }), _jsx("p", { className: "mt-3 text-sm font-semibold", children: readiness.summaryAr })] }), _jsxs("div", { className: "grid gap-4 lg:grid-cols-2", children: [_jsx(Card, { title: "\u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0648\u0625\u062A\u0642\u0627\u0646 \u0627\u0644\u0645\u0646\u064A\u0648", subtitle: "\u0628\u064A\u0627\u0646\u0627\u062A \u062A\u062F\u0631\u064A\u0628\u064A\u0629 \u062A\u062D\u0641\u064A\u0632\u064A\u0629", children: _jsxs("div", { className: "space-y-3 text-sm", children: [_jsxs("div", { children: [_jsxs("div", { className: "flex justify-between", children: [_jsx("span", { children: "\u0625\u062A\u0642\u0627\u0646 \u0627\u0644\u0645\u0646\u064A\u0648" }), _jsxs("span", { className: "num", children: [mastery, "%"] })] }), _jsx(Progress, { value: mastery })] }), _jsxs("div", { children: [_jsxs("div", { className: "flex justify-between", children: [_jsx("span", { children: "\u062F\u0631\u0648\u0633 \u0627\u0644\u0623\u0643\u0627\u062F\u064A\u0645\u064A\u0629" }), _jsxs("span", { className: "num", children: [lessonsDone, "/", lessons.length] })] }), _jsx(Progress, { value: (lessonsDone / lessons.length) * 100 })] }), _jsxs("div", { children: [_jsxs("div", { className: "flex justify-between", children: [_jsx("span", { children: "\u0625\u0643\u0645\u0627\u0644 \u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u0645\u064F\u0633\u0646\u062F" }), _jsxs("span", { className: "num", children: [Math.round(trainingCompletion), "%"] })] }), _jsx(Progress, { value: trainingCompletion })] }), _jsxs("p", { children: ["\u0627\u0644\u0645\u0633\u062A\u0648\u0649: ", _jsx("b", { children: lvl.titleAr }), " \u00B7 ", _jsx("span", { className: "num", children: fmtNum(p?.xp ?? 0) }), " XP"] }), _jsx("div", { className: "flex flex-wrap gap-1", children: (p?.badges ?? []).map((b) => _jsxs(Badge, { tone: "gold", children: [_jsx(Trophy, { className: "size-3" }), BADGES.find((x) => x.id === b)?.titleAr] }, b)) })] }) }), _jsx(Card, { title: `الحضور – ${monthLabel(month)}`, children: _jsx("div", { className: "grid grid-cols-3 gap-2 text-center text-sm", children: [['حضور', att.presentDays], ['أيام تأخير', att.lateArrivals], ['غياب بدون إذن', att.unexcusedAbsences], ['أجازات', att.offDays], ['أجازات مش مأخوذة', att.offUnused]].map(([l, v]) => _jsxs("div", { className: "rounded-xl bg-surface-2 p-2", children: [_jsx("p", { className: "text-xl font-extrabold num", children: v }), _jsx("p", { className: "text-xs text-muted", children: l })] }, l)) }) })] }), _jsx(Card, { title: self ? 'حضوري يوم بيوم' : 'الحضور يوم بيوم', subtitle: "\u0645\u0646 \u0645\u0644\u0641 \u0627\u0644\u062D\u0636\u0648\u0631 \u0627\u0644\u0644\u064A \u0628\u064A\u0631\u0641\u0639\u0647 \u0627\u0644\u0645\u0634\u0631\u0641 \u0643\u0644 \u064A\u0648\u0645", actions: _jsx("input", { type: "month", value: month, max: monthKey(localDate()), onChange: (e) => e.target.value && setMonth(e.target.value), className: "h-9 rounded-lg border border-line bg-canvas px-2 text-sm", "aria-label": "\u0627\u0644\u0634\u0647\u0631" }), children: days.data.length ? (_jsx("div", { className: "divide-y divide-line rounded-xl border border-line", children: [...days.data].sort((a, b) => b.date.localeCompare(a.date)).map((d) => {
                        const [label, tone] = d.status === 'off' ? ['أجازة', 'neutral'] : d.status === 'absent' ? (d.excused ? ['غياب بإذن', 'green'] : ['غياب بدون إذن', 'black']) : d.lateMinutes > 0 ? (d.excused ? [`متأخر ${d.lateMinutes} د بإذن`, 'green'] : [`متأخر ${d.lateMinutes} د`, 'crimson']) : ['حاضر', 'ok'];
                        const note = d.note;
                        return (_jsxs("div", { className: "flex items-center gap-3 px-3 py-2.5", children: [_jsxs("div", { className: "min-w-0 flex-1", children: [_jsx("p", { className: "font-semibold", children: new Date(`${d.date}T12:00:00`).toLocaleDateString('ar-EG', { weekday: 'long' }) }), _jsxs("p", { className: "text-xs text-muted num", children: [d.date, note ? ` · ${note}` : ''] })] }), _jsx("p", { className: "w-14 text-center num text-base font-bold", children: d.firstIn ? d.firstIn.slice(11, 16) : '—' }), _jsx(Badge, { tone: tone, children: label })] }, d.id));
                    }) })) : _jsx("p", { className: "text-sm text-muted", children: "\u0645\u0641\u064A\u0634 \u062D\u0636\u0648\u0631 \u0645\u062A\u0633\u062C\u0644 \u0644\u0644\u0634\u0647\u0631 \u062F\u0647 \u0644\u0633\u0647." }) }), _jsx(Card, { title: "\u0633\u062C\u0644 KPI \u0627\u0644\u0634\u0647\u0631\u064A", subtitle: "\u0622\u062E\u0631 3 \u0623\u0634\u0647\u0631 \u0644\u0644\u0627\u062A\u062C\u0627\u0647", children: kpiHist.length ? (_jsxs(_Fragment, { children: [_jsx(BarList, { rows: kpiHist.slice(-3).map((k) => ({ label: monthLabel(k.month), value: k.result.total, hint: k.result.gradeAr })), max: 100 }), _jsx("div", { className: "mt-3", children: _jsx(Table, { head: ['الشهر', 'الإجمالي', 'نظري', 'عملي', 'التقدير', 'الحالة'], children: [...kpiHist].reverse().map((k) => _jsxs("tr", { children: [_jsx("td", { className: "px-3 py-2", children: monthLabel(k.month) }), _jsx("td", { className: "px-3 py-2 num font-bold", children: fmtNum(k.result.total, 1) }), _jsx("td", { className: "px-3 py-2 num", children: fmtNum(k.result.theoretical, 1) }), _jsx("td", { className: "px-3 py-2 num", children: fmtNum(k.result.practical, 1) }), _jsx("td", { className: "px-3 py-2", children: k.result.gradeAr }), _jsx("td", { className: "px-3 py-2", children: k.locked ? 'معتمد 🔒' : 'مبدئي' })] }, k.month)) }) })] })) : _jsx("p", { className: "text-sm text-muted", children: "\u0644\u0627 \u062A\u0648\u062C\u062F \u0646\u062A\u0627\u0626\u062C \u0634\u0647\u0631\u064A\u0629 \u0628\u0639\u062F." }) }), _jsxs("div", { className: "grid gap-4 lg:grid-cols-2", children: [_jsx(Card, { title: "\u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631\u0627\u062A \u0627\u0644\u0634\u0647\u0631\u064A\u0629 \u0648\u0627\u0644\u0631\u0633\u0645\u064A\u0629", children: exams.data.length ? _jsx("ul", { className: "space-y-2 text-sm", children: exams.data.filter((x) => x.mode === 'official').map((x) => _jsxs("li", { className: "flex justify-between gap-2", children: [_jsxs("span", { children: [x.titleAr, " ", _jsxs("span", { className: "text-xs text-muted", children: ["(", EXAM_KINDS[x.kind], x.source === 'paper' ? ' – ورقي' : '', ")"] })] }), _jsx("span", { className: "num font-bold", children: fmtPct(x.result?.percent) })] }, x.id)) }) : _jsx("p", { className: "text-sm text-muted", children: "\u0644\u0627 \u062A\u0648\u062C\u062F" }) }), _jsx(Card, { title: "\u0627\u0644\u062A\u0642\u064A\u064A\u0645\u0627\u062A \u0627\u0644\u0639\u0645\u0644\u064A\u0629", children: official.length ? _jsx("ul", { className: "space-y-2 text-sm", children: [...official].sort((a, b) => b.date.localeCompare(a.date)).map((a) => _jsxs("li", { className: "flex justify-between gap-2", children: [_jsxs("span", { children: [a.templateTitle, " \u00B7 ", a.date, " ", _jsxs("span", { className: "text-xs text-muted", children: ["\u2014 ", a.evaluatorName] })] }), _jsx("span", { className: "num font-bold", children: fmtPct(a.percent) })] }, a.id)) }) : _jsx("p", { className: "text-sm text-muted", children: "\u0644\u0627 \u062A\u0648\u062C\u062F" }) })] }), (self || can('manager')) && (_jsx(Card, { title: "\u0633\u062C\u0644 \u0627\u0644\u0645\u0648\u0638\u0641", subtitle: "\u0643\u0644 \u062A\u063A\u064A\u064A\u0631 \u0639\u0644\u0649 \u0627\u0644\u0645\u0644\u0641 (\u0646\u0642\u0644\u060C \u0635\u0644\u0627\u062D\u064A\u0627\u062A\u060C \u0625\u064A\u0642\u0627\u0641\u060C \u0645\u0633\u062A\u0648\u0649 \u0648\u0638\u064A\u0641\u064A)", children: history.data.length ? _jsx("ul", { className: "space-y-2 text-sm", children: history.data.map((h) => _jsxs("li", { className: "border-s-2 border-teal ps-3", children: [_jsx("p", { children: h.detailsAr }), _jsxs("p", { className: "text-xs text-muted", children: [h.byName, " \u00B7 ", fmtDateTime(h.at)] })] }, h.id)) }) : _jsx("p", { className: "text-sm text-muted", children: "\u0644\u0627 \u064A\u0648\u062C\u062F \u0633\u062C\u0644" }) }))] }));
}
/** The promotion exam stays closed until a manager opens it for this one employee. */
function PromotionGate({ emp, id }) {
    const toast = useToast();
    const growth = growthPositions(emp.positionId);
    const [target, setTarget] = useState(emp.promotionOpen?.target ?? growth[0] ?? '');
    const [busy, setBusy] = useState(false);
    async function save(t) {
        setBusy(true);
        try {
            await call('openPromotionExam', { employeeId: id, target: t });
            toast('ok', t ? 'اتفتح الامتحان ليه، وهيوصله إشعار' : 'اتقفل الامتحان');
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(false);
    }
    const others = POSITIONS.filter((p) => p.id !== emp.positionId);
    return (_jsxs(Card, { title: "\u0627\u0645\u062A\u062D\u0627\u0646 \u0627\u0644\u062A\u0631\u0642\u064A\u0629", subtitle: "\u0645\u0642\u0641\u0648\u0644 \u0644\u0643\u0644 \u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646\u061B \u0628\u064A\u062A\u0641\u062A\u062D \u0645\u0646 \u0627\u0644\u0645\u062F\u064A\u0631 \u0628\u0633 \u0644\u0645\u0648\u0638\u0641 \u0645\u0639\u064A\u0651\u0646 \u0648\u0644\u0648\u0638\u064A\u0641\u0629 \u0645\u0639\u064A\u0651\u0646\u0629", children: [emp.promotionReady && _jsxs("p", { className: "mb-2 text-sm font-bold text-ok", children: ["\u2714 \u0646\u062C\u062D \u0641\u064A \u0627\u0645\u062A\u062D\u0627\u0646 ", positionById(emp.promotionReady.target)?.titleAr, " \u0628\u0646\u0633\u0628\u0629 ", emp.promotionReady.percent, "% (", emp.promotionReady.date, ")"] }), emp.promotionOpen ? (_jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsxs(Badge, { tone: "ok", children: ["\u0645\u0641\u062A\u0648\u062D \u0644\u0647: ", positionById(emp.promotionOpen.target)?.titleAr] }), _jsx(Button, { variant: "secondary", size: "sm", loading: busy, onClick: () => save(null), children: "\u0627\u0642\u0641\u0644 \u0627\u0644\u0627\u0645\u062A\u062D\u0627\u0646" })] })) : (_jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsxs(Select, { value: target, onChange: (e) => setTarget(e.target.value), "aria-label": "\u0627\u0644\u0648\u0638\u064A\u0641\u0629 \u0627\u0644\u062C\u062F\u064A\u062F\u0629", className: "max-w-xs", children: [growth.length > 0 && _jsx("optgroup", { label: "\u0627\u0644\u062E\u0637\u0648\u0629 \u0627\u0644\u0637\u0628\u064A\u0639\u064A\u0629", children: growth.map((p) => _jsx("option", { value: p, children: positionById(p)?.titleAr }, p)) }), _jsx("optgroup", { label: "\u0643\u0644 \u0627\u0644\u0648\u0638\u0627\u064A\u0641", children: others.filter((p) => !growth.includes(p.id)).map((p) => _jsx("option", { value: p.id, children: p.titleAr }, p.id)) })] }), _jsx(Button, { loading: busy, disabled: !target, onClick: () => save(target), children: "\u0627\u0641\u062A\u062D \u0627\u0645\u062A\u062D\u0627\u0646 \u0627\u0644\u062A\u0631\u0642\u064A\u0629" })] }))] }));
}
