import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { LogIn, Clock, ShieldOff, RefreshCw } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { call, db, errorMessage } from '@/lib/firebase';
import { Alert, Button, Card, Field, Input, Select, Textarea, useToast } from '@/components/ui';
import { POSITIONS, DEPARTMENTS } from '@shared/roles';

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
        <p className="mb-4 text-sm text-muted">سجّل الدخول بحساب Google المسجّل لدى الإدارة. لا يتم منح أي صلاحية إلا بدعوة أو بموافقة المدير.</p>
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
  const [req, setReq] = useState<{ status: string; reason?: string } | null>(null);
  const [form, setForm] = useState({ branchCode: '', fullName: user?.displayName ?? '', positionId: 'waiter', phone: '', note: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => (user ? onSnapshot(doc(db, 'accessRequests', user.uid), (s) => setReq(s.exists() ? (s.data() as { status: string }) : null), () => setReq(null)) : undefined), [user]);
  useEffect(() => { if (req?.status === 'approved') refresh(); }, [req?.status, refresh]);

  async function submit() {
    setBusy(true);
    try { await call('requestAccess', form); toast('ok', 'تم إرسال طلب الانضمام للإدارة'); }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }

  return (
    <Shell>
      <Card>
        <div className="mb-3 flex items-center gap-2 text-gold"><Clock className="size-5" /><p className="font-bold">حسابك بانتظار التفعيل</p></div>
        <p className="text-sm text-muted mb-4">تم التحقق من بريدك <b dir="ltr">{user?.email}</b>. إذا أرسلت لك الإدارة دعوة على هذا البريد ستُفعَّل تلقائيًا. وإلا قدّم طلب انضمام بكود الفرع وسيراجعه المدير.</p>
        {req?.status === 'pending' ? (
          <Alert tone="info" title="طلبك قيد المراجعة">سيتم إشعارك عند موافقة المدير.</Alert>
        ) : (
          <div className="space-y-3">
            {req?.status === 'rejected' && <Alert tone="error" title="تم رفض الطلب السابق">{req.reason || 'تواصل مع الإدارة.'}</Alert>}
            <Field label="كود الفرع"><Input value={form.branchCode} onChange={(e) => setForm({ ...form, branchCode: e.target.value })} placeholder="مثال: SAADA2026" dir="ltr" /></Field>
            <Field label="الاسم بالكامل"><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></Field>
            <Field label="الوظيفة">
              <Select value={form.positionId} onChange={(e) => setForm({ ...form, positionId: e.target.value })}>
                {Object.entries(DEPARTMENTS).map(([d, dl]) => (
                  <optgroup key={d} label={dl.ar}>{POSITIONS.filter((p) => p.department === d && p.id !== 'general_manager').map((p) => <option key={p.id} value={p.id}>{p.titleAr}</option>)}</optgroup>
                ))}
              </Select>
            </Field>
            <Field label="رقم الهاتف (اختياري)"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} dir="ltr" /></Field>
            <Field label="ملاحظة للمدير (اختياري)"><Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
            <Button className="w-full" loading={busy} onClick={submit} disabled={!form.branchCode || !form.fullName}>إرسال طلب الانضمام</Button>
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
