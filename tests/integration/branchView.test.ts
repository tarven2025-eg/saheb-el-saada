/**
 * Two branches of one restaurant never see or change each other's people: with one branch on screen (`_vb`) a manager
 * works on that branch only, and whoever isn't management always works on his own.
 * People of the main branch carry the word القلعة, those of the second one الهرم.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { login, errCode, type Client } from './client';
import { gdb } from '../../functions/src/common';
import { addDays } from '../../shared/srs';
import { localDate, monthKey } from '../../shared/dates';
import { saturdayOf, weekDates } from '../../shared/offSchedule';
import { weekStart as cupWeek } from '../../shared/competition';
import { branchDocId } from '../../shared/branchScope';

const MAIN = 'saada-main', ONE = 'القلعة', TWO = 'الهرم';
const rid = 'saada'; // sections, inspections and payslips only run by Saheb El Saada's rules
const at = (path: string) => gdb.doc(`restaurants/${rid}/${path}`);
const all = async (col: string) => (await gdb.collection(`restaurants/${rid}/${col}`).get()).docs;
const today = localDate(), month = monthKey(today), week = saturdayOf(today);

/** Whose people a call's answer names. */
const sees = async (c: Client, name: string, data: object = {}) => {
  const s = JSON.stringify(await c.call(name, data));
  return [s.includes(ONE) ? 'main' : '', s.includes(TWO) ? 'second' : ''].filter(Boolean).join(' + ') || 'nobody';
};

describe('one branch on screen (emulators)', () => {
  let boss: Client, two = '', codes: Record<string, string> = {};
  const id: Record<string, string> = {}, who: Record<string, Client> = {};
  /** The boss with one branch on screen, as the app sends it. */
  const on = <T = any>(branch: string, name: string, data: object = {}) => boss.call<T>(name, { ...data, _vb: branch, _cb: branch });

  beforeAll(async () => {
    await login('view.first@example.com', 'زائر'); // the first sign-in sets the restaurant up
    const gm = (await gdb.collection(`restaurants/${rid}/employees`).where('accessRole', '==', 'gm').limit(1).get()).docs[0];
    boss = await login(gm.get('email'), 'المدير العام');
    await gdb.doc(`restaurants/${rid}`).set({ plan: { freeBranches: 1 } }, { merge: true });
    const added = await boss.call<{ branchId: string; joinCode: string }>('addBranch', { nameAr: 'الفرع الجديد', sameAsMain: true });
    two = added.branchId;
    // its main branch has no document of its own and still counts: two are free, the third is paid for
    expect(await errCode(boss.call('addBranch', { nameAr: 'فرع تالت', sameAsMain: true }))).toContain('failed-precondition');
    expect((await gdb.doc(`restaurants/${rid}`).get()).get('branchCount')).toBe(2);
    codes = { [MAIN]: (await gdb.doc(`restaurants/${rid}`).get()).get('joinCode'), [two]: added.joinCode };
    const hire = async (key: string, job: string, positionId: string, branchId: string, extra: object = {}) => {
      const email = `view.${key}@example.com`, fullName = `${job} ${branchId === two ? TWO : ONE}`;
      const account = 'accessRole' in extra || 'account' in extra;
      const { account: _a, ...more } = extra as Record<string, unknown>;
      id[key] = (await boss.call<{ id: string }>('createEmployee', { fullName, positionId, branchId, shiftId: 'morning', ...more, ...(account ? { email, invite: true } : {}) })).id;
      if (account) who[key] = await login(email, fullName);
    };
    for (const [n, b] of [['1', MAIN], ['2', two]] as const) {
      await hire(`sup${n}`, 'مشرف', 'supervisor', b, { accessRole: 'supervisor' });
      await hire(`waiter${n}`, 'ويتر', 'waiter', b, { account: true, supervisorId: id[`sup${n}`] });
      await hire(`mate${n}`, 'ويتر زميل', 'waiter', b);
      await hire(`captain${n}`, 'كابتن', 'captain', b);
      await hire(`bar${n}`, 'بارمان', 'bartender', b);
      await hire(`barhead${n}`, 'مدير بار', 'bar_manager', b, { account: true });
      await hire(`control${n}`, 'كنترول', 'control', b, { account: true });
      await boss.call('setSectionManager', { employeeId: id[`barhead${n}`], section: 'bar' });
    }
    await hire('mgr', 'مدير فرع', 'branch_manager', two, { accessRole: 'manager' });
    await boss.call('setBranchScope', { employeeId: id.mgr, branchId: two });
    await who.mgr.auth.currentUser!.getIdToken(true);

    // Something of each branch on every page.
    for (const [n, b] of [['1', MAIN], ['2', two]] as const) {
      await boss.call('addPenalty', { employeeId: id[`waiter${n}`], days: 1, reasonAr: 'تأخير' });
      await boss.call('addDeduction', { employeeId: id[`waiter${n}`], type: 'other', amount: 50, note: 'كوباية اتكسرت' });
      await boss.call('grantLeave', { employeeId: id[`captain${n}`], from: today, to: today, reason: 'sick' });
      await boss.call('createCandidate', { fullName: `متقدم ${b === two ? TWO : ONE}`, positionId: 'captain', _cb: b });
      await who[`waiter${n}`].call('createStaffRequest', { type: 'off_day', date: addDays(today, 3) });
      await at(`employees/${id[`waiter${n}`]}`).update({ selfPay: { status: 'pending', base: 5000 } });
    }
    await boss.call('saveAdvances', { rows: [{ employeeId: id.waiter1, amount: 300 }, { employeeId: id.waiter2, amount: 500 }] });
    await boss.call('saveOffSchedule', { weekStart: week, rows: [{ name: `ويتر ${ONE}`, dates: [weekDates(week)[1]] }, { name: `ويتر ${TWO}`, dates: [weekDates(week)[2]] }] });
  }, 180000);

  it('a manager sees the branch on screen only, and everyone with «كل الفروع»', async () => {
    const lists: [string, object?][] = [
      ['penaltyTargets'], ['listPenalties'], ['listDeductions'], ['listLeaves'], ['listStaffRequests'], ['listCandidates'], ['listAdvances'], ['listOffSchedule', { weekStart: week }],
      ['attendanceTemplate'], ['dailyRatingBoard'], ['sectionsOverview'], ['sectionBoard', { section: 'bar' }], ['sectionAttendance', { section: 'floor' }], ['sectionUploadInfo'],
      ['getTeamSkills'], ['getWeeklyReport'], ['managerToDo'],
    ];
    const got = await Promise.all(lists.map(async ([name, data]) => [name, await sees(boss, name, data), await sees(boss, name, { ...data, _vb: MAIN }), await sees(boss, name, { ...data, _vb: two })]));
    expect(got).toEqual(lists.map(([name]) => [name, 'main + second', 'main', 'second']));
    const count = async (branch?: string) => (await boss.call<{ staff: number }>('getImpact', branch ? { _vb: branch } : {})).staff;
    const [both, one, second] = [await count(), await count(MAIN), await count(two)];
    expect(second).toBeGreaterThan(0);
    expect(both).toBe(one + second);
  }, 60000);

  it('whoever isn\'t management, and a manager of one branch, only ever see their own branch', async () => {
    const lists: Record<string, [string, object?][]> = {
      sup2: [['dailyRatingBoard'], ['attendanceTemplate'], ['getWeeklyReport'], ['getTeamSkills']],
      barhead2: [['sectionBoard', { section: 'bar' }], ['sectionAttendance'], ['listLeaves'], ['penaltyTargets'], ['sectionUploadInfo']],
      control2: [['listAdvances']],
      waiter2: [['listStaffRequests']],
      mgr: [['listStaffRequests'], ['sectionsOverview'], ['listCandidates'], ['managerToDo'], ['attendanceTemplate']],
    };
    for (const [key, calls] of Object.entries(lists)) {
      // asking for the other branch changes nothing: `_vb` can only narrow what a manager of all branches sees
      const got = await Promise.all(calls.map(async ([name, data]) => [name, await sees(who[key], name, data), await sees(who[key], name, { ...data, _vb: MAIN })]));
      expect([key, ...got]).toEqual([key, ...calls.map(([name]) => [name, 'second', 'second'])]);
    }
    // single records of the other branch are refused too
    const cand = (await all('candidates')).find((d) => d.get('branchId') === MAIN)!.id, leave = (await all('leavePermits')).find((d) => d.get('employeeId') === id.captain1)!.id;
    const req1 = (await all('staffRequests')).find((d) => d.get('employeeId') === id.waiter1)!.id;
    for (const [c, name, data] of [
      ['mgr', 'getCandidate', { id: cand }], ['mgr', 'decideCandidate', { id: cand, decision: 'accepted' }], ['mgr', 'cancelLeave', { id: leave }], ['mgr', 'respondStaffRequest', { id: req1, action: 'approve' }],
      ['mgr', 'sendTeamMessage', { employeeIds: [id.waiter1], titleAr: 'تنبيه', bodyAr: 'تنبيه' }], ['barhead2', 'grantLeave', { employeeId: id.bar1, from: today, to: today, reason: 'sick' }],
      ['barhead2', 'saveSectionRating', { employeeId: id.bar1, scores: { clean: 5, self: 5, rules: 5, work: 5, team: 5 } }],
    ] as const) expect([name, await errCode(who[c].call(name, data))]).toEqual([name, 'functions/permission-denied']);
  }, 60000);

  it('shifts are swapped inside the branch, and the managers of that branch hear about it', async () => {
    const swap = (withEmployeeId: string) => who.waiter2.call('createStaffRequest', { type: 'swap', date: addDays(today, 5), withEmployeeId });
    expect(await errCode(swap(id.mate1))).toBe('functions/invalid-argument');
    expect(await errCode(swap(id.mate2))).toBe('ok');
    await who.waiter1.call('createStaffRequest', { type: 'swap', date: addDays(today, 5), withEmployeeId: id.mate1 });
    const told = async (c: Client) => (await all('notifications')).filter((d) => d.get('uid') === c.auth.currentUser!.uid && String(d.get('titleAr')).startsWith('تبديل شيفت')).map((d) => (String(d.get('titleAr')).includes(ONE) ? 'main' : 'second')).sort();
    expect([await told(boss), await told(who.mgr)]).toEqual([['main', 'second'], ['second']]);
    // the GM is told even when the call itself is limited to one branch
    await who.barhead2.call('grantLeave', { employeeId: id.bar2, from: today, to: today, reason: 'sick' });
    expect((await all('notifications')).filter((d) => d.get('uid') === boss.auth.currentUser!.uid && String(d.get('bodyAr')).includes(`بارمان ${TWO}`)).length).toBe(1);
  }, 60000);

  it('an off-days table replaces the days of its own branch only', async () => {
    const days = async () => Object.fromEntries((await boss.call<{ rows: { name: string; dates: string[] }[] }>('listOffSchedule', { weekStart: week })).rows.map((x) => [x.name, x.dates]));
    const [, sun, mon, tue, wed] = weekDates(week), w1 = `ويتر ${ONE}`, w2 = `ويتر ${TWO}`, m2 = `ويتر زميل ${TWO}`;
    expect(await days()).toEqual({ [w1]: [sun], [w2]: [mon] });
    const out = await on(two, 'saveOffSchedule', { weekStart: week, rows: [{ name: m2, dates: [tue] }, { name: w1, dates: [wed] }] });
    expect(out.problems).toEqual([{ name: w1, problem: 'مش متسجل في الفرع ده', block: false }]); // the other branch's people aren't in this table
    expect(JSON.stringify(out.noOff)).not.toContain(ONE);
    expect(await days()).toEqual({ [w1]: [sun], [m2]: [tue] });
    // with every branch on screen: only the branches of the people in the table
    await boss.call('saveOffSchedule', { weekStart: week, rows: [{ name: w1, dates: [wed] }] });
    expect(await days()).toEqual({ [w1]: [wed], [m2]: [tue] });
    const notes = Object.fromEntries((await all('offScheduleUploads')).map((d) => [d.id, d.get('employees')]));
    expect(notes).toEqual({ [week]: 1, [branchDocId(week, two)]: 1 });
    // the bar manager uploads for the bar of his own branch
    await who.barhead2.call('saveOffSchedule', { weekStart: week, rows: [{ name: `بارمان ${TWO}`, dates: [mon] }] });
    expect(await errCode(who.barhead2.call('saveOffSchedule', { weekStart: week, rows: [{ name: `بارمان ${ONE}`, dates: [mon] }] }))).toBe('functions/failed-precondition');
    expect(await days()).toEqual({ [w1]: [wed], [m2]: [tue], [`بارمان ${TWO}`]: [mon] });
    const bar = async (branch?: string) => (await boss.call<{ sections: { section: string; off: unknown }[] }>('sectionUploadInfo', { weekStart: week, ...(branch ? { _vb: branch } : {}) })).sections.find((x) => x.section === 'bar')!.off;
    expect(await bar(two)).toMatchObject({ byName: `مدير بار ${TWO}`, employees: 1 });
  }, 60000);

  it('so does the advances sheet, and «مفيش سلف» is said for one branch', async () => {
    const amounts = async () => Object.fromEntries((await boss.call<{ rows: { name: string; amount: number }[] }>('listAdvances')).rows.map((x) => [x.name, x.amount]));
    expect(await amounts()).toEqual({ [`ويتر ${ONE}`]: 300, [`ويتر ${TWO}`]: 500 });
    await on(two, 'saveAdvances', { rows: [{ employeeId: id.mate2, amount: 200 }, { employeeId: id.mate1, amount: 900 }] });
    expect(await amounts()).toEqual({ [`ويتر ${ONE}`]: 300, [`ويتر زميل ${TWO}`]: 200 });
    await boss.call('saveAdvances', { rows: [{ employeeId: id.captain1, amount: 150 }] });
    expect(await amounts()).toEqual({ [`كابتن ${ONE}`]: 150, [`ويتر زميل ${TWO}`]: 200 });
    expect((await at(`advancesUploads/${month}`).get()).data()).toMatchObject({ rows: 1, total: 150 });
    expect((await at(`advancesUploads/${branchDocId(month, two)}`).get()).data()).toMatchObject({ rows: 1, total: 200, branchId: two });
    expect(await errCode(on(two, 'markNoAdvances'))).toBe('functions/failed-precondition');
    await at(`advancesUploads/${month}`).delete();
    await on(MAIN, 'markNoAdvances');
    const none = async (branch?: string) => (await boss.call<{ none: boolean }>('listAdvances', branch ? { _vb: branch } : {})).none;
    expect([await none(MAIN), await none(two), await none()]).toEqual([true, false, false]);
  }, 60000);

  it('an attendance file is about one branch: its people, its missing names, its own upload note', async () => {
    const row = (line: number, name: string, time = '08:05') => ({ line, code: '', name, time, status: 'normal', note: '' });
    const rows = [row(2, `ويتر ${TWO}`), row(3, `ويتر ${ONE}`)];
    const out = await on(two, 'uploadDailyAttendance', { date: today, rows, fileName: 'two.xlsx' });
    expect(out.saved).toBe(1);
    expect(out.rows[1].problem).toBe('مش متسجل في الفرع ده');
    expect(out.missing.length).toBeGreaterThan(0);
    expect(JSON.stringify(out.missing)).not.toContain(ONE);
    expect((await all('attendanceUploads')).map((d) => [d.id, d.get('saved')])).toEqual([[branchDocId(today, two), 1]]);
    await boss.call('uploadDailyAttendance', { date: today, rows, fileName: 'all.xlsx' });
    expect(Object.fromEntries((await all('attendanceUploads')).map((d) => [d.id, d.get('saved')]))).toEqual({ [today]: 1, [branchDocId(today, two)]: 1 });
    // a supervisor's file: his own branch, whatever is in it
    const his = await who.sup2.call('uploadDailyAttendance', { date: today, rows, dryRun: true });
    expect(his.rows.map((x: { problem: string | null }) => x.problem)).toEqual([null, 'مش متسجل في الفرع ده']);
  }, 60000);

  it('each branch has its own shift times', async () => {
    const shift = (start: string, extra: object = {}) => ({ shift: { id: 'morning', nameAr: 'الشيفت الصباحي', start, end: '20:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 0, overtimeAfterMinutes: 15, ...extra } });
    await boss.call('upsertShift', { ...shift('09:00'), _cb: MAIN });
    await boss.call('upsertShift', { ...shift('12:00'), _cb: two });
    const extra = await boss.call<{ id: string }>('upsertShift', { ...shift('15:00', { id: undefined, nameAr: 'شيفت العصر' }), _cb: two });
    expect(await errCode(boss.call('upsertShift', { ...shift('16:00', { id: extra.id }), _cb: MAIN }))).toBe('functions/permission-denied');
    const guest = await login('view.guest@example.com', 'موظف جديد');
    const times = async (branch: string) => (await guest.call<{ shifts: { id: string; start: string }[] }>('lookupJoinCode', { code: codes[branch] })).shifts.map((s) => `${s.id === extra.id ? 'extra' : s.id} ${s.start}`);
    expect(await times(MAIN)).toEqual(['morning 09:00']);
    expect(await times(two)).toEqual(['morning 12:00', 'extra 15:00']);
    // 12:05 is three hours late in the main branch and on time in the other
    const late = await boss.call('uploadDailyAttendance', { date: today, dryRun: true, rows: [`ويتر ${ONE}`, `ويتر ${TWO}`].map((name, i) => ({ line: i + 2, code: '', name, time: '12:05', status: 'normal', note: '' })) });
    expect(late.rows.map((x: { lateMinutes: number }) => x.lateMinutes)).toEqual([185, 0]);
  }, 60000);

  it('a surprise inspection counts for the section of its own branch', async () => {
    const scores = { clean: 3, storage: 3, safety: 3, rules: 3, ready: 3 };
    const { id: ins, percent, updated } = await on(two, 'saveInspection', { section: 'bar', scores, issues: 'التلاجة محتاجة ترتيب' });
    expect(percent).toBe(50);
    expect(updated).toBeGreaterThan(0);
    const bar = async (branch?: string) => (await boss.call<{ sections: { id: string; inspections: { id: string; branchId: string }[] }[] }>('sectionsOverview', branch ? { _vb: branch } : {})).sections.find((x) => x.id === 'bar')!.inspections.map((x) => [x.id, x.branchId]);
    expect([await bar(MAIN), await bar(two), await bar()]).toEqual([[], [[ins, two]], [[ins, two]]]);
    await boss.call('computeMonthlyKpi', { month });
    const part = async (eid: string) => ((await at(`monthlyKPI/${eid}_${month}`).get()).get('result.components') as { key: string; rawPercent: number | null }[]).find((x) => /inspection/i.test(x.key))?.rawPercent ?? null;
    expect([await part(id.bar1), await part(id.bar2)]).toEqual([null, 50]);
    const told = (await all('notifications')).filter((d) => String(d.get('titleAr')).startsWith('تشييك مفاجئ')).map((d) => d.get('uid'));
    expect(told).toContain(who.barhead2.auth.currentUser!.uid);
    expect(told).not.toContain(who.barhead1.auth.currentUser!.uid);
    expect(await errCode(on(two, 'saveInspection', { section: 'feteer', scores, issues: 'x' }))).toBe('functions/failed-precondition'); // nobody works there
  }, 60000);

  it('operations numbers, reminders, payslips and boards are kept per branch', async () => {
    await on(MAIN, 'saveOpsMetrics', { month, orders: 300, orderErrors: 3, complaints: 1 });
    await on(two, 'saveOpsMetrics', { month, orders: 100, orderErrors: 5, complaints: 2 });
    const ops = async (branch?: string) => { const x = (await boss.call<{ rows: Record<string, number>[] }>('getImpact', branch ? { _vb: branch } : {})).rows.at(-1)!; return [x.orders, x.orderErrors, x.complaints]; };
    expect([await ops(MAIN), await ops(two), await ops()]).toEqual([[300, 3, 1], [100, 5, 2], [400, 8, 3]]);

    expect((await on(two, 'remindUntrained')).reminded).toBeGreaterThan(0);
    expect(await errCode(on(two, 'remindUntrained'))).toBe('functions/resource-exhausted');
    const rest = await boss.call('remindUntrained'); // every branch: the one reminded already isn't reminded again
    const untold = (await all('employees')).filter((d) => d.get('status') === 'active' && d.get('branchId') === MAIN && !['gm', 'manager'].includes(d.get('accessRole')));
    expect(rest.reminded).toBeLessThanOrEqual(untold.length);
    expect(await errCode(on(MAIN, 'remindUntrained'))).toBe('functions/resource-exhausted');

    const slip = { month, columns: [{ label: 'المرتب', kind: 'base' }, { label: 'الصافي', kind: 'net' }], rows: [{ name: `ويتر ${TWO}`, code: '', job: '', values: [5000, 4800] }] };
    const paid = await on(two, 'uploadPayslips', { ...slip, fileName: 'two.xlsx' });
    expect(paid.saved).toBe(1);
    expect(JSON.stringify([paid.missing, paid.employees])).not.toContain(ONE);
    const before = async (branch?: string) => (await boss.call('uploadPayslips', { ...slip, dryRun: true, ...(branch ? { _vb: branch } : {}) })).previous?.count ?? 0;
    expect([await before(MAIN), await before(two), await before()]).toEqual([0, 1, 1]);

    await boss.call('refreshLeaderboardNow');
    const board = (await at(`leaderboard/${month}`).get()).get('rows') as { name: string; branchId: string }[];
    expect(new Set(board.map((x) => x.branchId))).toEqual(new Set([MAIN, two]));
    expect(board.every((x) => (x.branchId === two) === x.name.includes(TWO) || !/القلعة|الهرم/.test(x.name))).toBe(true);
    expect(Object.keys((await at(`leaderboard/week_${cupWeek(today)}`).get()).get('branches')).sort()).toEqual([MAIN, two].sort());
  }, 90000);

  it('the log and the assistant\'s drafts belong to the branch they were made on', async () => {
    const draft = (branch: string) => boss.call<{ id: string }>('saveAiDraft', { kind: 'material', titleAr: 'مسودة', content: 'نص', _cb: branch });
    const [one, second] = [(await draft(MAIN)).id, (await draft(two)).id];
    expect([(await at(`aiDrafts/${one}`).get()).get('branchId'), (await at(`aiDrafts/${second}`).get()).get('branchId')]).toEqual([MAIN, two]);
    expect(await errCode(who.mgr.call('reviewAiDraft', { id: one, approve: true }))).toBe('functions/permission-denied');
    expect(await errCode(who.mgr.call('reviewAiDraft', { id: second, approve: true }))).toBe('ok');
    const log = (await all('auditLogs')).filter((d) => d.get('action') === 'ops.save').map((d) => d.get('branchId')).sort();
    expect(log).toEqual([MAIN, two].sort());
    // an entry about a person is his branch's, even when it was done with every branch on screen
    const about = (await all('auditLogs')).filter((d) => d.get('action') === 'pay.penalty').map((d) => [d.get('details.employeeId'), d.get('branchId')]);
    expect(Object.fromEntries(about)).toEqual({ [id.waiter1]: MAIN, [id.waiter2]: two });
  }, 60000);

  it('a section manager corrects a wrong job in his section: no certificate, no power job, same salary', async () => {
    const floor = await login('view.floorhead@example.com', 'مدير صالة');
    id.floorhead = (await boss.call<{ id: string }>('createEmployee', { fullName: 'مدير صالة الأول', positionId: 'captain', branchId: MAIN, shiftId: 'morning', email: 'view.floorhead@example.com', invite: true })).id;
    await floor.call('syncAccount'); await floor.auth.currentUser!.getIdToken(true);
    await boss.call('setSectionManager', { employeeId: id.floorhead, section: 'floor' });
    await boss.call('updateSettings', { key: 'pay', value: { enabled: true, rates: { waiter: { base: 5000, kpiBonus: 500 }, captain: { base: 7000, kpiBonus: 700 } } } });
    const emp = async (k: string) => (await at(`employees/${id[k]}`).get()).data()!;
    const fix = (c: Client, k: string, positionId: string) => errCode(c.call('correctPosition', { employeeId: id[k], positionId, note: 'اتسجل غلط' }));
    const rate = async (k: string) => (await at('systemSettings/pay').get()).get(`employeeRates.${id[k]}`);

    const board = await floor.call<any>('sectionBoard');
    expect(board.jobs.map((j: any) => j.id)).toEqual(expect.arrayContaining(['captain', 'waiter', 'busser', 'host', 'steward']));
    for (const p of ['control', 'supervisor', 'branch_manager', 'bartender']) expect(board.jobs.map((j: any) => j.id)).not.toContain(p);
    expect(board.members.find((m: any) => m.id === id.captain1).canFixJob).toBe(true);
    expect(board.members.find((m: any) => m.id === id.control1).canFixJob).toBe(false);

    // written captain, really a waiter
    expect(await fix(floor, 'captain1', 'waiter')).toBe('ok');
    expect(await emp('captain1')).toMatchObject({ positionId: 'waiter', department: 'floor', family: 'waiter' });
    expect(await rate('captain1')).toMatchObject({ base: 7000, kpiBonus: 700 });
    // and upwards: still a correction, so no promotion certificate
    expect(await fix(floor, 'mate1', 'captain')).toBe('ok');
    expect(await rate('mate1')).toMatchObject({ base: 5000, kpiBonus: 500 });
    expect((await all('promotionCerts')).filter((d) => d.get('employeeId') === id.mate1)).toHaveLength(0);
    const told = (await all('notifications')).filter((d) => String(d.get('titleAr')).startsWith('تصحيح وظيفة'));
    expect(told.some((d) => d.get('uid') === boss.auth.currentUser!.uid)).toBe(true);
    expect(told.some((d) => d.get('uid') === who.mgr.auth.currentUser!.uid)).toBe(false); // the other branch's manager

    // a steward placed in the section stays in it
    await boss.call('setEmployeeSection', { employeeId: id.mate1, section: 'floor' });
    expect(await fix(floor, 'mate1', 'steward')).toBe('ok');
    expect(await emp('mate1')).toMatchObject({ positionId: 'steward', section: 'floor' });

    // what he can't do
    for (const [k, to, code] of [
      ['mate1', 'control', 'invalid-argument'], ['mate1', 'supervisor', 'invalid-argument'], ['mate1', 'bartender', 'invalid-argument'], ['mate1', 'steward', 'failed-precondition'],
      ['control1', 'waiter', 'permission-denied'], ['sup1', 'waiter', 'permission-denied'], ['floorhead', 'waiter', 'permission-denied'], ['bar1', 'barista', 'permission-denied'], ['mate2', 'captain', 'permission-denied'],
    ] as const) expect([k, to, await fix(floor, k, to)]).toEqual([k, to, `functions/${code}`]);
    expect(await fix(who.waiter1, 'mate1', 'waiter')).toBe('functions/permission-denied');
    expect(await fix(who.barhead2, 'bar1', 'barista')).toBe('functions/permission-denied');
  }, 90000);
});
