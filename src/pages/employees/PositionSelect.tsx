import { useAuth } from '@/lib/auth';
import { Select } from '@/components/ui';
import { DEPARTMENTS, positionsFor } from '@shared/roles';

export function PositionSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { rid } = useAuth();
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      {Object.entries(DEPARTMENTS).map(([d, dl]) => <optgroup key={d} label={dl.ar}>{positionsFor(rid).filter((p) => p.department === d).map((p) => <option key={p.id} value={p.id}>{p.titleAr}</option>)}</optgroup>)}
    </Select>
  );
}
