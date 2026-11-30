import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Clock, Send, CheckCircle2, XCircle } from 'lucide-react';
import { useDocData } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { usePrefs } from '@/lib/prefs';
import { Alert, Badge, Button, Card, Empty, Modal, Spinner, Textarea, cx, useToast } from '@/components/ui';
import { fmtPct } from '@/lib/format';
import { QUESTION_TYPES, type Answer } from '@shared/exam';
import type { ExamSessionDoc } from '@shared/types';

export default function TakeExam() {
  const { sessionId } = useParams();
  const { data: s, loading, error } = useDocData<ExamSessionDoc & { answers?: Record<string, Answer> }>(sessionId ? `examSessions/${sessionId}` : null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [dirty, setDirty] = useState(false);
  const [offset, setOffset] = useState(0);
  const [calibrated, setCalibrated] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();
  const { play } = usePrefs();
  const loaded = useRef(false);
  const live = s?.status === 'in_progress';

  useEffect(() => { if (s && !loaded.current) { setAnswers(s.answers ?? {}); loaded.current = true; } }, [s]);
  useEffect(() => { if (!live) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [live]);
  // Calibrate the countdown against the server clock (never trust the device clock).
  useEffect(() => {
    if (!live || calibrated || !sessionId || !s) return;
    call<{ remainingMs: number }>('saveExamAnswers', { sessionId, answers: {} })
      .then((r) => { setOffset(s.expiresAtMs - r.remainingMs - Date.now()); setCalibrated(true); })
      .catch(() => setCalibrated(true));
  }, [live, calibrated, sessionId, s]);

  const save = useCallback(async () => {
    if (!sessionId || !dirty) return;
    try { const r = await call<{ remainingMs: number }>('saveExamAnswers', { sessionId, answers }); setDirty(false); if (s) setOffset(s.expiresAtMs - r.remainingMs - Date.now()); }
    catch (e) { toast('error', errorMessage(e)); }
  }, [sessionId, answers, dirty, s, toast]);
  useEffect(() => { if (!live) return; const t = setInterval(save, 15000); return () => clearInterval(t); }, [live, save]);

  useEffect(() => {
    if (!live || !sessionId) return;
    const h = () => { if (document.visibilityState === 'hidden') call('logIntegrityEvent', { sessionId, type: 'tab_hidden' }).catch(() => undefined); };
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
  }, [live, sessionId]);

  const remaining = s ? Math.max(0, s.expiresAtMs - (now + offset)) : 0;
  const submit = useCallback(async () => {
    if (!sessionId) return;
    setSubmitting(true);
    try { const r = await call<{ percent: number }>('submitExam', { sessionId, answers }); play('done'); toast('ok', `تم التسليم. النتيجة: ${r.percent}%`); }
    catch (e) { toast('error', errorMessage(e)); }
    setSubmitting(false); setConfirm(false);
  }, [sessionId, answers, play, toast]);
  useEffect(() => { if (live && calibrated && remaining === 0 && !submitting) submit(); }, [live, calibrated, remaining, submitting, submit]);

  if (loading) return <Spinner />;
  if (error || !s) return <Empty title="الجلسة غير متاحة">{error}</Empty>;

  const setA = (qid: string, v: Answer) => { setAnswers((a) => ({ ...a, [qid]: v })); setDirty(true); };
  const answered = s.questions.filter((q) => answers[q.qid] !== undefined && answers[q.qid] !== null && answers[q.qid] !== '').length;
  const mm = Math.floor(remaining / 60000), ss = Math.floor((remaining % 60000) / 1000);

  if (!live) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <Card title={s.titleAr} actions={<Link to="/exams"><Button variant="secondary" size="sm">الاختبارات</Button></Link>}>
          <div className="flex flex-wrap items-center gap-4">
            <p className="text-5xl font-extrabold num">{fmtPct(s.result?.percent)}</p>
            <div className="space-y-1 text-sm">
              <p><span className="num">{s.result?.correctCount}</span> صحيح من <span className="num">{s.result?.total}</span></p>
              {s.result && s.result.pendingManual > 0 ? <Badge tone="gold">{s.result.pendingManual} سؤال بانتظار التصحيح اليدوي</Badge> : <Badge tone={s.result?.passed ? 'ok' : 'crimson'}>{s.result?.passed ? 'ناجح' : 'لم يحقق درجة النجاح'}</Badge>}
              {s.status === 'voided' && <Badge tone="crimson">ألغيت الجلسة بعد مراجعة بشرية</Badge>}
            </div>
          </div>
          {s.oralFollowUps?.length ? <p className="mt-3 text-sm text-muted">سيتم سؤالك شفهيًا عن {s.oralFollowUps.length} من إجاباتك للتأكد من الفهم.</p> : null}
        </Card>
        {s.review ? s.review.map((r, i) => {
          const q = s.questions.find((x) => x.qid === r.qid)!;
          const shown = typeof r.answer === 'number' && q.choices ? q.choices[r.answer] : typeof r.answer === 'boolean' ? (r.answer ? 'صح' : 'خطأ') : r.answer ?? '—';
          return (
            <Card key={r.qid}>
              <p className="font-semibold"><span className="num text-muted">{i + 1}.</span> {q.prompt}</p>
              <p className={cx('mt-2 text-sm flex items-center gap-1', r.correct ? 'text-ok' : r.correct === false ? 'text-crimson' : 'text-gold')}>{r.correct ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}إجابتك: {String(shown)}</p>
              {!r.correct && <p className="text-sm">الإجابة الصحيحة: <b>{r.correctText}</b></p>}
              <p className="mt-1 text-xs text-muted">{r.explanation} — المرجع: {r.reference}</p>
            </Card>
          );
        }) : <Alert tone="info">مراجعة الإجابات غير متاحة لهذا الاختبار.</Alert>}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="sticky top-16 z-20 -mx-3 mb-4 border-b border-line bg-canvas/95 px-3 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <div className="flex items-center justify-between gap-3">
          <div><p className="font-bold">{s.titleAr}</p><p className="text-xs text-muted">أجبت <span className="num">{answered}/{s.questions.length}</span>{dirty ? ' · غير محفوظ' : ' · محفوظ'}</p></div>
          <p className={cx('flex items-center gap-1 text-2xl font-extrabold num', remaining < 60000 ? 'text-crimson' : 'text-teal')}><Clock className="size-5" />{mm}:{String(ss).padStart(2, '0')}</p>
          <Button onClick={() => setConfirm(true)}><Send className="size-4" />تسليم</Button>
        </div>
      </div>
      <div className="space-y-4">
        {s.questions.map((q, i) => (
          <Card key={q.qid}>
            <div className="mb-2 flex gap-2"><Badge tone="neutral">{QUESTION_TYPES[q.type]}</Badge></div>
            <p className="font-semibold leading-7"><span className="num text-muted">{i + 1}.</span> {q.prompt}</p>
            {q.imageUrl && <img src={q.imageUrl} alt="" className="mt-2 max-h-64 rounded-lg" />}
            <div className="mt-3 space-y-2">
              {q.type === 'tf' ? [true, false].map((v) => (
                <label key={String(v)} className={cx('flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm', answers[q.qid] === v ? 'border-teal bg-teal-soft' : 'border-line')}>
                  <input type="radio" name={q.qid} checked={answers[q.qid] === v} onChange={() => setA(q.qid, v)} className="accent-[var(--teal)]" />{v ? 'صح' : 'خطأ'}
                </label>
              )) : q.type === 'short' || q.type === 'oral' ? (
                <Textarea value={(answers[q.qid] as string) ?? ''} onChange={(e) => setA(q.qid, e.target.value)} placeholder={q.type === 'oral' ? 'دوّن نقاط إجابتك — سيقيّمها المدير شفهيًا' : 'اكتب إجابتك'} />
              ) : q.choices?.map((c, ci) => (
                <label key={ci} className={cx('flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm', answers[q.qid] === ci ? 'border-teal bg-teal-soft' : 'border-line')}>
                  <input type="radio" name={q.qid} checked={answers[q.qid] === ci} onChange={() => setA(q.qid, ci)} className="accent-[var(--teal)]" />{c}
                </label>
              ))}
            </div>
          </Card>
        ))}
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="تأكيد التسليم" footer={<><Button variant="secondary" onClick={() => setConfirm(false)}>رجوع</Button><Button loading={submitting} onClick={submit}>تسليم نهائي</Button></>}>
        <p>أجبت على <b className="num">{answered}</b> من <b className="num">{s.questions.length}</b> سؤال. لا يمكن التعديل بعد التسليم.</p>
      </Modal>
    </div>
  );
}
