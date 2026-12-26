/**
 * Daily training ("تدريب النهارده") — replaces long strict exams.
 * The server serves ONE question at a time and times it; answer keys never reach the client.
 */
import { scenarioQuestions } from '../../shared/scenarios';
import { allIngredients, ingredientQuestions } from '../../shared/ingredients';
import { dishSituations } from '../../shared/dishSituations';
import { createHash, randomInt } from 'node:crypto';
import { callable, callerOf, currentRid, db, FieldValue, HttpsError, audit, notify, getEmployee, req, today, ownContentBranch } from './common';
import { gradeOne, mulberry32, type Question, type SessionKeyEntry, type SessionQuestion, type Answer } from '../../shared/exam';
import { generateMenuQuestions } from '../../shared/menuQuestions';
import { academySeedQuestions } from '../../shared/academy';
import { jobQuestions } from '../../shared/jobTrack';
import { proQuestions } from '../../shared/proKnowledge';
import { factoryQuestions } from '../../shared/questionFactory';
import { styleQuestions } from '../../shared/serviceStyleContent';
import { diningQuestions } from '../../shared/diningContent';
import { ladderQuestions, ladderOf, LADDER_POSITIONS, startLevel, nextLadder, isLadderQid, type LadderLevel } from '../../shared/captainLadder';
import { styleWeights } from '../../shared/profile';
import { activeProfile } from './profile';
import { focusMenuIds, sectionCompetencies } from '../../shared/positionFocus';
import { tenantMenu, withMenuSync, isBuiltInMenu, type TenantMenu } from './menu';
import { ownWords } from '../../shared/gamification';
import { bankQuestions, generatedId } from './bank';
import { familyOfPosition } from '../../shared/roles';
import { monthKey } from '../../shared/dates';
import { themeOf, withChallengeDefaults } from '../../shared/challenge';
import { dayTopic } from '../../shared/dayTopic';
import { addDays } from '../../shared/srs';
import { nextStreak } from '../../shared/nudges';
import { addAnswer, withFloor, practicalBySkill, skillMap, skillsForFamily, weakestSkills, type SkillStats } from '../../shared/skills';
import { pickDaily, buildReview, correctText, isAutoGradable, DAILY_QUESTIONS, DAILY_SECONDS, DAILY_GRACE_MS, AMBASSADOR_DAYS, AMBASSADOR_ACCURACY } from '../../shared/daily';

interface Result { qid: string; correct: boolean; timedOut: boolean; answer: Answer }
interface DrillView {
  drillId: string; date: string; status: 'in_progress' | 'done'; index: number; total: number;
  question: SessionQuestion | null; deadlineMs: number | null; serverNowMs: number; seconds: number;
  results: Result[]; correct: number;
  /** Captain ladder: his level today, and whether today's training moved him (set when the day is over). */
  ladderLevel?: number | null; ladderTitle?: string | null; ladderMove?: { from: number; to: number } | null;
}

const XP_PER_CORRECT = 10;
const XP_FINISH = 10;
/** Share of correct answers a day needs to count toward the leaderboard streak. */
const STREAK_PASS = 0.6;

/** Approved bank + (while the bank is still small) questions generated from the official menu and academy. */
let generatedCache: Question[] | null = null;
/** Thousands of questions generated from the menu and the academy (built once per server instance). */
function generatedBank(): Question[] {
  if (!generatedCache) generatedCache = [...generateMenuQuestions(), ...academySeedQuestions(), ...jobQuestions(), ...proQuestions(), ...styleQuestions(), ...diningQuestions(), ...factoryQuestions(), ...scenarioQuestions(), ...ladderQuestions(), ...dishSituations()].filter(isAutoGradable);
  return generatedCache;
}

/** Questions about the built-in (Saheb El Saada) menu: other restaurants get questions from their own menu instead. */
const isMenuQuestion = (q: Question) => !!(q as Question & { menuItemId?: string }).menuItemId || q.competency === 'menu';
const tenantMenuCache = new Map<string, { key: string; qs: Question[] }>();
/** Which menu the questions were built from: a corrected dish builds them again. */
const menuText = (m: TenantMenu) => createHash('sha1').update(JSON.stringify([m.items, m.categories])).digest('hex');
async function bankFor(): Promise<{ generated: Question[]; menu: TenantMenu }> {
  const menu = await tenantMenu();
  if (isBuiltInMenu(menu)) return { generated: generatedBank(), menu };
  const rid = `${currentRid()}/${(await ownContentBranch()) ?? ''}`;
  const key = menuText(menu);
  let c = tenantMenuCache.get(rid);
  if (c?.key !== key) {
    const own = withMenuSync(menu, () => [...generateMenuQuestions(), ...ingredientQuestions(), ...dishSituations()]).filter(isAutoGradable);
    c = { key, qs: [...generatedBank().filter((q) => !isMenuQuestion(q)), ...own] };
    tenantMenuCache.set(rid, c);
  }
  return { generated: c.qs, menu };
}

/** Dish questions rebuilt from the manager's approved recipes (menu overrides), when there are any. */
const recipeCache = new Map<string, { key: string; items: Set<string>; qs: Question[]; situations: boolean }>();
async function recipeQuestions() {
  const snap = await db.collection('menuOverrides').get();
  const notes: Record<string, string> = {};
  snap.docs.forEach((d) => { const n = d.get('ingredientsNoteAr'); if (typeof n === 'string' && n.trim()) notes[d.id] = n; });
  const menu = await tenantMenu();
  const rid = `${currentRid()}/${(await ownContentBranch()) ?? ''}`;
  const key = `${isBuiltInMenu(menu) ? '' : menuText(menu)}:${JSON.stringify(notes)}`;
  let c = recipeCache.get(rid);
  if (c?.key !== key) {
    // One approved recipe changes the other dishes' situations too (what to offer instead of it, what is next to it).
    const any = menu.items.some((i) => i.id in notes);
    const qs = !any ? [] : withMenuSync(menu, () => [...ingredientQuestions(allIngredients(notes)).filter((q) => !!q.menuItemId && q.menuItemId in notes), ...dishSituations(notes)]);
    c = { key, items: new Set(Object.keys(notes)), qs, situations: any };
    recipeCache.set(rid, c);
  }
  return c;
}

async function loadBank(): Promise<{ bank: Question[]; menu: TenantMenu }> {
  const [recipes, { generated, menu }, stored, own] = await Promise.all([recipeQuestions(), bankFor(), bankQuestions(), ownContentBranch()]);
  const all = stored.map((q) => ({ ...q, id: generatedId(own, q.id) }));
  const approved = all.filter((q) => q.status === 'approved' && isAutoGradable(q));
  // Generated questions are always available (built only from the official menu, job descriptions and academy);
  // a manager can still archive any of them from the question bank.
  const blocked = new Set(all.filter((q) => q.status === 'archived').map((q) => q.id));
  const have = new Set(approved.map((q) => q.id));
  const replaced = (q: Question) => (q.id.startsWith('ing_') ? !!q.menuItemId && recipes.items.has(q.menuItemId) : q.source === 'situation' && recipes.situations);
  const bank = [...approved, ...generated.filter((q) => !blocked.has(q.id) && !have.has(q.id) && !replaced(q)), ...recipes.qs.filter((q) => !blocked.has(q.id))];
  return { bank, menu };
}

/** Seconds of the question on screen: they follow its length. A day that started before that has one time for all of them. */
const secs = (d: FirebaseFirestore.DocumentData | undefined) => Number(((d?.served ?? []) as SessionQuestion[]).at(-1)?.seconds) || Number(d?.seconds) || DAILY_SECONDS;

function view(id: string, d: FirebaseFirestore.DocumentData): DrillView {
  const served = (d.served ?? []) as SessionQuestion[];
  const results = (d.results ?? []) as Result[];
  const waiting = d.status === 'in_progress' && served.length > results.length;
  return {
    drillId: id, date: d.date, status: d.status, index: results.length, total: d.total,
    question: waiting ? served[served.length - 1] : null,
    deadlineMs: waiting ? (d.servedAtMs as number) + secs(d) * 1000 : null, seconds: secs(d),
    serverNowMs: Date.now(), results, correct: results.filter((r) => r.correct).length,
    ladderLevel: (d.ladderLevel as number | undefined) ?? null, ladderTitle: (d.ladderTitle as string | undefined) ?? null, ladderMove: (d.ladderMove as { from: number; to: number } | undefined) ?? null,
  };
}

/** Starts today's training, or resumes it and serves the next question (its timer starts now). */
export const getDailyDrill = callable<{ peek?: boolean }, DrillView | { drillId: null; date: string; status: 'not_started' }>(async (r) => {
  const c = callerOf(r, 'staff');
  const date = today();
  const id = `${c.eid}_${date}`;
  const ref = db.collection('dailyDrills').doc(id);
  const keyRef = db.collection('dailyDrillKeys').doc(id);
  const snap = await ref.get();
  if (!snap.exists && r.data?.peek) {
    // Build the big question bank while he reads the intro, so «يلا نبدأ» answers right away.
    await Promise.all([bankFor(), recipeQuestions()]).catch(() => null);
    return { drillId: null, date, status: 'not_started' as const };
  }

  if (!snap.exists) {
    // Everything is read at once (it used to be one read after another, several seconds on a phone).
    const [emp, prev, past, totals, { bank, menu }, chDoc, skillSnap, pa] = await Promise.all([
      getEmployee(c.eid),
      db.getAll(...Array.from({ length: 7 }, (_, i) => db.collection('dailyDrillKeys').doc(`${c.eid}_${addDays(date, -(i + 1))}`))),
      // Adaptive: questions he got wrong in the last 2 weeks come back; harder questions once he is very good.
      db.getAll(...Array.from({ length: 14 }, (_, i) => db.collection('dailyDrills').doc(`${c.eid}_${addDays(date, -(i + 1))}`))),
      db.collection('dailyTotals').doc(c.eid).get(),
      loadBank(),
      db.collection('systemSettings').doc('challenge').get(),
      db.collection('skillStats').doc(c.eid).get(),
      db.collection('practicalAssessments').where('employeeId', '==', c.eid).get(),
    ]);
    const recent = new Set<string>(prev.flatMap((p) => ((p.get('questions') ?? []) as SessionQuestion[]).map((q) => q.qid)));
    // Newest day first: a question he has answered right since then doesn't come back again and again.
    const last = new Map<string, boolean>();
    past.forEach((p) => ((p.get('results') ?? []) as Result[]).forEach((x) => { if (!last.has(x.qid)) last.set(x.qid, x.correct); }));
    const retry = [...last].filter(([, ok]) => !ok).map(([qid]) => qid);
    const harder = (totals.get('days') ?? 0) >= 10 && (totals.get('correct') ?? 0) / Math.max(1, totals.get('total') ?? 0) >= 0.85;
    const menuIds = withMenuSync(menu, () => focusMenuIds(emp.positionId));
    const challenge = withChallengeDefaults(chDoc.data());
    const themeTopic = themeOf(monthKey(date), challenge).id;
    // «موضوع اليوم»: the same question for the whole team today.
    const dayQid = dayTopic(date, themeTopic)?.qid;
    // Personal: his 2 weakest skills (answers + floor ratings) get a question every day.
    const fam = familyOfPosition(emp.positionId);
    const focus = weakestSkills(skillMap(skillSnap.get('skills') as SkillStats | undefined, withFloor(practicalBySkill(pa.docs.map((d) => d.data() as Parameters<typeof practicalBySkill>[0][number])), skillSnap.get('floor') as Record<string, number> | undefined), skillsForFamily(fam, emp.positionId)), 2).map((x) => x.skill);
    // Each section is drilled only on its own work; if its bank is still too small, fall back to the whole bank.
    // Service styles: the restaurant's own (main 70% / others 30%); American only until the profile feature is on.
    const opts = { positionId: emp.positionId, retry, harder, menuIds, themeTopic, dayQid, focus, stewardArea: (emp as { stewardArea?: string }).stewardArea ?? null, ...(await (async () => { const p = await activeProfile(); return { styleWeights: styleWeights(p), diningType: p.diningType }; })()) };
    // Captain ladder: his saved level, or a start level from his training so far.
    const savedLadder = totals.get('ladder') as { level?: number } | undefined;
    const ladderLevel = emp.positionId && LADDER_POSITIONS.includes(emp.positionId)
      ? (savedLadder?.level ?? startLevel(totals.get('days') ?? 0, totals.get('correct') ?? 0, totals.get('total') ?? 0)) : undefined;
    Object.assign(opts, { ladderLevel, easyRead: (emp as { easyRead?: boolean }).easyRead === true });
    const only = sectionCompetencies(emp.positionId) ?? undefined;
    let { questions, key } = pickDaily(bank, fam, recent, mulberry32(randomInt(2 ** 31)), DAILY_QUESTIONS, { ...opts, onlyCompetencies: only });
    if (questions.length < DAILY_QUESTIONS && only) ({ questions, key } = pickDaily(bank, fam, recent, mulberry32(randomInt(2 ** 31)), DAILY_QUESTIONS, opts));
    if (questions.length < DAILY_QUESTIONS) throw new HttpsError('failed-precondition', 'مفيش أسئلة كفاية في بنك الأسئلة لسه. كلّم المدير.');
    // The first question is served in the same write (one round trip less before he sees it).
    const first = {
      employeeId: c.eid, employeeName: emp.fullName, supervisorId: emp.supervisorId ?? null, uid: c.uid, date, month: monthKey(date),
      status: 'in_progress' as const, total: questions.length, served: [questions[0]], results: [], servedAtMs: Date.now(), ...(ladderLevel ? { ladderLevel, ladderTitle: ladderOf(emp.positionId)?.titleAr ?? 'سلّم الاحتراف' } : {}),
    };
    const created = await db.runTransaction(async (tx) => {
      const again = await tx.get(ref);
      if (again.exists) return false;
      tx.set(keyRef, { employeeId: c.eid, date, questions, key });
      tx.set(ref, { ...first, startedAt: FieldValue.serverTimestamp() });
      return true;
    });
    if (created) return view(id, first);
  }

  // Serve the next question only when the previous one is answered (or ran out of time).
  await db.runTransaction(async (tx) => {
    const [d, k] = await Promise.all([tx.get(ref), tx.get(keyRef)]);
    const data = d.data()!;
    if (data.status !== 'in_progress') return;
    const served = (data.served ?? []) as SessionQuestion[];
    const results = (data.results ?? []) as Result[];
    if (served.length > results.length) {
      // A question is open: if its time is over (app closed, looked away…), it counts as wrong.
      if (Date.now() <= (data.servedAtMs as number) + secs(data) * 1000 + DAILY_GRACE_MS) return;
      results.push({ qid: served[served.length - 1].qid, correct: false, timedOut: true, answer: null });
      tx.update(ref, { results });
      return; // the employee sees that the time ran out, then asks for the next question
    }
    if (r.data?.peek || results.length >= data.total) return;
    const q = (k.get('questions') as SessionQuestion[])[served.length];
    tx.update(ref, { served: [...served, q], servedAtMs: Date.now() });
  });
  const fresh = await ref.get();
  if (fresh.get('status') === 'in_progress' && (fresh.get('results') ?? []).length >= fresh.get('total')) await finish(id);
  return view(id, (await ref.get()).data()!);
}, { memory: '1GiB' }); // more CPU: thousands of questions are built in memory

/** Where to study a question he got wrong (knowledge topic → weekly-mission lessons, menu → menu reference, else academy). */
function studyLinkOf(q: SessionQuestion): { to: string; label: string } {
  const kb = /^kb_([a-z]+)_\d+$/.exec(q.qid);
  if (kb) return { to: `/mission?study=${kb[1]}`, label: 'ذاكر دروس الموضوع ده' };
  if (q.competency === 'menu' || q.qid.startsWith('ing_') || q.qid.startsWith('menu')) return { to: '/menu/reference', label: 'راجع الصنف في دليل المنيو' };
  return { to: '/academy', label: 'ذاكر الدرس ده في الأكاديمية' };
}

/** Grades the current question. Late answers count as wrong. */
export const answerDailyQuestion = callable<{ drillId: string; index: number; answer: Answer }, { correct: boolean; timedOut: boolean; correctText: string; explanation: string; say: string | null; done: boolean; score: number; total: number; studyLink?: { to: string; label: string } | null }>(async (r) => {
  const c = callerOf(r, 'staff');
  const id = req(r.data.drillId, 'التدريب مطلوب');
  const ref = db.collection('dailyDrills').doc(id);
  const keyRef = db.collection('dailyDrillKeys').doc(id);
  const out = await db.runTransaction(async (tx) => {
    const [d, k] = await Promise.all([tx.get(ref), tx.get(keyRef)]);
    if (!d.exists || d.get('employeeId') !== c.eid) throw new HttpsError('permission-denied', 'تدريب غير صالح.');
    if (d.get('status') !== 'in_progress') throw new HttpsError('failed-precondition', 'التدريب خلص.');
    const served = d.get('served') as SessionQuestion[];
    const results = (d.get('results') ?? []) as Result[];
    if (served.length <= results.length || r.data.index !== results.length) throw new HttpsError('failed-precondition', 'السؤال ده اتجاوب عليه.');
    const q = served[served.length - 1];
    const kk = (k.get('key') as SessionKeyEntry[]).find((x) => x.qid === q.qid)!;
    const timedOut = Date.now() > (d.get('servedAtMs') as number) + secs(d.data()) * 1000 + DAILY_GRACE_MS;
    const raw = r.data.answer;
    const answer: Answer = timedOut ? null : q.type === 'tf' ? (typeof raw === 'boolean' ? raw : null) : (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw < (q.choices?.length ?? 0) ? raw : null);
    const g = gradeOne(q, kk, answer);
    results.push({ qid: q.qid, correct: g.correct === true, timedOut, answer });
    tx.update(ref, { results });
    return { correct: g.correct === true, timedOut, correctText: correctText(q, kk), explanation: kk.explanation ?? '', say: kk.say ?? null, studyLink: g.correct === true ? null : studyLinkOf(q), done: results.length >= (d.get('total') as number), score: results.filter((x) => x.correct).length, total: d.get('total') as number };
  });
  if (out.done) await finish(id);
  return out;
}, { memory: '1GiB' }); // more CPU: thousands of questions are built in memory

/** Closes the day: monthly stats for the KPI, XP/streak (motivational), and the ambassador badge. */
async function finish(id: string) {
  const ref = db.collection('dailyDrills').doc(id);
  const done = await db.runTransaction(async (tx) => {
    const [d, k] = await Promise.all([tx.get(ref), tx.get(db.collection('dailyDrillKeys').doc(id))]);
    if (!d.exists || d.get('status') !== 'in_progress') return null;
    const results = (d.get('results') ?? []) as Result[];
    const correct = results.filter((x) => x.correct).length;
    const total = results.length;
    const eid = d.get('employeeId') as string;
    const date = d.get('date') as string;
    const month = d.get('month') as string;
    const statsRef = db.collection('dailyStats').doc(`${eid}_${month}`);
    const totalsRef = db.collection('dailyTotals').doc(eid);
    const progRef = db.collection('trainingProgress').doc(eid);
    const skillRef = db.collection('skillStats').doc(eid);
    const [totals, prog, skillDoc] = await Promise.all([tx.get(totalsRef), tx.get(progRef), tx.get(skillRef)]);
    // Skill map: every graded answer counts on its skill (scenarios count as "understands").
    let skills = (skillDoc.get('skills') as SkillStats | undefined) ?? {};
    const servedQs = (d.get('served') ?? []) as SessionQuestion[];
    for (const res of results) {
      const q = servedQs.find((x) => x.qid === res.qid);
      if (!q?.competency) continue;
      const dish = res.qid.startsWith('sit_'); // a situation with a dish: he has to know the dish and to act right
      if (dish || !res.qid.startsWith('sc_')) skills = addAnswer(skills, q.competency, res.correct, false, date);
      if (dish || res.qid.startsWith('sc_')) skills = addAnswer(skills, q.competency, res.correct, true, date);
    }
    tx.set(skillRef, { employeeId: eid, supervisorId: d.get('supervisorId') ?? null, skills, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    // The day is over: save the questions with the right answers so he can review and memorise them later.
    const review = buildReview((d.get('served') ?? []) as SessionQuestion[], (k.get('key') ?? []) as SessionKeyEntry[], results);
    tx.update(ref, { status: 'done', correct, review, percent: total ? Math.round((correct / total) * 1000) / 10 : 0, finishedAt: FieldValue.serverTimestamp() });
    tx.set(statsRef, {
      employeeId: eid, employeeName: d.get('employeeName'), supervisorId: d.get('supervisorId') ?? null, month,
      days: FieldValue.increment(1), correct: FieldValue.increment(correct), total: FieldValue.increment(total), dayIds: FieldValue.arrayUnion(id),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    const days = ((totals.get('days') as number) ?? 0) + 1;
    const allCorrect = ((totals.get('correct') as number) ?? 0) + correct;
    const allTotal = ((totals.get('total') as number) ?? 0) + total;
    // Server-owned streak for the leaderboard: only days with a passing score (≥ 60%) count, so opening the app is not enough.
    const passed = total > 0 && correct / total >= STREAK_PASS;
    const sst = passed ? nextStreak({ streak: totals.get('streak') as number | undefined, lastActiveDay: totals.get('streakDay') as string | undefined }, date, addDays(date, -1)) : null;
    // Captain ladder: today's ladder answers move him up or down one level.
    const lv = d.get('ladderLevel') as LadderLevel | undefined;
    let ladder: { level: LadderLevel; hist: number[] } | null = null;
    if (lv) {
      const lr = results.filter((x) => isLadderQid(x.qid));
      const saved = totals.get('ladder') as { level?: LadderLevel; hist?: number[] } | undefined;
      const n = nextLadder(lv, saved?.level === lv ? (saved.hist ?? []) : [], lr.length ? (lr.filter((x) => x.correct).length / lr.length) * 100 : null);
      ladder = { level: n.level, hist: n.hist };
      if (n.moved) tx.update(ref, { ladderMove: { from: lv, to: n.level } });
    }
    tx.set(totalsRef, { employeeId: eid, supervisorId: d.get('supervisorId') ?? null, days, correct: allCorrect, total: allTotal, lastDate: date, ...(sst ? { streak: sst.streak, streakDay: sst.lastActiveDay } : {}), ...(ladder ? { ladder } : {}) }, { merge: true });
    // Motivational only (never part of the KPI).
    const p = prog.data() ?? {};
    const xp = correct * XP_PER_CORRECT + XP_FINISH;
    const st = nextStreak({ streak: p.streak, lastActiveDay: p.lastActiveDay }, date, addDays(date, -1));
    const badges = new Set<string>((p.badges as string[]) ?? []);
    const earned = days >= AMBASSADOR_DAYS && allTotal > 0 && (allCorrect / allTotal) * 100 >= AMBASSADOR_ACCURACY && !badges.has('ambassador_of_happiness');
    tx.set(progRef, {
      xp: ((p.xp as number) ?? 0) + xp,
      xpMonth: month, xpThisMonth: (p.xpMonth === month ? ((p.xpThisMonth as number) ?? 0) : 0) + xp,
      streak: st.streak, lastActiveDay: st.lastActiveDay,
      ...(earned ? { badges: FieldValue.arrayUnion('ambassador_of_happiness') } : {}),
    }, { merge: true });
    return { uid: d.get('uid') as string, eid, correct, total, earned };
  });
  if (!done) return;
  if (done.earned) await notify(done.uid, ownWords('مبروك! بقيت سفير الضيافة 🏅', currentRid()), `كمّلت ${AMBASSADOR_DAYS} يوم تدريب بدقة ${AMBASSADOR_ACCURACY}% أو أكتر.`, '/profile', 'badge');
  await audit({ uid: done.uid, eid: done.eid, role: 'staff', name: '' }, 'daily.finish', 'dailyDrill', id, { correct: done.correct, total: done.total });
}
