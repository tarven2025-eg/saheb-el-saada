/** Move an employee: branch, position, supervisor, shift, salary (from this month or next), fingerprint ID, duties and his team. */
import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { ArrowLeftRight } from 'lucide-react';
import { useDocData, useShifts } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import { useBranch, MAIN_BRANCH } from '@/lib/branch';
import { call, db, errorMessage, tp } from '@/lib/firebase';
import { Alert, Button, Field, Input, Modal, Select, Textarea, useToast } from '@/components/ui';
import { payOf, rateFor, type PayDoc } from '@shared/pay';
import { isSaadaRules } from '@shared/roles';
import { monthKey, nextMonthKey, localDate } from '@shared/dates';
import { dutiesOf, dutyAr } from '@shared/duties';
import { SECTIONS, isSectionId } from '@shared/sections';
import type { EmployeeDoc } from '@shared/types';
import { PositionSelect } from './PositionSelect';

type Emp = EmployeeDoc & { id: string; duties?: string[] };
const branchOf = (e: { branchId?: string | null }, ids: Set<string>) => (e.branchId && ids.has(e.branchId) ? e.branchId : MAIN_BRANCH);

export function TransferEmployee({ emp, emps, onClose }: { emp: Emp; emps: Emp[]; onClose: () => void }) {
  const toast = useToast();
  const { role, rid } = useAuth();
  const { branches, nameOf } = useBranch();
  const ids = useMemo(() => new Set(branches.map((b) => b.id)), [branches]);
  const from = branchOf(emp, ids);
  const pay = useDocData<PayDoc>('systemSettings/pay');
  const cfg = payOf(pay.data, from, isSaadaRules(rid));
  const now = monthKey(localDate());
  const cur = rateFor(cfg, emp.id, emp.positionId, now);
  const [f, setF] = useState({ branchId: from, positionId: emp.positionId, supervisorId: emp.supervisorId ?? '', shiftId: emp.shiftId ?? '', employeeCode: emp.employeeCode ?? '', deviceUserId: '', changePay: false, base: '', kpiBonus: '', payFrom: 'nextMonth' as 'thisMonth' | 'nextMonth', clearDuties: true, teamTo: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const shifts = useShifts(f.branchId);
  const shiftId = shifts.data.some((s) => s.id === f.shiftId) ? f.shiftId : ''; // the new branch has its own shifts
  const moved = f.branchId !== from;
  // `emps` is the branch on screen: the supervisors of the branch he moves to are read on their own.
  const [others, setOthers] = useState<Emp[]>([]);
  useEffect(() => {
    if (!moved) return;
    getDocs(query(collection(db, tp('employees')), where('accessRole', 'in', ['supervisor', 'manager', 'gm'])))
      .then((s) => setOthers(s.docs.map((d) => ({ ...(d.data() as EmployeeDoc), id: d.id })))).catch(() => undefined);
  }, [moved]);
  const inNew = (e: Emp) => branchOf(e, ids) === f.branchId;
  const inOld = (e: Emp) => branchOf(e, ids) === from;
  const people = [...emps, ...others.filter((o) => !emps.some((e) => e.id === o.id))];
  const bosses = (pred: (e: Emp) => boolean) => people.filter((e) => e.id !== emp.id && e.status !== 'suspended' && ['supervisor', 'manager', 'gm'].includes(e.accessRole) && (e.accessRole === 'gm' || pred(e)));
  const team = emps.filter((e) => e.supervisorId === emp.id && e.status !== 'suspended');
  const roles = [...dutiesOf(emp as never).map(dutyAr), ...(isSectionId(emp.managesSection) ? [`مدير قسم ${SECTIONS[emp.managesSection].ar}`] : []), ...(isSectionId(emp.sectionDuty) ? [`رفع ملفات قسم ${SECTIONS[emp.sectionDuty].ar}`] : [])];
  const canMoveManager = emp.accessRole !== 'manager' || role === 'gm';
  const ok = f.reason.trim() && canMoveManager && (!f.changePay || Number(f.base) > 0);

  async function save() {
    setBusy(true);
    try {
      const r = await call<{ payFrom: string | null }>('transferEmployee', {
        id: emp.id, branchId: f.branchId, positionId: f.positionId, supervisorId: f.supervisorId || null, shiftId: shiftId || null, reason: f.reason,
        ...(moved ? { employeeCode: f.employeeCode.trim() || null, deviceUserId: f.deviceUserId || null, clearDuties: f.clearDuties, ...(team.length ? { teamTo: f.teamTo || null } : {}) } : {}),
        ...(f.changePay ? { newBase: Number(f.base), newKpiBonus: f.kpiBonus === '' ? null : Number(f.kpiBonus), payFrom: f.payFrom } : {}),
      });
      toast('ok', moved ? `${emp.fullName} اتنقل لـ ${nameOf(f.branchId)}${r.payFrom ? ` — والمرتب الجديد من شهر ${r.payFrom}` : ''}` : 'تم النقل وتسجيله');
      onClose();
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }

  return (
    <Modal open wide onClose={onClose} title={`نقل الموظف — ${emp.fullName}`} footer={<><Button variant="secondary" onClick={onClose}>إلغاء</Button><Button loading={busy} disabled={!ok} onClick={save}><ArrowLeftRight className="size-4" />تأكيد النقل</Button></>}>
      <div className="space-y-3">
        {!canMoveManager && <Alert tone="warn">نقل المديرين من المدير العام بس.</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          {branches.length > 1 && (
            <Field label="الفرع" hint={moved ? `من ${nameOf(from)} ← لـ ${nameOf(f.branchId)}` : `دلوقتي في ${nameOf(from)}`}>
              <Select value={f.branchId} onChange={(e) => setF({ ...f, branchId: e.target.value, supervisorId: e.target.value === from ? (emp.supervisorId ?? '') : '' })}>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.nameAr}{b.id === from ? ' (الحالي)' : ''}</option>)}
              </Select>
            </Field>
          )}
          <Field label="الوظيفة"><PositionSelect value={f.positionId} onChange={(v) => setF({ ...f, positionId: v })} /></Field>
          <Field label={moved ? 'المشرف في الفرع الجديد' : 'المشرف'}>
            <Select value={f.supervisorId} onChange={(e) => setF({ ...f, supervisorId: e.target.value })}><option value="">—</option>{bosses(inNew).map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}</Select>
          </Field>
          <Field label="الوردية"><Select value={shiftId} onChange={(e) => setF({ ...f, shiftId: e.target.value })}><option value="">بدون (مطابقة تلقائية)</option>{shifts.data.map((s) => <option key={s.id} value={s.id}>{s.nameAr} ({s.start}–{s.end})</option>)}</Select></Field>
          {moved && <Field label="كوده في الفرع الجديد" hint={`كل فرع ليه أكواده. لو ${emp.employeeCode || 'كوده'} مع حد تاني هناك الموقع هيقولك`}><Input dir="ltr" value={f.employeeCode} onChange={(e) => setF({ ...f, employeeCode: e.target.value })} /></Field>}
          {moved && <Field label="رقمه على جهاز بصمة الفرع الجديد" hint={emp.deviceUserId ? `رقمه القديم (${emp.deviceUserId}) هيتشال لأنه بتاع جهاز الفرع القديم` : 'سيبه فاضي لو لسه متسجلش على الجهاز'}><Input dir="ltr" value={f.deviceUserId} onChange={(e) => setF({ ...f, deviceUserId: e.target.value })} /></Field>}
        </div>

        <div className="rounded-xl border border-line p-3">
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={f.changePay} onChange={(e) => setF({ ...f, changePay: e.target.checked })} /> تغيير المرتب مع النقل</label>
          <p className="mt-1 text-xs text-muted">مرتبه دلوقتي: {cur ? <b className="num">{cur.base} ج</b> : 'مش متسجل'}{cur && cur.kpiBonus > 0 ? <> · حافز KPI <b className="num">{cur.kpiBonus} ج</b></> : null}</p>
          {f.changePay && (
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              <Field label="المرتب الأساسي الجديد"><Input type="number" min={0} dir="ltr" value={f.base} onChange={(e) => setF({ ...f, base: e.target.value })} /></Field>
              <Field label="حافز KPI الكامل" hint="سيبه فاضي = زي ما هو"><Input type="number" min={0} dir="ltr" value={f.kpiBonus} onChange={(e) => setF({ ...f, kpiBonus: e.target.value })} /></Field>
              <Field label="يبدأ من">
                <Select value={f.payFrom} onChange={(e) => setF({ ...f, payFrom: e.target.value as 'thisMonth' | 'nextMonth' })}>
                  <option value="nextMonth">الشهر الجاي ({nextMonthKey(now)})</option>
                  <option value="thisMonth">الشهر ده ({now}) — كل الشهر بالمرتب الجديد</option>
                </Select>
              </Field>
              <p className="sm:col-span-3 text-xs text-muted">الشهور اللي قبل كده بتفضل بمرتبه القديم. الجزاءات والسلف والإضافات اللي اتسجلت بتفضل زي ما هي.</p>
            </div>
          )}
        </div>

        {moved && roles.length > 0 && (
          <div className="rounded-xl border border-line p-3 text-sm">
            <p className="font-bold">مهامه في {nameOf(from)}: <span className="font-normal">{roles.join('، ')}</span></p>
            <label className="mt-2 flex items-center gap-2"><input type="checkbox" checked={f.clearDuties} onChange={(e) => setF({ ...f, clearDuties: e.target.checked })} /> شيل المهام دي منه (هيتعيّنله مهام جديدة في الفرع الجديد لو محتاج)</label>
          </div>
        )}
        {moved && team.length > 0 && (
          <div className="rounded-xl border border-line p-3 text-sm">
            <p className="font-bold">هو مشرف على {team.length} موظف في {nameOf(from)}. مين يمسكهم بعده؟</p>
            <Select className="mt-2" value={f.teamTo} onChange={(e) => setF({ ...f, teamTo: e.target.value })}><option value="">يفضلوا من غير مشرف لحد ما تختار</option>{bosses(inOld).map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}</Select>
          </div>
        )}
        {moved && <Alert tone="info">حضوره وتقييمه ومرتباته القديمة بتفضل محفوظة في ملفه. من النهارده هيظهر في قوايم {nameOf(f.branchId)}، وهيوصله إشعار بالنقل.</Alert>}
        <Field label="السبب (إلزامي)"><Textarea value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}
