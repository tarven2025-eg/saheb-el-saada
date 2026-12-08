import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { GraduationCap, FileText, CheckCircle2, BadgeCheck, Wrench, Swords } from 'lucide-react';
import { useProgress, useCollection } from '@/lib/hooks';
import { Alert, Badge, Card, PageHeader, Progress } from '@/components/ui';
import { myPaths, focusOf, canReadJob, growthLabel } from '@shared/positionFocus';
import { useAuth } from '@/lib/auth';
import { BADGES } from '@shared/gamification';
import { JOB_DESCRIPTIONS, positionById } from '@shared/roles';
const COLORS = { teal: 'bg-teal-soft text-teal', gold: 'bg-gold-soft text-gold', crimson: 'bg-crimson-soft text-crimson', slate: 'bg-surface-2 text-ink' };
export default function Academy() {
    const { progress } = useProgress();
    const { employee, can } = useAuth();
    const isManager = can('manager');
    const { mine, general, growth, all } = myPaths(employee?.positionId, isManager);
    const jobs = JOB_DESCRIPTIONS.filter((j) => canReadJob(employee?.positionId, j.id, isManager));
    const focus = focusOf(employee?.positionId);
    const approvals = useCollection('learningModules', [], 'lm');
    const card = (p, highlight = false) => {
        const done = p.lessons.filter((l) => progress.lessonsDone?.[l.id]).length;
        const approved = approvals.data.find((a) => a.id === p.id)?.approved;
        const badge = BADGES.find((b) => b.id === p.badgeId);
        const own = p.id.startsWith('job_') || p.id.startsWith('pro_');
        return (_jsx(Link, { to: `/academy/${p.id}`, className: `rounded-2xl bg-surface p-5 hover:border-teal ${highlight ? 'border-2 border-gold' : 'border border-line'}`, children: _jsxs("div", { className: "flex items-start gap-3", children: [_jsx("span", { className: `grid size-12 shrink-0 place-items-center rounded-xl text-xl font-extrabold num ${own ? COLORS.gold : COLORS[p.color]}`, children: own ? (p.id.startsWith('pro_') ? _jsx(Wrench, { className: "size-6" }) : _jsx(BadgeCheck, { className: "size-6" })) : p.number }), _jsxs("div", { className: "flex-1", children: [highlight && _jsx("p", { className: "text-xs font-bold text-gold", children: p.id.startsWith('pro_') ? `خاص بقسمك: ${focus.labelAr}` : 'ابدأ من هنا' }), _jsx("p", { className: "text-lg font-bold", children: p.titleAr }), _jsx("p", { className: "text-sm text-muted", children: p.descAr }), _jsxs("div", { className: "mt-3 flex items-center gap-2", children: [_jsx("div", { className: "flex-1", children: _jsx(Progress, { value: (done / p.lessons.length) * 100, tone: highlight ? 'gold' : undefined }) }), _jsxs("span", { className: "text-xs num text-muted", children: [done, "/", p.lessons.length] })] }), _jsxs("div", { className: "mt-2 flex flex-wrap gap-1", children: [badge && _jsxs(Badge, { tone: progress.badges?.includes(badge.id) ? 'gold' : 'neutral', children: [progress.badges?.includes(badge.id) && _jsx(CheckCircle2, { className: "size-3" }), "\u0634\u0627\u0631\u0629: ", badge.titleAr] }), !own && (approved ? _jsx(Badge, { tone: "ok", children: "\u0645\u0639\u062A\u0645\u062F \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629" }) : _jsx(Badge, { tone: "gold", children: "\u0645\u062D\u062A\u0648\u0649 \u0639\u0627\u0645 \u0628\u0627\u0646\u062A\u0638\u0627\u0631 \u0627\u0644\u0627\u0639\u062A\u0645\u0627\u062F" }))] })] })] }) }, p.id));
    };
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "\u0623\u0643\u0627\u062F\u064A\u0645\u064A\u0629 \u0627\u0644\u062A\u062F\u0631\u064A\u0628", subtitle: `مساراتك كـ${positionById(employee?.positionId)?.titleAr ?? 'موظف'} الأول، وبعدها المسارات العامة والدليل الوظيفي`, icon: _jsx(GraduationCap, { className: "size-6" }) }), _jsx(HouseRules, {}), mine.length > 0 && _jsx("div", { className: "mb-4 grid gap-4 md:grid-cols-2", children: mine.map((p) => card(p, true)) }), _jsxs(Link, { to: "/academy/scenarios", className: "mb-4 flex items-center gap-3 rounded-2xl border border-gold bg-gold-soft/40 p-4 hover:border-teal", children: [_jsx(Swords, { className: "size-8 text-gold" }), _jsxs("span", { children: [_jsx("span", { className: "block font-bold", children: "\u0645\u0648\u0627\u0642\u0641 \u0627\u0644\u0634\u063A\u0644: \u062A\u0639\u0645\u0644 \u0625\u064A\u0647 \u0644\u0648\u2026\u061F" }), _jsx("span", { className: "text-sm text-muted", children: "\u0636\u064A\u0641 \u0632\u0639\u0644\u0627\u0646\u060C \u0623\u0648\u0631\u062F\u0631 \u0627\u062A\u0623\u062E\u0631\u060C \u062D\u0633\u0627\u0633\u064A\u0629\u060C \u0636\u063A\u0637 \u0630\u0631\u0648\u0629 \u2014 \u0627\u062E\u062A\u0627\u0631 \u0627\u0644\u062A\u0635\u0631\u0641 \u0627\u0644\u0635\u062D \u0648\u0627\u0641\u0647\u0645 \u0644\u064A\u0647" })] })] }), _jsx("h2", { className: "mb-2 mt-2 font-bold", children: "\u0645\u0633\u0627\u0631\u0627\u062A \u062A\u0647\u0645\u0651\u0643" }), _jsx("div", { className: "grid gap-4 md:grid-cols-2", children: general.map((p) => card(p)) }), growth.length > 0 && (_jsxs(_Fragment, { children: [_jsxs("h2", { className: "mb-1 mt-6 font-bold", children: ["\u0639\u0627\u0648\u0632 \u062A\u062A\u0631\u0642\u0651\u0649 \u0644\u0640", growthLabel(employee?.positionId), "\u061F \u0630\u0627\u0643\u0631 \u062F\u0648\u0644"] }), _jsx("p", { className: "mb-2 text-sm text-muted", children: "\u0627\u062E\u062A\u064A\u0627\u0631\u064A \u2014 \u0645\u0634 \u062F\u0627\u062E\u0644 \u0641\u064A \u062A\u0642\u064A\u064A\u0645\u0643\u060C \u0628\u0633 \u0628\u064A\u062C\u0647\u0651\u0632\u0643 \u0644\u0644\u062E\u0637\u0648\u0629 \u0627\u0644\u062C\u0627\u064A\u0629 \u0641\u064A \u0645\u0633\u0627\u0631\u0643." }), _jsx("div", { className: "grid gap-4 md:grid-cols-2", children: growth.map((p) => card(p)) })] })), all.length > 0 && (_jsxs("details", { className: "mt-4 rounded-2xl border border-line bg-surface p-4", children: [_jsxs("summary", { className: "cursor-pointer font-bold", children: ["\u0645\u0633\u0627\u0631\u0627\u062A \u0643\u0644 \u0627\u0644\u0623\u0642\u0633\u0627\u0645 (\u0644\u0644\u0625\u062F\u0627\u0631\u0629) \u2014 ", all.length] }), _jsx("div", { className: "mt-3 grid gap-4 md:grid-cols-2", children: all.map((p) => card(p)) })] })), _jsx("div", { className: "mt-4", children: _jsx(Alert, { tone: "info", children: "\u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0645\u0633\u0627\u0631\u0627\u062A \u0645\u0628\u0646\u064A \u0639\u0644\u0649 \u0645\u0639\u0627\u064A\u064A\u0631 \u0627\u0644\u0636\u064A\u0627\u0641\u0629 \u0627\u0644\u0639\u0627\u0645\u0629 \u0648\u0644\u0627 \u064A\u062D\u062A\u0648\u064A \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u062E\u0627\u0635\u0629 \u0628\u0627\u0644\u0645\u0637\u0639\u0645 \u0625\u0644\u0627 \u0645\u0627 \u0648\u0631\u062F \u0641\u064A \u0627\u0644\u0645\u0646\u064A\u0648 \u0627\u0644\u0631\u0633\u0645\u064A. \u062A\u0639\u062A\u0645\u062F\u0647 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0645\u0646 \u0635\u0641\u062D\u0629 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A." }) }), _jsx(Card, { className: "mt-5", title: _jsxs("span", { className: "flex items-center gap-2", children: [_jsx(FileText, { className: "size-4 text-teal" }), isManager ? "الدليل الوظيفي الكامل" : "الوصف الوظيفي"] }), subtitle: isManager ? `${JOB_DESCRIPTIONS.length} وظيفة` : 'وصف وظيفتك ووظيفة ترقيتك', children: _jsx("div", { className: "flex flex-wrap gap-2", children: jobs.map((j) => _jsx(Link, { to: `/academy/jobs/${j.id}`, className: "rounded-full border border-line px-3 py-1 text-sm hover:border-teal", children: j.titleAr }, j.id)) }) })] }));
}
/** The restaurant's own work rules (written by the manager / extracted by the AI setup). */
function HouseRules() {
    const { restaurant } = useAuth();
    const [p, setP] = useState(null);
    useEffect(() => {
        if (!restaurant || restaurant.isSaada)
            return;
        return onSnapshot(doc(db, 'restaurants', restaurant.id), (s) => setP((s.data?.() ?? {}).setup?.profile ?? null), () => setP(null));
    }, [restaurant]);
    if (!restaurant || restaurant.isSaada || !p?.rulesAr?.length)
        return null;
    return (_jsx(Card, { title: `قواعد الشغل في ${restaurant.name}`, subtitle: p.summaryAr, className: "mb-4", children: _jsx("ul", { className: "space-y-2 text-sm", children: p.rulesAr.map((r, i) => _jsxs("li", { className: "flex gap-2", children: [_jsx(BadgeCheck, { className: "size-4 shrink-0 text-teal" }), r] }, i)) }) }));
}
