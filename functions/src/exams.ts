/**
 * Question bank administration + server-authoritative exam engine.
 * Answer keys live in `examKeys/{sessionId}` which no client can read.
 */
import { randomInt } from 'node:crypto';
import { callable, callerOf, currentRid, db, FieldValue, HttpsError, audit, notify, notifyRole, getEmployee, ownContentBranch, assertCanManageEmployee, assertEmployeeInBranch, branchOfData, callerBranch, str, req, isMonth, today, type Caller, scheduled } from './common';
import { buildExam, gradeSession, mulberry32, pickOralFollowUps, validateQuestion, summarize, type ExamTemplate, type Question, type SessionKeyEntry, type SessionQuestion, type Answer, type GradedItem, EXAM_KINDS } from '../../shared/exam';
import { ownWords } from '../../shared/gamification';
import { bankQuestions, countsMap, draftMenuQuestions, inUse, saveDrafts } from './bank';
import { academySeedQuestions } from '../../shared/academy';
import { jobQuestions } from '../../shared/jobTrack';
import { familyOfPosition, atLeast, positionById } from '../../shared/roles';
import { monthKey } from '../../shared/dates';

const GRACE_MS = 15_000;

// ───────────── Question bank ─────────────

export const upsertQuestion = callable<{ question: Partial<Question> }, { id: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const q = r.data.question ?? {};
  const errs = validateQuestion(q);
  if (errs.length) throw new HttpsError('invalid-argument', errs.join('، '));
  const ref = q.id ? db.collection('questionBank').doc(q.id) : db.collection('questionBank').doc();
  const [prev, own] = await Promise.all([ref.get(), ownContentBranch()]);
  if (prev.exists && !inUse(prev, own)) throw new HttpsError('failed-precondition', 'السؤال ده في بنك أسئلة فرع تاني. اختار الفرع بتاعه من فوق الأول.');
  const clean: Record<string, unknown> = {
    type: q.type, roles: q.roles, competency: q.competency, difficulty: q.difficulty, prompt: str(q.prompt, 1500), imageUrl: q.imageUrl ?? null,
    choices: q.choices?.map((x) => str(x, 500)) ?? null, correct: q.correct ?? null, explanation: str(q.explanation, 1500), reference: str(q.reference, 300),
    // any edit sends the question back to draft → must be re-approved before official use
    status: 'draft', approvedBy: null, lastReviewedAt: null, updatedAt: FieldValue.serverTimestamp(), updatedBy: c.uid,
  };
  if (!prev.exists) Object.assign(clean, { author: c.name, authorUid: c.uid, source: 'manual', ...(own ? { branchId: own } : {}), createdAt: FieldValue.serverTimestamp(), stats: { attempts: 0, correct: 0, choiceCounts: countsMap(q.choices?.length ?? 0) } });
  else if (JSON.stringify(prev.get('choices')) !== JSON.stringify(clean.choices)) clean.stats = { attempts: 0, correct: 0, choiceCounts: countsMap(q.choices?.length ?? 0) };
  await ref.set(clean, { merge: true });
  await audit(c, prev.exists ? 'question.update' : 'question.create', 'question', ref.id);
  return { id: ref.id };
});

export const setQuestionStatus = callable<{ ids: string[]; status: 'approved' | 'archived' | 'draft' }, { updated: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!['approved', 'archived', 'draft'].includes(r.data.status)) throw new HttpsError('invalid-argument', 'حالة غير صحيحة');
  const ids = (r.data.ids ?? []).slice(0, 500);
  const own = await ownContentBranch();
  let updated = 0;
  for (let i = 0; i < ids.length; i += 400) {
    const batch = db.batch();
    const snaps = await db.getAll(...ids.slice(i, i + 400).map((id) => db.collection('questionBank').doc(id)));
    for (const s of snaps) {
      if (!s.exists || !inUse(s, own)) continue;
      if (r.data.status === 'approved') {
        const errs = validateQuestion(s.data() as Question);
        if (errs.length) continue;
      }
      batch.update(s.ref, { status: r.data.status, approvedBy: r.data.status === 'approved' ? c.uid : null, approvedByName: r.data.status === 'approved' ? c.name : null, lastReviewedAt: today() });
      updated++;
    }
    await batch.commit();
  }
  await audit(c, `question.${r.data.status}`, 'question', ids.slice(0, 20).join(','), { count: updated });
  return { updated };
});

/** Imports draft questions generated from the official menu / academy seed. Never overwrites existing ones. */
export const generateQuestionDrafts = callable<{ source: 'menu' | 'academy' }, { created: number; skipped: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  const { created, skipped } = r.data.source === 'academy' ? await saveDrafts([...academySeedQuestions(), ...jobQuestions()], c.uid) : await draftMenuQuestions(c.uid);
  await audit(c, 'question.generate_drafts', 'questionBank', r.data.source, { created, skipped });
  return { created, skipped };
});

// ───────────── Exam templates ─────────────

export const upsertExamTemplate = callable<{ template: Partial<ExamTemplate> }, { id: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const t = r.data.template ?? {};
  if (!str(t.titleAr)) throw new HttpsError('invalid-argument', 'عنوان الاختبار مطلوب');
  if (!t.kind || !(t.kind in EXAM_KINDS)) throw new HttpsError('invalid-argument', 'نوع الاختبار غير صحيح');
  if (!t.pools?.length || t.pools.some((p) => !p.competency || !(p.count > 0) || p.count > 100)) throw new HttpsError('invalid-argument', 'حدد مجمعات الأسئلة (الكفاءة والعدد)');
  const dur = Number(t.durationSeconds);
  if (!(dur >= 30 && dur <= 4 * 3600)) throw new HttpsError('invalid-argument', 'مدة غير صحيحة');
  const ref = t.id ? db.collection('examTemplates').doc(t.id) : db.collection('examTemplates').doc();
  const own = t.id ? null : await ownContentBranch(); // an exam belongs to the question bank it was made for
  const data = {
    titleAr: str(t.titleAr, 200), kind: t.kind, mode: t.mode === 'practice' ? 'practice' : 'official',
    roleFamilies: t.roleFamilies?.length ? t.roleFamilies : ['all'],
    pools: t.pools.map((p) => ({ competency: p.competency, difficulty: p.difficulty ?? null, count: Math.round(p.count), types: p.types ?? [] })),
    durationSeconds: Math.round(dur), passingPercent: Math.min(100, Math.max(0, Number(t.passingPercent ?? 70))),
    maxAttempts: Math.min(10, Math.max(1, Math.round(Number(t.maxAttempts ?? 1)))), shuffleChoices: t.shuffleChoices !== false,
    oralFollowUps: Math.min(5, Math.max(0, Math.round(Number(t.oralFollowUps ?? 0)))), reviewAfterSubmit: t.reviewAfterSubmit !== false,
    supervisedOnly: !!t.supervisedOnly, moduleId: t.moduleId ?? null, active: t.active !== false, ...(own ? { branchId: own } : {}),
    updatedAt: FieldValue.serverTimestamp(), updatedBy: c.uid,
  };
  await ref.set(data, { merge: true });
  await audit(c, 'exam_template.upsert', 'examTemplate', ref.id, { titleAr: data.titleAr });
  return { id: ref.id };
});

// ───────────── Sessions ─────────────

function attemptsScope(kind: string) {
  return kind === 'final' ? 'lifetime' : 'month';
}

export const startExam = callable<{ templateId: string; eventId?: string; accessCode?: string }, { sessionId: string; resumed: boolean }>(async (r) => {
  const c = callerOf(r, 'staff');
  const tSnap = await db.collection('examTemplates').doc(req(r.data.templateId, 'الاختبار مطلوب')).get();
  if (!tSnap.exists || tSnap.get('active') === false) throw new HttpsError('not-found', 'الاختبار غير متاح.');
  const tpl = { ...(tSnap.data() as ExamTemplate), id: tSnap.id };
  const emp = await getEmployee(c.eid);
  const fam = familyOfPosition(emp.positionId);
  if (!tpl.roleFamilies.includes('all') && !tpl.roleFamilies.includes(fam)) throw new HttpsError('permission-denied', 'هذا الاختبار غير مخصص لوظيفتك.');
  const month = monthKey(today());

  const mine = await db.collection('examSessions').where('employeeId', '==', c.eid).where('templateId', '==', tpl.id).get();
  const live = mine.docs.find((d) => d.get('status') === 'in_progress' && (d.get('expiresAtMs') as number) > Date.now());
  if (live) return { sessionId: live.id, resumed: true };

  let eventId: string | null = null;
  if (tpl.supervisedOnly) {
    eventId = req(r.data.eventId, 'هذا الاختبار يتم فقط في جلسة مراقبة يفتحها المدير.');
    const ev = await db.collection('examEvents').doc(eventId).get();
    if (!ev.exists || ev.get('status') !== 'open' || ev.get('templateId') !== tpl.id) throw new HttpsError('failed-precondition', 'جلسة الاختبار غير مفتوحة.');
    if (!(ev.get('present') ?? []).includes(c.eid)) throw new HttpsError('permission-denied', 'لم يتم تأكيد حضورك في الجلسة بعد.');
    const sec = await db.collection('examEventSecrets').doc(eventId).get();
    if (str(r.data.accessCode, 10) !== sec.get('accessCode')) {
      await audit(c, 'exam.bad_access_code', 'examEvent', eventId);
      throw new HttpsError('permission-denied', 'رمز الدخول غير صحيح.');
    }
  }

  const scope = attemptsScope(tpl.kind);
  const used = mine.docs.filter((d) => d.get('status') !== 'voided' && (scope === 'lifetime' || d.get('month') === month)).length;
  if (tpl.mode === 'official' && used >= tpl.maxAttempts) throw new HttpsError('resource-exhausted', `استنفدت عدد المحاولات المسموحة (${tpl.maxAttempts}).`);

  const bank = await bankQuestions('approved');
  const avoid = new Set<string>(mine.docs.flatMap((d) => (d.get('questions') as SessionQuestion[]).map((q) => q.qid)));
  const built = buildExam(bank, tpl, mulberry32(randomInt(2 ** 31)), avoid);
  if (!built.questions.length) throw new HttpsError('failed-precondition', 'لا توجد أسئلة معتمدة كافية لهذا الاختبار. راجع بنك الأسئلة.');
  if (tpl.mode === 'official' && built.shortages.length) throw new HttpsError('failed-precondition', `بنك الأسئلة لا يكفي لتوزيع متكافئ: ${built.shortages.join(' | ')}`);

  const ref = db.collection('examSessions').doc();
  const startedMs = Date.now();
  await db.runTransaction(async (tx) => {
    tx.set(ref, {
      templateId: tpl.id, titleAr: tpl.titleAr, kind: tpl.kind, mode: tpl.mode, employeeId: c.eid, employeeName: emp.fullName, uid: c.uid,
      supervisorId: emp.supervisorId ?? null, eventId, attemptNo: used + 1, versionId: built.versionId, questions: built.questions,
      answers: {}, status: 'in_progress', startedAt: FieldValue.serverTimestamp(), startedAtMs: startedMs,
      expiresAtMs: startedMs + tpl.durationSeconds * 1000, durationSeconds: tpl.durationSeconds, passingPercent: tpl.passingPercent,
      month, source: 'online', moduleId: tpl.moduleId ?? null, integrityEvents: [], shortages: built.shortages,
    });
    tx.set(db.collection('examKeys').doc(ref.id), { key: built.key, templateId: tpl.id, oralFollowUps: tpl.oralFollowUps, reviewAfterSubmit: tpl.reviewAfterSubmit });
  });
  await audit(c, 'exam.start', 'examSession', ref.id, { templateId: tpl.id, versionId: built.versionId, attemptNo: used + 1 });
  return { sessionId: ref.id, resumed: false };
});

function sanitizeAnswers(qs: SessionQuestion[], answers: Record<string, unknown>) {
  const out: Record<string, Answer> = {};
  for (const q of qs) {
    const a = answers?.[q.qid];
    if (a === undefined) continue;
    if (q.type === 'tf') out[q.qid] = typeof a === 'boolean' ? a : null;
    else if (q.type === 'short' || q.type === 'oral') out[q.qid] = typeof a === 'string' ? a.slice(0, 1000) : null;
    else out[q.qid] = typeof a === 'number' && Number.isInteger(a) && a >= 0 && a < (q.choices?.length ?? 0) ? a : null;
  }
  return out;
}

export const saveExamAnswers = callable<{ sessionId: string; answers: Record<string, Answer> }, { ok: true; remainingMs: number }>(async (r) => {
  const c = callerOf(r, 'staff');
  const ref = db.collection('examSessions').doc(req(r.data.sessionId, 'الجلسة مطلوبة'));
  const s = await ref.get();
  if (!s.exists || s.get('employeeId') !== c.eid) throw new HttpsError('permission-denied', 'جلسة غير صالحة.');
  if (s.get('status') !== 'in_progress') throw new HttpsError('failed-precondition', 'الجلسة مغلقة.');
  const exp = s.get('expiresAtMs') as number;
  if (Date.now() > exp + GRACE_MS) throw new HttpsError('deadline-exceeded', 'انتهى وقت الاختبار.');
  const clean = sanitizeAnswers(s.get('questions'), r.data.answers ?? {});
  await ref.update({ answers: { ...(s.get('answers') ?? {}), ...clean }, lastSavedAt: FieldValue.serverTimestamp() });
  return { ok: true, remainingMs: Math.max(0, exp - Date.now()) };
});

async function finalize(sessionId: string, actor: Caller | 'system', extraAnswers?: Record<string, Answer>) {
  const ref = db.collection('examSessions').doc(sessionId);
  const keyRef = db.collection('examKeys').doc(sessionId);
  const result = await db.runTransaction(async (tx) => {
    const [s, k] = await Promise.all([tx.get(ref), tx.get(keyRef)]);
    if (!s.exists || !k.exists) throw new HttpsError('not-found', 'الجلسة غير موجودة.');
    if (s.get('status') !== 'in_progress') return null;
    const qs = s.get('questions') as SessionQuestion[];
    const lateSubmit = actor !== 'system' && Date.now() > (s.get('expiresAtMs') as number) + GRACE_MS;
    const answers = { ...(s.get('answers') ?? {}), ...(extraAnswers && !lateSubmit ? sanitizeAnswers(qs, extraAnswers) : {}) };
    const key = k.get('key') as SessionKeyEntry[];
    const g = gradeSession(qs, key, answers);
    const passing = s.get('passingPercent') as number;
    const oral = pickOralFollowUps(g.items, k.get('oralFollowUps') ?? 0, mulberry32(randomInt(2 ** 31)));
    const status = g.pendingManual > 0 ? 'submitted' : 'graded';
    const review = k.get('reviewAfterSubmit') ? g.items.map((it) => {
      const kk = key.find((x) => x.qid === it.qid)!;
      const q = qs.find((x) => x.qid === it.qid)!;
      const correctText = typeof kk.correct === 'number' && q.choices ? q.choices[kk.choiceOrder ? kk.choiceOrder.indexOf(kk.correct) : kk.correct] : typeof kk.correct === 'boolean' ? (kk.correct ? 'صح' : 'خطأ') : Array.isArray(kk.correct) ? kk.correct.join(' / ') : String(kk.correct ?? 'تقييم يدوي');
      return { qid: it.qid, answer: it.answer, correct: it.correct, correctText, explanation: kk.explanation, reference: kk.reference };
    }) : null;
    tx.update(ref, {
      answers, status, submittedAt: FieldValue.serverTimestamp(), submittedAtMs: Date.now(), autoSubmitted: actor === 'system', lateSubmitIgnored: lateSubmit,
      graded: g.items, review,
      result: { percent: g.percent, correctCount: g.correctCount, total: g.total, pendingManual: g.pendingManual, passed: g.pendingManual === 0 && g.percent >= passing, menuCorrect: g.menuCorrect, menuTotal: g.menuTotal, byCompetency: g.byCompetency },
      oralFollowUps: oral.map((qid) => ({ qid, outcome: null })),
    });
    return { g, s: s.data()!, passing, key };
  });
  if (!result) return null;
  const { g, s, passing, key } = result;
  const branchOf = async () => branchOfData((await db.collection('employees').doc(s.employeeId).get()).data());
  // question statistics (official only)
  if (s.mode === 'official' && s.kind !== 'promotion') {
    const batch = db.batch();
    for (const it of g.items) {
      const upd: Record<string, unknown> = { 'stats.attempts': FieldValue.increment(1) };
      if (it.correct) upd['stats.correct'] = FieldValue.increment(1);
      batch.update(db.collection('questionBank').doc(it.qid), upd);
    }
    await batch.commit().catch((e) => console.warn('stats update failed', e));
    for (const it of g.items) {
      const q = (s.questions as SessionQuestion[]).find((x) => x.qid === it.qid);
      if (typeof it.answer === 'number' && q?.choices) {
        const kk = key.find((x) => x.qid === it.qid);
        const orig = kk?.choiceOrder ? kk.choiceOrder[it.answer] : it.answer;
        await db.collection('questionBank').doc(it.qid).update({ [`stats.choiceCounts.${orig}`]: FieldValue.increment(1) }).catch(() => undefined);
      }
    }
  }
  if (s.kind === 'promotion') {
    const title = positionById(s.promotionTarget)?.titleAr ?? s.promotionTarget;
    if (g.percent >= passing) {
      await db.collection('employees').doc(s.employeeId).set({ promotionReady: { target: s.promotionTarget, percent: g.percent, date: today() }, promotionOpen: FieldValue.delete() }, { merge: true });
      await notify(s.uid, 'مبروك! نجحت في امتحان الترقية 🎉', `جبت ${g.percent}% في امتحان ${title}. الإدارة اتبلّغت.`, '/promotion', 'badge');
      await notifyRole('manager', 'موظف جاهز للترقية', `${s.employeeName} نجح في امتحان الترقية لـ ${title} بنسبة ${g.percent}%`, `/employees/${s.employeeId}`, 'promotion', await branchOf());
    }
  }
  if (s.kind === 'final' && s.mode === 'official' && g.pendingManual === 0 && g.percent >= passing) {
    await db.collection('trainingProgress').doc(s.employeeId).set({ badges: FieldValue.arrayUnion('ambassador_of_happiness') }, { merge: true });
    await notify(s.uid, ownWords('مبروك! شارة سفير الضيافة', currentRid()), 'اجتزت الاختبار النهائي الرسمي.', '/profile', 'badge');
  }
  if (g.pendingManual > 0 || (s.mode === 'official' && (await db.collection('examSessions').doc(sessionId).get()).get('oralFollowUps')?.length)) {
    await notifyRole('supervisor', 'اختبار يحتاج متابعة', `${s.employeeName}: ${s.titleAr} — تصحيح يدوي أو أسئلة شفهية`, `/exams/review/${sessionId}`, 'exam_review', await branchOf());
  }
  await audit(actor, actor === 'system' ? 'exam.auto_submit' : 'exam.submit', 'examSession', sessionId, { employeeId: s.employeeId, percent: g.percent });
  return g;
}

export const submitExam = callable<{ sessionId: string; answers?: Record<string, Answer> }, { percent: number; pendingManual: number }>(async (r) => {
  const c = callerOf(r, 'staff');
  const s = await db.collection('examSessions').doc(req(r.data.sessionId, 'الجلسة مطلوبة')).get();
  if (!s.exists || s.get('employeeId') !== c.eid) throw new HttpsError('permission-denied', 'جلسة غير صالحة.');
  const g = await finalize(s.id, c, r.data.answers);
  const fresh = await s.ref.get();
  return { percent: g?.percent ?? fresh.get('result.percent'), pendingManual: g?.pendingManual ?? fresh.get('result.pendingManual') };
});

/** Auto-submits expired sessions with the answers already saved. */
export const expireExamSessions = scheduled({ schedule: 'every 5 minutes', timeZone: 'Africa/Cairo' }, async () => {
  const s = await db.collection('examSessions').where('status', '==', 'in_progress').where('expiresAtMs', '<', Date.now() - GRACE_MS).limit(100).get();
  for (const d of s.docs) await finalize(d.id, 'system').catch((e) => console.error('auto-submit failed', d.id, e));
});

/** Records browser integrity signals (tab switches etc.). Signals are NOT proof — they only flag for human review. */
export const logIntegrityEvent = callable<{ sessionId: string; type: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'staff');
  const ref = db.collection('examSessions').doc(req(r.data.sessionId, ''));
  const s = await ref.get();
  if (!s.exists || s.get('employeeId') !== c.eid || s.get('status') !== 'in_progress') return { ok: true };
  const events = (s.get('integrityEvents') ?? []) as unknown[];
  if (events.length >= 50) return { ok: true };
  await ref.update({ integrityEvents: FieldValue.arrayUnion({ type: str(r.data.type, 40), at: new Date().toISOString() }), needsHumanReview: events.length + 1 >= 3 });
  return { ok: true };
});

export const reviewExamSession = callable<{ sessionId: string; manualGrades?: { qid: string; correct: boolean }[]; oral?: { qid: string; outcome: 'confirmed' | 'not_confirmed'; notes?: string }[]; humanReviewNote?: string; clearFlag?: boolean }, { percent: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ref = db.collection('examSessions').doc(req(r.data.sessionId, ''));
  const s = await ref.get();
  if (!s.exists) throw new HttpsError('not-found', 'الجلسة غير موجودة.');
  await assertCanManageEmployee(c, s.get('employeeId'));
  const items = (s.get('graded') ?? []) as GradedItem[];
  if (r.data.manualGrades?.length) {
    if (!atLeast(c.role, 'manager')) throw new HttpsError('permission-denied', 'التصحيح اليدوي للمدير فقط.');
    for (const mg of r.data.manualGrades) {
      const it = items.find((i) => i.qid === mg.qid);
      if (it) { it.correct = !!mg.correct; it.points = mg.correct ? 1 : 0; it.autoGraded = false; }
    }
  }
  const g = summarize(items);
  const oral = ((s.get('oralFollowUps') ?? []) as { qid: string; outcome: string | null; notes?: string; by?: string }[]).map((o) => {
    const u = r.data.oral?.find((x) => x.qid === o.qid);
    return u ? { qid: o.qid, outcome: u.outcome, notes: str(u.notes, 500), by: c.name } : o;
  });
  const anyNotConfirmed = oral.some((o) => o.outcome === 'not_confirmed');
  const update: Record<string, unknown> = {
    graded: items, oralFollowUps: oral,
    status: g.pendingManual === 0 ? 'graded' : 'submitted',
    'result.percent': g.percent, 'result.correctCount': g.correctCount, 'result.pendingManual': g.pendingManual,
    'result.passed': g.pendingManual === 0 && g.percent >= (s.get('passingPercent') ?? 70), 'result.menuCorrect': g.menuCorrect, 'result.menuTotal': g.menuTotal, 'result.byCompetency': g.byCompetency,
    reviewedBy: c.uid, reviewedByName: c.name, reviewedAt: FieldValue.serverTimestamp(),
  };
  if (anyNotConfirmed) update.needsHumanReview = true;
  if (r.data.clearFlag && atLeast(c.role, 'manager')) update.needsHumanReview = false;
  if (r.data.humanReviewNote) update.humanReviewNotes = FieldValue.arrayUnion({ by: c.name, at: new Date().toISOString(), note: str(r.data.humanReviewNote, 1000) });
  await ref.update(update);
  await audit(c, 'exam.review', 'examSession', ref.id, { employeeId: s.get('employeeId'), manual: r.data.manualGrades?.length ?? 0, oral: r.data.oral?.length ?? 0, clearFlag: !!r.data.clearFlag });
  return { percent: g.percent };
});

export const voidExamSession = callable<{ sessionId: string; reason: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const reason = req(str(r.data.reason, 1000), 'السبب مطلوب (بعد مراجعة بشرية)');
  const ref = db.collection('examSessions').doc(req(r.data.sessionId, ''));
  const s = await ref.get();
  if (!s.exists) throw new HttpsError('not-found', '');
  await assertEmployeeInBranch(s.get('employeeId'));
  const kpi = await db.collection('monthlyKPI').doc(`${s.get('employeeId')}_${s.get('month')}`).get();
  if (kpi.exists && kpi.get('locked')) throw new HttpsError('failed-precondition', 'سجل الشهر مقفل. يجب إعادة فتحه أولًا.');
  await ref.update({ status: 'voided', voidedBy: c.uid, voidReason: reason, voidedAt: FieldValue.serverTimestamp() });
  await audit(c, 'exam.void', 'examSession', ref.id, { employeeId: s.get('employeeId'), reason });
  return { ok: true };
});

export const recordPaperExam = callable<{ employeeId: string; titleAr: string; kind: string; percent: number; menuCorrect?: number; menuTotal?: number; date: string; notes?: string }, { id: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const emp = await assertCanManageEmployee(c, req(r.data.employeeId, 'الموظف مطلوب'));
  const pct = Number(r.data.percent);
  if (!(pct >= 0 && pct <= 100)) throw new HttpsError('invalid-argument', 'النسبة يجب أن تكون بين 0 و 100');
  if (!(r.data.kind in EXAM_KINDS)) throw new HttpsError('invalid-argument', 'نوع غير صحيح');
  const date = str(r.data.date, 10) || today();
  const month = monthKey(date);
  const kpi = await db.collection('monthlyKPI').doc(`${emp.id}_${month}`).get();
  if (kpi.exists && kpi.get('locked')) throw new HttpsError('failed-precondition', 'سجل الشهر مقفل.');
  const mc = Number(r.data.menuCorrect ?? 0), mt = Number(r.data.menuTotal ?? 0);
  if (mc < 0 || mt < 0 || mc > mt) throw new HttpsError('invalid-argument', 'أرقام أسئلة المنيو غير صحيحة');
  const ref = await db.collection('examSessions').add({
    templateId: 'paper', titleAr: req(str(r.data.titleAr, 200), 'العنوان مطلوب'), kind: r.data.kind, mode: 'official', employeeId: emp.id, employeeName: emp.fullName,
    uid: emp.uid ?? null, supervisorId: emp.supervisorId ?? null, eventId: null, attemptNo: 1, versionId: 'paper', questions: [], answers: {},
    status: 'graded', source: 'paper', month, paperDate: date, notes: str(r.data.notes, 1000), enteredBy: c.uid, enteredByName: c.name,
    expiresAtMs: 0, submittedAt: FieldValue.serverTimestamp(), submittedAtMs: Date.now(),
    result: { percent: Math.round(pct * 10) / 10, correctCount: 0, total: 0, pendingManual: 0, passed: pct >= 70, menuCorrect: mc, menuTotal: mt, byCompetency: {} },
  });
  await audit(c, 'exam.paper_record', 'examSession', ref.id, { employeeId: emp.id, percent: pct });
  return { id: ref.id };
});

// ───────────── Supervised group events ─────────────

const newCode = () => String(randomInt(100000, 1000000));

export const createExamEvent = callable<{ templateId: string; titleAr: string; invitees: string[]; scheduledFor?: string }, { id: string; accessCode: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const t = await db.collection('examTemplates').doc(req(r.data.templateId, 'الاختبار مطلوب')).get();
  if (!t.exists) throw new HttpsError('not-found', 'الاختبار غير موجود');
  const invitees = Array.from(new Set((r.data.invitees ?? []).filter((x) => typeof x === 'string'))).slice(0, 200);
  if (!invitees.length) throw new HttpsError('invalid-argument', 'اختر المشاركين');
  for (const eid of invitees) await assertEmployeeInBranch(eid);
  const ref = db.collection('examEvents').doc();
  const accessCode = newCode();
  await ref.set({ templateId: t.id, templateTitle: t.get('titleAr'), titleAr: str(r.data.titleAr, 200) || t.get('titleAr'), invitees, present: [], status: 'scheduled', scheduledFor: str(r.data.scheduledFor, 30) || null, createdBy: c.uid, createdByName: c.name, createdAt: FieldValue.serverTimestamp() });
  await db.collection('examEventSecrets').doc(ref.id).set({ accessCode });
  await audit(c, 'exam_event.create', 'examEvent', ref.id, { invitees: invitees.length });
  for (const eid of invitees) {
    const e = await db.collection('employees').doc(eid).get();
    await notify(e.get('uid'), 'جلسة اختبار مراقبة', `${t.get('titleAr')} — احضر الجلسة في موعدها`, '/exams', 'exam_event');
  }
  return { id: ref.id, accessCode };
});

export const manageExamEvent = callable<{ eventId: string; action: 'open' | 'close' | 'present' | 'absent' | 'rotate_code' | 'get_code'; employeeId?: string }, { ok: true; accessCode?: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ref = db.collection('examEvents').doc(req(r.data.eventId, ''));
  const ev = await ref.get();
  if (!ev.exists) throw new HttpsError('not-found', '');
  const a = r.data.action;
  // A manager tied to one branch runs the sessions his own people are invited to.
  if (callerBranch()) {
    const here = await Promise.all((ev.get('invitees') as string[]).map((id) => assertEmployeeInBranch(id).then(() => true, () => false)));
    if (!here.includes(true)) throw new HttpsError('permission-denied', 'الجلسة دي لفرع تاني — مش من صلاحياتك.');
  }
  if (a === 'open' || a === 'close') await ref.update({ status: a === 'open' ? 'open' : 'closed', [`${a}edAt`]: FieldValue.serverTimestamp() });
  else if (a === 'present' || a === 'absent') {
    const eid = req(r.data.employeeId, 'الموظف مطلوب');
    if (!(ev.get('invitees') as string[]).includes(eid)) throw new HttpsError('invalid-argument', 'الموظف غير مدعو');
    await assertEmployeeInBranch(eid);
    await ref.update({ present: a === 'present' ? FieldValue.arrayUnion(eid) : FieldValue.arrayRemove(eid) });
  } else if (a === 'rotate_code') {
    const code = newCode();
    await db.collection('examEventSecrets').doc(ref.id).set({ accessCode: code });
    await audit(c, 'exam_event.rotate_code', 'examEvent', ref.id);
    return { ok: true, accessCode: code };
  } else if (a === 'get_code') {
    return { ok: true, accessCode: (await db.collection('examEventSecrets').doc(ref.id).get()).get('accessCode') };
  }
  await audit(c, `exam_event.${a}`, 'examEvent', ref.id, { employeeId: r.data.employeeId ?? null });
  return { ok: true };
});

export { isMonth };
