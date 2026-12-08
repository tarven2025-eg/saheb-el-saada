import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, BookOpen, FileText, GraduationCap, UserRound } from 'lucide-react';
import { MENU_ITEMS, categoryById } from '@shared/data/menu2026';
import { LEARNING_PATHS } from '@shared/academy';
import { PRO_TRACKS } from '@shared/proKnowledge';
import { JOB_DESCRIPTIONS } from '@shared/roles';
import { scoreMatch } from '@shared/arabic';
import { useAuth } from '@/lib/auth';
import { fetchAll } from '@/lib/hooks';
import { navFor } from './Layout';
import { cx } from './ui';
export function SearchPalette({ onClose }) {
    const [q, setQ] = useState('');
    const [sel, setSel] = useState(0);
    const [emps, setEmps] = useState([]);
    const { can } = useAuth();
    const nav = useNavigate();
    const ref = useRef(null);
    useEffect(() => { ref.current?.focus(); }, []);
    useEffect(() => { if (can('manager'))
        fetchAll('employees').then(setEmps).catch(() => undefined); }, [can]);
    const hits = useMemo(() => {
        if (!q.trim())
            return navFor(can).slice(0, 8).map((n) => ({ key: n.to, title: n.label, sub: 'صفحة', to: n.to, kind: 'page', score: 1 }));
        const out = [];
        for (const n of navFor(can)) {
            const s = scoreMatch(n.label, q);
            if (s)
                out.push({ key: 'p' + n.to, title: n.label, sub: 'صفحة', to: n.to, kind: 'page', score: s + 5 });
        }
        for (const i of MENU_ITEMS) {
            const s = Math.max(scoreMatch(i.nameAr, q), scoreMatch(i.nameEn, q), scoreMatch(i.descAr ?? '', q) / 3);
            if (s)
                out.push({ key: 'm' + i.id, title: `${i.nameAr} · ${i.nameEn}`, sub: `${categoryById(i.categoryId)?.nameAr} · ${i.price} ج.م`, to: `/menu/reference?item=${i.id}`, kind: 'menu', score: s });
        }
        for (const p of [...LEARNING_PATHS, ...PRO_TRACKS])
            for (const l of p.lessons) {
                const s = scoreMatch(l.titleAr, q);
                if (s)
                    out.push({ key: 'l' + l.id, title: l.titleAr, sub: p.titleAr, to: `/academy/${p.id}/${l.id}`, kind: 'lesson', score: s });
            }
        for (const j of JOB_DESCRIPTIONS) {
            const s = Math.max(scoreMatch(j.titleAr, q), scoreMatch(j.titleEn, q));
            if (s)
                out.push({ key: 'j' + j.id, title: j.titleAr, sub: `الوصف الوظيفي · ${j.titleEn}`, to: `/academy/jobs/${j.id}`, kind: 'job', score: s });
        }
        for (const e of emps) {
            const s = Math.max(scoreMatch(e.fullName, q), scoreMatch(e.employeeCode ?? '', q));
            if (s)
                out.push({ key: 'e' + e.id, title: e.fullName, sub: `موظف · ${e.employeeCode}`, to: `/employees/${e.id}`, kind: 'employee', score: s });
        }
        return out.sort((a, b) => b.score - a.score).slice(0, 30);
    }, [q, can, emps]);
    useEffect(() => setSel(0), [q]);
    const go = (h) => { if (!h)
        return; onClose(); nav(h.to); };
    const icon = { page: _jsx(FileText, { className: "size-4" }), menu: _jsx(BookOpen, { className: "size-4" }), lesson: _jsx(GraduationCap, { className: "size-4" }), job: _jsx(FileText, { className: "size-4" }), employee: _jsx(UserRound, { className: "size-4" }) };
    return (_jsx("div", { className: "fixed inset-0 z-[70] flex items-start justify-center bg-black/40 p-3 pt-[10vh]", onMouseDown: onClose, children: _jsxs("div", { className: "w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl", onMouseDown: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "flex items-center gap-2 border-b border-line px-4", children: [_jsx(Search, { className: "size-5 text-muted" }), _jsx("input", { ref: ref, value: q, onChange: (e) => setQ(e.target.value), placeholder: "\u0627\u0628\u062D\u062B: \u0623\u0645 \u0639\u0644\u064A\u060C \u0634\u0648\u0631\u0628\u0647\u060C \u0634\u064A\u0634\u060C \u0627\u0644\u0643\u0627\u0634\u064A\u0631\u060C LAST\u2026", "aria-label": "\u0628\u062D\u062B", onKeyDown: (e) => {
                                if (e.key === 'Escape')
                                    onClose();
                                if (e.key === 'ArrowDown') {
                                    e.preventDefault();
                                    setSel((s) => Math.min(hits.length - 1, s + 1));
                                }
                                if (e.key === 'ArrowUp') {
                                    e.preventDefault();
                                    setSel((s) => Math.max(0, s - 1));
                                }
                                if (e.key === 'Enter')
                                    go(hits[sel]);
                            }, className: "h-14 flex-1 bg-transparent text-base outline-none" }), _jsx("kbd", { className: "rounded border border-line px-1.5 text-[11px] text-muted", children: "Esc" })] }), _jsxs("ul", { className: "max-h-[60vh] overflow-y-auto p-2", children: [hits.length === 0 && _jsx("li", { className: "p-6 text-center text-sm text-muted", children: "\u0644\u0627 \u062A\u0648\u062C\u062F \u0646\u062A\u0627\u0626\u062C" }), hits.map((h, i) => (_jsx("li", { children: _jsxs("button", { onMouseEnter: () => setSel(i), onClick: () => go(h), className: cx('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-start', i === sel ? 'bg-teal-soft' : ''), children: [_jsx("span", { className: "text-teal", children: icon[h.kind] }), _jsxs("span", { className: "min-w-0", children: [_jsx("span", { className: "block truncate text-sm font-semibold", children: h.title }), _jsx("span", { className: "block truncate text-xs text-muted", children: h.sub })] })] }) }, h.key)))] }), _jsx("p", { className: "border-t border-line px-4 py-2 text-[11px] text-muted", children: "\u0627\u0644\u0628\u062D\u062B \u064A\u062F\u0639\u0645 \u062A\u0637\u0628\u064A\u0639 \u0627\u0644\u0639\u0631\u0628\u064A\u0629: \u0623/\u0625/\u0622 \u2192 \u0627\u060C \u0629 \u2192 \u0647\u060C \u0649 \u2192 \u064A\u060C \u06A4 \u2192 \u0641" })] }) }));
}
