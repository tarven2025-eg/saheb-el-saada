import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { prepareMenuFiles } from '@/lib/menuFiles';
import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { Store, Copy, XCircle, Plus, Sparkles, Upload, CreditCard, MessageCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection } from '@/lib/hooks';
import { call, db, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Checkbox, Field, Input, PageHeader, Spinner, Textarea, useToast } from '@/components/ui';
import { PLANS, EXTRA_BRANCH_USD, fmtEgp, trialDaysLeft, planActive } from '@shared/plans';
const joinLink = (code) => `${window.location.origin}/join/${code}`;
export default function Restaurant() {
    const { rid, can } = useAuth();
    const toast = useToast();
    const [r, setR] = useState(null);
    const branches = useCollection('branches', [], 'branches');
    useEffect(() => (rid ? onSnapshot(doc(db, 'restaurants', rid), (s) => setR(s.exists() ? s.data() : null), () => setR(null)) : undefined), [rid]);
    if (!r)
        return _jsx(Spinner, {});
    const copy = async (t) => { try {
        await navigator.clipboard.writeText(t);
        toast('ok', 'اتنسخ');
    }
    catch {
        toast('error', 'انسخه يدوي');
    } };
    const days = trialDaysLeft(r.plan);
    return (_jsxs("div", { className: "space-y-4", children: [_jsx(PageHeader, { title: r.name, subtitle: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0637\u0639\u0645 \u0648\u0627\u0644\u0641\u0631\u0648\u0639 \u0648\u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643", icon: _jsx(Store, { className: "size-6" }) }), !planActive(r.plan) && _jsx(Alert, { tone: "error", title: "\u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0627\u0646\u062A\u0647\u0649", children: "\u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646 \u0645\u0634 \u0647\u064A\u0642\u062F\u0631\u0648\u0627 \u064A\u0643\u0645\u0644\u0648\u0627 \u062A\u062F\u0631\u064A\u0628 \u0644\u062D\u062F \u0645\u0627 \u062A\u062C\u062F\u062F \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643." }), _jsxs(Card, { title: "\u0627\u0646\u0636\u0645\u0627\u0645 \u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646", subtitle: "\u0627\u0628\u0639\u062A \u0627\u0644\u0644\u064A\u0646\u0643 \u0623\u0648 \u0627\u0644\u0643\u0648\u062F \u0644\u0644\u0645\u0648\u0638\u0641\u064A\u0646 \u2014 \u0643\u0644 \u0648\u0627\u062D\u062F \u064A\u062F\u062E\u0644 \u0628\u062C\u0648\u062C\u0644 \u0648\u064A\u0643\u062A\u0628 \u0643\u0648\u062F\u0647 \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629", children: [_jsxs("div", { className: "space-y-2", children: [_jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx("span", { className: "text-sm text-muted", children: "\u0643\u0648\u062F \u0627\u0644\u0645\u0637\u0639\u0645:" }), _jsx("b", { dir: "ltr", className: "text-xl tracking-widest", children: r.joinCode }), _jsx(Button, { size: "sm", variant: "ghost", onClick: () => copy(r.joinCode), children: _jsx(Copy, { className: "size-4" }) })] }), _jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx("span", { dir: "ltr", className: "break-all text-sm", children: joinLink(r.joinCode) }), _jsxs(Button, { size: "sm", variant: "secondary", onClick: () => copy(joinLink(r.joinCode)), children: [_jsx(Copy, { className: "size-4" }), "\u0646\u0633\u062E \u0627\u0644\u0644\u064A\u0646\u0643"] }), _jsxs("a", { className: "inline-flex items-center gap-1 text-sm text-teal", href: `https://wa.me/?text=${encodeURIComponent(`ادخل على تدريب ${r.name}: ${joinLink(r.joinCode)}`)}`, target: "_blank", rel: "noreferrer", children: [_jsx(MessageCircle, { className: "size-4" }), "\u0648\u0627\u062A\u0633\u0627\u0628"] })] }), _jsx("p", { className: "text-xs text-muted", children: "\u0627\u0644\u0645\u062F\u064A\u0631\u064A\u0646: \u0636\u064A\u0641\u0647\u0645 \u0645\u0646 \u0635\u0641\u062D\u0629 \u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646 \u0628\u0625\u064A\u0645\u064A\u0644\u0647\u0645\u060C \u0648\u0647\u064A\u062F\u062E\u0644\u0648\u0627 \u0639\u0644\u0637\u0648\u0644 \u0628\u0646\u0641\u0633 \u0627\u0644\u0625\u064A\u0645\u064A\u0644." })] }), _jsx(JoinSecurity, { autoLink: r.joinPolicy?.autoLink !== false })] }), _jsx(AiSetup, { done: r.setup?.status === 'done', summary: r.setup?.profile?.summaryAr, items: r.setup?.menuItems }), _jsxs(Card, { title: "\u0627\u0644\u0641\u0631\u0648\u0639", subtitle: "\u0643\u0644 \u0641\u0631\u0639 \u0644\u064A\u0647 \u0643\u0648\u062F \u0627\u0646\u0636\u0645\u0627\u0645 \u062E\u0627\u0635 \u2014 \u0627\u0644\u0645\u0648\u0638\u0641 \u0628\u064A\u062A\u0633\u062C\u0644 \u0639\u0644\u0649 \u0641\u0631\u0639\u0647 \u062A\u0644\u0642\u0627\u0626\u064A", children: [branches.loading ? _jsx(Spinner, {}) : (_jsx("ul", { className: "divide-y divide-line", children: branches.data.filter((b) => b.active).map((b) => (_jsxs("li", { className: "flex flex-wrap items-center justify-between gap-2 py-2", children: [_jsx("span", { className: "font-medium", children: b.nameAr }), _jsxs("span", { className: "flex items-center gap-2", children: [_jsx("b", { dir: "ltr", children: b.code }), _jsxs(Button, { size: "sm", variant: "ghost", onClick: () => copy(joinLink(b.code)), children: [_jsx(Copy, { className: "size-4" }), "\u0644\u064A\u0646\u0643"] }), _jsx(RotateButton, { branchId: b.id })] })] }, b.id))) })), can('gm') && _jsx(AddBranch, {})] }), can('gm') && _jsx(Subscription, { plan: r.plan, days: days, branches: branches.data?.filter((b) => b.active).length ?? 1 })] }));
}
function RotateButton({ branchId }) {
    const toast = useToast();
    const [busy, setBusy] = useState(false);
    return (_jsxs(Button, { size: "sm", variant: "ghost", loading: busy, title: "\u0643\u0648\u062F \u062C\u062F\u064A\u062F \u2014 \u0627\u0644\u0642\u062F\u064A\u0645 \u064A\u0628\u0637\u0644", onClick: async () => {
            if (!window.confirm('هنعمل كود جديد والقديم هيبطل فورًا. الموظفين اللي دخلوا قبل كده مش هيتأثروا. نكمل؟'))
                return;
            setBusy(true);
            try {
                const r = await call('rotateJoinCode', branchId ? { branchId } : {});
                toast('ok', `الكود الجديد: ${r.joinCode}`);
            }
            catch (e) {
                toast('error', errorMessage(e));
            }
            setBusy(false);
        }, children: [_jsx(RefreshCw, { className: "size-4" }), "\u0643\u0648\u062F \u062C\u062F\u064A\u062F"] }));
}
function JoinSecurity({ autoLink }) {
    const toast = useToast();
    const [busy, setBusy] = useState(false);
    return (_jsxs("div", { className: "mt-4 space-y-2 rounded-xl border border-line bg-canvas p-3", children: [_jsxs("p", { className: "flex items-center gap-2 text-sm font-bold", children: [_jsx(ShieldCheck, { className: "size-4 text-teal" }), "\u0623\u0645\u0627\u0646 \u0627\u0644\u062F\u062E\u0648\u0644"] }), _jsxs("ul", { className: "list-disc space-y-1 ps-5 text-xs text-muted", children: [_jsx("li", { children: "\u0643\u0648\u062F \u0627\u0644\u0645\u0637\u0639\u0645 \u0644\u0648\u062D\u062F\u0647 \u0645\u0634 \u0628\u064A\u062F\u062E\u0651\u0644 \u062D\u062F: \u0644\u0627\u0632\u0645 \u0643\u0648\u062F \u0645\u0648\u0638\u0641 \u0645\u0648\u062C\u0648\u062F \u0641\u064A \u0643\u0634\u0641\u0643 \u0648\u0627\u0633\u0645\u0647 \u0645\u0637\u0627\u0628\u0642." }), _jsx("li", { children: "\u0623\u064A \u062D\u0633\u0627\u0628 \u064A\u063A\u0644\u0637 \u0641\u064A \u0627\u0644\u0643\u0648\u062F \u0643\u0630\u0627 \u0645\u0631\u0629 \u0628\u064A\u062A\u0642\u0641\u0644 \u0633\u0627\u0639\u0629." }), _jsx("li", { children: "\u0643\u0644 \u0645\u0627 \u0645\u0648\u0638\u0641 \u064A\u062F\u062E\u0644 \u0628\u0646\u0641\u0633\u0647 \u0628\u064A\u0648\u0635\u0644\u0643 \u0625\u0634\u0639\u0627\u0631\u060C \u0648\u0644\u0648 \u0645\u0634 \u0647\u0648 \u0627\u0641\u0635\u0644 \u062D\u0633\u0627\u0628\u0647 \u0645\u0646 \u0645\u0644\u0641\u0647." })] }), _jsx(Checkbox, { checked: !autoLink, disabled: busy, label: "\u0645\u0627\u062D\u062F\u0634 \u064A\u062F\u062E\u0644 \u063A\u064A\u0631 \u0628\u0645\u0648\u0627\u0641\u0642\u062A\u064A (\u062D\u062A\u0649 \u0644\u0648 \u0627\u0644\u0643\u0648\u062F \u0648\u0627\u0644\u0627\u0633\u0645 \u0645\u0637\u0627\u0628\u0642\u064A\u0646)", onChange: async (v) => {
                    setBusy(true);
                    try {
                        await call('setJoinPolicy', { autoLink: !v });
                        toast('ok', v ? 'كل طلب انضمام هيستنى موافقتك' : 'المطابقين للكشف هيدخلوا علطول');
                    }
                    catch (e) {
                        toast('error', errorMessage(e));
                    }
                    setBusy(false);
                } }), _jsxs("div", { className: "flex flex-wrap items-center gap-2 text-xs text-muted", children: ["\u0627\u0644\u0643\u0648\u062F \u0627\u062A\u0633\u0631\u0628\u061F ", _jsx(RotateButton, {})] })] }));
}
function AddBranch() {
    const toast = useToast();
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    return (_jsxs("div", { className: "mt-3 flex gap-2", children: [_jsx(Input, { value: name, onChange: (e) => setName(e.target.value), placeholder: "\u0627\u0633\u0645 \u0627\u0644\u0641\u0631\u0639 \u0627\u0644\u062C\u062F\u064A\u062F" }), _jsxs(Button, { loading: busy, disabled: name.trim().length < 2, onClick: async () => {
                    setBusy(true);
                    try {
                        const r = await call('addBranch', { nameAr: name });
                        toast('ok', `الفرع اتعمل — كوده ${r.joinCode}`);
                        setName('');
                    }
                    catch (e) {
                        toast('error', errorMessage(e));
                    }
                    setBusy(false);
                }, children: [_jsx(Plus, { className: "size-4" }), "\u0625\u0636\u0627\u0641\u0629 \u0641\u0631\u0639"] })] }));
}
function AiSetup({ done, summary, items }) {
    const toast = useToast();
    const [files, setFiles] = useState([]);
    const [desc, setDesc] = useState('');
    const [busy, setBusy] = useState(false);
    const [step, setStep] = useState('');
    const total = files.reduce((n, f) => n + f.size, 0);
    async function run() {
        setBusy(true);
        try {
            const payload = files.length ? await prepareMenuFiles(files, setStep) : [];
            setStep('الذكاء الاصطناعي بيقرا المنيو… ده ممكن ياخد دقيقة أو اتنين، متقفلش الصفحة.');
            const r = await call('setupRestaurantAI', { files: payload, description: desc });
            toast('ok', r.items ? `تمام — اتضاف ${r.items} صنف في ${r.categories} قسم` : 'تمام — اتظبط ملف المطعم');
            setTimeout(() => window.location.reload(), 1200);
        }
        catch (e) {
            toast('error', e instanceof Error && !('code' in e) ? e.message : errorMessage(e));
        }
        setBusy(false);
        setStep('');
    }
    return (_jsxs(Card, { title: "\u062A\u062C\u0647\u064A\u0632 \u0627\u0644\u0645\u0648\u0642\u0639 \u0644\u0645\u0637\u0639\u0645\u0643 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A", subtitle: "\u0627\u0631\u0641\u0639 \u0627\u0644\u0645\u0646\u064A\u0648 \u0648\u0627\u0643\u062A\u0628 \u0625\u0632\u0627\u064A \u0627\u0644\u0645\u0637\u0639\u0645 \u0628\u064A\u0634\u062A\u063A\u0644 \u2014 \u0648\u0627\u0644\u0645\u0648\u0642\u0639 \u0647\u064A\u062A\u0638\u0628\u0637 \u0644\u0648\u062D\u062F\u0647: \u0627\u0644\u0645\u0646\u064A\u0648 \u0628\u0627\u0644\u0623\u0633\u0639\u0627\u0631\u060C \u0623\u0633\u0626\u0644\u0629 \u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u064A\u0648\u0645\u064A \u0639\u0644\u0649 \u0623\u0635\u0646\u0627\u0641\u0643\u060C \u0627\u0644\u062E\u062F\u0645\u0629 \u0648\u0627\u0644\u0636\u0631\u064A\u0628\u0629", children: [done && _jsx("div", { className: "mb-3", children: _jsxs(Alert, { tone: "ok", title: "\u0645\u0637\u0639\u0645\u0643 \u0645\u062A\u062C\u0647\u0651\u0632", children: [summary, " ", items ? `— ${items} صنف في المنيو.` : '', " \u062A\u0642\u062F\u0631 \u062A\u0639\u064A\u062F \u0627\u0644\u062A\u062C\u0647\u064A\u0632 \u0641\u064A \u0623\u064A \u0648\u0642\u062A."] }) }), !done && _jsx("div", { className: "mb-3", children: _jsx(Alert, { tone: "info", title: "\u0623\u0648\u0644 \u062E\u0637\u0648\u0629 \u0628\u0639\u062F \u0645\u0627 \u0639\u0645\u0644\u062A \u0645\u0637\u0639\u0645\u0643", children: "\u0645\u0646 \u063A\u064A\u0631 \u0627\u0644\u0645\u0646\u064A\u0648\u060C \u0627\u0644\u062A\u062F\u0631\u064A\u0628 \u0627\u0644\u064A\u0648\u0645\u064A \u0647\u064A\u0643\u0648\u0646 \u0639\u0644\u0649 \u0627\u0644\u062E\u062F\u0645\u0629 \u0648\u0627\u0644\u0648\u0638\u0627\u064A\u0641 \u0628\u0633. \u0627\u0631\u0641\u0639\u0647 \u0648\u0627\u0644\u0641\u0631\u064A\u0642 \u064A\u0628\u062F\u0623 \u064A\u062A\u062F\u0631\u0628 \u0639\u0644\u0649 \u0623\u0635\u0646\u0627\u0641\u0643 \u0625\u0646\u062A." }) }), _jsxs("div", { className: "space-y-3", children: [_jsxs(Field, { label: "\u0627\u0644\u0645\u0646\u064A\u0648 (PDF \u0623\u0648 \u0635\u0648\u0631 \u0627\u0644\u0635\u0641\u062D\u0627\u062A \u2014 \u0623\u064A \u062D\u062C\u0645)", children: [_jsxs("label", { className: "flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line p-3 text-sm", children: [_jsx(Upload, { className: "size-4" }), files.length ? files.map((f) => f.name).join('، ') : 'اختار ملف المنيو أو صور الصفحات', _jsx("input", { type: "file", multiple: true, accept: "application/pdf,image/png,image/jpeg,image/webp", className: "hidden", onChange: (e) => setFiles(Array.from(e.target.files ?? [])) })] }), files.length > 0 && _jsxs("p", { className: "mt-1 text-xs text-muted", children: [files.length, " \u0645\u0644\u0641 \u2014 ", (total / 1048576).toFixed(1), " \u0645\u064A\u062C\u0627. \u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0643\u0628\u064A\u0631\u0629 \u0628\u062A\u062A\u0636\u063A\u0637 \u0644\u0648\u062D\u062F\u0647\u0627 \u0642\u0628\u0644 \u0627\u0644\u0631\u0641\u0639."] })] }), _jsx(Field, { label: "\u0627\u0648\u0635\u0641 \u0645\u0637\u0639\u0645\u0643 \u0648\u0637\u0631\u064A\u0642\u0629 \u0634\u063A\u0644\u0647", hint: "\u0646\u0648\u0639 \u0627\u0644\u0623\u0643\u0644\u060C \u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u062E\u062F\u0645\u0629\u060C \u0627\u0644\u0648\u0638\u0627\u064A\u0641\u060C \u0642\u0648\u0627\u0639\u062F \u0645\u0647\u0645\u0629 (\u0645\u062B\u0644\u0627\u064B: \u0627\u0644\u0648\u064A\u062A\u0631 \u0628\u064A\u0631\u062D\u0628 \u0641\u064A \u0623\u0648\u0644 \u062F\u0642\u064A\u0642\u0629\u060C \u0627\u0644\u0637\u0644\u0628 \u0628\u064A\u062A\u0623\u0643\u062F \u0642\u062F\u0627\u0645 \u0627\u0644\u0636\u064A\u0641\u060C \u0627\u0644\u062E\u062F\u0645\u0629 12% \u0648\u0627\u0644\u0636\u0631\u064A\u0628\u0629 14%\u2026)", children: _jsx(Textarea, { rows: 5, value: desc, onChange: (e) => setDesc(e.target.value) }) }), _jsxs(Button, { loading: busy, onClick: run, disabled: !files.length && desc.trim().length < 20, children: [_jsx(Sparkles, { className: "size-4" }), "\u062C\u0647\u0651\u0632 \u0627\u0644\u0645\u0648\u0642\u0639"] }), busy && step && _jsx("p", { className: "text-xs text-muted", children: step })] })] }));
}
/** Plans + PayPal checkout. Only the restaurant's GM sees it. */
function Subscription({ plan, days, branches }) {
    const toast = useToast();
    const [extra, setExtra] = useState(Math.max(0, branches - 1));
    const [busy, setBusy] = useState(null);
    const [note, setNote] = useState(null);
    const live = plan.status === 'active' && !!plan.paypalSubscriptionId && planActive(plan);
    // back from PayPal: confirm the subscription
    useEffect(() => {
        const q = new URLSearchParams(window.location.search);
        const back = q.get('paypal');
        if (!back)
            return;
        window.history.replaceState(null, '', window.location.pathname);
        if (back === 'cancel') {
            setNote({ tone: 'info', text: 'لغيت الدفع — مفيش فلوس اتسحبت.' });
            return;
        }
        setBusy('confirm');
        call('paypalConfirm', { subscriptionId: q.get('subscription_id') ?? undefined })
            .then((r) => setNote(r.status === 'active' ? { tone: 'ok', text: 'الاشتراك اتفعّل ✔ شكرًا!' } : { tone: 'info', text: 'PayPal لسه بيأكد الدفع — هيتفعل لوحده خلال دقايق.' }))
            .catch((e) => setNote({ tone: 'error', text: errorMessage(e) }))
            .finally(() => setBusy(null));
    }, []);
    const subscribe = async (tier) => {
        setBusy(tier);
        try {
            const r = await call('paypalSubscribe', { tier, extraBranches: extra, origin: window.location.origin });
            window.location.href = r.approveUrl;
        }
        catch (e) {
            toast('error', errorMessage(e));
            setBusy(null);
        }
    };
    const cancel = async () => {
        if (!confirm('متأكد إنك عايز تلغي الاشتراك؟ هيفضل شغال لحد آخر يوم مدفوع.'))
            return;
        setBusy('cancel');
        try {
            await call('paypalCancel');
            toast('ok', 'الاشتراك اتلغى — شغال لحد آخر يوم مدفوع');
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        setBusy(null);
    };
    const until = plan.paidThroughMs ? new Date(plan.paidThroughMs).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
    return (_jsxs(Card, { title: "\u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643", subtitle: "\u0627\u0644\u062F\u0641\u0639 \u0628\u0640 PayPal \u0623\u0648 \u0623\u064A \u0643\u0627\u0631\u062A \u0641\u064A\u0632\u0627/\u0645\u0627\u0633\u062A\u0631 \u2014 \u0628\u064A\u062A\u062C\u062F\u062F \u0643\u0644 \u0634\u0647\u0631 \u0644\u0648\u062D\u062F\u0647 \u0648\u062A\u0642\u062F\u0631 \u062A\u0644\u063A\u064A\u0647 \u0641\u064A \u0623\u064A \u0648\u0642\u062A", children: [_jsxs("div", { className: "mb-3 flex flex-wrap items-center gap-2", children: [_jsx(CreditCard, { className: "size-5 text-gold" }), plan.status === 'trial' ? _jsxs(Badge, { tone: "gold", children: ["\u062A\u062C\u0631\u0628\u0629 \u0645\u062C\u0627\u0646\u064A\u0629 \u2014 \u0628\u0627\u0642\u064A ", days, " \u064A\u0648\u0645"] })
                        : plan.status === 'lifetime' ? _jsx(Badge, { tone: "ok", children: "\u0645\u0641\u0639\u0651\u0644 \u062F\u0627\u064A\u0645\u064B\u0627" })
                            : _jsxs(Badge, { tone: planActive(plan) ? 'ok' : 'crimson', children: [PLANS[plan.tier]?.nameAr ?? plan.tier, plan.status === 'canceled' ? ' — ملغي' : ''] }), until && plan.status !== 'trial' && plan.status !== 'lifetime' && _jsxs("span", { className: "text-xs text-muted", children: [plan.status === 'canceled' ? 'شغال لحد' : 'التجديد الجاي', " ", until] })] }), busy === 'confirm' && _jsx(Alert, { tone: "info", children: "\u0628\u0646\u0623\u0643\u062F \u0627\u0644\u062F\u0641\u0639 \u0645\u0639 PayPal\u2026" }), note && _jsx("div", { className: "mb-3", children: _jsx(Alert, { tone: note.tone, children: note.text }) }), plan.status === 'lifetime' ? _jsx("p", { className: "text-sm text-muted", children: "\u0645\u0637\u0639\u0645\u0643 \u0645\u0641\u0639\u0651\u0644 \u062F\u0627\u064A\u0645\u064B\u0627 \u2014 \u0645\u0634 \u0645\u062D\u062A\u0627\u062C \u062A\u062F\u0641\u0639." }) : (_jsxs(_Fragment, { children: [_jsxs("div", { className: "mb-3 flex flex-wrap items-center gap-2 text-sm", children: [_jsx("span", { children: "\u0641\u0631\u0648\u0639 \u0632\u064A\u0627\u062F\u0629 \u0639\u0646 \u0627\u0644\u0623\u0648\u0644:" }), _jsx(Input, { type: "number", min: 0, max: 20, value: extra, onChange: (e) => setExtra(Math.max(0, Math.min(20, Number(e.target.value) || 0))), className: "w-20", disabled: live }), _jsxs("span", { className: "text-xs text-muted", children: ["(", fmtEgp(EXTRA_BRANCH_USD), " \u0644\u0643\u0644 \u0641\u0631\u0639 \u0641\u064A \u0627\u0644\u0634\u0647\u0631)"] })] }), _jsx("div", { className: "grid gap-3 sm:grid-cols-2", children: Object.keys(PLANS).map((k) => {
                            const current = live && plan.tier === k;
                            return (_jsxs("div", { className: `rounded-xl border p-3 ${current ? 'border-teal bg-teal-soft/40' : 'border-line'}`, children: [_jsxs("p", { className: "font-bold", children: [PLANS[k].nameAr, " ", current && _jsx(Badge, { tone: "teal", children: "\u0628\u0627\u0642\u062A\u0643" })] }), _jsxs("p", { className: "text-2xl font-black", children: [fmtEgp(PLANS[k].priceUsd + extra * EXTRA_BRANCH_USD), _jsx("span", { className: "text-sm font-normal text-muted", children: " / \u0634\u0647\u0631" })] }), _jsxs("p", { className: "text-[11px] text-muted", children: ["\u0628\u064A\u062A\u062F\u0641\u0639 \u0639\u0644\u0649 PayPal \u0628\u0645\u0627 \u064A\u0639\u0627\u062F\u0644\u0647\u0627: ", _jsxs("span", { dir: "ltr", children: ["$", PLANS[k].priceUsd + extra * EXTRA_BRANCH_USD] })] }), _jsx("ul", { className: "mt-2 list-disc ps-5 text-sm text-muted", children: PLANS[k].featuresAr.map((f) => _jsx("li", { children: f }, f)) }), !current && _jsx(Button, { className: "mt-3 w-full", loading: busy === k, disabled: !!busy || live, onClick: () => subscribe(k), children: "\u0627\u0634\u062A\u0631\u0643 \u0628\u0640 PayPal" })] }, k));
                        }) }), live && _jsxs("div", { className: "mt-3 flex flex-wrap items-center gap-2 text-xs text-muted", children: ["\u0639\u0627\u064A\u0632 \u062A\u063A\u064A\u0631 \u0627\u0644\u0628\u0627\u0642\u0629\u061F \u0627\u0644\u063A\u064A \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0627\u0644\u0623\u0648\u0644 \u0648\u0628\u0639\u062F\u064A\u0646 \u0627\u0634\u062A\u0631\u0643 \u0641\u064A \u0627\u0644\u062C\u062F\u064A\u062F\u0629.", _jsxs(Button, { size: "sm", variant: "ghost", loading: busy === 'cancel', onClick: cancel, children: [_jsx(XCircle, { className: "size-4" }), "\u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643"] })] })] }))] }));
}
