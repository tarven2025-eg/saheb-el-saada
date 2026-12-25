import { useState } from 'react';
import { LogIn, Mail, KeyRound, UserRound, ChevronLeft } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { readLastLogin, forgetLastLogin } from '@/lib/lastLogin';
import { AuthDialog, GoogleG, type AuthMode } from '@/components/AuthDialog';
import { Alert, Button, Input } from '@/components/ui';
import { BrandLogo } from '@/components/BrandLogo';
import { SupportCard } from '@/components/SupportCard';
import { LogoImg } from '@/lib/brand';

const isSaadaHost = () => /saheb-el-saada|sahebelsaada/i.test(location.hostname);

/** Short, clear sign-in screen. Remembers the last account on this phone → one tap next time. */
export function SignIn({ onAbout }: { onAbout?: () => void }) {
  const { signIn, emailSignIn, error } = useAuth();
  const [last, setLast] = useState(readLastLogin);
  const [email, setEmail] = useState(last?.method === 'password' ? last.email : '');
  const [pass, setPass] = useState('');
  const [showEmail, setShowEmail] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [dialog, setDialog] = useState<AuthMode | 'reset' | null>(null);

  const run = async (k: string, fn: () => Promise<void>) => {
    setErr(null); setBusy(k);
    try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const google = () => run('google', signIn);
  const withPass = () => run('email', async () => {
    if (!email.trim() || !pass) throw new Error('اكتب الإيميل والباسورد.');
    await emailSignIn(email, pass);
  });
  const notMe = () => { forgetLastLogin(); setLast(null); setEmail(''); setPass(''); };
  const saada = isSaadaHost() || last?.restaurantId === 'saada';

  const passForm = (
    <form className="space-y-2.5" onSubmit={(e) => { e.preventDefault(); void withPass(); }}>
      {!(last?.method === 'password') && (
        <div className="relative"><Mail className="pointer-events-none absolute start-3 top-3 size-5 text-muted" />
          <Input className="h-12 ps-10 text-base" dir="ltr" type="email" placeholder="الإيميل" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></div>
      )}
      <div className="relative"><KeyRound className="pointer-events-none absolute start-3 top-3 size-5 text-muted" />
        <Input className="h-12 ps-10 text-base" dir="ltr" type="password" placeholder="الباسورد" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" autoFocus={last?.method === 'password'} /></div>
      <Button type="submit" size="lg" className="w-full" loading={busy === 'email'}><LogIn className="size-5" /> ادخل</Button>
      <button type="button" className="w-full text-center text-xs text-muted underline" onClick={() => setDialog('reset')}>نسيت الباسورد؟</button>
    </form>
  );

  return (
    <div className="relative grid min-h-dvh place-items-center bg-canvas px-4 py-8">
      <div className="ambient" aria-hidden />
      <div className="relative w-full max-w-sm">
        <div className="text-center">
          {last?.logo ? <LogoImg logo={last.logo} tone={last.logoTone} name={last.restaurant ?? ''} className="mx-auto h-20 w-auto max-w-[240px]" /> : saada
            ? <img src="/brand/saada-logo.webp" alt="صاحب السعادة" className="mx-auto h-20 w-auto" />
            : <BrandLogo className="mx-auto h-16" />}
          <h1 className="mt-4 text-2xl font-black">{last ? `أهلاً تاني يا ${last.name.split(/\s+/)[0]} 👋` : 'أهلاً بيك 👋'}</h1>
          <p className="mt-1 text-sm text-muted">{last ? 'دوس ادخل وكمّل من مكانك' : 'ادخل بحسابك وابدأ علطول'}</p>
        </div>

        <div className="glass mt-6 rounded-3xl p-5">
          {(err || error) && <div className="mb-3"><Alert tone="error">{err || error}</Alert></div>}

          {last ? (
            <>
              <div className="mb-4 flex items-center gap-3 rounded-2xl bg-surface-2/70 p-3">
                {last.photo ? <img src={last.photo} alt="" className="size-12 rounded-full" referrerPolicy="no-referrer" />
                  : <span className="grid size-12 place-items-center rounded-full bg-teal-soft text-teal"><UserRound className="size-6" /></span>}
                <div className="min-w-0 flex-1 text-start">
                  <p className="truncate font-bold">{last.name}</p>
                  <p className="truncate text-xs text-muted" dir="ltr">{last.email}</p>
                  {last.restaurant && <p className="truncate text-xs text-muted">{last.restaurant}</p>}
                </div>
              </div>
              {last.method === 'google'
                ? <Button size="lg" className="w-full" loading={busy === 'google'} onClick={google}><GoogleG /> ادخل كـ {last.name.split(/\s+/)[0]}</Button>
                : passForm}
              <button type="button" onClick={notMe} className="mt-4 w-full text-center text-sm font-semibold text-teal">مش أنت؟ ادخل بحساب تاني</button>
            </>
          ) : (
            <>
              <Button size="lg" variant="secondary" className="w-full" loading={busy === 'google'} onClick={google}><GoogleG /> ادخل بحساب Google</Button>
              {!showEmail ? (
                <button type="button" onClick={() => setShowEmail(true)} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line font-semibold hover:border-teal"><Mail className="size-5" /> ادخل بالإيميل والباسورد</button>
              ) : <div className="mt-3">{passForm}</div>}
              <div className="my-4 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />أول مرة؟<span className="h-px flex-1 bg-line" /></div>
              <Button variant="ghost" className="w-full" onClick={() => setDialog('signup')}>اعمل حساب جديد</Button>
              <p className="mt-2 text-center text-xs text-muted">بعد الحساب هتكتب كود المطعم وكودك — مرة واحدة بس.</p>
            </>
          )}
        </div>

        <p className="mt-4 text-center text-xs text-muted">هتفضل داخل على الموبايل ده لحد ما تعمل خروج بنفسك.</p>
        {onAbout && !saada && (
          <button type="button" onClick={onAbout} className="mx-auto mt-3 flex items-center gap-1 text-xs font-semibold text-muted hover:text-teal">صاحب مطعم؟ اعرف IVRA بيعمل إيه <ChevronLeft className="size-3" /></button>
        )}
        <SupportCard compact className="mt-5" />
      </div>
      {dialog && <AuthDialog open initial={dialog === 'reset' ? 'signin' : dialog} startReset={dialog === 'reset'} defaultEmail={email} onClose={() => setDialog(null)} />}
    </div>
  );
}
