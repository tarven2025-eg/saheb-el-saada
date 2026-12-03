import { useEffect, useState } from 'react';
import { ClipboardList, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useDocData } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Button, Card, Checkbox, PageHeader, Progress, Tabs, Textarea, useToast } from '@/components/ui';
import { checklistFor, checklistId, CHECKLIST_KINDS, type ChecklistKind } from '@shared/checklists';
import { focusOf } from '@shared/positionFocus';
import { localDate } from '@shared/dates';

export default function Checklist() {
  const { eid, employee } = useAuth();
  const toast = useToast();
  const hour = new Date().getHours();
  const [kind, setKind] = useState<ChecklistKind>(hour >= 4 && hour < 15 ? 'open' : 'close');
  const items = checklistFor(employee?.positionId)[kind];
  const date = localDate();
  const saved = useDocData<{ done: string[]; missing: string[]; note?: string | null }>(eid ? `shiftChecklists/${checklistId(eid, date, kind)}` : null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setDone(new Set(items.map((t, i) => (saved.data?.done?.includes(t) ? i : -1)).filter((i) => i >= 0)));
    setNote(saved.data?.note ?? '');
  }, [saved.data, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit() {
    setBusy(true);
    try {
      const r = await call<{ missing: number }>('submitChecklist', { kind, done: [...done], note });
      toast(r.missing ? 'info' : 'ok', r.missing ? `اتسجلت — فاضل ${r.missing} بند، المشرف هيشوفهم` : 'تمام! كل البنود خلصانة 👏');
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title="شيك ليست الوردية" subtitle={`${focusOf(employee?.positionId).labelAr} — اعمل كل بند بجد وعلّم عليه، والمشرف بيشوف اللي اتسجل`} icon={<ClipboardList className="size-6" />} />
      <Tabs tabs={(Object.keys(CHECKLIST_KINDS) as ChecklistKind[]).map((k) => ({ id: k, label: CHECKLIST_KINDS[k] }))} value={kind} onChange={setKind} />
      {saved.data && <Alert tone="ok" title="اتسجلت النهارده">تقدر تعدّل وتسجل تاني لو خلصت بنود فاضلة.</Alert>}
      <Card className="mt-3" title={CHECKLIST_KINDS[kind]} subtitle={`${done.size} من ${items.length}`}>
        <Progress value={(done.size / items.length) * 100} tone={done.size === items.length ? 'teal' : 'gold'} />
        <div className="mt-3 space-y-2">
          {items.map((t, i) => (
            <div key={t} className="rounded-lg border border-line px-3 py-2">
              <Checkbox checked={done.has(i)} onChange={(v) => setDone((s) => { const n = new Set(s); if (v) n.add(i); else n.delete(i); return n; })} label={t} />
            </div>
          ))}
        </div>
        <Textarea className="mt-3" placeholder="ملاحظة للمشرف (عطل، نواقص…)" value={note} onChange={(e) => setNote(e.target.value)} />
        <Button className="mt-3" loading={busy} onClick={submit}><CheckCircle2 className="size-4" />سجّل</Button>
      </Card>
    </div>
  );
}
