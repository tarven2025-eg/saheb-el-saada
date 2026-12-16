import { useCallback, useEffect, useState } from 'react';
import { Lightbulb, Send, ShieldCheck } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, PageHeader, Spinner, Textarea, cx, useToast } from '@/components/ui';
import { FEEDBACK_KINDS, FEEDBACK_MAX_CHARS, FEEDBACK_MIN_CHARS, FEEDBACK_STATUS, type FeedbackItem, type FeedbackKind } from '@shared/feedback';

const fmt = (ms: number) => new Date(ms).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' });

/** اقتراحاتك: anyone sends an idea or a problem straight to the IVRA team (the restaurant's managers don't see it). */
export default function Feedback() {
  const toast = useToast();
  const [kind, setKind] = useState<FeedbackKind>('feature');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<FeedbackItem[] | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => { call<{ items: FeedbackItem[] }>('myFeedback').then((r) => setItems(r.items)).catch((e) => setErr(errorMessage(e))); }, []);
  useEffect(load, [load]);

  const send = async () => {
    setBusy(true);
    try {
      const r = await call<{ left: number }>('sendFeedback', { kind, text, path: location.pathname });
      toast('ok', 'وصلت لفريق IVRA — شكرًا 🙏');
      setText('');
      if (r.left === 0) toast('info', 'دي آخر رسالة النهارده، تقدر تبعت تاني بكرة.');
      load();
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  };
  const n = text.trim().length;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="اقتراحاتك" subtitle="عندك فكرة أو حاجة مضايقاك في التطبيق؟ اكتبها هنا وهتوصل لفريق IVRA مباشرة." icon={<Lightbulb className="size-6" />} />

      <Card>
        <div className="mb-3 flex items-start gap-2 rounded-xl bg-teal-soft p-3 text-sm text-teal">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          <span>رسالتك بتروح لفريق IVRA بس. <b>مدير المطعم مش بيشوفها</b>، فاكتب براحتك.</span>
        </div>

        <p className="mb-2 text-sm font-semibold">نوع الرسالة</p>
        <div className="mb-4 grid gap-2 sm:grid-cols-3" role="radiogroup">
          {(Object.keys(FEEDBACK_KINDS) as FeedbackKind[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
              className={cx('rounded-xl border p-3 text-start transition-colors', kind === k ? 'border-teal bg-teal-soft' : 'border-line hover:bg-surface-2')}>
              <span className="block text-sm font-bold">{FEEDBACK_KINDS[k].ar}</span>
              <span className="block text-xs text-muted">{FEEDBACK_KINDS[k].hint}</span>
            </button>
          ))}
        </div>

        <Textarea rows={5} maxLength={FEEDBACK_MAX_CHARS} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={kind === 'bug' ? 'إيه اللي حصل؟ وفي أنهي صفحة؟' : kind === 'feature' ? 'نفسك التطبيق يعمل إيه؟ وهيفيدك في إيه؟' : 'اكتب اللي عايز تقوله…'} />
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-xs text-muted num">{n}/{FEEDBACK_MAX_CHARS}</span>
          <Button onClick={send} loading={busy} disabled={n < FEEDBACK_MIN_CHARS}><Send className="size-4" />ابعت</Button>
        </div>
      </Card>

      <Card className="mt-4" title="رسايلي" subtitle="هتلاقي هنا حالة كل رسالة ورد فريق IVRA عليها">
        {err ? <Alert tone="error">{err}</Alert> : !items ? <Spinner /> : !items.length ? (
          <p className="py-4 text-center text-sm text-muted">لسه مابعتش حاجة. أول اقتراح ممكن يبقى الميزة الجاية في التطبيق 💡</p>
        ) : (
          <ul className="space-y-3">
            {items.map((x) => (
              <li key={x.id} className="rounded-xl border border-line p-3">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge tone={FEEDBACK_STATUS[x.status].tone}>{FEEDBACK_STATUS[x.status].ar}</Badge>
                  <span className="text-xs text-muted">{FEEDBACK_KINDS[x.kind]?.ar} · {fmt(x.createdAtMs)}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm">{x.text}</p>
                {x.reply && <p className="mt-2 rounded-lg bg-surface-2 p-2 text-sm"><b>رد IVRA:</b> {x.reply}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
