import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useDocData, useProgress } from '@/lib/hooks';
import { enablePush, pushPermission } from '@/lib/push';
import { errorMessage } from '@/lib/firebase';
import { Button, useToast } from './ui';
import { pickNudge, MASCOT } from '@shared/nudges';
import { buildQueue } from '@shared/srs';
import { MENU_ITEMS } from '@shared/data/menu2026';
import { localDate, monthKey } from '@shared/dates';
/** Friendly mascot avatar. */
export function KotaAvatar({ size = 56 }) {
    return (_jsxs("svg", { width: size, height: size, viewBox: "0 0 64 64", "aria-hidden": true, className: "shrink-0", children: [_jsx("circle", { cx: "32", cy: "36", r: "24", fill: "#0e7874" }), _jsx("path", { d: "M14 22c0-8 8-12 18-12s18 4 18 12v4H14z", fill: "#fbfaf7", stroke: "#b8841e", strokeWidth: "2" }), _jsx("circle", { cx: "24", cy: "36", r: "4", fill: "#fbfaf7" }), _jsx("circle", { cx: "40", cy: "36", r: "4", fill: "#fbfaf7" }), _jsx("circle", { cx: "25", cy: "37", r: "2", fill: "#1f2725" }), _jsx("circle", { cx: "41", cy: "37", r: "2", fill: "#1f2725" }), _jsx("path", { d: "M24 47c4 4 12 4 16 0", stroke: "#fbfaf7", strokeWidth: "3", fill: "none", strokeLinecap: "round" }), _jsx("circle", { cx: "18", cy: "44", r: "3", fill: "#e0666d", opacity: ".6" }), _jsx("circle", { cx: "46", cy: "44", r: "3", fill: "#e0666d", opacity: ".6" })] }));
}
export function KotaCard({ weekLeft }) {
    const { employee, eid } = useAuth();
    const { progress } = useProgress();
    const toast = useToast();
    const day = localDate();
    const lb = useDocData(`leaderboard/${monthKey(day)}`);
    const idx = lb.data?.rows.findIndex((r) => r.eid === eid) ?? -1;
    const main = MENU_ITEMS.filter((i) => !i.isAddon);
    const seed = Number(day.replace(/-/g, '')) + (eid?.charCodeAt(0) ?? 0);
    const nudge = pickNudge({
        firstName: (employee?.fullName ?? '').split(/\s+/)[0],
        streak: progress.streak ?? 0,
        studiedToday: progress.lastActiveDay === day,
        dueCards: buildQueue(main.map((i) => i.id), progress.cards ?? {}, day, { limit: 999, newLimit: 0 }).length,
        weekLeft,
        rankAhead: idx > 0 ? lb.data.rows[idx - 1].name : null,
        itemName: main.length ? main[seed % main.length].nameAr : null,
    }, seed);
    const [perm, setPerm] = useState(pushPermission());
    const [busy, setBusy] = useState(false);
    return (_jsxs("section", { className: "flex items-start gap-3 rounded-2xl border border-teal/30 bg-teal-soft/40 p-4", children: [_jsx(KotaAvatar, {}), _jsxs("div", { className: "flex-1 min-w-0", children: [_jsxs("p", { className: "text-xs font-bold text-teal", children: [MASCOT, " \uD83D\uDC4B"] }), _jsx("p", { className: "font-bold", children: nudge.title }), _jsx("p", { className: "text-sm leading-6", children: nudge.body }), _jsxs("div", { className: "mt-2 flex flex-wrap gap-2", children: [_jsx(Link, { to: nudge.link, children: _jsx(Button, { size: "sm", children: "\u064A\u0644\u0627 \u0628\u064A\u0646\u0627" }) }), (progress.streak ?? 0) > 0 && _jsxs("span", { className: "rounded-full bg-gold-soft px-3 py-1 text-xs font-bold text-gold", children: ["\uD83D\uDD25 ", progress.streak, " \u064A\u0648\u0645 \u0648\u0631\u0627 \u0628\u0639\u0636"] }), perm !== 'granted' && perm !== 'unsupported' && (_jsxs(Button, { size: "sm", variant: "secondary", loading: busy, onClick: async () => { setBusy(true); try {
                                    await enablePush();
                                    setPerm('granted');
                                    toast('ok', 'تمام! هنفكرك كل يوم 😄');
                                }
                                catch (e) {
                                    toast('error', errorMessage(e));
                                } setBusy(false); }, children: [_jsx(BellRing, { className: "size-4" }), "\u0641\u0643\u0651\u0631\u0646\u064A \u0643\u0644 \u064A\u0648\u0645 \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644"] }))] })] })] }));
}
