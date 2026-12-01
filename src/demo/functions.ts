import { getDoc, listDocs, setDocData, newId, loadStore } from './store';
import { demoCurrent } from './auth';
import { buildExam, gradeSession, mulberry32, type Question, type SessionKeyEntry, type SessionQuestion } from '@shared/exam';
import { searchMenu } from '@shared/menuInsights';
import { categoryById } from '@shared/data/menu2026';
import { localDate, monthKey } from '@shared/dates';
import { computeKpi, DEFAULT_KPI_CONFIG } from '@shared/kpi';
import { summarizeMonth } from '@shared/attendance';
import { gradeOne, type Answer } from '@shared/exam';
import { pickDaily, correctText, DAILY_SECONDS } from '@shared/daily';
import { jobQuestions } from '@shared/jobTrack';
import { evaluateRow, pickShift, normCode, normName, type SheetRow } from '@shared/dailySheet';
import { DEFAULT_SHIFTS, type ShiftDef } from '@shared/attendance';
import { POSITIONS } from '@shared/roles';
import { familyOfPosition } from '@shared/roles';
import { nextStreak } from '@shared/nudges';
import { addDays } from '@shared/srs';

// Preview-only copy of the daily-training server logic (answer keys stay in memory here).
const drillKeys = new Map<string, { questions: SessionQuestion[]; key: SessionKeyEntry[] }>();
function drillView(id: string) {
  const d = getDoc(`dailyDrills/${id}`) as any;
  const waiting = d.status === 'in_progress' && d.served.length > d.results.length;
  return { drillId: id, date: d.date, status: d.status, index: d.results.length, total: d.total, question: waiting ? d.served[d.served.length - 1] : null, deadlineMs: waiting ? d.servedAtMs + DAILY_SECONDS * 1000 : null, serverNowMs: Date.now(), results: d.results, correct: d.results.filter((r: any) => r.correct).length };
}
function finishDrill(id: string) {
  const d = getDoc(`dailyDrills/${id}`) as any;
  if (d.status !== 'in_progress') return;
  const correct = d.results.filter((r: any) => r.correct).length;
  const total = d.results.length;
  setDocData(`dailyDrills/${id}`, { status: 'done', correct }, true);
  const st = (getDoc(`dailyStats/${d.employeeId}_${d.month}`) as any) ?? {};
  setDocData(`dailyStats/${d.employeeId}_${d.month}`, { employeeId: d.employeeId, month: d.month, supervisorId: d.supervisorId, days: (st.days ?? 0) + 1, correct: (st.correct ?? 0) + correct, total: (st.total ?? 0) + total }, true);
  const tt = (getDoc(`dailyTotals/${d.employeeId}`) as any) ?? {};
  setDocData(`dailyTotals/${d.employeeId}`, { employeeId: d.employeeId, supervisorId: d.supervisorId, days: (tt.days ?? 0) + 1, correct: (tt.correct ?? 0) + correct, total: (tt.total ?? 0) + total }, true);
  const p = (getDoc(`trainingProgress/${d.employeeId}`) as any) ?? {};
  const xp = correct * 10 + 10;
  const sk = nextStreak({ streak: p.streak, lastActiveDay: p.lastActiveDay }, d.date, addDays(d.date, -1));
  setDocData(`trainingProgress/${d.employeeId}`, { xp: (p.xp ?? 0) + xp, xpMonth: d.month, xpThisMonth: (p.xpMonth === d.month ? p.xpThisMonth ?? 0 : 0) + xp, ...sk }, true);
}

export type Functions = { demo: true };
export const getFunctions = (): Functions => ({ demo: true });
export const connectFunctionsEmulator = () => undefined;

const keys = new Map<string, SessionKeyEntry[]>();
const NOT_IN_PREVIEW = 'العملية دي بتتحفظ على السيرفر، وهتشتغل في النسخة الكاملة بعد تفعيل Firebase. (دي نسخة تجريبية للعرض)';

async function claims() {
  const u = demoCurrent();
  if (!u) throw new Error('سجّل الدخول أولًا');
  return (await u.getIdTokenResult()).claims as { role: string; eid: string };
}

const handlers: Record<string, (d: any) => Promise<unknown>> = {
  async syncAccount() { const c = await claims(); return { status: 'active', role: c.role, eid: c.eid, claimsChanged: false }; },
  async markNotificationsRead(d) {
    const u = demoCurrent();
    for (const [p, v] of listDocs('notifications')) if (v.uid === u?.uid && (!d?.ids || d.ids.includes(p.split('/')[1]))) setDocData(p, { read: true }, true);
    return { ok: true };
  },
  async recordPracticeActivity() { return { ok: true }; },
  async logIntegrityEvent() { return { ok: true }; },
  async completeTrainingAssignment(d) { setDocData(`trainingAssignments/${d.id}`, { status: 'completed' }, true); return { ok: true }; },
  async startExam(d) {
    const c = await claims();
    const tpl = getDoc(`examTemplates/${d.templateId}`) as any;
    if (!tpl) throw new Error('الاختبار غير متاح');
    if (tpl.supervisedOnly) throw new Error('الاختبار ده بيتعمل في جلسة مراقبة يفتحها المدير.');
    const live = listDocs('examSessions').find(([, v]) => v.employeeId === c.eid && v.templateId === d.templateId && v.status === 'in_progress' && (v.expiresAtMs as number) > Date.now());
    if (live) return { sessionId: live[0].split('/')[1], resumed: true };
    const bank = listDocs('questionBank').map(([p, v]) => ({ ...(v as any), id: p.split('/')[1] })).filter((q: Question) => q.status === 'approved') as Question[];
    const built = buildExam(bank, { ...tpl, roleFamilies: ['all'] }, mulberry32(Date.now() % 2 ** 31));
    const id = newId();
    keys.set(id, built.key);
    const emp = getDoc(`employees/${c.eid}`) as any;
    setDocData(`examSessions/${id}`, { templateId: d.templateId, titleAr: tpl.titleAr, kind: tpl.kind, mode: tpl.mode, employeeId: c.eid, employeeName: emp?.fullName, uid: demoCurrent()?.uid, eventId: null, attemptNo: 1, versionId: built.versionId, questions: built.questions, answers: {}, status: 'in_progress', startedAtMs: Date.now(), expiresAtMs: Date.now() + tpl.durationSeconds * 1000, passingPercent: tpl.passingPercent, month: monthKey(localDate()), source: 'online' });
    return { sessionId: id, resumed: false };
  },
  async saveExamAnswers(d) {
    const s = getDoc(`examSessions/${d.sessionId}`) as any;
    setDocData(`examSessions/${d.sessionId}`, { answers: { ...(s?.answers ?? {}), ...(d.answers ?? {}) } }, true);
    return { ok: true, remainingMs: Math.max(0, (s?.expiresAtMs ?? 0) - Date.now()) };
  },
  async submitExam(d) {
    const s = getDoc(`examSessions/${d.sessionId}`) as any;
    const key = keys.get(d.sessionId);
    if (!s || !key) throw new Error('الجلسة غير متاحة');
    const answers = { ...(s.answers ?? {}), ...(d.answers ?? {}) };
    const g = gradeSession(s.questions as SessionQuestion[], key, answers);
    const review = g.items.map((it) => {
      const kk = key.find((x) => x.qid === it.qid)!; const q = (s.questions as SessionQuestion[]).find((x) => x.qid === it.qid)!;
      const correctText = typeof kk.correct === 'number' && q.choices ? q.choices[kk.choiceOrder ? kk.choiceOrder.indexOf(kk.correct) : kk.correct] : typeof kk.correct === 'boolean' ? (kk.correct ? 'صح' : 'خطأ') : String(kk.correct ?? '');
      return { qid: it.qid, answer: it.answer, correct: it.correct, correctText, explanation: kk.explanation, reference: kk.reference };
    });
    setDocData(`examSessions/${d.sessionId}`, { answers, status: g.pendingManual ? 'submitted' : 'graded', submittedAtMs: Date.now(), submittedAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 }, review, graded: g.items, result: { percent: g.percent, correctCount: g.correctCount, total: g.total, pendingManual: g.pendingManual, passed: g.percent >= s.passingPercent, menuCorrect: g.menuCorrect, menuTotal: g.menuTotal, byCompetency: g.byCompetency } }, true);
    return { percent: g.percent, pendingManual: g.pendingManual };
  },
  async setPracticalScore(d) {
    const emp = getDoc(`employees/${d.employeeId}`) as any;
    const k = getDoc(`monthlyKPI/${d.employeeId}_${d.month}`) as any;
    if (k?.locked) throw new Error('سجل الشهر مقفل.');
    const score = Number(d.score);
    if (!(score >= 0 && score <= 50)) throw new Error('الدرجة يجب أن تكون بين 0 و 50');
    setDocData(`practicalScores/${d.employeeId}_${d.month}`, { employeeId: d.employeeId, employeeName: emp?.fullName, supervisorId: emp?.supervisorId ?? null, month: d.month, score, maxPoints: 50, note: d.note ?? '', enteredByName: demoCurrent()?.displayName });
    return { ok: true };
  },
  async computeMonthlyKpi(d) {
    let computed = 0, skippedLocked = 0;
    for (const [p, v] of listDocs('employees')) {
      const eid = p.split('/')[1];
      if ((v as any).accessRole === 'gm' || (d.employeeId && d.employeeId !== eid)) continue;
      const prev = getDoc(`monthlyKPI/${eid}_${d.month}`) as any;
      if (prev?.locked) { skippedLocked++; continue; }
      const exams = listDocs('examSessions').filter(([, s]: any) => s.employeeId === eid && s.month === d.month && s.mode === 'official' && s.status === 'graded').map(([sp, s]: any) => ({ sessionId: sp.split('/')[1], kind: s.kind, percent: s.result.percent, menuCorrect: s.result.menuCorrect, menuTotal: s.result.menuTotal, submittedAt: String(s.submittedAtMs) }));
      const att = listDocs('attendanceDays').filter(([, a]: any) => a.employeeId === eid && a.month === d.month).map(([ap, a]: any) => ({ id: ap.split('/')[1], ...a }));
      const ps = getDoc(`practicalScores/${eid}_${d.month}`) as any;
      const attendance = att.length ? summarizeMonth(att) : null;
      const ds = getDoc(`dailyStats/${eid}_${d.month}`) as any;
      const daily = { days: ds?.days ?? 0, correct: ds?.correct ?? 0, total: ds?.total ?? 0, expectedDays: attendance?.presentDays ?? 0 };
      const result = computeKpi({ exams, academy: { assignedModuleIds: [], results: [] }, practical: [], attendance, daily, manualPractical: ps ? { id: `${eid}_${d.month}`, score: ps.score, maxPoints: 50, note: ps.note } : null }, DEFAULT_KPI_CONFIG);
      setDocData(`monthlyKPI/${eid}_${d.month}`, { ...(prev ?? {}), employeeId: eid, month: d.month, result, employeeName: (v as any).fullName, positionId: (v as any).positionId, department: (v as any).department, supervisorId: (v as any).supervisorId ?? null, computedBy: 'demo', computedByName: demoCurrent()?.displayName, computedAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 }, locked: false });
      computed++;
    }
    return { computed, skippedLocked };
  },
  async lockMonthlyKpi(d) {
    let locked = 0;
    for (const [p, v] of listDocs('monthlyKPI')) if ((v as any).month === d.month && (!d.employeeId || (v as any).employeeId === d.employeeId) && !(v as any).locked) { setDocData(p, { locked: true, lockedByName: demoCurrent()?.displayName }, true); locked++; }
    return { locked };
  },
  async getDailyDrill(d) {
    const c = await claims();
    const date = localDate();
    const id = `${c.eid}_${date}`;
    let cur = getDoc(`dailyDrills/${id}`) as any;
    if (!cur && d?.peek) return { drillId: null, date, status: 'not_started' };
    if (!cur || !drillKeys.has(id)) {
      if (cur) setDocData(`dailyDrills/${id}`, { status: 'done' }, true);
      else {
        const emp = getDoc(`employees/${c.eid}`) as any;
        const bank = listDocs('questionBank').map(([p, v]) => ({ id: p.split('/')[1], ...(v as any) })).filter((q) => q.status === 'approved');
        drillKeys.set(id, pickDaily([...bank, ...jobQuestions()], familyOfPosition(emp?.positionId), new Set(), mulberry32(Date.now() % 2 ** 31), 5, { positionId: emp?.positionId }));
        setDocData(`dailyDrills/${id}`, { employeeId: c.eid, supervisorId: emp?.supervisorId ?? null, date, month: monthKey(date), status: 'in_progress', total: drillKeys.get(id)!.questions.length, served: [], results: [], servedAtMs: null });
      }
      cur = getDoc(`dailyDrills/${id}`);
    }
    if (cur.status === 'in_progress') {
      const served = [...cur.served];
      const results = [...cur.results];
      if (served.length > results.length) {
        if (Date.now() > cur.servedAtMs + DAILY_SECONDS * 1000 + 4000) { results.push({ qid: served[served.length - 1].qid, correct: false, timedOut: true, answer: null }); setDocData(`dailyDrills/${id}`, { results }, true); }
      } else if (!d?.peek && results.length < cur.total) {
        setDocData(`dailyDrills/${id}`, { served: [...served, drillKeys.get(id)!.questions[served.length]], servedAtMs: Date.now() }, true);
      }
      if ((getDoc(`dailyDrills/${id}`) as any).results.length >= cur.total) finishDrill(id);
    }
    return drillView(id);
  },
  async answerDailyQuestion(d) {
    const cur = getDoc(`dailyDrills/${d.drillId}`) as any;
    const k = drillKeys.get(d.drillId);
    if (!cur || !k || cur.status !== 'in_progress' || d.index !== cur.results.length) throw new Error('السؤال ده اتجاوب عليه.');
    const q = cur.served[cur.served.length - 1] as SessionQuestion;
    const kk = k.key.find((x) => x.qid === q.qid)!;
    const timedOut = Date.now() > cur.servedAtMs + DAILY_SECONDS * 1000 + 4000;
    const answer: Answer = timedOut ? null : d.answer;
    const g = gradeOne(q, kk, answer);
    const results = [...cur.results, { qid: q.qid, correct: g.correct === true, timedOut, answer }];
    setDocData(`dailyDrills/${d.drillId}`, { results }, true);
    const done = results.length >= cur.total;
    if (done) finishDrill(d.drillId);
    return { correct: g.correct === true, timedOut, correctText: correctText(q, kk), explanation: kk.explanation ?? '', done, score: results.filter((r) => r.correct).length, total: cur.total };
  },
  async updateEmployee(d) {
    const c = await claims();
    if (!['gm', 'manager'].includes(c.role)) throw new Error('غير مصرح');
    const allowed = ['accessRole', 'deviceUserId', 'shiftId', 'weeklyOffDays', 'supervisorId', 'positionId', 'fullName', 'phone', 'notes'];
    const patch = Object.fromEntries(Object.entries(d.patch ?? {}).filter(([k]) => allowed.includes(k)));
    if (patch.accessRole === 'manager' && c.role !== 'gm') throw new Error('فقط المدير العام يمنح صلاحية مدير.');
    setDocData(`employees/${d.id}`, patch, true);
    return { ok: true };
  },
  async upsertDevice(d) {
    const c = await claims();
    if (c.role !== 'gm') throw new Error('المدير العام بس اللي يسجل الجهاز.');
    const id = String(d.device?.id ?? '').replace(/[^A-Za-z0-9_-]/g, '');
    if (!id) throw new Error('الرقم التسلسلي (SN) مطلوب');
    setDocData(`devices/${id}`, { ...d.device, id: undefined }, true);
    return { id };
  },
  async updateSettings(d) {
    const c = await claims();
    if (c.role !== 'gm') throw new Error('المدير العام بس اللي يغير الإعدادات.');
    setDocData(`systemSettings/${d.key}`, d.value, true);
    return { ok: true };
  },
  async attendanceTemplate() {
    return { employees: listDocs('employees').map(([, v]) => v as any).filter((e) => e.accessRole !== 'gm').map((e) => ({ code: e.employeeCode, name: e.fullName })) };
  },
  async uploadDailyAttendance(d) {
    const c = await claims();
    if (!['gm', 'manager', 'supervisor'].includes(c.role)) throw new Error('غير مصرح');
    const shifts = (listDocs('shifts').map(([p, v]) => ({ id: p.split('/')[1], ...(v as any) })) as ShiftDef[]);
    const sh = shifts.length ? shifts : DEFAULT_SHIFTS;
    const emps = listDocs('employees').map(([p, v]) => ({ id: p.split('/')[1], ...(v as any) })).filter((e) => e.accessRole !== 'gm' && e.status !== 'suspended');
    const seen = new Set<string>();
    const rows = (d.rows as SheetRow[]).map((row) => {
      const emp = emps.find((e) => (row.code && normCode(e.employeeCode) === normCode(row.code))) ?? (row.name ? emps.filter((e) => normName(e.fullName) === normName(row.name)).at(0) : undefined);
      const base = { line: row.line, code: row.code, name: row.name, time: row.time, status: row.status, note: row.note };
      if (!emp) return { ...base, employeeId: null, employeeName: null, labelAr: '—', lateMinutes: 0, excused: false, problem: 'مش متسجل في الموقع' };
      if (seen.has(emp.id)) return { ...base, employeeId: emp.id, employeeName: emp.fullName, labelAr: '—', lateMinutes: 0, excused: false, problem: 'متكرر في الملف (اتحسب أول سطر بس)' };
      seen.add(emp.id);
      const day = evaluateRow(d.date, row, pickShift(row.time, sh.find((x) => x.id === emp.shiftId) ?? null, sh));
      if (!d.dryRun) setDocData(`attendanceDays/${emp.id}_${d.date}`, { date: d.date, month: monthKey(d.date), employeeId: emp.id, employeeName: emp.fullName, supervisorId: emp.supervisorId ?? null, shiftId: day.shiftId, scheduledStart: day.scheduledStart, scheduledEnd: null, firstIn: day.firstIn, lastOut: null, punches: [], workedMinutes: 0, lateMinutes: day.lateMinutes, earlyLeaveMinutes: 0, overtimeMinutes: 0, status: day.status, flags: day.flags, excused: day.excused, note: row.note || null, source: 'daily_sheet', uploadedByName: demoCurrent()?.displayName });
      return { ...base, employeeId: emp.id, employeeName: emp.fullName, labelAr: day.labelAr, lateMinutes: day.lateMinutes, excused: day.excused, problem: null };
    });
    const counts: Record<string, number> = {};
    for (const r of rows) { const k = r.problem ? 'مشكلة' : r.labelAr; counts[k] = (counts[k] ?? 0) + 1; }
    const saved = d.dryRun ? 0 : rows.filter((r) => !r.problem).length;
    if (!d.dryRun) setDocData(`attendanceUploads/${d.date}`, { date: d.date, saved, uploadedByName: demoCurrent()?.displayName, uploadedAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 } });
    return { rows, missing: emps.filter((e) => !seen.has(e.id)).map((e) => ({ id: e.id, name: e.fullName, code: e.employeeCode })), saved, counts };
  },
  async editAttendanceDay(d) {
    const emp = getDoc(`employees/${d.employeeId}`) as any;
    const day = evaluateRow(d.date, { time: d.time, status: d.status }, pickShift(d.time, DEFAULT_SHIFTS.find((x) => x.id === emp?.shiftId) ?? null, DEFAULT_SHIFTS));
    setDocData(`attendanceDays/${d.employeeId}_${d.date}`, { date: d.date, month: monthKey(d.date), employeeId: d.employeeId, employeeName: emp?.fullName, supervisorId: emp?.supervisorId ?? null, shiftId: day.shiftId, firstIn: day.firstIn, lastOut: null, workedMinutes: 0, lateMinutes: day.lateMinutes, earlyLeaveMinutes: 0, overtimeMinutes: 0, status: day.status, flags: day.flags, excused: day.excused, note: d.note || null, source: 'daily_sheet', uploadedByName: demoCurrent()?.displayName }, true);
    return { ok: true };
  },
  async importEmployees(d) {
    const c = await claims();
    if (!['gm', 'manager'].includes(c.role)) throw new Error('غير مصرح');
    const codes = new Set(listDocs('employees').map(([, v]) => normCode((v as any).employeeCode)));
    const skipped: { code: string; name: string; reason: string }[] = [];
    const toAdd: { code: string; name: string; positionId: string }[] = [];
    for (const r of d.rows as { code: string; name: string; position?: string }[]) {
      if (!r.code || !r.name) { skipped.push({ code: r.code, name: r.name, reason: 'ناقص كود أو اسم' }); continue; }
      if (codes.has(normCode(r.code))) { skipped.push({ code: r.code, name: r.name, reason: 'الكود متسجل قبل كده' }); continue; }
      codes.add(normCode(r.code));
      const p = normName(r.position ?? '');
      const pos = p ? POSITIONS.find((x) => normName(x.titleAr) === p || normName(x.titleAr).includes(p)) : undefined;
      toAdd.push({ code: r.code, name: r.name, positionId: pos?.id ?? 'waiter' });
    }
    if (!d.dryRun) for (const e of toAdd) { const pos = POSITIONS.find((x) => x.id === e.positionId)!; setDocData(`employees/${newId()}`, { employeeCode: e.code, fullName: e.name, positionId: e.positionId, department: pos.department, family: pos.family, accessRole: 'staff', status: 'unlinked', supervisorId: null, shiftId: null, careerLevel: 'trainee', branchId: 'saada-main' }); }
    return { added: d.dryRun ? 0 : toAdd.length, skipped, toAdd };
  },
  async remindUntrained() {
    const c = await claims();
    const day = localDate();
    const n = listDocs('employees').map(([p, v]) => ({ id: p.split('/')[1], ...(v as any) }))
      .filter((e) => e.status === 'active' && !['gm', 'manager'].includes(e.accessRole) && (c.role !== 'supervisor' || e.supervisorId === c.eid))
      .filter((e) => (getDoc(`dailyDrills/${e.id}_${day}`) as any)?.status !== 'done').length;
    return { reminded: n };
  },
  async refreshLeaderboardNow() { return { count: 6 }; },
  async sendMonthlyReportNow() { return { recipients: 1, employees: 6 }; },
  async aiAssistant(d) {
    const turns = (d.messages ?? []) as { role: string; content: string }[];
    const q = turns[turns.length - 1]?.content ?? '';
    const first = String(demoCurrent()?.displayName ?? '').split(/\s|–/)[0];
    const words = q.replace(/[؟?!.,]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !['سعر', 'كام', 'ايه', 'إيه', 'عايز', 'اعرف', 'اللي', 'بتاع'].includes(w));
    const c = await claims();
    const isMgr = ['gm', 'manager', 'supervisor'].includes(c.role);
    const aboutOthers = /kpi|كي بي|درجات|درجة|حضور|غياب|تقييم|الموظفين|زمايلي|زميلي|مين/i.test(q);
    if (!isMgr && aboutOthers && !/بتاعي|درجتي|نتيجتي|أنا|انا/.test(q)) {
      return { answer: `معلش يا ${first || 'باشا'} 🙏 بيانات ودرجات زمايلك مش متاحة ليا أقولها. لكن أقدر أساعدك في نتيجتك إنت وإزاي ترفعها، أو أراجع معاك المنيو 💪`, model: 'preview' };
    }
    if (isMgr && d.date) {
      const days = listDocs('attendanceDays').map(([, v]) => v as any);
      const today = days.filter((x) => x.date === d.date);
      const by = (f: (x: any) => boolean) => today.filter(f).map((x) => `${x.employeeName}${x.firstIn ? ` (${x.firstIn.slice(11, 16)})` : ''}${x.note ? ` — ${x.note}` : ''}`);
      const lateNo = by((x) => x.status === 'present' && x.lateMinutes > 0 && !x.excused);
      const lateOk = by((x) => x.status === 'present' && x.lateMinutes > 0 && x.excused);
      const absNo = by((x) => x.status === 'absent' && !x.excused);
      const absOk = by((x) => x.status === 'absent' && x.excused);
      const off = by((x) => x.status === 'off');
      const month = days.filter((x) => x.month === monthKey(d.date) && x.status === 'present' && x.lateMinutes > 0 && !x.excused);
      const count = new Map<string, number>();
      month.forEach((x) => count.set(x.employeeName, (count.get(x.employeeName) ?? 0) + 1));
      const repeat = [...count.entries()].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);
      const sec = (t: string, xs: string[]) => (xs.length ? `${t} (${xs.length}):\n${xs.map((x) => `• ${x}`).join('\n')}` : `${t}: مفيش 👍`);
      return { answer: [`ملخص حضور يوم ${d.date} 📋`, sec('متأخر من غير إذن', lateNo), sec('متأخر بإذن', lateOk), sec('غياب بدون إذن', absNo), sec('غياب بإذن', absOk), sec('أجازة', off), repeat.length ? `بيتكرر تأخيرهم الشهر ده: ${repeat.map(([n, c]) => `${n} (${c} مرات)`).join('، ')} — يستاهلوا كلمة 👀` : 'مفيش حد بيتكرر تأخيره الشهر ده 👏', '(في النسخة الكاملة Claude بيحلل أعمق وبيرد على أي سؤال.)'].join('\n\n'), model: 'preview' };
    }
    if (isMgr && /kpi|كي بي|لخص|لخّص|ملخص|الموظفين|الفريق/i.test(q)) {
      const month = d.month ?? monthKey(localDate());
      const ks = listDocs('monthlyKPI').map(([, v]) => v as any).filter((k) => k.month === month).sort((a, b) => b.result.total - a.result.total);
      if (!ks.length) return { answer: 'لسه مفيش KPI محسوب للشهر ده.', model: 'preview' };
      const lines = ks.map((k) => {
        const comps = (k.result.components ?? []).filter((x: any) => x.earnedPoints != null);
        const best = [...comps].sort((a: any, b: any) => b.earnedPoints / b.maxPoints - a.earnedPoints / a.maxPoints)[0];
        const worst = [...comps].sort((a: any, b: any) => a.earnedPoints / a.maxPoints - b.earnedPoints / b.maxPoints)[0];
        return `• ${k.employeeName}: ${k.result.total}/100 (${k.result.gradeAr})${best ? `\n  قوي في: ${best.labelAr}` : ''}${worst && worst !== best ? `\n  محتاج يحسّن: ${worst.labelAr}` : ''}`;
      });
      const avgT = Math.round((ks.reduce((a, k) => a + k.result.total, 0) / ks.length) * 10) / 10;
      const weak = ks.filter((k) => k.result.total < 70).map((k) => k.employeeName);
      return { answer: `ملخص KPI الفريق 📊\n\n${lines.join('\n')}\n\nمتوسط الفريق: ${avgT}/100\nالأعلى: ${ks[0].employeeName}${weak.length ? `\nمحتاجين متابعة: ${weak.join('، ')}` : '\nمفيش حد تحت 70 👏'}\n\n(في النسخة الكاملة Claude بيكتب تحليل أعمق ويرد على أي سؤال.)`, model: 'preview' };
    }
    const hits = words.length ? searchMenu(words.join(' ')).slice(0, 4) : [];
    const loose = hits.length ? hits : words.flatMap((w) => searchMenu(w)).filter((v, i, a) => a.indexOf(v) === i).slice(0, 4);
    if (loose.length) {
      return { answer: `أكيد يا ${first || 'باشا'} 😊\n` + loose.map((i) => `• ${i.nameAr} (${i.nameEn}) — ${i.price} ج.م — قسم ${categoryById(i.categoryId)?.nameAr}${i.descAr ? `\n  ${i.descAr}` : ''}${i.choices?.length ? `\n  لازم تسأل الضيف: ${i.choices[0].labelAr} (${i.choices[0].options.map((o) => o.ar).join(' / ')})` : ''}`).join('\n') + '\n\n(في النسخة الكاملة المساعد بيفهم أي سؤال ويرد بذكاء أكتر.)', model: 'preview' };
    }
    return { answer: `أهلًا يا ${first || 'باشا'} 👋 دي نسخة تجريبية من المساعد. جرّب تسألني عن أي صنف في المنيو، زي "سعر أم علي" أو "الشيش طاووق".\nفي النسخة الكاملة المساعد بيرد على أي سؤال عن الخدمة والتدريب وبيانات فريقك.`, model: 'preview' };
  },
};

export function httpsCallable(_f: Functions, name: string) {
  return async (data?: unknown) => {
    await loadStore();
    await new Promise((r) => setTimeout(r, 250));
    const h = handlers[name];
    if (!h) throw new Error(NOT_IN_PREVIEW);
    return { data: await h(data) };
  };
}
