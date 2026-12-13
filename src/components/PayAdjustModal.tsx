import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Button, Field, Input, Modal, Select, useToast } from '@/components/ui';
import { fmtNum } from '@/lib/format';
import { ADJ_KINDS, type PayAdjustment } from '@shared/pay';

export type AdjRow = { employeeId: string; name: string; adjustments: (PayAdjustment & { id: string })[] };
/** Bonus first: it's what managers look for most. */
const KIND_ORDER: PayAdjustment['kind'][] = ['bonus', 'deduction', 'advance', 'penalty', 'tip', 'other'];

/** Manager adds a bonus / deduction / advance… to one employee for a month (employee gets notified). */
export function AdjustModal({ row, month, onClose, onDone }: { row: AdjRow | null; month: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [kind, setKind] = useState<PayAdjustment['kind']>('bonus');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await call('addPayAdjustment', { employeeId: row!.employeeId, month, kind, amount: Number(amount), reasonAr: reason }); toast('ok', 'اتسجل ✅'); setAmount(''); setReason(''); onDone(); }
    catch (e) { toast('error', errorMessage(e)); } finally { setBusy(false); }
  };
  const del = async (id: string) => { try { await call('deletePayAdjustment', { id }); onDone(); } catch (e) { toast('error', errorMessage(e)); } };
  return (
    <Modal open={!!row} onClose={onClose} title={`مكافأة / خصم — ${row?.name ?? ''}`} footer={<Button onClick={save} loading={busy} disabled={!Number(amount)}>سجّل</Button>}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="النوع"><Select value={kind} onChange={(e) => setKind(e.target.value as PayAdjustment['kind'])}>{KIND_ORDER.map((k) => [k, ADJ_KINDS[k]] as const).map(([k, v]) => <option key={k} value={k}>{v.ar} ({v.sign > 0 ? '+' : '−'})</option>)}</Select></Field>
          <Field label="المبلغ (جنيه)"><Input type="number" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        </div>
        <Field label="السبب" hint="الموظف هيشوفه"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثلًا: مكافأة خدمة ممتازة / سلفة" /></Field>
        {!!row?.adjustments.length && (
          <div><p className="mb-1 text-sm font-semibold">المسجل الشهر ده</p>
            <ul className="space-y-1">{row.adjustments.map((a) => <li key={a.id} className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-1.5 text-sm"><span>{ADJ_KINDS[a.kind]?.ar} · <span className="num">{fmtNum(Math.abs(a.amount))}</span>{a.reasonAr ? ` — ${a.reasonAr}` : ''}</span><button onClick={() => del(a.id)} className="text-crimson" aria-label="حذف"><Trash2 className="size-4" /></button></li>)}</ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
