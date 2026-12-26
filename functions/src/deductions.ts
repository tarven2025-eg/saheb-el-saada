/**
 * Penalties (جزاءات) and the monthly advances sheet (السلف).
 * - A manager / GM gives a penalty in days (¼ … 30). The amount is worked out from the employee's base
 *   (base ÷ 30 per day) and comes off "فلوسي" right away. The manager can lift it again.
 * - The control desk (position "control") — and the GM — upload a photo of the advances sheet on the 15th.
 *   The AI reads names + amounts; they are matched to the waiters/captains (the positions that see فلوسي)
 *   and, after a review, saved as advances that come off their pay.
 */
import { callable, callerOf, callerFor, db, FieldValue, HttpsError, audit, notify, tellEmployee, getSetting, str, req, isMonth, today, type Caller, currentRid, assertFileMatches, assertInCallerBranch, branchOfData, ownContentBranch, withContentBranch, stayInOwnBranch } from './common';
import { geminiGenerate, GEMINI_SECRET, type GTool } from './gemini';
import { rateFor, payOf, penaltyAmount, daysAr, seesPay, type PayDoc } from '../../shared/pay';
import { monthKey } from '../../shared/dates';
import { dutiesOf } from '../../shared/duties';
import { positionById, isTrainingOnly, givesPenaltiesToAll } from '../../shared/roles';
import { DEDUCTION_TYPES, isDeductionType, validDiscount, MAX_DEDUCTION, orderBill, deductionReason, type AddedRates, type DeductionLine } from '../../shared/deductions';
import { DEFAULT_BILLING_POLICY } from '../../shared/billing';
import { isBuiltInMenu, tenantMenu } from './menu';
import { penaltyScope, refuseOn, type Scope } from './sections';
import { sectionOf } from '../../shared/sections';
import { notFoundReason } from './attendanceSheet';
import { uploadScope, advancesDay, sectionMembers, secAr, sectionsOn, sheetBranches, sheetNote, branchOfPeople, noAdvances } from './sectionUploads';
import { isSaadaRules } from '../../shared/roles';

/**
 * Who may give penalties / deductions: management (and whoever holds the penalties duty) on everyone;
 * a section manager only on the people of his own section. Whoever isn't management stays inside his own branch.
 */
async function payActor(r: Parameters<typeof callerOf>[0], kind: 'penalty' | 'deduction'): Promise<{ c: Caller; scope: Scope | null }> {
  try {
    const c = kind === 'penalty' ? await callerFor(r, 'penalties', 'manager') : callerOf(r, 'manager');
    return { c, scope: null };
  } catch (e) {
    if (kind === 'penalty') {
      // Any supervisor or management job gives penalties to everyone (a section manager stays on his section).
      const c = callerOf(r);
      const me = c.eid ? await db.collection('employees').doc(c.eid).get() : null;
      if (me?.exists && givesPenaltiesToAll(c.role, me.get('positionId'), me.get('managesSection'), isSaadaRules(currentRid()))) { await stayInOwnBranch(c); return { c, scope: null }; }
    }
    let s: Scope;
    try { s = kind === 'penalty' ? await penaltyScope(r) : await (await import('./sections')).sectionScope(r); } catch { throw e; }
    return { c: s.c, scope: s };
  }
}
/** True when this caller gives penalties to everyone (management, the penalties duty, a supervisor or a management job). */
export async function wholePenaltyGiver(r: Parameters<typeof callerOf>[0]): Promise<Caller | null> {
  try { const a = await payActor(r, 'penalty'); return a.scope ? null : a.c; } catch { return null; }
}
const inScope = (scope: Scope | null, d: FirebaseFirestore.DocumentSnapshot) => !scope || (sectionOf(d.data() ?? {}) === scope.section && !refuseOn(scope, d));

/** The salary table of an employee's own branch. */
const payCfg = async () => { const d = await getSetting<PayDoc>('pay', {}); return (e: FirebaseFirestore.DocumentSnapshot) => payOf(d, branchOfData(e.data()), isSaadaRules(currentRid())); };
const activeEmps = async () => (await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get()).docs.filter((d) => d.get('accessRole') !== 'gm' && !isTrainingOnly(d.get('positionId'), currentRid()));

/* ───────── Penalties ───────── */

export const penaltyTargets = callable<Record<string, never>, unknown>(async (r) => {
  const { scope } = await payActor(r, 'penalty');
  const cfg = await payCfg();
  return {
    month: monthKey(today()),
    section: scope?.section ?? null,
    employees: (await activeEmps()).filter((e) => inScope(scope, e)).map((e) => {
      const rate = rateFor(cfg(e), e.id, e.get('positionId'));
      return { id: e.id, name: e.get('fullName'), code: e.get('employeeCode') ?? '', position: positionById(e.get('positionId'))?.titleAr ?? '', base: rate?.base ?? 0 };
    }).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar')),
  };
});

export const addPenalty = callable<{ employeeId: string; days: number; reasonAr: string }, { id: string; amount: number }>(async (r) => {
  const { c, scope } = await payActor(r, 'penalty');
  const days = Math.round(Number(r.data.days) * 4) / 4;
  if (!Number.isFinite(days) || days < 0.25 || days > 30) throw new HttpsError('invalid-argument', 'عدد الأيام من ربع يوم لحد 30 يوم.');
  const reasonAr = req(str(r.data.reasonAr, 300), 'اكتب سبب الجزاء');
  const emp = await db.collection('employees').doc(req(r.data.employeeId, 'اختار الموظف')).get();
  if (!emp.exists) throw new HttpsError('not-found', 'الموظف غير موجود');
  assertInCallerBranch(emp.id, emp.data());
  if (emp.id === c.eid) throw new HttpsError('permission-denied', 'متقدرش تدي جزاء لنفسك.');
  if (emp.get('accessRole') === 'gm' || (emp.get('accessRole') === 'manager' && c.role !== 'gm')) throw new HttpsError('permission-denied', 'الجزاء على المديرين من الإدارة العليا بس.');
  if (scope) { const why = refuseOn(scope, emp); if (why) throw new HttpsError('permission-denied', why); }
  const rate = rateFor((await payCfg())(emp), emp.id, emp.get('positionId'));
  if (!rate?.base) throw new HttpsError('failed-precondition', 'الموظف ده مفيش له مرتب متسجل — سجّل المرتب من الإعدادات الأول.');
  const amount = penaltyAmount(rate.base, days);
  const month = monthKey(today());
  const ref = await db.collection('payAdjustments').add({ employeeId: emp.id, month, kind: 'penalty', amount, days, reasonAr, byName: c.name, byUid: c.uid, createdAt: FieldValue.serverTimestamp() });
  await audit(c, 'pay.penalty', 'payAdjustment', ref.id, { employeeId: emp.id, month, days, amount, reasonAr, bySection: scope?.section ?? null });
  await tellEmployee(emp, c, 'penalty', `نازل عليك جزاء ${daysAr(days)} ⚠️`, `اتخصم ${amount} جنيه من مرتبك — السبب: ${reasonAr}`, '/pay', 'manager');
  return { id: ref.id, amount };
});

/* ───────── Deductions (خصومات): a menu item or a fixed amount the employee bears ───────── */

async function targetFor(c: Caller, employeeId: string, scope: Scope | null = null) {
  const emp = await db.collection('employees').doc(req(employeeId, 'اختار الموظف')).get();
  if (!emp.exists) throw new HttpsError('not-found', 'الموظف غير موجود');
  assertInCallerBranch(emp.id, emp.data());
  if (scope) { const why = refuseOn(scope, emp); if (why) throw new HttpsError('permission-denied', why); }
  if (emp.id === c.eid) throw new HttpsError('permission-denied', 'متقدرش تسجل خصم على نفسك.');
  if (emp.get('accessRole') === 'gm' || (emp.get('accessRole') === 'manager' && c.role !== 'gm')) throw new HttpsError('permission-denied', 'الخصم على المديرين من الإدارة العليا بس.');
  if (isTrainingOnly(emp.get('positionId'), currentRid())) throw new HttpsError('failed-precondition', 'الموظف ده مطبخ — تدريب بس، ملوش مرتبات في الموقع.');
  return emp;
}

export const addDeduction = callable<{ employeeId: string; type: string; items?: { itemId: string; qty: number }[]; discount?: number; amount?: number; note?: string }, { id: string; amount: number }>(async (r) => {
  // Deductions: the restaurant manager and the GM on everyone; a section manager on his section.
  const { c, scope } = await payActor(r, 'deduction');
  const type = r.data.type;
  if (!isDeductionType(type)) throw new HttpsError('invalid-argument', 'اختار نوع الخصم.');
  const note = str(r.data.note, 300);
  const emp = await targetFor(c, r.data.employeeId, scope);
  let lines: DeductionLine[] = [];
  let rates: AddedRates = DEFAULT_BILLING_POLICY;
  let discount = 0;
  let bill: ReturnType<typeof orderBill> | null = null;
  let amount: number;
  if (type === 'menu_item') {
    discount = Number(r.data.discount ?? 0);
    if (!validDiscount(discount)) throw new HttpsError('invalid-argument', 'الخصم على الأوردر من 10٪ لـ 50٪.');
    const raw = Array.isArray(r.data.items) ? r.data.items.slice(0, 30) : [];
    if (!raw.length) throw new HttpsError('invalid-argument', 'اختار الصنف من المنيو.');
    // The dish and its price come from the menu the manager is looking at: it must be the employee's own.
    if (await ownContentBranch() !== await withContentBranch(branchOfData(emp.data()), ownContentBranch)) throw new HttpsError('failed-precondition', 'الموظف ده بيشتغل على منيو فرع تاني. اختار فرعه من فوق الأول عشان الخصم يتحسب بأسعار المنيو بتاعه.');
    const menu = await tenantMenu();
    if (!isBuiltInMenu(menu)) rates = await getSetting('billing', DEFAULT_BILLING_POLICY);
    const over = new Map((await db.collection('menuOverrides').get()).docs.map((d) => [d.id, d.get('price')]));
    const merged = new Map<string, DeductionLine>();
    for (const x of raw) {
      const item = menu.items.find((i) => i.id === x?.itemId);
      const qty = Math.round(Number(x?.qty));
      if (!item) throw new HttpsError('invalid-argument', 'صنف مش موجود في المنيو.');
      if (!(qty >= 1 && qty <= 50)) throw new HttpsError('invalid-argument', 'العدد من 1 لـ 50.');
      const o = over.get(item.id);
      const price = typeof o === 'number' ? o : item.price;
      const prev = merged.get(item.id);
      merged.set(item.id, { itemId: item.id, nameAr: item.nameAr, price, qty: Math.min(50, (prev?.qty ?? 0) + qty) });
    }
    lines = [...merged.values()];
    if (lines.some((l) => !(l.price > 0))) throw new HttpsError('failed-precondition', `الصنف ده من غير سعر في المنيو. سجّل الخصم من «${DEDUCTION_TYPES.other.ar}» واكتب المبلغ.`);
    bill = orderBill(lines, discount, rates);
    amount = bill.total;
  } else {
    amount = Math.round(Number(r.data.amount));
    if (type === 'other' && !note) throw new HttpsError('invalid-argument', 'اكتب سبب الخصم.');
  }
  if (!(amount >= 1 && amount <= MAX_DEDUCTION)) throw new HttpsError('invalid-argument', `المبلغ من 1 لـ ${MAX_DEDUCTION.toLocaleString('en-US')} جنيه.`);
  const reasonAr = deductionReason(type, lines, discount, note, rates);
  const month = monthKey(today());
  const ref = await db.collection('payAdjustments').add({ employeeId: emp.id, month, kind: 'deduction', dtype: type, items: lines, discount, bill, note, amount, reasonAr, byName: c.name, byUid: c.uid, createdAt: FieldValue.serverTimestamp() });
  await audit(c, 'pay.deduction', 'payAdjustment', ref.id, { employeeId: emp.id, month, type, amount, reasonAr, bySection: scope?.section ?? null });
  await tellEmployee(emp, c, 'deduction', 'اتسجل عليك خصم', `اتخصم ${amount} جنيه من مرتبك — ${reasonAr}`, '/pay', 'manager');
  return { id: ref.id, amount };
});

export const listDeductions = callable<{ month?: string }, unknown>(async (r) => {
  const { scope } = await payActor(r, 'deduction');
  const month = isMonth(r.data.month) ? r.data.month! : monthKey(today());
  const snap = await db.collection('payAdjustments').where('month', '==', month).where('kind', '==', 'deduction').get();
  const emps = (await activeEmps()).filter((e) => inScope(scope, e));
  const names = new Map(emps.map((e) => [e.id, e.get('fullName') as string]));
  return {
    month,
    rows: snap.docs.filter((d) => !scope || names.has(d.get('employeeId'))).map((d) => ({ id: d.id, employeeId: d.get('employeeId'), name: names.get(d.get('employeeId')) ?? '—', type: d.get('dtype') ?? 'other', amount: Math.abs(Number(d.get('amount') ?? 0)), reasonAr: d.get('reasonAr'), byName: d.get('byName'), at: d.get('createdAt')?.toMillis?.() ?? 0 }))
      .sort((a, b) => b.at - a.at),
  };
});

/** One employee's penalties and deductions for a month, with who gave each and why. The employee sees his own. */
export const employeePenalties = callable<{ employeeId?: string; month?: string }, { rows: { id: string; kind: 'penalty' | 'deduction'; days: number; amount: number; reasonAr: string; byName: string | null; at: number }[] }>(async (r) => {
  const c = callerOf(r);
  const id = r.data.employeeId || c.eid;
  if (!id) return { rows: [] };
  if (id !== c.eid) {
    const { scope } = await payActor(r, 'penalty');
    if (scope && !inScope(scope, await db.collection('employees').doc(String(id)).get())) throw new HttpsError('permission-denied', 'الموظف ده مش من قسمك.');
  }
  const month = isMonth(r.data.month) ? r.data.month! : monthKey(today());
  const snap = await db.collection('payAdjustments').where('employeeId', '==', id).where('month', '==', month).get();
  return {
    rows: snap.docs.filter((d) => d.get('kind') === 'penalty' || d.get('kind') === 'deduction')
      .map((d) => ({ id: d.id, kind: d.get('kind') as 'penalty' | 'deduction', days: Number(d.get('days') ?? 0), amount: Math.abs(Number(d.get('amount') ?? 0)), reasonAr: String(d.get('reasonAr') ?? ''), byName: d.get('byName') ?? null, at: d.get('createdAt')?.toMillis?.() ?? 0 }))
      .sort((a, b) => b.at - a.at),
  };
});

export const listPenalties = callable<{ month?: string }, unknown>(async (r) => {
  const { scope } = await payActor(r, 'penalty');
  const month = isMonth(r.data.month) ? r.data.month! : monthKey(today());
  const snap = await db.collection('payAdjustments').where('month', '==', month).where('kind', '==', 'penalty').get();
  const names = new Map((await activeEmps()).filter((e) => inScope(scope, e)).map((e) => [e.id, e.get('fullName') as string]));
  return {
    month,
    rows: snap.docs.filter((d) => !scope || names.has(d.get('employeeId'))).map((d) => ({ id: d.id, employeeId: d.get('employeeId'), name: names.get(d.get('employeeId')) ?? '—', days: d.get('days'), amount: d.get('amount'), reasonAr: d.get('reasonAr'), byName: d.get('byName'), at: d.get('createdAt')?.toMillis?.() ?? 0 }))
      .sort((a, b) => b.at - a.at),
  };
});

/* ───────── Advances sheet ───────── */

const DAY_MSG = 'رفع ورقة السلف بيبقى يوم 15 في الشهر بس.';
/** Who can get an advance: everyone with pay at Saheb El Saada; elsewhere the positions that see فلوسي. */
const advanceStaff = async () => { const cfg = await payCfg(); return (await activeEmps()).filter((e) => isSaadaRules(currentRid()) || seesPay(cfg(e), e.get('positionId'))); };

const norm = (s: string) => String(s ?? '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/[ً-ْـ]/g, '')
  .replace(/عبد\s+/g, 'عبد').replace(/ابو\s+/g, 'ابو').replace(/\s+/g, ' ').trim();
/** How well a short name from the sheet fits a full name (0 = no). */
function fit(sheet: string, full: string): number {
  const a = norm(sheet).split(' ').filter(Boolean), b = norm(full).split(' ').filter(Boolean);
  if (!a.length || !b.length) return 0;
  if (a.every((t, i) => b[i] === t)) return 3 + a.length;
  if (a[0] === b[0] && a.slice(1).every((t) => b.includes(t))) return 2 + a.length;
  if (a.every((t) => b.includes(t))) return 1 + a.length / 10;
  return 0;
}

const READ_TOOL: GTool = {
  name: 'save_advances',
  description: 'Save every row of the advances (سلف) sheet: the employee name exactly as written and the amount in EGP.',
  parametersJsonSchema: {
    type: 'object',
    properties: { rows: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, amount: { type: 'number' } }, required: ['name', 'amount'] } } },
    required: ['rows'],
  },
};

export const readAdvancesSheet = callable<{ image: { mimeType: string; data: string }; section?: string }, unknown>(async (r) => {
  const sc = await uploadScope(r, 'adv', r.data.section);
  const { c, section } = sc;
  if (!sc.anyDay && !advancesDay()) throw new HttpsError('failed-precondition', DAY_MSG);
  const img = r.data.image;
  if (!img || !/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(String(img.mimeType)) || typeof img.data !== 'string' || img.data.length > 12_000_000) throw new HttpsError('invalid-argument', 'ارفع صورة واضحة (JPG أو PNG) أو ملف PDF.');
  img.mimeType = assertFileMatches(img.mimeType, img.data);
  const res = await geminiGenerate({
    system: 'You read a handwritten or printed Egyptian restaurant advances sheet (كشف السلف). Copy each name exactly as written in Arabic and its amount as a number. Skip totals, headers and signatures. Never invent rows.',
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: img.mimeType, data: img.data } }, { text: 'استخرج كل الأسامي والمبالغ من ورقة السلف دي، وسجّلها بأداة save_advances.' }] }],
    tools: [READ_TOOL], forceTool: READ_TOOL.name, maxOutputTokens: 8000, timeoutMs: 120000,
  });
  const rows = ((res.calls[0]?.args as { rows?: { name: string; amount: number }[] } | undefined)?.rows ?? [])
    .filter((x) => x && typeof x.name === 'string' && Number(x.amount) > 0).slice(0, 300);
  if (!rows.length) throw new HttpsError('not-found', 'مقدرناش نقرا أسامي من الورقة. صوّرها تاني في نور كويس ومن غير ميل.');
  const all = await advanceStaff();
  const staff = section ? sectionMembers(all, section) : all;
  const options = staff.map((e) => ({ id: e.id, name: e.get('fullName') as string, position: positionById(e.get('positionId'))?.titleAr ?? '' }));
  const rank = (name: string, pool: typeof all) => pool.map((e) => ({ e, s: fit(name, e.get('fullName')) })).filter((m) => m.s > 0).sort((a, b) => b.s - a.s);
  const out = rows.map((x) => {
    const ranked = rank(x.name, staff);
    const top = ranked[0];
    const sure = !!top && (ranked.length === 1 || top.s > ranked[1].s);
    let problem: string | null = null;
    if (!top) {
      const elsewhere = section ? rank(x.name, all)[0] : undefined;
      const s = elsewhere ? sectionOf(elsewhere.e.data() ?? {}) : null;
      problem = elsewhere ? `ده «${elsewhere.e.get('fullName')}» وهو في قسم ${s ? secAr(s) : 'تاني'} مش ${secAr(section!)}` : `الاسم ده ${notFoundReason()}`;
    }
    return { nameRead: x.name.trim(), amount: Math.round(Number(x.amount)), employeeId: top ? top.e.id : null, sure, candidates: ranked.slice(0, 4).map((m) => m.e.id), problem };
  });
  await audit(c, 'pay.advances_read', 'payroll', monthKey(today()), { section, rows: out.length, matched: out.filter((x) => x.employeeId).length });
  return { month: monthKey(today()), section, rows: out, options };
}, { secrets: [GEMINI_SECRET], timeoutSeconds: 180, memory: '512MiB' });

/**
 * Saves the reviewed sheet. One sheet per branch each month: a new one (GM / control desk) replaces every advance of
 * the branches in it; a section replaces only its own. In a section, every row must be a person of that section.
 */
export const saveAdvances = callable<{ rows: { employeeId: string; amount: number; nameRead?: string }[]; section?: string }, { saved: number; total: number }>(async (r) => {
  const sc = await uploadScope(r, 'adv', r.data.section);
  const { c, section } = sc;
  if (!sc.anyDay && !advancesDay()) throw new HttpsError('failed-precondition', DAY_MSG);
  const month = monthKey(today());
  const all = await advanceStaff();
  const pool = section ? sectionMembers(all, section) : all;
  const staff = new Map(pool.map((e) => [e.id, e]));
  const raw = (Array.isArray(r.data.rows) ? r.data.rows : []).slice(0, 300)
    .map((x) => ({ employeeId: String(x?.employeeId ?? ''), amount: Math.round(Number(x?.amount)), nameRead: str(x?.nameRead, 120) }));
  const outside = raw.filter((x) => x.employeeId && !staff.has(x.employeeId));
  if (section && outside.length) throw new HttpsError('permission-denied', `فيه ${outside.length} اسم مش من قسم ${secAr(section)} — شيله أو اختار الشخص الصح.`);
  const rows = raw.filter((x) => staff.has(x.employeeId) && x.amount > 0 && x.amount <= 1_000_000);
  if (!rows.length) throw new HttpsError('invalid-argument', 'مفيش سلف لحد من الموظفين تتسجل.');
  const ids = new Set(pool.map((e) => e.id));
  const here = sheetBranches(rows.map((x) => staff.get(x.employeeId)!)); // another branch's sheet stays as it is
  const branchOf = await branchOfPeople();
  const old = (await db.collection('payAdjustments').where('month', '==', month).where('source', '==', 'advancesSheet').get()).docs
    .filter((d) => here.has(branchOf(d.get('employeeId'))) && (!section || d.get('section') === section || (!d.get('section') && ids.has(d.get('employeeId')))));
  const batch = db.batch();
  old.forEach((d) => batch.delete(d.ref));
  for (const x of rows) batch.set(db.collection('payAdjustments').doc(), { employeeId: x.employeeId, month, kind: 'advance', amount: x.amount, reasonAr: `سلفة يوم 15${x.nameRead ? ` (${x.nameRead})` : ''}`, source: 'advancesSheet', section: sectionOf(staff.get(x.employeeId)!.data() ?? {}), byName: c.name, byUid: c.uid, createdAt: FieldValue.serverTimestamp() });
  const total = rows.reduce((s, x) => s + x.amount, 0);
  for (const branchId of here) {
    const mine = rows.filter((x) => branchOf(x.employeeId) === branchId);
    batch.set(sheetNote('advancesUploads', section ? `${month}_${section}` : month, branchId), { month, section, branchId, rows: mine.length, total: mine.reduce((s, x) => s + x.amount, 0), none: false, byUid: c.uid, byName: c.name, uploadedAt: FieldValue.serverTimestamp() });
  }
  await batch.commit();
  await audit(c, 'pay.advances_save', 'payroll', month, { section, rows: rows.length, total, replaced: old.length });
  const sum = new Map<string, number>();
  rows.forEach((x) => sum.set(x.employeeId, (sum.get(x.employeeId) ?? 0) + x.amount));
  await Promise.all([...sum].map(([id, a]) => tellEmployee(staff.get(id)!, c, 'advance', 'اتسجلت سلفتك 💵', `${a} جنيه اتخصموا من مرتب الشهر ده.`, '/pay', 'pay')));
  return { saved: rows.length, total };
});

export const listAdvances = callable<{ month?: string; section?: string }, unknown>(async (r) => {
  const sc = await uploadScope(r, 'adv', r.data.section);
  const month = isMonth(r.data.month) ? r.data.month! : monthKey(today());
  const snap = await db.collection('payAdjustments').where('month', '==', month).where('source', '==', 'advancesSheet').get();
  const emps = await activeEmps();
  const ids = sc.section ? new Set(sectionMembers(emps, sc.section).map((e) => e.id)) : null;
  const names = new Map(emps.map((e) => [e.id, { name: e.get('fullName') as string, position: positionById(e.get('positionId'))?.titleAr ?? '' }]));
  return {
    month, canUpload: sc.anyDay || advancesDay(), today: today(), section: sc.section, whole: sc.whole, mine: sc.mine, sectionsOn: sectionsOn(),
    none: await noAdvances(sc.section ? `${month}_${sc.section}` : month, emps),
    rows: snap.docs.filter((d) => !ids || ids.has(d.get('employeeId'))).map((d) => ({ id: d.id, employeeId: d.get('employeeId'), ...(names.get(d.get('employeeId')) ?? { name: '—', position: '' }), amount: d.get('amount'), reasonAr: d.get('reasonAr') })),
  };
});
