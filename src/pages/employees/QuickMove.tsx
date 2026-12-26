/** «النقل السريع»: pick the branch, press once. Job, salary and history stay as they are; what needs a word is asked right here. */
import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { ArrowLeftRight, Check, GitBranch } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useBranch, MAIN_BRANCH } from '@/lib/branch';
import { useShifts } from '@/lib/hooks';
import { call, db, errorMessage, tp } from '@/lib/firebase';
import { Alert, Button, Input, Modal, Select, Spinner, cx, useToast } from '@/components/ui';
import { codeProblem, planMove, type Mover } from '@shared/moveBranch';
import { dutiesOf, dutyAr } from '@shared/duties';
import { SECTIONS, isSectionId } from '@shared/sections';
import { positionById } from '@shared/roles';
import type { EmployeeDoc } from '@shared/types';

type Emp = EmployeeDoc & Mover;

export function QuickMove({ ids, onClose, onMoved, onFull }: { ids: string[]; onClose: () => void; onMoved?: (ids: string[]) => void; /** opens the full form (job, salary…) */ onFull?: () => void }) {
  const toast = useToast();
  const { role } = useAuth();
  const { branches, nameOf } = useBranch();
  const known = useMemo(() => new Set(branches.map((b) => b.id)), [branches]);
  const [staff, setStaff] = useState<Emp[] | null>(null);
  const [to, setTo] = useState('');
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [teams, setTeams] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const [done, setDone] = useState<string[]>([]);
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  // Everybody, not only the branch on screen: whose code it is there, and who stays behind, are in the other lists.
  useEffect(() => {
    getDocs(collection(db, tp('employees')))
      .then((s) => setStaff(s.docs.map((d) => { const e = d.data() as EmployeeDoc; return { ...e, id: d.id, branchId: e.branchId && known.has(e.branchId) ? e.branchId : MAIN_BRANCH } as Emp; })))
      .catch((e) => { toast('error', errorMessage(e)); onClose(); });
  }, [known]); // eslint-disable-line react-hooks/exhaustive-deps

  const one = ids.length === 1 ? staff?.find((e) => e.id === ids[0]) : undefined;
  const targets = branches.filter((b) => staff && ids.some((id) => staff.find((e) => e.id === id)?.branchId !== b.id));
  const target = to || (targets.length === 1 ? targets[0].id : '');
  const shifts = useShifts(target || null);
  const rows = useMemo(() => (staff && target ? planMove(ids.filter((id) => !done.includes(id)), staff, target, role === 'gm') : []), [staff, target, ids, done, role]);
  const going = rows.filter((r) => !r.blocked);
  const problem = staff && target ? codeProblem(rows, codes, staff, target) : null;
  const emp = (id: string) => staff!.find((e) => e.id === id)!;
  const dutiesHere = (e: Emp) => [...dutiesOf(e as never).map(dutyAr), ...(isSectionId(e.managesSection) ? [`مدير قسم ${SECTIONS[e.managesSection].ar}`] : []), ...(isSectionId(e.sectionDuty) ? [`رفع ملفات قسم ${SECTIONS[e.sectionDuty].ar}`] : [])];
  const bosses = (branch: string, not: string) => staff!.filter((e) => e.id !== not && !ids.includes(e.id) && e.status !== 'suspended' && ['supervisor', 'manager', 'gm'].includes(e.accessRole) && (e.accessRole === 'gm' || e.branchId === branch));

  async function save() {
    setBusy(true); setFailed({});
    const moved: string[] = [], bad: Record<string, string> = {};
    for (const r of going) {
      const e = emp(r.id);
      try {
        await call('transferEmployee', {
          id: r.id, branchId: target, supervisorId: r.supervisorId && !bad[r.supervisorId] ? r.supervisorId : null, shiftId: shifts.data.some((s) => s.id === e.shiftId) ? e.shiftId : null,
          employeeCode: (codes[r.id] ?? r.suggested ?? r.code).trim() || null, deviceUserId: null, clearDuties: true,
          ...(staff!.some((x) => x.supervisorId === r.id) ? { teamTo: teams[r.id] || null } : {}), reason: reason.trim() || `نقل لـ ${nameOf(target)}`,
        });
        moved.push(r.id); setDone((d) => [...d, r.id]);
      } catch (x) { bad[r.id] = errorMessage(x); }
    }
    setBusy(false); setFailed(bad); onMoved?.(moved);
    if (moved.length) toast('ok', moved.length === 1 ? `${emp(moved[0]).fullName} اتنقل لـ ${nameOf(target)}` : `${moved.length} اتنقلوا لـ ${nameOf(target)}`);
    if (!Object.keys(bad).length) onClose();
  }

  return (
    <Modal open onClose={() => { if (!busy) onClose(); }} title={one ? `نقل ${one.fullName}` : `نقل ${ids.length} ${ids.length > 2 && ids.length < 11 ? 'موظفين' : 'موظف'}`} footer={<>
      {onFull && <Button variant="ghost" className="me-auto" disabled={busy} onClick={onFull}>أغيّر وظيفته أو مرتبه كمان</Button>}
      <Button variant="secondary" disabled={busy} onClick={onClose}>إلغاء</Button>
      <Button loading={busy} disabled={!target || !going.length || !!problem || shifts.loading} onClick={save}><ArrowLeftRight className="size-4" />{busy && going.length + done.length > 1 ? `${done.length + 1} من ${going.length + done.length}` : target ? `انقل لـ ${nameOf(target)}` : 'اختار الفرع'}</Button>
    </>}>
      {!staff ? <Spinner /> : (
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-semibold">{one ? `دلوقتي في ${nameOf(one.branchId)}. النقل لفين؟` : 'ينتقلوا لأنهي فرع؟'}</p>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="الفرع الجديد">
              {targets.map((b) => (
                <button key={b.id} type="button" role="radio" aria-checked={target === b.id} disabled={busy} onClick={() => { setTo(b.id); setCodes({}); setFailed({}); }}
                  className={cx('flex min-h-12 items-center gap-2 rounded-xl border px-3 py-2 text-start font-bold transition', target === b.id ? 'border-teal bg-teal-soft text-teal' : 'border-line bg-surface hover:border-teal')}>
                  <GitBranch className="size-5 shrink-0" /><span className="min-w-0 flex-1">{b.nameAr}</span>{target === b.id && <Check className="size-5 shrink-0" />}
                </button>
              ))}
            </div>
          </div>
          {target && (
            <ul className="divide-y divide-line rounded-xl border border-line" aria-label="اللي هينتقلوا">
              {rows.map((r) => {
                const e = emp(r.id), duties = r.blocked ? [] : dutiesHere(e);
                return (
                  <li key={r.id} className={cx('space-y-2 px-3 py-2 text-sm', r.blocked && 'opacity-60')}>
                    <p><b>{r.name}</b> <span className="text-xs text-muted">{positionById(e.positionId)?.titleAr}{ids.length > 1 ? ` · من ${nameOf(e.branchId)}` : ''}</span></p>
                    {r.blocked && <p className="text-xs font-semibold text-crimson">{r.blocked}</p>}
                    {failed[r.id] && <p className="text-xs font-semibold text-crimson">ماتنقلش: {failed[r.id]}</p>}
                    {!r.blocked && r.takenBy && (
                      <label className="block rounded-lg bg-gold-soft/60 p-2">
                        <span className="mb-1 block text-xs font-semibold">كوده {r.code} مع {r.takenBy} في {nameOf(target)}. كوده الجديد هناك:</span>
                        <Input dir="ltr" value={codes[r.id] ?? r.suggested ?? ''} onChange={(x) => setCodes({ ...codes, [r.id]: x.target.value })} aria-label={`كود ${r.name} الجديد`} />
                      </label>
                    )}
                    {problem?.id === r.id && <p className="text-xs font-semibold text-crimson">{problem.text}</p>}
                    {r.staying.length > 0 && (
                      <label className="block rounded-lg bg-gold-soft/60 p-2">
                        <span className="mb-1 block text-xs font-semibold">{r.staying.length === 1 ? <>{r.staying[0]} تحت إشرافه، وهيفضل في {nameOf(e.branchId)}. مين يمسكه؟</> : <>{r.staying.length} تحت إشرافه هيفضلوا في {nameOf(e.branchId)} ({r.staying.slice(0, 3).join('، ')}{r.staying.length > 3 ? '…' : ''}). مين يمسكهم؟</>}</span>
                        <Select value={teams[r.id] ?? ''} onChange={(x) => setTeams({ ...teams, [r.id]: x.target.value })}><option value="">من غير مشرف لحد ما تختار</option>{bosses(e.branchId, r.id).map((b) => <option key={b.id} value={b.id}>{b.fullName}</option>)}</Select>
                      </label>
                    )}
                    {duties.length > 0 && <p className="text-xs text-muted">مهامه في فرعه هتتشال عنه: {duties.join('، ')}.</p>}
                  </li>
                );
              })}
            </ul>
          )}
          {target && going.length > 0 && <Alert tone="info">الوظيفة والمرتب وكل اللي فات من حضور وتقييم بيفضلوا زي ما هم. المشرف ورقم البصمة بيتحددوا من جديد في {nameOf(target)}، والموظف بيوصله إشعار.</Alert>}
          {target && <label className="block text-sm"><span className="mb-1 block font-semibold">السبب <span className="font-normal text-muted">(اختياري)</span></span><Input value={reason} onChange={(x) => setReason(x.target.value)} placeholder="مثال: افتتاح الفرع" /></label>}
        </div>
      )}
    </Modal>
  );
}
