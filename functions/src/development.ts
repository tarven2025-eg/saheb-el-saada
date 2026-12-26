/**
 * Continuous development: practical assessments, on-shift observations,
 * surprise assessments, development meetings, improvement plans, training assignments.
 */
import { randomInt } from 'node:crypto';
import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, getEmployee, assertCanManageEmployee, assertEmployeeInBranch, isMonthLocked, str, req, isDate, today, type Caller, scheduled, asSystem } from './common';
import { withStyleCompetencies } from '../../shared/serviceStyleContent';
import { usedStyles } from '../../shared/profile';
import { activeProfile } from './profile';
import { templateById, scoreAssessment, weakCompetencies, type CompetencyRating, type Competency } from '../../shared/practical';
import { menusOfTeam, withMenuSync } from './menu';
import { LEARNING_PATHS } from '../../shared/academy';
import { weeklyActivities } from '../../shared/micro';
import { isoWeek, monthKey } from '../../shared/dates';
import { atLeast } from '../../shared/roles';
import { isWeak, type CardState } from '../../shared/srs';

const TYPES = ['observation', 'monthly', 'surprise', 'final_practical'] as const;

/** Maps a weak competency to recommended training (by keyword). */
function recommendTraining(comp: Competency) {
  const recs: { type: 'lesson' | 'menu' | 'coaching'; refId: string; titleAr: string }[] = [];
  const l = comp.labelAr + ' ' + comp.id;
  const lesson = (pathId: string, lessonId: string) => {
    const p = LEARNING_PATHS.find((x) => x.id === pathId)!;
    const ls = p.lessons.find((x) => x.id === lessonId)!;
    recs.push({ type: 'lesson', refId: `${pathId}/${lessonId}`, titleAr: `${p.titleAr}: ${ls.titleAr}` });
  };
  if (/menu|المنيو/.test(l)) recs.push({ type: 'menu', refId: 'flashcards', titleAr: 'مراجعة المنيو بالبطاقات التعليمية (الأصناف الضعيفة)' });
  if (/complaint|شكاو|guest|ضيف|communication|تواصل|greeting|استقبال/.test(l)) { lesson('path_guest', 'last_method'); lesson('path_guest', 'guest_scenarios'); }
  if (/sequence|تسلسل|service|خدمة|order|طلب|shift|وردية/.test(l)) { lesson('path_service', 'fifteen_steps'); lesson('path_service', 'service_timing'); }
  if (/sell|مبيعات|ترشيح/.test(l)) lesson('path_sales', 'sales_scripts');
  if (/hygiene|نظافة|safety|سلامة|appearance|مظهر/.test(l)) { lesson('path_haccp', 'personal_hygiene'); lesson('path_haccp', 'hazards'); }
  recs.push({ type: 'coaching', refId: comp.id, titleAr: `جلسة توجيه عملي مع المشرف على: ${comp.labelAr}` });
  return recs;
}

export const submitPracticalAssessment = callable<{
  employeeId: string; templateId: string; type: (typeof TYPES)[number]; date: string; shift: string; ratings: CompetencyRating[];
  observedSkill: string; specificBehavior: string; notes?: string; recommendation?: string; countsTowardKpi?: boolean; surpriseId?: string | null;
}, { id: string; percent: number | null; proposedPlans: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  const d = r.data;
  const emp = await assertCanManageEmployee(c, req(d.employeeId, 'الموظف مطلوب'));
  const tpl = templateById(d.templateId);
  if (!tpl) throw new HttpsError('invalid-argument', 'نموذج التقييم غير صحيح');
  // Managers may customize weights/competencies in systemSettings/practicalTemplates.
  const custom = await db.collection('systemSettings').doc('practicalTemplates').get();
  // Plus the items of the restaurant's service styles (restaurant profile), for the floor templates.
  const competencies: Competency[] = withStyleCompetencies(tpl.id, (custom.get(tpl.id)?.competencies as Competency[] | undefined) ?? tpl.competencies, usedStyles(await activeProfile()));
  if (!TYPES.includes(d.type)) throw new HttpsError('invalid-argument', 'نوع التقييم غير صحيح');
  if (!isDate(d.date) || d.date > today()) throw new HttpsError('invalid-argument', 'تاريخ غير صحيح');
  const month = monthKey(d.date);
  if (await isMonthLocked(emp.id, month)) throw new HttpsError('failed-precondition', 'سجل هذا الشهر مقفل.');
  const ratings = (d.ratings ?? []).filter((x) => competencies.some((cc) => cc.id === x.competencyId))
    .map((x) => ({ competencyId: x.competencyId, rating: x.rating == null ? null : Math.min(5, Math.max(1, Math.round(Number(x.rating)))), evidence: str(x.evidence, 500) }));
  if (!ratings.some((x) => x.rating != null)) throw new HttpsError('invalid-argument', 'قيّم كفاءة واحدة على الأقل');
  const observedSkill = req(str(d.observedSkill, 300), 'المهارة الملاحظة مطلوبة');
  const specificBehavior = req(str(d.specificBehavior, 2000), 'وصف السلوك المحدد (الدليل) مطلوب');
  const { percent, byCategory } = scoreAssessment(competencies, ratings);
  let surpriseRef = null;
  if (d.type === 'surprise') {
    surpriseRef = db.collection('surpriseAssessments').doc(req(d.surpriseId, 'اختر التقييم المفاجئ المرتبط'));
    const sp = await surpriseRef.get();
    if (!sp.exists || sp.get('employeeId') !== emp.id || sp.get('status') !== 'assigned') throw new HttpsError('failed-precondition', 'التقييم المفاجئ غير صالح.');
  }
  const ref = db.collection('practicalAssessments').doc();
  await ref.set({
    employeeId: emp.id, employeeName: emp.fullName, supervisorId: emp.supervisorId ?? null, positionId: emp.positionId, templateId: tpl.id, templateTitle: tpl.titleAr,
    competenciesSnapshot: competencies, type: d.type, date: d.date, shift: str(d.shift, 60), month, ratings, percent, byCategory,
    observedSkill, specificBehavior, notes: str(d.notes, 2000), recommendation: str(d.recommendation, 2000),
    evaluatorUid: c.uid, evaluatorEid: c.eid, evaluatorName: c.name, evaluatorRole: c.role, countsTowardKpi: d.countsTowardKpi !== false,
    status: 'submitted', surpriseId: d.surpriseId ?? null, createdAt: FieldValue.serverTimestamp(),
  });
  if (surpriseRef) await surpriseRef.update({ status: 'completed', resultAssessmentId: ref.id, completedAt: FieldValue.serverTimestamp(), completedBy: c.uid });
  await audit(c, 'assessment.submit', 'practicalAssessment', ref.id, { employeeId: emp.id, percent });
  await notify(emp.uid, 'تقييم عملي جديد', `${tpl.titleAr} بتاريخ ${d.date}`, '/development', 'assessment');

  // Recommend (not impose) improvement plans for weak competencies.
  const weak = weakCompetencies(competencies, ratings, 2);
  let proposedPlans = 0;
  for (const comp of weak) {
    const existing = await db.collection('developmentPlans').where('employeeId', '==', emp.id).where('competencyId', '==', comp.id).get();
    if (existing.docs.some((x) => ['proposed', 'active'].includes(x.get('status')))) continue;
    const due = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    await db.collection('developmentPlans').add({
      employeeId: emp.id, employeeName: emp.fullName, supervisorId: emp.supervisorId ?? null, competencyId: comp.id, competencyLabel: comp.labelAr,
      reasonAr: `تقييم ${comp.labelAr} = ${ratings.find((x) => x.competencyId === comp.id)?.rating}/5 في تقييم ${d.date}`,
      actions: recommendTraining(comp).map((a) => ({ ...a, done: false })), reassessmentDate: due, status: 'proposed',
      createdBy: 'system', sourceAssessmentId: ref.id, createdAt: FieldValue.serverTimestamp(),
      noteAr: 'خطة مقترحة آليًا للتطوير — لا تمثل إجراءً تأديبيًا وتتطلب اعتماد المدير.',
    });
    proposedPlans++;
  }
  return { id: ref.id, percent, proposedPlans };
});

/** Historical evaluations are immutable; corrections go through this audited workflow (GM or original evaluator). */
export const amendPracticalAssessment = callable<{ id: string; reason: string; action: 'void' | 'amend'; ratings?: CompetencyRating[]; notes?: string; countsTowardKpi?: boolean }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ref = db.collection('practicalAssessments').doc(req(r.data.id, ''));
  const s = await ref.get();
  if (!s.exists) throw new HttpsError('not-found', 'التقييم غير موجود');
  await assertEmployeeInBranch(s.get('employeeId'));
  const isOwner = s.get('evaluatorUid') === c.uid;
  if (!isOwner && c.role !== 'gm') throw new HttpsError('permission-denied', 'لا يمكن تعديل تقييم مدير/مشرف آخر إلا بواسطة الإدارة العليا عبر مسار معتمد.');
  if (await isMonthLocked(s.get('employeeId'), s.get('month'))) throw new HttpsError('failed-precondition', 'سجل الشهر مقفل.');
  const reason = req(str(r.data.reason, 1000), 'سبب التعديل مطلوب');
  const before = { ratings: s.get('ratings'), percent: s.get('percent'), notes: s.get('notes'), status: s.get('status'), countsTowardKpi: s.get('countsTowardKpi') };
  const upd: Record<string, unknown> = { amendments: FieldValue.arrayUnion({ by: c.name, byUid: c.uid, at: new Date().toISOString(), reason, action: r.data.action, before }) };
  if (r.data.action === 'void') upd.status = 'voided';
  else {
    const comps = s.get('competenciesSnapshot') as Competency[];
    if (r.data.ratings) {
      const ratings = r.data.ratings.filter((x) => comps.some((cc) => cc.id === x.competencyId)).map((x) => ({ competencyId: x.competencyId, rating: x.rating == null ? null : Math.min(5, Math.max(1, Math.round(Number(x.rating)))), evidence: str(x.evidence, 500) }));
      const sc = scoreAssessment(comps, ratings);
      Object.assign(upd, { ratings, percent: sc.percent, byCategory: sc.byCategory });
    }
    if (r.data.notes !== undefined) upd.notes = str(r.data.notes, 2000);
    if (r.data.countsTowardKpi !== undefined) upd.countsTowardKpi = !!r.data.countsTowardKpi;
  }
  await ref.update(upd);
  await audit(c, `assessment.${r.data.action}`, 'practicalAssessment', ref.id, { employeeId: s.get('employeeId'), reason, before });
  return { ok: true };
});

const SURPRISE_KINDS = {
  menu_item: 'اشرح صنفًا عشوائيًا من المنيو',
  difficult_guest: 'تعامل مع موقف ضيف صعب',
  service_demo: 'اعرض خطوات الخدمة عمليًا',
  food_safety: 'حدد خطرًا على سلامة الغذاء',
} as const;

export const assignSurpriseAssessment = callable<{ employeeId: string; kind: keyof typeof SURPRISE_KINDS; promptAr?: string; dueBy?: string }, { id: string; promptAr: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const emp = await assertCanManageEmployee(c, req(r.data.employeeId, 'الموظف مطلوب'));
  if (!(r.data.kind in SURPRISE_KINDS)) throw new HttpsError('invalid-argument', 'نوع غير صحيح');
  let promptAr = str(r.data.promptAr, 1000);
  let menuItemId: string | null = null;
  if (r.data.kind === 'menu_item' && !promptAr) {
    const menu = await menusOfTeam()(emp); // a dish of his own branch, whichever branch the manager is looking at
    const pool = menu.items.filter((i) => !i.isAddon);
    if (!pool.length) throw new HttpsError('failed-precondition', 'لسه مفيش منيو للمطعم. ارفع المنيو من صفحة "مطعمي" الأول.');
    const it = pool[randomInt(pool.length)];
    menuItemId = it.id;
    promptAr = `اشرح للضيف صنف "${it.nameAr}" (${it.nameEn}): ${it.price > 0 ? `السعر ${it.price} ${menu.currency}، ` : ''}القسم، الوصف المطبوع، وأي خيارات يجب سؤال الضيف عنها.`;
  }
  if (!promptAr) promptAr = SURPRISE_KINDS[r.data.kind];
  const ref = await db.collection('surpriseAssessments').add({
    employeeId: emp.id, employeeName: emp.fullName, supervisorId: emp.supervisorId ?? null, kind: r.data.kind, kindLabel: SURPRISE_KINDS[r.data.kind],
    promptAr, menuItemId, dueBy: isDate(r.data.dueBy) ? r.data.dueBy : null, status: 'assigned', assignedBy: c.uid, assignedByName: c.name, createdAt: FieldValue.serverTimestamp(),
  });
  // intentionally NOT notifying the employee (unannounced assessment)
  await audit(c, 'surprise.assign', 'surpriseAssessment', ref.id, { employeeId: emp.id, kind: r.data.kind });
  return { id: ref.id, promptAr };
});

export const cancelSurpriseAssessment = callable<{ id: string; reason: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ref = db.collection('surpriseAssessments').doc(req(r.data.id, 'الاختبار مطلوب'));
  const s = await ref.get();
  if (!s.exists) throw new HttpsError('not-found', 'الاختبار ده مش موجود.');
  const employeeId = s.get('employeeId');
  await assertEmployeeInBranch(employeeId);
  await ref.update({ status: 'cancelled', cancelReason: req(str(r.data.reason, 500), 'السبب مطلوب'), cancelledBy: c.uid });
  await audit(c, 'surprise.cancel', 'surpriseAssessment', ref.id, { employeeId });
  return { ok: true };
});

export const saveDevelopmentMeeting = callable<{ id?: string; employeeId: string; month: string; strengths: string; improvementAreas: string; employeeFeedback?: string; trainingCompleted?: string; nextGoals: string[]; managerRecommendations: string }, { id: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const d = r.data;
  const emp = await assertCanManageEmployee(c, req(d.employeeId, 'الموظف مطلوب'));
  if (!/^\d{4}-\d{2}$/.test(d.month)) throw new HttpsError('invalid-argument', 'الشهر غير صحيح');
  const data = {
    employeeId: emp.id, employeeName: emp.fullName, supervisorId: emp.supervisorId ?? null, month: d.month,
    strengths: req(str(d.strengths, 2000), 'نقاط القوة مطلوبة'), improvementAreas: req(str(d.improvementAreas, 2000), 'مجالات التحسين مطلوبة'),
    employeeFeedback: str(d.employeeFeedback, 2000), trainingCompleted: str(d.trainingCompleted, 2000),
    nextGoals: (d.nextGoals ?? []).map((g) => str(g, 300)).filter(Boolean).slice(0, 10), managerRecommendations: str(d.managerRecommendations, 2000),
    heldBy: c.uid, heldByName: c.name, updatedAt: FieldValue.serverTimestamp(),
  };
  let ref;
  if (d.id) {
    ref = db.collection('developmentMeetings').doc(d.id);
    const s = await ref.get();
    if (!s.exists || (s.get('heldBy') !== c.uid && c.role !== 'gm')) throw new HttpsError('permission-denied', 'يمكن لصاحب الاجتماع أو الإدارة العليا فقط تعديله.');
    await ref.update({ ...data, edits: FieldValue.arrayUnion({ by: c.name, at: new Date().toISOString() }) });
  } else {
    ref = db.collection('developmentMeetings').doc();
    await ref.set({ ...data, employeeAcknowledged: false, createdAt: FieldValue.serverTimestamp() });
  }
  await audit(c, 'meeting.save', 'developmentMeeting', ref.id, { employeeId: emp.id });
  await notify(emp.uid, 'اجتماع التطوير الشهري', 'تمت إضافة ملخص اجتماع التطوير. يمكنك إضافة ملاحظاتك.', '/development', 'meeting');
  return { id: ref.id };
});

export const acknowledgeMeeting = callable<{ id: string; employeeFeedback?: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'staff');
  const ref = db.collection('developmentMeetings').doc(req(r.data.id, ''));
  const s = await ref.get();
  if (!s.exists || s.get('employeeId') !== c.eid) throw new HttpsError('permission-denied', '');
  const upd: Record<string, unknown> = { employeeAcknowledged: true, acknowledgedAt: FieldValue.serverTimestamp() };
  if (r.data.employeeFeedback) upd.employeeFeedback = str(r.data.employeeFeedback, 2000);
  await ref.update(upd);
  return { ok: true };
});

export const upsertDevelopmentPlan = callable<{ id?: string; employeeId?: string; competencyId?: string; competencyLabel?: string; reasonAr?: string; actions?: { type: string; refId: string; titleAr: string; done?: boolean }[]; reassessmentDate?: string; status?: 'proposed' | 'active' | 'completed' | 'cancelled'; outcome?: string }, { id: string }>(async (r) => {
  const c = callerOf(r, 'staff');
  const d = r.data;
  if (d.id) {
    const ref = db.collection('developmentPlans').doc(d.id);
    const s = await ref.get();
    if (!s.exists) throw new HttpsError('not-found', '');
    // Employee may only tick off their own actions.
    if (c.role === 'staff' || s.get('employeeId') === c.eid) {
      if (s.get('employeeId') !== c.eid || !d.actions) throw new HttpsError('permission-denied', '');
      const actions = (s.get('actions') as { refId: string; done: boolean }[]).map((a) => ({ ...a, done: a.done || !!d.actions!.find((x) => x.refId === a.refId)?.done }));
      await ref.update({ actions, updatedAt: FieldValue.serverTimestamp() });
      return { id: ref.id };
    }
    await assertCanManageEmployee(c, s.get('employeeId'));
    const upd: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp(), updatedBy: c.uid };
    if (d.status) {
      if ((d.status === 'active' || d.status === 'cancelled') && !atLeast(c.role, 'manager')) throw new HttpsError('permission-denied', 'اعتماد/إلغاء الخطة للمدير.');
      upd.status = d.status;
    }
    if (d.actions) upd.actions = d.actions.map((a) => ({ type: str(a.type, 20), refId: str(a.refId, 120), titleAr: str(a.titleAr, 300), done: !!a.done }));
    if (isDate(d.reassessmentDate)) upd.reassessmentDate = d.reassessmentDate;
    if (d.outcome !== undefined) upd.outcome = str(d.outcome, 2000);
    await ref.update(upd);
    await audit(c, 'plan.update', 'developmentPlan', ref.id, { employeeId: s.get('employeeId'), status: d.status ?? null });
    if (d.status === 'active') await notify((await getEmployee(s.get('employeeId'))).uid, 'خطة تطوير جديدة', `خطة لتحسين: ${s.get('competencyLabel')}`, '/development', 'plan');
    return { id: ref.id };
  }
  callerOf(r, 'manager');
  const emp = await assertCanManageEmployee(c, req(d.employeeId, 'الموظف مطلوب'));
  const ref = await db.collection('developmentPlans').add({
    employeeId: emp.id, employeeName: emp.fullName, supervisorId: emp.supervisorId ?? null, competencyId: str(d.competencyId, 80) || 'custom',
    competencyLabel: req(str(d.competencyLabel, 200), 'المهارة مطلوبة'), reasonAr: str(d.reasonAr, 1000),
    actions: (d.actions ?? []).map((a) => ({ type: str(a.type, 20), refId: str(a.refId, 120), titleAr: str(a.titleAr, 300), done: false })),
    reassessmentDate: isDate(d.reassessmentDate) ? d.reassessmentDate : null, status: atLeast(c.role, 'manager') ? 'active' : 'proposed',
    createdBy: c.uid, createdByName: c.name, createdAt: FieldValue.serverTimestamp(),
    noteAr: 'خطة تطوير — لا تمثل إجراءً تأديبيًا.',
  });
  await audit(c, 'plan.create', 'developmentPlan', ref.id, { employeeId: emp.id });
  return { id: ref.id };
});

// ───────────── Training assignments ─────────────

export const assignTraining = callable<{ employeeIds: string[]; kind: 'menu_category' | 'lesson' | 'exam' | 'custom'; refId: string; titleAr: string; dueDate?: string; minutes?: number; link?: string }, { created: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ids = Array.from(new Set(r.data.employeeIds ?? [])).slice(0, 200);
  let created = 0;
  for (const id of ids) {
    const emp = await assertCanManageEmployee(c, id);
    await db.collection('trainingAssignments').add({
      employeeId: emp.id, employeeName: emp.fullName, supervisorId: emp.supervisorId ?? null, uid: emp.uid ?? null,
      kind: r.data.kind, refId: str(r.data.refId, 120), titleAr: req(str(r.data.titleAr, 300), 'العنوان مطلوب'), minutes: Math.min(60, Number(r.data.minutes ?? 15)),
      link: str(r.data.link, 200).startsWith('/') ? str(r.data.link, 200) : null,
      dueDate: isDate(r.data.dueDate) ? r.data.dueDate : null, month: monthKey(today()), week: isoWeek(today()), status: 'assigned',
      assignedBy: c.uid, assignedByName: c.name, createdAt: FieldValue.serverTimestamp(),
    });
    await notify(emp.uid, 'تدريب جديد مُسند إليك', str(r.data.titleAr, 300), '/development', 'training');
    created++;
  }
  await audit(c, 'training.assign', 'trainingAssignment', r.data.refId, { count: created });
  return { created };
});

export const completeTrainingAssignment = callable<{ id: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'staff');
  const ref = db.collection('trainingAssignments').doc(req(r.data.id, ''));
  const s = await ref.get();
  if (!s.exists || s.get('employeeId') !== c.eid) throw new HttpsError('permission-denied', '');
  if (s.get('kind') === 'exam') throw new HttpsError('failed-precondition', 'يكتمل تلقائيًا عند تسليم الاختبار.');
  await ref.update({ status: 'completed', completedAt: FieldValue.serverTimestamp() });
  return { ok: true };
});

async function generateWeekly(actor: Caller | 'system') {
  const week = isoWeek(today());
  const emps = await db.collection('employees').where('status', '==', 'active').get();
  const menuOf = menusOfTeam();
  let created = 0;
  for (const e of emps.docs) {
    // Each employee trains on his own branch's menu.
    const tmenu = await menuOf(e.data());
    const menuItems = tmenu.items;
    const exists = await db.collection('trainingAssignments').where('employeeId', '==', e.id).where('week', '==', week).where('assignedBy', '==', 'system').limit(1).get();
    if (!exists.empty) continue;
    const prog = await db.collection('trainingProgress').doc(e.id).get();
    const cards = (prog.get('cards') ?? {}) as Record<string, CardState>;
    const weakCats = new Map<string, number>();
    for (const [itemId, card] of Object.entries(cards)) {
      if (!isWeak(card)) continue;
      const cat = menuItems.find((i) => i.id === itemId)?.categoryId;
      if (cat) weakCats.set(cat, (weakCats.get(cat) ?? 0) + 1);
    }
    const weakIds = [...weakCats.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
    const acts = withMenuSync(tmenu, () => weeklyActivities(week, e.get('positionId'), weakIds));
    const batch = db.batch();
    for (const a of acts) {
      batch.set(db.collection('trainingAssignments').doc(), {
        employeeId: e.id, employeeName: e.get('fullName'), supervisorId: e.get('supervisorId') ?? null, uid: e.get('uid') ?? null,
        kind: a.kind, refId: a.refId, titleAr: a.titleAr, minutes: a.minutes, link: a.link, dueDate: null, month: monthKey(today()), week,
        status: 'assigned', assignedBy: 'system', assignedByName: 'التدريب الأسبوعي', micro: true, createdAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
    await notify(e.get('uid'), 'تدريب الأسبوع جاهز', `${acts.length} أنشطة قصيرة (10–15 دقيقة لكل نشاط)`, '/development', 'training');
    created += acts.length;
  }
  await audit(actor, 'training.weekly_generate', 'trainingAssignment', week, { created });
  return { week, created };
}

export const weeklyMicroTraining = scheduled({ schedule: '0 7 * * 6', timeZone: 'Africa/Cairo' }, async () => { await generateWeekly('system'); });
export const runWeeklyTrainingNow = callable<void, { week: string; created: number }>(async (r) => { const c = callerOf(r, 'manager'); return asSystem(() => generateWeekly(c)); });

export const recordPracticeActivity = callable<{ kind: string; score: number; total: number; meta?: Record<string, unknown> }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'staff');
  await db.collection('practiceAttempts').add({ employeeId: c.eid, uid: c.uid, kind: str(r.data.kind, 40), score: Number(r.data.score) || 0, total: Number(r.data.total) || 0, at: FieldValue.serverTimestamp(), official: false });
  return { ok: true };
});
