import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect } from 'react';
import { Trophy } from 'lucide-react';
import { call, IS_DEMO } from '@/lib/firebase';
import { useDocData } from '@/lib/hooks';
import { Card, cx } from '@/components/ui';
import { CUP_ORDER, CUP_TEAMS, cupTeam, weekStart } from '@shared/competition';
import { localDate } from '@shared/dates';
/** This week's section cup: bar vs floor vs kitchen … (fair: averages, not totals). */
export function DeptCup({ positionId }) {
    const from = weekStart(localDate());
    const { data } = useDocData(`leaderboard/week_${from}`);
    useEffect(() => { if (IS_DEMO)
        call('refreshLeaderboardNow').catch(() => undefined); }, []);
    // Older saved boards had 3 teams: always show all four sections.
    const saved = data?.rows ?? [];
    if (!data)
        return null;
    const rows = [...saved, ...CUP_ORDER.filter((t) => !saved.some((r) => r.group === t)).map((t) => ({ group: t, label: CUP_TEAMS[t], members: 0, trainedDays: 0, accuracy: 0, participation: 0, score: 0 }))];
    const mine = positionId === undefined ? null : cupTeam(positionId);
    const myIdx = rows.findIndex((r) => r.group === mine);
    const medal = ['🥇', '🥈', '🥉'];
    return (_jsx(Card, { title: _jsxs("span", { className: "flex items-center gap-2", children: [_jsx(Trophy, { className: "size-5 text-gold" }), "\u0643\u0627\u0633 \u0627\u0644\u0623\u0642\u0633\u0627\u0645: \u0635\u0627\u0644\u0629 \u00B7 \u0628\u0627\u0631 \u00B7 \u0645\u0637\u0628\u062E \u00B7 \u0641\u0637\u064A\u0631"] }), subtitle: mine && myIdx === 0 ? 'قسمك في الأول! حافظوا عليه 🏆' : mine && myIdx > 0 ? `قسمك رقم ${myIdx + 1} — تدريبك النهارده بيرفع قسمك كله` : 'النتيجة = 70% دقة الإجابات + 30% الالتزام بالتدريب اليومي', children: _jsx("ol", { className: "space-y-2", children: rows.map((r, i) => (_jsxs("li", { className: cx('flex items-center gap-3 rounded-xl border p-2', r.group === mine ? 'border-teal bg-teal-soft/50' : 'border-line'), children: [_jsx("span", { className: "w-7 text-center text-xl", children: r.members ? (medal[i] ?? _jsx("span", { className: "num text-sm font-bold text-muted", children: i + 1 })) : _jsx("span", { className: "text-sm text-muted", children: "\u2014" }) }), _jsxs("div", { className: "flex-1 min-w-0", children: [_jsxs("p", { className: "font-bold", children: [r.label, r.group === mine && ' (قسمك)'] }), _jsx("p", { className: "text-xs text-muted", children: r.members ? `دقة ${r.accuracy}% · التزام ${r.participation}% · ${r.members} موظف` : 'لسه مفيش موظفين في القسم ده' })] }), _jsx("span", { className: "num text-lg font-extrabold text-teal", children: r.score })] }, r.group))) }) }));
}
