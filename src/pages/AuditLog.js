import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { orderBy, limit } from 'firebase/firestore';
import { ScrollText } from 'lucide-react';
import { useCollection } from '@/lib/hooks';
import { Badge, Card, Input, PageHeader, Table } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';
export default function AuditLog() {
    const [n, setN] = useState(200);
    const { data } = useCollection('auditLogs', [orderBy('at', 'desc'), limit(n)], `a${n}`);
    const [q, setQ] = useState('');
    const list = data.filter((d) => !q || `${d.action} ${d.actorEmail} ${d.targetType} ${d.targetId} ${JSON.stringify(d.details)}`.toLowerCase().includes(q.toLowerCase()));
    return (_jsxs("div", { children: [_jsx(PageHeader, { title: "\u0633\u062C\u0644 \u0627\u0644\u062A\u062F\u0642\u064A\u0642", subtitle: "\u0633\u062C\u0644 \u063A\u064A\u0631 \u0642\u0627\u0628\u0644 \u0644\u0644\u062A\u0639\u062F\u064A\u0644 \u0645\u0646 \u0627\u0644\u0648\u0627\u062C\u0647\u0629 \u0644\u0643\u0644 \u0627\u0644\u0639\u0645\u0644\u064A\u0627\u062A \u0627\u0644\u062D\u0633\u0627\u0633\u0629", icon: _jsx(ScrollText, { className: "size-6" }) }), _jsxs(Card, { children: [_jsxs("div", { className: "mb-3 flex gap-2", children: [_jsx(Input, { placeholder: "\u0628\u062D\u062B \u0641\u064A \u0627\u0644\u0633\u062C\u0644 (\u0627\u0644\u0625\u062C\u0631\u0627\u0621\u060C \u0627\u0644\u0628\u0631\u064A\u062F\u060C \u0627\u0644\u0645\u0639\u0631\u0641\u2026)", value: q, onChange: (e) => setQ(e.target.value) }), _jsx("button", { className: "text-sm text-teal whitespace-nowrap", onClick: () => setN(n + 200), children: "\u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0645\u0632\u064A\u062F" })] }), _jsx(Table, { head: ['الوقت', 'الإجراء', 'المنفذ', 'الهدف', 'التفاصيل'], empty: !list.length, children: list.map((d) => (_jsxs("tr", { children: [_jsx("td", { className: "px-3 py-2 text-xs whitespace-nowrap", children: fmtDateTime(d.at) }), _jsx("td", { className: "px-3 py-2", children: _jsx(Badge, { tone: "teal", children: d.action }) }), _jsx("td", { className: "px-3 py-2 text-xs", dir: "ltr", children: d.actorEmail ?? d.actorRole }), _jsxs("td", { className: "px-3 py-2 text-xs", dir: "ltr", children: [d.targetType, "/", d.targetId] }), _jsx("td", { className: "px-3 py-2 text-[11px] text-muted max-w-md truncate", dir: "ltr", title: JSON.stringify(d.details), children: JSON.stringify(d.details) })] }, d.id))) })] })] }));
}
