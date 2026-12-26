/** "فلوسي" (expected monthly pay) + staff requests (day off / shift swap). */
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { withTenant, callable, callerOf, callerFor, db, gdb, FieldValue, HttpsError, audit, notify, notifyRole, tellEmployee, getSetting, str, req, isMonth, isDate, today, currentRid, setTenantCycleStart, tenantRoot, type Caller, assertInCallerBranch, inCallerBranch, assertAllBranches, branchOfData, stayInOwnBranch } from './common';
import { computePay, leftPart, rateFor, payOf, accrue, seesPay, ADJ_KINDS, selfKpiBonus, SELF_PAY_MIN, SELF_PAY_MAX, type PayAdjustment, type PayConfig, type PayDoc, type PayRate, type PayResult } from '../../shared/pay';
import { shiftEndMs } from '../../shared/dates';
import type { ShiftDef } from '../../shared/attendance';
import { withKpiDefaults, type KpiConfig, type GradeKey } from '../../shared/kpi';
import { summarizeMonth } from '../../shared/attendance';
import { monthKey, monthDays, normalizeCycleStart } from '../../shared/dates';
import { positionById, atLeast, isTrainingOnly, isSaadaRules } from '../../shared/roles';
import { sectionOf } from '../../shared/sections';
import { nextStatus, type RequestAction, type StaffRequest, type StaffRequestType } from '../../shared/requests';
import { loadShifts } from './attendanceSheet';
import { payslipFor } from './payslips';
import { activeProfile, profileOf } from './profile';
import { kpiPayMode, widestEvalMode, type EvalMode } from '../../shared/profile';

type ShiftsOf = (branch: string) => ShiftDef[];
/** End of the employee's shift on `date` (no shift set → his branch's first shift, else midnight). */
function endFor(emp: FirebaseFirestore.DocumentSnapshot, shiftsOf: ShiftsOf) {
  const shifts = shiftsOf(branchOfData(emp.data()));
  const s = shifts.find((x) => x.id === emp.get('shiftId')) ?? shifts.find((x) => x.id === 'morning') ?? shifts[0];
  return (date: string) => (s ? shiftEndMs(date, s.start, s.end) : shiftEndMs(date, '00:00', '23:59'));
}

/** What the printed payslip shows besides the money: the month's days and the KPI breakdown. */
export type PayDays = { cycleDays: number; presentDays: number; offDays: number; offUnused: number; excusedAbsences: number; unexcusedAbsences: number; lateArrivals: number; lateMinutes: number };
export type PayKpi = { total: number; grade: GradeKey; components: { labelAr: string; rawPercent: number | null }[] };

async function payFor(emp: FirebaseFirestore.DocumentSnapshot, month: string, cfg: PayConfig, kcfg: KpiConfig, lbRows: { eid: string; won?: boolean }[], shifts?: ShiftsOf, previewRate?: PayRate | null): Promise<PayResult & { adjustments: (PayAdjustment & { id: string; atMs: number | null })[]; days: PayDays | null; kpiInfo: PayKpi | null }> {
  const [kpi, days, adj] = await Promise.all([
    db.collection('monthlyKPI').doc(`${emp.id}_${month}`).get(),
    db.collection('attendanceDays').where('employeeId', '==', emp.id).where('month', '==', month).get(),
    db.collection('payAdjustments').where('employeeId', '==', emp.id).where('month', '==', month).get(),
  ]);
  const kpiOk = kpi.exists && typeof kpi.get('result.total') === 'number' && kpi.get('track') !== 'no_section';
  // Left during this cycle: only the days up to his last working day count (no absences after it).
  const left = leftPart(monthDays(month), emp.get('leftOn') as string | undefined);
  const att = days.docs.map((d) => ({ id: d.id, ...(d.data() as any) })).filter((d) => !left || d.date <= left.lastDay);
  const offAllowance = left ? Math.round((kcfg.attendance.monthlyOffDays * left.worked) / left.total) : kcfg.attendance.monthlyOffDays;
  const s = att.length ? summarizeMonth(att, offAllowance) : null;
  const adjustments = adj.docs.map((d) => ({ id: d.id, amount: d.get('amount') as number, reasonAr: (d.get('reasonAr') as string) ?? '', kind: d.get('kind') as PayAdjustment['kind'], days: (d.get('days') as number | undefined) ?? undefined, source: (d.get('source') as string | undefined) ?? undefined, byName: (d.get('byName') as string | undefined) ?? undefined, atMs: (d.get('createdAt') as FirebaseFirestore.Timestamp | undefined)?.toMillis?.() ?? null }));
  const rate = rateFor(cfg, emp.id, emp.get('positionId'), month) ?? previewRate ?? null;
  const mode = (cfg as PayCfg).kpiMode ?? 'pay';
  const cycleOver = today() > monthDays(month).at(-1)!;
  const accrual = rate && cfg.accrueDaily ? accrue(rate.base, monthDays(month), Date.now(), endFor(emp, shifts ?? (await loadShifts()))) : null;
  const res = computePay({
    accrual,
    rate,
    // A KPI counts only when it was really computed (not a steward still waiting to be placed in a section).
    kpi: kpiOk ? { total: kpi.get('result.total') as number, grade: kpi.get('result.grade') as GradeKey, locked: !!kpi.get('locked') } : null,
    // The "no day off" gift is decided only once the cycle is over.
    attendance: s ? { offUnused: s.offUnused, unexcusedAbsences: s.unexcusedAbsences, absencePenaltyDays: s.absencePenaltyDays, excusedAbsences: s.excusedAbsences, noOffMonth: s.offDays === 0 && today() > monthDays(month).at(-1)! } : null,
    challengeWon: !!lbRows.find((r) => r.eid === emp.id)?.won,
    adjustments,
    left,
    kpiMode: mode,
    cycleOver,
  }, cfg, { excellent: kcfg.grades.excellent, very_good: kcfg.grades.veryGood, good: kcfg.grades.good });
  const dayInfo: PayDays | null = s ? { cycleDays: left?.worked ?? monthDays(month).length, presentDays: s.presentDays, offDays: s.offDays, offUnused: s.offUnused, excusedAbsences: s.excusedAbsences, unexcusedAbsences: s.unexcusedAbsences, lateArrivals: s.lateArrivals, lateMinutes: s.lateMinutes } : null;
  const comps = (kpi.exists ? (kpi.get('result.components') as { labelAr: string; rawPercent: number | null }[] | undefined) : undefined) ?? [];
  // No KPI in this restaurant: the payslip shows no grade at all.
  const kpiInfo: PayKpi | null = kpiOk && mode !== 'off' ? { total: kpi.get('result.total') as number, grade: kpi.get('result.grade') as GradeKey, components: comps.map((x) => ({ labelAr: x.labelAr, rawPercent: x.rawPercent ?? null })) } : null;
  return { ...res, adjustments, days: dayInfo, kpiInfo };
}

type PayCfg = PayConfig & { kpiMode?: 'pay' | 'score' | 'off' };
/** Give the employee when it is about one person: his salary table and the KPI follow his own branch, whichever branch the manager is looking at. */
async function loadCfg(emp: { branchId?: unknown } | undefined) {
  const [cfg, kcfg, profile] = await Promise.all([getSetting<PayDoc>('pay', {}), getSetting<Partial<KpiConfig>>('kpi', {}), emp ? profileOf(emp) : activeProfile()]);
  // A restaurant that doesn't link the KPI to money (or doesn't use the KPI) gets no KPI bonus line.
  return { cfg: { ...payOf(cfg, branchOfData(emp), isSaadaRules(currentRid())), kpiMode: kpiPayMode(profile) } as PayCfg, kcfg: withKpiDefaults(kcfg), evalMode: profile.evalMode as EvalMode };
}
const lbOf = async (month: string) => ((await db.collection('leaderboard').doc(month).get()).get('rows') as { eid: string; won?: boolean }[] | undefined) ?? [];

function canSee(c: Caller, emp: FirebaseFirestore.DocumentSnapshot) {
  return emp.id === c.eid || c.role === 'gm' || c.role === 'manager';
}

export const myPay = callable<{ month?: string; employeeId?: string }, unknown>(async (r) => {
  const c = callerOf(r);
  const month = isMonth(r.data.month) ? r.data.month : monthKey(today());
  const emp = await db.collection('employees').doc(r.data.employeeId || c.eid).get();
  if (!emp.exists) throw new HttpsError('not-found', 'الموظف غير موجود');
  assertInCallerBranch(emp.id, emp.data());
  if (!canSee(c, emp)) throw new HttpsError('permission-denied', 'مرتبات الزملاء مش متاحة.');
  const { cfg, kcfg, evalMode } = await loadCfg(emp.data());
  const pos = emp.get('positionId') as string;
  const rid = currentRid();
  if (isTrainingOnly(pos, rid)) return { enabled: false, hidden: true, month };
  // The payslip the GM uploaded from the salary file (Saheb El Saada); shown even when the pay calculator is off.
  const last = String(emp.get('lastPayslipMonth') ?? '') || null;
  const payslip = isSaadaRules(rid) ? await payslipFor(emp.id, month) : null;
  const slip = { payslip, lastPayslipMonth: isSaadaRules(rid) ? last : null };
  if (!cfg.enabled) return { enabled: false, month, ...slip };
  // Saheb El Saada: everyone sees his money; a position the restaurant hasn't priced types his own salary.
  const selfMode = isSaadaRules(rid) && !cfg.rates[pos];
  // Only the positions chosen by the restaurant see their money panel (a manager can still open anyone's).
  if (emp.id === c.eid && !selfMode && !seesPay(cfg, pos)) return { enabled: false, hidden: !payslip, month, ...slip };
  const self = emp.get('selfPay') as { base: number; kpiBonus: number; status: string; note?: string } | undefined;
  const confirmed = !!cfg.employeeRates[emp.id];
  // Until a manager confirms it, his own number is shown to him as a preview only.
  const preview = selfMode && !confirmed && self && self.status !== 'rejected' ? { base: self.base, kpiBonus: self.kpiBonus } : null;
  const res = await payFor(emp, month, cfg, kcfg, await lbOf(month), undefined, preview);
  return { enabled: true, month, evalMode, name: emp.get('fullName'), position: positionById(pos)?.titleAr ?? '', ...res, ...slip,
    selfPay: selfMode ? { canSet: true, base: self?.base ?? null, kpiBonus: self?.kpiBonus ?? null, status: confirmed ? 'confirmed' : self?.status ?? null, note: self?.note ?? null } : null };
});

/** Employee types the salary he actually gets (only positions the restaurant hasn't priced, Saheb El Saada).
 *  His KPI bonus is 12% of it; it counts for penalties and payroll only after a manager confirms it. */
export const setMySalary = callable<{ base: number }, { base: number; kpiBonus: number }>(async (r) => {
  const c = callerOf(r);
  const base = Math.round(Number(r.data.base));
  if (!Number.isFinite(base) || base < SELF_PAY_MIN || base > SELF_PAY_MAX) throw new HttpsError('invalid-argument', `اكتب مرتبك الأساسي بالجنيه (من ${SELF_PAY_MIN} لـ ${SELF_PAY_MAX}).`);
  const rid = currentRid();
  const ref = db.collection('employees').doc(c.eid);
  const emp = await ref.get();
  const pos = emp.get('positionId') as string;
  const { cfg } = await loadCfg(emp.data());
  if (!isSaadaRules(rid) || isTrainingOnly(pos, rid) || cfg.rates[pos]) throw new HttpsError('failed-precondition', 'مرتب وظيفتك بيحدده المطعم.');
  const kpiBonus = selfKpiBonus(base);
  await ref.update({ selfPay: { base, kpiBonus, status: 'pending', atMs: Date.now() }, updatedAt: FieldValue.serverTimestamp() });
  await audit(c, 'pay.self_set', 'employee', c.eid, { base, kpiBonus });
  const managers = await db.collection('employees').where('accessRole', 'in', ['manager', 'gm']).where('status', '==', 'active').get();
  await Promise.all(managers.docs.map((m) => m.get('uid') ? notify(m.get('uid'), 'مرتب محتاج تأكيد', `${emp.get('fullName')} كتب إن مرتبه ${base} ج — أكّده من ملفه.`, `/employees/${c.eid}`) : null));
  return { base, kpiBonus };
});

/** Manager confirms (or rejects) the salary an employee typed. Confirmed = it becomes his pay rate. */
export const reviewSelfPay = callable<{ employeeId: string; approve: boolean; base?: number; note?: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ref = db.collection('employees').doc(req(r.data.employeeId, 'الموظف مطلوب'));
  const emp = await ref.get();
  if (emp.exists) assertInCallerBranch(emp.id, emp.data());
  const self = emp.get('selfPay') as { base: number } | undefined;
  if (!emp.exists || !self) throw new HttpsError('not-found', 'مفيش مرتب متسجل للموظف ده.');
  const note = str(r.data.note, 200) || null;
  if (r.data.approve) {
    const base = r.data.base !== undefined ? Math.round(Number(r.data.base)) : self.base;
    if (!Number.isFinite(base) || base < SELF_PAY_MIN || base > SELF_PAY_MAX) throw new HttpsError('invalid-argument', 'المرتب غير صحيح.');
    const kpiBonus = selfKpiBonus(base);
    const pay = db.collection('systemSettings').doc('pay');
    await pay.set({ employeeRates: { [emp.id]: { base, kpiBonus } } }, { merge: true });
    await ref.update({ selfPay: { base, kpiBonus, status: 'confirmed', atMs: Date.now(), note }, updatedAt: FieldValue.serverTimestamp() });
    await audit(c, 'pay.self_confirm', 'employee', emp.id, { base, kpiBonus });
    const { cfg: pc } = await loadCfg(emp.data());
    if (emp.get('uid')) await notify(emp.get('uid'), 'مرتبك اتأكد ✅', pc.kpiMode === 'pay' ? `المدير أكّد مرتبك ${base} ج — والـ KPI الكامل ${kpiBonus} ج.` : `المدير أكّد مرتبك ${base} ج.`, '/pay');
  } else {
    await ref.update({ 'selfPay.status': 'rejected', 'selfPay.note': note, updatedAt: FieldValue.serverTimestamp() });
    await audit(c, 'pay.self_reject', 'employee', emp.id, { note });
    if (emp.get('uid')) await notify(emp.get('uid'), 'راجع مرتبك', `المدير ما أكّدش المرتب اللي كتبته${note ? `: ${note}` : ''}. اكتبه تاني صح.`, '/pay');
  }
  return { ok: true };
});

export const paySheet = callable<{ month: string }, unknown>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!isMonth(r.data.month)) throw new HttpsError('invalid-argument', 'الشهر غير صحيح');
  // Each branch may link the KPI to money, only score it, or work without it.
  const byBranch = new Map<string, Awaited<ReturnType<typeof loadCfg>>>();
  const lb = await lbOf(r.data.month);
  const shiftsOf = await loadShifts();
  // People who left during this cycle stay on its sheet (they're paid up to their last working day).
  const cycleStart = monthDays(r.data.month)[0];
  const emps = (await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked', 'suspended']).get()).docs
    .filter((d) => d.get('status') !== 'suspended' || (typeof d.get('leftOn') === 'string' && d.get('leftOn') >= cycleStart))
    .filter((d) => d.get('accessRole') !== 'gm' && !isTrainingOnly(d.get('positionId'), currentRid()));
  const rows = [];
  for (const e of emps) {
    const b = branchOfData(e.data());
    if (!byBranch.has(b)) byBranch.set(b, await loadCfg(e.data()));
    const { cfg, kcfg, evalMode } = byBranch.get(b)!;
    const p = await payFor(e, r.data.month, cfg, kcfg, lb, shiftsOf);
    const leftOn = e.get('status') === 'suspended' ? (e.get('leftOn') as string) : null;
    rows.push({ evalMode, employeeId: e.id, branchId: (e.get('branchId') as string | undefined) ?? null, code: e.get('employeeCode') ?? '', name: leftOn ? `${e.get('fullName')} (ساب — آخر يوم ${leftOn})` : e.get('fullName'), leftOn, positionId: e.get('positionId'), section: sectionOf(e.data()), position: positionById(e.get('positionId'))?.titleAr ?? '', shift: shiftsOf(b).find((x) => x.id === e.get('shiftId'))?.nameAr ?? null, ...p });
  }
  await audit(c, 'pay.sheet_view', 'payroll', r.data.month, { rows: rows.length });
  return { month: r.data.month, evalMode: widestEvalMode(rows.map((x) => x.evalMode), (await activeProfile()).evalMode), rows };
});

export const addPayAdjustment = callable<{ employeeId: string; month: string; kind: PayAdjustment['kind']; amount: number; reasonAr: string }, { id: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!isMonth(r.data.month)) throw new HttpsError('invalid-argument', 'الشهر غير صحيح');
  if (!(r.data.kind in ADJ_KINDS)) throw new HttpsError('invalid-argument', 'النوع غير صحيح');
  const amount = Math.round(Number(r.data.amount));
  if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 1_000_000) throw new HttpsError('invalid-argument', 'المبلغ غير صحيح');
  const emp = await db.collection('employees').doc(req(r.data.employeeId, 'الموظف مطلوب')).get();
  if (!emp.exists) throw new HttpsError('not-found', 'الموظف غير موجود');
  assertInCallerBranch(emp.id, emp.data());
  if (emp.id === c.eid && c.role !== 'gm') throw new HttpsError('permission-denied', 'متقدرش تضيف لنفسك.');
  const reasonAr = str(r.data.reasonAr, 300);
  const ref = await db.collection('payAdjustments').add({ employeeId: emp.id, month: r.data.month, kind: r.data.kind, amount, reasonAr, byName: c.name, byUid: c.uid, createdAt: FieldValue.serverTimestamp() });
  await audit(c, 'pay.adjust', 'payAdjustment', ref.id, { employeeId: emp.id, month: r.data.month, kind: r.data.kind, amount, reasonAr });
  const k = ADJ_KINDS[r.data.kind];
  await tellEmployee(emp, c, 'pay_adjust', k.sign > 0 ? `اتضافلك ${k.ar} 💰` : `اتسجل عليك ${k.ar}`, `${Math.abs(amount)} جنيه${reasonAr ? ` — ${reasonAr}` : ''}`, '/pay', 'pay');
  return { id: ref.id };
});

export const deletePayAdjustment = callable<{ id: string }, { ok: true }>(async (r) => {
  let c: Caller;
  let sectionOnly = false;
  try { c = await callerFor(r, 'penalties', 'manager'); } catch (e) {
    // A supervisor / management job lifts penalties like the penalties duty does.
    const whole = await (await import('./deductions')).wholePenaltyGiver(r);
    if (whole) c = whole;
    else {
      // A section manager may lift only the penalties / deductions he gave himself.
      const { penaltyScope } = await import('./sections');
      try { c = (await penaltyScope(r)).c; sectionOnly = true; } catch { throw e; }
    }
  }
  const ref = db.collection('payAdjustments').doc(req(r.data.id, 'المعرف مطلوب'));
  const s = await ref.get();
  if (!s.exists) throw new HttpsError('not-found', 'غير موجود');
  const emp = await db.collection('employees').doc(s.get('employeeId')).get();
  if (emp.exists) assertInCallerBranch(emp.id, emp.data());
  if (sectionOnly) {
    if (s.get('byUid') !== c.uid || !['penalty', 'deduction'].includes(s.get('kind'))) throw new HttpsError('permission-denied', 'تقدر تشيل الجزا أو الخصم اللي إنت اديته بس.');
  } else if (!atLeast(c.role, 'manager') && s.get('kind') !== 'penalty') throw new HttpsError('permission-denied', 'تقدر تشيل الجزاءات بس.');
  await ref.delete();
  await audit(c, 'pay.adjust_delete', 'payAdjustment', ref.id, { employeeId: s.get('employeeId'), before: s.data() });
  if (s.get('kind') === 'penalty' || s.get('kind') === 'deduction') {
    const w = s.get('kind') === 'penalty' ? 'الجزاء' : 'الخصم';
    if (emp.exists) await tellEmployee(emp, c, 'pay_adjust_removed', `اتشال ${w} ✅`, `${w} (${Math.abs(s.get('amount'))} جنيه${s.get('reasonAr') ? ` — ${s.get('reasonAr')}` : ''}) اتلغى ورجع لمرتبك.`, '/pay', 'pay');
  }
  return { ok: true };
});

/* ───────── Requests ───────── */

const reqView = (d: FirebaseFirestore.DocumentSnapshot) => ({ id: d.id, ...(d.data() as Omit<StaffRequest, 'id'>) });

export const listStaffRequests = callable<Record<string, never>, unknown>(async (r) => {
  const c = callerOf(r);
  const own = tenantRoot().collection('staffRequests'); // his own requests, whichever branch is on screen
  const [mine, toMe, me, shiftsOf] = await Promise.all([
    own.where('employeeId', '==', c.eid).get(),
    own.where('withEmployeeId', '==', c.eid).get(),
    db.collection('employees').doc(c.eid).get(),
    loadShifts(),
  ]);
  let manage: ReturnType<typeof reqView>[] = [];
  if (c.role !== 'staff') {
    const open = await db.collection('staffRequests').where('status', 'in', ['pending', 'waiting_peer']).get();
    manage = open.docs.map(reqView).filter((x) => c.role !== 'supervisor' || x.supervisorId === c.eid).filter((x) => x.employeeId !== c.eid);
  }
  // Shifts are swapped inside the branch.
  await stayInOwnBranch(c);
  // Staff without an account yet ("unlinked") can still cover a shift; only people who left or are suspended drop out.
  const emps = await db.collection('employees').where('status', 'in', ['active', 'unlinked']).get();
  const shifts = shiftsOf(branchOfData(me.data()));
  const myShift = shifts.find((s) => s.id === me.get('shiftId')) ?? null;
  const peers = emps.docs.filter((e) => e.id !== c.eid && !['gm', 'manager'].includes(e.get('accessRole')));
  // Same job first (a waiter swaps with waiters); fall back to the same department if nobody shares the job.
  const samePos = peers.filter((e) => e.get('positionId') === me.get('positionId'));
  const colleagues = (samePos.length ? samePos : peers.filter((e) => e.get('department') === me.get('department')))
    .map((e) => ({ id: e.id, name: e.get('fullName') as string, position: positionById(e.get('positionId'))?.titleAr ?? '', shift: shifts.find((s) => s.id === e.get('shiftId'))?.nameAr ?? '', hasAccount: typeof e.get('uid') === 'string' }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  const { kcfg } = await loadCfg(undefined);
  const month = monthKey(today());
  const approvedOff = mine.docs.filter((d) => d.get('type') === 'off_day' && d.get('status') === 'approved' && monthKey(String(d.get('date'))) === month).length;
  const sort = (a: { createdAtMs: number }, b: { createdAtMs: number }) => b.createdAtMs - a.createdAtMs;
  return {
    mine: mine.docs.map(reqView).sort(sort).slice(0, 40),
    toMe: toMe.docs.map(reqView).sort(sort).slice(0, 40),
    manage: manage.sort(sort),
    colleagues,
    myShift: myShift ? { nameAr: myShift.nameAr, start: myShift.start, end: myShift.end } : null,
    offAllowance: kcfg.attendance.monthlyOffDays,
    approvedOffThisMonth: approvedOff,
  };
});

export const createStaffRequest = callable<{ type: StaffRequestType; date: string; withEmployeeId?: string; returnDate?: string; note?: string }, { id: string }>(async (r) => {
  const c = callerOf(r);
  const type = r.data.type;
  if (type !== 'off_day' && type !== 'swap') throw new HttpsError('invalid-argument', 'نوع الطلب غير صحيح');
  if (!isDate(r.data.date) || r.data.date < today()) throw new HttpsError('invalid-argument', 'اختار يوم النهارده أو بعده');
  const me = await db.collection('employees').doc(c.eid).get();
  if (!me.exists) throw new HttpsError('not-found', 'ملفك مش موجود');
  const col = db.collection('staffRequests');
  const dup = await col.where('employeeId', '==', c.eid).where('date', '==', r.data.date).get();
  if (dup.docs.some((d) => ['waiting_peer', 'pending', 'approved'].includes(d.get('status')))) throw new HttpsError('already-exists', 'عندك طلب لنفس اليوم ده');
  let peer: FirebaseFirestore.DocumentSnapshot | null = null;
  if (type === 'swap') {
    peer = await db.collection('employees').doc(req(r.data.withEmployeeId, 'اختار زميلك')).get();
    if (!peer.exists || peer.id === c.eid || !['active', 'unlinked'].includes(peer.get('status'))) throw new HttpsError('invalid-argument', 'الزميل غير صحيح');
    await stayInOwnBranch(c);
    if (!inCallerBranch(peer.id, peer.data())) throw new HttpsError('invalid-argument', 'التبديل بيبقى مع زميل من نفس الفرع.');
    if (r.data.returnDate && (!isDate(r.data.returnDate) || r.data.returnDate < today())) throw new HttpsError('invalid-argument', 'يوم الرد غير صحيح');
  }
  const doc: Omit<StaffRequest, 'id'> = {
    // A colleague with no account can't answer in the app, so the supervisor confirms with them directly.
    type, status: type === 'swap' && typeof peer?.get('uid') === 'string' ? 'waiting_peer' : 'pending',
    employeeId: c.eid, employeeName: me.get('fullName'), supervisorId: me.get('supervisorId') ?? null,
    date: r.data.date, withEmployeeId: peer?.id ?? null, withName: peer?.get('fullName') ?? null,
    returnDate: type === 'swap' && r.data.returnDate ? r.data.returnDate : null,
    note: str(r.data.note, 300), createdAtMs: Date.now(),
  };
  const ref = await col.add(doc);
  await audit(c, 'request.create', 'staffRequest', ref.id, { type, date: doc.date, with: doc.withEmployeeId });
  if (doc.status === 'waiting_peer' && peer) await notify(peer.get('uid'), 'زميلك عاوز يبدّل معاك 🔁', `${doc.employeeName} طالب تغطي شيفته يوم ${doc.date}${doc.returnDate ? ` ويغطيلك يوم ${doc.returnDate}` : ''}`, '/requests', 'request');
  else await notifyApprovers(doc, branchOfData(me.data()), peer ? `${doc.withName} لسه معندوش حساب، اتأكد منه بنفسك قبل ما توافق.` : '');
  return { id: ref.id };
});

/** The GM, the managers of his branch and his supervisor. */
async function notifyApprovers(doc: Omit<StaffRequest, 'id'>, branchId: string, extra = '') {
  const t = doc.type === 'off_day' ? `طلب أجازة من ${doc.employeeName}` : `تبديل شيفت: ${doc.employeeName} ↔ ${doc.withName}`;
  const body = `يوم ${doc.date}${doc.note ? ` — ${doc.note}` : ''}${extra ? ` — ${extra}` : ''}`;
  await notifyRole('manager', t, body, '/requests', 'request', branchId);
  if (doc.supervisorId) {
    const s = await db.collection('employees').doc(doc.supervisorId).get();
    if (s.get('accessRole') === 'supervisor') await notify(s.get('uid'), t, body, '/requests', 'request');
  }
}

export const respondStaffRequest = callable<{ id: string; action: RequestAction; note?: string }, { status: string }>(async (r) => {
  const c = callerOf(r);
  const ref = db.collection('staffRequests').doc(req(r.data.id, 'المعرف مطلوب'));
  const s = await ref.get();
  if (!s.exists) throw new HttpsError('not-found', 'الطلب غير موجود');
  const cur = s.data() as StaffRequest;
  const owner = await db.collection('employees').doc(cur.employeeId).get();
  if (r.data.action === 'approve' || r.data.action === 'reject') assertInCallerBranch(owner.id, owner.data());
  const n = nextStatus(cur, r.data.action, { eid: c.eid, role: c.role });
  if ('error' in n) throw new HttpsError('permission-denied', n.error);
  const patch: Record<string, unknown> = { status: n.status, updatedAt: FieldValue.serverTimestamp() };
  if (r.data.action === 'approve' || r.data.action === 'reject') { patch.decidedByName = c.name; patch.decisionNote = str(r.data.note, 300) || null; }
  await ref.update(patch);
  await audit(c, `request.${r.data.action}`, 'staffRequest', ref.id, { employeeId: cur.employeeId, from: cur.status, to: n.status });
  const day = `يوم ${cur.date}`;
  if (r.data.action === 'peer_accept') await notifyApprovers({ ...cur, status: 'pending' }, branchOfData(owner.data()));
  if (r.data.action === 'peer_decline') await notify(owner.get('uid'), 'زميلك اعتذر عن التبديل', `${cur.withName} مش هيقدر ${day}`, '/requests', 'request');
  if (r.data.action === 'approve' || r.data.action === 'reject') {
    const ok = r.data.action === 'approve';
    const title = ok ? `اتوافق على ${cur.type === 'off_day' ? 'أجازتك' : 'التبديل'} ✅` : `اترفض ${cur.type === 'off_day' ? 'طلب الأجازة' : 'التبديل'}`;
    const body = `${day}${patch.decisionNote ? ` — ${patch.decisionNote}` : ''}`;
    await notify(owner.get('uid'), title, body, '/requests', 'request');
    if (cur.withEmployeeId) {
      const p = await db.collection('employees').doc(cur.withEmployeeId).get();
      await notify(p.get('uid'), title, `${body} (مع ${cur.employeeName})`, '/requests', 'request');
    }
  }
  return { status: n.status };
});

/* ───────── Pay month start day (e.g. 26 → 25) ───────── */

/** Moves this month's records to the right pay month after the start day changes, rebuilds the daily-training
 *  totals, KPI and leaderboard. Earlier months keep their labels (a short transition month; locked months never change). */
async function applyCycle(start: number, before: number, actor: Partial<Caller> | 'system') {
  const rid = currentRid()!;
  setTenantCycleStart(rid, start);
  const t = today();
  // This month under the old and the new start day — whichever begins first.
  const a = monthDays(monthKey(t, start), start)[0], b = monthDays(monthKey(t, before), before)[0];
  const from = a < b ? a : b;
  const touched = new Set<string>([monthKey(t)]);
  let moved = 0;
  for (const col of ['attendanceDays', 'dailyDrills', 'practicalAssessments', 'shiftChecklists']) {
    const snap = await db.collection(col).where('date', '>=', from).get();
    let batch = db.batch(), n = 0;
    for (const d of snap.docs) {
      const want = monthKey(d.get('date'));
      if (d.get('month') === want) continue;
      if (d.get('month')) touched.add(d.get('month'));
      touched.add(want);
      batch.update(d.ref, { month: want }); n++; moved++;
      if (n === 400) { await batch.commit(); batch = db.batch(); n = 0; }
    }
    if (n) await batch.commit();
  }
  for (const m of touched) {
    const drills = await db.collection('dailyDrills').where('month', '==', m).get();
    const agg = new Map<string, { employeeName: string; supervisorId: string | null; days: number; correct: number; total: number; dayIds: string[] }>();
    for (const d of drills.docs) {
      if (d.get('status') !== 'done') continue;
      const e = d.get('employeeId') as string;
      const x = agg.get(e) ?? { employeeName: d.get('employeeName') ?? '', supervisorId: d.get('supervisorId') ?? null, days: 0, correct: 0, total: 0, dayIds: [] as string[] };
      x.days++; x.correct += (d.get('correct') as number) ?? 0; x.total += ((d.get('results') as unknown[]) ?? []).length; x.dayIds.push(d.id);
      agg.set(e, x);
    }
    const old = await db.collection('dailyStats').where('month', '==', m).get();
    const batch = db.batch();
    for (const d of old.docs) if (!agg.has(d.get('employeeId'))) batch.delete(d.ref);
    for (const [e, x] of agg) batch.set(db.collection('dailyStats').doc(`${e}_${m}`), { employeeId: e, month: m, ...x, updatedAt: FieldValue.serverTimestamp() });
    await batch.commit();
  }
  await gdb.collection('restaurants').doc(rid).set({ payCycleAppliedDay: start }, { merge: true });
  await audit(actor, 'settings.pay_cycle', 'restaurant', rid, { before, after: start, moved, months: Array.from(touched) });
  const { recomputeMonths } = await import('./kpi');
  await recomputeMonths(Array.from(touched));
  const { buildLeaderboard } = await import('./engagement');
  for (const m of touched) await buildLeaderboard(m);
  return { moved, months: Array.from(touched).sort() };
}

export const setPayCycle = callable<{ startDay: number }, { moved: number; months: string[] }>(async (r) => {
  const c = callerOf(r, 'gm');
  assertAllBranches();
  const start = normalizeCycleStart(r.data.startDay);
  const rref = gdb.collection('restaurants').doc(currentRid()!);
  const cur = (await rref.get()).data() ?? {};
  const before = normalizeCycleStart(cur.payCycleAppliedDay ?? cur.payCycleStartDay);
  await rref.set({ payCycleStartDay: start }, { merge: true });
  return applyCycle(start, before, c);
});

/** The start day can also be changed straight on the restaurant document; the records follow automatically. */
export const onPayCycleChange = onDocumentUpdated({ document: 'restaurants/{rid}', region: 'europe-west1', timeoutSeconds: 300 }, async (ev) => {
  const after = ev.data?.after.data() ?? {};
  const start = normalizeCycleStart(after.payCycleStartDay);
  const applied = normalizeCycleStart(after.payCycleAppliedDay);
  if (start === applied) return;
  // Give a running setPayCycle call time to finish, then check again.
  await new Promise((res) => setTimeout(res, 5000));
  const now = (await gdb.collection('restaurants').doc(ev.params.rid).get()).data() ?? {};
  if (normalizeCycleStart(now.payCycleAppliedDay) === normalizeCycleStart(now.payCycleStartDay)) return;
  await withTenant(ev.params.rid, () => applyCycle(start, applied, 'system'));
});
