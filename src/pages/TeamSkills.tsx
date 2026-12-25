import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Grid3x3, Check, X, AlertTriangle, ClipboardCheck, Zap, HelpCircle, Megaphone, RefreshCw } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Input, PageHeader, Spinner, cx, useToast } from '@/components/ui';
import { SayLine } from '@/components/SayLine';
import { STAGES, type SkillRow, type Stage } from '@shared/skills';
import { COMPETENCIES } from '@shared/exam';
import { addDays } from '@shared/srs';

interface Member { id: string; name: string; rows: SkillRow[]; trainedToday: boolean; lastPractical: string | null; renewal?: { due: boolean; valid: boolean; steps: { id: string; titleAr: string; done: boolean }[] } | null }
interface Team {
  members: Member[]; mostMissed: { qid: string; prompt: string; correctText: string; wrong: number; people: number }[];
  pending: { id: string; employeeName: string; textAr: string; howAr: string; skill: string; week: string }[]; week: string; date: string;
  dayTopic?: { qid: string; topicAr: string; prompt: string; answer: string; explanation: string; say?: string } | null;
}

const CELL: Record<Stage, string> = {
  new: 'bg-surface-2 text-muted', learning: 'bg-crimson-soft text-crimson', memorized: 'bg-crimson text-white',
  knows: 'bg-gold-soft text-gold', understands: 'bg-teal-soft text-teal', applies: 'bg-teal/70 text-white', mastered: 'bg-ok text-white',
};

export default function TeamSkills() {
  const toast = useToast();
  const [t, setT] = useState<Team | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const load = useCallback(() => call<Team>('getTeamSkills', {}).then(setT).catch((e) => setErr(errorMessage(e))), []);
  useEffect(() => { load(); }, [load]);

  const skills = useMemo(() => {
    const s = new Set<string>();
    t?.members.forEach((m) => m.rows.forEach((r) => s.add(r.skill)));
    return Object.keys(COMPETENCIES).filter((k) => s.has(k));
  }, [t]);

  if (err) return <Alert tone="error">{err}</Alert>;
  if (!t) return <Spinner />;

  const memorized = t.members.flatMap((m) => m.rows.filter((r) => r.stage === 'memorized').map((r) => ({ m, r })));
  const teamWeak = skills.map((s) => {
    const rows = t.members.map((m) => m.rows.find((r) => r.skill === s)).filter((r): r is SkillRow => !!r && r.knowPct != null);
    const avg = rows.length ? Math.round(rows.reduce((a, r) => a + (r.knowPct ?? 0), 0) / rows.length) : null;
    const weakN = t.members.filter((m) => { const r = m.rows.find((x) => x.skill === s); return r && ['learning', 'memorized'].includes(r.stage); }).length;
    return { s, avg, weakN };
  }).filter((x) => x.avg != null && (x.weakN > 0 || (x.avg ?? 0) < 75)).sort((a, b) => b.weakN - a.weakN || (a.avg ?? 0) - (b.avg ?? 0)).slice(0, 3);
  const untrained = t.members.filter((m) => !m.trainedToday);
  const stale = addDays(t.date, -30);
  const needPractical = t.members
    .filter((m) => !m.lastPractical || m.lastPractical < stale || m.rows.some((r) => r.stage === 'memorized'))
    .sort((a, b) => Number(b.rows.some((r) => r.stage === 'memorized')) - Number(a.rows.some((r) => r.stage === 'memorized')));

  async function review(id: string, ok: boolean) {
    setBusy(id);
    try { await call('reviewFloorChallenge', { id, ok, note: notes[id] ?? '' }); toast('ok', ok ? 'اتأكد ✔' : 'اترفض — هيعيده'); await load(); }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy(null);
  }

  return (
    <div className="space-y-4">
      <PageHeader icon={<Grid3x3 className="size-5" />} title="مهارات الفريق" subtitle="مين عارف، ومين بيطبّق فعلًا — من إجابات التدريب وتقييمك العملي، مش من الحفظ." />

      {t.dayTopic && (
        <Card title="موضوع اليوم لاجتماع الوردية" subtitle={`نفس السؤال جاي النهارده في تدريب الفريق كله · موضوع الشهر: ${t.dayTopic.topicAr}`}>
          <div className="flex gap-3">
            <Megaphone className="mt-0.5 size-5 shrink-0 text-gold" />
            <div className="space-y-1.5 text-sm">
              <p className="font-bold">{t.dayTopic.prompt}</p>
              <p>الإجابة: <b className="text-teal">{t.dayTopic.answer}</b></p>
              {t.dayTopic.explanation && <p className="text-muted">ليه: {t.dayTopic.explanation}</p>}
              <SayLine say={t.dayTopic.say} />
              <p className="text-xs text-muted">قولها للفريق في دقيقة قبل الوردية، وبكرة موضوع جديد.</p>
            </div>
          </div>
        </Card>
      )}

      <Card title="ملخص النهارده">
        <ol className="space-y-2 text-sm">
          <li className="flex gap-2"><Zap className="size-4 shrink-0 text-gold" /><span><b className="num">{untrained.length}</b> من <span className="num">{t.members.length}</span> لسه ما اتدربوش النهارده{untrained.length ? `: ${untrained.slice(0, 6).map((m) => m.name).join('، ')}${untrained.length > 6 ? '…' : ''}` : ' — الفريق كله اتدرّب 👏'}</span></li>
          <li className="flex gap-2"><HelpCircle className="size-4 shrink-0 text-crimson" /><span>{t.mostMissed[0] ? <>أكتر سؤال بيغلطوا فيه: «{t.mostMissed[0].prompt}» — الصح: <b>{t.mostMissed[0].correctText}</b> (<span className="num">{t.mostMissed[0].people}</span> موظف). قولها في اجتماع الوردية.</> : 'مفيش غلطات متكررة آخر 7 أيام.'}</span></li>
          <li className="flex gap-2"><ClipboardCheck className="size-4 shrink-0 text-teal" /><span>{needPractical.length ? <>محتاجين تقييم عملي: {needPractical.slice(0, 5).map((m) => <Link key={m.id} to={`/evaluate?employee=${m.id}`} className="ms-1 text-teal underline">{m.name}</Link>)}</> : 'كل الفريق متقيّم عمليًا آخر 30 يوم.'}</span></li>
          {(() => { const lapsed = t.members.filter((m) => m.renewal?.due && !m.renewal.valid); return <li className="flex gap-2"><RefreshCw className="size-4 shrink-0 text-crimson" /><span>{lapsed.length ? <>شهادات محتاجة تجديد (<span className="num">{lapsed.length}</span>): {lapsed.slice(0, 5).map((m) => `${m.name} (${m.renewal!.steps.filter((s) => !s.done).map((s) => s.id === 'r_practical' ? 'تقييم عملي' : s.id === 'r_train' ? 'تدريب قليل' : 'دقة').join(' + ')})`).join('، ')}{lapsed.length > 5 ? '…' : ''}</> : 'كل شهادات الفريق سارية 👏'}</span></li>; })()}
        </ol>
      </Card>

      {t.pending.length > 0 && (
        <Card title={`تحديات مستنية تأكيدك (${t.pending.length})`} subtitle="أكّد بس اللي شفته بعينك في الصالة — التأكيد بيدخل في مهارة «بيطبّق».">
          <ul className="space-y-3">{t.pending.map((p) => (
            <li key={p.id} className="rounded-xl border border-line p-3">
              <p className="text-sm font-bold">{p.employeeName} <Badge tone="gold">{COMPETENCIES[p.skill as keyof typeof COMPETENCIES] ?? p.skill}</Badge></p>
              <p className="mt-1 text-sm">{p.textAr}</p>
              <p className="text-xs text-muted">{p.howAr}</p>
              <Input className="mt-2" placeholder="ملاحظة (اختياري)" value={notes[p.id] ?? ''} onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })} />
              <div className="mt-2 flex gap-2">
                <Button size="sm" loading={busy === p.id} onClick={() => review(p.id, true)}><Check className="size-4" />شفته عملها</Button>
                <Button size="sm" variant="secondary" loading={busy === p.id} onClick={() => review(p.id, false)}><X className="size-4" />لسه</Button>
              </div>
            </li>))}
          </ul>
        </Card>
      )}

      {memorized.length > 0 && (
        <Card title={<span className="flex items-center gap-2"><AlertTriangle className="size-4 text-crimson" />حافظ ومش بيطبّق ({memorized.length})</span>} subtitle="بيجاوب صح في التدريب، بس تقييمه العملي ضعيف. ده مكان الخسارة الحقيقي: الضيف بيشوف الصالة، مش الامتحان.">
          <ul className="space-y-1 text-sm">{memorized.map(({ m, r }) => (
            <li key={m.id + r.skill} className="flex items-center justify-between gap-2">
              <span>{m.name} — <b>{r.labelAr}</b> <span className="text-xs text-muted num">(إجابات {r.knowPct}% · عملي {r.applyPct}%)</span></span>
              <Link to={`/evaluate?employee=${m.id}`} className="text-xs text-teal underline">تابعه</Link>
            </li>))}
          </ul>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="أضعف مهارات الفريق">
          {teamWeak.length ? <ul className="space-y-2 text-sm">{teamWeak.map((w) => (
            <li key={w.s} className="flex justify-between"><span className="font-semibold">{COMPETENCIES[w.s as keyof typeof COMPETENCIES]}</span><span className="text-muted"><span className="num">{w.avg}%</span> متوسط · <span className="num">{w.weakN}</span> ضعيف</span></li>))}
          </ul> : <p className="text-sm text-muted">لسه مفيش إجابات كفاية.</p>}
        </Card>
        <Card title="غلطات متكررة (آخر 7 أيام)">
          {t.mostMissed.length ? <ul className="space-y-2 text-sm">{t.mostMissed.map((q) => (
            <li key={q.qid}><p className="font-semibold">{q.prompt}</p><p className="text-xs text-muted">الصح: {q.correctText} · <span className="num">{q.people}</span> موظف غلطوا <span className="num">{q.wrong}</span> مرة</p></li>))}
          </ul> : <p className="text-sm text-muted">مفيش.</p>}
        </Card>
      </div>

      <Card title="خريطة المهارات" subtitle="كل خانة = مرحلة الموظف في المهارة">
        <div className="mb-3 flex flex-wrap gap-1.5 text-[11px]">{(Object.keys(STAGES) as Stage[]).map((s) => <span key={s} className={cx('rounded-md px-2 py-0.5 font-semibold', CELL[s])}>{STAGES[s].ar}</span>)}</div>
        {t.members.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-max border-separate border-spacing-1 text-xs">
              <thead><tr><th className="sticky start-0 bg-surface text-start">الموظف</th>{skills.map((s) => <th key={s} className="px-1 font-semibold">{COMPETENCIES[s as keyof typeof COMPETENCIES]}</th>)}</tr></thead>
              <tbody>{t.members.map((m) => (
                <tr key={m.id}>
                  <td className="sticky start-0 bg-surface pe-2 font-semibold"><Link to={`/employees/${m.id}`} className="hover:text-teal">{m.name}</Link></td>
                  {skills.map((s) => {
                    const r = m.rows.find((x) => x.skill === s);
                    return <td key={s} title={r ? `${STAGES[r.stage].ar} · إجابات ${r.knowPct ?? '—'}% · عملي ${r.applyPct ?? '—'}%` : 'مش من مهارات وظيفته'} className={cx('rounded-md px-1.5 py-1 text-center font-semibold', r ? CELL[r.stage] : 'opacity-20')}>{r ? STAGES[r.stage].ar : '·'}</td>;
                  })}
                </tr>))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-muted">مفيش موظفين في فريقك.</p>}
      </Card>
    </div>
  );
}
