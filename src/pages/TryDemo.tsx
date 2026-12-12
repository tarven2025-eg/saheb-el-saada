import { useEffect, useState } from 'react';
import { Spinner, Alert } from '@/components/ui';
import { liveDemoSignIn } from '@/lib/liveDemo';
import { errorMessage } from '@/lib/firebase';

/** /try or /try/<position>: opens the live demo restaurant signed in as that position. */
export default function TryDemo() {
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const key = location.pathname.split('/')[2] || 'gm';
    liveDemoSignIn(key).then(() => location.replace('/')).catch((e) => setErr(errorMessage(e)));
  }, []);
  return <div className="min-h-dvh grid place-items-center p-6">{err ? <Alert tone="error">{err}</Alert> : <Spinner label="بنفتحلك النسخة التجريبية…" />}</div>;
}
