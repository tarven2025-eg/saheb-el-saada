import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, X, Sparkles, RotateCcw } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { call, errorMessage } from '@/lib/firebase';
import { cx } from './ui';

export interface ChatTurn { role: 'user' | 'assistant'; content: string }
const KEY = 'saada.chat';
const load = (): ChatTurn[] => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? '[]'); } catch { return []; } };

const SUGGEST_STAFF = ['إيه الأصناف اللي لازم أسأل الضيف فيها عن اختيار؟', 'إيه الفرق بين عصير المانجو والسموزي؟', 'اشرحلي منهج LAST'];
const SUGGEST_MGR = ['مين محتاج تدريب زيادة على المنيو؟', 'اقترح خطة تدريب للأسبوع ده', 'لخّصلي الحضور الشهر ده'];

/** Friendly in-app assistant (Claude, server-side). Shared by the floating bubble and the /ai page. */
export function ChatPanel({ className, onClose }: { className?: string; onClose?: () => void }) {
  const { employee, can } = useAuth();
  const [turns, setTurns] = useState<ChatTurn[]>(load);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(turns.slice(-30))); } catch { /* ignore */ } end.current?.scrollIntoView({ block: 'end' }); }, [turns, busy]);

  async function send(q = text) {
    const content = q.trim();
    if (!content || busy) return;
    const next: ChatTurn[] = [...turns, { role: 'user', content }];
    setTurns(next); setText(''); setBusy(true);
    try {
      const r = await call<{ answer: string }>('aiAssistant', { messages: next });
      setTurns([...next, { role: 'assistant', content: r.answer }]);
    } catch (e) {
      setTurns([...next, { role: 'assistant', content: `⚠️ ${errorMessage(e)}` }]);
    }
    setBusy(false);
  }
  const first = employee?.fullName?.split(/\s|–/)[0] ?? '';

  return (
    <div className={cx('flex flex-col bg-surface', className)}>
      <div className="flex items-center gap-2 border-b border-line bg-teal px-4 py-3 text-white dark:text-[#0f1716]">
        <Sparkles className="size-5" />
        <div className="flex-1 leading-tight"><p className="font-bold">مساعد صاحب السعادة</p><p className="text-xs opacity-90">بيرد من بيانات المطعم الرسمية</p></div>
        {turns.length > 0 && <button onClick={() => setTurns([])} className="rounded-lg p-1.5 hover:bg-white/15" aria-label="محادثة جديدة" title="محادثة جديدة"><RotateCcw className="size-4" /></button>}
        {onClose && <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/15" aria-label="إغلاق"><X className="size-5" /></button>}
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {turns.length === 0 && (
          <div className="space-y-3">
            <div className="max-w-[85%] rounded-2xl rounded-ss-sm bg-surface-2 px-4 py-3 text-sm leading-7">أهلًا {first} 👋 أنا مساعدك هنا. اسألني عن أي صنف في المنيو، الخدمة، التعامل مع الضيوف، أو أي حاجة في الموقع.</div>
            <div className="flex flex-wrap gap-2">{(can('manager') ? SUGGEST_MGR : SUGGEST_STAFF).map((s) => <button key={s} onClick={() => send(s)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-teal">{s}</button>)}</div>
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} className={cx('flex', t.role === 'user' ? 'justify-start' : 'justify-end')}>
            <div className={cx('max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-7', t.role === 'user' ? 'rounded-ss-sm bg-teal text-white dark:text-[#0f1716]' : 'rounded-se-sm bg-surface-2')}>{t.content}</div>
          </div>
        ))}
        {busy && <div className="flex justify-end"><div className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">بيكتب<span className="animate-pulse">…</span></div></div>}
        <div ref={end} />
      </div>
      <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="اكتب سؤالك…" aria-label="رسالتك" className="h-11 flex-1 rounded-xl border border-line bg-canvas px-3 text-sm focus:border-teal focus:outline-none" />
        <button type="submit" disabled={busy || !text.trim()} className="grid size-11 place-items-center rounded-xl bg-teal text-white disabled:opacity-50 dark:text-[#0f1716]" aria-label="إرسال"><Send className="size-5" /></button>
      </form>
    </div>
  );
}

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  return (
    <div className="no-print">
      {open && <ChatPanel onClose={() => setOpen(false)} className="fixed bottom-20 end-3 z-50 h-[min(70dvh,560px)] w-[min(94vw,380px)] overflow-hidden rounded-2xl border border-line shadow-2xl lg:bottom-5 lg:end-5" />}
      {!open && (
        <button onClick={() => setOpen(true)} className="fixed bottom-20 end-4 z-40 flex items-center gap-2 rounded-full bg-teal px-4 py-3 font-bold text-white shadow-xl hover:brightness-110 lg:bottom-6 lg:end-6 dark:text-[#0f1716]" aria-label="افتح المساعد">
          <MessageCircle className="size-5" /><span className="hidden sm:inline">اسأل المساعد</span>
        </button>
      )}
    </div>
  );
}
