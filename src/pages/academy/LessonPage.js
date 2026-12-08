import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Lightbulb } from 'lucide-react';
import { useProgress } from '@/lib/hooks';
import { usePrefs } from '@/lib/prefs';
import { Alert, Button, Card, Empty, PageHeader, useToast } from '@/components/ui';
import { findPath } from '@shared/jobTrack';
import { canOpenPath } from '@shared/positionFocus';
import { useAuth } from '@/lib/auth';
import { XP_RULES } from '@shared/gamification';
import { localDate } from '@shared/dates';
import { Exercise } from './Exercises';
import { LessonCheck } from './LessonCheck';
function RenderBlock({ b }) {
    switch (b.kind) {
        case 'text': return _jsx("p", { className: "leading-8", children: b.ar });
        case 'tip': return _jsxs("div", { className: "flex gap-2 rounded-xl bg-gold-soft p-3 text-sm", children: [_jsx(Lightbulb, { className: "size-5 text-gold shrink-0" }), b.ar] });
        case 'list': return _jsxs("div", { children: [b.titleAr && _jsx("p", { className: "font-bold mb-2", children: b.titleAr }), _jsx("ul", { className: "list-disc ps-6 space-y-1 leading-7", children: b.items.map((i) => _jsx("li", { children: i }, i)) })] });
        case 'steps': return _jsx("ol", { className: "space-y-2", children: b.items.map((s, i) => _jsxs("li", { className: "flex gap-3 rounded-xl border border-line p-3", children: [_jsx("span", { className: "grid size-8 shrink-0 place-items-center rounded-full bg-teal text-white dark:text-[#0f1716] font-bold num", children: i + 1 }), _jsxs("div", { children: [_jsx("p", { className: "font-bold", children: s.title }), _jsx("p", { className: "text-sm text-muted", children: s.detail }), s.timing && _jsxs("p", { className: "text-xs text-gold font-semibold mt-1", children: ["\u23F1 ", s.timing] })] })] }, s.title)) });
        case 'cards': return _jsx("div", { className: "grid gap-3 md:grid-cols-2", children: b.items.map((c) => _jsxs("div", { className: "rounded-xl border border-line p-4", children: [_jsx("p", { className: "font-bold", children: c.title }), c.subtitle && _jsx("p", { className: "text-xs text-muted", children: c.subtitle }), _jsx("ul", { className: "mt-2 list-disc ps-5 text-sm space-y-1", children: c.points.map((p) => _jsx("li", { children: p }, p)) })] }, c.title)) });
        case 'exercise': return _jsx(Exercise, { id: b.exerciseId });
    }
}
export default function LessonPage() {
    const { pathId, lessonId } = useParams();
    const path = findPath(pathId);
    const lesson = path?.lessons.find((l) => l.id === lessonId);
    const { progress, update } = useProgress();
    const { play } = usePrefs();
    const toast = useToast();
    const nav = useNavigate();
    const { employee, can } = useAuth();
    if (!path || !lesson)
        return _jsx(Empty, { title: "\u0627\u0644\u062F\u0631\u0633 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" });
    if (!canOpenPath(employee?.positionId, path.id, can('manager')))
        return _jsx(Empty, { title: "\u0627\u0644\u062F\u0631\u0633 \u062F\u0647 \u0644\u0642\u0633\u0645 \u062A\u0627\u0646\u064A", children: "\u0627\u0641\u062A\u062D \u0645\u0633\u0627\u0631\u0627\u062A\u0643 \u0648\u0645\u0633\u0627\u0631 \u062A\u0631\u0642\u064A\u062A\u0643 \u0645\u0646 \u0627\u0644\u0623\u0643\u0627\u062F\u064A\u0645\u064A\u0629." });
    const idx = path.lessons.indexOf(lesson);
    const next = path.lessons[idx + 1];
    const done = !!progress.lessonsDone?.[lesson.id];
    async function complete() {
        if (done) {
            if (next)
                nav(`/academy/${path.id}/${next.id}`);
            else
                nav(`/academy/${path.id}`);
            return;
        }
        const lessonsDone = { ...progress.lessonsDone, [lesson.id]: localDate() };
        const allDone = path.lessons.every((l) => lessonsDone[l.id]);
        const badges = progress.badges ?? [];
        const addBadge = allDone && path.badgeId !== 'ambassador_of_happiness' && !badges.includes(path.badgeId);
        const r = await update(() => ({ lessonsDone, badges: addBadge ? [...badges, path.badgeId] : badges }), done ? 0 : XP_RULES.lessonCompleted);
        play('done');
        toast('ok', addBadge ? 'نجحت وأكملت المسار وحصلت على شارة جديدة! 🏅' : r.granted ? `نجحت في اختبار الدرس! +${r.granted} XP` : 'نجحت — الدرس اتسجل');
        if (next)
            nav(`/academy/${path.id}/${next.id}`);
    }
    return (_jsxs("div", { className: "max-w-3xl mx-auto", children: [_jsx(PageHeader, { title: lesson.titleAr, subtitle: `${path.titleAr} · ${lesson.minutes} دقيقة`, actions: _jsx(Link, { to: `/academy/${path.id}`, children: _jsx(Button, { variant: "secondary", size: "sm", children: "\u062F\u0631\u0648\u0633 \u0627\u0644\u0645\u0633\u0627\u0631" }) }) }), _jsx(Card, { children: _jsx("div", { className: "space-y-5", children: lesson.blocks.map((b, i) => _jsx(RenderBlock, { b: b }, i)) }) }), path.contentStatus === 'draft_general' && _jsx("div", { className: "mt-3", children: _jsx(Alert, { tone: "info", children: "\u0645\u062D\u062A\u0648\u0649 \u062A\u062F\u0631\u064A\u0628\u064A \u0639\u0627\u0645 \u064A\u062E\u0636\u0639 \u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0648\u0627\u0639\u062A\u0645\u0627\u062F \u0627\u0644\u0625\u062F\u0627\u0631\u0629." }) }), lesson.id === 'final_assessment' && _jsx("div", { className: "mt-4", children: _jsx(Link, { to: "/exams", children: _jsx(Button, { variant: "gold", children: "\u0627\u0644\u0630\u0647\u0627\u0628 \u0625\u0644\u0649 \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631\u0627\u062A \u0627\u0644\u0631\u0633\u0645\u064A\u0629" }) }) }), _jsx(LessonCheck, { path: path, lesson: lesson, done: done, last: !next, onPass: complete }, lesson.id)] }));
}
