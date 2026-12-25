import { useMemo, useState } from 'react';
import { where } from 'firebase/firestore';
import { FileCheck2, Plus, Trash2, Pencil, KeyRound, DoorOpen, DoorClosed, RefreshCw } from 'lucide-react';
import { useCollection, useExamTemplates, useQuestionBank } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { ALL, useBranch } from '@/lib/branch';
import { localDate } from '@shared/dates';
import { Alert, Badge, Button, Card, Checkbox, Field, Input, Modal, PageHeader, Select, Table, Tabs, Textarea, useToast } from '@/components/ui';
import { COMPETENCIES, EXAM_KINDS, DIFFICULTY_LABELS, type ExamTemplate, type PoolRule, type ExamKind } from '@shared/exam';
import { ROLE_FAMILIES, type RoleFamily } from '@shared/roles';
import type { EmployeeDoc } from '@shared/types';

const EMPTY: Partial<ExamTemplate> = { titleAr: '', kind: 'monthly', mode: 'official', roleFamilies: ['all'], pools: [{ competency: 'menu', count: 10 }], durationSeconds: 900, passingPercent: 70, maxAttempts: 1, shuffleChoices: true, oralFollowUps: 2, reviewAfterSubmit: true, supervisedOnly: false, active: true };
const PRESETS: { label: string; t: Partial<ExamTemplate> }[] = [
  { label: 'الاختبار الشهري (منيو + خدمة)', t: { ...EMPTY, titleAr: 'الاختبار الشهري', pools: [{ competency: 'menu', difficulty: 1, count: 5 }, { competency: 'menu', difficulty: 2, count: 5 }, { competency: 'menu', difficulty: 3, count: 3 }, { competency: 'service', count: 3 }, { competency: 'guest_last', count: 2 }, { competency: 'haccp', count: 2 }] } },
  { label: 'تحدي ساعة الذروة الرسمي (60 ثانية)', t: { ...EMPTY, titleAr: 'تحدي ساعة الذروة الرسمي', kind: 'rush', durationSeconds: 60, oralFollowUps: 0, reviewAfterSubmit: true, pools: [{ competency: 'menu', difficulty: 1, count: 10 }, { competency: 'menu', difficulty: 2, count: 10 }] } },
  { label: 'الاختبار النهائي (سفير السعادة)', t: { ...EMPTY, titleAr: 'الاختبار النهائي – سفير السعادة', kind: 'final', maxAttempts: 2, durationSeconds: 1800, passingPercent: 80, supervisedOnly: true, pools: [{ competency: 'menu', count: 10 }, { competency: 'service', count: 5 }, { competency: 'guest_last', count: 5 }, { competency: 'sales', count: 5 }, { competency: 'haccp', count: 5 }] } },
];

function TemplateEditor({ init, onClose }: { init: Partial<ExamTemplate>; onClose: () => void }) {
  const [t, setT] = useState<Partial<ExamTemplate>>(init);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const setPool = (i: number, p: Partial<PoolRule>) => setT({ ...t, pools: t.pools!.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  async function save() {
    setBusy(true);
    try { await call('upsertExamTemplate', { template: t }); toast('ok', 'تم حفظ الاختبار'); onClose(); } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  const fams = t.roleFamilies ?? ['all'];
  return (
    <Modal open wide onClose={onClose} title={t.id ? 'تعديل اختبار' : 'اختبار جديد'} footer={<><Button variant="secondary" onClick={onClose}>إلغاء</Button><Button loading={busy} onClick={save}>حفظ</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="العنوان" className="sm:col-span-2"><Input value={t.titleAr} onChange={(e) => setT({ ...t, titleAr: e.target.value })} /></Field>
        <Field label="النوع"><Select value={t.kind} onChange={(e) => setT({ ...t, kind: e.target.value as ExamKind })}>{Object.entries(EXAM_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="الوضع" hint="الرسمي فقط يدخل في KPI"><Select value={t.mode} onChange={(e) => setT({ ...t, mode: e.target.value as 'official' })}><option value="official">رسمي</option><option value="practice">تدريبي</option></Select></Field>
        <Field label="المدة (دقائق)"><Input type="number" min={1} value={Math.round((t.durationSeconds ?? 60) / 60 * 10) / 10} onChange={(e) => setT({ ...t, durationSeconds: Math.round(Number(e.target.value) * 60) })} /></Field>
        <Field label="درجة النجاح %"><Input type="number" value={t.passingPercent} onChange={(e) => setT({ ...t, passingPercent: Number(e.target.value) })} /></Field>
        <Field label="عدد المحاولات" hint={t.kind === 'final' ? 'على مدار الخدمة' : 'في الشهر'}><Input type="number" min={1} value={t.maxAttempts} onChange={(e) => setT({ ...t, maxAttempts: Number(e.target.value) })} /></Field>
        <Field label="أسئلة متابعة شفهية"><Input type="number" min={0} max={5} value={t.oralFollowUps} onChange={(e) => setT({ ...t, oralFollowUps: Number(e.target.value) })} /></Field>
      </div>
      <div className="mt-3 flex flex-wrap gap-4">
        <Checkbox checked={!!t.shuffleChoices} onChange={(v) => setT({ ...t, shuffleChoices: v })} label="خلط الاختيارات" />
        <Checkbox checked={!!t.reviewAfterSubmit} onChange={(v) => setT({ ...t, reviewAfterSubmit: v })} label="عرض المراجعة بعد التسليم" />
        <Checkbox checked={!!t.supervisedOnly} onChange={(v) => setT({ ...t, supervisedOnly: v })} label="جلسة مراقبة فقط" />
        <Checkbox checked={t.active !== false} onChange={(v) => setT({ ...t, active: v })} label="مفعّل" />
      </div>
      <p className="mt-4 mb-2 text-sm font-bold">الوظائف المستهدفة</p>
      <div className="flex flex-wrap gap-3">
        <Checkbox checked={fams.includes('all')} onChange={(v) => setT({ ...t, roleFamilies: v ? ['all'] : [] })} label="الجميع" />
        {Object.entries(ROLE_FAMILIES).map(([k, v]) => <Checkbox key={k} disabled={fams.includes('all')} checked={fams.includes(k as RoleFamily)} onChange={(c) => setT({ ...t, roleFamilies: c ? [...fams.filter((x) => x !== 'all'), k as RoleFamily] : fams.filter((x) => x !== k) })} label={v.ar} />)}
      </div>
      <p className="mt-4 mb-2 text-sm font-bold">مجمعات الأسئلة (توزيع الموضوعات والصعوبة ثابت لكل نسخة)</p>
      <div className="space-y-2">
        {t.pools?.map((p, i) => (
          <div key={i} className="grid grid-cols-[1fr_120px_80px_40px] gap-2">
            <Select value={p.competency} onChange={(e) => setPool(i, { competency: e.target.value })}>{Object.entries(COMPETENCIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            <Select value={p.difficulty ?? ''} onChange={(e) => setPool(i, { difficulty: e.target.value ? (Number(e.target.value) as 1) : undefined })}><option value="">أي صعوبة</option>{[1, 2, 3].map((d) => <option key={d} value={d}>{DIFFICULTY_LABELS[d as 1]}</option>)}</Select>
            <Input type="number" min={1} value={p.count} onChange={(e) => setPool(i, { count: Number(e.target.value) })} />
            <Button variant="ghost" size="sm" onClick={() => setT({ ...t, pools: t.pools!.filter((_, j) => j !== i) })} aria-label="حذف"><Trash2 className="size-4" /></Button>
          </div>
        ))}
        <Button variant="secondary" size="sm" onClick={() => setT({ ...t, pools: [...(t.pools ?? []), { competency: 'menu', count: 5 }] })}><Plus className="size-4" />إضافة مجمع</Button>
      </div>
    </Modal>
  );
}

function Events({ tpls, emps }: { tpls: (ExamTemplate & { id: string })[]; emps: (EmployeeDoc & { id: string })[] }) {
  const all = useCollection<{ titleAr: string; templateId: string; invitees: string[]; present: string[]; status: string; createdAt: unknown }>('examEvents', [], 'ev');
  const { selected } = useBranch();
  // One branch on screen: only the sessions its own people are invited to.
  const events = { data: selected === ALL ? all.data : all.data.filter((ev) => ev.invitees.some((id) => emps.some((e) => e.id === id))) };
  const [form, setForm] = useState({ templateId: '', titleAr: '', invitees: [] as string[] });
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const act = async (eventId: string, action: string, employeeId?: string) => {
    try { const r = await call<{ accessCode?: string }>('manageExamEvent', { eventId, action, employeeId }); if (r.accessCode) setCodes({ ...codes, [eventId]: r.accessCode }); } catch (e) { toast('error', errorMessage(e)); }
  };
  return (
    <div className="space-y-4">
      <Card title="جلسة اختبار جماعية بإشراف المدير" subtitle="تأكيد الحضور يدويًا + رمز دخول يُعلن داخل القاعة لضمان استخدام أجهزة تحت الإشراف">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="الاختبار"><Select value={form.templateId} onChange={(e) => setForm({ ...form, templateId: e.target.value })}><option value="">اختر…</option>{tpls.map((t) => <option key={t.id} value={t.id}>{t.titleAr}</option>)}</Select></Field>
          <Field label="عنوان الجلسة"><Input value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} /></Field>
        </div>
        <p className="mt-3 mb-1 text-sm font-bold">المدعوون</p>
        <div className="grid max-h-48 gap-1 overflow-y-auto rounded-lg border border-line p-2 sm:grid-cols-3">
          {emps.filter((e) => e.status === 'active').map((e) => <Checkbox key={e.id} checked={form.invitees.includes(e.id)} onChange={(v) => setForm({ ...form, invitees: v ? [...form.invitees, e.id] : form.invitees.filter((x) => x !== e.id) })} label={e.fullName} />)}
        </div>
        <Button className="mt-3" loading={busy} disabled={!form.templateId || !form.invitees.length} onClick={async () => {
          setBusy(true);
          try { const r = await call<{ id: string; accessCode: string }>('createExamEvent', form); setCodes({ ...codes, [r.id]: r.accessCode }); toast('ok', 'تم إنشاء الجلسة'); setForm({ templateId: '', titleAr: '', invitees: [] }); } catch (e) { toast('error', errorMessage(e)); }
          setBusy(false);
        }}>إنشاء الجلسة</Button>
      </Card>
      {events.data.map((ev) => (
        <Card key={ev.id} title={ev.titleAr} subtitle={`${ev.present.length}/${ev.invitees.length} حاضر`} actions={<>
          <Badge tone={ev.status === 'open' ? 'ok' : ev.status === 'closed' ? 'neutral' : 'gold'}>{ev.status === 'open' ? 'مفتوحة' : ev.status === 'closed' ? 'مغلقة' : 'مجدولة'}</Badge>
          <Button size="sm" variant="secondary" onClick={() => act(ev.id, 'get_code')}><KeyRound className="size-4" />الرمز</Button>
          <Button size="sm" variant="secondary" onClick={() => act(ev.id, 'rotate_code')}><RefreshCw className="size-4" />رمز جديد</Button>
          {ev.status !== 'open' ? <Button size="sm" onClick={() => act(ev.id, 'open')}><DoorOpen className="size-4" />فتح</Button> : <Button size="sm" variant="danger" onClick={() => act(ev.id, 'close')}><DoorClosed className="size-4" />إغلاق</Button>}
        </>}>
          {codes[ev.id] && <p className="mb-3 text-center text-4xl font-extrabold tracking-[0.3em] num text-teal" dir="ltr">{codes[ev.id]}</p>}
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ev.invitees.map((id) => {
              const e = emps.find((x) => x.id === id);
              const here = ev.present.includes(id);
              return <div key={id} className="flex items-center justify-between rounded-lg border border-line p-2 text-sm"><span>{e?.fullName ?? id}</span><Button size="sm" variant={here ? 'primary' : 'secondary'} onClick={() => act(ev.id, here ? 'absent' : 'present', id)}>{here ? 'حاضر ✔' : 'تأكيد الحضور'}</Button></div>;
            })}
          </div>
        </Card>
      ))}
    </div>
  );
}

function PaperEntry({ emps }: { emps: (EmployeeDoc & { id: string })[] }) {
  const [f, setF] = useState({ employeeId: '', titleAr: '', kind: 'monthly', percent: '', menuCorrect: '', menuTotal: '', date: localDate(), notes: '' });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <Card title="إدخال نتيجة اختبار ورقي" subtitle="يُسجَّل كاختبار رسمي مع اسم من أدخله في سجل التدقيق">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="الموظف"><Select value={f.employeeId} onChange={(e) => setF({ ...f, employeeId: e.target.value })}><option value="">اختر…</option>{emps.map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}</Select></Field>
        <Field label="عنوان الاختبار"><Input value={f.titleAr} onChange={(e) => setF({ ...f, titleAr: e.target.value })} /></Field>
        <Field label="النوع"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{['monthly', 'final', 'surprise', 'micro'].map((k) => <option key={k} value={k}>{EXAM_KINDS[k as ExamKind]}</option>)}</Select></Field>
        <Field label="النسبة %"><Input type="number" min={0} max={100} value={f.percent} onChange={(e) => setF({ ...f, percent: e.target.value })} /></Field>
        <Field label="أسئلة المنيو الصحيحة (اختياري)"><Input type="number" value={f.menuCorrect} onChange={(e) => setF({ ...f, menuCorrect: e.target.value })} /></Field>
        <Field label="إجمالي أسئلة المنيو (اختياري)"><Input type="number" value={f.menuTotal} onChange={(e) => setF({ ...f, menuTotal: e.target.value })} /></Field>
        <Field label="التاريخ"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="ملاحظات"><Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
      <Button className="mt-3" loading={busy} disabled={!f.employeeId || !f.titleAr || f.percent === ''} onClick={async () => {
        setBusy(true);
        try { await call('recordPaperExam', { ...f, percent: Number(f.percent), menuCorrect: Number(f.menuCorrect || 0), menuTotal: Number(f.menuTotal || 0) }); toast('ok', 'تم تسجيل النتيجة'); setF({ ...f, percent: '', menuCorrect: '', menuTotal: '', notes: '' }); } catch (e) { toast('error', errorMessage(e)); }
        setBusy(false);
      }}>تسجيل</Button>
    </Card>
  );
}

export default function ExamAdmin() {
  const [tab, setTab] = useState<'templates' | 'events' | 'paper' | 'coverage'>('templates');
  const tpls = useExamTemplates([], 't');
  const emps = useCollection<EmployeeDoc>('employees', [], 'e');
  const approved = useQuestionBank([where('status', '==', 'approved')], 'ap');
  const [edit, setEdit] = useState<Partial<ExamTemplate> | null>(null);
  const coverage = useMemo(() => {
    const m: Record<string, Record<number, number>> = {};
    approved.data.forEach((q) => { (m[q.competency] ??= { 1: 0, 2: 0, 3: 0 })[q.difficulty]++; });
    return m;
  }, [approved.data]);
  return (
    <div>
      <PageHeader title="إدارة الاختبارات" icon={<FileCheck2 className="size-6" />} actions={tab === 'templates' && <Button onClick={() => setEdit(EMPTY)}><Plus className="size-4" />اختبار جديد</Button>} />
      <Tabs tabs={[{ id: 'templates', label: 'نماذج الاختبارات', count: tpls.data.length }, { id: 'events', label: 'جلسات المراقبة' }, { id: 'paper', label: 'اختبار ورقي' }, { id: 'coverage', label: 'تغطية بنك الأسئلة' }]} value={tab} onChange={setTab} />
      {tab === 'templates' && (
        <>
          <div className="mb-3 flex flex-wrap gap-2">{PRESETS.map((p) => <Button key={p.label} size="sm" variant="secondary" onClick={() => setEdit(p.t)}><Plus className="size-4" />{p.label}</Button>)}</div>
          <Table head={['العنوان', 'النوع', 'الوضع', 'الأسئلة', 'المدة', 'المحاولات', 'الحالة', '']} empty={!tpls.data.length}>
            {tpls.data.map((t) => (
              <tr key={t.id}>
                <td className="px-3 py-2 font-semibold">{t.titleAr}{t.supervisedOnly && <Badge tone="gold" className="ms-1">بإشراف</Badge>}</td>
                <td className="px-3 py-2">{EXAM_KINDS[t.kind]}</td>
                <td className="px-3 py-2">{t.mode === 'official' ? 'رسمي' : 'تدريبي'}</td>
                <td className="px-3 py-2 num">{t.pools.reduce((s, p) => s + p.count, 0)}</td>
                <td className="px-3 py-2 num">{Math.round(t.durationSeconds / 60 * 10) / 10} د</td>
                <td className="px-3 py-2 num">{t.maxAttempts}</td>
                <td className="px-3 py-2">{t.active ? <Badge tone="ok">مفعل</Badge> : <Badge>متوقف</Badge>}</td>
                <td className="px-3 py-2"><Button size="sm" variant="ghost" onClick={() => setEdit(t)}><Pencil className="size-4" /></Button></td>
              </tr>
            ))}
          </Table>
        </>
      )}
      {tab === 'events' && <Events tpls={tpls.data} emps={emps.data} />}
      {tab === 'paper' && <PaperEntry emps={emps.data} />}
      {tab === 'coverage' && (
        <Card title="عدد الأسئلة المعتمدة حسب الكفاءة والصعوبة" subtitle="يجب أن يغطي البنك كل مجمعات الاختبارات الرسمية لإنتاج نسخ متكافئة ومختلفة">
          <Alert tone="info">يُنصح بأن يكون عدد الأسئلة المعتمدة في كل مجمع ضعف العدد المطلوب على الأقل لتوليد نسخ مختلفة لكل موظف.</Alert>
          <div className="mt-3"><Table head={['الكفاءة', 'سهل', 'متوسط', 'صعب']}>
            {Object.entries(COMPETENCIES).map(([k, v]) => <tr key={k}><td className="px-3 py-2">{v}</td>{[1, 2, 3].map((d) => <td key={d} className="px-3 py-2 num">{coverage[k]?.[d] ?? 0}</td>)}</tr>)}
          </Table></div>
        </Card>
      )}
      {edit && <TemplateEditor init={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
