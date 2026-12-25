/** Engagement: daily nudges (web push), monthly leaderboard, monthly manager report e-mail. */
import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, pushTo, str, today, type Caller, scheduled, asSystem, assertAllBranches, assertInCallerBranch, branchesInView, branchOfData } from './common';
import { pickNudge, shortName, MORNING_LINES, EVENING_LINES } from '../../shared/nudges';
import { buildQueue } from '../../shared/srs';
import { DAILY_LENGTH_AR } from '../../shared/daily';
import { menusOfTeam } from './menu';
import { isoWeek, monthKey, monthLabel, prevMonths } from '../../shared/dates';
import { addDays } from '../../shared/srs';
import { positionById, atLeast } from '../../shared/roles';
import { buildDeptCup } from './growth';
import { GRADE_LABELS, type KpiResult } from '../../shared/kpi';
import { challengeProgress, themeOf, withChallengeDefaults } from '../../shared/challenge';
import { assertPro } from './publicConfig';
import { currentRid } from './common';
import { profilesOfTeam } from './profile';
import { kpiOn } from '../../shared/profile';
import { branchDocId } from '../../shared/branchScope';


export const registerPushToken = callable<{ token: string; enabled?: boolean }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'staff');
  const token = str(r.data.token, 4096);
  if (!token) throw new HttpsError('invalid-argument', 'رمز الإشعارات مطلوب');
  const ref = db.collection('users').doc(c.uid);
  const cur = ((await ref.get()).get('fcmTokens') ?? []) as string[];
  const next = r.data.enabled === false ? cur.filter((t) => t !== token) : [...cur.filter((t) => t !== token), token].slice(-5);
  await ref.set({ fcmTokens: next, pushEnabled: next.length > 0 }, { merge: true });
  return { ok: true };
});

/** One list for the restaurant; each row carries its branch, and every page shows a branch its own people only (the first 50 of each). */
export async function buildLeaderboard(month: string) {
  const [emps, progs, drills, cfgSnap, totalsSnap] = await Promise.all([db.collection('employees').where('status', '==', 'active').get(), db.collection('trainingProgress').get(),
    db.collection('dailyDrills').where('month', '==', month).get(), db.collection('systemSettings').doc('challenge').get(), db.collection('dailyTotals').get()]);
  // The ranking uses server-graded data only (daily drills). Practice XP written by the phone stays personal and never ranks anyone.
  const yesterday = addDays(today(), -1);
  const serverStreak = new Map(totalsSnap.docs.map((t) => [t.id, (t.get('streakDay') as string | undefined) && (t.get('streakDay') as string) >= yesterday ? ((t.get('streak') as number) ?? 0) : 0]));
  const cfg = withChallengeDefaults(cfgSnap.data());
  const stats = new Map<string, { days: number; correct: number; total: number }>();
  drills.docs.forEach((d) => {
    if (d.get('status') !== 'done') return;
    const x = stats.get(d.get('employeeId')) ?? { days: 0, correct: 0, total: 0 };
    const res = (d.get('results') ?? []) as { correct: boolean }[];
    x.days++; x.correct += res.filter((r) => r.correct).length; x.total += Number(d.get('total') ?? res.length);
    stats.set(d.get('employeeId'), x);
  });
  const inBranch = new Map<string, number>();
  const rows = emps.docs.filter((e) => !['gm', 'manager'].includes(e.get('accessRole'))).map((e) => {
    const p = progs.docs.find((x) => x.id === e.id);
    const s = stats.get(e.id) ?? { days: 0, correct: 0, total: 0 };
    const xp = s.correct * 10 + s.days * 10;
    const ch = challengeProgress(s.days, s.correct, s.total, cfg);
    return { eid: e.id, branchId: branchOfData(e.data()), name: shortName(e.get('fullName') ?? ''), position: positionById(e.get('positionId'))?.titleAr ?? '', xp, streak: serverStreak.get(e.id) ?? 0, badges: ((p?.get('badges') as string[]) ?? []).length, days: ch.days, accuracy: ch.accuracy, won: ch.won };
  }).sort((a, b) => b.xp - a.xp || b.accuracy - a.accuracy || b.streak - a.streak)
    .filter((x) => { const n = (inBranch.get(x.branchId) ?? 0) + 1; inBranch.set(x.branchId, n); return n <= 50; });
  const theme = themeOf(month, cfg);
  await db.collection('leaderboard').doc(month).set({ month, rows, challenge: { ...cfg, topic: theme.id, topicAr: theme.nameAr, icon: theme.icon, winners: rows.filter((r) => r.won).length }, updatedAt: FieldValue.serverTimestamp() });
  return rows;
}

export const refreshLeaderboard = scheduled({ schedule: 'every 60 minutes', timeZone: 'Africa/Cairo' }, async () => { await buildLeaderboard(monthKey(today())); await buildDeptCup(); });
export const refreshLeaderboardNow = callable<void, { count: number }>(async (r) => {
  callerOf(r, 'staff');
  const rows = await asSystem(() => buildLeaderboard(monthKey(today())));
  await asSystem(() => buildDeptCup());
  return { count: rows.length };
});

/** Once a day: a friendly nudge to everyone who hasn't practised yet today. */
export const dailyNudges = scheduled({ schedule: '0 13 * * *', timeZone: 'Africa/Cairo' }, async () => {
  const menuOf = menusOfTeam();
  const day = today();
  const month = monthKey(day);
  const week = isoWeek(day);
  const seed = Number(day.replace(/-/g, ''));
  const board = ((await db.collection('leaderboard').doc(month).get()).get('rows') ?? []) as { eid: string; name: string; branchId?: string }[];
  const emps = await db.collection('employees').where('status', '==', 'active').get();
  let sent = 0;
  for (const e of emps.docs) {
    if (!e.get('uid') || ['gm', 'manager'].includes(e.get('accessRole'))) continue; // management follows up, doesn't study
    const [user, prog, assigns] = await Promise.all([
      db.collection('users').doc(e.get('uid')).get(),
      db.collection('trainingProgress').doc(e.id).get(),
      db.collection('trainingAssignments').where('employeeId', '==', e.id).where('week', '==', week).get(),
    ]);
    const lb = board.filter((x) => branchOfData(x) === branchOfData(e.data())); // he races the people of his own branch
    const idx = lb.findIndex((x) => x.eid === e.id);
    const dishes = (await menuOf(e.data())).items.filter((i) => !i.isAddon); // his own branch's menu
    const dish = dishes.length ? dishes[(seed + e.id.charCodeAt(1 % e.id.length)) % dishes.length] : null;
    const nudge = pickNudge({
      firstName: String(e.get('fullName') ?? '').split(/\s+/)[0],
      streak: (prog.get('streak') as number) ?? 0,
      studiedToday: (await db.collection('dailyDrills').doc(`${e.id}_${day}`).get()).get('status') === 'done',
      dueCards: buildQueue(dishes.map((i) => i.id), (prog.get('cards') ?? {}) as never, day, { limit: 999, newLimit: 0 }).length,
      weekLeft: assigns.docs.filter((a) => a.get('status') !== 'completed').length,
      rankAhead: idx > 0 ? lb[idx - 1].name : null,
      itemName: dish?.nameAr ?? null,
      itemPriced: !dish || dish.price > 0,
    }, seed + e.id.charCodeAt(0));
    sent += await notify(e.get('uid'), nudge.title, nudge.body, nudge.link, 'nudge');
  }
  await audit('system', 'engagement.daily_nudges', 'notifications', day, { sent });
});

/** Builds the monthly management summary and queues it as an e-mail (Firebase "Trigger Email" extension, `mail` collection). */
async function sendMonthlyReport(actor: Caller | 'system', month: string) {
  const [kpis, emps] = await Promise.all([db.collection('monthlyKPI').where('month', '==', month).get(), db.collection('employees').select('branchId').get()]);
  const profile = profilesOfTeam();
  const here = new Set<string>(); // only people whose branch works with a KPI
  for (const d of emps.docs) if (kpiOn(await profile(d.data()))) here.add(d.id);
  // Without a KPI there is no score table: the managers are pointed to the attendance and training reports instead.
  if (!here.size) {
    const ms = await db.collection('employees').where('accessRole', 'in', ['gm', 'manager']).where('status', '==', 'active').get();
    for (const m of ms.docs) await notify(m.get('uid'), 'تقرير الشهر جاهز 📊', `تقارير الحضور والتدريب لشهر ${monthLabel(month)} جاهزة في صفحة التقارير.`, '/reports', 'report');
    await audit(actor, 'report.monthly_email', 'mail', month, { recipients: 0, employees: 0, noKpi: true });
    return { recipients: 0, employees: 0 };
  }
  const rows = kpis.docs.filter((d) => here.has(d.get('employeeId'))).map((d) => ({ name: d.get('employeeName'), pos: positionById(d.get('positionId'))?.titleAr ?? '', r: d.get('result') as KpiResult, locked: d.get('locked') }))
    .sort((a, b) => b.r.total - a.r.total);
  const avg = rows.length ? rows.reduce((s, x) => s + x.r.total, 0) / rows.length : 0;
  const dist = (Object.keys(GRADE_LABELS) as (keyof typeof GRADE_LABELS)[]).map((g) => `${GRADE_LABELS[g]}: ${rows.filter((x) => x.r.grade === g).length}`).join(' · ');
  const td = 'style="border:1px solid #ddd;padding:6px"';
  const html = `<div dir="rtl" style="font-family:Tahoma,Arial">
    <h2 style="color:#0e7874">IVRA – تقرير الأداء الشهري: ${monthLabel(month)}</h2>
    <p>عدد الموظفين: <b>${rows.length}</b> · متوسط KPI: <b>${avg.toFixed(1)}</b><br>${dist}</p>
    <table style="border-collapse:collapse;font-size:13px"><tr><th ${td}>#</th><th ${td}>الموظف</th><th ${td}>الوظيفة</th><th ${td}>نظري</th><th ${td}>عملي</th><th ${td}>الإجمالي</th><th ${td}>التقدير</th><th ${td}>الحالة</th></tr>
    ${rows.map((x, i) => `<tr><td ${td}>${i + 1}</td><td ${td}>${x.name}</td><td ${td}>${x.pos}</td><td ${td}>${x.r.theoretical}</td><td ${td}>${x.r.practical}</td><td ${td}><b>${x.r.total}</b></td><td ${td}>${x.r.gradeAr}</td><td ${td}>${x.locked ? 'معتمد' : 'مبدئي'}</td></tr>`).join('')}
    </table><p style="color:#666;font-size:12px">التقديرات توصيات لمراجعة الإدارة. للتقرير الكامل وطباعة PDF افتح صفحة التقارير في النظام.</p></div>`;
  const mgrs = await db.collection('employees').where('accessRole', 'in', ['gm', 'manager']).where('status', '==', 'active').get();
  const to = mgrs.docs.map((d) => d.get('email')).filter(Boolean) as string[];
  if (to.length) await db.collection('mail').add({ to, message: { subject: `تقرير الأداء الشهري – ${monthLabel(month)}`, html }, createdAt: FieldValue.serverTimestamp() });
  for (const m of mgrs.docs) await notify(m.get('uid'), 'تقرير الشهر جاهز 📊', `تقرير ${monthLabel(month)}: متوسط KPI ${avg.toFixed(1)} لـ ${rows.length} موظف`, '/reports', 'report');
  await audit(actor, 'report.monthly_email', 'mail', month, { recipients: to.length, employees: rows.length });
  return { recipients: to.length, employees: rows.length };
}

export const monthlyManagerReport = scheduled({ schedule: '0 9 1 * *', timeZone: 'Africa/Cairo' }, async () => {
  await sendMonthlyReport('system', prevMonths(monthKey(today()), 2)[1]);
});
export const sendMonthlyReportNow = callable<{ month: string }, { recipients: number; employees: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  assertAllBranches();
  await assertPro(currentRid(), 'kpiReports');
  if (!/^\d{4}-\d{2}$/.test(r.data.month)) throw new HttpsError('invalid-argument', 'الشهر غير صحيح');
  return sendMonthlyReport(c, r.data.month);
});

/** In-app notification + phone push (if the employee turned it on). */
async function nudgeOne(e: FirebaseFirestore.DocumentSnapshot, title: string, body: string, link: string, type = 'nudge') {
  return notify(e.get('uid'), title, body, link, type);
}

/** Staff (not management) in the caller's scope who have not finished today's training. */
async function untrainedToday(scopeSupervisor: string | null) {
  const day = today();
  let q: FirebaseFirestore.Query = db.collection('employees').where('status', '==', 'active');
  if (scopeSupervisor) q = q.where('supervisorId', '==', scopeSupervisor);
  const emps = (await q.get()).docs.filter((e) => e.get('uid') && !['gm', 'manager'].includes(e.get('accessRole')));
  if (!emps.length) return { emps: [], day };
  const drills = await db.getAll(...emps.map((e) => db.collection('dailyDrills').doc(`${e.id}_${day}`)));
  return { emps: emps.filter((_, i) => drills[i].get('status') !== 'done'), day };
}

/** Morning: a short Egyptian wake-up line to every staff member who hasn't trained yet. */
export const morningNudge = scheduled({ schedule: '30 10 * * *', timeZone: 'Africa/Cairo' }, async () => {
  const { emps, day } = await untrainedToday(null);
  const line = MORNING_LINES[Number(day.replace(/-/g, '')) % MORNING_LINES.length];
  let sent = 0;
  for (const e of emps) sent += await nudgeOne(e, line.title, line.body, '/daily');
  await audit('system', 'engagement.morning_nudge', 'notifications', day, { employees: emps.length, pushed: sent });
});

/** Second (and last) reminder of the day, at night, only for who hasn't trained yet. */
export const eveningNudge = scheduled({ schedule: '30 21 * * *', timeZone: 'Africa/Cairo' }, async () => {
  const { emps, day } = await untrainedToday(null);
  const pick = EVENING_LINES[Number(day.replace(/-/g, '')) % EVENING_LINES.length];
  let sent = 0;
  for (const e of emps) sent += await nudgeOne(e, pick.title, pick.body, '/daily');
  await audit('system', 'engagement.evening_nudge', 'notifications', day, { employees: emps.length, pushed: sent });
});

/** A manager reminds everyone in his scope who hasn't trained today (each branch at most once every 3 hours). */
export const remindUntrained = callable<Record<string, never>, { reminded: number; pushed: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  const branches = await branchesInView();
  const lockOf = (b: string) => db.collection('reminderLocks').doc(branchDocId(c.eid, b));
  const locks = await Promise.all(branches.map((b) => lockOf(b).get()));
  const locked = new Set(branches.filter((_, i) => Date.now() - Number(locks[i].get('atMs') ?? 0) < 3 * 3600_000));
  if (locked.size === branches.length) throw new HttpsError('resource-exhausted', 'بعت تذكير من شوية. استنى 3 ساعات بين كل تذكير والتاني.');
  const { emps: waiting, day } = await untrainedToday(c.role === 'supervisor' ? c.eid : null);
  const emps = waiting.filter((e) => !locked.has(branchOfData(e.data())));
  let pushed = 0;
  for (const e of emps) pushed += (await nudgeOne(e, `${c.name.split(/\s|–/)[0]} بيفكرك 👀`, `لسه معملتش تدريب النهارده… ${DAILY_LENGTH_AR} بس يا بطل 💪`, '/daily', 'manager')) > 0 ? 1 : 0;
  await Promise.all(branches.filter((b) => !locked.has(b)).map((b) => lockOf(b).set({ atMs: Date.now(), day })));
  await audit(c, 'engagement.remind_untrained', 'notifications', day, { reminded: emps.length });
  return { reminded: emps.length, pushed };
});

/** A short message from a supervisor (own team) or a manager (anyone) — used by the assistant's "send_message". */
export const sendTeamMessage = callable<{ employeeIds: string[]; titleAr: string; bodyAr: string }, { sent: number; noAccount: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  const ids = Array.from(new Set((r.data.employeeIds ?? []).filter((x) => typeof x === 'string'))).slice(0, 300);
  if (!ids.length) throw new HttpsError('invalid-argument', 'اختار موظف واحد على الأقل');
  const title = str(r.data.titleAr, 120);
  const body = str(r.data.bodyAr, 1000);
  if (!title || !body) throw new HttpsError('invalid-argument', 'لازم عنوان ونص للرسالة');
  const emps = await Promise.all(ids.map((id) => db.collection('employees').doc(id).get()));
  for (const e of emps) {
    if (!e.exists) throw new HttpsError('not-found', 'موظف مش موجود');
    assertInCallerBranch(e.id, e.data());
    if (!atLeast(c.role, 'manager') && e.get('supervisorId') !== c.eid) throw new HttpsError('permission-denied', `${e.get('fullName')} مش في فريقك.`);
  }
  let sent = 0;
  let noAccount = 0;
  for (const e of emps) {
    if (!e.get('uid')) { noAccount++; continue; }
    await nudgeOne(e, title, `${body}\n— ${c.name}`, '/', 'manager');
    sent++;
  }
  await audit(c, 'engagement.team_message', 'notifications', 'bulk', { sent, noAccount, title });
  return { sent, noAccount };
});

/** Sends the caller a test push on his own devices (to check notifications work on his phone). */
export const sendTestPush = callable<Record<string, never>, { pushed: number }>(async (r) => {
  if (!r.auth) throw new HttpsError('unauthenticated', 'سجّل دخول الأول.');
  if (!(r.auth.token as Record<string, unknown>).rid) return { pushed: 0 };
  const pushed = await pushTo(r.auth.uid, 'تجربة الإشعارات 🔔', 'لو شايف الرسالة دي يبقى كله تمام — رسايل المدير والتذكيرات هتوصلك كده.', '/account', 'manager');
  return { pushed };
});
