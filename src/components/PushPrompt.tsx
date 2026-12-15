import { useEffect, useState } from 'react';
import { BellRing, X, Share } from 'lucide-react';
import { enablePush, needsInstallForPush, pushPermission, syncPush } from '@/lib/push';
import { errorMessage, IS_DEMO } from '@/lib/firebase';
import { Button, useToast } from '@/components/ui';

const KEY = 'push-prompt-hidden-until';
const hiddenNow = () => { try { return Number(localStorage.getItem(KEY) ?? 0) > Date.now(); } catch { return false; } };

/** A clear bar until he turns phone notifications on: messages from the manager and reminders reach his phone, not only this site. */
export function PushPrompt() {
  const toast = useToast();
  const [perm, setPerm] = useState(pushPermission());
  const [hidden, setHidden] = useState(hiddenNow());
  const [busy, setBusy] = useState(false);
  useEffect(() => { syncPush(); }, []);
  if (IS_DEMO || hidden || perm === 'granted') return null;
  const ios = needsInstallForPush();
  if (perm === 'unsupported' && !ios) return null;
  const hide = () => { try { localStorage.setItem(KEY, String(Date.now() + 3 * 86400000)); } catch { /* private mode */ } setHidden(true); };
  return (
    <div className="no-print mb-4 flex items-start gap-3 rounded-2xl border border-gold/50 bg-gold-soft/60 p-3 text-sm">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold text-white"><BellRing className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="font-bold">{perm === 'denied' && !ios ? 'الإشعارات مقفولة عندك' : 'رسايل المدير والتذكيرات مش بتوصل موبايلك'}</p>
        {ios ? (
          <p className="mt-0.5 text-xs leading-5">على الآيفون: دوس <Share className="inline size-3.5" /> مشاركة ← <b>Add to Home Screen</b>، وافتح Brigenza من الأيقونة، وهتلاقي الزرار هنا.</p>
        ) : perm === 'denied' ? (
          <p className="mt-0.5 text-xs leading-5">افتح إعدادات الموقع من القفل 🔒 جنب العنوان، وخلّي «الإشعارات» مسموحة، وبعدين اعمل ريفريش.</p>
        ) : (
          <>
            <p className="mt-0.5 text-xs leading-5">فعّلها مرة واحدة وأي رسالة من المدير أو تذكير هيجيلك إشعار على الموبايل حتى لو الموقع مقفول.</p>
            <Button size="sm" className="mt-2" loading={busy} onClick={async () => {
              setBusy(true);
              try { await enablePush(); setPerm('granted'); toast('ok', 'تمام! الإشعارات هتوصل على موبايلك 🔔'); } catch (e) { toast('error', errorMessage(e)); setPerm(pushPermission()); }
              setBusy(false);
            }}><BellRing className="size-4" />فعّل الإشعارات</Button>
          </>
        )}
      </div>
      <button onClick={hide} aria-label="إخفاء" className="text-muted hover:text-ink"><X className="size-4" /></button>
    </div>
  );
}
