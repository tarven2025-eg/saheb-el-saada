import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { ClipboardList, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useDocData } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Button, Card, Checkbox, PageHeader, Progress, Tabs, Textarea, useToast } from '@/components/ui';
import { checklistFor, checklistId, CHECKLIST_KINDS } from '@shared/checklists';
import { focusOf } from '@shared/positionFocus';
import { localDate } from '@shared/dates';
export default function Checklist() {
    const { eid, employee } = useAuth();
    const toast = useToast();
    const hour = new Date().getHours();
    const [kind, setKind] = useState(hour >= 4 && hour < 15 ? 'open' : 'close');
    const items = checklistFor(employee?.positionId)[kind];
    const date = localDate();
    const saved = useDocData(eid ? `shiftChecklists/${checklistId(eid, date, kind)}` : null);
    const [done, setDone] = useState(new Set());
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        setDone(new Set(items.map((t, i) => (saved.data?.done?.includes(t) ? i : -1)).filter((i) => i >= 0)));
        setNote(saved.data?.note ?? '');
    }, [saved.data, kind]); // eslint-disable-line react-hooks/exhaustive-deps
    async function submit() {
        setBusy(true);
        try {
            const r = await call('submitChecklist', { kind, done: [...done], note });
            toast(r.missing ? 'info' : 'ok', r.missing ? `اتسجلت — فاضل ${r.missing} بند، المشرف هيشوفهم` : 'تمام! كل البنود خلصانة 👏');
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(false);
    }
    return (_jsxs("div", { className: "max-w-3xl mx-auto", children: [_jsx(PageHeader, { title: "\u0634\u064A\u0643 \u0644\u064A\u0633\u062A \u0627\u0644\u0648\u0631\u062F\u064A\u0629", subtitle: `${focusOf(employee?.positionId).labelAr} — اعمل كل بند بجد وعلّم عليه، والمشرف بيشوف اللي اتسجل`, icon: _jsx(ClipboardList, { className: "size-6" }) }), _jsx(Tabs, { tabs: Object.keys(CHECKLIST_KINDS).map((k) => ({ id: k, label: CHECKLIST_KINDS[k] })), value: kind, onChange: setKind }), saved.data && _jsx(Alert, { tone: "ok", title: "\u0627\u062A\u0633\u062C\u0644\u062A \u0627\u0644\u0646\u0647\u0627\u0631\u062F\u0647", children: "\u062A\u0642\u062F\u0631 \u062A\u0639\u062F\u0651\u0644 \u0648\u062A\u0633\u062C\u0644 \u062A\u0627\u0646\u064A \u0644\u0648 \u062E\u0644\u0635\u062A \u0628\u0646\u0648\u062F \u0641\u0627\u0636\u0644\u0629." }), _jsxs(Card, { className: "mt-3", title: CHECKLIST_KINDS[kind], subtitle: `${done.size} من ${items.length}`, children: [_jsx(Progress, { value: (done.size / items.length) * 100, tone: done.size === items.length ? 'teal' : 'gold' }), _jsx("div", { className: "mt-3 space-y-2", children: items.map((t, i) => (_jsx("div", { className: "rounded-lg border border-line px-3 py-2", children: _jsx(Checkbox, { checked: done.has(i), onChange: (v) => setDone((s) => { const n = new Set(s); if (v)
                                    n.add(i);
                                else
                                    n.delete(i); return n; }), label: t }) }, t))) }), _jsx(Textarea, { className: "mt-3", placeholder: "\u0645\u0644\u0627\u062D\u0638\u0629 \u0644\u0644\u0645\u0634\u0631\u0641 (\u0639\u0637\u0644\u060C \u0646\u0648\u0627\u0642\u0635\u2026)", value: note, onChange: (e) => setNote(e.target.value) }), _jsxs(Button, { className: "mt-3", loading: busy, onClick: submit, children: [_jsx(CheckCircle2, { className: "size-4" }), "\u0633\u062C\u0651\u0644"] })] })] }));
}
