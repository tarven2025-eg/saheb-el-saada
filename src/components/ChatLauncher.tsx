import { lazy, Suspense, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';

// The assistant (and its knowledge data) downloads only when someone opens it, so first load stays light.
const ChatPanel = lazy(() => import('./ChatWidget').then((m) => ({ default: m.ChatPanel })));

/** Opens the assistant from anywhere (the phone header has a button for it). */
export const openChat = () => window.dispatchEvent(new Event('open-chat'));

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  useEffect(() => { const h = () => setOpen(true); window.addEventListener('open-chat', h); return () => window.removeEventListener('open-chat', h); }, []);
  return (
    <div className="no-print">
      {open && (
        <Suspense fallback={null}>
          <ChatPanel onClose={() => setOpen(false)} className="fixed bottom-20 end-3 z-50 h-[min(70dvh,560px)] w-[min(94vw,380px)] overflow-hidden rounded-2xl border border-line shadow-2xl lg:bottom-5 lg:end-5" />
        </Suspense>
      )}
      {!open && (
        <button onClick={() => setOpen(true)} className="fixed bottom-20 end-4 z-40 hidden lg:flex items-center gap-2 rounded-full bg-teal px-4 py-3 font-bold text-white shadow-xl hover:brightness-110 lg:bottom-6 lg:end-6 dark:text-[#14171a]" aria-label="افتح المساعد">
          <MessageCircle className="size-5" /><span className="hidden sm:inline">اسأل المساعد</span>
        </button>
      )}
    </div>
  );
}
