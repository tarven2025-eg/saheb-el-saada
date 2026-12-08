import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { LogIn, Mail, KeyRound, UserRound, ArrowRight, Phone } from 'lucide-react';
import { normPhone } from '@shared/phone';
import { useAuth } from '@/lib/auth';
import { Alert, Button, Field, Input, Modal, cx } from '@/components/ui';
/** Google + email/password, with "new account" and "sign in" tabs and a forgotten-password link. */
export function AuthDialog({ open, onClose, initial = 'signup' }) {
    const { signIn, emailSignIn, emailSignUp, resetPassword } = useAuth();
    const [mode, setMode] = useState(initial);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [pass, setPass] = useState('');
    const [phone, setPhone] = useState('');
    const [busy, setBusy] = useState(null);
    const [err, setErr] = useState(null);
    const [ok, setOk] = useState(null);
    const run = async (k, fn) => {
        setErr(null);
        setOk(null);
        setBusy(k);
        try {
            await fn();
        }
        catch (e) {
            setErr(e.message);
        }
        finally {
            setBusy(null);
        }
    };
    const submit = () => run('email', async () => {
        if (mode === 'signup') {
            if (name.trim().length < 2)
                throw new Error('اكتب اسمك.');
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()))
                throw new Error('اكتب إيميل صحيح.');
            const ph = normPhone(phone);
            if (!ph)
                throw new Error('اكتب رقم موبايل صحيح.');
            if (pass.length < 8 || !/\d/.test(pass) || !/[^\d]/.test(pass))
                throw new Error('الباسورد لازم 8 على الأقل وفيه حروف وأرقام.');
            try {
                localStorage.setItem('servio_signup_phone', ph);
            }
            catch { /* private mode */ }
            await emailSignUp(name, email, pass);
        }
        else if (mode === 'signin')
            await emailSignIn(email, pass);
        else {
            await resetPassword(email);
            setOk('بعتنا لينك تغيير الباسورد على إيميلك — افتحه وغيّر الباسورد وارجع ادخل.');
        }
    });
    const title = mode === 'signup' ? 'إنشاء حساب جديد' : mode === 'signin' ? 'تسجيل الدخول' : 'نسيت الباسورد';
    return (_jsxs(Modal, { open: open, onClose: onClose, title: title, children: [mode !== 'reset' && (_jsx("div", { className: "mb-4 grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1", children: ['signup', 'signin'].map((m) => (_jsx("button", { type: "button", onClick: () => { setMode(m); setErr(null); }, className: cx('rounded-lg py-2 text-sm font-bold transition', mode === m ? 'bg-surface text-teal shadow-sm' : 'text-muted'), children: m === 'signup' ? 'حساب جديد' : 'عندي حساب' }, m))) })), mode !== 'reset' && (_jsxs(_Fragment, { children: [_jsxs(Button, { variant: "secondary", className: "w-full", loading: busy === 'google', onClick: () => run('google', signIn), children: [_jsx(GoogleG, {}), " ", mode === 'signup' ? 'سجّل بحساب Google' : 'ادخل بحساب Google'] }), _jsxs("div", { className: "my-4 flex items-center gap-3 text-xs text-muted", children: [_jsx("span", { className: "h-px flex-1 bg-line" }), "\u0623\u0648 \u0628\u0627\u0644\u0625\u064A\u0645\u064A\u0644", _jsx("span", { className: "h-px flex-1 bg-line" })] })] })), _jsxs("form", { className: "space-y-3", onSubmit: (e) => { e.preventDefault(); void submit(); }, children: [mode === 'signup' && (_jsx(Field, { label: "\u0627\u0633\u0645\u0643", children: _jsxs("div", { className: "relative", children: [_jsx(UserRound, { className: "pointer-events-none absolute start-3 top-2.5 size-5 text-muted" }), _jsx(Input, { className: "ps-10", value: name, onChange: (e) => setName(e.target.value), autoComplete: "name" })] }) })), mode === 'signup' && (_jsx(Field, { label: "\u0631\u0642\u0645 \u0627\u0644\u0645\u0648\u0628\u0627\u064A\u0644", children: _jsxs("div", { className: "relative", children: [_jsx(Phone, { className: "pointer-events-none absolute start-3 top-2.5 size-5 text-muted" }), _jsx(Input, { className: "ps-10", dir: "ltr", inputMode: "tel", placeholder: "01xxxxxxxxx", value: phone, onChange: (e) => setPhone(e.target.value), autoComplete: "tel" })] }) })), _jsx(Field, { label: "\u0627\u0644\u0625\u064A\u0645\u064A\u0644", children: _jsxs("div", { className: "relative", children: [_jsx(Mail, { className: "pointer-events-none absolute start-3 top-2.5 size-5 text-muted" }), _jsx(Input, { className: "ps-10", dir: "ltr", type: "email", value: email, onChange: (e) => setEmail(e.target.value), autoComplete: "email" })] }) }), mode !== 'reset' && (_jsx(Field, { label: "\u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F", hint: mode === 'signup' ? '8 على الأقل — حروف وأرقام' : undefined, children: _jsxs("div", { className: "relative", children: [_jsx(KeyRound, { className: "pointer-events-none absolute start-3 top-2.5 size-5 text-muted" }), _jsx(Input, { className: "ps-10", dir: "ltr", type: "password", value: pass, onChange: (e) => setPass(e.target.value), autoComplete: mode === 'signup' ? 'new-password' : 'current-password' })] }) })), err && _jsx(Alert, { tone: "error", children: err }), ok && _jsx(Alert, { tone: "ok", children: ok }), _jsxs(Button, { type: "submit", className: "w-full", size: "lg", loading: busy === 'email', children: [_jsx(LogIn, { className: "size-5" }), " ", mode === 'signup' ? 'اعمل الحساب' : mode === 'signin' ? 'ادخل' : 'ابعتلي لينك تغيير الباسورد'] })] }), _jsxs("div", { className: "mt-3 text-center text-sm", children: [mode === 'signin' && _jsx("button", { type: "button", className: "text-teal underline", onClick: () => { setMode('reset'); setErr(null); }, children: "\u0646\u0633\u064A\u062A \u0627\u0644\u0628\u0627\u0633\u0648\u0631\u062F\u061F" }), mode === 'reset' && _jsxs("button", { type: "button", className: "inline-flex items-center gap-1 text-teal", onClick: () => { setMode('signin'); setErr(null); setOk(null); }, children: [_jsx(ArrowRight, { className: "size-4" }), "\u0631\u062C\u0648\u0639 \u0644\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644"] }), mode === 'signup' && _jsx("p", { className: "text-xs text-muted", children: "\u0628\u0639\u062F \u0645\u0627 \u062A\u0639\u0645\u0644 \u0627\u0644\u062D\u0633\u0627\u0628 \u0647\u0646\u0628\u0639\u062A\u0644\u0643 \u0644\u064A\u0646\u0643 \u062A\u0623\u0643\u064A\u062F \u0639\u0644\u0649 \u0627\u0644\u0625\u064A\u0645\u064A\u0644." })] })] }));
}
function GoogleG() {
    return (_jsxs("svg", { viewBox: "0 0 48 48", className: "size-5", "aria-hidden": "true", children: [_jsx("path", { fill: "#FFC107", d: "M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" }), _jsx("path", { fill: "#FF3D00", d: "M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" }), _jsx("path", { fill: "#4CAF50", d: "M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" }), _jsx("path", { fill: "#1976D2", d: "M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" })] }));
}
