import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { where, documentId } from 'firebase/firestore';
import { ListChecks, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { fetchAll, useCollection, useDocData } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Empty, Field, Input, PageHeader, Select, Spinner, Table, Textarea, useToast } from '@/components/ui';
import { fmtDateTime, fmtPct } from '@/lib/format';
import { EXAM_KINDS, type Question, type GradedItem } from '@shared/exam';
import type { ExamSessionDoc } from '@shared/types';

type Sess = ExamSessionDoc & { employeeName?: string; graded?: GradedItem[]; humanReviewNotes?: { by: string; at: string; note: string }[]; answers?: Record<string, unknown> };

function needsAttention(s: Sess) {
  return s.status === 'submitted' || s.needsHumanReview || (s.oralFollowUps ?? []).some((o) => o.outcome === null);
}

function Detail({ id }: { id: string }) {
  const { can } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const { data: s, loading } = useDocData<Sess>(`examSessions/${id}`);
  const [bank, setBank] = useState<Record<string, Question>>({});
  const [manual, setManual] = useState<Record<string, boolean>>({});
  const [oral, setOral] = useState<Record<string, { outcome: 'confirmed' | 'not_confirmed'; notes: string }>>({});
  const [note, setNote] = useState('');
  const [voidReason, setVoidReason] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!s || !can('manager') || !s.questions.length) return;
    const ids = s.questions.map((q) => q.qid);
    (async () => {
      const out: Record<string, Question> = {};
      for (let i = 0; i < ids.length; i += 30) (await fetchAll<Question>('questionBank', [where(documentId(), 'in', ids.slice(i, i + 30))])).forEach((q) => { out[q.id] = q; });
      setBank(out);
    })().catch(() => undefined);
  }, [s, can]);
  if (loading) return <Spinner />;
  if (!s) return <Empty title="الجلسة غير موجودة" />;

  async function saveReview(clearFlag = false) {
    setBusy(true);
    try {
      await call('reviewExamSession', {
        sessionId: id, manualGrades: Object.entries(manual).map(([qid, correct]) => ({ qid, correct })),
        oral: Object.entries(oral).map(([qid, o]) => ({ qid, ...o })), humanReviewNote: note || undefined, clearFlag,
      });
      toast('ok', 'تم حفظ المراجعة'); setManual({}); setOral({}); setNote('');
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  async function voidIt() {
    setBusy(true);
    try { await call('voidExamSession', { sessionId: id, reason: voidReason }); toast('ok', 'تم إلغاء الجلسة'); nav('/exams/review'); }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  const answerText = (qid: string) => {
    const q = s.questions.find((x) => x.qid === qid)!;
    const a = (s.answers ?? {})[qid];
    if (a === undefined || a === null || a === '') return '— لم يُجب —';
    if (typeof a === 'number' && q.choices) return q.choices[a];
    if (typeof a === 'boolean') return a ? 'صح' : 'خطأ';
    return String(a);
  };
  const correctText = (qid: string) => {
    const r = s.review?.find((x) => x.qid === qid);
    if (r) return r.correctText;
    const q = bank[qid];
    if (!q) return null;
    if (typeof q.correct === 'number' && q.choices) return q.choices[q.correct];
    if (typeof q.correct === 'boolean') return q.correct ? 'صح' : 'خطأ';
    return Array.isArray(q.correct) ? q.correct.join(' / ') : String(q.correct ?? '');
  };

  return (
    <div className="space-y-4">
      <Card title={`${s.titleAr} — ${s.employeeName ?? ''}`} subtitle={`${EXAM_KINDS[s.kind]} · المحاولة ${s.attemptNo} · ${fmtDateTime(s.submittedAt)}`} actions={<Link to="/exams/review"><Button size="sm" variant="secondary">القائمة</Button></Link>}>
        <div className="flex flex-wrap gap-2 items-center">
          <p className="text-3xl font-extrabold num">{fmtPct(s.result?.percent)}</p>
          {s.result?.pendingManual ? <Badge tone="gold">{s.result.pendingManual} بانتظار التصحيح اليدوي</Badge> : null}
          {s.needsHumanReview && <Badge tone="crimson"><ShieldAlert className="size-3" />يحتاج مراجعة بشرية</Badge>}
        </div>
        {(s.integrityEvents?.length ?? 0) > 0 && <div className="mt-3"><Alert tone="warn" title="إشارات المتصفح (ليست دليل غش)">تم تسجيل {s.integrityEvents!.length} حدث مغادرة للتبويب أثناء الاختبار. هذه مؤشرات للمراجعة فقط — اسأل الموظف واستخدم الأسئلة الشفهية قبل أي قرار.</Alert></div>}
        {s.humanReviewNotes?.map((n) => <p key={n.at} className="mt-2 text-sm text-muted">📝 {n.by}: {n.note}</p>)}
      </Card>

      {s.questions.map((q, i) => {
        const g = s.graded?.find((x) => x.qid === q.qid);
        const oralItem = s.oralFollowUps?.find((o) => o.qid === q.qid);
        return (
          <Card key={q.qid}>
            <p className="font-semibold"><span className="num text-muted">{i + 1}.</span> {q.prompt}</p>
            <p className="mt-2 text-sm">إجابة الموظف: <b>{answerText(q.qid)}</b> {g && (g.correct === null ? <Badge tone="gold">يدوي</Badge> : g.correct ? <Badge tone="ok">صحيح</Badge> : <Badge tone="crimson">خطأ</Badge>)}</p>
            {correctText(q.qid) && <p className="text-sm text-muted">المرجع/الإجابة المعتمدة: {correctText(q.qid)}</p>}
            {can('manager') && g && (g.correct === null || q.type === 'short') && (
              <div className="mt-2 flex gap-2"><span className="text-sm">تصحيح يدوي:</span>
                <Button size="sm" variant={manual[q.qid] === true ? 'primary' : 'secondary'} onClick={() => setManual({ ...manual, [q.qid]: true })}>صحيح</Button>
                <Button size="sm" variant={manual[q.qid] === false ? 'danger' : 'secondary'} onClick={() => setManual({ ...manual, [q.qid]: false })}>خطأ</Button></div>
            )}
            {oralItem && (
              <div className="mt-3 rounded-xl bg-gold-soft p-3 text-sm">
                <p className="font-bold">سؤال متابعة شفهي: اطلب من الموظف شرح سبب إجابته.</p>
                {oralItem.outcome ? <p>النتيجة: {oralItem.outcome === 'confirmed' ? 'أكد الفهم' : 'لم يؤكد الفهم'} {oralItem.notes && `— ${oralItem.notes}`}</p> : (
                  <div className="mt-2 grid gap-2 sm:grid-cols-[180px_1fr]">
                    <Select value={oral[q.qid]?.outcome ?? ''} onChange={(e) => setOral({ ...oral, [q.qid]: { outcome: e.target.value as 'confirmed', notes: oral[q.qid]?.notes ?? '' } })}><option value="">النتيجة…</option><option value="confirmed">أكد الفهم</option><option value="not_confirmed">لم يؤكد الفهم</option></Select>
                    <Input placeholder="ملاحظات" value={oral[q.qid]?.notes ?? ''} onChange={(e) => setOral({ ...oral, [q.qid]: { outcome: oral[q.qid]?.outcome ?? 'confirmed', notes: e.target.value } })} />
                  </div>
                )}
              </div>
            )}
          </Card>
        );
      })}
      <Card title="حفظ المراجعة">
        <Field label="ملاحظة المراجعة البشرية (اختياري)"><Textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button loading={busy} onClick={() => saveReview(false)}>حفظ</Button>
          {can('manager') && s.needsHumanReview && <Button variant="secondary" loading={busy} onClick={() => saveReview(true)}>حفظ وإزالة علامة المراجعة</Button>}
        </div>
        {can('manager') && s.status !== 'voided' && (
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-sm font-bold text-crimson mb-2">إلغاء الجلسة (فقط بعد مراجعة بشرية موثقة)</p>
            <div className="flex gap-2"><Input placeholder="السبب الموثق" value={voidReason} onChange={(e) => setVoidReason(e.target.value)} /><Button variant="danger" disabled={!voidReason.trim()} loading={busy} onClick={voidIt}>إلغاء</Button></div>
          </div>
        )}
      </Card>
    </div>
  );
}

export default function ExamReview() {
  const { sessionId } = useParams();
  const { can, eid } = useAuth();
  const sessions = useCollection<Sess>('examSessions', can('manager') ? [where('mode', '==', 'official')] : [where('supervisorId', '==', eid ?? '')], `r${can('manager')}`);
  const [all, setAll] = useState(false);
  const list = useMemo(() => sessions.data.filter((s) => s.source !== 'paper' && s.status !== 'in_progress' && (all || needsAttention(s))).sort((a, b) => (Number((b as any).submittedAtMs) || 0) - (Number((a as any).submittedAtMs) || 0)), [sessions.data, all]);
  if (sessionId) return <div className="max-w-4xl mx-auto"><Detail id={sessionId} /></div>;
  return (
    <div>
      <PageHeader title="مراجعة الاختبارات" subtitle="التصحيح اليدوي، الأسئلة الشفهية، وحالات تحتاج مراجعة بشرية" icon={<ListChecks className="size-6" />} actions={<Button variant="secondary" size="sm" onClick={() => setAll((a) => !a)}>{all ? 'ما يحتاج متابعة فقط' : 'عرض الكل'}</Button>} />
      {sessions.loading ? <Spinner /> : (
        <Table head={['الموظف', 'الاختبار', 'النتيجة', 'المتابعة المطلوبة', '']} empty={!list.length}>
          {list.map((s) => (
            <tr key={s.id}>
              <td className="px-3 py-2 font-semibold">{s.employeeName}</td>
              <td className="px-3 py-2">{s.titleAr}</td>
              <td className="px-3 py-2 num">{fmtPct(s.result?.percent)}</td>
              <td className="px-3 py-2 space-x-1 space-x-reverse">
                {s.status === 'submitted' && <Badge tone="gold">تصحيح يدوي</Badge>}
                {(s.oralFollowUps ?? []).some((o) => o.outcome === null) && <Badge tone="teal">شفهي</Badge>}
                {s.needsHumanReview && <Badge tone="crimson">مراجعة بشرية</Badge>}
                {s.status === 'voided' && <Badge tone="crimson">ملغى</Badge>}
              </td>
              <td className="px-3 py-2"><Link className="text-teal font-semibold text-sm" to={`/exams/review/${s.id}`}>فتح</Link></td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
