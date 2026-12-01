/** Engagement: daily nudges (web push), monthly leaderboard, monthly manager report e-mail. */
import { getMessaging } from 'firebase-admin/messaging';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, str, today, type Caller } from './common';
import { pickNudge, shortName } from '../../shared/nudges';
import { buildQueue } from '../../shared/srs';
import { MENU_ITEMS } from '../../shared/data/menu2026';
import { isoWeek, monthKey, monthLabel, prevMonths } from '../../shared/dates';
import { positionById } from '../../shared/roles';
import { GRADE_LABELS, type KpiResult } from '../../shared/kpi';

const MAIN_IDS = MENU_ITEMS.filter((i) => !i.isAddon).map((i) => i.id);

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

async function buildLeaderboard(month: string) {
  const [emps, progs] = await Promise.all([db.collection('employees').where('status', '==', 'active').get(), db.collection('trainingProgress').get()]);
  const rows = emps.docs.filter((e) => !['gm', 'manager'].includes(e.get('accessRole'))).map((e) => {
    const p = progs.docs.find((x) => x.id === e.id);
    const xp = p && p.get('xpMonth') === month ? (p.get('xpThisMonth') as number) ?? 0 : 0;
    return { eid: e.id, name: shortName(e.get('fullName') ?? ''), position: positionById(e.get('positionId'))?.titleAr ?? '', xp, streak: (p?.get('streak') as number) ?? 0, badges: ((p?.get('badges') as string[]) ?? []).length };
  }).sort((a, b) => b.xp - a.xp || b.streak - a.streak).slice(0, 50);
  await db.collection('leaderboard').doc(month).set({ month, rows, updatedAt: FieldValue.serverTimestamp() });
  return rows;
}

export const refreshLeaderboard = onSchedule({ schedule: 'every 60 minutes', timeZone: 'Africa/Cairo' }, async () => { await buildLeaderboard(monthKey(today())); });
export const refreshLeaderboardNow = callable<void, { count: number }>(async (r) => {
  callerOf(r, 'staff');
  return { count: (await buildLeaderboard(monthKey(today()))).length };
});

/** Once a day: a friendly nudge to everyone who hasn't practised yet today. */
export const dailyNudges = onSchedule({ schedule: '0 13 * * *', timeZone: 'Africa/Cairo' }, async () => {
  const day = today();
  const month = monthKey(day);
  const week = isoWeek(day);
  const seed = Number(day.replace(/-/g, ''));
  const lb = (await db.collection('leaderboard').doc(month).get()).get('rows') as { eid: string; name: string }[] | undefined;
  const emps = await db.collection('employees').where('status', '==', 'active').get();
  const messaging = getMessaging();
  let sent = 0;
  for (const e of emps.docs) {
    if (!e.get('uid') || ['gm', 'manager'].includes(e.get('accessRole'))) continue; // management follows up, doesn't study
    const [user, prog, assigns] = await Promise.all([
      db.collection('users').doc(e.get('uid')).get(),
      db.collection('trainingProgress').doc(e.id).get(),
      db.collection('trainingAssignments').where('employeeId', '==', e.id).where('week', '==', week).get(),
    ]);
    const idx = lb?.findIndex((x) => x.eid === e.id) ?? -1;
    const nudge = pickNudge({
      firstName: String(e.get('fullName') ?? '').split(/\s+/)[0],
      streak: (prog.get('streak') as number) ?? 0,
      studiedToday: prog.get('lastActiveDay') === day,
      dueCards: buildQueue(MAIN_IDS, (prog.get('cards') ?? {}) as never, day, { limit: 999, newLimit: 0 }).length,
      weekLeft: assigns.docs.filter((a) => a.get('status') !== 'completed').length,
      rankAhead: idx > 0 ? lb![idx - 1].name : null,
    }, seed + e.id.charCodeAt(0));
    await notify(e.get('uid'), nudge.title, nudge.body, nudge.link, 'nudge');
    const tokens = (user.get('fcmTokens') ?? []) as string[];
    if (!tokens.length) continue;
    const res = await messaging.sendEachForMulticast({ tokens, notification: { title: nudge.title, body: nudge.body }, webpush: { fcmOptions: { link: nudge.link }, notification: { icon: '/icon-192.png', dir: 'rtl', lang: 'ar' } } });
    const bad = res.responses.map((x, i) => (!x.success && /registration-token-not-registered|invalid-argument/.test(x.error?.code ?? '') ? tokens[i] : null)).filter(Boolean) as string[];
    if (bad.length) await user.ref.update({ fcmTokens: FieldValue.arrayRemove(...bad) });
    sent += res.successCount;
  }
  await audit('system', 'engagement.daily_nudges', 'notifications', day, { sent });
});

/** Builds the monthly management summary and queues it as an e-mail (Firebase "Trigger Email" extension, `mail` collection). */
async function sendMonthlyReport(actor: Caller | 'system', month: string) {
  const kpis = await db.collection('monthlyKPI').where('month', '==', month).get();
  const rows = kpis.docs.map((d) => ({ name: d.get('employeeName'), pos: positionById(d.get('positionId'))?.titleAr ?? '', r: d.get('result') as KpiResult, locked: d.get('locked') }))
    .sort((a, b) => b.r.total - a.r.total);
  const avg = rows.length ? rows.reduce((s, x) => s + x.r.total, 0) / rows.length : 0;
  const dist = (Object.keys(GRADE_LABELS) as (keyof typeof GRADE_LABELS)[]).map((g) => `${GRADE_LABELS[g]}: ${rows.filter((x) => x.r.grade === g).length}`).join(' · ');
  const td = 'style="border:1px solid #ddd;padding:6px"';
  const html = `<div dir="rtl" style="font-family:Tahoma,Arial">
    <h2 style="color:#0e7874">صاحب السعادة – تقرير الأداء الشهري: ${monthLabel(month)}</h2>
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

export const monthlyManagerReport = onSchedule({ schedule: '0 9 1 * *', timeZone: 'Africa/Cairo' }, async () => {
  await sendMonthlyReport('system', prevMonths(monthKey(today()), 2)[1]);
});
export const sendMonthlyReportNow = callable<{ month: string }, { recipients: number; employees: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!/^\d{4}-\d{2}$/.test(r.data.month)) throw new HttpsError('invalid-argument', 'الشهر غير صحيح');
  return sendMonthlyReport(c, r.data.month);
});
