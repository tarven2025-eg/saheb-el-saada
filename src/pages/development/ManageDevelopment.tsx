import { useMemo, useState } from 'react';
import { where } from 'firebase/firestore';
import { Workflow, Plus, Zap } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection, useKpiOn } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Checkbox, Empty, Field, Input, Modal, PageHeader, Select, Table, Tabs, Textarea, useToast } from '@/components/ui';
import { fmtPct } from '@/lib/format';
import { localDate, monthKey } from '@shared/dates';
import { LEARNING_PATHS } from '@shared/academy';
import { MENU_CATEGORIES } from '@shared/data/menu2026';
import type { EmployeeDoc } from '@shared/types';
import type { ExamTemplate } from '@shared/exam';

type Tab = 'plans' | 'meetings' | 'surprise' | 'assign' | 'assessments';

function useTeam() {
  const { can, eid } = useAuth();
  return useCollection<EmployeeDoc>('employees', can('manager') ? [] : [where('supervisorId', '==', eid ?? '')], `tm${can('manager')}`);
}
function scoped(can: (r: 'manager') => boolean, eid: string | null) {
  return can('manager') ? [] : [where('supervisorId', '==', eid ?? '')];
}

function Plans() {
  const { can, eid } = useAuth();
  const toast = useToast();
  const team = useTeam();
  const plans = useCollection<{ employeeName: string; competencyLabel: string; reasonAr: string; status: string; actions: { titleAr: string; done: boolean }[]; reassessmentDate?: string; createdBy: string }>('developmentPlans', scoped(can, eid), `pl${can('manager')}`);
  const [newPlan, setNewPlan] = useState<null | { employeeId: string; competencyLabel: string; reasonAr: string; actions: string; reassessmentDate: string }>(null);
  const [outcome, setOutcome] = useState<Record<string, string>>({});
  const act = async (id: string, status: string) => { try { await call('upsertDevelopmentPlan', { id, status, outcome: outcome[id] }); toast('ok', 'تم التحديث'); } catch (e) { toast('error', errorMessage(e)); } };
  const order = { proposed: 0, active: 1, completed: 2, cancelled: 3 } as Record<string, number>;
  return (
    <div className="space-y-3">
      <Alert tone="info">الخطط المقترحة آليًا تنتج عن تقييم كفاءة ≤ 2 وتحتاج اعتماد مدير. انخفاض الدرجة لا يؤدي أبدًا إلى إجراء تأديبي تلقائي.</Alert>
      <Button onClick={() => setNewPlan({ employeeId: '', competencyLabel: '', reasonAr: '', actions: '', reassessmentDate: '' })}><Plus className="size-4" />خطة جديدة</Button>
      {plans.data.length === 0 && <Empty title="لا توجد خطط" />}
      {[...plans.data].sort((a, b) => order[a.status] - order[b.status]).map((p) => (
        <Card key={p.id} title={`${p.employeeName} — ${p.competencyLabel}`} subtitle={p.reasonAr} actions={<Badge tone={p.status === 'proposed' ? 'gold' : p.status === 'active' ? 'teal' : p.status === 'completed' ? 'ok' : 'neutral'}>{{ proposed: 'مقترحة', active: 'نشطة', completed: 'مكتملة', cancelled: 'ملغاة' }[p.status]}</Badge>}>
          <ul className="list-disc ps-5 text-sm">{p.actions.map((a) => <li key={a.titleAr} className={a.done ? 'line-through text-muted' : ''}>{a.titleAr}</li>)}</ul>
          <p className="mt-2 text-xs text-muted">إعادة التقييم: {p.reassessmentDate ?? '—'} · {p.createdBy === 'system' ? 'اقتراح آلي' : 'يدوية'}</p>
          {['proposed', 'active'].includes(p.status) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {p.status === 'proposed' && can('manager') && <Button size="sm" onClick={() => act(p.id, 'active')}>اعتماد وتفعيل</Button>}
              {p.status === 'active' && <><Input className="max-w-xs" placeholder="نتيجة إعادة التقييم" value={outcome[p.id] ?? ''} onChange={(e) => setOutcome({ ...outcome, [p.id]: e.target.value })} /><Button size="sm" onClick={() => act(p.id, 'completed')}>إغلاق كمكتملة</Button></>}
              {can('manager') && <Button size="sm" variant="secondary" onClick={() => act(p.id, 'cancelled')}>إلغاء</Button>}
            </div>
          )}
        </Card>
      ))}
      {newPlan && (
        <Modal open onClose={() => setNewPlan(null)} title="خطة تحسين فردية" footer={<Button onClick={async () => {
          try { await call('upsertDevelopmentPlan', { employeeId: newPlan.employeeId, competencyLabel: newPlan.competencyLabel, reasonAr: newPlan.reasonAr, reassessmentDate: newPlan.reassessmentDate, actions: newPlan.actions.split('\n').filter(Boolean).map((t, i) => ({ type: 'custom', refId: `a${i}`, titleAr: t })) }); toast('ok', can('manager') ? 'تم إنشاء الخطة' : 'تم اقتراح الخطة للمدير'); setNewPlan(null); } catch (e) { toast('error', errorMessage(e)); }
        }} disabled={!newPlan.employeeId || !newPlan.competencyLabel}>حفظ</Button>}>
          <div className="space-y-3">
            <Field label="الموظف"><Select value={newPlan.employeeId} onChange={(e) => setNewPlan({ ...newPlan, employeeId: e.target.value })}><option value="">اختر…</option>{team.data.filter((e) => e.id !== eid).map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}</Select></Field>
            <Field label="المهارة المستهدفة"><Input value={newPlan.competencyLabel} onChange={(e) => setNewPlan({ ...newPlan, competencyLabel: e.target.value })} /></Field>
            <Field label="السبب (مبني على ملاحظات)"><Textarea value={newPlan.reasonAr} onChange={(e) => setNewPlan({ ...newPlan, reasonAr: e.target.value })} /></Field>
            <Field label="الأنشطة (سطر لكل نشاط)"><Textarea value={newPlan.actions} onChange={(e) => setNewPlan({ ...newPlan, actions: e.target.value })} /></Field>
            <Field label="موعد إعادة التقييم"><Input type="date" value={newPlan.reassessmentDate} onChange={(e) => setNewPlan({ ...newPlan, reassessmentDate: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Meetings() {
  const { can, eid } = useAuth();
  const toast = useToast();
  const team = useTeam();
  const meetings = useCollection<{ employeeName: string; month: string; strengths: string; improvementAreas: string; nextGoals: string[]; heldByName: string; employeeAcknowledged: boolean; employeeFeedback: string }>('developmentMeetings', scoped(can, eid), `mt${can('manager')}`);
  const [f, setF] = useState({ employeeId: '', month: monthKey(localDate()), strengths: '', improvementAreas: '', employeeFeedback: '', trainingCompleted: '', nextGoals: '', managerRecommendations: '' });
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="اجتماع التطوير الشهري" subtitle="سجل منظم لكل موظف">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Field label="الموظف"><Select value={f.employeeId} onChange={(e) => setF({ ...f, employeeId: e.target.value })}><option value="">اختر…</option>{team.data.filter((e) => e.id !== eid).map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}</Select></Field>
            <Field label="الشهر"><Input type="month" value={f.month} onChange={(e) => setF({ ...f, month: e.target.value })} /></Field>
          </div>
          <Field label="نقاط القوة"><Textarea value={f.strengths} onChange={(e) => setF({ ...f, strengths: e.target.value })} /></Field>
          <Field label="مجالات التحسين"><Textarea value={f.improvementAreas} onChange={(e) => setF({ ...f, improvementAreas: e.target.value })} /></Field>
          <Field label="رأي الموظف"><Textarea value={f.employeeFeedback} onChange={(e) => setF({ ...f, employeeFeedback: e.target.value })} /></Field>
          <Field label="التدريب المكتمل"><Textarea value={f.trainingCompleted} onChange={(e) => setF({ ...f, trainingCompleted: e.target.value })} /></Field>
          <Field label="أهداف الشهر القادم (سطر لكل هدف)"><Textarea value={f.nextGoals} onChange={(e) => setF({ ...f, nextGoals: e.target.value })} /></Field>
          <Field label="توصيات المدير"><Textarea value={f.managerRecommendations} onChange={(e) => setF({ ...f, managerRecommendations: e.target.value })} /></Field>
          <Button loading={busy} disabled={!f.employeeId || !f.strengths || !f.improvementAreas} onClick={async () => {
            setBusy(true);
            try { await call('saveDevelopmentMeeting', { ...f, nextGoals: f.nextGoals.split('\n').filter(Boolean) }); toast('ok', 'تم حفظ الاجتماع'); setF({ ...f, strengths: '', improvementAreas: '', employeeFeedback: '', trainingCompleted: '', nextGoals: '', managerRecommendations: '' }); } catch (e) { toast('error', errorMessage(e)); }
            setBusy(false);
          }}>حفظ الاجتماع</Button>
        </div>
      </Card>
      <Card title="الاجتماعات المسجلة">
        {meetings.data.length === 0 ? <Empty title="لا توجد اجتماعات" /> : (
          <ul className="space-y-2">{[...meetings.data].sort((a, b) => b.month.localeCompare(a.month)).map((m) => (
            <li key={m.id} className="rounded-lg border border-line p-3 text-sm">
              <div className="flex justify-between"><b>{m.employeeName}</b><span className="num text-muted">{m.month}</span></div>
              <p className="text-muted">أهداف: {m.nextGoals.join('، ')}</p>
              <p className="text-xs">{m.employeeAcknowledged ? <Badge tone="ok">اطلع الموظف</Badge> : <Badge tone="gold">بانتظار اطلاع الموظف</Badge>} · {m.heldByName}</p>
            </li>))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Surprise() {
  const toast = useToast();
  const team = useTeam();
  const list = useCollection<{ employeeName: string; kindLabel: string; promptAr: string; status: string; assignedByName: string; dueBy?: string }>('surpriseAssessments', [], 'sa');
  const [f, setF] = useState({ employeeId: '', kind: 'menu_item', promptAr: '', dueBy: '' });
  const [cancel, setCancel] = useState<Record<string, string>>({});
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="إسناد تقييم مفاجئ" subtitle="لا يُشعَر الموظف به مسبقًا. يُنفَّذ عمليًا ويُسجَّل من صفحة التقييم العملي.">
        <div className="space-y-3">
          <Field label="الموظف"><Select value={f.employeeId} onChange={(e) => setF({ ...f, employeeId: e.target.value })}><option value="">اختر…</option>{team.data.filter((e) => e.status === 'active').map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}</Select></Field>
          <Field label="النوع"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="menu_item">شرح صنف عشوائي من المنيو</option><option value="difficult_guest">التعامل مع ضيف صعب</option><option value="service_demo">عرض خطوات الخدمة</option><option value="food_safety">تحديد خطر على سلامة الغذاء</option></Select></Field>
          <Field label="المطلوب (اختياري)" hint="يُولَّد تلقائيًا لصنف المنيو إذا تُرك فارغًا"><Textarea value={f.promptAr} onChange={(e) => setF({ ...f, promptAr: e.target.value })} /></Field>
          <Field label="قبل تاريخ"><Input type="date" value={f.dueBy} onChange={(e) => setF({ ...f, dueBy: e.target.value })} /></Field>
          <Button disabled={!f.employeeId} onClick={async () => { try { const r = await call<{ promptAr: string }>('assignSurpriseAssessment', f); toast('ok', `تم الإسناد: ${r.promptAr}`); } catch (e) { toast('error', errorMessage(e)); } }}><Zap className="size-4" />إسناد</Button>
        </div>
      </Card>
      <Card title="التقييمات المفاجئة">
        <ul className="space-y-2">{list.data.map((s) => (
          <li key={s.id} className="rounded-lg border border-line p-3 text-sm">
            <div className="flex justify-between gap-2"><b>{s.employeeName}</b><Badge tone={s.status === 'assigned' ? 'gold' : s.status === 'completed' ? 'ok' : 'neutral'}>{{ assigned: 'مُسند', completed: 'مكتمل', cancelled: 'ملغى' }[s.status]}</Badge></div>
            <p className="text-muted">{s.kindLabel}: {s.promptAr}</p>
            {s.status === 'assigned' && <div className="mt-2 flex gap-2"><Input placeholder="سبب الإلغاء" value={cancel[s.id] ?? ''} onChange={(e) => setCancel({ ...cancel, [s.id]: e.target.value })} /><Button size="sm" variant="secondary" disabled={!cancel[s.id]} onClick={() => call('cancelSurpriseAssessment', { id: s.id, reason: cancel[s.id] }).catch((e) => toast('error', errorMessage(e)))}>إلغاء</Button></div>}
          </li>))}
        </ul>
      </Card>
    </div>
  );
}

function Assign() {
  const kpiOn = useKpiOn();
  const { can } = useAuth();
  const toast = useToast();
  const team = useTeam();
  const tpls = useCollection<ExamTemplate>('examTemplates', [where('active', '==', true)], 'tp');
  const [f, setF] = useState({ employeeIds: [] as string[], kind: 'lesson', refId: '', titleAr: '', dueDate: '', minutes: 15 });
  const refs = useMemo(() => f.kind === 'lesson' ? LEARNING_PATHS.flatMap((p) => p.lessons.map((l) => ({ id: `${p.id}/${l.id}`, label: `${p.titleAr}: ${l.titleAr}` })))
    : f.kind === 'menu_category' ? MENU_CATEGORIES.filter((c) => c.group !== 'addons').map((c) => ({ id: c.id, label: c.nameAr }))
      : f.kind === 'exam' ? tpls.data.map((t) => ({ id: t.id, label: t.titleAr })) : [], [f.kind, tpls.data]);
  return (
    <Card title="إسناد تدريب" subtitle={kpiOn ? 'الاختبارات الأكاديمية المُسندة هي ما يدخل مكوّن الأكاديمية في KPI (أول محاولة فقط)' : 'اختار درس أو قسم منيو أو اختبار وأسنده للموظف'} actions={can('manager') && <Button size="sm" variant="secondary" onClick={async () => { try { const r = await call<{ created: number; week: string }>('runWeeklyTrainingNow'); toast('ok', `تم توليد ${r.created} نشاطًا للأسبوع ${r.week}`); } catch (e) { toast('error', errorMessage(e)); } }}><Zap className="size-4" />توليد التدريب الأسبوعي الآن</Button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="نوع التدريب"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value, refId: '' })}><option value="lesson">درس من الأكاديمية</option><option value="menu_category">قسم من المنيو</option><option value="exam">اختبار</option><option value="custom">نشاط مخصص</option></Select></Field>
        {f.kind !== 'custom' && <Field label="المحتوى"><Select value={f.refId} onChange={(e) => setF({ ...f, refId: e.target.value, titleAr: refs.find((r) => r.id === e.target.value)?.label ?? f.titleAr })}><option value="">اختر…</option>{refs.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</Select></Field>}
        <Field label="العنوان"><Input value={f.titleAr} onChange={(e) => setF({ ...f, titleAr: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-2"><Field label="المدة (دقيقة)"><Input type="number" value={f.minutes} onChange={(e) => setF({ ...f, minutes: Number(e.target.value) })} /></Field><Field label="حتى تاريخ"><Input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></Field></div>
      </div>
      <p className="mt-3 mb-1 text-sm font-bold">الموظفون</p>
      <div className="grid max-h-52 gap-1 overflow-y-auto rounded-lg border border-line p-2 sm:grid-cols-3">{team.data.filter((e) => e.status === 'active').map((e) => <Checkbox key={e.id} checked={f.employeeIds.includes(e.id)} onChange={(v) => setF({ ...f, employeeIds: v ? [...f.employeeIds, e.id] : f.employeeIds.filter((x) => x !== e.id) })} label={e.fullName} />)}</div>
      <Button className="mt-3" disabled={!f.employeeIds.length || !f.titleAr} onClick={async () => {
        try { const link = f.kind === 'lesson' ? `/academy/${f.refId}` : f.kind === 'menu_category' ? `/menu/flashcards?category=${f.refId}` : f.kind === 'exam' ? '/exams' : undefined; const r = await call<{ created: number }>('assignTraining', { ...f, link }); toast('ok', `تم إسناد ${r.created}`); } catch (e) { toast('error', errorMessage(e)); }
      }}>إسناد</Button>
    </Card>
  );
}

function Assessments() {
  const kpiOn = useKpiOn();
  const { can, eid, role, user } = useAuth();
  const toast = useToast();
  const month = monthKey(localDate());
  const [m, setM] = useState(month);
  const list = useCollection<{ employeeName: string; templateTitle: string; date: string; type: string; percent: number; evaluatorName: string; evaluatorUid: string; status: string; countsTowardKpi: boolean; amendments?: unknown[] }>('practicalAssessments', [...scoped(can, eid), where('month', '==', m)], `as${m}${can('manager')}`);
  const [voiding, setVoiding] = useState<{ id: string; reason: string } | null>(null);
  return (
    <Card title="التقييمات العملية" actions={<Input type="month" value={m} onChange={(e) => setM(e.target.value)} className="w-44" />}>
      <Table head={['الموظف', 'النموذج', 'النوع', 'التاريخ', 'النتيجة', 'المقيم', ...(kpiOn ? ['KPI'] : []), '']} empty={!list.data.length}>
        {list.data.map((a) => (
          <tr key={a.id} className={a.status === 'voided' ? 'opacity-50' : ''}>
            <td className="px-3 py-2 font-semibold">{a.employeeName}</td><td className="px-3 py-2">{a.templateTitle}</td>
            <td className="px-3 py-2">{{ observation: 'ملاحظة', monthly: 'شهري', surprise: 'مفاجئ', final_practical: 'نهائي' }[a.type]}</td>
            <td className="px-3 py-2 num">{a.date}</td><td className="px-3 py-2 num font-bold">{fmtPct(a.percent)}</td><td className="px-3 py-2">{a.evaluatorName}</td>
            {kpiOn && <td className="px-3 py-2">{a.countsTowardKpi ? '✔' : '—'}</td>}
            <td className="px-3 py-2">{a.status !== 'voided' && (a.evaluatorUid === user?.uid || role === 'gm') && <Button size="sm" variant="ghost" onClick={() => setVoiding({ id: a.id, reason: '' })}>إلغاء</Button>}{(a.amendments?.length ?? 0) > 0 && <Badge tone="gold">معدّل</Badge>}</td>
          </tr>
        ))}
      </Table>
      <p className="mt-2 text-xs text-muted">لا يمكن تعديل تقييم مُقيِّم آخر إلا بواسطة الإدارة العليا عبر مسار مُسجَّل في سجل التدقيق.</p>
      {voiding && <Modal open onClose={() => setVoiding(null)} title="إلغاء تقييم" footer={<Button variant="danger" disabled={!voiding.reason} onClick={async () => { try { await call('amendPracticalAssessment', { id: voiding.id, action: 'void', reason: voiding.reason }); toast('ok', 'تم الإلغاء'); setVoiding(null); } catch (e) { toast('error', errorMessage(e)); } }}>تأكيد</Button>}>
        <Field label="السبب (يُحفظ في سجل التدقيق)"><Textarea value={voiding.reason} onChange={(e) => setVoiding({ ...voiding, reason: e.target.value })} /></Field>
      </Modal>}
    </Card>
  );
}

export default function ManageDevelopment() {
  const { can } = useAuth();
  const [tab, setTab] = useState<Tab>('plans');
  const tabs: { id: Tab; label: string }[] = [{ id: 'plans', label: 'خطط التحسين' }, { id: 'meetings', label: 'اجتماعات التطوير' }, { id: 'assign', label: 'إسناد تدريب' }, { id: 'assessments', label: 'التقييمات العملية' }];
  if (can('manager')) tabs.splice(2, 0, { id: 'surprise', label: 'التقييمات المفاجئة' });
  return (
    <div>
      <PageHeader title="إدارة التطوير المستمر" subtitle="دورة تعلم مستمرة: تدريب أسبوعي، ملاحظات، تقييمات مفاجئة، اجتماعات شهرية، وخطط تحسين" icon={<Workflow className="size-6" />} />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'plans' && <Plans />}
      {tab === 'meetings' && <Meetings />}
      {tab === 'surprise' && <Surprise />}
      {tab === 'assign' && <Assign />}
      {tab === 'assessments' && <Assessments />}
    </div>
  );
}
