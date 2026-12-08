import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { LogIn, Clock, ShieldOff, RefreshCw, Building2, UserRound, MailCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { normPhone } from '@shared/phone';
import { call, db, errorMessage, IS_DEMO } from '@/lib/firebase';
import { Alert, Button, Card, Field, Input, useToast } from '@/components/ui';
import { ServioLogo } from '@/components/ServioLogo';
const JOIN_KEY = 'servio_join';
/** A join link (/join/CODE or ?join=CODE) is remembered across the Google sign-in. */
export function rememberJoinCode() {
    try {
        const m = window.location.pathname.match(/^\/join\/([A-Za-z0-9]{4,12})/) ?? window.location.search.match(/[?&]join=([A-Za-z0-9]{4,12})/);
        if (m)
            sessionStorage.setItem(JOIN_KEY, m[1].toUpperCase());
    }
    catch { /* storage blocked */ }
}
const savedJoin = () => { try {
    return sessionStorage.getItem(JOIN_KEY) ?? '';
}
catch {
    return '';
} };
function Shell({ children }) {
    return (_jsx("div", { className: "min-h-dvh grid place-items-center p-4 bg-canvas", children: _jsxs("div", { className: "w-full max-w-md", children: [_jsxs("div", { className: "mb-6 text-center", children: [_jsx(ServioLogo, { className: "mx-auto h-20" }), _jsx("h1", { className: "mt-3 text-2xl font-bold", children: "\u0646\u0638\u0627\u0645 \u062A\u062F\u0631\u064A\u0628 \u0648\u0623\u062F\u0627\u0621 \u0641\u0631\u064A\u0642 \u0627\u0644\u0645\u0637\u0639\u0645" }), _jsx("p", { className: "mt-1 text-sm text-muted", children: "\u062A\u062F\u0631\u064A\u0628 \u064A\u0648\u0645\u064A \u2022 \u0627\u0645\u062A\u062D\u0627\u0646\u0627\u062A \u2022 \u062D\u0636\u0648\u0631 \u2022 KPI \u2014 \u0644\u0643\u0644 \u0641\u0631\u0648\u0639\u0643" })] }), children] }) }));
}
export function Login() {
    const { signIn, error } = useAuth();
    const [busy, setBusy] = useState(false);
    return (_jsx(Shell, { children: _jsxs(Card, { children: [IS_DEMO && _jsx("div", { className: "mb-3", children: _jsx(Alert, { tone: "info", title: "\u0646\u0633\u062E\u0629 \u062A\u062C\u0631\u064A\u0628\u064A\u0629", children: "\u062F\u0648\u0633 \u0639\u0644\u0649 \u0627\u0644\u0632\u0631\u0627\u0631 \u0648\u0647\u062A\u062F\u062E\u0644 \u0639\u0644\u0637\u0648\u0644 \u0645\u0646 \u063A\u064A\u0631 \u062D\u0633\u0627\u0628 \u062C\u0648\u062C\u0644 \u0648\u0644\u0627 \u0643\u0648\u062F \u2014 \u0639\u0634\u0627\u0646 \u062A\u062A\u0641\u0631\u062C \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0642\u0639 \u0628\u0633." }) }), savedJoin() && _jsx("div", { className: "mb-3", children: _jsxs(Alert, { tone: "ok", title: "\u0644\u064A\u0646\u0643 \u0627\u0646\u0636\u0645\u0627\u0645", children: ["\u0647\u062A\u0646\u0636\u0645 \u0644\u0645\u0637\u0639\u0645 \u0628\u0627\u0644\u0643\u0648\u062F ", _jsx("b", { dir: "ltr", children: savedJoin() }), " \u0628\u0639\u062F \u0645\u0627 \u062A\u062F\u062E\u0644."] }) }), _jsx("p", { className: "mb-4 text-sm text-muted", children: "\u0627\u062F\u062E\u0644 \u0628\u062D\u0633\u0627\u0628 Google. \u0623\u0648\u0644 \u0645\u0631\u0629 \u0628\u0633 \u0647\u062A\u062E\u062A\u0627\u0631 \u0625\u0646\u062A \u0645\u062F\u064A\u0631 \u0648\u0644\u0627 \u0645\u0648\u0638\u0641\u060C \u0648\u0628\u0639\u062F \u0643\u062F\u0647 \u0647\u062A\u062F\u062E\u0644 \u0639\u0644\u0637\u0648\u0644." }), error && _jsx("div", { className: "mb-3", children: _jsx(Alert, { tone: "error", children: error }) }), _jsxs(Button, { size: "lg", className: "w-full", loading: busy, onClick: async () => { setBusy(true); await signIn(); setBusy(false); }, children: [_jsx(LogIn, { className: "size-5" }), " \u0627\u0644\u062F\u062E\u0648\u0644 \u0628\u062D\u0633\u0627\u0628 Google"] })] }) }));
}
function useMembership() {
    const { user } = useAuth();
    const [m, setM] = useState(null);
    useEffect(() => (user ? onSnapshot(doc(db, 'memberships', user.uid), (s) => setM(s.exists() ? s.data() : null), () => setM(null)) : undefined), [user]);
    return m;
}
function Footer() {
    const { signOut, refresh } = useAuth();
    return (_jsxs("div", { className: "mt-4 flex justify-between", children: [_jsxs(Button, { variant: "ghost", size: "sm", onClick: refresh, children: [_jsx(RefreshCw, { className: "size-4" }), "\u062A\u062D\u062F\u064A\u062B \u0627\u0644\u062D\u0627\u0644\u0629"] }), _jsx(Button, { variant: "ghost", size: "sm", onClick: signOut, children: "\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062E\u0631\u0648\u062C" })] }));
}
/** First sign-in only: who are you? (never shown again once the account is linked) */
export function Onboarding() {
    const { user, refresh } = useAuth();
    const m = useMembership();
    const join = savedJoin();
    const [who, setWho] = useState(join ? 'staff' : null);
    return (_jsx(Shell, { children: _jsxs(Card, { children: [_jsxs("p", { className: "text-sm text-muted mb-4", children: ["\u0625\u0646\u062A \u062F\u0627\u062E\u0644 \u0628\u062D\u0633\u0627\u0628 ", _jsx("b", { dir: "ltr", children: user?.email }), ". \u0627\u0644\u0633\u0624\u0627\u0644 \u062F\u0647 ", _jsx("b", { children: "\u0623\u0648\u0644 \u0645\u0631\u0629 \u0628\u0633" }), "."] }), m?.status === 'rejected' && _jsx("div", { className: "mb-3", children: _jsx(Alert, { tone: "error", title: "\u0637\u0644\u0628\u0643 \u0627\u0644\u0644\u064A \u0641\u0627\u062A \u0627\u062A\u0631\u0641\u0636", children: m.reason || 'كلّم الإدارة.' }) }), !who && (_jsxs("div", { className: "grid gap-3", children: [_jsxs("button", { className: "rounded-xl border border-line p-4 text-start hover:border-teal", onClick: () => setWho('manager'), children: [_jsxs("div", { className: "flex items-center gap-2 font-bold", children: [_jsx(Building2, { className: "size-5 text-teal" }), "\u0623\u0646\u0627 \u0635\u0627\u062D\u0628 \u0645\u0637\u0639\u0645 / \u0645\u062F\u064A\u0631"] }), _jsx("p", { className: "mt-1 text-sm text-muted", children: "\u0627\u0639\u0645\u0644 \u0645\u0637\u0639\u0645\u0643 \u0648\u062C\u0631\u0651\u0628 14 \u064A\u0648\u0645 \u0645\u062C\u0627\u0646\u064B\u0627." })] }), _jsxs("button", { className: "rounded-xl border border-line p-4 text-start hover:border-teal", onClick: () => setWho('staff'), children: [_jsxs("div", { className: "flex items-center gap-2 font-bold", children: [_jsx(UserRound, { className: "size-5 text-gold" }), "\u0623\u0646\u0627 \u0645\u0648\u0638\u0641"] }), _jsx("p", { className: "mt-1 text-sm text-muted", children: "\u0647\u062A\u0643\u062A\u0628 \u0643\u0648\u062F \u0627\u0644\u0645\u0637\u0639\u0645 \u0648\u0643\u0648\u062F\u0643." })] })] })), who === 'manager' && _jsx(CreateRestaurant, { onBack: () => setWho(null), onDone: refresh }), who === 'staff' && _jsx(JoinRestaurant, { initialCode: join, onBack: () => setWho(null), onDone: refresh }), _jsx(Footer, {})] }) }));
}
function CreateRestaurant({ onBack, onDone }) {
    const { user } = useAuth();
    const toast = useToast();
    const savedPhone = (() => { try {
        return localStorage.getItem('servio_signup_phone') ?? '';
    }
    catch {
        return '';
    } })();
    const [f, setF] = useState({ name: '', managerName: user?.displayName ?? '', city: '', address: '', phone: savedPhone });
    const ready = f.name.trim().length >= 2 && f.managerName.trim().length >= 2 && f.city.trim().length >= 2 && f.address.trim().length >= 5 && !!normPhone(f.phone);
    const [busy, setBusy] = useState(false);
    async function submit() {
        setBusy(true);
        try {
            await call('createRestaurant', f);
            toast('ok', 'مطعمك جاهز 🎉 عندك 14 يوم تجربة مجانية');
            await onDone();
            window.location.assign('/setup');
        }
        catch (e) {
            toast('error', errorMessage(e));
            setBusy(false);
        }
    }
    return (_jsxs("div", { className: "space-y-3", children: [_jsx(Alert, { tone: "info", children: "\u0644\u0648 \u0635\u0627\u062D\u0628 \u0627\u0644\u0645\u0637\u0639\u0645 \u0636\u0627\u0641\u0643 \u0643\u0645\u062F\u064A\u0631 \u0628\u0625\u064A\u0645\u064A\u0644\u0643 \u062F\u0647\u060C \u0645\u0634 \u0645\u062D\u062A\u0627\u062C \u062A\u0639\u0645\u0644 \u0645\u0637\u0639\u0645 \u2014 \u062F\u0648\u0633 \u00AB\u062A\u062D\u062F\u064A\u062B \u0627\u0644\u062D\u0627\u0644\u0629\u00BB \u0648\u0647\u062A\u062F\u062E\u0644 \u0639\u0644\u0637\u0648\u0644." }), _jsx(Field, { label: "\u0627\u0633\u0645 \u0627\u0644\u0645\u0637\u0639\u0645", children: _jsx(Input, { value: f.name, onChange: (e) => setF({ ...f, name: e.target.value }) }) }), _jsx(Field, { label: "\u0627\u0633\u0645\u0643", children: _jsx(Input, { value: f.managerName, onChange: (e) => setF({ ...f, managerName: e.target.value }) }) }), _jsx(Field, { label: "\u0631\u0642\u0645 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644", children: _jsx(Input, { value: f.phone, onChange: (e) => setF({ ...f, phone: e.target.value }), dir: "ltr", inputMode: "tel", placeholder: "01xxxxxxxxx" }) }), _jsx(Field, { label: "\u0627\u0644\u0645\u062F\u064A\u0646\u0629", children: _jsx(Input, { value: f.city, onChange: (e) => setF({ ...f, city: e.target.value }), placeholder: "\u0645\u062B\u0644\u0627\u064B: \u0627\u0644\u0642\u0627\u0647\u0631\u0629" }) }), _jsx(Field, { label: "\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0645\u0637\u0639\u0645", children: _jsx(Input, { value: f.address, onChange: (e) => setF({ ...f, address: e.target.value }), placeholder: "\u0627\u0644\u0634\u0627\u0631\u0639\u060C \u0627\u0644\u0645\u0646\u0637\u0642\u0629" }) }), _jsx("p", { className: "text-xs text-muted", children: "\u0643\u0644 \u0627\u0644\u062E\u0627\u0646\u0627\u062A \u0645\u0637\u0644\u0648\u0628\u0629." }), _jsx(Button, { className: "w-full", loading: busy, onClick: submit, disabled: !ready, children: "\u0627\u0639\u0645\u0644 \u0627\u0644\u0645\u0637\u0639\u0645 \u0648\u0627\u0628\u062F\u0623 \u0627\u0644\u062A\u062C\u0631\u0628\u0629" }), _jsx(Button, { variant: "ghost", size: "sm", onClick: onBack, children: "\u0631\u062C\u0648\u0639" })] }));
}
function JoinRestaurant({ initialCode, onBack, onDone }) {
    const { user } = useAuth();
    const toast = useToast();
    const [f, setF] = useState({ restaurantCode: initialCode, employeeCode: '', fullName: user?.displayName ?? '', phone: '' });
    const [found, setFound] = useState(null);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState(null);
    async function check(code = f.restaurantCode) {
        setBusy(true);
        setErr(null);
        try {
            setFound(await call('lookupJoinCode', { code }));
        }
        catch (e) {
            setErr(errorMessage(e));
            setFound(null);
        }
        setBusy(false);
    }
    useEffect(() => { if (initialCode)
        check(initialCode); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    async function submit() {
        setBusy(true);
        setErr(null);
        try {
            const r = await call('requestAccess', f);
            try {
                sessionStorage.removeItem(JOIN_KEY);
            }
            catch { /* ignore */ }
            if (r.linked) {
                toast('ok', `أهلًا ${r.matchedName ?? ''} 👋 اتعرّفنا عليك`);
                await onDone();
                window.location.assign('/profile');
                return;
            }
            toast('ok', 'تمام، طلبك وصل للمدير');
            await onDone();
        }
        catch (e) {
            setErr(errorMessage(e));
        }
        setBusy(false);
    }
    if (!found)
        return (_jsxs("div", { className: "space-y-3", children: [_jsx("p", { className: "text-sm font-bold", children: "\u062E\u0637\u0648\u0629 1 \u0645\u0646 2 \u2014 \u0643\u0648\u062F \u0627\u0644\u0645\u0637\u0639\u0645" }), _jsx(Field, { label: "\u0643\u0648\u062F \u0627\u0644\u0645\u0637\u0639\u0645", hint: "\u062E\u062F\u0647 \u0645\u0646 \u0627\u0644\u0645\u062F\u064A\u0631\u060C \u0623\u0648 \u0627\u0641\u062A\u062D \u0644\u064A\u0646\u0643 \u0627\u0644\u0627\u0646\u0636\u0645\u0627\u0645 \u0627\u0644\u0644\u064A \u0628\u0639\u062A\u0647", children: _jsx(Input, { value: f.restaurantCode, onChange: (e) => setF({ ...f, restaurantCode: e.target.value.toUpperCase() }), placeholder: "\u0645\u062B\u0627\u0644: K7M2QX", dir: "ltr" }) }), err && _jsx(Alert, { tone: "error", children: err }), _jsx(Button, { className: "w-full", loading: busy, onClick: () => check(), disabled: f.restaurantCode.trim().length < 4, children: "\u0627\u0644\u062A\u0627\u0644\u064A" }), _jsx(Button, { variant: "ghost", size: "sm", onClick: onBack, children: "\u0631\u062C\u0648\u0639" })] }));
    return (_jsxs("div", { className: "space-y-3", children: [_jsx("p", { className: "text-sm font-bold", children: "\u062E\u0637\u0648\u0629 2 \u0645\u0646 2 \u2014 \u0628\u064A\u0627\u0646\u0627\u062A\u0643" }), _jsxs(Alert, { tone: "ok", title: found.restaurantName, children: [found.branchName ? `فرع: ${found.branchName}. ` : '', "\u0644\u0648 \u062F\u0647 \u0645\u0634 \u0645\u0637\u0639\u0645\u0643 ", _jsx("button", { className: "underline", onClick: () => { setFound(null); setErr(null); }, children: "\u063A\u064A\u0651\u0631 \u0627\u0644\u0643\u0648\u062F" }), "."] }), _jsx(Field, { label: "\u0643\u0648\u062F\u0643 \u0641\u064A \u0627\u0644\u0645\u0637\u0639\u0645", hint: "\u0646\u0641\u0633 \u0627\u0644\u0643\u0648\u062F \u0627\u0644\u0644\u064A \u0641\u064A \u0643\u0634\u0641 \u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646 (\u0627\u0633\u0623\u0644 \u0627\u0644\u0645\u0634\u0631\u0641 \u0644\u0648 \u0645\u0634 \u0639\u0627\u0631\u0641\u0647)", children: _jsx(Input, { value: f.employeeCode, onChange: (e) => setF({ ...f, employeeCode: e.target.value }), placeholder: "\u0645\u062B\u0627\u0644: 105", dir: "ltr" }) }), _jsx(Field, { label: "\u0627\u0633\u0645\u0643 \u0628\u0627\u0644\u0643\u0627\u0645\u0644", hint: "\u0632\u064A \u0645\u0627 \u0647\u0648 \u0645\u0643\u062A\u0648\u0628 \u0641\u064A \u0643\u0634\u0641 \u0627\u0644\u0645\u0637\u0639\u0645", children: _jsx(Input, { value: f.fullName, onChange: (e) => setF({ ...f, fullName: e.target.value }) }) }), _jsx(Field, { label: "\u0631\u0642\u0645 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644 (\u0627\u062E\u062A\u064A\u0627\u0631\u064A)", children: _jsx(Input, { value: f.phone, onChange: (e) => setF({ ...f, phone: e.target.value }), dir: "ltr", inputMode: "tel" }) }), err && _jsx(Alert, { tone: "error", children: err }), _jsx(Button, { className: "w-full", loading: busy, onClick: submit, disabled: !f.employeeCode.trim() || !f.fullName.trim(), children: "\u0627\u062F\u062E\u0644" }), _jsx(Button, { variant: "ghost", size: "sm", onClick: onBack, children: "\u0631\u062C\u0648\u0639" })] }));
}
export function Pending() {
    const { refresh } = useAuth();
    const m = useMembership();
    useEffect(() => { if (m?.status === 'active')
        refresh(); }, [m?.status, refresh]);
    return (_jsx(Shell, { children: _jsxs(Card, { children: [_jsxs("div", { className: "mb-3 flex items-center gap-2 text-gold", children: [_jsx(Clock, { className: "size-5" }), _jsx("p", { className: "font-bold", children: "\u0637\u0644\u0628\u0643 \u0639\u0646\u062F \u0627\u0644\u0645\u062F\u064A\u0631" })] }), _jsx(Alert, { tone: m?.match === 'ok' ? 'ok' : 'info', children: m?.match === 'ok' ? _jsx(_Fragment, { children: "\u0644\u0642\u064A\u0646\u0627 \u0627\u0633\u0645\u0643 \u0641\u064A \u0643\u0634\u0641 \u0627\u0644\u0645\u0648\u0638\u0641\u064A\u0646 \u2714 \u2014 \u0623\u0648\u0644 \u0645\u0627 \u0627\u0644\u0645\u062F\u064A\u0631 \u064A\u0648\u0627\u0641\u0642 \u0647\u062A\u062F\u062E\u0644 \u0639\u0644\u0637\u0648\u0644." }) : m?.match === 'conflict' ? _jsx(_Fragment, { children: "\u0627\u0644\u0643\u0648\u062F \u062F\u0647 \u0627\u062A\u0643\u062A\u0628 \u0645\u0646 \u062D\u0633\u0627\u0628 \u062A\u0627\u0646\u064A \u0643\u0645\u0627\u0646\u060C \u0641\u0627\u0644\u0645\u062F\u064A\u0631 \u0647\u064A\u062A\u0623\u0643\u062F \u0628\u0646\u0641\u0633\u0647 \u0642\u0628\u0644 \u0645\u0627 \u064A\u0648\u0627\u0641\u0642." }) : _jsx(_Fragment, { children: "\u0627\u0644\u0645\u062F\u064A\u0631 \u0647\u064A\u0631\u0627\u062C\u0639 \u0628\u064A\u0627\u0646\u0627\u062A\u0643 \u0648\u064A\u0648\u0627\u0641\u0642." }) }), _jsx(Footer, {})] }) }));
}
export function Suspended() {
    const { signOut } = useAuth();
    return (_jsx(Shell, { children: _jsxs(Card, { children: [_jsxs("div", { className: "flex items-center gap-2 text-crimson mb-2", children: [_jsx(ShieldOff, { className: "size-5" }), _jsx("p", { className: "font-bold", children: "\u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0648\u0642\u0648\u0641" })] }), _jsx("p", { className: "text-sm text-muted", children: "\u062A\u0645 \u0625\u064A\u0642\u0627\u0641 \u0647\u0630\u0627 \u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629. \u062A\u0648\u0627\u0635\u0644 \u0645\u0639 \u0645\u062F\u064A\u0631\u0643 \u0627\u0644\u0645\u0628\u0627\u0634\u0631." }), _jsx(Button, { variant: "secondary", className: "mt-4 w-full", onClick: signOut, children: "\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062E\u0631\u0648\u062C" })] }) }));
}
/** The platform owner is reviewing a new restaurant, or stopped it. */
export function RestaurantClosed({ review }) {
    const { signOut, refresh } = useAuth();
    return (_jsx(Shell, { children: _jsxs(Card, { children: [_jsxs("div", { className: `mb-2 flex items-center gap-2 ${review ? 'text-gold' : 'text-crimson'}`, children: [review ? _jsx(Clock, { className: "size-5" }) : _jsx(ShieldOff, { className: "size-5" }), _jsx("p", { className: "font-bold", children: review ? 'مطعمك تحت المراجعة' : 'المطعم موقوف' })] }), _jsx("p", { className: "text-sm text-muted", children: review ? 'سجلنا مطعمك ✔ — فريق Servio بيراجعه وهيتفعل قريب. ادخل تاني بعد شوية.' : 'الخدمة متوقفة للمطعم ده حاليًا. تواصل مع فريق Servio.' }), _jsxs("div", { className: "mt-4 grid grid-cols-2 gap-2", children: [_jsx(Button, { variant: "secondary", onClick: refresh, children: "\u062A\u062D\u062F\u064A\u062B \u0627\u0644\u062D\u0627\u0644\u0629" }), _jsx(Button, { variant: "ghost", onClick: signOut, children: "\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062E\u0631\u0648\u062C" })] })] }) }));
}
export function AuthError() {
    const { error, refresh, signOut } = useAuth();
    return (_jsx(Shell, { children: _jsxs(Card, { children: [_jsx(Alert, { tone: "error", title: "\u062A\u0639\u0630\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u062D\u0633\u0627\u0628", children: error }), _jsxs("div", { className: "mt-4 flex gap-2", children: [_jsx(Button, { onClick: refresh, className: "flex-1", children: "\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629" }), _jsx(Button, { variant: "secondary", onClick: signOut, children: "\u062E\u0631\u0648\u062C" })] })] }) }));
}
/** A new email/password account: confirm the email (link sent on sign-up) before using the site. */
export function VerifyEmail() {
    const { user, refresh, resendVerification, signOut } = useAuth();
    const [busy, setBusy] = useState(null);
    const [msg, setMsg] = useState(null);
    useEffect(() => {
        // pick up the confirmation automatically when the user comes back to this tab
        const f = () => { if (document.visibilityState === 'visible')
            void refresh(); };
        document.addEventListener('visibilitychange', f);
        return () => document.removeEventListener('visibilitychange', f);
    }, [refresh]);
    return (_jsx(Shell, { children: _jsxs(Card, { children: [_jsxs("div", { className: "mb-3 flex items-center gap-2 text-teal", children: [_jsx(MailCheck, { className: "size-5" }), _jsx("p", { className: "font-bold", children: "\u0623\u0643\u0651\u062F \u0627\u0644\u0625\u064A\u0645\u064A\u0644 \u0628\u062A\u0627\u0639\u0643" })] }), _jsxs("p", { className: "text-sm text-muted", children: ["\u0628\u0639\u062A\u0646\u0627 \u0644\u064A\u0646\u0643 \u062A\u0623\u0643\u064A\u062F \u0639\u0644\u0649 ", _jsx("b", { dir: "ltr", children: user?.email }), ". \u0627\u0641\u062A\u062D\u0647 \u0645\u0646 \u0627\u0644\u0625\u064A\u0645\u064A\u0644 (\u0644\u0648 \u0645\u0634 \u0644\u0627\u0642\u064A\u0647 \u0628\u0635 \u0641\u064A Spam)\u060C \u0648\u0628\u0639\u062F\u064A\u0646 \u0627\u0631\u062C\u0639 \u0647\u0646\u0627 \u0648\u062F\u0648\u0633 \"\u0623\u0643\u062F\u062A\"."] }), msg && _jsx("div", { className: "mt-3", children: _jsx(Alert, { tone: msg.tone, children: msg.text }) }), _jsxs("div", { className: "mt-4 flex flex-wrap gap-2", children: [_jsxs(Button, { loading: busy === 'check', onClick: async () => {
                                setBusy('check');
                                setMsg(null);
                                await refresh();
                                setBusy(null);
                                setMsg({ tone: 'info', text: 'لسه الإيميل متأكدش — افتح اللينك اللي في الإيميل الأول.' });
                            }, children: [_jsx(RefreshCw, { className: "size-4" }), "\u0623\u0643\u062F\u062A"] }), _jsx(Button, { variant: "secondary", loading: busy === 'send', onClick: async () => {
                                setBusy('send');
                                setMsg(null);
                                try {
                                    await resendVerification();
                                    setMsg({ tone: 'ok', text: 'بعتنا اللينك تاني ✔' });
                                }
                                catch (e) {
                                    setMsg({ tone: 'error', text: e.message });
                                }
                                setBusy(null);
                            }, children: "\u0627\u0628\u0639\u062A \u0627\u0644\u0644\u064A\u0646\u0643 \u062A\u0627\u0646\u064A" }), _jsx(Button, { variant: "ghost", onClick: signOut, children: "\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062E\u0631\u0648\u062C" })] })] }) }));
}
