import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { LogIn, Clock, ShieldOff, RefreshCw } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { call, db, errorMessage, IS_DEMO } from '@/lib/firebase';
import { Alert, Button, Card, Field, Input, useToast } from '@/components/ui';

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh grid place-items-center p-4 bg-canvas">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <img src="/logo.png" alt="صاحب السعادة – مسرح . مطعم" className="mx-auto h-24 rounded-xl shadow" />
          <h1 className="mt-4 text-3xl font-bold">نظام التدريب والأداء الذكي</h1>
          <p className="mt-1 text-sm text-muted">صاحب السعادة – مسرح ومطعم</p>
        </div>
        {children}
        <p className="mt-6 text-center text-xs text-muted">تحت تنفيذ / منيا</p>
      </div>
    </div>
  );
}

export function Login() {
  const { signIn, error } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <Shell>
      <Card>
        {IS_DEMO && <div className="mb-3"><Alert tone="info" title="نسخة تجريبية">دوس على الزرار وهتدخل علطول من غير حساب جوجل ولا كود — عشان تتفرج على الموقع بس.</Alert></div>}
        <p className="mb-4 text-sm text-muted">ادخل بحساب Google بتاعك. أول مرة بس هتكتب كودك في المطعم، وبعد كده هتدخل علطول وكل حاجة محفوظة.</p>
        {error && <div className="mb-3"><Alert tone="error">{error}</Alert></div>}
        <Button size="lg" className="w-full" loading={busy} onClick={async () => { setBusy(true); await signIn(); setBusy(false); }}>
          <LogIn className="size-5" /> الدخول بحساب Google
        </Button>
      </Card>
    </Shell>
  );
}

export function Pending() {
  const { user, signOut, refresh } = useAuth();
  const toast = useToast();
  const [req, setReq] = useState<{ status: string; reason?: string; match?: string; matchedName?: string } | null>(null);
  const [form, setForm] = useState({ employeeCode: '', fullName: user?.displayName ?? '', phone: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => (user ? onSnapshot(doc(db, 'accessRequests', user.uid), (s) => setReq(s.exists() ? (s.data() as { status: string }) : null), () => setReq(null)) : undefined), [user]);
  useEffect(() => { if (req?.status === 'approved') refresh(); }, [req?.status, refresh]);

  async function submit() {
    setBusy(true);
    try {
      const r = await call<{ linked?: boolean; matchedName?: string | null }>('requestAccess', form);
      if (r.linked) { toast('ok', `أهلًا ${r.matchedName ?? ''} 👋 اتعرّفنا عليك`); await refresh(); window.location.assign('/profile'); return; }
      toast('ok', 'تمام، طلبك وصل للمدير');
    }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }

  return (
    <Shell>
      <Card>
        <div className="mb-3 flex items-center gap-2 text-gold"><Clock className="size-5" /><p className="font-bold">أول مرة تدخل؟ عرّفنا بنفسك</p></div>
        <p className="text-sm text-muted mb-4">إنت داخل بحساب <b dir="ltr">{user?.email}</b>. اكتب كودك في المطعم واسمك <b>مرة واحدة بس</b>. لو مطابقين لكشف الموظفين هتدخل على ملفك علطول، وبعد كده هتدخل بحساب جوجل ده من غير كود.</p>
        {req?.status === 'pending' ? (
          <Alert tone={req.match === 'ok' ? 'ok' : 'info'} title="طلبك عند المدير">
            {req.match === 'ok' ? <>لقينا اسمك في كشف الموظفين ✔ — أول ما المدير يوافق هتدخل علطول.</> : req.match === 'conflict' ? <>الكود ده اتكتب من حساب تاني كمان، فالمدير هيتأكد بنفسه قبل ما يوافق. لو الكود بتاعك فعلًا كلّم المشرف.</> : <>الاسم اللي كتبته مختلف شوية عن الكشف، فالمدير هيراجعه بنفسه.</>}
          </Alert>
        ) : (
          <div className="space-y-3">
            {req?.status === 'rejected' && <Alert tone="error" title="الطلب اللي فات اترفض">{req.reason || 'كلّم الإدارة.'}</Alert>}
            <Field label="كودك في المطعم" hint="نفس الكود اللي في كشف الموظفين (اسأل المشرف لو مش عارفه)"><Input value={form.employeeCode} onChange={(e) => setForm({ ...form, employeeCode: e.target.value })} placeholder="مثال: 105" dir="ltr" inputMode="numeric" /></Field>
            <Field label="اسمك بالكامل"><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
            <Field label="رقم الموبايل (اختياري)"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} dir="ltr" inputMode="tel" /></Field>
            <Button className="w-full" loading={busy} onClick={submit} disabled={!form.employeeCode.trim() || !form.fullName.trim()}>ابعت للمدير</Button>
          </div>
        )}
        <div className="mt-4 flex justify-between">
          <Button variant="ghost" size="sm" onClick={refresh}><RefreshCw className="size-4" />تحديث الحالة</Button>
          <Button variant="ghost" size="sm" onClick={signOut}>تسجيل الخروج</Button>
        </div>
      </Card>
    </Shell>
  );
}

export function Suspended() {
  const { signOut } = useAuth();
  return (
    <Shell>
      <Card>
        <div className="flex items-center gap-2 text-crimson mb-2"><ShieldOff className="size-5" /><p className="font-bold">الحساب موقوف</p></div>
        <p className="text-sm text-muted">تم إيقاف هذا الحساب من الإدارة. تواصل مع مديرك المباشر.</p>
        <Button variant="secondary" className="mt-4 w-full" onClick={signOut}>تسجيل الخروج</Button>
      </Card>
    </Shell>
  );
}

export function AuthError() {
  const { error, refresh, signOut } = useAuth();
  return (
    <Shell>
      <Card>
        <Alert tone="error" title="تعذر التحقق من الحساب">{error}</Alert>
        <div className="mt-4 flex gap-2"><Button onClick={refresh} className="flex-1">إعادة المحاولة</Button><Button variant="secondary" onClick={signOut}>خروج</Button></div>
      </Card>
    </Shell>
  );
}
