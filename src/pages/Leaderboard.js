import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect } from 'react';
import { Trophy, Flame } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useDocData } from '@/lib/hooks';
import { call } from '@/lib/firebase';
import { Card, Empty, PageHeader, cx } from '@/components/ui';
import { KotaAvatar } from '@/components/Kota';
import { DeptCup } from '@/components/DeptCup';
import { monthLabel } from '@/lib/format';
import { localDate, monthKey } from '@shared/dates';
export default function Leaderboard() {
    const { eid } = useAuth();
    const month = monthKey(localDate());
    const { data } = useDocData(`leaderboard/${month}`);
    useEffect(() => { call('refreshLeaderboardNow').catch(() => undefined); }, []);
    const rows = data?.rows ?? [];
    const me = rows.findIndex((r) => r.eid === eid);
    const medal = ['🥇', '🥈', '🥉'];
    return (_jsxs("div", { className: "max-w-3xl mx-auto", children: [_jsx(PageHeader, { title: "\u0644\u0648\u062D\u0629 \u0627\u0644\u0623\u0628\u0637\u0627\u0644", subtitle: `ترتيب ${monthLabel(month)} حسب نقاط التدريب (XP) — للتحفيز بس ومالهاش علاقة بالتقييم الرسمي`, icon: _jsx(Trophy, { className: "size-6" }) }), _jsx("div", { className: "mb-4", children: _jsx(DeptCup, {}) }), _jsx(Card, { className: "mb-4", children: _jsxs("div", { className: "flex items-center gap-3", children: [_jsx(KotaAvatar, { size: 48 }), _jsx("p", { className: "text-sm", children: me === 0 ? 'إنت الأول يا بطل! كمّل كده 🏆' : me > 0 ? `إنت رقم ${me + 1}. ${rows[me - 1].name} قدامك بـ ${rows[me - 1].xp - rows[me].xp} نقطة بس… هتسيبه؟ 😏` : 'ابدأ تدريب النهارده وادخل الترتيب 💪' })] }) }), rows.length === 0 ? _jsx(Empty, { title: "\u0644\u0633\u0647 \u0645\u062D\u062F\u0634 \u0628\u062F\u0623 \u0627\u0644\u0634\u0647\u0631 \u062F\u0647" }) : (_jsx("ol", { className: "space-y-2", children: rows.map((r, i) => (_jsxs("li", { className: cx('flex items-center gap-3 rounded-2xl border p-3', r.eid === eid ? 'border-teal bg-teal-soft/50' : 'border-line bg-surface', i < 3 && 'shadow-sm'), children: [_jsx("span", { className: "w-8 text-center text-2xl", children: medal[i] ?? _jsx("span", { className: "num text-base font-bold text-muted", children: i + 1 }) }), _jsxs("div", { className: "flex-1 min-w-0", children: [_jsxs("p", { className: "font-bold truncate", children: [r.name, r.eid === eid && ' (إنت)'] }), _jsx("p", { className: "text-xs text-muted", children: r.position })] }), r.streak > 0 && _jsxs("span", { className: "flex items-center gap-0.5 text-xs font-bold text-gold", children: [_jsx(Flame, { className: "size-4" }), r.streak] }), _jsxs("span", { className: "num text-lg font-extrabold text-teal", children: [r.xp, _jsx("span", { className: "text-xs text-muted", children: " XP" })] })] }, r.eid))) }))] }));
}
