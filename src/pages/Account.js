import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { EmailAuthProvider, linkWithCredential, reauthenticateWithCredential, reauthenticateWithPopup, updatePassword, verifyBeforeUpdateEmail, } from 'firebase/auth';
import { UserRound, Mail, KeyRound, ShieldCheck, LogOut, Store, Smartphone } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { auth, call, db, errorMessage, googleProvider } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Field, Input, PageHeader, useToast } from '@/components/ui';
import { atLeast } from '@shared/roles';
import { isPlatformAdmin } from '@shared/platform';
const hasPassword = (u) => !!u?.providerData.some((p) => p.providerId === 'password');
const hasGoogle = (u) => !!u?.providerData.some((p) => p.providerId === 'google.com');
/** Password rules: 8+ characters with letters and numbers. */
function passwordProblem(p) {
    if (p.length < 8)
        return 'الباسورد لازم 8 حروف أو أرقام على الأقل.';
    if (!/[A-Za-z؀-ۿ]/.test(p) || !/\d/.test(p))
        return 'الباسورد لازم يكون فيه حروف وأرقام مع بعض.';
    return null;
}
function strength(p) {
    let s = 0;
    if (p.length >= 8)
        s++;
    if (p.length >= 12)
        s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p))
        s++;
    if (/\d/.test(p))
        s++;
    if (/[^A-Za-z0-9]/.test(p))
        s++;
    return Math.min(4, s);
}
/** Re-confirm who you are before a sensitive change (password, email). */
async function reauth(u, current) {
    if (hasPassword(u)) {
        if (!current)
            throw new Error('اكتب الباسورد الحالي الأول.');
        await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email ?? '', current));
    }
    else
        await reauthenticateWithPopup(u, googleProvider);
}
function authErr(e) {
    const code = e.code ?? '';
    return {
        'auth/wrong-password': 'الباسورد الحالي غلط.', 'auth/invalid-credential': 'الباسورد الحالي غلط.', 'auth/too-many-requests': 'محاولات كتير — استنى شوية.',
        'auth/email-already-in-use': 'الإيميل ده مستخدم في حساب تاني.', 'auth/invalid-email': 'الإيميل مكتوب غلط.', 'auth/requires-recent-login': 'لازم تأكد هويتك تاني — اكتب الباسورد الحالي.',
        'auth/popup-closed-by-user': 'قفلت نافذة جوجل قبل التأكيد.', 'auth/user-mismatch': 'اخترت حساب جوجل مختلف عن حسابك.', 'auth/provider-already-linked': 'الحساب عنده باسورد بالفعل.',
    }[code] ?? (e instanceof Error && !code ? e.message : errorMessage(e));
}
export default function Account() {
    const { user, employee, role, restaurant, signOut } = useAuth();
    const toast = useToast();
    const isMgmt = atLeast(role, 'manager');
    const owner = isPlatformAdmin(user?.email);
    // personal details
    const [name, setName] = useState(employee?.fullName ?? '');
    const [phone, setPhone] = useState(employee?.phone ?? '');
    useEffect(() => { setName(employee?.fullName ?? ''); setPhone(employee?.phone ?? ''); }, [employee]);
    const [busy, setBusy] = useState(null);
    // restaurant details (GM)
    const [rest, setRest] = useState({ name: '', city: '', address: '', phone: '' });
    useEffect(() => {
        if (role !== 'gm' || !restaurant?.id)
            return;
        return onSnapshot(doc(db, 'restaurants', restaurant.id), (s) => {
            const d = s.data() ?? {};
            setRest({ name: d.name ?? '', city: d.city ?? '', address: d.address ?? '', phone: d.phone ?? '' });
        });
    }, [role, restaurant?.id]);
    // security
    const [current, setCurrent] = useState('');
    const [newEmail, setNewEmail] = useState('');
    const [pass1, setPass1] = useState('');
    const [pass2, setPass2] = useState('');
    const [secMsg, setSecMsg] = useState(null);
    const run = async (k, fn, ok) => {
        setBusy(k);
        try {
            await fn();
            if (ok)
                toast('ok', ok);
        }
        catch (e) {
            toast('error', authErr(e));
        }
        finally {
            setBusy(null);
        }
    };
    const runSec = async (k, fn) => {
        setBusy(k);
        setSecMsg(null);
        try {
            setSecMsg({ tone: 'ok', text: await fn() });
            setCurrent('');
        }
        catch (e) {
            setSecMsg({ tone: 'error', text: authErr(e) });
        }
        finally {
            setBusy(null);
        }
    };
    if (!user)
        return null;
    const u = user;
    const st = strength(pass1);
    return (_jsxs("div", { className: "mx-auto max-w-3xl space-y-4", children: [_jsx(PageHeader, { title: "\u062D\u0633\u0627\u0628\u064A", subtitle: "\u0628\u064A\u0627\u0646\u0627\u062A\u0643 \u0648\u0623\u0645\u0627\u0646 \u062D\u0633\u0627\u0628\u0643", icon: _jsx(UserRound, { className: "size-6" }) }), _jsxs(Card, { title: "\u0628\u064A\u0627\u0646\u0627\u062A\u064A", children: [_jsxs("div", { className: "grid gap-3 sm:grid-cols-2", children: [_jsx(Field, { label: "\u0627\u0644\u0627\u0633\u0645", hint: isMgmt ? undefined : 'الاسم بيتغير من المدير بس', children: _jsx(Input, { value: name, onChange: (e) => setName(e.target.value), disabled: !isMgmt }) }), _jsx(Field, { label: "\u0631\u0642\u0645 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644", children: _jsx(Input, { dir: "ltr", inputMode: "tel", value: phone, onChange: (e) => setPhone(e.target.value), placeholder: "01xxxxxxxxx" }) })] }), _jsx(Button, { className: "mt-3", loading: busy === 'me', onClick: () => run('me', async () => {
                            await call('updateMyAccount', { ...(isMgmt ? { fullName: name } : {}), phone });
                        }, 'اتحفظ ✔'), children: "\u062D\u0641\u0638" })] }), role === 'gm' && (_jsxs(Card, { title: _jsxs("span", { className: "inline-flex items-center gap-2", children: [_jsx(Store, { className: "size-5" }), "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0637\u0639\u0645"] }), children: [_jsxs("div", { className: "grid gap-3 sm:grid-cols-2", children: [_jsx(Field, { label: "\u0627\u0633\u0645 \u0627\u0644\u0645\u0637\u0639\u0645", children: _jsx(Input, { value: rest.name, onChange: (e) => setRest({ ...rest, name: e.target.value }) }) }), _jsx(Field, { label: "\u062A\u0644\u064A\u0641\u0648\u0646 \u0627\u0644\u0645\u0637\u0639\u0645", children: _jsx(Input, { dir: "ltr", inputMode: "tel", value: rest.phone, onChange: (e) => setRest({ ...rest, phone: e.target.value }) }) }), _jsx(Field, { label: "\u0627\u0644\u0645\u062F\u064A\u0646\u0629", children: _jsx(Input, { value: rest.city, onChange: (e) => setRest({ ...rest, city: e.target.value }) }) }), _jsx(Field, { label: "\u0627\u0644\u0639\u0646\u0648\u0627\u0646", children: _jsx(Input, { value: rest.address, onChange: (e) => setRest({ ...rest, address: e.target.value }) }) })] }), _jsx(Button, { className: "mt-3", loading: busy === 'rest', onClick: () => run('rest', async () => { await call('updateRestaurantInfo', rest); }, 'بيانات المطعم اتحفظت ✔'), children: "\u062D\u0641\u0638" })] })), _jsxs(Card, { title: _jsxs("span", { className: "inline-flex items-center gap-2", children: [_jsx(ShieldCheck, { className: "size-5 text-teal" }), "\u0627\u0644\u0623\u0645\u0627\u0646"] }), subtitle: "\u0623\u064A \u062A\u063A\u064A\u064A\u0631 \u0647\u0646\u0627 \u0645\u062D\u062A\u0627\u062C \u062A\u0623\u0643\u064A\u062F \u0647\u0648\u064A\u062A\u0643 \u0627\u0644\u0623\u0648\u0644", children: [_jsxs("div", { className: "mb-4 flex flex-wrap gap-2 text-xs", children: [_jsxs(Badge, { tone: "teal", children: [_jsx(Mail, { className: "me-1 inline size-3" }), _jsx("span", { dir: "ltr", children: u.email })] }), hasGoogle(u) && _jsx(Badge, { children: "\u062F\u062E\u0648\u0644 \u0628\u062C\u0648\u062C\u0644" }), hasPassword(u) && _jsx(Badge, { children: "\u062F\u062E\u0648\u0644 \u0628\u0627\u0644\u0625\u064A\u0645\u064A\u0644 \u0648\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F" }), u.metadata.lastSignInTime && _jsxs(Badge, { children: ["\u0622\u062E\u0631 \u062F\u062E\u0648\u0644: ", new Date(u.metadata.lastSignInTime).toLocaleString('ar-EG')] })] }), hasPassword(u) && (_jsx(Field, { label: "\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F \u0627\u0644\u062D\u0627\u0644\u064A (\u0644\u0644\u062A\u0623\u0643\u064A\u062F)", children: _jsx(Input, { dir: "ltr", type: "password", value: current, onChange: (e) => setCurrent(e.target.value), autoComplete: "current-password" }) })), !hasPassword(u) && _jsx("p", { className: "mb-2 text-xs text-muted", children: "\u062D\u0633\u0627\u0628\u0643 \u0628\u062C\u0648\u062C\u0644 \u2014 \u0647\u064A\u0637\u0644\u0628 \u0645\u0646\u0643 \u062A\u0623\u0643\u064A\u062F \u062D\u0633\u0627\u0628 \u062C\u0648\u062C\u0644 \u0642\u0628\u0644 \u0623\u064A \u062A\u063A\u064A\u064A\u0631." }), _jsxs("div", { className: "mt-4 space-y-2", children: [_jsxs("p", { className: "flex items-center gap-2 font-bold", children: [_jsx(KeyRound, { className: "size-4" }), hasPassword(u) ? 'تغيير الباسورد' : 'إضافة دخول بالإيميل والباسورد'] }), _jsxs("div", { className: "grid gap-2 sm:grid-cols-2", children: [_jsx(Input, { dir: "ltr", type: "password", placeholder: "\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F \u0627\u0644\u062C\u062F\u064A\u062F", value: pass1, onChange: (e) => setPass1(e.target.value), autoComplete: "new-password" }), _jsx(Input, { dir: "ltr", type: "password", placeholder: "\u0627\u0643\u062A\u0628\u0647 \u062A\u0627\u0646\u064A", value: pass2, onChange: (e) => setPass2(e.target.value), autoComplete: "new-password" })] }), pass1 && (_jsxs("div", { className: "flex items-center gap-2 text-xs", children: [_jsx("div", { className: "flex gap-1", children: [0, 1, 2, 3].map((i) => _jsx("span", { className: `h-1.5 w-8 rounded-full ${i < st ? (st >= 3 ? 'bg-ok' : st === 2 ? 'bg-gold' : 'bg-crimson') : 'bg-line'}` }, i)) }), _jsx("span", { className: "text-muted", children: ['ضعيف جدًا', 'ضعيف', 'متوسط', 'قوي', 'قوي جدًا'][st] })] })), _jsx(Button, { size: "sm", loading: busy === 'pass', disabled: !pass1, onClick: () => runSec('pass', async () => {
                                    const bad = passwordProblem(pass1);
                                    if (bad)
                                        throw new Error(bad);
                                    if (pass1 !== pass2)
                                        throw new Error('الباسوردين مش زي بعض.');
                                    await reauth(u, current);
                                    if (hasPassword(u)) {
                                        await updatePassword(u, pass1);
                                        await call('noteSecurityEvent', { kind: 'password' });
                                    }
                                    else {
                                        await linkWithCredential(u, EmailAuthProvider.credential(u.email ?? '', pass1));
                                        await call('noteSecurityEvent', { kind: 'password_added' });
                                    }
                                    setPass1('');
                                    setPass2('');
                                    return hasPassword(u) ? 'الباسورد اتغير ✔' : 'تمام ✔ تقدر تدخل بالإيميل والباسورد كمان.';
                                }), children: hasPassword(u) ? 'غيّر الباسورد' : 'ضيف باسورد' })] }), role === 'gm' && _jsx(ExtraEmails, { myEmail: u.email ?? '' }), _jsxs("div", { className: "mt-5 space-y-2", children: [_jsxs("p", { className: "flex items-center gap-2 font-bold", children: [_jsx(Mail, { className: "size-4" }), "\u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u0625\u064A\u0645\u064A\u0644"] }), owner ? _jsx("p", { className: "text-xs text-muted", children: "\u0625\u064A\u0645\u064A\u0644 \u0635\u0627\u062D\u0628 \u0627\u0644\u0645\u0646\u0635\u0629 \u0645\u0631\u0628\u0648\u0637 \u0628\u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645 \u0648\u0645\u064A\u0646\u0641\u0639\u0634 \u064A\u062A\u063A\u064A\u0631 \u0645\u0646 \u0647\u0646\u0627." })
                                : !hasPassword(u) ? _jsx("p", { className: "text-xs text-muted", children: "\u062D\u0633\u0627\u0628\u0643 \u0628\u062C\u0648\u062C\u0644\u060C \u0641\u0627\u0644\u0625\u064A\u0645\u064A\u0644 \u0647\u0648 \u0625\u064A\u0645\u064A\u0644 \u062C\u0648\u062C\u0644. \u0639\u0634\u0627\u0646 \u062A\u0646\u0642\u0644 \u0644\u0625\u064A\u0645\u064A\u0644 \u062A\u0627\u0646\u064A: \u0636\u064A\u0641 \u0628\u0627\u0633\u0648\u0631\u062F \u0627\u0644\u0623\u0648\u0644 (\u0641\u0648\u0642)\u060C \u0648\u0628\u0639\u062F\u064A\u0646 \u0627\u0631\u062C\u0639 \u063A\u064A\u0651\u0631 \u0627\u0644\u0625\u064A\u0645\u064A\u0644." })
                                    : (_jsxs(_Fragment, { children: [_jsx(Input, { dir: "ltr", type: "email", placeholder: "\u0627\u0644\u0625\u064A\u0645\u064A\u0644 \u0627\u0644\u062C\u062F\u064A\u062F", value: newEmail, onChange: (e) => setNewEmail(e.target.value) }), _jsx(Button, { size: "sm", loading: busy === 'email', disabled: !newEmail.trim(), onClick: () => runSec('email', async () => {
                                                    const em = newEmail.trim().toLowerCase();
                                                    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))
                                                        throw new Error('الإيميل مكتوب غلط.');
                                                    if (em === u.email)
                                                        throw new Error('ده نفس إيميلك الحالي.');
                                                    await reauth(u, current);
                                                    auth.languageCode = 'ar';
                                                    await verifyBeforeUpdateEmail(u, em, { url: window.location.origin });
                                                    await call('noteSecurityEvent', { kind: 'email_requested' });
                                                    setNewEmail('');
                                                    return `بعتنا لينك تأكيد على ${em}. الإيميل هيتغير أول ما تفتحه — وبعدها ادخل بالإيميل الجديد.`;
                                                }), children: "\u063A\u064A\u0651\u0631 \u0627\u0644\u0625\u064A\u0645\u064A\u0644" })] }))] }), secMsg && _jsx("div", { className: "mt-3", children: _jsx(Alert, { tone: secMsg.tone, children: secMsg.text }) }), _jsxs("div", { className: "mt-6 rounded-xl border border-line p-3", children: [_jsxs("p", { className: "flex items-center gap-2 font-bold", children: [_jsx(Smartphone, { className: "size-4" }), "\u0627\u0644\u0623\u062C\u0647\u0632\u0629"] }), _jsx("p", { className: "mt-1 text-xs text-muted", children: "\u0644\u0648 \u062D\u062F \u062A\u0627\u0646\u064A \u0641\u062A\u062D \u062D\u0633\u0627\u0628\u0643 \u0623\u0648 \u0646\u0633\u064A\u062A\u0647 \u0645\u0641\u062A\u0648\u062D \u0639\u0644\u0649 \u0645\u0648\u0628\u0627\u064A\u0644 \u062A\u0627\u0646\u064A\u060C \u0627\u062E\u0631\u062C \u0645\u0646 \u0643\u0644 \u0627\u0644\u0623\u062C\u0647\u0632\u0629 \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629." }), _jsxs(Button, { size: "sm", variant: "danger", className: "mt-2", loading: busy === 'revoke', onClick: () => {
                                    if (!confirm('هتخرج من كل الأجهزة (وده منهم). متأكد؟'))
                                        return;
                                    void run('revoke', async () => { await call('revokeMySessions'); await signOut(); });
                                }, children: [_jsx(LogOut, { className: "size-4" }), "\u062E\u0631\u0648\u062C \u0645\u0646 \u0643\u0644 \u0627\u0644\u0623\u062C\u0647\u0632\u0629"] })] })] })] }));
}
/** GM: a second Google email that opens the same manager account (both work, both are main logins). */
function ExtraEmails({ myEmail }) {
    const toast = useToast();
    const [data, setData] = useState(null);
    const [email, setEmail] = useState('');
    const [busy, setBusy] = useState(null);
    useEffect(() => { call('getMyLoginEmails').then(setData).catch(() => setData({ primary: null, extra: [], max: 1 })); }, []);
    const act = async (k, em, remove) => {
        setBusy(k);
        try {
            const r = await call('setMyLoginEmail', { email: em, remove });
            setData((d) => (d ? { ...d, extra: r.extra } : d));
            if (!remove)
                setEmail('');
            toast('ok', remove ? 'الإيميل اتشال ✔' : 'اتضاف ✔ — ادخل بيه بجوجل من صفحة الدخول.');
        }
        catch (e) {
            toast('error', errorMessage(e));
        }
        finally {
            setBusy(null);
        }
    };
    const all = data ? [...new Set([data.primary, ...data.extra].filter(Boolean))] : [];
    const full = !!data && data.extra.length >= data.max;
    return (_jsxs("div", { className: "mt-5 space-y-2 rounded-xl border border-line p-3", children: [_jsxs("p", { className: "flex items-center gap-2 font-bold", children: [_jsx(Mail, { className: "size-4" }), "\u0625\u064A\u0645\u064A\u0644\u0627\u062A \u0627\u0644\u062F\u062E\u0648\u0644"] }), _jsx("p", { className: "text-xs text-muted", children: "\u062A\u0642\u062F\u0631 \u062A\u062F\u062E\u0644 \u062D\u0633\u0627\u0628 \u0627\u0644\u0645\u062F\u064A\u0631 \u0628\u0625\u064A\u0645\u064A\u0644\u064A\u0646. \u0627\u0644\u0627\u062A\u0646\u064A\u0646 \u0623\u0633\u0627\u0633\u064A\u064A\u0646 \u0648\u0628\u064A\u0641\u062A\u062D\u0648\u0627 \u0646\u0641\u0633 \u0627\u0644\u062D\u0633\u0627\u0628." }), !data ? _jsx("p", { className: "text-xs text-muted", children: "\u062C\u0627\u0631\u064A \u0627\u0644\u062A\u062D\u0645\u064A\u0644\u2026" }) : (_jsx("ul", { className: "space-y-1.5", children: all.map((em) => (_jsxs("li", { className: "flex items-center justify-between gap-2 rounded-lg bg-canvas px-3 py-2 text-sm", children: [_jsx("span", { dir: "ltr", className: "truncate", children: em }), _jsxs("span", { className: "flex shrink-0 items-center gap-2", children: [em === myEmail && _jsx(Badge, { tone: "teal", children: "\u0625\u0646\u062A \u062F\u0627\u062E\u0644 \u0628\u064A\u0647" }), data.extra.includes(em) && em !== myEmail && (_jsx(Button, { size: "sm", variant: "danger", loading: busy === em, onClick: () => { if (confirm(`تشيل ${em} من الدخول؟`))
                                        void act(em, em, true); }, children: "\u0634\u064A\u0644" }))] })] }, em))) })), data && !full && (_jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Input, { dir: "ltr", type: "email", className: "min-w-0 flex-1", placeholder: "\u0625\u064A\u0645\u064A\u0644 \u062C\u0648\u062C\u0644 \u0627\u0644\u062A\u0627\u0646\u064A", value: email, onChange: (e) => setEmail(e.target.value) }), _jsx(Button, { size: "sm", loading: busy === 'add', disabled: !email.trim(), onClick: () => void act('add', email.trim().toLowerCase()), children: "\u0636\u064A\u0641" })] }))] }));
}
