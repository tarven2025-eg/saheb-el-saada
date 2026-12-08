import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Circle, Clock } from 'lucide-react';
import { useProgress } from '@/lib/hooks';
import { Button, Card, Empty, PageHeader } from '@/components/ui';
import { findPath } from '@shared/jobTrack';
import { canOpenPath } from '@shared/positionFocus';
import { useAuth } from '@/lib/auth';
export default function PathPage() {
    const { pathId } = useParams();
    const path = findPath(pathId);
    const { progress } = useProgress();
    const { employee, can } = useAuth();
    if (!path)
        return _jsx(Empty, { title: "\u0627\u0644\u0645\u0633\u0627\u0631 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" });
    if (!canOpenPath(employee?.positionId, path.id, can('manager')))
        return _jsx(Empty, { title: "\u0627\u0644\u0645\u0633\u0627\u0631 \u062F\u0647 \u0644\u0642\u0633\u0645 \u062A\u0627\u0646\u064A", children: "\u0627\u0641\u062A\u062D \u0645\u0633\u0627\u0631\u0627\u062A\u0643 \u0648\u0645\u0633\u0627\u0631 \u062A\u0631\u0642\u064A\u062A\u0643 \u0645\u0646 \u0627\u0644\u0623\u0643\u0627\u062F\u064A\u0645\u064A\u0629." });
    return (_jsxs("div", { className: "max-w-3xl mx-auto", children: [_jsx(PageHeader, { title: /^(job|pro)_/.test(path.id) ? path.titleAr : `المسار ${path.number}: ${path.titleAr}`, subtitle: path.descAr, actions: _jsx(Link, { to: "/academy", children: _jsx(Button, { variant: "secondary", size: "sm", children: "\u0627\u0644\u0623\u0643\u0627\u062F\u064A\u0645\u064A\u0629" }) }) }), _jsx(Card, { children: _jsx("ol", { className: "divide-y divide-line", children: path.lessons.map((l, i) => (_jsx("li", { children: _jsxs(Link, { to: `/academy/${path.id}/${l.id}`, className: "flex items-center gap-3 py-3 hover:bg-surface-2 rounded-lg px-2", children: [progress.lessonsDone?.[l.id] ? _jsx(CheckCircle2, { className: "size-5 text-ok" }) : _jsx(Circle, { className: "size-5 text-muted" }), _jsxs("span", { className: "flex-1 font-semibold", children: [_jsxs("span", { className: "num text-muted me-1", children: [i + 1, "."] }), l.titleAr] }), _jsxs("span", { className: "flex items-center gap-1 text-xs text-muted", children: [_jsx(Clock, { className: "size-3" }), _jsx("span", { className: "num", children: l.minutes }), " \u062F"] })] }) }, l.id))) }) })] }));
}
