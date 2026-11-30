import { Alert, Card } from '@/components/ui';

export function SetupRequired() {
  return (
    <div className="min-h-dvh grid place-items-center p-4">
      <Card className="max-w-xl w-full">
        <img src="/logo.png" alt="صاحب السعادة" className="mx-auto mb-4 h-20 rounded-lg" />
        <h1 className="text-2xl font-bold text-center mb-3">إعداد Firebase مطلوب</h1>
        <Alert tone="warn" title="التطبيق غير متصل بأي مشروع Firebase">
          أنشئ ملف <code dir="ltr">.env.local</code> بقيم مشروع Firebase (انظر <code dir="ltr">.env.example</code> و <code dir="ltr">docs/SETUP.md</code>)، أو شغّل المحاكيات المحلية مع <code dir="ltr">VITE_USE_EMULATORS=true</code>.
        </Alert>
        <p className="mt-4 text-center text-xs text-muted">تحت تنفيذ / منيا</p>
      </Card>
    </div>
  );
}
