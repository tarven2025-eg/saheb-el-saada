import { useState } from 'react';
import { Link } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { Sprout, CheckCircle2, ExternalLink } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection, useProgress } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Empty, PageHeader, Tabs, Textarea, useToast } from '@/components/ui';
import { fmtPct, fmtDate } from '@/lib/format';
import { isoWeek, localDate } from '@shared/dates';
import { XP_RULES } from '@shared/gamification';
import { PRACTICAL_CATEGORIES } from '@shared/practical';

interface Assignment { titleAr: string; status: string; week: string; link?: string; minutes: number; kind: string; refId: string; dueDate?: string; assignedByName: string }
interface Plan { competencyLabel: string; reasonAr: string; status: string; actions: { type: string; refId: string; titleAr: string; done: boolean }[]; reassessmentDate?: string; noteAr?: string; outcome?: string }
interface Meeting { month: string; strengths: string; improvementAreas: string; employeeFeedback: string; trainingCompleted: string; nextGoals: string[]; managerRecommendations: string; heldByName: string; employeeAcknowledged: boolean }

export default function MyDevelopment() {
  const { eid } = useAuth();
  const toast = useToast();
  const { update } = useProgress();
  const [tab, setTab] = useState<'week' | 'plans' | 'meetings' | 'assessments'>('week');
  const assignments = useCollection<Assignment>(eid ? 'trainingAssignments' : null, [where('employeeId', '==', eid ?? '')], `a${eid}`);
  const plans = useCollection<Plan>(eid ? 'developmentPlans' : null, [where('employeeId', '==', eid ?? '')], `p${eid}`);
  const meetings = useCollection<Meeting>(eid ? 'developmentMeetings' : null, [where('employeeId', '==', eid ?? '')], `m${eid}`);
  const assessments = useCollection<{ templateTitle: string; date: string; type: string; percent: number; observedSkill: string; specificBehavior: string; recommendation: string; evaluatorName: string; byCategory: Record<string, number>; status: string }>(eid ? 'practicalAssessments' : null, [where('employeeId', '==', eid ?? '')], `pa${eid}`);
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const week = isoWeek(localDate());
  const current = assignments.data.filter((a) => a.week === week || (a.status !== 'completed' && !a.week));
  const open = assignments.data.filter((a) => a.status !== 'completed' && a.week !== week);

  async function complete(a: Assignment & { id: string }) {
    try { await call('completeTrainingAssignment', { id: a.id }); await update(() => ({}), XP_RULES.weeklyActivityCompleted); toast('ok', 'أحسنت! تم تسجيل النشاط'); } catch (e) { toast('error', errorMessage(e)); }
  }
  const row = (a: Assignment & { id: string }) => (
    <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
      {a.status === 'completed' ? <CheckCircle2 className="size-5 text-ok" /> : <span className="size-5 rounded-full border-2 border-line" />}
      <div className="flex-1 min-w-48"><p className="font-semibold">{a.titleAr}</p><p className="text-xs text-muted"><span className="num">{a.minutes}</span> دقيقة · {a.assignedByName}{a.dueDate ? ` · حتى ${a.dueDate}` : ''}</p></div>
      {a.link && <Link to={a.link}><Button size="sm" variant="secondary"><ExternalLink className="size-4" />افتح</Button></Link>}
      {a.status !== 'completed' && a.kind !== 'exam' && <Button size="sm" onClick={() => complete(a)}>تم</Button>}
    </li>
  );

  return (
    <div>
      <PageHeader title="تطويري المستمر" subtitle="تدريب أسبوعي قصير، خطط تحسين، اجتماعات تطوير، وتقييماتك العملية" icon={<Sprout className="size-6" />} />
      <Tabs tabs={[{ id: 'week', label: 'هذا الأسبوع', count: current.length }, { id: 'plans', label: 'خطط التحسين', count: plans.data.filter((p) => p.status === 'active').length }, { id: 'meetings', label: 'اجتماعات التطوير', count: meetings.data.length }, { id: 'assessments', label: 'تقييماتي العملية', count: assessments.data.length }]} value={tab} onChange={setTab} />
      {tab === 'week' && (
        <div className="space-y-4">
          <Card title={`أنشطة الأسبوع ${week}`} subtitle="كل نشاط 10–15 دقيقة">{current.length ? <ul className="space-y-2">{current.map(row)}</ul> : <Empty title="لا توجد أنشطة مُسندة هذا الأسبوع" />}</Card>
          {open.length > 0 && <Card title="مهام سابقة غير مكتملة"><ul className="space-y-2">{open.map(row)}</ul></Card>}
        </div>
      )}
      {tab === 'plans' && (
        <div className="space-y-3">
          <Alert tone="info">خطط التحسين أداة لدعم تطورك وليست إجراءً تأديبيًا. أكمل الأنشطة المقترحة قبل موعد إعادة التقييم.</Alert>
          {plans.data.filter((p) => p.status !== 'proposed').length === 0 && <Empty title="لا توجد خطط تحسين" />}
          {plans.data.filter((p) => p.status !== 'proposed').map((p) => (
            <Card key={p.id} title={`تحسين: ${p.competencyLabel}`} subtitle={p.reasonAr} actions={<Badge tone={p.status === 'active' ? 'gold' : p.status === 'completed' ? 'ok' : 'neutral'}>{p.status === 'active' ? 'نشطة' : p.status === 'completed' ? 'مكتملة' : 'ملغاة'}</Badge>}>
              <ul className="space-y-2">{p.actions.map((a) => (
                <li key={a.refId} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-[var(--teal)]" checked={a.done} disabled={a.done || p.status !== 'active'} onChange={async () => { try { await call('upsertDevelopmentPlan', { id: p.id, actions: [{ ...a, done: true }] }); } catch (e) { toast('error', errorMessage(e)); } }} />
                  <span className={a.done ? 'line-through text-muted' : ''}>{a.titleAr}</span>
                  {a.type === 'lesson' && <Link className="text-teal text-xs" to={`/academy/${a.refId}`}>افتح الدرس</Link>}
                  {a.type === 'menu' && <Link className="text-teal text-xs" to="/menu/flashcards">البطاقات</Link>}
                </li>))}
              </ul>
              {p.reassessmentDate && <p className="mt-3 text-xs text-muted">موعد إعادة التقييم: {p.reassessmentDate}</p>}
              {p.outcome && <p className="mt-2 text-sm">النتيجة: {p.outcome}</p>}
            </Card>
          ))}
        </div>
      )}
      {tab === 'meetings' && (
        <div className="space-y-3">
          {meetings.data.length === 0 && <Empty title="لا توجد اجتماعات تطوير مسجلة" />}
          {[...meetings.data].sort((a, b) => b.month.localeCompare(a.month)).map((m) => (
            <Card key={m.id} title={`اجتماع تطوير – ${m.month}`} subtitle={`مع ${m.heldByName}`} actions={m.employeeAcknowledged ? <Badge tone="ok">تم الاطلاع</Badge> : <Badge tone="gold">بانتظار اطلاعك</Badge>}>
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <p><b>نقاط القوة:</b> {m.strengths}</p><p><b>مجالات التحسين:</b> {m.improvementAreas}</p>
                <p><b>التدريب المكتمل:</b> {m.trainingCompleted || '—'}</p><p><b>توصيات المدير:</b> {m.managerRecommendations || '—'}</p>
                <div className="sm:col-span-2"><b>أهداف الشهر القادم:</b><ul className="list-disc ps-5">{m.nextGoals.map((g) => <li key={g}>{g}</li>)}</ul></div>
                <p className="sm:col-span-2"><b>ملاحظاتك:</b> {m.employeeFeedback || '—'}</p>
              </div>
              {!m.employeeAcknowledged && (
                <div className="mt-3 space-y-2"><Textarea placeholder="أضف ملاحظاتك أو رأيك (اختياري)" value={feedback[m.id] ?? ''} onChange={(e) => setFeedback({ ...feedback, [m.id]: e.target.value })} />
                  <Button size="sm" onClick={async () => { try { await call('acknowledgeMeeting', { id: m.id, employeeFeedback: feedback[m.id] }); toast('ok', 'تم التأكيد'); } catch (e) { toast('error', errorMessage(e)); } }}>تأكيد الاطلاع</Button></div>
              )}
            </Card>
          ))}
        </div>
      )}
      {tab === 'assessments' && (
        <div className="space-y-3">
          {assessments.data.length === 0 && <Empty title="لا توجد تقييمات عملية بعد" />}
          {[...assessments.data].sort((a, b) => b.date.localeCompare(a.date)).map((a) => (
            <Card key={a.id} title={a.templateTitle} subtitle={`${fmtDate(a.date)} · المقيِّم: ${a.evaluatorName}`} actions={<><Badge tone="teal"><span className="num">{fmtPct(a.percent)}</span></Badge>{a.status === 'voided' && <Badge tone="crimson">ملغى</Badge>}</>}>
              <p className="text-sm"><b>المهارة:</b> {a.observedSkill}</p>
              <p className="text-sm"><b>السلوك الملاحظ:</b> {a.specificBehavior}</p>
              {a.recommendation && <p className="text-sm"><b>التوصية:</b> {a.recommendation}</p>}
              <div className="mt-2 flex flex-wrap gap-1">{Object.entries(a.byCategory ?? {}).map(([k, v]) => <Badge key={k} tone="neutral">{PRACTICAL_CATEGORIES[k as keyof typeof PRACTICAL_CATEGORIES]}: <span className="num">{v}%</span></Badge>)}</div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
