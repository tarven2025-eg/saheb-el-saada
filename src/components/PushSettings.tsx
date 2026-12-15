import { useState } from 'react';
import { BellRing, Send, Share } from 'lucide-react';
import { enablePush, needsInstallForPush, pushPermission } from '@/lib/push';
import { call, errorMessage } from '@/lib/firebase';
import { Badge, Button, Card, useToast } from '@/components/ui';

/** Always-findable place to turn phone notifications on and send yourself a test. */
export function PushSettings() {
  const toast = useToast();
  const [perm, setPerm] = useState(pushPermission());
  const [busy, setBusy] = useState<'on' | 'test' | null>(null);
  const ios = needsInstallForPush();
  const on = perm === 'granted';
  return (
    <Card title={<span className="inline-flex items-center gap-2"><BellRing className="size-5 text-gold" />الإشعارات على الموبايل</span>}
      subtitle="رسايل المدير والتذكيرات توصلك إشعار حتى لو الموقع مقفول"
      actions={<Badge tone={on ? 'ok' : 'crimson'}>{on ? 'مفعّلة' : 'مش مفعّلة'}</Badge>}>
      {ios && !on ? (
        <p className="text-sm leading-6">على الآيفون: دوس <Share className="inline size-4" /> مشاركة ← <b>Add to Home Screen</b>، وافتح Brigenza من الأيقونة اللي على الشاشة، وارجع هنا فعّلها.</p>
      ) : perm === 'denied' ? (
        <p className="text-sm leading-6">الإشعارات مقفولة من المتصفح. دوس على القفل 🔒 جنب عنوان الموقع ← الإشعارات ← سماح، وبعدين اعمل ريفريش.</p>
      ) : perm === 'unsupported' ? (
        <p className="text-sm leading-6">المتصفح ده مش بيدعم الإشعارات. افتح الموقع من Chrome.</p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {!on && !ios && perm !== 'denied' && perm !== 'unsupported' && (
          <Button loading={busy === 'on'} onClick={async () => { setBusy('on'); try { await enablePush(); setPerm('granted'); toast('ok', 'تمام! الإشعارات اتفعّلت 🔔'); } catch (e) { toast('error', errorMessage(e)); setPerm(pushPermission()); } setBusy(null); }}>
            <BellRing className="size-4" />فعّل الإشعارات
          </Button>
        )}
        {on && (
          <>
            <Button variant="secondary" loading={busy === 'on'} onClick={async () => { setBusy('on'); try { await enablePush(); toast('ok', 'الموبايل ده متسجل ✔'); } catch (e) { toast('error', errorMessage(e)); } setBusy(null); }}>سجّل الموبايل ده تاني</Button>
            <Button loading={busy === 'test'} onClick={async () => { setBusy('test'); try { const r = await call<{ pushed: number }>('sendTestPush', {}); toast(r.pushed ? 'ok' : 'error', r.pushed ? 'اتبعت — بص على إشعارات موبايلك' : 'موبايلك مش متسجل، دوس «سجّل الموبايل ده تاني»'); } catch (e) { toast('error', errorMessage(e)); } setBusy(null); }}>
              <Send className="size-4" />ابعتلي إشعار تجربة
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
