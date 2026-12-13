/**
 * Penalties (جزاءات) and the monthly advances sheet (السلف).
 * - A manager / GM gives a penalty in days (¼ … 30). The amount is worked out from the employee's base
 *   (base ÷ 30 per day) and comes off "فلوسي" right away. The manager can lift it again.
 * - The control desk (position "control") — and the GM — upload a photo of the advances sheet on the 15th.
 *   The AI reads names + amounts; they are matched to the waiters/captains (the positions that see فلوسي)
 *   and, after a review, saved as advances that come off their pay.
 */
import { callable, callerOf, callerFor, db, FieldValue, HttpsError, audit, notify, getSetting, str, req, isMonth, today, type Caller, currentRid } from './common';
import { geminiGenerate, GEMINI_SECRET, type GTool } from './gemini';
import { rateFor, withPayDefaults, penaltyAmount, daysAr, seesPay, type PayConfig } from '../../shared/pay';
import { monthKey } from '../../shared/dates';
import { dutiesOf } from '../../shared/duties';
import { positionById, isTrainingOnly } from '../../shared/roles';
import { isDeductionType, validDiscount, MAX_DEDUCTION, orderBill, deductionReason, type DeductionLine } from '../../shared/deductions';
import { tenantMenu } from './menu';
import { sectionScope, refuseOn, type Scope } from './sections';
import { sectionOf } from '../../shared/sections';

/**
 * Who may give penalties / deductions: management (and whoever holds the penalties duty) on everyone;
 * a section manager only on the people of his own section.
 */
async function payActor(r: Parameters<typeof callerOf>[0], kind: 'penalty' | 'deduction'): Promise<{ c: Caller; scope: Scope | null }> {
  try {
    const c = kind === 'penalty' ? await callerFor(r, 'penalties', 'manager') : callerOf(r, 'manager');
    return { c, scope: null };
  } catch (e) {
    let s: Scope;
    try { s = await sectionScope(r); } catch { throw e; }
    return { c: s.c, scope: s };
  }
}
const inScope = (scope: Scope | null, d: FirebaseFirestore.DocumentSnapshot) => !scope || (sectionOf(d.data() ?? {}) === scope.section && !refuseOn(scope, d));

const payCfg = async () => withPayDefaults(await getSetting<Partial<PayConfig>>('pay', {}));
const activeEmps = async () => (await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get()).docs.filter((d) => d.get('accessRole') !== 'gm' && !isTrainingOnly(d.get('positionId'), currentRid()));

/* ───────── Penalties ───────── */

export const penaltyTargets = callable<Record<string, never>, unknown>(async (r) => {
  const { scope } = await payActor(r, 'penalty');
  const cfg = await payCfg();
  return {
    month: monthKey(today()),
    section: scope?.section ?? null,
    employees: (await activeEmps()).filter((e) => inScope(scope, e)).map((e) => {
      const rate = rateFor(cfg, e.id, e.get('positionId'));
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
  if (emp.id === c.eid) throw new HttpsError('permission-denied', 'متقدرش تدي جزاء لنفسك.');
  if (emp.get('accessRole') === 'gm' || (emp.get('accessRole') === 'manager' && c.role !== 'gm')) throw new HttpsError('permission-denied', 'الجزاء على المديرين من الإدارة العليا بس.');
  if (scope) { const why = refuseOn(scope, emp); if (why) throw new HttpsError('permission-denied', why); }
  const rate = rateFor(await payCfg(), emp.id, emp.get('positionId'));
  if (!rate?.base) throw new HttpsError('failed-precondition', 'الموظف ده مفيش له مرتب متسجل — سجّل المرتب من الإعدادات الأول.');
  const amount = penaltyAmount(rate.base, days);
  const month = monthKey(today());
  const ref = await db.collection('payAdjustments').add({ employeeId: emp.id, month, kind: 'penalty', amount, days, reasonAr, byName: c.name, byUid: c.uid, createdAt: FieldValue.serverTimestamp() });
  await audit(c, 'pay.penalty', 'payAdjustment', ref.id, { employeeId: emp.id, month, days, amount, reasonAr, bySection: scope?.section ?? null });
  await notify(emp.get('uid'), `نازل عليك جزاء ${daysAr(days)} ⚠️`, `اتخصم ${amount} جنيه من مرتبك — السبب: ${reasonAr}`, '/pay', 'manager');
  return { id: ref.id, amount };
});

/* ───────── Deductions (خصومات): a menu item or a fixed amount the employee bears ───────── */

async function targetFor(c: Caller, employeeId: string, scope: Scope | null = null) {
  const emp = await db.collection('employees').doc(req(employeeId, 'اختار الموظف')).get();
  if (!emp.exists) throw new HttpsError('not-found', 'الموظف غير موجود');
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
  let discount = 0;
  let bill: ReturnType<typeof orderBill> | null = null;
  let amount: number;
  if (type === 'menu_item') {
    discount = Number(r.data.discount ?? 0);
    if (!validDiscount(discount)) throw new HttpsError('invalid-argument', 'الخصم على الأوردر من 10٪ لـ 50٪.');
    const raw = Array.isArray(r.data.items) ? r.data.items.slice(0, 30) : [];
    if (!raw.length) throw new HttpsError('invalid-argument', 'اختار الصنف من المنيو.');
    const menu = await tenantMenu();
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
    bill = orderBill(lines, discount);
    amount = bill.total;
  } else {
    amount = Math.round(Number(r.data.amount));
    if (type === 'other' && !note) throw new HttpsError('invalid-argument', 'اكتب سبب الخصم.');
  }
  if (!(amount >= 1 && amount <= MAX_DEDUCTION)) throw new HttpsError('invalid-argument', `المبلغ من 1 لـ ${MAX_DEDUCTION.toLocaleString('en-US')} جنيه.`);
  const reasonAr = deductionReason(type, lines, discount, note);
  const month = monthKey(today());
  const ref = await db.collection('payAdjustments').add({ employeeId: emp.id, month, kind: 'deduction', dtype: type, items: lines, discount, bill, note, amount, reasonAr, byName: c.name, byUid: c.uid, createdAt: FieldValue.serverTimestamp() });
  await audit(c, 'pay.deduction', 'payAdjustment', ref.id, { employeeId: emp.id, month, type, amount, reasonAr, bySection: scope?.section ?? null });
  await notify(emp.get('uid'), 'اتسجل عليك خصم', `اتخصم ${amount} جنيه من مرتبك — ${reasonAr}`, '/pay', 'manager');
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

/** The control desk or the GM. The control desk may upload only on the 15th (advances day). */
async function advancesCaller(r: Parameters<typeof callerOf>[0]): Promise<Caller & { control: boolean }> {
  const c = callerOf(r);
  if (c.role === 'gm') return { ...c, control: false };
  const me = await db.collection('employees').doc(c.eid).get();
  if (me.get('positionId') !== 'control' && !dutiesOf(me.data() as never).includes('advances')) throw new HttpsError('permission-denied', 'الصفحة دي للكنترول والمدير العام بس.');
  return { ...c, control: true };
}
const advancesDayOk = (c: { control: boolean }) => !c.control || Number(today().slice(8, 10)) === 15;
const DAY_MSG = 'رفع ورقة السلف بيبقى يوم 15 في الشهر بس.';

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

export const readAdvancesSheet = callable<{ image: { mimeType: string; data: string } }, unknown>(async (r) => {
  const c = await advancesCaller(r);
  if (!advancesDayOk(c)) throw new HttpsError('failed-precondition', DAY_MSG);
  const img = r.data.image;
  if (!img || !/^image\/(jpeg|png|webp)$/.test(String(img.mimeType)) || typeof img.data !== 'string' || img.data.length > 8_000_000) throw new HttpsError('invalid-argument', 'ارفع صورة واضحة (JPG أو PNG).');
  const res = await geminiGenerate({
    system: 'You read a handwritten or printed Egyptian restaurant advances sheet (كشف السلف). Copy each name exactly as written in Arabic and its amount as a number. Skip totals, headers and signatures. Never invent rows.',
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: img.mimeType, data: img.data } }, { text: 'استخرج كل الأسامي والمبالغ من ورقة السلف دي، وسجّلها بأداة save_advances.' }] }],
    tools: [READ_TOOL], forceTool: READ_TOOL.name, maxOutputTokens: 8000, timeoutMs: 120000,
  });
  const rows = ((res.calls[0]?.args as { rows?: { name: string; amount: number }[] } | undefined)?.rows ?? [])
    .filter((x) => x && typeof x.name === 'string' && Number(x.amount) > 0).slice(0, 300);
  if (!rows.length) throw new HttpsError('not-found', 'مقدرناش نقرا أسامي من الصورة. صوّرها تاني في نور كويس ومن غير ميل.');
  const cfg = await payCfg();
  const staff = (await activeEmps()).filter((e) => seesPay(cfg, e.get('positionId')));
  const options = staff.map((e) => ({ id: e.id, name: e.get('fullName') as string, position: positionById(e.get('positionId'))?.titleAr ?? '' }));
  const out = rows.map((x) => {
    const ranked = staff.map((e) => ({ e, s: fit(x.name, e.get('fullName')) })).filter((m) => m.s > 0).sort((a, b) => b.s - a.s);
    const top = ranked[0];
    const sure = !!top && (ranked.length === 1 || top.s > ranked[1].s);
    return { nameRead: x.name.trim(), amount: Math.round(Number(x.amount)), employeeId: top ? top.e.id : null, sure, candidates: ranked.slice(0, 4).map((m) => m.e.id) };
  });
  await audit(c, 'pay.advances_read', 'payroll', monthKey(today()), { rows: out.length, matched: out.filter((x) => x.employeeId).length });
  return { month: monthKey(today()), rows: out, options };
}, { secrets: [GEMINI_SECRET], timeoutSeconds: 180, memory: '512MiB' });

export const saveAdvances = callable<{ rows: { employeeId: string; amount: number; nameRead?: string }[] }, { saved: number; total: number }>(async (r) => {
  const c = await advancesCaller(r);
  if (!advancesDayOk(c)) throw new HttpsError('failed-precondition', DAY_MSG);
  const cfg = await payCfg();
  const month = monthKey(today());
  const staff = new Map((await activeEmps()).filter((e) => seesPay(cfg, e.get('positionId'))).map((e) => [e.id, e]));
  const rows = (Array.isArray(r.data.rows) ? r.data.rows : []).slice(0, 300)
    .map((x) => ({ employeeId: String(x?.employeeId ?? ''), amount: Math.round(Number(x?.amount)), nameRead: str(x?.nameRead, 120) }))
    .filter((x) => staff.has(x.employeeId) && x.amount > 0 && x.amount <= 1_000_000);
  if (!rows.length) throw new HttpsError('invalid-argument', 'مفيش سلف لويتر أو كابتن تتسجل.');
  // One sheet per month: a new upload replaces the earlier one.
  const old = await db.collection('payAdjustments').where('month', '==', month).where('source', '==', 'advancesSheet').get();
  const batch = db.batch();
  old.docs.forEach((d) => batch.delete(d.ref));
  for (const x of rows) batch.set(db.collection('payAdjustments').doc(), { employeeId: x.employeeId, month, kind: 'advance', amount: x.amount, reasonAr: `سلفة يوم 15${x.nameRead ? ` (${x.nameRead})` : ''}`, source: 'advancesSheet', byName: c.name, byUid: c.uid, createdAt: FieldValue.serverTimestamp() });
  await batch.commit();
  const total = rows.reduce((s, x) => s + x.amount, 0);
  await audit(c, 'pay.advances_save', 'payroll', month, { rows: rows.length, total, replaced: old.size });
  const sum = new Map<string, number>();
  rows.forEach((x) => sum.set(x.employeeId, (sum.get(x.employeeId) ?? 0) + x.amount));
  await Promise.all([...sum].map(([id, a]) => notify(staff.get(id)!.get('uid'), 'اتسجلت سلفتك 💵', `${a} جنيه اتخصموا من مرتب الشهر ده.`, '/pay', 'pay')));
  return { saved: rows.length, total };
});

export const listAdvances = callable<{ month?: string }, unknown>(async (r) => {
  const c = await advancesCaller(r);
  const month = isMonth(r.data.month) ? r.data.month! : monthKey(today());
  const snap = await db.collection('payAdjustments').where('month', '==', month).where('source', '==', 'advancesSheet').get();
  const names = new Map((await activeEmps()).map((e) => [e.id, { name: e.get('fullName') as string, position: positionById(e.get('positionId'))?.titleAr ?? '' }]));
  return {
    month, canUpload: advancesDayOk(c), today: today(),
    rows: snap.docs.map((d) => ({ id: d.id, employeeId: d.get('employeeId'), ...(names.get(d.get('employeeId')) ?? { name: '—', position: '' }), amount: d.get('amount'), reasonAr: d.get('reasonAr') })),
  };
});
