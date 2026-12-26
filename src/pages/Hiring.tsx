import { copyText, COPIED, COPY_BY_HAND } from '@/lib/copy';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { UserPlus, Copy, MessageCircle, ExternalLink, RefreshCw, CheckCircle2, XCircle, Clock, ChevronLeft, Timer } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { ALL, SavesToMainNote, useBranch } from '@/lib/branch';
import { Alert, Badge, Button, Card, Empty, Field, Input, PageHeader, Select, Spinner, Textarea, cx, useToast } from '@/components/ui';
import { positionsFor, positionById } from '@shared/roles';
import { CANDIDATE_PASS_PCT, CANDIDATE_QUESTIONS, CANDIDATE_SECONDS, CANDIDATE_STATUS_AR, SCORE_AR, INTERVIEW_PROBES, candidateTestTopics, interviewFor, interviewPercent, positionInterview, type CandidateStatus, type Decision } from '@shared/hiring';

type Row = { id: string; fullName: string; phone: string | null; positionId: string; branchId?: string; status: CandidateStatus; decision: Decision | null; testPercent: number | null; interviewPercent: number | null; overall: number | null; createdAtMs: number | null };
type Detail = {
  id: string; fullName: string; phone: string | null; positionId: string; note: string | null; status: CandidateStatus; token: string; decision: Decision | null; decisionNote: string | null; restaurantName: string;
  test: { percent: number | null; total: number; answered: number; finishedAtMs: number | null; byCompetency: { competency: string; labelAr: string; n: number; correct: number }[]; review: { prompt: string; chosen: string | null; right: string; correct: boolean; late: boolean }[] } | null;
  interview: { scores: Record<string, number>; notes: string | null; percent: number | null; byName: string; atMs: number } | null;
};

const applyUrl = (token: string) => `${location.origin}/apply/${token}`;
const pctTone = (p: number | null) => (p == null ? 'neutral' : p >= CANDIDATE_PASS_PCT ? 'teal' : 'crimson') as 'neutral' | 'teal' | 'crimson';
const statusTone = (s: CandidateStatus) => (s === 'accepted' ? 'teal' : s === 'rejected' ? 'crimson' : s === 'hold' ? 'gold' : 'neutral') as 'teal' | 'crimson' | 'gold' | 'neutral';
const waLink = (phone: string | null, text: string) => `https://wa.me/${phone ? phone.replace(/^0/, '20').replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`;

export default function Hiring() {
  const { id } = useParams();
  return id ? <CandidatePage id={id} /> : <CandidateList />;
}

function CandidateList() {
  const { restaurant } = useAuth();
  const { multi, selected, nameOf } = useBranch();
  const nav = useNavigate();
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState('');
  const [f, setF] = useState({ fullName: '', phone: '', positionId: 'waiter', note: '' });
  const [busy, setBusy] = useState(false);
  const positions = useMemo(() => positionsFor(restaurant?.id).filter((p) => p.department !== 'management' || p.id === 'supervisor' || p.id === 'captain'), [restaurant?.id]);
  const load = useCallback(() => { call<{ rows: Row[] }>('listCandidates', {}).then((r) => setRows(r.rows)).catch((e) => setErr(errorMessage(e))); }, []);
  useEffect(load, [load]);

  const add = async () => {
    setBusy(true);
    try {
      const r = await call<{ id: string; token: string }>('createCandidate', { ...f, phone: f.phone || undefined, note: f.note || undefined });
      toast('ok', 'اتسجل المتقدم — ابعتله لينك الامتحان');
      nav(`/hiring/${r.id}`);
    } catch (e) { toast('error', errorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="التوظيف" icon={<UserPlus className="size-6" />} subtitle={`امتحان شغل ${CANDIDATE_QUESTIONS} سؤال × ${CANDIDATE_SECONDS} ثانية من موبايل المتقدم + إنترفيو بأسئلة جاهزة للـ HR`} />
      {err && <Alert tone="error">{err}</Alert>}
      <Card title="متقدم جديد" subtitle="اكتب اسمه والوظيفة — هيطلعلك لينك تبعتهوله واتساب يمتحن منه">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="الاسم"><Input value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} placeholder="الاسم بالكامل" /></Field>
          <Field label="رقم الموبايل (اختياري)"><Input inputMode="tel" dir="ltr" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="01xxxxxxxxx" /></Field>
          <Field label="الوظيفة اللي متقدم ليها">
            <Select value={f.positionId} onChange={(e) => setF({ ...f, positionId: e.target.value })}>
              {positions.map((p) => <option key={p.id} value={p.id}>{p.titleAr}</option>)}
            </Select>
          </Field>
          <Field label="ملاحظة (اختياري)"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="مثلاً: جاي من ترشيح فلان" /></Field>
        </div>
        <PositionPreview positionId={f.positionId} />
        <SavesToMainNote className="mt-3" />
        <Button className="mt-3" onClick={add} loading={busy} disabled={f.fullName.trim().length < 3}><UserPlus className="size-4" /> سجّل وطلّع لينك الامتحان</Button>
      </Card>
      {!rows ? <Spinner /> : !rows.length ? <Empty title="لسه مفيش متقدمين">أول ما تسجّل متقدم هيظهر هنا بنتيجته.</Empty> : (
        <Card title={`المتقدمين (${rows.length})`}>
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id}>
                <Link to={`/hiring/${r.id}`} className="flex items-center gap-3 py-3 hover:bg-surface-2/50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{r.fullName}</p>
                    <p className="text-xs text-muted">{positionById(r.positionId)?.titleAr ?? r.positionId}{multi && selected === ALL ? ` · ${nameOf(r.branchId)}` : ''}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5 text-xs">
                    <Badge tone={pctTone(r.testPercent)}>امتحان {r.testPercent == null ? '—' : `${r.testPercent}%`}</Badge>
                    <Badge tone={pctTone(r.interviewPercent)}>إنترفيو {r.interviewPercent == null ? '—' : `${r.interviewPercent}%`}</Badge>
                    <Badge tone={statusTone(r.status)}>{CANDIDATE_STATUS_AR[r.status]}</Badge>
                  </div>
                  <ChevronLeft className="size-4 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function CandidatePage({ id }: { id: string }) {
  const toast = useToast();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState('');
  const [scores, setScores] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [decNote, setDecNote] = useState('');
  const load = useCallback(() => {
    call<Detail>('getCandidate', { id }).then((x) => { setD(x); setScores(x.interview?.scores ?? {}); setNotes(x.interview?.notes ?? ''); setDecNote(x.decisionNote ?? ''); }).catch((e) => setErr(errorMessage(e)));
  }, [id]);
  useEffect(load, [load]);
  const qs = useMemo(() => (d ? interviewFor(d.positionId) : []), [d]);
  if (err) return <Alert tone="error">{err}</Alert>;
  if (!d) return <Spinner />;

  const url = applyUrl(d.token);
  const posAr = positionById(d.positionId)?.titleAr ?? '';
  const msg = `أهلاً ${d.fullName} 👋\nده امتحان الشغل بتاع ${d.restaurantName || 'المطعم'} لوظيفة ${posAr}.\n${CANDIDATE_QUESTIONS} سؤال، كل سؤال ${CANDIDATE_SECONDS} ثانية — افتحه وانت فاضي ومركّز:\n${url}`;
  const livePct = interviewPercent(scores);
  const renew = async () => { try { await call('renewCandidateLink', { id }); toast('ok', 'اتعمل لينك جديد'); load(); } catch (e) { toast('error', errorMessage(e)); } };
  const save = async () => {
    setSaving(true);
    try { await call('saveInterview', { id, scores, notes }); toast('ok', 'اتحفظ الإنترفيو'); load(); } catch (e) { toast('error', errorMessage(e)); } finally { setSaving(false); }
  };
  const decide = async (decision: Decision) => {
    try { await call('decideCandidate', { id, decision, note: decNote || undefined }); toast('ok', 'اتسجل القرار'); load(); } catch (e) { toast('error', errorMessage(e)); }
  };
  const t = d.test;

  return (
    <div className="space-y-5">
      <PageHeader title={d.fullName} icon={<UserPlus className="size-6" />} subtitle={<span>{posAr} · <Badge tone={statusTone(d.status)}>{CANDIDATE_STATUS_AR[d.status]}</Badge></span>}
        actions={<Link to="/hiring" className="text-sm font-bold text-teal">كل المتقدمين</Link>} />

      {/* 1) Test link */}
      {!t?.finishedAtMs && (
        <Card title="1) ابعتله لينك الامتحان" subtitle={`${CANDIDATE_QUESTIONS} سؤال من شغل ${posAr} — كل سؤال ${CANDIDATE_SECONDS} ثانية بس، فمش هيلحق يدوّر على الإجابة. اللينك يشتغل مرة واحدة.`}>
          <p dir="ltr" className="break-all rounded-xl bg-surface-2 p-2 text-xs">{url}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={async () => { const ok = await copyText(url); toast(ok ? 'ok' : 'error', ok ? COPIED : COPY_BY_HAND); }}><Copy className="size-4" /> انسخ</Button>
            <a href={waLink(d.phone, msg)} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary"><MessageCircle className="size-4" /> ابعته واتساب</Button></a>
            <a href={url} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary"><ExternalLink className="size-4" /> يمتحن على جهازك</Button></a>
            <Button size="sm" variant="ghost" onClick={renew}><RefreshCw className="size-4" /> لينك جديد</Button>
          </div>
          {d.status === 'testing' && <Alert tone="info">بيمتحن دلوقتي — جاوب {t?.answered ?? 0} من {t?.total ?? CANDIDATE_QUESTIONS}.</Alert>}
        </Card>
      )}

      {/* 2) Test result */}
      {t?.finishedAtMs && (
        <Card title={`نتيجة الامتحان: ${t.percent ?? 0}%`} subtitle={(t.percent ?? 0) >= CANDIDATE_PASS_PCT ? 'عدّى حد النجاح — كمّل الإنترفيو.' : `أقل من ${CANDIDATE_PASS_PCT}% — خد بالك في الإنترفيو من النقط اللي غلط فيها.`}>
          <div className="flex flex-wrap gap-1.5">
            {t.byCompetency.map((c) => <Badge key={c.competency} tone={c.correct / Math.max(1, c.n) >= 0.6 ? 'teal' : 'crimson'}>{c.labelAr}: {c.correct}/{c.n}</Badge>)}
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-bold text-teal">شوف إجاباته سؤال سؤال</summary>
            <ol className="mt-2 space-y-2 text-sm">
              {t.review.map((r, i) => (
                <li key={i} className="rounded-xl border border-line p-2">
                  <p className="flex gap-1.5 font-semibold">{r.correct ? <CheckCircle2 className="size-4 shrink-0 text-teal" /> : <XCircle className="size-4 shrink-0 text-crimson" />}{r.prompt}</p>
                  {r.late ? <p className="text-xs text-crimson"><Timer className="inline size-3" /> الوقت خلص قبل ما يجاوب</p>
                    : !r.correct && <p className="text-xs text-muted">اختار: {r.chosen ?? '—'}</p>}
                  {!r.correct && <p className="text-xs text-teal">الصح: {r.right}</p>}
                </li>
              ))}
            </ol>
          </details>
        </Card>
      )}

      {/* 3) Interview */}
      <Card title={`2) الإنترفيو${livePct != null ? ` — ${livePct}%` : ''}`} subtitle="اسأل السؤال زي ما هو لكل المتقدمين، واسمع الإجابة، وادّي درجة من 1 لـ 5. تحت كل سؤال مكتوب الإجابة اللي تاخد 5 واللي تاخد 1.">
        <Alert tone="info">لو الإجابة عامة («أنا دايمًا بعمل كذا»)، اسأله: {INTERVIEW_PROBES.join(' · ')} — القصة الحقيقية بتفرق عن الكلام المحفوظ.</Alert>
        <ol className="mt-3 space-y-3">
          {qs.map((q, i) => (
            <li key={q.id} className="rounded-2xl border border-line p-3">
              <p className="font-bold"><span className="num text-muted">{i + 1}. </span>{q.q}</p>
              <p className="mt-1 text-xs text-muted"><span className="font-bold text-teal">5 =</span> {q.listen}</p>
              {q.low && <p className="mt-0.5 text-xs text-muted"><span className="font-bold text-crimson">1 =</span> {q.low}</p>}
              {q.flag && <p className="mt-0.5 text-xs font-semibold text-crimson">🚩 {q.flag}</p>}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" onClick={() => setScores({ ...scores, [q.id]: n })}
                    className={cx('rounded-xl border px-2.5 py-1 text-xs font-bold', scores[q.id] === n ? 'border-teal bg-teal text-white' : 'border-line hover:border-teal')}>
                    <span className="num">{n}</span> {SCORE_AR[n]}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ol>
        <Field label="ملاحظات الإنترفيو" className="mt-3"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="انطباعك، المرتب اللي طالبه، إمتى يقدر يبدأ…" /></Field>
        <div className="mt-3 flex items-center gap-3">
          <Button onClick={save} loading={saving} disabled={!Object.keys(scores).length}>احفظ الإنترفيو</Button>
          <span className="text-xs text-muted">جاوب على {Object.keys(scores).length} من {qs.length}</span>
        </div>
        {d.interview && <p className="mt-2 text-xs text-muted">آخر حفظ: {d.interview.byName}</p>}
      </Card>

      {/* 4) Decision */}
      <Card title="3) القرار" subtitle="النتيجة الكلية = 40% امتحان + 60% إنترفيو. القرار في الآخر قرارك.">
        <Field label="سبب القرار (اختياري)"><Input value={decNote} onChange={(e) => setDecNote(e.target.value)} /></Field>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => decide('accepted')} variant={d.decision === 'accepted' ? 'primary' : 'secondary'}><CheckCircle2 className="size-4" /> اتقبل</Button>
          <Button onClick={() => decide('hold')} variant={d.decision === 'hold' ? 'primary' : 'secondary'}><Clock className="size-4" /> مؤجل</Button>
          <Button onClick={() => decide('rejected')} variant={d.decision === 'rejected' ? 'danger' : 'secondary'}><XCircle className="size-4" /> اترفض</Button>
        </div>
        {d.decision === 'accepted' && <Alert tone="ok">اتقبل ✔ — ضيفه من صفحة <Link className="font-bold underline" to="/employees">الموظفين</Link> عشان يبدأ مسار أول 14 يوم.</Alert>}
      </Card>
    </div>
  );
}

/** Shows HR, as soon as a job is picked, what the test covers and the questions written for that job. */
function PositionPreview({ positionId }: { positionId: string }) {
  const mine = positionInterview(positionId);
  const all = interviewFor(positionId);
  const topics = candidateTestTopics(positionId);
  const t0 = positionById(positionId)?.titleAr ?? '';
  const title = t0.startsWith('ال') ? t0 : `الـ${t0}`;
  return (
    <div className="mt-3 rounded-2xl border border-line bg-surface-2/40 p-3 text-sm">
      <p className="font-bold">اللي هيتسأله {title}</p>
      <p className="mt-1 text-xs text-muted">الامتحان ({CANDIDATE_QUESTIONS} سؤال): {topics.join(' · ')}</p>
      <p className="mt-1 text-xs text-muted">الإنترفيو: {all.length} سؤال — منهم {mine.length} مخصوصين لشغل {title}:</p>
      {mine.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {mine.map((q) => <li key={q.id} className="rounded-xl bg-surface p-2 text-xs"><span className="font-semibold">{q.q}</span>{q.flag && <span className="block text-crimson">🚩 {q.flag}</span>}</li>)}
        </ul>
      )}
    </div>
  );
}
