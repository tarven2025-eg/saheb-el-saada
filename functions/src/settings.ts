/** System settings, menu verification overrides, learning-module approval, AI assistant. */
import Anthropic from '@anthropic-ai/sdk';
import { callable, callerOf, db, FieldValue, HttpsError, audit, str, req, isMonth, isDate, type Caller } from './common';
import { DEFAULT_BILLING_POLICY, type BillingPolicy } from '../../shared/billing';
import { withKpiDefaults, validateKpiConfig, type KpiConfig } from '../../shared/kpi';
import { summarizeMonth } from '../../shared/attendance';
import { MENU_ITEMS, MENU_CATEGORIES, categoryById } from '../../shared/data/menu2026';
import { LEARNING_PATHS } from '../../shared/academy';
import { PRACTICAL_TEMPLATES, type Competency, PRACTICAL_CATEGORIES } from '../../shared/practical';
import { atLeast, POSITIONS } from '../../shared/roles';
import type { ProposedAction } from '../../shared/aiActions';
import { propose, distribute, toolsFor, type AiScope } from './aiTools';
import { loadShifts } from './attendanceSheet';
import { isWeak, type CardState } from '../../shared/srs';
import { localDate, monthKey } from '../../shared/dates';

type SettingKey = 'billing' | 'kpi' | 'attendance' | 'general' | 'practicalTemplates';

function validateBilling(v: Partial<BillingPolicy>, c: Caller, prev: BillingPolicy): BillingPolicy {
  const n = (x: unknown, lo: number, hi: number, name: string) => {
    const y = Number(x);
    if (!(y >= lo && y <= hi)) throw new HttpsError('invalid-argument', `${name} خارج النطاق`);
    return y;
  };
  const out: BillingPolicy = {
    serviceRatePercent: n(v.serviceRatePercent ?? prev.serviceRatePercent, 0, 50, 'نسبة الخدمة'),
    taxRatePercent: n(v.taxRatePercent ?? prev.taxRatePercent, 0, 50, 'نسبة الضريبة'),
    taxBase: (['subtotal', 'subtotal_plus_service', 'subtotal_plus_service_plus_fee'] as const).includes(v.taxBase as never) ? v.taxBase! : prev.taxBase,
    showFeePerPerson: v.showFeePerPerson == null || (v.showFeePerPerson as unknown) === '' ? null : n(v.showFeePerPerson, 0, 100000, 'رسوم الحفلة'),
    serviceOnShowFee: !!v.serviceOnShowFee,
    rounding: (['none', 'nearest_0_5', 'nearest_1'] as const).includes(v.rounding as never) ? v.rounding! : 'none',
    verified: !!v.verified, notes: str(v.notes, 1000),
  };
  out.verifiedBy = out.verified ? (prev.verified ? prev.verifiedBy ?? c.uid : c.name) : null;
  out.verifiedAt = out.verified ? (prev.verified ? prev.verifiedAt ?? new Date().toISOString() : new Date().toISOString()) : null;
  return out;
}

export const updateSettings = callable<{ key: SettingKey; value: Record<string, unknown> }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'gm');
  const key = r.data.key;
  const ref = db.collection('systemSettings').doc(key);
  const prevSnap = await ref.get();
  const prev = prevSnap.data() ?? {};
  let value: Record<string, unknown>;
  switch (key) {
    case 'billing':
      value = validateBilling(r.data.value as Partial<BillingPolicy>, c, { ...DEFAULT_BILLING_POLICY, ...(prev as Partial<BillingPolicy>) }) as unknown as Record<string, unknown>;
      break;
    case 'kpi': {
      const cfg = withKpiDefaults(r.data.value as Partial<KpiConfig>);
      if (!['daily', 'exams'].includes(cfg.theoreticalSource)) throw new HttpsError('invalid-argument', 'مصدر الجزء النظري غير صحيح');
      if (!(cfg.attendance.monthlyOffDays >= 0 && cfg.attendance.monthlyOffDays <= 10)) throw new HttpsError('invalid-argument', 'أيام الأجازة الشهرية يجب أن تكون بين 0 و 10');
      if (!['manual', 'assessments'].includes(cfg.practicalSource)) throw new HttpsError('invalid-argument', 'مصدر الدرجة العملية غير صحيح');
      const errs = validateKpiConfig(cfg);
      if (errs.length) throw new HttpsError('invalid-argument', errs.join('، '));
      value = cfg as unknown as Record<string, unknown>;
      break;
    }
    case 'attendance': {
      const v = r.data.value;
      value = {
        admsEnabled: !!v.admsEnabled,
        allowedIps: Array.isArray(v.allowedIps) ? (v.allowedIps as unknown[]).map((x) => str(x, 64)).filter(Boolean).slice(0, 20) : [],
        doubleTapMinutes: Math.min(10, Math.max(0, Number(v.doubleTapMinutes ?? 2))),
      };
      break;
    }
    case 'general': {
      const v = r.data.value;
      value = { restaurantNameAr: str(v.restaurantNameAr, 120) || 'صاحب السعادة – مسرح ومطعم', aiEnabled: !!v.aiEnabled, aiModel: (['haiku', 'sonnet', 'opus'] as const).includes(v.aiModel as never) ? v.aiModel : 'haiku', soundDefault: !!v.soundDefault };
      break;
    }
    case 'practicalTemplates': {
      const v = r.data.value as Record<string, { competencies: Competency[] }>;
      value = {};
      for (const [tid, t] of Object.entries(v)) {
        if (!PRACTICAL_TEMPLATES.some((x) => x.id === tid)) throw new HttpsError('invalid-argument', `نموذج غير معروف ${tid}`);
        const comps = (t.competencies ?? []).map((cc) => ({ id: str(cc.id, 60), labelAr: str(cc.labelAr, 200), category: cc.category, weight: Number(cc.weight), observeAr: str(cc.observeAr, 500) }));
        if (!comps.length || comps.some((cc) => !cc.id || !cc.labelAr || !(cc.category in PRACTICAL_CATEGORIES) || !(cc.weight > 0))) throw new HttpsError('invalid-argument', 'كفاءات غير صالحة');
        const sum = comps.reduce((s, cc) => s + cc.weight, 0);
        if (Math.abs(sum - 100) > 0.5) throw new HttpsError('invalid-argument', `مجموع الأوزان في ${tid} يجب أن يكون 100 (الحالي ${sum})`);
        value[tid] = { competencies: comps };
      }
      break;
    }
    default:
      throw new HttpsError('invalid-argument', 'إعداد غير معروف');
  }
  await ref.set({ ...value, updatedAt: FieldValue.serverTimestamp(), updatedBy: c.uid }, { merge: key !== 'practicalTemplates' });
  await audit(c, `settings.${key}`, 'systemSettings', key, { before: prev, after: value });
  return { ok: true };
});

export const setMenuOverride = callable<{ itemId: string; patch: Record<string, unknown>; reason: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const item = MENU_ITEMS.find((i) => i.id === r.data.itemId);
  if (!item) throw new HttpsError('not-found', 'الصنف غير موجود');
  const reason = req(str(r.data.reason, 500), 'سبب التعديل/المصدر مطلوب');
  const p = r.data.patch ?? {};
  const out: Record<string, unknown> = {};
  if ('allergens' in p) out.allergens = Array.isArray(p.allergens) ? (p.allergens as unknown[]).map((x) => str(x, 60)).filter(Boolean) : null;
  if ('allergensVerified' in p) out.allergensVerified = !!p.allergensVerified;
  if ('ingredientsNoteAr' in p) out.ingredientsNoteAr = str(p.ingredientsNoteAr, 1000) || null;
  if ('servingInfoAr' in p) out.servingInfoAr = str(p.servingInfoAr, 500) || null;
  if ('extraGuestQuestions' in p) out.extraGuestQuestions = ((p.extraGuestQuestions as unknown[]) ?? []).map((x) => str(x, 300)).filter(Boolean).slice(0, 10);
  if ('commonMistakes' in p) out.commonMistakes = ((p.commonMistakes as unknown[]) ?? []).map((x) => str(x, 300)).filter(Boolean).slice(0, 10);
  if ('imageUrl' in p) out.imageUrl = str(p.imageUrl, 500) || null;
  if ('available' in p) out.available = p.available !== false;
  if ('price' in p) {
    if (c.role !== 'gm') throw new HttpsError('permission-denied', 'تعديل الأسعار للمدير العام فقط.');
    out.price = p.price == null || p.price === '' ? null : Math.max(0, Number(p.price));
  }
  if ('verificationStatus' in p) {
    out.verificationStatus = p.verificationStatus === 'verified' ? 'verified' : 'requires_verification';
    out.verifiedBy = out.verificationStatus === 'verified' ? c.name : null;
    out.verifiedAt = out.verificationStatus === 'verified' ? new Date().toISOString() : null;
  }
  const ref = db.collection('menuOverrides').doc(item.id);
  const before = (await ref.get()).data() ?? null;
  await ref.set({ ...out, updatedAt: FieldValue.serverTimestamp(), updatedBy: c.uid, updatedByName: c.name, history: FieldValue.arrayUnion({ by: c.name, at: new Date().toISOString(), reason, fields: Object.keys(out) }) }, { merge: true });
  await audit(c, 'menu.override', 'menuItem', item.id, { before, after: out, reason });
  return { ok: true };
});

export const approveLearningModule = callable<{ pathId: string; approved: boolean; notes?: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!LEARNING_PATHS.some((p) => p.id === r.data.pathId)) throw new HttpsError('not-found', 'المسار غير موجود');
  await db.collection('learningModules').doc(r.data.pathId).set({ approved: !!r.data.approved, notes: str(r.data.notes, 1000), reviewedBy: c.name, reviewedAt: FieldValue.serverTimestamp() }, { merge: true });
  await audit(c, 'academy.review', 'learningModule', r.data.pathId, { approved: !!r.data.approved });
  return { ok: true };
});

// ───────────── AI assistant (Claude) ─────────────

// Secret: `firebase functions:secrets:set ANTHROPIC_API_KEY`
const ANTHROPIC_SECRET = 'ANTHROPIC_API_KEY';
/**
 * The model for the managers' and supervisors' assistant is chosen in Settings (default: the cheapest).
 * Employees never reach this function: their helper runs in the browser from the site's own data, for free.
 */
const MODELS = {
  haiku: { id: 'claude-haiku-5-5', effort: 'high' as const, fallback: false },
  sonnet: { id: 'claude-sonnet-5-5', effort: 'medium' as const, fallback: false },
  opus: { id: 'claude-opus-5-5', effort: 'medium' as const, fallback: true },
};
type ModelKey = keyof typeof MODELS;

async function contextFor(c: Caller, month: string, date?: string): Promise<{ text: string; scope: AiScope }> {
  const lines: string[] = [];
  const today = localDate();
  lines.push(`# المنيو الرسمي 2026 (المصدر الوحيد لأسماء وأسعار وأوصاف الأصناف؛ الحساسية والمكونات الكاملة غير متوفرة)`);
  for (const i of MENU_ITEMS) lines.push(`- ${i.nameAr} | ${i.nameEn} | ${i.price} ج.م | ${categoryById(i.categoryId)?.nameAr}${i.descAr ? ' | ' + i.descAr : ''}${i.serves ? ' | يكفي فردين' : ''}`);
  const scopeEmployees = (atLeast(c.role, 'manager')
    ? (await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get()).docs
    : [...(await db.collection('employees').where('supervisorId', '==', c.eid).get()).docs, await db.collection('employees').doc(c.eid).get()]
  ).filter((e) => e.exists && e.get('status') !== 'suspended');
  const scope: AiScope = { role: c.role, eid: c.eid, employees: new Map(), shifts: new Map(), requests: new Map(), hasFile: false };
  for (const e of scopeEmployees) {
    scope.employees.set(e.id, { name: String(e.get('fullName') ?? ''), code: String(e.get('employeeCode') ?? ''), supervisorId: e.get('supervisorId') ?? null, uid: e.get('uid') ?? null, accessRole: e.get('accessRole'), positionId: e.get('positionId') });
  }
  const shifts = await loadShifts();
  shifts.forEach((sh) => scope.shifts.set(sh.id, `${sh.nameAr} (${sh.start}–${sh.end})`));
  lines.push(`\n# الموظفين المصرح بيهم لهذا المستخدم (${scopeEmployees.length}) — شهر ${month}`);
  const catWeak = new Map<string, number>();
  const dayLines: string[] = [];
  const offAllowance = withKpiDefaults((await db.collection('systemSettings').doc('kpi').get()).data() as Partial<KpiConfig> | undefined).attendance.monthlyOffDays;
  const roleAr: Record<string, string> = { gm: 'مدير عام', manager: 'مدير', supervisor: 'مشرف', staff: 'موظف' };
  const shiftName = (id?: string | null) => (id ? scope.shifts.get(id) ?? id : 'مش محددة');
  // Numbers computed here, so answers like "مين أكتر واحد متأخر" don't depend on the model counting.
  const stats: { id: string; name: string; kpi: number | null; late: number; absent: number; trainedToday: boolean; dailyDays: number; registered: boolean; supervisorId: string | null; staff: boolean }[] = [];
  for (const e of scopeEmployees) {
    const [kpi, prog, att, plans, daily, drill] = await Promise.all([
      db.collection('monthlyKPI').doc(`${e.id}_${month}`).get(),
      db.collection('trainingProgress').doc(e.id).get(),
      db.collection('attendanceDays').where('employeeId', '==', e.id).where('month', '==', month).get(),
      db.collection('developmentPlans').where('employeeId', '==', e.id).get(),
      db.collection('dailyStats').doc(`${e.id}_${month}`).get(),
      db.collection('dailyDrills').doc(`${e.id}_${today}`).get(),
    ]);
    const cards = (prog.get('cards') ?? {}) as Record<string, CardState>;
    const weakItems = Object.entries(cards).filter(([, cc]) => isWeak(cc)).map(([id]) => MENU_ITEMS.find((i) => i.id === id)).filter(Boolean);
    weakItems.forEach((i) => catWeak.set(i!.categoryId, (catWeak.get(i!.categoryId) ?? 0) + 1));
    const dd = date ? att.docs.find((d) => d.get('date') === date) : undefined;
    if (date) {
      const late = dd?.get('lateMinutes') ?? 0;
      const st = !dd ? 'مش في ملف اليوم' : dd.get('status') === 'off' ? 'أجازة' : dd.get('status') === 'absent' ? (dd.get('excused') ? 'غياب بإذن' : 'غياب بدون إذن') : late ? `متأخر ${late} دقيقة${dd.get('excused') ? ' بإذن' : ''}` : 'حاضر';
      dayLines.push(`- ${e.get('fullName')} (${e.get('employeeCode') ?? ''}): ${st}${dd?.get('firstIn') ? ` (حضر ${String(dd.get('firstIn')).slice(11, 16)})` : ''}${dd?.get('note') ? ` — ${dd.get('note')}` : ''}`);
    }
    const sm = summarizeMonth(att.docs.map((d) => ({ id: d.id, ...(d.data() as any) })), offAllowance);
    const dailyTxt = daily.exists ? `تدريب يومي: ${daily.get('days')} يوم بدقة ${Math.round(((daily.get('correct') ?? 0) / Math.max(1, daily.get('total') ?? 0)) * 100)}%` : 'تدريب يومي: لم يتدرب الشهر ده';
    const trainedToday = drill.exists && drill.get('status') === 'done';
    const comps = kpi.exists ? ((kpi.get('result.components') ?? []) as { labelAr: string; earnedPoints: number | null; maxPoints: number }[]).map((x) => `${x.labelAr} ${x.earnedPoints ?? '—'}/${x.maxPoints}`).join('، ') : '';
    stats.push({ id: e.id, name: `${e.get('fullName')} (${e.get('employeeCode') ?? ''})`, kpi: kpi.exists ? Number(kpi.get('result.total')) : null, late: sm.lateArrivals, absent: sm.unexcusedAbsences, trainedToday, dailyDays: daily.exists ? Number(daily.get('days') ?? 0) : 0, registered: !!e.get('uid'), supervisorId: e.get('supervisorId') ?? null, staff: e.get('accessRole') === 'staff' });
    lines.push(`- [id:${e.id}] ${e.get('fullName')} | كود ${e.get('employeeCode') ?? '—'} | وظيفة ${e.get('positionId')} | ${roleAr[e.get('accessRole')] ?? ''} | المشرف: ${scope.employees.get(e.get('supervisorId'))?.name ?? (e.get('supervisorId') ? 'مشرف خارج البيانات' : 'مفيش')} | الوردية: ${shiftName(e.get('shiftId'))} | ${e.get('uid') ? 'مسجل في الموقع' : 'لسه مسجلش في الموقع'} | KPI: ${kpi.exists ? `${kpi.get('result.total')}/100 (${kpi.get('result.gradeAr')})${comps ? ` [${comps}]` : ''}` : 'غير محسوب'} | حضور ${sm.presentDays} يوم | أجازة ${sm.offDays} (غير مأخوذة ${sm.offUnused}) | تأخير ${sm.lateArrivals} يوم | غياب بدون إذن ${sm.unexcusedAbsences} | ${dailyTxt} | تدرب النهارده: ${trainedToday ? 'أيوه' : 'لأ'} | أصناف ضعيفة: ${weakItems.slice(0, 5).map((i) => i!.nameAr).join('، ') || 'لا يوجد'} | خطط تطوير مفتوحة: ${plans.docs.filter((p) => ['proposed', 'active'].includes(p.get('status'))).length}`);
  }
  // Same names → the assistant must ask which one.
  const dupNames = new Map<string, string[]>();
  for (const e of scopeEmployees) { const k = String(e.get('fullName') ?? '').split(/\s+/).slice(0, 2).join(' '); dupNames.set(k, [...(dupNames.get(k) ?? []), `${e.get('fullName')} (${e.get('employeeCode') ?? ''})`]); }
  const dup = [...dupNames.values()].filter((v) => v.length > 1);
  const ranked = (f: (x: (typeof stats)[number]) => number, min = 1) => stats.filter((x) => f(x) >= min).sort((a, b) => f(b) - f(a)).map((x) => `${x.name}: ${f(x)}`).join('، ') || 'مفيش';
  const supNames = stats.filter((x) => ['supervisor', 'manager'].includes(String(scopeEmployees.find((e) => e.id === x.id)?.get('accessRole'))));
  lines.push(
    '\n# ملخصات محسوبة بالموقع (أرقام دقيقة — استخدمها هي في أي عدّ أو ترتيب)',
    `- ترتيب الـKPI (${month}): ${stats.filter((x) => x.kpi != null).sort((a, b) => b.kpi! - a.kpi!).map((x) => `${x.name}: ${x.kpi}`).join('، ') || 'لسه متحسبش'}`,
    `- أيام التأخير (${month}): ${ranked((x) => x.late)}`,
    `- غياب بدون إذن (${month}): ${ranked((x) => x.absent)}`,
    `- اتدربوا النهارده (${today}) — ${stats.filter((x) => x.staff && x.trainedToday).length} من ${stats.filter((x) => x.staff).length}. لسه متدربوش: ${stats.filter((x) => x.staff && !x.trainedToday).map((x) => x.name).join('، ') || 'كله اتدرب'}`,
    `- لسه مسجلوش في الموقع (${stats.filter((x) => !x.registered).length}): ${stats.filter((x) => !x.registered).map((x) => x.name).join('، ') || 'مفيش'}`,
    ...(atLeast(c.role, 'manager') ? [
      `- من غير مشرف (${stats.filter((x) => x.staff && !x.supervisorId).length}): ${stats.filter((x) => x.staff && !x.supervisorId).map((x) => x.name).join('، ') || 'مفيش'}`,
      `- حجم فريق كل مشرف: ${supNames.map((s) => `${s.name}: ${stats.filter((x) => x.supervisorId === s.id).length}`).join('، ') || 'مفيش مشرفين'}`,
    ] : []),
    `- أسماء متشابهة (لازم تسأل المستخدم يقصد مين بالكود): ${dup.map((v) => v.join(' / ')).join(' — ') || 'مفيش'}`,
  );
  if (date) lines.push(`\n# حضور يوم ${date} (من ملف المشرف)`, ...dayLines);
  if (catWeak.size) lines.push(`\n# أقسام المنيو الأضعف (عدد الأصناف الضعيفة): ${[...catWeak.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${MENU_CATEGORIES.find((x) => x.id === k)?.nameAr}: ${v}`).join('، ')}`);
  lines.push(`\n# الورديات (id: الاسم): ${shifts.map((sh) => `${sh.id}: ${sh.nameAr} ${sh.start}–${sh.end}`).join(' | ')}`);
  lines.push(`# الوظايف (id: الاسم): ${POSITIONS.map((p) => `${p.id}: ${p.titleAr}`).join(' | ')}`);
  if (atLeast(c.role, 'manager')) {
    const reqs = await db.collection('accessRequests').where('status', '==', 'pending').get();
    reqs.docs.forEach((d) => scope.requests.set(d.id, { name: String(d.get('fullName') ?? ''), matchedEmployeeId: d.get('matchedEmployeeId') ?? null }));
    lines.push(`\n# طلبات انضمام مستنية موافقة (${reqs.size})`, ...reqs.docs.map((d) => `- [uid:${d.id}] ${d.get('fullName')} | كتب كود ${d.get('employeeCode') ?? '—'} | ${d.get('matchedEmployeeId') ? `سجله في الكشف: [id:${d.get('matchedEmployeeId')}] ${d.get('matchedName')} — ${d.get('match') === 'conflict' || reqs.docs.some((o) => o.id !== d.id && o.get('matchedEmployeeId') === d.get('matchedEmployeeId')) ? '⚠️ أكتر من حساب كتب نفس الكود — المدير لازم يراجعه بنفسه من صفحة الموظفين' : d.get('match') === 'ok' ? 'مطابق' : 'الاسم مختلف (راجعه مع المدير)'}` : 'مفيش سجل مطابق'} | وظيفة: ${d.get('positionId')}`));
  }
  lines.push(`\n# مسارات الأكاديمية: ${LEARNING_PATHS.map((p) => `${p.titleAr} (${p.lessons.map((l) => l.titleAr).join('، ')})`).join(' | ')}`);
  return { text: lines.join('\n'), scope };
}

type ChatTurn = { role: 'user' | 'assistant'; content: string };
const MAX_TOOL_ROUNDS = 8;

const PERSONA = [
  'أنت "مساعد صاحب السعادة"، المساعد الشخصي للإدارة داخل نظام تدريب وأداء مطعم "صاحب السعادة – مسرح ومطعم".',
  'اتكلم بالعامية المصرية بأسلوب ودود ومختصر، ولو محتاج خطوات اكتبها في نقاط.',
  'استخدم فقط البيانات المرفقة. لو المعلومة مش موجودة قول بصراحة إنها مش متوفرة في النظام. ممنوع تخترع مكونات أو حساسية أو أسعار مش في المنيو.',
  'في أي عدد أو ترتيب (مين متأخر، مين أعلى KPI، مين متدربش، مين من غير مشرف) استخدم "ملخصات محسوبة بالموقع" زي ما هي، ومتعدّش بنفسك.',
  'الحضور بيتسجل من ملف Excel يومي بيرفعه المشرف (وقت الحضور + إذن/أجازة/غياب)، والموقع بيحسب التأخير بعد 10 دقايق سماح من ميعاد الوردية.',
  'تقدر تلخص الـKPI، تقارن، تحلل الحضور والأجازات، تقترح خطط تدريب، تكتب رسايل، وتجاوب على أي سؤال إداري. التوصيات (مكافأة/إنذار/ترقية) اكتبها كاقتراح والقرار للمستخدم.',
  '',
  'تنفيذ المهام — الدقة أهم حاجة لأن دي بيانات موظفين:',
  '- لما المستخدم يطلب تنفيذ حاجة، استخدم الأداة المناسبة. الأداة مش بتنفذ: بتعرض كارت فيه الأسماء والأكواد وزرار "نفّذ". متقولش أبدًا إن الحاجة اتعملت؛ قول إنها جاهزة ومستنية يضغط "نفّذ".',
  '- استخدم الـids بالظبط من البيانات ([id:...] للموظفين و[uid:...] للطلبات)، ومتعرضش الـids في كلامك؛ اذكر الاسم والكود.',
  '- لو الطلب بقاعدة (كل الويترز، فريق مشرف معيّن، اللي من غير مشرف، الكل) استخدم group بدل ما تختار الـids بنفسك.',
  '- أي "وزّع بالتساوي" استخدم distribute_evenly: الموقع هو اللي بيحسب التقسيمة.',
  '- لو الاسم اللي المستخدم كتبه يطابق أكتر من موظف، أو مش لاقيه، أو الطلب مش واضح (مين، أنهي يوم، أنهي مشرف)، اسأل سؤال قصير بالأسماء والأكواد قبل ما تجهّز أي حاجة. متخمنش أبدًا.',
  '- بعد ما تجهّز، اكتب في سطر واحد اللي هيحصل بالأرقام (مثلًا: 3 كروت، 12 موظف).',
  '- لو فيه ملف مرفق ("📎 ملف مرفق")، اقراه وحدد نوعه: كشف موظفين (كود + اسم) ← import_employees_from_file، أو حضور يوم ← upload_attendance_from_file. لخّص اللي فيه في سطرين قبل ما تجهّز.',
  '- لو الأداة رجعت خطأ، صلّحه وجرّب تاني أو اشرح للمستخدم المشكلة.',
  '- الإجراءات اللي اتنفذت أو اتلغت أو اترجعت بتظهر في المحادثة بين [ ]، متجهزهاش تاني إلا لو المستخدم طلب.',
].join('\n');

export const aiAssistant = callable<{ messages?: ChatTurn[]; prompt?: string; month?: string; date?: string; hasFile?: boolean }, { answer: string; model: string; actions: ProposedAction[] }>(async (r) => {
  const c = callerOf(r, 'staff');
  // Employees use the free helper in the browser; only managers and supervisors use (and pay for) Claude.
  if (!atLeast(c.role, 'supervisor')) throw new HttpsError('permission-denied', 'مساعد الموظفين بيشتغل من بيانات الموقع من غير ذكاء اصطناعي.');
  const general = await db.collection('systemSettings').doc('general').get();
  if (general.exists && general.get('aiEnabled') === false) throw new HttpsError('failed-precondition', 'المساعد الذكي مقفول من الإعدادات.');
  if (!process.env[ANTHROPIC_SECRET]) throw new HttpsError('failed-precondition', 'المساعد الذكي لسه متفعلش: محتاج مفتاح Claude يتحط على السيرفر.');
  const pick = MODELS[(general.get('aiModel') as ModelKey) in MODELS ? (general.get('aiModel') as ModelKey) : 'haiku'];
  // Conversation history from the client: last 20 turns, alternating, starting with the user. A turn may carry an attached sheet.
  let turns: ChatTurn[] = (r.data.messages ?? (r.data.prompt ? [{ role: 'user', content: r.data.prompt }] : []))
    .filter((t) => (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string' && t.content.trim())
    .map((t) => ({ role: t.role, content: str(t.content, 32000) }))
    .slice(-20);
  while (turns.reduce((n, t) => n + t.content.length, 0) > 120000 && turns.length > 1) turns = turns.slice(1);
  while (turns.length && turns[0].role !== 'user') turns = turns.slice(1);
  if (!turns.length || turns[turns.length - 1].role !== 'user') throw new HttpsError('invalid-argument', 'اكتب سؤالك');
  const month = isMonth(r.data.month) ? r.data.month : monthKey(localDate());
  const { text: ctx, scope } = await contextFor(c, month, isDate(r.data.date) ? r.data.date : undefined);
  scope.hasFile = !!r.data.hasFile;
  const emp = await db.collection('employees').doc(c.eid).get();
  const persona = `${PERSONA}\n${c.role === 'supervisor' ? 'المستخدم الحالي مشرف: البيانات المرفقة هي فريقه بس.' : 'المستخدم الحالي مدير: معاه كل الموظفين.'}`;
  const tools = toolsFor(c.role);
  const client = new Anthropic({ apiKey: process.env[ANTHROPIC_SECRET] });
  // System and tools stay identical during the tool rounds below (append-only history).
  const system: Anthropic.Beta.BetaTextBlockParam[] = [
    { type: 'text', text: persona },
    { type: 'text', text: ctx, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: `المستخدم الحالي: ${emp.get('fullName') ?? ''} — الصلاحية: ${c.role} — النهارده: ${localDate()} — الشهر: ${month}${scope.hasFile ? ' — فيه ملف مرفق في المحادثة' : ''}` },
  ];
  const messages: Anthropic.Beta.BetaMessageParam[] = turns.map((t) => ({ role: t.role, content: t.content }));
  const actions: ProposedAction[] = [];
  const texts: string[] = [];
  let model: string = pick.id;
  const nextId = (callId: string) => `a${actions.length + 1}_${callId.slice(-6)}`;
  try {
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const response = await client.beta.messages.create({
        model: pick.id,
        max_tokens: 16000,
        ...(pick.fallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
        output_config: { effort: pick.effort },
        system,
        tools,
        messages,
      });
      model = response.model;
      if (response.stop_reason === 'refusal') return { answer: 'معلش، مقدرش أساعد في الطلب ده. جرّب تكتبه بطريقة تانية 🙏', model, actions: [] };
      const t = response.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
      if (t) texts.push(t);
      const calls = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
      if (response.stop_reason !== 'tool_use' || !calls.length) break;
      messages.push({ role: 'assistant', content: response.content });
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = calls.map((call) => {
        if (call.name === 'distribute_evenly') {
          const d = distribute(call.input, scope);
          if (!d.ok) return { type: 'tool_result', tool_use_id: call.id, content: d.error, is_error: true };
          const made: string[] = [];
          for (const part of d.plan) {
            const sup = scope.employees.get(part.supervisorId)!;
            const res = propose('assign_supervisor', { summary: `${part.employeeIds.length} موظف ← ${sup.name}`, employeeIds: part.employeeIds, supervisorId: part.supervisorId }, scope, nextId(call.id));
            if (!res.ok) return { type: 'tool_result', tool_use_id: call.id, content: res.error, is_error: true };
            actions.push(res.action);
            made.push(`${sup.name}: ${part.employeeIds.length}`);
          }
          return { type: 'tool_result', tool_use_id: call.id, content: `جاهز: ${d.total} موظف على ${d.plan.length} مشرفين (${made.join('، ')}). اتعرض على المستخدم كارت لكل مشرف ولسه متنفذش.` };
        }
        const res = propose(call.name, call.input, scope, nextId(call.id));
        if (res.ok) actions.push(res.action);
        return res.ok
          ? { type: 'tool_result', tool_use_id: call.id, content: `جاهز: ${res.action.details.join(' / ')}. اتعرض على المستخدم كارت تأكيد ولسه متنفذش.` }
          : { type: 'tool_result', tool_use_id: call.id, content: res.error, is_error: true };
      });
      messages.push({ role: 'user', content: results });
    }
    const answer = texts.join('\n\n').trim() || (actions.length ? 'جهزتلك الإجراءات تحت 👇 راجع الأسماء واضغط "نفّذ".' : 'معلش، ماقدرتش أكوّن رد. جرّب تاني.');
    await audit(c, 'ai.chat', 'ai', month, { model, turns: turns.length, answerChars: answer.length, proposed: actions.map((a) => a.kind) });
    return { answer, model, actions };
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new HttpsError('resource-exhausted', 'ضغط كبير على المساعد دلوقتي، جرّب بعد دقيقة.');
    if (e instanceof Anthropic.AuthenticationError) throw new HttpsError('failed-precondition', 'مفتاح Claude اللي على السيرفر غلط.');
    if (e instanceof Anthropic.APIError) {
      console.error('Claude error', e.status, e.message);
      if (e.status === 400 && /credit|balance/i.test(e.message)) throw new HttpsError('failed-precondition', 'رصيد Claude خلص. اشحن من console.anthropic.com.');
      throw new HttpsError('unavailable', 'المساعد مش متاح دلوقتي، جرّب تاني بعد شوية.');
    }
    throw e;
  }
}, { secrets: [ANTHROPIC_SECRET], timeoutSeconds: 300 });

export const saveAiDraft = callable<{ kind: 'training_plan' | 'question' | 'material'; titleAr: string; content: string }, { id: string }>(async (r) => {
  const c = callerOf(r, 'supervisor');
  const ref = await db.collection('aiDrafts').add({ kind: ['training_plan', 'question', 'material'].includes(r.data.kind) ? r.data.kind : 'material', titleAr: req(str(r.data.titleAr, 200), 'العنوان مطلوب'), content: req(str(r.data.content, 20000), 'المحتوى مطلوب'), status: 'pending_approval', createdBy: c.uid, createdByName: c.name, createdAt: FieldValue.serverTimestamp() });
  await audit(c, 'ai.draft_save', 'aiDraft', ref.id);
  return { id: ref.id };
});

export const reviewAiDraft = callable<{ id: string; approve: boolean; notes?: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ref = db.collection('aiDrafts').doc(req(r.data.id, ''));
  await ref.update({ status: r.data.approve ? 'approved' : 'rejected', reviewedBy: c.name, reviewNotes: str(r.data.notes, 1000), reviewedAt: FieldValue.serverTimestamp() });
  await audit(c, r.data.approve ? 'ai.draft_approve' : 'ai.draft_reject', 'aiDraft', ref.id);
  return { ok: true };
});
