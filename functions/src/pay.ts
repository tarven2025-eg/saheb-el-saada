/** "فلوسي" (expected monthly pay) + staff requests (day off / shift swap). */
import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, getSetting, str, req, isMonth, isDate, today, type Caller } from './common';
import { computePay, rateFor, withPayDefaults, ADJ_KINDS, type PayAdjustment, type PayConfig, type PayResult } from '../../shared/pay';
import { withKpiDefaults, type KpiConfig, type GradeKey } from '../../shared/kpi';
import { summarizeMonth } from '../../shared/attendance';
import { monthKey } from '../../shared/dates';
import { positionById } from '../../shared/roles';
import { nextStatus, type RequestAction, type StaffRequest, type StaffRequestType } from '../../shared/requests';
import { loadShifts } from './attendanceSheet';

async function payFor(emp: FirebaseFirestore.DocumentSnapshot, month: string, cfg: PayConfig, kcfg: KpiConfig, lbRows: { eid: string; won?: boolean }[]): Promise<PayResult & { adjustments: (PayAdjustment & { id: string })[] }> {
  const [kpi, days, adj] = await Promise.all([
    db.collection('monthlyKPI').doc(`${emp.id}_${month}`).get(),
    db.collection('attendanceDays').where('employeeId', '==', emp.id).where('month', '==', month).get(),
    db.collection('payAdjustments').where('employeeId', '==', emp.id).where('month', '==', month).get(),
  ]);
  const att = days.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
  const s = att.length ? summarizeMonth(att, kcfg.attendance.monthlyOffDays) : null;
  const adjustments = adj.docs.map((d) => ({ id: d.id, amount: d.get('amount') as number, reasonAr: (d.get('reasonAr') as string) ?? '', kind: d.get('kind') as PayAdjustment['kind'] }));
  const res = computePay({
    rate: rateFor(cfg, emp.id, emp.get('positionId')),
    kpi: kpi.exists ? { total: kpi.get('result.total') as number, grade: kpi.get('result.grade') as GradeKey, locked: !!kpi.get('locked') } : null,
    attendance: s ? { offUnused: s.offUnused, unexcusedAbsences: s.unexcusedAbsences } : null,
    challengeWon: !!lbRows.find((r) => r.eid === emp.id)?.won,
    adjustments,
  }, cfg, { excellent: kcfg.grades.excellent, very_good: kcfg.grades.veryGood, good: kcfg.grades.good });
  return { ...res, adjustments };
}

async function loadCfg() {
  const [cfg, kcfg] = await Promise.all([getSetting<Partial<PayConfig>>('pay', {}), getSetting<Partial<KpiConfig>>('kpi', {})]);
  return { cfg: withPayDefaults(cfg), kcfg: withKpiDefaults(kcfg) };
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
  if (!canSee(c, emp)) throw new HttpsError('permission-denied', 'مرتبات الزملاء مش متاحة.');
  const { cfg, kcfg } = await loadCfg();
  if (!cfg.enabled) return { enabled: false, month };
  const res = await payFor(emp, month, cfg, kcfg, await lbOf(month));
  return { enabled: true, month, name: emp.get('fullName'), position: positionById(emp.get('positionId'))?.titleAr ?? '', ...res };
});

export const paySheet = callable<{ month: string }, unknown>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!isMonth(r.data.month)) throw new HttpsError('invalid-argument', 'الشهر غير صحيح');
  const { cfg, kcfg } = await loadCfg();
  const lb = await lbOf(r.data.month);
  const emps = (await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get()).docs.filter((d) => d.get('accessRole') !== 'gm');
  const rows = [];
  for (const e of emps) {
    const p = await payFor(e, r.data.month, cfg, kcfg, lb);
    rows.push({ employeeId: e.id, code: e.get('employeeCode') ?? '', name: e.get('fullName'), positionId: e.get('positionId'), position: positionById(e.get('positionId'))?.titleAr ?? '', ...p });
  }
  await audit(c, 'pay.sheet_view', 'payroll', r.data.month, { rows: rows.length });
  return { month: r.data.month, rows };
});

export const addPayAdjustment = callable<{ employeeId: string; month: string; kind: PayAdjustment['kind']; amount: number; reasonAr: string }, { id: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!isMonth(r.data.month)) throw new HttpsError('invalid-argument', 'الشهر غير صحيح');
  if (!(r.data.kind in ADJ_KINDS)) throw new HttpsError('invalid-argument', 'النوع غير صحيح');
  const amount = Math.round(Number(r.data.amount));
  if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 1_000_000) throw new HttpsError('invalid-argument', 'المبلغ غير صحيح');
  const emp = await db.collection('employees').doc(req(r.data.employeeId, 'الموظف مطلوب')).get();
  if (!emp.exists) throw new HttpsError('not-found', 'الموظف غير موجود');
  if (emp.id === c.eid && c.role !== 'gm') throw new HttpsError('permission-denied', 'متقدرش تضيف لنفسك.');
  const reasonAr = str(r.data.reasonAr, 300);
  const ref = await db.collection('payAdjustments').add({ employeeId: emp.id, month: r.data.month, kind: r.data.kind, amount, reasonAr, byName: c.name, byUid: c.uid, createdAt: FieldValue.serverTimestamp() });
  await audit(c, 'pay.adjust', 'payAdjustment', ref.id, { employeeId: emp.id, month: r.data.month, kind: r.data.kind, amount, reasonAr });
  const k = ADJ_KINDS[r.data.kind];
  await notify(emp.get('uid'), k.sign > 0 ? `اتضافلك ${k.ar} 💰` : `اتسجل عليك ${k.ar}`, `${Math.abs(amount)} جنيه${reasonAr ? ` — ${reasonAr}` : ''}`, '/pay', 'pay');
  return { id: ref.id };
});

export const deletePayAdjustment = callable<{ id: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ref = db.collection('payAdjustments').doc(req(r.data.id, 'المعرف مطلوب'));
  const s = await ref.get();
  if (!s.exists) throw new HttpsError('not-found', 'غير موجود');
  await ref.delete();
  await audit(c, 'pay.adjust_delete', 'payAdjustment', ref.id, { before: s.data() });
  return { ok: true };
});

/* ───────── Requests ───────── */

const reqView = (d: FirebaseFirestore.DocumentSnapshot) => ({ id: d.id, ...(d.data() as Omit<StaffRequest, 'id'>) });

export const listStaffRequests = callable<Record<string, never>, unknown>(async (r) => {
  const c = callerOf(r);
  const col = db.collection('staffRequests');
  const [mine, toMe, me, shifts] = await Promise.all([
    col.where('employeeId', '==', c.eid).get(),
    col.where('withEmployeeId', '==', c.eid).get(),
    db.collection('employees').doc(c.eid).get(),
    loadShifts(),
  ]);
  let manage: ReturnType<typeof reqView>[] = [];
  if (c.role !== 'staff') {
    const open = await col.where('status', 'in', ['pending', 'waiting_peer']).get();
    manage = open.docs.map(reqView).filter((x) => c.role !== 'supervisor' || x.supervisorId === c.eid).filter((x) => x.employeeId !== c.eid);
  }
  const emps = await db.collection('employees').where('status', '==', 'active').get();
  const myShift = shifts.find((s) => s.id === me.get('shiftId')) ?? null;
  const colleagues = emps.docs
    .filter((e) => e.id !== c.eid && e.get('department') === me.get('department') && !['gm', 'manager'].includes(e.get('accessRole')))
    .map((e) => ({ id: e.id, name: e.get('fullName') as string, position: positionById(e.get('positionId'))?.titleAr ?? '', shift: shifts.find((s) => s.id === e.get('shiftId'))?.nameAr ?? '' }));
  const { kcfg } = await loadCfg();
  const month = monthKey(today());
  const approvedOff = mine.docs.filter((d) => d.get('type') === 'off_day' && d.get('status') === 'approved' && String(d.get('date')).startsWith(month)).length;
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
    if (!peer.exists || peer.id === c.eid || peer.get('status') !== 'active') throw new HttpsError('invalid-argument', 'الزميل غير صحيح');
    if (r.data.returnDate && (!isDate(r.data.returnDate) || r.data.returnDate < today())) throw new HttpsError('invalid-argument', 'يوم الرد غير صحيح');
  }
  const doc: Omit<StaffRequest, 'id'> = {
    type, status: type === 'swap' ? 'waiting_peer' : 'pending',
    employeeId: c.eid, employeeName: me.get('fullName'), supervisorId: me.get('supervisorId') ?? null,
    date: r.data.date, withEmployeeId: peer?.id ?? null, withName: peer?.get('fullName') ?? null,
    returnDate: type === 'swap' && r.data.returnDate ? r.data.returnDate : null,
    note: str(r.data.note, 300), createdAtMs: Date.now(),
  };
  const ref = await col.add(doc);
  await audit(c, 'request.create', 'staffRequest', ref.id, { type, date: doc.date, with: doc.withEmployeeId });
  if (peer) await notify(peer.get('uid'), 'زميلك عاوز يبدّل معاك 🔁', `${doc.employeeName} طالب تغطي شيفته يوم ${doc.date}${doc.returnDate ? ` ويغطيلك يوم ${doc.returnDate}` : ''}`, '/requests', 'request');
  else await notifyApprovers(doc, ref.id);
  return { id: ref.id };
});

async function notifyApprovers(doc: Omit<StaffRequest, 'id'>, id: string) {
  const t = doc.type === 'off_day' ? `طلب أجازة من ${doc.employeeName}` : `تبديل شيفت: ${doc.employeeName} ↔ ${doc.withName}`;
  const body = `يوم ${doc.date}${doc.note ? ` — ${doc.note}` : ''}`;
  const mgrs = await db.collection('users').where('role', 'in', ['gm', 'manager']).where('status', '==', 'active').get();
  await Promise.all(mgrs.docs.map((m) => notify(m.id, t, body, '/requests', 'request')));
  if (doc.supervisorId) {
    const s = await db.collection('employees').doc(doc.supervisorId).get();
    if (s.get('accessRole') === 'supervisor') await notify(s.get('uid'), t, body, '/requests', 'request');
  }
  void id;
}

export const respondStaffRequest = callable<{ id: string; action: RequestAction; note?: string }, { status: string }>(async (r) => {
  const c = callerOf(r);
  const ref = db.collection('staffRequests').doc(req(r.data.id, 'المعرف مطلوب'));
  const s = await ref.get();
  if (!s.exists) throw new HttpsError('not-found', 'الطلب غير موجود');
  const cur = s.data() as StaffRequest;
  const n = nextStatus(cur, r.data.action, { eid: c.eid, role: c.role });
  if ('error' in n) throw new HttpsError('permission-denied', n.error);
  const patch: Record<string, unknown> = { status: n.status, updatedAt: FieldValue.serverTimestamp() };
  if (r.data.action === 'approve' || r.data.action === 'reject') { patch.decidedByName = c.name; patch.decisionNote = str(r.data.note, 300) || null; }
  await ref.update(patch);
  await audit(c, `request.${r.data.action}`, 'staffRequest', ref.id, { from: cur.status, to: n.status });
  const owner = await db.collection('employees').doc(cur.employeeId).get();
  const day = `يوم ${cur.date}`;
  if (r.data.action === 'peer_accept') await notifyApprovers({ ...cur, status: 'pending' }, ref.id);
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
