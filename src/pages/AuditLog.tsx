import { useState } from 'react';
import { orderBy, limit } from 'firebase/firestore';
import { ScrollText } from 'lucide-react';
import { useCollection } from '@/lib/hooks';
import { ALL, ofBranch, useBranch } from '@/lib/branch';
import { Badge, Card, Input, PageHeader, Table } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';

export default function AuditLog() {
  const [n, setN] = useState(200);
  const { multi, selected, current } = useBranch();
  const { data } = useCollection<{ action: string; actorEmail: string | null; actorRole: string; targetType: string; targetId: string; details: Record<string, unknown>; at: unknown; branchId?: string }>('auditLogs', [orderBy('at', 'desc'), limit(n)], `a${n}`);
  const [q, setQ] = useState('');
  const list = ofBranch(data, selected === ALL ? null : selected).filter((d) => !q || `${d.action} ${d.actorEmail} ${d.targetType} ${d.targetId} ${JSON.stringify(d.details)}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHeader title="سجل التدقيق" subtitle="سجل غير قابل للتعديل من الواجهة لكل العمليات الحساسة" icon={<ScrollText className="size-6" />} />
      <Card>
        {multi && current && <p className="mb-3 text-sm text-muted">اللي اتعمل على {current.nameAr} بس. لو عاوز السجل كله اختار «كل الفروع» من فوق.</p>}
        <div className="mb-3 flex gap-2"><Input placeholder="بحث في السجل (الإجراء، البريد، المعرف…)" value={q} onChange={(e) => setQ(e.target.value)} /><button className="text-sm text-teal whitespace-nowrap" onClick={() => setN(n + 200)}>تحميل المزيد</button></div>
        <Table head={['الوقت', 'الإجراء', 'المنفذ', 'الهدف', 'التفاصيل']} empty={!list.length}>
          {list.map((d) => (
            <tr key={d.id}>
              <td className="px-3 py-2 text-xs whitespace-nowrap">{fmtDateTime(d.at)}</td>
              <td className="px-3 py-2"><Badge tone="teal">{d.action}</Badge></td>
              <td className="px-3 py-2 text-xs" dir="ltr">{d.actorEmail ?? d.actorRole}</td>
              <td className="px-3 py-2 text-xs" dir="ltr">{d.targetType}/{d.targetId}</td>
              <td className="px-3 py-2 text-[11px] text-muted max-w-md truncate" dir="ltr" title={JSON.stringify(d.details)}>{JSON.stringify(d.details)}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
