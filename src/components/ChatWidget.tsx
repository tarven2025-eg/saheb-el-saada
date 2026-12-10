import { MicButton, SpeakButton } from '@/components/Voice';
import { speak, voiceAvailable } from '@/lib/voice';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { MessageCircle, Send, X, Sparkles, RotateCcw, Paperclip, FileSpreadsheet, Check, Ban, Loader2, Zap } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { call, db, errorMessage, tp } from '@/lib/firebase';
import { readRows } from '@/lib/sheetFile';
import { previewFileAction, runAiAction, undoAiAction, type ChatFile, type UndoInfo } from '@/lib/aiActions';
import { AI_ACTION_LABEL, AI_ACTION_SENSITIVE, sheetToText, type ActionState, type ProposedAction } from '@shared/aiActions';
import { staffAnswer, STAFF_SUGGESTIONS, type StaffHelperCtx, type StaffLink } from '@shared/staffHelper';
import { isWeak, type CardState } from '@shared/srs';
import { localDate, monthKey } from '@shared/dates';
import { missionWeek } from '@shared/mission';
import { cx } from './ui';

type TurnAction = ProposedAction & { state: ActionState; result?: string; undo?: UndoInfo | null; preview?: string[] };
/** `content` is what the assistant reads (may include an attached sheet); `text` is what the user typed. */
export interface ChatTurn { role: 'user' | 'assistant'; content: string; text?: string; file?: string; actions?: TurnAction[]; links?: StaffLink[] }
const KEY = 'saada.chat';
const load = (): ChatTurn[] => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? '[]'); } catch { return []; } };

const SUGGEST_MGR = ['وزّع الموظفين اللي من غير مشرف على المشرفين بالتساوي', 'وافق على طلبات الانضمام المطابقة للكشف', 'فكّر اللي متدربوش النهارده', 'لخّصلي الـKPI الشهر ده'];
const SUGGEST_SUP = ['مين في فريقي متأخر أو غايب الشهر ده؟', 'فكّر فريقي اللي متدربوش النهارده', 'ابعت لفريقي رسالة تشجيع'];
const STATE_AR: Record<ActionState, string> = { pending: 'مستني تأكيد', running: 'بيتنفذ', done: 'اتنفذ', failed: 'فشل', cancelled: 'اتلغى', undone: 'اتنفذ وبعدين اترجع' };

/** What the assistant reads back for each turn: executed / cancelled actions are noted so it doesn't repeat them. */
function forApi(t: ChatTurn) {
  if (t.role !== 'assistant' || !t.actions?.length) return { role: t.role, content: t.content };
  return { role: t.role, content: `${t.content}\n\n${t.actions.map((a) => `[${STATE_AR[a.state]}: ${a.summary}${a.result ? ` — ${a.result}` : ''}]`).join('\n')}` };
}

function ActionCard({ a, onRun, onCancel, onUndo }: { a: TurnAction; onRun: () => void; onCancel: () => void; onUndo: () => void }) {
  const danger = AI_ACTION_SENSITIVE.includes(a.kind);
  const [undoing, setUndoing] = useState(false);
  return (
    <div className={cx('mt-2 rounded-xl border bg-surface p-3 text-sm', a.state === 'done' ? 'border-ok/40' : a.state === 'failed' ? 'border-crimson/40' : danger ? 'border-crimson/30' : 'border-teal/30')}>
      <div className="flex items-start gap-2">
        <Zap className={cx('mt-0.5 size-4 shrink-0', danger ? 'text-crimson' : 'text-teal')} />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold text-muted">{AI_ACTION_LABEL[a.kind]}</p>
          <p className="font-semibold leading-6">{a.summary}</p>
          {a.details.length > 0 && <ul className="mt-1 space-y-0.5 text-xs leading-5 text-muted">{a.details.map((d, i) => <li key={i}>• {d}</li>)}</ul>}
          {a.preview && a.preview.length > 0 && a.state === 'pending' && <ul className="mt-1.5 space-y-0.5 rounded-lg bg-teal/5 p-2 text-xs leading-5">{a.preview.map((d, i) => <li key={i}>{d}</li>)}</ul>}
          {a.state === 'pending' && (
            <div className="mt-2 flex gap-2">
              <button onClick={onRun} className={cx('flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold text-white dark:text-[#14171a]', danger ? 'bg-crimson' : 'bg-teal')}><Check className="size-3.5" />نفّذ</button>
              <button onClick={onCancel} className="flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs"><Ban className="size-3.5" />إلغاء</button>
            </div>
          )}
          {a.state === 'running' && <p className="mt-2 flex items-center gap-1 text-xs text-muted"><Loader2 className="size-3.5 animate-spin" />بيتنفذ…</p>}
          {a.state === 'done' && <p className="mt-2 text-xs font-semibold text-ok">✓ {a.result}</p>}
          {a.state === 'done' && a.undo && <button disabled={undoing} onClick={() => { setUndoing(true); onUndo(); }} className="mt-1.5 flex items-center gap-1 rounded-lg border border-line px-3 py-1 text-xs disabled:opacity-50"><RotateCcw className="size-3.5" />{undoing ? 'بيرجع…' : 'تراجع'}</button>}
          {a.state === 'undone' && <p className="mt-2 text-xs font-semibold text-muted">↩ {a.result}</p>}
          {a.state === 'failed' && <p className="mt-2 text-xs font-semibold text-crimson">✗ {a.result}</p>}
          {a.state === 'cancelled' && <p className="mt-2 text-xs text-muted">اتلغى</p>}
        </div>
      </div>
    </div>
  );
}

/** Friendly in-app assistant (Gemini, server-side). Shared by the floating bubble and the /ai page.
 *  For managers and supervisors it can also prepare actions (cards with "نفّذ") and read an attached Excel. */
export function ChatPanel({ className, onClose }: { className?: string; onClose?: () => void }) {
  const { employee, can, restaurant } = useAuth();
  const mgmt = can('supervisor');
  const [turns, setTurns] = useState<ChatTurn[]>(load);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<ChatFile | null>(null);
  const [pendingFile, setPendingFile] = useState<ChatFile | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(turns.slice(-30))); } catch { /* ignore */ } end.current?.scrollIntoView({ block: 'end' }); }, [turns, busy]);

  async function attach(f: File | undefined) {
    if (!f) return;
    try {
      const rows = await readRows(f);
      setPendingFile({ name: f.name, rows });
    } catch (e) { setTurns((t) => [...t, { role: 'assistant', content: `⚠️ ${errorMessage(e)}` }]); }
    if (fileInput.current) fileInput.current.value = '';
  }

  /** The employee's own data for the free helper (read once, with the employee's own permissions). */
  const staffCtx = useRef<StaffHelperCtx | null>(null);
  async function loadStaffCtx(): Promise<StaffHelperCtx> {
    if (staffCtx.current) return staffCtx.current;
    const eid = employee?.id;
    const today = localDate(); const month = monthKey(today);
    const safe = async <T,>(f: () => Promise<T>, d: T) => { try { return await f(); } catch { return d; } };
    const [kpi, daily, drill, prog, ov, mission, pay] = await Promise.all([
      safe(async () => (eid ? (await getDoc(doc(db, tp('monthlyKPI'), `${eid}_${month}`))).data() : undefined), undefined),
      safe(async () => (eid ? (await getDoc(doc(db, tp('dailyStats'), `${eid}_${month}`))).data() : undefined), undefined),
      safe(async () => (eid ? (await getDoc(doc(db, tp('dailyDrills'), `${eid}_${today}`))).data() : undefined), undefined),
      safe(async () => (eid ? (await getDoc(doc(db, tp('trainingProgress'), eid))).data() : undefined), undefined),
      safe(async () => Object.fromEntries((await getDocs(collection(db, tp('menuOverrides')))).docs.map((d) => [d.id, d.data()])), {}),
      safe(async () => (eid ? (await getDoc(doc(db, tp('missions'), `${eid}_${missionWeek(today)}`))).data() : undefined), undefined),
      safe(async () => await call<{ enabled: boolean; hasRate?: boolean; total: number; kpiBonusEarned: number; kpiBonusMax: number; nextTier?: { atScore: number; gradeAr: string; extra: number } | null }>('myPay'), null),
    ]);
    const cards = ((prog?.cards ?? {}) as Record<string, CardState>);
    staffCtx.current = {
      firstName: first, positionId: employee?.positionId ?? null,
      kpi: kpi?.result ? { total: kpi.result.total, gradeAr: kpi.result.gradeAr, components: kpi.result.components ?? [] } : null,
      daily: daily ? { days: daily.days ?? 0, correct: daily.correct ?? 0, total: daily.total ?? 0 } : null,
      trainedToday: eid ? drill?.status === 'done' : null,
      weakItemIds: Object.entries(cards).filter(([, c]) => isWeak(c)).map(([id]) => id),
      overrides: ov as StaffHelperCtx['overrides'],
      missionBest: eid ? ((mission?.best as number | undefined) ?? null) : undefined,
      pay: pay && pay.enabled && pay.hasRate ? pay : null,
    };
    return staffCtx.current;
  }

  // spoken question (mic) or easy-reading mode → the answer is read aloud too
  const spokenAsk = useRef(false);
  const sayAnswer = (answer: string) => {
    const easy = (employee as { easyRead?: boolean } | null)?.easyRead === true;
    if (!(spokenAsk.current || easy)) return;
    spokenAsk.current = false;
    void voiceAvailable().then((on) => { if (on) speak(answer).catch(() => undefined); });
  };

  async function send(q = text) {
    const typed = q.trim();
    if ((!typed && !pendingFile) || busy) return;
    const att = pendingFile;
    const ask = typed || 'اقرا الملف ده وقولي فيه إيه وتقترح نعمل بيه إيه';
    const content = att ? `${ask}\n\n${sheetToText(att.name, att.rows)}` : ask;
    const next: ChatTurn[] = [...turns, { role: 'user', content, text: ask, file: att?.name }];
    const activeFile = att ?? file;
    if (att) { setFile(att); setPendingFile(null); }
    setTurns(next); setText(''); setBusy(true);
    if (!mgmt) {
      // Employees: free helper from the site's own data — no AI service, no cost.
      try {
        const r = staffAnswer(ask, await loadStaffCtx());
        await new Promise((res) => setTimeout(res, 350));
        setTurns([...next, { role: 'assistant', content: r.text, links: r.links }]);
        sayAnswer(r.text);
      } catch (e) { setTurns([...next, { role: 'assistant', content: `⚠️ ${errorMessage(e)}` }]); }
      setBusy(false);
      return;
    }
    try {
      const r = await call<{ answer: string; actions?: ProposedAction[] }>('aiAssistant', { messages: next.map(forApi), hasFile: !!activeFile });
      const acts: TurnAction[] = (r.actions ?? []).map((a) => ({ ...a, state: 'pending' as const }));
      setTurns([...next, { role: 'assistant', content: r.answer, actions: acts }]);
      sayAnswer(r.answer);
      // File actions: show the server's dry run on the card, so the user sees exactly what will be saved.
      const ti = next.length;
      for (const a of acts.filter((x) => x.kind === 'import_employees_from_file' || x.kind === 'upload_attendance_from_file')) {
        previewFileAction(a, activeFile).then((p) => patch(ti, a.id, { preview: p })).catch((e) => patch(ti, a.id, { preview: [`⚠️ ${errorMessage(e)}`] }));
      }
    } catch (e) {
      setTurns([...next, { role: 'assistant', content: `⚠️ ${errorMessage(e)}` }]);
    }
    setBusy(false);
  }

  function patch(ti: number, id: string, p: Partial<TurnAction>) {
    setTurns((all) => all.map((t, i) => (i !== ti ? t : { ...t, actions: t.actions?.map((a) => (a.id === id ? { ...a, ...p } : a)) })));
  }
  async function run(ti: number, a: TurnAction) {
    patch(ti, a.id, { state: 'running' });
    try { const r = await runAiAction(a, file); patch(ti, a.id, { state: 'done', result: r.result, undo: r.undo }); }
    catch (e) { patch(ti, a.id, { state: 'failed', result: errorMessage(e) }); }
  }
  async function undo(ti: number, a: TurnAction) {
    if (!a.undo) return;
    try { patch(ti, a.id, { state: 'undone', result: await undoAiAction(a.undo), undo: null }); }
    catch (e) { patch(ti, a.id, { result: `${a.result} — التراجع ماتمش: ${errorMessage(e)}` }); }
  }
  async function runAll(ti: number) {
    for (const a of turns[ti].actions?.filter((x) => x.state === 'pending') ?? []) await run(ti, a);
  }

  const first = employee?.fullName?.split(/\s|–/)[0] ?? '';
  const suggestions = can('manager') ? SUGGEST_MGR : mgmt ? SUGGEST_SUP : STAFF_SUGGESTIONS;

  return (
    <div className={cx('flex flex-col bg-surface', className)}>
      <div className="flex items-center gap-2 border-b border-line bg-teal px-4 py-3 text-white dark:text-[#14171a]">
        <Sparkles className="size-5" />
        <div className="flex-1 leading-tight"><p className="font-bold">مساعد {restaurant?.isSaada ? 'صاحب السعادة' : 'Servio'}</p><p className="text-xs opacity-90">{mgmt ? 'اسأله أو اطلب منه ينفّذ — بيجهزلك وإنت تأكد' : 'بيرد من المنيو والأكاديمية ونتيجتك'}</p></div>
        {turns.length > 0 && <button onClick={() => { setTurns([]); setFile(null); setPendingFile(null); }} className="rounded-lg p-1.5 hover:bg-white/15" aria-label="محادثة جديدة" title="محادثة جديدة"><RotateCcw className="size-4" /></button>}
        {onClose && <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/15" aria-label="إغلاق"><X className="size-5" /></button>}
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {turns.length === 0 && (
          <div className="space-y-3">
            <div className="max-w-[85%] rounded-2xl rounded-ss-sm bg-surface-2 px-4 py-3 text-sm leading-7">
              {mgmt
                ? <>أهلًا {first} 👋 أنا مساعدك. اسألني عن أي حاجة تخص {can('manager') ? 'الموظفين' : 'فريقك'}، أو قولي أعمل إيه وأنا أجهزه وإنت تدوس <b>نفّذ</b>. وتقدر ترفعلي ملف Excel 📎 (كشف موظفين أو حضور) وأنا أتصرف فيه.</>
                : <>أهلًا {first} 👋 أنا مساعدك هنا. اسألني عن أي صنف في المنيو، الخدمة، التعامل مع الضيوف، أو أي حاجة في الموقع.</>}
            </div>
            <div className="flex flex-wrap gap-2">{suggestions.map((s) => <button key={s} onClick={() => send(s)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-teal">{s}</button>)}</div>
          </div>
        )}
        {turns.map((t, i) => {
          const pending = t.actions?.filter((a) => a.state === 'pending').length ?? 0;
          return (
            <div key={i} className={cx('flex', t.role === 'user' ? 'justify-start' : 'justify-end')}>
              <div className={cx('max-w-[90%]', t.role === 'user' ? '' : 'w-full sm:w-auto')}>
                <div className={cx('whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-7', t.role === 'user' ? 'rounded-ss-sm bg-teal text-white dark:text-[#14171a]' : 'rounded-se-sm bg-surface-2')}>
                  {t.file && <span className="mb-1 flex items-center gap-1 text-xs font-bold opacity-90"><FileSpreadsheet className="size-3.5" />{t.file}</span>}
                  {t.text ?? t.content}
                </div>
                {t.role === 'assistant' && !t.content.startsWith('⚠️') && <div className="mt-1"><SpeakButton text={t.content} id={`chat-${i}`} /></div>}
                {t.links && t.links.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1.5">{t.links.map((l) => <Link key={l.to} to={l.to} onClick={onClose} className="rounded-full border border-teal/40 bg-teal/5 px-3 py-1 text-xs font-semibold text-teal hover:bg-teal/10">{l.label} ←</Link>)}</div>}
                {t.actions?.map((a) => <ActionCard key={a.id} a={a} onRun={() => run(i, a)} onCancel={() => patch(i, a.id, { state: 'cancelled' })} onUndo={() => undo(i, a)} />)}
                {pending > 1 && <button onClick={() => runAll(i)} className="mt-2 w-full rounded-xl bg-teal py-2 text-xs font-bold text-white dark:text-[#14171a]">نفّذ الكل ({pending})</button>}
              </div>
            </div>
          );
        })}
        {busy && <div className="flex justify-end"><div className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">بيكتب<span className="animate-pulse">…</span></div></div>}
        <div ref={end} />
      </div>
      {pendingFile && (
        <div className="mx-3 mb-1 flex items-center gap-2 rounded-xl border border-teal/40 bg-teal/5 px-3 py-2 text-xs">
          <FileSpreadsheet className="size-4 text-teal" /><span className="flex-1 truncate font-semibold">{pendingFile.name} — {pendingFile.rows.length} صف</span>
          <button onClick={() => setPendingFile(null)} aria-label="شيل الملف"><X className="size-4" /></button>
        </div>
      )}
      <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
        {mgmt && (
          <>
            <input ref={fileInput} type="file" accept=".xlsx,.csv,.txt" className="hidden" onChange={(e) => attach(e.target.files?.[0])} />
            <button type="button" onClick={() => fileInput.current?.click()} className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-muted hover:border-teal hover:text-teal" aria-label="إرفاق ملف Excel" title="إرفاق ملف Excel"><Paperclip className="size-5" /></button>
          </>
        )}
        <MicButton disabled={busy} onText={(t) => { spokenAsk.current = true; void send(t); }} />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={mgmt ? 'اسأل أو اطلب حاجة تتعمل…' : 'اكتب سؤالك…'} aria-label="رسالتك" className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-canvas px-3 text-sm focus:border-teal focus:outline-none" />
        <button type="submit" disabled={busy || (!text.trim() && !pendingFile)} className="grid size-11 shrink-0 place-items-center rounded-xl bg-teal text-white disabled:opacity-50 dark:text-[#14171a]" aria-label="إرسال"><Send className="size-5" /></button>
      </form>
    </div>
  );
}

/** Opens the assistant from anywhere (the phone header has a button for it). */
export const openChat = () => window.dispatchEvent(new Event('open-chat'));

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  useEffect(() => { const h = () => setOpen(true); window.addEventListener('open-chat', h); return () => window.removeEventListener('open-chat', h); }, []);
  return (
    <div className="no-print">
      {open && <ChatPanel onClose={() => setOpen(false)} className="fixed bottom-20 end-3 z-50 h-[min(70dvh,560px)] w-[min(94vw,380px)] overflow-hidden rounded-2xl border border-line shadow-2xl lg:bottom-5 lg:end-5" />}
      {!open && (
        <button onClick={() => setOpen(true)} className="fixed bottom-20 end-4 z-40 hidden lg:flex items-center gap-2 rounded-full bg-teal px-4 py-3 font-bold text-white shadow-xl hover:brightness-110 lg:bottom-6 lg:end-6 dark:text-[#14171a]" aria-label="افتح المساعد">
          <MessageCircle className="size-5" /><span className="hidden sm:inline">اسأل المساعد</span>
        </button>
      )}
    </div>
  );
}
