import { useState } from 'react';
import { GitBranch } from 'lucide-react';
import { Button, Card, Select, useToast } from '@/components/ui';
import { call, errorMessage } from '@/lib/firebase';
import { useBranch, ALL } from '@/lib/branch';
import type { EmployeeDoc } from '@shared/types';

/** GM only: limit a manager to one branch, or let him see all branches. */
export function BranchScopeCard({ emp }: { emp: EmployeeDoc & { id: string } }) {
  const { branches, nameOf } = useBranch();
  const toast = useToast();
  const cur = emp.branchScope ?? ALL;
  const [val, setVal] = useState(cur);
  const [busy, setBusy] = useState(false);
  if (emp.accessRole !== 'manager' || branches.length < 2) return null;
  const save = async () => {
    setBusy(true);
    try {
      await call('setBranchScope', { employeeId: emp.id, branchId: val === ALL ? null : val });
      toast('ok', val === ALL ? 'بقى يشوف كل الفروع.' : `بقى مدير ${nameOf(val)} — هيشوف فرعه بس.`);
    } catch (e) { toast('error', errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Card title="الفروع اللي يديرها" subtitle="مدير الفرع بيشوف موظفين وحضور ومرتبات وتقييم فرعه بس، ومبيقدرش يغيّر إعدادات المطعم ولا ينقل موظفين بين الفروع.">
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 text-sm font-bold">
          <span className="mb-1 flex items-center gap-1"><GitBranch className="size-4 text-gold" aria-hidden />يشوف</span>
          <Select value={val} onChange={(e) => setVal(e.target.value)} aria-label="الفروع اللي يديرها">
            <option value={ALL}>كل الفروع</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.nameAr} بس</option>)}
          </Select>
        </label>
        <Button onClick={save} disabled={busy || val === cur}>{busy ? 'بيتحفظ…' : 'حفظ'}</Button>
      </div>
    </Card>
  );
}
