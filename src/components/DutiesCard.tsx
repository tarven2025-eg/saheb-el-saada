import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Button, Card, cx, useToast } from '@/components/ui';
import { DUTIES, dutiesOf, type DutyId } from '@shared/duties';

/** GM only: hand duties to this employee next to his position, so the GM doesn't have to do everything himself. */
export function DutiesCard({ emp }: { emp: { id: string; fullName: string; duties?: unknown; canUploadOffSchedule?: boolean } }) {
  const toast = useToast();
  const start = dutiesOf(emp as never);
  const [sel, setSel] = useState<DutyId[]>(start);
  const [busy, setBusy] = useState(false);
  const dirty = sel.slice().sort().join() !== start.slice().sort().join();
  const toggle = (d: DutyId) => setSel((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d]));
  const save = async () => {
    setBusy(true);
    try { await call('setEmployeeDuties', { employeeId: emp.id, duties: sel }); toast('ok', `اتحفظت مهام ${emp.fullName}`); }
    catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  };
  return (
    <Card title="المهام اللي بيعملها" subtitle="عيّن مين من موظفينك يعمل إيه — الصفحة بتظهرله هو بس، وإنت متضطرش تعمل كل حاجة بنفسك" actions={<Button size="sm" loading={busy} disabled={!dirty} onClick={save}>حفظ المهام</Button>}>
      <div className="grid gap-2 sm:grid-cols-2">
        {DUTIES.map((d) => (
          <label key={d.id} className={cx('flex cursor-pointer gap-3 rounded-xl border p-3', sel.includes(d.id) ? 'border-gold bg-gold/10' : 'border-line')}>
            <input type="checkbox" className="mt-1 size-4 accent-[var(--color-gold,#b8860b)]" checked={sel.includes(d.id)} onChange={() => toggle(d.id)} />
            <span><b className="flex items-center gap-1">{sel.includes(d.id) && <Sparkles className="size-3.5 text-gold" />}{d.ar}</b><span className="block text-xs text-muted">{d.hint}</span></span>
          </label>
        ))}
      </div>
    </Card>
  );
}
