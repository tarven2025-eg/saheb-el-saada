import { dayTopic } from '@shared/dayTopic';
import { getDoc, listDocs, setDocData, newId, loadStore } from './store';
import { demoCurrent } from './auth';
import { buildExam, gradeSession, mulberry32, type Question, type SessionKeyEntry, type SessionQuestion } from '@shared/exam';
import { searchMenu } from '@shared/menuInsights';
import { categoryById } from '@shared/data/menu2026';
import { localDate, monthKey } from '@shared/dates';
import { sectionOf } from '@shared/sections';
import { computeKpi, DEFAULT_KPI_CONFIG } from '@shared/kpi';
import { summarizeMonth } from '@shared/attendance';
import { gradeOne, type Answer } from '@shared/exam';
import { pickDaily, buildReview, correctText, DAILY_SECONDS } from '@shared/daily';
import { jobQuestions } from '@shared/jobTrack';
import { proQuestions } from '@shared/proKnowledge';
import { factoryQuestions } from '@shared/questionFactory';
import { dishSituations } from '@shared/dishSituations';
import { ladderQuestions } from '@shared/captainLadder';
import { themeOf, withChallengeDefaults } from '@shared/challenge';
import { academySeedQuestions } from '@shared/academy';
import { scenarioQuestions } from '@shared/scenarios';
import { allIngredients, ingredientQuestions } from '@shared/ingredients';
import { buildPromotionExam, PROMOTION } from '@shared/promotion';
import { growthPositions } from '@shared/positionFocus';
import { checklistFor, checklistId } from '@shared/checklists';
import { addDays as addD } from '@shared/srs';
import { deptBoard, weeklyReport, weekStart } from '@shared/competition';
import { focusMenuIds } from '@shared/positionFocus';
import { evaluateRow, pickShift, normCode, normName, type SheetRow } from '@shared/dailySheet';
import { NOT_ON_SITE, codeHolder, sheetFinder, type CodedPerson } from '@shared/staffCodes';
import { DEFAULT_SHIFTS, type ShiftDef } from '@shared/attendance';
import { POSITIONS, positionById } from '@shared/roles';
import { computePay, rateFor, withPayDefaults, daysAr } from '@shared/pay';
import { familyOfPosition } from '@shared/roles';
import { nextStreak } from '@shared/nudges';
import { addDays } from '@shared/srs';
import { missionTopic, missionWeek, weekEnd, MISSION_ATTEMPTS, MISSION_QUESTIONS, MISSION_SECONDS } from '@shared/mission';
import { propose, type AiScope } from '@shared/aiPropose';
import type { ProposedAction } from '@shared/aiActions';

/** An employee the way the staff-code rules read him. */
const coded = (e: any): CodedPerson => ({ id: e.id, name: e.fullName, positionId: e.positionId, aliases: e.sheetNames ?? [], branchId: e.branchId ?? 'saada-main', codes: [e.employeeCode, e.deviceUserId].filter(Boolean) });

// Preview-only copy of the daily-training server logic (answer keys stay in memory here).
const drillKeys = new Map<string, { questions: SessionQuestion[]; key: SessionKeyEntry[] }>();
const drillSeconds = (d: any): number => d.served?.[d.served.length - 1]?.seconds ?? DAILY_SECONDS;
function drillView(id: string) {
  const d = getDoc(`dailyDrills/${id}`) as any;
  const waiting = d.status === 'in_progress' && d.served.length > d.results.length;
  return { drillId: id, date: d.date, status: d.status, index: d.results.length, total: d.total, question: waiting ? d.served[d.served.length - 1] : null, seconds: drillSeconds(d), deadlineMs: waiting ? d.servedAtMs + drillSeconds(d) * 1000 : null, serverNowMs: Date.now(), results: d.results, correct: d.results.filter((r: any) => r.correct).length };
}
function finishDrill(id: string) {
  const d = getDoc(`dailyDrills/${id}`) as any;
  if (d.status !== 'in_progress') return;
  const correct = d.results.filter((r: any) => r.correct).length;
  const total = d.results.length;
  const keys = drillKeys.get(id);
  setDocData(`dailyDrills/${id}`, { status: 'done', correct, review: keys ? buildReview(d.served, keys.key, d.results) : [] }, true);
  const st = (getDoc(`dailyStats/${d.employeeId}_${d.month}`) as any) ?? {};
  setDocData(`dailyStats/${d.employeeId}_${d.month}`, { employeeId: d.employeeId, month: d.month, supervisorId: d.supervisorId, days: (st.days ?? 0) + 1, correct: (st.correct ?? 0) + correct, total: (st.total ?? 0) + total }, true);
  const tt = (getDoc(`dailyTotals/${d.employeeId}`) as any) ?? {};
  setDocData(`dailyTotals/${d.employeeId}`, { employeeId: d.employeeId, supervisorId: d.supervisorId, days: (tt.days ?? 0) + 1, correct: (tt.correct ?? 0) + correct, total: (tt.total ?? 0) + total }, true);
  const p = (getDoc(`trainingProgress/${d.employeeId}`) as any) ?? {};
  const xp = correct * 10 + 10;
  const sk = nextStreak({ streak: p.streak, lastActiveDay: p.lastActiveDay }, d.date, addDays(d.date, -1));
  setDocData(`trainingProgress/${d.employeeId}`, { xp: (p.xp ?? 0) + xp, xpMonth: d.month, xpThisMonth: (p.xpMonth === d.month ? p.xpThisMonth ?? 0 : 0) + xp, ...sk }, true);
  demoCup();
}

export type Functions = { demo: true };
export const getFunctions = (): Functions => ({ demo: true });
export const connectFunctionsEmulator = () => undefined;

const keys = new Map<string, SessionKeyEntry[]>();
const NOT_IN_PREVIEW = 'العملية دي بتتحفظ على السيرفر، وهتشتغل في النسخة الكاملة بعد تفعيل Firebase. (دي نسخة تجريبية للعرض)';

/** Preview only: a realistic week of training for the demo staff (not stored, only used by the cup and the weekly report). */
function demoWeek(emps: { id: string; status?: string }[], from: string, to: string) {
  const out: { employeeId: string; date: string; status: string; correct: number; total: number }[] = [];
  emps.filter((e) => e.status === 'active').forEach((e, k) => {
    const h = [...e.id].reduce((a, ch) => a + ch.charCodeAt(0), 0);
    const diligence = [0.95, 0.85, 0.3, 0.7, 0.55, 0.9][h % 6];
    for (let d = from, i = 0; d < to; d = addD(d, 1), i++) {
      if (((h * 7 + i * 13 + k) % 100) / 100 < diligence) out.push({ employeeId: e.id, date: d, status: 'done', correct: 2 + ((h + i) % 4), total: 5 });
    }
  });
  return out;
}

function demoCup() {
  const to = localDate();
  const from = weekStart(to);
  const emps = listDocs('employees').map(([p, v]) => ({ ...(v as any), id: p.split('/')[1] }));
  const drills = [...listDocs('dailyDrills').map(([, v]) => v as any), ...demoWeek(emps, from, to)];
  setDocData(`leaderboard/week_${from}`, { from, to, rows: deptBoard(emps, drills, from, to) });
}

async function claims() {
  const u = demoCurrent();
  if (!u) throw new Error('سجّل الدخول أولًا');
  return (await u.getIdTokenResult()).claims as { role: string; eid: string };
}


// ── Preview copy of the assistant's actions: same checks/cards as the server, simple rule-based intents ──
type DemoEmp = { id: string; [k: string]: any };
const demoEmps = (): DemoEmp[] => listDocs('employees').map(([p, v]) => ({ id: p.split('/')[1], ...(v as any) }));
function demoScope(c: { role: string; eid: string }, hasFile: boolean): AiScope {
  const all = demoEmps().filter((e) => ['active', 'invited', 'unlinked'].includes(e.status));
  const mine = c.role === 'supervisor' ? all.filter((e) => e.supervisorId === c.eid || e.id === c.eid) : all;
  const shifts = (listDocs('shifts').map(([p, v]) => ({ id: p.split('/')[1], ...(v as any) })) as ShiftDef[]);
  return {
    role: c.role as AiScope['role'], eid: c.eid, hasFile,
    employees: new Map(mine.map((e) => [e.id, { name: e.fullName, code: e.employeeCode ?? '', supervisorId: e.supervisorId ?? null, uid: e.uid ?? null, accessRole: e.accessRole, positionId: e.positionId }])),
    shifts: new Map((shifts.length ? shifts : DEFAULT_SHIFTS).map((x) => [x.id, `${x.nameAr} (${x.start}–${x.end})`])),
    requests: new Map(['gm', 'manager'].includes(c.role) ? listDocs('accessRequests').map(([, v]) => v as any).filter((r) => r.status === 'pending').map((r) => [r.uid, { name: r.fullName, matchedEmployeeId: r.matchedEmployeeId ?? null }]) : []),
  };
}
function demoActions(q: string, c: { role: string; eid: string }, hasFile: boolean, fileText: string): { answer: string; actions: ProposedAction[] } | null {
  const scope = demoScope(c, hasFile);
  const out: ProposedAction[] = [];
  const add = (kind: string, input: Record<string, unknown>) => { const r = propose(kind, input, scope, `d${out.length + 1}_${newId().slice(0, 5)}`); if (r.ok) out.push(r.action); return r; };
  const isMgr = ['gm', 'manager'].includes(c.role);
  const emps = [...scope.employees.entries()].map(([id, e]) => ({ id, ...e }));
  const staff = emps.filter((e) => e.accessRole === 'staff' && e.id !== c.eid);
  if (hasFile && fileText) {
    const rows = fileText.split('\n').filter((l) => l.startsWith('صف ')).map((l) => ({ n: Number(l.match(/^صف (\d+)/)?.[1]), cells: l.replace(/^صف \d+: /, '').split(' | ') }));
    const head = rows.find((r) => r.cells.some((x) => /كود|code/i.test(x)));
    if (head) {
      const col = (re: RegExp) => head.cells.findIndex((x) => re.test(x)) + 1;
      const count = rows.filter((r) => r.n > head.n).length;
      if (col(/وقت|حضور|ساعة/) > 0 || col(/حالة|إذن|اذن/) > 0) {
        const r = add('upload_attendance_from_file', { summary: `رفع حضور النهارده من الملف (${count} موظف)`, date: localDate() });
        if (r.ok) return { answer: `قريت الملف 👀 ده كشف حضور فيه ${count} موظف بوقت الحضور والحالة.\nجهزتلك رفعه كحضور النهارده، والموقع هيحسب التأخير لوحده. اضغط "نفّذ" 👇`, actions: out };
      }
      if (isMgr && col(/اسم|name/i) > 0) {
        const r = add('import_employees_from_file', { summary: `استيراد ${count} موظف من الملف لكشف الموظفين`, headerRow: head.n, codeColumn: col(/كود|code/i), nameColumn: col(/اسم|name/i), positionColumn: col(/وظيف|position|job/i) || null });
        if (r.ok) return { answer: `قريت الملف 👀 ده كشف موظفين فيه ${count} اسم بالكود${col(/وظيف/) ? ' والوظيفة' : ''}.\nجهزتلك استيرادهم، والأكواد اللي موجودة قبل كده مش هتتكرر. بعد كده كل موظف يدخل بجوجل ويكتب كوده مرة واحدة 👇`, actions: out };
      }
    }
    return { answer: 'قريت الملف بس مش عارف أحدد هو كشف موظفين ولا حضور 🤔 ممكن تقولي فيه إيه؟', actions: [] };
  }
  if (isMgr && /وز[ّ]?ع|قس[ّ]?م/.test(q)) {
    const sups = emps.filter((e) => ['supervisor', 'manager'].includes(e.accessRole) && e.uid);
    const onlyWaiters = /ويتر/.test(q);
    const base = staff.filter((e) => e.uid && (!onlyWaiters || e.positionId === 'waiter'));
    let pool = base.filter((e) => !e.supervisorId);
    if (!pool.length) pool = base;
    if (!sups.length || !pool.length) return { answer: 'مفيش مشرفين أو موظفين أوزّعهم دلوقتي.', actions: [] };
    const groups = sups.map((s) => ({ s, ids: [] as string[] }));
    pool.forEach((e, i) => groups[i % groups.length].ids.push(e.id));
    for (const g of groups.filter((x) => x.ids.length)) add('assign_supervisor', { summary: `${g.ids.length} موظف تحت إشراف ${g.s.name.split('–').pop()!.trim()}`, employeeIds: g.ids, supervisorId: g.s.id });
    return { answer: `قسّمت ${pool.length} موظف على ${groups.filter((x) => x.ids.length).length} مشرفين بالتساوي 👇 راجع التقسيمة واضغط "نفّذ" (أو "نفّذ الكل").`, actions: out };
  }
  if (isMgr && /وافق|اقبل|طلبات/.test(q)) {
    const reqs = listDocs('accessRequests').map(([, v]) => v as any).filter((r) => r.status === 'pending');
    const ok = reqs.filter((r) => r.match === 'ok');
    if (ok.length) add('approve_join_requests', { summary: `قبول ${ok.length} طلب مطابق للكشف`, items: ok.map((r) => ({ uid: r.uid, linkEmployeeId: r.matchedEmployeeId, positionId: r.positionId, supervisorId: null })) });
    const odd = reqs.filter((r) => r.match !== 'ok');
    return { answer: reqs.length ? `فيه ${reqs.length} طلب انضمام.${ok.length ? `\n✔ ${ok.map((r) => r.fullName).join('، ')}: الكود والاسم مطابقين للكشف — جهزت قبولهم.` : ''}${odd.length ? `\n⚠ ${odd.map((r) => `${r.fullName} كتب كود ${r.employeeCode} بس الاسم في الكشف "${r.matchedName}"`).join('، ')} — اتأكد منه الأول.` : ''}` : 'مفيش طلبات انضمام مستنية 👍', actions: out };
  }
  if (/فك[ّ]?ر|ذك[ّ]?ر/.test(q) && /متدرب|تدريب|تدربو/.test(q)) {
    add('remind_untrained', { summary: 'تذكير اللي لسه معملوش تدريب النهارده' });
    return { answer: 'جهزتلك التذكير 👇 هيوصلهم إشعار على موبايلاتهم.', actions: out };
  }
  if (/ابعت|رسال/.test(q)) {
    const ids = staff.filter((e) => e.uid).map((e) => e.id);
    add('send_message', { summary: `رسالة تشجيع لـ ${ids.length} موظف`, employeeIds: ids, titleAr: 'شغل عالي 👏', bodyAr: 'شكرًا على مجهودكم الأسبوع ده. كملوا تدريب النهارده كل يوم، والأحسن ليه مفاجأة آخر الشهر 💪' });
    return { answer: 'كتبتلك الرسالة دي 👇 لو عايز تغيّر الكلام قولي.', actions: out };
  }
  return null;
}

function demoPay(eid: string, month: string) {
  const cfg = withPayDefaults(getDoc('systemSettings/pay') as never);
  const e = getDoc(`employees/${eid}`) as any;
  const k = getDoc(`monthlyKPI/${eid}_${month}`) as any;
  const days = listDocs('attendanceDays').map(([, v]) => v as any).filter((d) => d.employeeId === eid && d.month === month);
  const s = days.length ? summarizeMonth(days, DEFAULT_KPI_CONFIG.attendance.monthlyOffDays) : null;
  const adj = listDocs('payAdjustments').map(([p, v]) => ({ id: p.split('/')[1], ...(v as any) })).filter((a) => a.employeeId === eid && a.month === month).map((a) => ({ id: a.id, amount: a.amount, reasonAr: a.reasonAr, kind: a.kind, byName: a.byName, days: a.days }));
  const res = computePay({ rate: rateFor(cfg, eid, e?.positionId), kpi: k ? { total: k.result.total, grade: k.result.grade, locked: !!k.locked } : null, attendance: s ? { offUnused: s.offUnused, unexcusedAbsences: s.unexcusedAbsences, absencePenaltyDays: s.absencePenaltyDays, excusedAbsences: s.excusedAbsences } : null, challengeWon: false, adjustments: adj }, cfg);
  return { enabled: cfg.enabled, month, name: e?.fullName ?? '', position: positionById(e?.positionId)?.titleAr ?? '', code: e?.employeeCode ?? '', employeeId: eid, ...res, adjustments: adj };
}

const handlers: Record<string, (d: any) => Promise<unknown>> = {
  async myPay(d) {
    const c = await claims();
    const month = d?.month || monthKey(localDate());
    const id = d?.employeeId && ['gm', 'manager'].includes(c.role) ? d.employeeId : c.eid;
    return demoPay(id, month);
  },
  async paySheet(d) {
    const c = await claims();
    if (!['gm', 'manager'].includes(c.role)) throw new Error('غير مصرح');
    const ids = listDocs('employees').filter(([, v]) => (v as any).accessRole !== 'gm').map(([p]) => p.split('/')[1]);
    return { month: d.month, rows: ids.map((id) => ({ ...demoPay(id, d.month), branchId: ((getDoc(`employees/${id}`) ?? {}) as any).branchId ?? null, section: sectionOf((getDoc(`employees/${id}`) ?? {}) as any) })) };
  },
  async listLeaves() { return { leaves: [], employees: [], all: true, section: null }; },
  // Advances sheet (preview): the reading step returns a fixed sample sheet; the real site reads the uploaded photo.
  async listAdvances() {
    const month = monthKey(localDate());
    const rows = listDocs('payAdjustments').map(([p, v]) => ({ id: p.split('/')[1], ...(v as any) })).filter((a) => a.kind === 'advance' && a.month === month).map((a) => {
      const e = (getDoc(`employees/${a.employeeId}`) ?? {}) as any;
      return { id: a.id, employeeId: a.employeeId, name: e.fullName ?? '', position: positionById(e.positionId)?.titleAr ?? '', amount: a.amount, reasonAr: a.reasonAr };
    });
    return { month, canUpload: true, rows, section: null, whole: true, mine: [], sectionsOn: false, none: false };
  },
  async readAdvancesSheet() {
    const staff = listDocs('employees').map(([p, v]) => ({ id: p.split('/')[1], ...(v as any) })).filter((e) => e.accessRole !== 'gm' && e.accessRole !== 'manager');
    const options = staff.map((e) => ({ id: e.id, name: e.fullName, position: positionById(e.positionId)?.titleAr ?? '' }));
    const find = (part: string) => staff.filter((e) => String(e.fullName).includes(part)).map((e) => e.id);
    const row = (nameRead: string, amount: number, part: string | null) => {
      const ids = part ? find(part) : [];
      return { nameRead, amount, employeeId: ids[0] ?? null, sure: ids.length === 1, candidates: ids.slice(0, 4), problem: ids.length ? null : 'الاسم ده مش متسجل في الموقع' };
    };
    return { month: monthKey(localDate()), section: null, options, rows: [row('أحمد كابتن', 300, 'أحمد'), row('محمود', 500, 'محمود'), row('سارة', 400, 'سارة'), row('كريم', 250, 'كريم'), row('عصام', 350, null)] };
  },
  async saveAdvances(d) {
    const month = monthKey(localDate());
    for (const [p, v] of listDocs('payAdjustments')) if ((v as any).source === 'advancesSheet' && (v as any).month === month) setDocData(p, { ...(v as any), month: 'void' });
    const me = demoCurrent();
    const rows = (d?.rows ?? []) as { employeeId: string; amount: number; nameRead?: string }[];
    for (const x of rows) setDocData(`payAdjustments/${newId()}`, { employeeId: x.employeeId, month, kind: 'advance', amount: x.amount, reasonAr: `سلفة يوم 15${x.nameRead ? ` (${x.nameRead})` : ''}`, source: 'advancesSheet', byName: me?.displayName ?? 'الكنترول' });
    return { saved: rows.length, total: rows.reduce((s, x) => s + x.amount, 0) };
  },
  // Penalties (preview): the same rules shown on the real site — who gave it, the reason, and the employee is told at once.
  async penaltyTargets() {
    const cfg = withPayDefaults(getDoc('systemSettings/pay') as never);
    const staff = listDocs('employees').map(([p, v]) => ({ id: p.split('/')[1], ...(v as any) })).filter((e) => e.accessRole !== 'gm' && e.accessRole !== 'manager');
    return { month: monthKey(localDate()), section: null, employees: staff.map((e) => ({ id: e.id, name: e.fullName, code: e.employeeCode ?? '', position: positionById(e.positionId)?.titleAr ?? '', base: rateFor(cfg, e.id, e.positionId)?.base ?? 0 })) };
  },
  async listPenalties() {
    const month = monthKey(localDate());
    const rows = listDocs('payAdjustments').map(([p, v]) => ({ id: p.split('/')[1], ...(v as any) })).filter((a) => a.kind === 'penalty' && a.month === month).map((a) => ({ id: a.id, employeeId: a.employeeId, name: ((getDoc(`employees/${a.employeeId}`) ?? {}) as any).fullName ?? '', days: a.days ?? 1, amount: a.amount, reasonAr: a.reasonAr, byName: a.byName ?? '', at: a.at ?? Date.now() }));
    return { month, rows };
  },
  async addPenalty(d) {
    const days = Math.round(Number(d?.days) * 4) / 4;
    if (!(days >= 0.25 && days <= 30)) throw new Error('عدد الأيام من ربع يوم لحد 30 يوم.');
    const reasonAr = String(d?.reasonAr ?? '').trim();
    if (!reasonAr) throw new Error('اكتب سبب الجزاء');
    const e = getDoc(`employees/${d?.employeeId}`) as any;
    if (!e) throw new Error('اختار الموظف');
    const cfg = withPayDefaults(getDoc('systemSettings/pay') as never);
    const amount = Math.round(((rateFor(cfg, d.employeeId, e.positionId)?.base ?? 0) / 30) * days);
    const me = demoCurrent();
    setDocData(`payAdjustments/${newId()}`, { employeeId: d.employeeId, month: monthKey(localDate()), kind: 'penalty', days, amount, reasonAr, byName: me?.displayName ?? 'المدير', at: Date.now() });
    if (e.uid) setDocData(`notifications/${newId()}`, { uid: e.uid, type: 'penalty', titleAr: `نازل عليك جزاء ${daysAr(days)} ⚠️`, bodyAr: `اتخصم ${amount} جنيه من مرتبك — السبب: ${reasonAr}`, link: '/pay', read: false, createdAt: new Date() });
    return { id: 'x', amount };
  },
  async deletePayAdjustment(d) { const p = `payAdjustments/${d?.id}`; const v = getDoc(p) as any; if (v) setDocData(p, { ...v, month: 'void' }); return { ok: true }; },
  async grantLeave() { throw new Error('أذونات الغياب متاحة في حساب المطعم الحقيقي.'); },
  async cancelLeave() { throw new Error('أذونات الغياب متاحة في حساب المطعم الحقيقي.'); },
  async getMission(d) {
    if (d?.start) throw new Error('المهمة الكاملة متاحة في حساب المطعم الحقيقي. هنا تقدر تذاكر الدروس.');
    const week = missionWeek(localDate());
    const t = missionTopic(week);
    return { week, weekEnd: weekEnd(week), topic: { id: t.id, nameAr: t.nameAr, icon: t.icon }, maxAttempts: MISSION_ATTEMPTS, questions: MISSION_QUESTIONS, seconds: MISSION_SECONDS, mine: null };
  },
  async listStaffRequests() {
    const c = await claims();
    const me = getDoc(`employees/${c.eid}`) as any;
    const peers = listDocs('employees').map(([p, v]) => ({ id: p.split('/')[1], ...(v as any) })).filter((e) => e.id !== c.eid && ['active', 'unlinked'].includes(e.status) && !['gm', 'manager'].includes(e.accessRole));
    const same = peers.filter((e) => e.positionId === me?.positionId);
    const colleagues = (same.length ? same : peers.filter((e) => e.department === me?.department)).map((e) => ({ id: e.id, name: e.fullName, position: positionById(e.positionId)?.titleAr ?? '', shift: '', hasAccount: typeof e.uid === 'string' }));
    const sh = DEFAULT_SHIFTS.find((x) => x.id === me?.shiftId) ?? null;
    return { mine: [], toMe: [], manage: [], colleagues, myShift: sh ? { nameAr: sh.nameAr, start: sh.start, end: sh.end } : null, offAllowance: DEFAULT_KPI_CONFIG.attendance.monthlyOffDays, approvedOffThisMonth: 0 };
  },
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
    if (s.kind === 'promotion' && g.percent >= s.passingPercent) setDocData(`employees/${s.employeeId}`, { promotionReady: { target: s.promotionTarget, percent: g.percent, date: localDate() }, promotionOpen: null }, true);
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
        const notes = Object.fromEntries(listDocs('menuOverrides').map(([p, v]) => [p.split('/')[1], (v as any).ingredientsNoteAr]).filter(([, n]) => typeof n === 'string' && n.trim()));
        const recipeQs = ingredientQuestions(allIngredients(notes)).filter((q) => !!q.menuItemId && q.menuItemId in notes);
        const gen = [...factoryQuestions().filter((q) => !(q.id.startsWith('ing_') && q.menuItemId && q.menuItemId in notes)), ...dishSituations(notes), ...ladderQuestions()];
        drillKeys.set(id, pickDaily([...bank, ...jobQuestions(), ...proQuestions(), ...gen, ...recipeQs, ...academySeedQuestions(), ...scenarioQuestions()], familyOfPosition(emp?.positionId), new Set(), mulberry32(Date.now() % 2 ** 31), 5, { positionId: emp?.positionId, ladderLevel: 2, menuIds: focusMenuIds(emp?.positionId), themeTopic: themeOf(monthKey(date), withChallengeDefaults(getDoc('systemSettings/challenge') as never)).id, dayQid: dayTopic(date, themeOf(monthKey(date), withChallengeDefaults(getDoc('systemSettings/challenge') as never)).id)?.qid, styleWeights: { american: 1 } }));
        setDocData(`dailyDrills/${id}`, { employeeId: c.eid, supervisorId: emp?.supervisorId ?? null, date, month: monthKey(date), status: 'in_progress', total: drillKeys.get(id)!.questions.length, served: [], results: [], servedAtMs: null });
      }
      cur = getDoc(`dailyDrills/${id}`);
    }
    if (cur.status === 'in_progress') {
      const served = [...cur.served];
      const results = [...cur.results];
      if (served.length > results.length) {
        if (Date.now() > cur.servedAtMs + drillSeconds(cur) * 1000 + 4000) { results.push({ qid: served[served.length - 1].qid, correct: false, timedOut: true, answer: null }); setDocData(`dailyDrills/${id}`, { results }, true); }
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
    const timedOut = Date.now() > cur.servedAtMs + drillSeconds(cur) * 1000 + 4000;
    const answer: Answer = timedOut ? null : d.answer;
    const g = gradeOne(q, kk, answer);
    const results = [...cur.results, { qid: q.qid, correct: g.correct === true, timedOut, answer }];
    setDocData(`dailyDrills/${d.drillId}`, { results }, true);
    const done = results.length >= cur.total;
    if (done) finishDrill(d.drillId);
    return { correct: g.correct === true, timedOut, correctText: correctText(q, kk), explanation: kk.explanation ?? '', say: kk.say ?? null, done, score: results.filter((r) => r.correct).length, total: cur.total };
  },
  async updateEmployee(d) {
    const c = await claims();
    if (!['gm', 'manager'].includes(c.role)) throw new Error('غير مصرح');
    const allowed = ['accessRole', 'deviceUserId', 'shiftId', 'weeklyOffDays', 'supervisorId', 'positionId', 'fullName', 'phone', 'notes'];
    const patch = Object.fromEntries(Object.entries(d.patch ?? {}).filter(([k]) => allowed.includes(k)));
    if (patch.accessRole === 'manager' && c.role !== 'gm') throw new Error('فقط الإدارة العليا يمنح صلاحية مدير.');
    setDocData(`employees/${d.id}`, patch, true);
    return { ok: true };
  },
  async upsertDevice(d) {
    const c = await claims();
    if (c.role !== 'gm') throw new Error('الإدارة العليا بس اللي يسجل الجهاز.');
    const id = String(d.device?.id ?? '').replace(/[^A-Za-z0-9_-]/g, '');
    if (!id) throw new Error('الرقم التسلسلي (SN) مطلوب');
    setDocData(`devices/${id}`, { ...d.device, id: undefined }, true);
    return { id };
  },
  async updateSettings(d) {
    const c = await claims();
    if (c.role !== 'gm') throw new Error('الإدارة العليا بس اللي يغير الإعدادات.');
    setDocData(`systemSettings/${d.key}${d.branchId && d.branchId !== 'saada-main' ? `_${d.branchId}` : ''}`, d.key === 'profile' ? { ...d.value, setAtMs: Date.now() } : d.value, true);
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
    const find = sheetFinder(emps.map(coded));
    const rows = (d.rows as SheetRow[]).map((row) => {
      const { id, reason, warn } = find(row);
      const emp = emps.find((e) => e.id === id);
      const base = { line: row.line, code: row.code, name: row.name, time: row.time, status: row.status, note: row.note };
      if (!emp) return { ...base, employeeId: null, employeeName: null, labelAr: '—', lateMinutes: 0, excused: false, problem: reason ?? NOT_ON_SITE };
      if (seen.has(emp.id)) return { ...base, employeeId: emp.id, employeeName: emp.fullName, labelAr: '—', lateMinutes: 0, excused: false, problem: 'متكرر في الملف (اتحسب أول سطر بس)' };
      seen.add(emp.id);
      const day = evaluateRow(d.date, row, pickShift(row.time, sh.find((x) => x.id === emp.shiftId) ?? null, sh));
      if (!d.dryRun) setDocData(`attendanceDays/${emp.id}_${d.date}`, { date: d.date, month: monthKey(d.date), employeeId: emp.id, employeeName: emp.fullName, supervisorId: emp.supervisorId ?? null, shiftId: day.shiftId, scheduledStart: day.scheduledStart, scheduledEnd: null, firstIn: day.firstIn, lastOut: null, punches: [], workedMinutes: 0, lateMinutes: day.lateMinutes, earlyLeaveMinutes: 0, overtimeMinutes: 0, status: day.status, flags: day.flags, excused: day.excused, note: row.note || null, source: 'daily_sheet', uploadedByName: demoCurrent()?.displayName });
      return { ...base, employeeId: emp.id, employeeName: emp.fullName, labelAr: day.labelAr, lateMinutes: day.lateMinutes, excused: day.excused, problem: null, ...(warn ? { warn } : {}) };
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
  async setAbsencePenalty(d) {
    const c = await claims();
    if (!['gm', 'manager'].includes(c.role)) throw new Error('غير مصرح');
    if (![0, 1, 3].includes(Number(d.days))) throw new Error('الجزاء لازم يبقى 3 أيام أو يوم أو من غير جزاء');
    setDocData(`attendanceDays/${d.dayId}`, { penaltyDays: Number(d.days), penaltyByName: demoCurrent()?.displayName }, true);
    return { ok: true };
  },
  async importEmployees(d) {
    const c = await claims();
    if (!['gm', 'manager'].includes(c.role)) throw new Error('غير مصرح');
    const branchId = d.branchId || 'saada-main'; // every branch has its own codes
    const codes = new Set(listDocs('employees').map(([, v]) => v as any).filter((e) => (e.branchId ?? 'saada-main') === branchId).map((e) => normCode(e.employeeCode)));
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
    if (!d.dryRun) for (const e of toAdd) { const pos = POSITIONS.find((x) => x.id === e.positionId)!; setDocData(`employees/${newId()}`, { employeeCode: e.code, fullName: e.name, positionId: e.positionId, department: pos.department, family: pos.family, accessRole: 'staff', status: 'unlinked', supervisorId: null, shiftId: null, careerLevel: 'trainee', branchId }); }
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
  async addBranch(d) {
    const c = await claims();
    if (c.role !== 'gm') throw new Error('للمدير العام بس');
    const id = newId(); const code = 'DEMO' + id.slice(0, 4).toUpperCase();
    setDocData(`branches/${id}`, { nameAr: d.nameAr, code, active: true, city: d.city || null, address: d.address || null, content: d.sameAsMain ? 'main' : 'own', ...(d.sameAsMain ? {} : { setup: { status: 'pending' } }), ...(typeof d.staffCodes === 'boolean' ? { staffCodes: d.staffCodes } : {}), ...(d.logo ? { logo: d.logo, logoTone: d.logoTone ?? null } : {}) });
    return { branchId: id, joinCode: code };
  },
  async setRestaurantLogo(d) {
    if (d.branchId) setDocData(`branches/${d.branchId}`, { logo: d.logo, logoTone: d.logoTone ?? null }, true);
    return { ok: true };
  },
  async setBranchContent(d) { setDocData(`branches/${d.branchId}`, { content: d.content }, true); return { ok: true }; },
  async setJoinPolicy(d) {
    if (d.branchId) setDocData(`branches/${d.branchId}`, { staffCodes: d.codes }, true);
    return { ok: true };
  },
  async setBranchScope(d) {
    const c = await claims();
    if (c.role !== 'gm') throw new Error('للمدير العام بس');
    setDocData(`employees/${d.employeeId}`, { branchScope: d.branchId ?? null, ...(d.branchId ? { branchId: d.branchId } : {}) }, true);
    return { ok: true, stamped: 0 };
  },
  async transferEmployee(d) {
    const c = await claims();
    if (!['gm', 'manager'].includes(c.role)) throw new Error('غير مصرح');
    const patch: Record<string, unknown> = {};
    if (d.positionId) { const p = POSITIONS.find((x) => x.id === d.positionId); if (!p) throw new Error('الوظيفة غلط'); Object.assign(patch, { positionId: p.id, department: p.department, family: p.family }); }
    if (d.supervisorId !== undefined) patch.supervisorId = d.supervisorId || null;
    if (d.branchId) patch.branchId = d.branchId;
    if (d.branchId && d.employeeCode) {
      const who = codeHolder(listDocs('employees').map(([p, v]) => coded({ id: p.split('/')[1], ...(v as any) })), d.employeeCode, d.branchId, d.id);
      if (who) throw new Error(`كود ${d.employeeCode} مع ${who.name} في الفرع الجديد. اكتبله كود تاني هناك.`);
      patch.employeeCode = d.employeeCode;
    }
    if (d.shiftId !== undefined) patch.shiftId = d.shiftId || null;
    setDocData(`employees/${d.id}`, patch, true);
    return { ok: true, payFrom: null };
  },
  async reviewAccessRequest(d) {
    const c = await claims();
    if (!['gm', 'manager'].includes(c.role)) throw new Error('غير مصرح');
    const r = getDoc(`accessRequests/${d.uid}`) as any;
    if (!r || r.status !== 'pending') throw new Error('الطلب مش موجود أو اتراجع قبل كده');
    if (!d.approve) { setDocData(`accessRequests/${d.uid}`, { status: 'rejected', reason: d.reason }, true); return {}; }
    const id = d.linkEmployeeId || newId();
    if (d.linkEmployeeId) setDocData(`employees/${id}`, { uid: d.uid, email: r.email, status: 'active', accessRole: d.accessRole ?? 'staff', ...(d.supervisorId ? { supervisorId: d.supervisorId } : {}) }, true);
    else { const p = POSITIONS.find((x) => x.id === (d.positionId ?? r.positionId))!; setDocData(`employees/${id}`, { employeeCode: `SS-${String(Math.floor(Math.random() * 900) + 100)}`, fullName: r.fullName, email: r.email, uid: d.uid, positionId: p.id, department: p.department, family: p.family, accessRole: d.accessRole ?? 'staff', status: 'active', supervisorId: d.supervisorId ?? null, careerLevel: 'trainee', branchId: 'saada-main' }); }
    setDocData(`accessRequests/${d.uid}`, { status: 'approved', employeeId: id }, true);
    return { employeeId: id };
  },
  async sendTeamMessage(d) {
    const c = await claims();
    const emps = (d.employeeIds as string[]).map((id) => ({ id, ...(getDoc(`employees/${id}`) as any) }));
    if (c.role === 'supervisor' && emps.some((e) => e.supervisorId !== c.eid)) throw new Error('فيه موظف مش في فريقك');
    return { sent: emps.filter((e) => e.uid).length, noAccount: emps.filter((e) => !e.uid).length };
  },
  async assignTraining(d) {
    for (const id of d.employeeIds as string[]) { const e = getDoc(`employees/${id}`) as any; setDocData(`trainingAssignments/${newId()}`, { employeeId: id, employeeName: e?.fullName, supervisorId: e?.supervisorId ?? null, uid: e?.uid ?? null, kind: d.kind, refId: d.refId, titleAr: d.titleAr, minutes: 15, link: d.link ?? null, dueDate: d.dueDate ?? null, month: monthKey(localDate()), status: 'assigned', assignedByName: demoCurrent()?.displayName }); }
    return { created: (d.employeeIds as string[]).length };
  },
  async setEmployeeStatus(d) {
    const c = await claims();
    if (!['gm', 'manager'].includes(c.role)) throw new Error('غير مصرح');
    const e = getDoc(`employees/${d.id}`) as any;
    setDocData(`employees/${d.id}`, { status: d.status === 'suspended' ? 'suspended' : e?.uid ? 'active' : 'unlinked', leftOn: d.status === 'suspended' && d.leftOn ? d.leftOn : null }, true);
    return { ok: true };
  },
  async unlinkAccount(d) {
    const c = await claims();
    if (!['gm', 'manager'].includes(c.role)) throw new Error('غير مصرح');
    if (d.id === c.eid) throw new Error('مينفعش تفك ربط حسابك إنت.');
    const e = getDoc(`employees/${d.id}`) as any;
    if (!e?.uid) throw new Error('السجل ده مش متربط بحساب.');
    setDocData(`employees/${d.id}`, { uid: null, email: null, status: e.status === 'suspended' ? 'suspended' : 'unlinked' }, true);
    return { ok: true };
  },
  async refreshLeaderboardNow() { demoCup(); return { count: 6 }; },
  async openPromotionExam(d) {
    const c = await claims();
    if (!['gm', 'manager'].includes(c.role)) throw new Error('للإدارة بس');
    setDocData(`employees/${d.employeeId}`, { promotionOpen: d.target ? { target: d.target, by: c.eid, at: localDate() } : null }, true);
    return { ok: true };
  },
  async setMenuOverride(d) {
    const c = await claims();
    if (!['gm', 'manager'].includes(c.role)) throw new Error('للإدارة بس');
    const patch = { ...(d.patch ?? {}) };
    if ('price' in patch && c.role !== 'gm') delete patch.price;
    setDocData(`menuOverrides/${d.itemId}`, patch, true);
    return { ok: true };
  },
  async startPromotionExam(d) {
    const c = await claims();
    const emp = getDoc(`employees/${c.eid}`) as any;
    if (emp?.promotionOpen?.target !== d.target && !growthPositions(emp?.positionId).includes(d.target)) throw new Error('امتحان الترقية ده مش لوظيفتك.');
    const templateId = `promo_${d.target}`;
    const mine = listDocs('examSessions').filter(([, v]) => v.employeeId === c.eid && v.templateId === templateId);
    const live = mine.find(([, v]) => v.status === 'in_progress' && (v.expiresAtMs as number) > Date.now());
    if (live) return { sessionId: live[0].split('/')[1], resumed: true };
    if (mine.filter(([, v]) => v.month === monthKey(localDate())).length >= PROMOTION.attemptsPerMonth) throw new Error('استخدمت المحاولتين بتوع الشهر ده. حاول الشهر الجاي.');
    const built = buildPromotionExam(d.target, mulberry32(Date.now() % 2 ** 31));
    const id = newId();
    keys.set(id, built.key);
    const title = POSITIONS.find((p) => p.id === d.target)?.titleAr ?? d.target;
    setDocData(`examSessions/${id}`, { templateId, titleAr: `امتحان ترقية: ${title}`, kind: 'promotion', mode: 'official', promotionTarget: d.target, employeeId: c.eid, employeeName: emp?.fullName, uid: demoCurrent()?.uid, supervisorId: emp?.supervisorId ?? null, eventId: null, attemptNo: mine.length + 1, versionId: built.versionId, questions: built.questions, answers: {}, status: 'in_progress', startedAtMs: Date.now(), expiresAtMs: Date.now() + PROMOTION.seconds * 1000, durationSeconds: PROMOTION.seconds, passingPercent: PROMOTION.passPercent, month: monthKey(localDate()), source: 'online' });
    return { sessionId: id, resumed: false };
  },
  async submitChecklist(d) {
    const c = await claims();
    const emp = getDoc(`employees/${c.eid}`) as any;
    const items = checklistFor(emp?.positionId)[d.kind as 'open' | 'close'];
    const done = new Set<number>(d.done ?? []);
    const date = localDate();
    const missing = items.filter((_, i) => !done.has(i));
    setDocData(`shiftChecklists/${checklistId(c.eid, date, d.kind)}`, { employeeId: c.eid, employeeName: emp?.fullName, supervisorId: emp?.supervisorId ?? null, positionId: emp?.positionId ?? null, date, month: monthKey(date), kind: d.kind, done: items.filter((_, i) => done.has(i)), missing, note: d.note || null, submittedAtMs: Date.now() });
    return { missing: missing.length };
  },
  async getWeeklyReport(d) {
    const c = await claims();
    const back = Math.min(8, Math.max(0, Number(d?.weeksAgo ?? 0)));
    const from = addD(weekStart(localDate()), -7 * back);
    const to = back === 0 ? localDate() : addD(from, 6);
    const emps = listDocs('employees').map(([p, v]) => ({ ...(v as any), id: p.split('/')[1] }));
    const drills = [...listDocs('dailyDrills').map(([, v]) => v as any), ...demoWeek(emps, from, to)];
    const cls = listDocs('shiftChecklists').map(([, v]) => v as any);
    const team = c.role === 'supervisor' ? emps.filter((e) => e.supervisorId === c.eid) : emps;
    return { from, to, rows: weeklyReport(team, drills, cls, from, to), depts: deptBoard(emps, drills, from, to) };
  },
  async sendMonthlyReportNow() { return { recipients: 1, employees: 6 }; },
  async aiAssistant(d) {
    const turns = (d.messages ?? []) as { role: string; content: string }[];
    const q = turns[turns.length - 1]?.content ?? '';
    const first = String(demoCurrent()?.displayName ?? '').split(/\s|–/)[0];
    const words = q.replace(/[؟?!.,]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !['سعر', 'كام', 'ايه', 'إيه', 'عايز', 'اعرف', 'اللي', 'بتاع'].includes(w));
    const c = await claims();
    const isMgr = ['gm', 'manager', 'supervisor'].includes(c.role);
    // Same as the real server: staff use the free helper in the page, not this assistant.
    if (!isMgr) throw new Error('المساعد ده للإدارة بس.');
    if (isMgr) {
      const r = demoActions(q, c, !!d.hasFile, q.includes('📎 ملف مرفق') ? q : '');
      if (r) return { ...r, model: 'preview' };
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
