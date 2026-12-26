import { useEffect, useMemo, useState } from 'react';
import { useBranch } from '@/lib/branch';
import { useSearchParams } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { ClipboardCheck } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection, useDocData, useRestaurantProfile } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Checkbox, Field, Input, PageHeader, Select, Textarea, cx, useToast } from '@/components/ui';
import { withStyleCompetencies } from '@shared/serviceStyleContent';
import { usedStyles } from '@shared/profile';
import { PRACTICAL_TEMPLATES, PRACTICAL_CATEGORIES, RUBRIC, scoreAssessment, templateForPosition, type Competency } from '@shared/practical';
import { familyOfPosition, positionById } from '@shared/roles';
import { localDate } from '@shared/dates';
import { fmtPct } from '@/lib/format';
import type { EmployeeDoc } from '@shared/types';

export default function Evaluate() {
  const { can, eid, employee: me } = useAuth();
  const [params] = useSearchParams();
  const toast = useToast();
  const emps = useCollection<EmployeeDoc>('employees', can('manager') ? [] : [where('supervisorId', '==', eid ?? '')], `ev${can('manager')}`);
  const custom = useDocData<Record<string, { competencies: Competency[] }>>('systemSettings/practicalTemplates');
  const [employeeId, setEmployeeId] = useState(params.get('employee') ?? '');
  const { inBranch } = useBranch();
  const emp = emps.data.find((e) => e.id === employeeId);
  const [templateId, setTemplateId] = useState('');
  useEffect(() => { if (emp) setTemplateId(templateForPosition(emp.positionId, familyOfPosition(emp.positionId)).id); }, [emp]);
  const tpl = PRACTICAL_TEMPLATES.find((t) => t.id === templateId);
  const { profile } = useRestaurantProfile();
  const competencies: Competency[] = useMemo(() => withStyleCompetencies(templateId, (tpl && custom.data?.[tpl.id]?.competencies) || tpl?.competencies || [], usedStyles(profile)), [templateId, tpl, custom.data, profile]);
  const surprises = useCollection<{ employeeId: string; promptAr: string; kindLabel: string; status: string }>(employeeId ? 'surpriseAssessments' : null, can('manager') ? [where('employeeId', '==', employeeId), where('status', '==', 'assigned')] : [where('supervisorId', '==', eid ?? ''), where('status', '==', 'assigned')], `sp${employeeId}`);
  const [f, setF] = useState({ type: 'observation', date: localDate(), shift: '', observedSkill: '', specificBehavior: '', notes: '', recommendation: '', countsTowardKpi: true, surpriseId: '' });
  const [ratings, setRatings] = useState<Record<string, { rating: number | null; evidence: string }>>({});
  const [busy, setBusy] = useState(false);
  const score = useMemo(() => scoreAssessment(competencies, Object.entries(ratings).map(([competencyId, r]) => ({ competencyId, rating: r.rating }))), [competencies, ratings]);
  const mySurprises = surprises.data.filter((s) => s.employeeId === employeeId);

  async function submit() {
    setBusy(true);
    try {
      const r = await call<{ percent: number; proposedPlans: number }>('submitPracticalAssessment', {
        employeeId, templateId, ...f, surpriseId: f.type === 'surprise' ? f.surpriseId : null,
        ratings: Object.entries(ratings).map(([competencyId, x]) => ({ competencyId, rating: x.rating, evidence: x.evidence })),
      });
      toast('ok', `تم حفظ التقييم (${r.percent}%)${r.proposedPlans ? ` واقتراح ${r.proposedPlans} خطة تطوير للمراجعة` : ''}`);
      setRatings({}); setF({ ...f, observedSkill: '', specificBehavior: '', notes: '', recommendation: '', surpriseId: '' });
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader title="تقييم عملي / ملاحظة أثناء الوردية" subtitle="نماذج حسب الوظيفة مع معيار تقييم موحد (1–5) ودليل سلوكي لكل تقييم" icon={<ClipboardCheck className="size-6" />} />
      <Card>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="الموظف"><Select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}><option value="">اختر…</option>{emps.data.filter(inBranch).filter((e) => e.id !== eid && e.status !== 'suspended' && e.accessRole !== 'gm').map((e) => <option key={e.id} value={e.id}>{e.fullName} — {positionById(e.positionId)?.titleAr}</option>)}</Select></Field>
          <Field label="نموذج التقييم"><Select value={templateId} onChange={(e) => { setTemplateId(e.target.value); setRatings({}); }}><option value="">اختر…</option>{PRACTICAL_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.titleAr}</option>)}</Select></Field>
          <Field label="نوع التقييم"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="observation">ملاحظة أثناء الوردية</option><option value="monthly">تقييم عملي شهري</option><option value="surprise">تقييم مفاجئ (مُسند)</option><option value="final_practical">تقييم عملي نهائي</option></Select></Field>
          <div className="grid grid-cols-2 gap-2"><Field label="التاريخ"><Input type="date" max={localDate()} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field><Field label="الوردية"><Input placeholder="صباحي/مسائي" value={f.shift} onChange={(e) => setF({ ...f, shift: e.target.value })} /></Field></div>
          {f.type === 'surprise' && <Field label="التقييم المفاجئ المرتبط" className="sm:col-span-2"><Select value={f.surpriseId} onChange={(e) => setF({ ...f, surpriseId: e.target.value })}><option value="">اختر…</option>{mySurprises.map((s) => <option key={s.id} value={s.id}>{s.kindLabel}: {s.promptAr}</option>)}</Select></Field>}
        </div>
        <p className="mt-3 text-xs text-muted">المُقيِّم: <b>{me?.fullName}</b> — يُسجَّل تلقائيًا من الحساب ولا يمكن تغييره.</p>
        {tpl && <p className="mt-1 text-xs text-muted">مصدر المعايير: {tpl.sourceAr}</p>}
      </Card>

      {tpl && emp && (
        <>
          <Card className="mt-4" title="معيار التقييم الموحد">
            <div className="grid gap-2 sm:grid-cols-5 text-xs">{RUBRIC.map((r) => <div key={r.score} className="rounded-lg bg-surface-2 p-2"><p className="font-bold"><span className="num">{r.score}</span> — {r.labelAr}</p><p className="text-muted">{r.descriptorAr}</p></div>)}</div>
          </Card>
          <div className="mt-4 space-y-3">
            {competencies.map((c) => (
              <Card key={c.id}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><p className="font-bold">{c.labelAr} <Badge tone="neutral"><span className="num">{c.weight}</span>%</Badge></p><p className="text-xs text-muted">{PRACTICAL_CATEGORIES[c.category]} · لاحظ: {c.observeAr}</p></div>
                  <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => setRatings({ ...ratings, [c.id]: { rating: ratings[c.id]?.rating === n ? null : n, evidence: ratings[c.id]?.evidence ?? '' } })} className={cx('size-9 rounded-lg border font-bold num', ratings[c.id]?.rating === n ? (n <= 2 ? 'bg-crimson text-white border-crimson' : 'bg-teal text-white border-teal dark:text-[#14171a]') : 'border-line')} aria-label={`تقييم ${n}`}>{n}</button>)}</div>
                </div>
                {ratings[c.id]?.rating != null && <Input className="mt-2" placeholder="الدليل: ماذا رأيت تحديدًا؟" value={ratings[c.id]?.evidence ?? ''} onChange={(e) => setRatings({ ...ratings, [c.id]: { ...ratings[c.id], evidence: e.target.value } })} />}
              </Card>
            ))}
          </div>
          <Card className="mt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="المهارة الملاحظة"><Input value={f.observedSkill} onChange={(e) => setF({ ...f, observedSkill: e.target.value })} /></Field>
              <Field label="السلوك المحدد (دليل إلزامي)"><Textarea value={f.specificBehavior} onChange={(e) => setF({ ...f, specificBehavior: e.target.value })} placeholder="مثال: نسي سؤال الضيف عن صوص صدور الدجاج على طاولة 12" /></Field>
              <Field label="ملاحظات داعمة"><Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
              <Field label="توصية للتحسين"><Textarea value={f.recommendation} onChange={(e) => setF({ ...f, recommendation: e.target.value })} /></Field>
            </div>
            {profile.evalMode !== 'none' && <div className="mt-3"><Checkbox checked={f.countsTowardKpi} onChange={(v) => setF({ ...f, countsTowardKpi: v })} label="يُحتسب في KPI الشهري (التقييمات المتعددة تُحسب بالمتوسط لا بالجمع)" /></div>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm">النتيجة الحالية: <b className="num text-xl">{fmtPct(score.percent)}</b> <span className="text-muted text-xs">(المتوسط الموزون للكفاءات المقيمة؛ التقييم ÷ 5)</span></p>
              <Button loading={busy} disabled={!f.observedSkill || !f.specificBehavior || score.percent == null || (f.type === 'surprise' && !f.surpriseId)} onClick={submit}>حفظ التقييم</Button>
            </div>
            {Object.values(ratings).some((r) => r.rating != null && r.rating <= 2) && <div className="mt-3"><Alert tone="info">سيقترح النظام خطة تطوير للكفاءات الضعيفة (≤ 2) لمراجعة المدير — وليست إجراءً تأديبيًا.</Alert></div>}
          </Card>
        </>
      )}
    </div>
  );
}
