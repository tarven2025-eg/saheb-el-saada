import { PushSettings } from '@/components/PushSettings';
import { SupportCard } from '@/components/SupportCard';
import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  EmailAuthProvider, linkWithCredential, reauthenticateWithCredential, reauthenticateWithPopup, updatePassword, verifyBeforeUpdateEmail,
  type User,
} from 'firebase/auth';
import { UserRound, Mail, KeyRound, ShieldCheck, LogOut, Store, Smartphone } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { auth, call, db, errorMessage, googleProvider } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Field, Input, PageHeader, useToast } from '@/components/ui';
import { atLeast } from '@shared/roles';
import { isPlatformAdmin } from '@shared/platform';

const hasPassword = (u: User | null) => !!u?.providerData.some((p) => p.providerId === 'password');
const hasGoogle = (u: User | null) => !!u?.providerData.some((p) => p.providerId === 'google.com');

/** Password rules: 8+ characters with letters and numbers. */
function passwordProblem(p: string): string | null {
  if (p.length < 8) return 'الباسورد لازم 8 حروف أو أرقام على الأقل.';
  if (!/[A-Za-z؀-ۿ]/.test(p) || !/\d/.test(p)) return 'الباسورد لازم يكون فيه حروف وأرقام مع بعض.';
  return null;
}
function strength(p: string) {
  let s = 0;
  if (p.length >= 8) s++; if (p.length >= 12) s++; if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(4, s);
}

/** Re-confirm who you are before a sensitive change (password, email). */
async function reauth(u: User, current: string) {
  if (hasPassword(u)) {
    if (!current) throw new Error('اكتب الباسورد الحالي الأول.');
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email ?? '', current));
  } else await reauthenticateWithPopup(u, googleProvider);
}
function authErr(e: unknown) {
  const code = (e as { code?: string }).code ?? '';
  return ({
    'auth/wrong-password': 'الباسورد الحالي غلط.', 'auth/invalid-credential': 'الباسورد الحالي غلط.', 'auth/too-many-requests': 'محاولات كتير — استنى شوية.',
    'auth/email-already-in-use': 'الإيميل ده مستخدم في حساب تاني.', 'auth/invalid-email': 'الإيميل مكتوب غلط.', 'auth/requires-recent-login': 'لازم تأكد هويتك تاني — اكتب الباسورد الحالي.',
    'auth/popup-closed-by-user': 'قفلت نافذة جوجل قبل التأكيد.', 'auth/user-mismatch': 'اخترت حساب جوجل مختلف عن حسابك.', 'auth/provider-already-linked': 'الحساب عنده باسورد بالفعل.',
  } as Record<string, string>)[code] ?? (e instanceof Error && !code ? e.message : errorMessage(e));
}

export default function Account() {
  const { user, employee, role, restaurant, signOut } = useAuth();
  const toast = useToast();
  const isMgmt = atLeast(role, 'manager');
  const owner = isPlatformAdmin(user?.email);

  // personal details
  const [name, setName] = useState(employee?.fullName ?? '');
  const [phone, setPhone] = useState((employee as { phone?: string | null } | null)?.phone ?? '');
  const [hired, setHired] = useState(employee?.employmentDate ?? '');
  useEffect(() => { setName(employee?.fullName ?? ''); setPhone((employee as { phone?: string | null } | null)?.phone ?? ''); setHired(employee?.employmentDate ?? ''); }, [employee]);
  const [busy, setBusy] = useState<string | null>(null);

  // restaurant details (GM)
  const [rest, setRest] = useState({ name: '', city: '', address: '', phone: '' });
  useEffect(() => {
    if (role !== 'gm' || !restaurant?.id) return;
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
  const [secMsg, setSecMsg] = useState<{ tone: 'ok' | 'error' | 'info'; text: string } | null>(null);

  const run = async (k: string, fn: () => Promise<void>, ok?: string) => {
    setBusy(k);
    try { await fn(); if (ok) toast('ok', ok); } catch (e) { toast('error', authErr(e)); } finally { setBusy(null); }
  };
  const runSec = async (k: string, fn: () => Promise<string>) => {
    setBusy(k); setSecMsg(null);
    try { setSecMsg({ tone: 'ok', text: await fn() }); setCurrent(''); } catch (e) { setSecMsg({ tone: 'error', text: authErr(e) }); } finally { setBusy(null); }
  };

  if (!user) return null;
  const u = user;
  const st = strength(pass1);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="حسابي" subtitle="بياناتك وأمان حسابك" icon={<UserRound className="size-6" />} />

      <PushSettings />
      <Card title="بياناتي">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="الاسم" hint={isMgmt ? undefined : 'الاسم بيتغير من المدير بس'}>
            <Input value={name} onChange={(e) => setName(e.target.value)} disabled={!isMgmt} />
          </Field>
          <Field label="رقم الموبايل"><Input dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01xxxxxxxxx" /></Field>
          <Field label="تاريخ التعيين" hint="اليوم اللي بدأت فيه شغلك هنا"><Input type="date" value={hired} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setHired(e.target.value)} /></Field>
          {employee?.employeeCode && <Field label="كود الموظف" hint="الكود بيتحدد من الإدارة"><Input dir="ltr" value={employee.employeeCode} disabled /></Field>}
        </div>
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3">
          <input type="checkbox" className="mt-1 size-5 accent-[var(--teal)]" checked={(employee as { easyRead?: boolean } | null)?.easyRead === true} disabled={busy === 'easy'}
            onChange={(e) => { const v = e.target.checked; void run('easy', async () => { await call('updateMyAccount', { easyRead: v }); }, v ? 'القراءة السهلة اشتغلت ✔' : 'القراءة السهلة اتقفلت'); }} />
          <span>
            <span className="block font-bold">🔊 القراءة السهلة</span>
            <span className="block text-xs text-muted">الكلام يكبر، أسئلة التدريب تتقري بصوت ويبقى ليها وقت أطول، والمساعد يرد عليك بالصوت. وتقدر تكلّم المساعد بالمايك بدل الكتابة.</span>
          </span>
        </label>
        <Button className="mt-3" loading={busy === 'me'} onClick={() => run('me', async () => {
          await call('updateMyAccount', { ...(isMgmt ? { fullName: name } : {}), phone, employmentDate: hired || null });
        }, 'اتحفظ ✔')}>حفظ</Button>
      </Card>

      {role === 'gm' && (
        <Card title={<span className="inline-flex items-center gap-2"><Store className="size-5" />بيانات المطعم</span>}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="اسم المطعم"><Input value={rest.name} onChange={(e) => setRest({ ...rest, name: e.target.value })} /></Field>
            <Field label="تليفون المطعم"><Input dir="ltr" inputMode="tel" value={rest.phone} onChange={(e) => setRest({ ...rest, phone: e.target.value })} /></Field>
            <Field label="المدينة"><Input value={rest.city} onChange={(e) => setRest({ ...rest, city: e.target.value })} /></Field>
            <Field label="العنوان"><Input value={rest.address} onChange={(e) => setRest({ ...rest, address: e.target.value })} /></Field>
          </div>
          <Button className="mt-3" loading={busy === 'rest'} onClick={() => run('rest', async () => { await call('updateRestaurantInfo', rest); }, 'بيانات المطعم اتحفظت ✔')}>حفظ</Button>
        </Card>
      )}

      <Card title={<span className="inline-flex items-center gap-2"><ShieldCheck className="size-5 text-teal" />الأمان</span>} subtitle="أي تغيير هنا محتاج تأكيد هويتك الأول">
        <div className="mb-4 flex flex-wrap gap-2 text-xs">
          <Badge tone="teal"><Mail className="me-1 inline size-3" /><span dir="ltr">{u.email}</span></Badge>
          {hasGoogle(u) && <Badge>دخول بجوجل</Badge>}
          {hasPassword(u) && <Badge>دخول بالإيميل والباسورد</Badge>}
          {u.metadata?.lastSignInTime && <Badge>آخر دخول: {new Date(u.metadata?.lastSignInTime).toLocaleString('ar-EG')}</Badge>}
        </div>

        {hasPassword(u) && (
          <Field label="الباسورد الحالي (للتأكيد)">
            <Input dir="ltr" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
          </Field>
        )}
        {!hasPassword(u) && <p className="mb-2 text-xs text-muted">حسابك بجوجل — هيطلب منك تأكيد حساب جوجل قبل أي تغيير.</p>}

        <div className="mt-4 space-y-2">
          <p className="flex items-center gap-2 font-bold"><KeyRound className="size-4" />{hasPassword(u) ? 'تغيير الباسورد' : 'إضافة دخول بالإيميل والباسورد'}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input dir="ltr" type="password" placeholder="الباسورد الجديد" value={pass1} onChange={(e) => setPass1(e.target.value)} autoComplete="new-password" />
            <Input dir="ltr" type="password" placeholder="اكتبه تاني" value={pass2} onChange={(e) => setPass2(e.target.value)} autoComplete="new-password" />
          </div>
          {pass1 && (
            <div className="flex items-center gap-2 text-xs">
              <div className="flex gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 w-8 rounded-full ${i < st ? (st >= 3 ? 'bg-ok' : st === 2 ? 'bg-gold' : 'bg-crimson') : 'bg-line'}`} />)}</div>
              <span className="text-muted">{['ضعيف جدًا', 'ضعيف', 'متوسط', 'قوي', 'قوي جدًا'][st]}</span>
            </div>
          )}
          <Button size="sm" loading={busy === 'pass'} disabled={!pass1} onClick={() => runSec('pass', async () => {
            const bad = passwordProblem(pass1); if (bad) throw new Error(bad);
            if (pass1 !== pass2) throw new Error('الباسوردين مش زي بعض.');
            await reauth(u, current);
            if (hasPassword(u)) { await updatePassword(u, pass1); await call('noteSecurityEvent', { kind: 'password' }); }
            else { await linkWithCredential(u, EmailAuthProvider.credential(u.email ?? '', pass1)); await call('noteSecurityEvent', { kind: 'password_added' }); }
            setPass1(''); setPass2('');
            return hasPassword(u) ? 'الباسورد اتغير ✔' : 'تمام ✔ تقدر تدخل بالإيميل والباسورد كمان.';
          })}>{hasPassword(u) ? 'غيّر الباسورد' : 'ضيف باسورد'}</Button>
        </div>

        {role === 'gm' && <ExtraEmails myEmail={u.email ?? ''} />}

        <div className="mt-5 space-y-2">
          <p className="flex items-center gap-2 font-bold"><Mail className="size-4" />تغيير الإيميل</p>
          {owner ? <p className="text-xs text-muted">إيميل صاحب المنصة مربوط بلوحة التحكم ومينفعش يتغير من هنا.</p>
            : !hasPassword(u) ? <p className="text-xs text-muted">حسابك بجوجل، فالإيميل هو إيميل جوجل. عشان تنقل لإيميل تاني: ضيف باسورد الأول (فوق)، وبعدين ارجع غيّر الإيميل.</p>
            : (
              <>
                <Input dir="ltr" type="email" placeholder="الإيميل الجديد" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
                <Button size="sm" loading={busy === 'email'} disabled={!newEmail.trim()} onClick={() => runSec('email', async () => {
                  const em = newEmail.trim().toLowerCase();
                  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) throw new Error('الإيميل مكتوب غلط.');
                  if (em === u.email) throw new Error('ده نفس إيميلك الحالي.');
                  await reauth(u, current);
                  auth.languageCode = 'ar';
                  await verifyBeforeUpdateEmail(u, em, { url: window.location.origin });
                  await call('noteSecurityEvent', { kind: 'email_requested' });
                  setNewEmail('');
                  return `بعتنا لينك تأكيد على ${em}. الإيميل هيتغير أول ما تفتحه — وبعدها ادخل بالإيميل الجديد.`;
                })}>غيّر الإيميل</Button>
              </>
            )}
        </div>
        {secMsg && <div className="mt-3"><Alert tone={secMsg.tone}>{secMsg.text}</Alert></div>}

        <div className="mt-6 rounded-xl border border-line p-3">
          <p className="flex items-center gap-2 font-bold"><Smartphone className="size-4" />الأجهزة</p>
          <p className="mt-1 text-xs text-muted">لو حد تاني فتح حسابك أو نسيته مفتوح على موبايل تاني، اخرج من كل الأجهزة مرة واحدة.</p>
          <Button size="sm" variant="danger" className="mt-2" loading={busy === 'revoke'} onClick={() => {
            if (!confirm('هتخرج من كل الأجهزة (وده منهم). متأكد؟')) return;
            void run('revoke', async () => { await call('revokeMySessions'); await signOut(); });
          }}><LogOut className="size-4" />خروج من كل الأجهزة</Button>
        </div>
      </Card>
      <SupportCard />
    </div>
  );
}

/** GM: a second Google email that opens the same manager account (both work, both are main logins). */
function ExtraEmails({ myEmail }: { myEmail: string }) {
  const toast = useToast();
  const [data, setData] = useState<{ primary: string | null; extra: string[]; max: number } | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { call<{ primary: string | null; extra: string[]; max: number }>('getMyLoginEmails').then(setData).catch(() => setData({ primary: null, extra: [], max: 1 })); }, []);
  const act = async (k: string, em: string, remove?: boolean) => {
    setBusy(k);
    try {
      const r = await call<{ extra: string[] }>('setMyLoginEmail', { email: em, remove });
      setData((d) => (d ? { ...d, extra: r.extra } : d));
      if (!remove) setEmail('');
      toast('ok', remove ? 'الإيميل اتشال ✔' : 'اتضاف ✔ — ادخل بيه بجوجل من صفحة الدخول.');
    } catch (e) { toast('error', errorMessage(e)); } finally { setBusy(null); }
  };
  const all = data ? [...new Set([data.primary, ...data.extra].filter(Boolean) as string[])] : [];
  const full = !!data && data.extra.length >= data.max;
  return (
    <div className="mt-5 space-y-2 rounded-xl border border-line p-3">
      <p className="flex items-center gap-2 font-bold"><Mail className="size-4" />إيميلات الدخول</p>
      <p className="text-xs text-muted">تقدر تدخل حساب المدير بإيميلين. الاتنين أساسيين وبيفتحوا نفس الحساب.</p>
      {!data ? <p className="text-xs text-muted">جاري التحميل…</p> : (
        <ul className="space-y-1.5">
          {all.map((em) => (
            <li key={em} className="flex items-center justify-between gap-2 rounded-lg bg-canvas px-3 py-2 text-sm">
              <span dir="ltr" className="truncate">{em}</span>
              <span className="flex shrink-0 items-center gap-2">
                {em === myEmail && <Badge tone="teal">إنت داخل بيه</Badge>}
                {data.extra.includes(em) && em !== myEmail && (
                  <Button size="sm" variant="danger" loading={busy === em} onClick={() => { if (confirm(`تشيل ${em} من الدخول؟`)) void act(em, em, true); }}>شيل</Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {data && !full && (
        <div className="flex flex-wrap gap-2">
          <Input dir="ltr" type="email" className="min-w-0 flex-1" placeholder="إيميل جوجل التاني" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button size="sm" loading={busy === 'add'} disabled={!email.trim()} onClick={() => void act('add', email.trim().toLowerCase())}>ضيف</Button>
        </div>
      )}
    </div>
  );
}
