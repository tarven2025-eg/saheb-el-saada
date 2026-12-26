/**
 * End-to-end backend tests against the Firebase Emulator Suite
 * (Auth + Firestore + Functions). Run with: npm run test:integration
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { doc, getDoc, getDocs, collection, query, where } from 'firebase/firestore';
import { createHmac } from 'node:crypto';
import { localDate, monthKey } from '../../shared/dates';
import { PROJECT, login, errCode, type Client } from './client';

const today = localDate();
const month = monthKey(today);
let gm: Client, cap: Client, waiter: Client, outsider: Client;
let capId = '', waiterId = '';
let RID = '', JOIN = '';

/** The sign-up details every new restaurant has to give. */
const SIGNUP = { ownerRole: 'owner', venueType: 'restaurant', staffCount: '10_30', branches: '1', whatsapp: true, agreedToPolicies: true };

describe('backend end-to-end (emulators)', () => {
  beforeAll(async () => {
    gm = await login('owner.test@gmail.com', 'المدير العام');
  }, 60000);

  it('a new Google account starts in onboarding and creates its restaurant (14-day trial)', async () => {
    expect((await gm.call<any>('syncAccount')).status).toBe('onboarding');
    // Name and phone alone are not enough: who he is, the place, its size, and agreeing to the policies.
    expect(await errCode(gm.call('createRestaurant', { name: 'مطعم تجربة', managerName: 'المدير العام', phone: '01001234567', city: 'القاهرة', address: 'شارع التحرير، الدقي' }))).toContain('invalid-argument');
    expect(await errCode(gm.call('createRestaurant', { name: 'مطعم تجربة', managerName: 'المدير العام', phone: '01001234567', city: 'القاهرة', address: 'شارع التحرير، الدقي', ...SIGNUP, agreedToPolicies: false }))).toContain('invalid-argument');
    const r = await gm.call<{ rid: string; joinCode: string }>('createRestaurant', { name: 'مطعم تجربة', managerName: 'المدير العام', phone: '01001234567', city: 'القاهرة', address: 'شارع التحرير، الدقي' , ...SIGNUP });
    RID = r.rid; JOIN = r.joinCode;
    expect(JOIN).toMatch(/^[A-Z0-9]{6}$/);
    await gm.auth.currentUser!.getIdToken(true);
    const tok = await gm.auth.currentUser!.getIdTokenResult();
    expect(tok.claims.role).toBe('gm');
    expect(tok.claims.rid).toBe(RID);
    const rest = await getDoc(doc(gm.db, 'restaurants', RID));
    expect(rest.get('plan.status')).toBe('trial');
    expect(rest.get('signup.ownerRole')).toBe('owner');
    expect(rest.get('signup.staffCount')).toBe('10_30');
    expect((await gm.call<any>('syncAccount')).status).toBe('active');
    expect(await errCode(gm.call('createRestaurant', { name: 'تاني', managerName: 'مدير', phone: '01001234567', city: 'القاهرة', address: 'شارع التحرير، الدقي' , ...SIGNUP }))).toContain('already-exists');
  }, 60000);

  it('keeps unknown users pending; joining needs a real employee code; code + name link at once', async () => {
    outsider = await login('new.person@gmail.com', 'شخص جديد');
    const tok = await outsider.auth.currentUser!.getIdTokenResult();
    expect(tok.claims.role).toBeUndefined();
    expect(await errCode(outsider.call('createEmployee', { fullName: 'x', positionId: 'waiter', accessRole: 'gm' }))).toContain('permission-denied');
    await gm.call('importEmployees', { rows: [{ code: '0501', name: 'شخص جديد محمد', position: 'مساعد ويتر' }] });
    expect(await errCode(outsider.call('requestAccess', { restaurantCode: JOIN, employeeCode: '999', fullName: 'شخص جديد', phone: '01001234567', shiftId: 'morning' }))).toContain('not-found');
    expect(await errCode(outsider.call('requestAccess', { restaurantCode: JOIN, employeeCode: 'E-0001', fullName: 'المدير العام', phone: '01001234567', shiftId: 'morning' }))).toContain('already-exists');
    // Phone and shift are required.
    expect(await errCode(outsider.call('requestAccess', { restaurantCode: JOIN, employeeCode: '501', fullName: 'شخص جديد' }))).toContain('invalid-argument');
    expect(await errCode(outsider.call('requestAccess', { restaurantCode: JOIN, employeeCode: '501', fullName: 'شخص جديد', phone: '01001234567' }))).toContain('invalid-argument');
    // Somebody else's code with a different name: refused at once.
    expect(await errCode(outsider.call('requestAccess', { restaurantCode: JOIN, employeeCode: '501', fullName: 'حد تاني خالص', phone: '01001234567', shiftId: 'morning' }))).toContain('permission-denied');
    expect((await outsider.auth.currentUser!.getIdTokenResult()).claims.role).toBeUndefined();
    // Code + matching name: linked at once, no manager needed (Arabic digits work too).
    const r = await outsider.call<any>('requestAccess', { restaurantCode: JOIN, employeeCode: '٥٠١', fullName: 'شخص جديد', phone: '01001234567', shiftId: 'morning' });
    expect(r.match).toBe('ok');
    expect(r.linked).toBe(true);
    expect(r.matchedName).toBe('شخص جديد محمد');
    const linkedRec = (await getDocs(query(collection(gm.db, `restaurants/${RID}/employees`), where('employeeCode', '==', '0501')))).docs[0];
    expect(linkedRec.get('phone')).toBe('01001234567');
    expect(linkedRec.get('shiftId')).toBe('morning');
    await outsider.auth.currentUser!.getIdToken(true);
    expect((await outsider.auth.currentUser!.getIdTokenResult()).claims.role).toBe('staff');
  });

  it('creates employees with invitations and links accounts on sign-in', async () => {
    const c = await gm.call<{ id: string }>('createEmployee', { fullName: 'كابتن تجريبي', email: 'captain.demo@gmail.com', positionId: 'captain', accessRole: 'supervisor', invite: true });
    capId = c.id;
    const w = await gm.call<{ id: string }>('createEmployee', { fullName: 'ويتر تجريبي', email: 'waiter.demo@gmail.com', positionId: 'waiter', accessRole: 'staff', supervisorId: capId, invite: true, deviceUserId: '7' });
    waiterId = w.id;
    cap = await login('captain.demo@gmail.com', 'كابتن');
    waiter = await login('waiter.demo@gmail.com', 'ويتر');
    expect((await cap.auth.currentUser!.getIdTokenResult()).claims.role).toBe('supervisor');
    const wt = await waiter.auth.currentUser!.getIdTokenResult();
    expect(wt.claims.role).toBe('staff');
    expect(wt.claims.eid).toBe(waiterId);
  }, 60000);

  it('the branch manager changes anyone\'s job (another manager: the job only); a plain manager cannot touch managers', async () => {
    const bm = await gm.call<{ id: string }>('createEmployee', { fullName: 'مدير فرع تجريبي', email: 'branch.mgr@gmail.com', positionId: 'branch_manager', accessRole: 'manager', invite: true });
    const other = await gm.call<{ id: string }>('createEmployee', { fullName: 'مدير مساعد تجريبي', email: 'asst.mgr@gmail.com', positionId: 'assistant_manager', accessRole: 'manager', invite: true });
    const bmc = await login('branch.mgr@gmail.com', 'مدير فرع');
    const asst = await login('asst.mgr@gmail.com', 'مدير مساعد');
    expect(await errCode(bmc.call('updateEmployee', { id: waiterId, patch: { positionId: 'captain' } }))).toBe('ok');
    expect(await errCode(bmc.call('updateEmployee', { id: other.id, patch: { positionId: 'restaurant_manager' } }))).toBe('ok');
    expect(await errCode(bmc.call('updateEmployee', { id: other.id, patch: { phone: '01009999999' } }))).toContain('permission-denied');
    expect(await errCode(asst.call('updateEmployee', { id: bm.id, patch: { positionId: 'waiter' } }))).toContain('permission-denied');
    expect(await errCode(bmc.call('updateEmployee', { id: 'E-gm-does-not-matter', patch: { positionId: 'waiter' } }))).not.toBe('ok');
    await gm.call('updateEmployee', { id: waiterId, patch: { positionId: 'waiter' } });
  }, 60000);

  it('enforces role limits on privileged operations', async () => {
    expect(await errCode(waiter.call('createEmployee', { fullName: 'x', positionId: 'waiter', accessRole: 'staff' }))).toContain('permission-denied');
    expect(await errCode(cap.call('updateSettings', { key: 'billing', value: {} }))).toContain('permission-denied');
    expect(await errCode(waiter.call('setEmployeeStatus', { id: capId, status: 'suspended', reason: 'x' }))).toContain('permission-denied');
  });

  it('only management sends team messages; a supervisor only uploads attendance', async () => {
    expect(await errCode(waiter.call('sendTeamMessage', { employeeIds: [capId], titleAr: 'x', bodyAr: 'y' }))).toContain('permission-denied');
    expect(await errCode(cap.call('sendTeamMessage', { employeeIds: [waiterId], titleAr: 'x', bodyAr: 'y' }))).toContain('permission-denied');
    expect((await gm.call<any>('sendTeamMessage', { employeeIds: [waiterId], titleAr: 'شغل عالي', bodyAr: 'كمل كده' })).sent).toBe(1);
    const n = await getDocs(query(collection(waiter.db, `restaurants/${RID}/` + 'notifications'), where('uid', '==', waiter.auth.currentUser!.uid), where('titleAr', '==', 'شغل عالي')));
    expect(n.size).toBe(1);
  });

  it('refuses the assistant without an API key instead of guessing; staff never reach the paid assistant', async () => {
    expect(await errCode(gm.call('aiAssistant', { messages: [{ role: 'user', content: 'وزّع الموظفين' }] }))).toContain('failed-precondition');
    expect(await errCode(waiter.call('aiAssistant', { messages: [{ role: 'user', content: 'سعر أم علي' }] }))).toContain('permission-denied');
  });

  it('a claimed code cannot be taken by someone else; a wrong link can be undone', async () => {
    // Someone else types the same code after it was claimed: refused, never linked.
    const impostor = await login('someone.else@gmail.com', 'شخص جديد');
    expect(await errCode(impostor.call('requestAccess', { restaurantCode: JOIN, employeeCode: '501', fullName: 'شخص جديد محمد', phone: '01001234567', shiftId: 'morning' }))).toContain('already-exists');
    const reqs = await getDocs(query(collection(gm.db, `restaurants/${RID}/` + 'accessRequests'), where('email', '==', 'new.person@gmail.com')));
    expect(reqs.docs[0].get('status')).toBe('approved');
    const linkId = reqs.docs[0].get('matchedEmployeeId');
    await outsider.call('syncAccount');
    const t = await outsider.auth.currentUser!.getIdTokenResult();
    expect(t.claims.eid).toBe(linkId);
    expect((await getDoc(doc(gm.db, `restaurants/${RID}/` + 'employees', linkId))).get('employeeCode')).toBe('0501');
    // A wrong link can be undone: the account loses access, the record stays and can be claimed again.
    expect(await errCode(cap.call('unlinkAccount', { id: linkId, reason: 'غلط' }))).toContain('permission-denied');
    await gm.call('unlinkAccount', { id: linkId, reason: 'اتربط بحساب غلط' });
    const after = await getDoc(doc(gm.db, `restaurants/${RID}/` + 'employees', linkId));
    expect(after.get('uid')).toBeNull();
    expect(after.get('status')).toBe('unlinked');
    expect(after.get('employeeCode')).toBe('0501');
    expect((await outsider.call<any>('syncAccount')).status).toBe('onboarding');
    expect((await outsider.call<any>('requestAccess', { restaurantCode: JOIN, employeeCode: '501', fullName: 'شخص جديد محمد', phone: '01001234567', shiftId: 'morning' })).linked).toBe(true);
    // a later sign-in finds the linked record by the Google account alone
    expect((await outsider.call<any>('syncAccount')).eid).toBe(linkId);
  });

  it('runs a server-graded official exam without exposing answers', async () => {
    await gm.call('generateQuestionDrafts', { source: 'academy' });
    const tpl = await gm.call<{ id: string }>('upsertExamTemplate', { template: { titleAr: 'اختبار سلامة الغذاء', kind: 'monthly', mode: 'official', pools: [{ competency: 'haccp', count: 5 }], durationSeconds: 600, passingPercent: 60, maxAttempts: 1, oralFollowUps: 1 } });
    const drafts = await getDocs(query(collection(gm.db, `restaurants/${RID}/` + 'questionBank'), where('competency', '==', 'haccp')));
    await gm.call('setQuestionStatus', { ids: drafts.docs.map((d) => d.id), status: 'draft' }); // a new restaurant starts with them approved
    expect(await errCode(waiter.call('startExam', { templateId: tpl.id }))).toContain('failed-precondition'); // drafts are not usable
    await gm.call('setQuestionStatus', { ids: drafts.docs.map((d) => d.id), status: 'approved' });
    const { sessionId } = await waiter.call<{ sessionId: string }>('startExam', { templateId: tpl.id });
    const s = await getDoc(doc(waiter.db, `restaurants/${RID}/` + 'examSessions', sessionId));
    const qs = s.get('questions') as any[];
    expect(qs.length).toBe(5);
    expect(JSON.stringify(qs)).not.toContain('"correct"');
    expect(JSON.stringify(qs)).not.toContain('explanation');
    expect(await errCode(getDoc(doc(waiter.db, `restaurants/${RID}/` + 'examKeys', sessionId)))).toContain('permission-denied');
    const answers = Object.fromEntries(qs.map((q) => [q.qid, q.type === 'tf' ? true : 0]));
    const res = await waiter.call<{ percent: number }>('submitExam', { sessionId, answers });
    expect(res.percent).toBeGreaterThanOrEqual(0);
    const graded = await getDoc(doc(waiter.db, `restaurants/${RID}/` + 'examSessions', sessionId));
    expect(graded.get('status')).toBe('graded');
    expect(graded.get('review').length).toBe(5);
    expect(graded.get('oralFollowUps').length).toBe(1);
    expect(await errCode(waiter.call('startExam', { templateId: tpl.id }))).toContain('resource-exhausted');
  }, 60000);

  it('records evidence-based practical assessments (management only)', async () => {
    const ratings = ['guest_greeting', 'menu_knowledge', 'order_accuracy', 'service_sequence', 'complaint_handling', 'communication', 'teamwork', 'appearance_hygiene'].map((id) => ({ competencyId: id, rating: id === 'order_accuracy' ? 2 : 4 }));
    expect(await errCode(cap.call('submitPracticalAssessment', { employeeId: waiterId, templateId: 'waiter', type: 'observation', date: today, shift: 'x', ratings, observedSkill: 'x', specificBehavior: 'x' }))).toContain('permission-denied');
    const r = await gm.call<{ percent: number; proposedPlans: number }>('submitPracticalAssessment', { employeeId: waiterId, templateId: 'waiter', type: 'observation', date: today, shift: 'مسائي', ratings, observedSkill: 'خدمة طاولة 5', specificBehavior: 'نسي سؤال الضيف عن صوص صدور الدجاج' });
    expect(r.percent).toBeCloseTo(74.4, 0);
    expect(r.proposedPlans).toBe(1);
    expect(await errCode(gm.call('submitPracticalAssessment', { employeeId: waiterId, templateId: 'waiter', type: 'observation', date: today, shift: 'x', ratings, observedSkill: 'x', specificBehavior: '' }))).toContain('invalid-argument');
    const gmEid = (await gm.auth.currentUser!.getIdTokenResult()).claims.eid as string;
    expect(await errCode(gm.call('submitPracticalAssessment', { employeeId: gmEid, templateId: 'waiter', type: 'observation', date: today, shift: 'x', ratings, observedSkill: 'x', specificBehavior: 'x' }))).toContain('permission-denied');
    const plans = await getDocs(query(collection(waiter.db, `restaurants/${RID}/` + 'developmentPlans'), where('employeeId', '==', waiterId)));
    expect(plans.docs[0].get('status')).toBe('proposed');
  });

  it('takes the daily attendance sheet: preview, save, late/permission rules and scope', async () => {
    const { id: shiftId } = await gm.call<{ id: string }>('upsertShift', { shift: { nameAr: 'صباحي', start: '09:00', end: '17:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 30, overtimeAfterMinutes: 15 } });
    await gm.call('updateEmployee', { id: waiterId, patch: { shiftId } });
    const code = (await getDoc(doc(gm.db, `restaurants/${RID}/` + 'employees', waiterId))).get('employeeCode');
    const rows = [{ line: 2, code, name: '', time: '09:25', status: 'normal', note: '' }, { line: 3, code: 'NOPE-1', name: 'مش موجود', time: '09:00', status: 'normal', note: '' }];
    const p = await cap.call<any>('uploadDailyAttendance', { date: today, rows, dryRun: true });
    expect(p.saved).toBe(0);
    expect(p.rows[0]).toMatchObject({ employeeId: waiterId, lateMinutes: 25, excused: false });
    expect(p.rows[1].problem).toBeTruthy();
    expect((await getDoc(doc(gm.db, `restaurants/${RID}/` + 'attendanceDays', `${waiterId}_${today}`))).exists()).toBe(false);
    const s = await cap.call<any>('uploadDailyAttendance', { date: today, rows, fileName: 'today.xlsx' });
    expect(s.saved).toBe(1);
    let day = await getDoc(doc(waiter.db, `restaurants/${RID}/` + 'attendanceDays', `${waiterId}_${today}`));
    expect(day.get('lateMinutes')).toBe(25);
    expect(day.get('excused')).toBe(false);
    expect(day.get('source')).toBe('daily_sheet');
    // Permission told verbally → the supervisor marks it; no deduction.
    await cap.call('editAttendanceDay', { employeeId: waiterId, date: today, time: '09:25', status: 'permission', note: 'دكتور' });
    day = await getDoc(doc(waiter.db, `restaurants/${RID}/` + 'attendanceDays', `${waiterId}_${today}`));
    expect(day.get('excused')).toBe(true);
    expect(await errCode(waiter.call('uploadDailyAttendance', { date: today, rows }))).toContain('permission-denied');
    expect(await errCode(cap.call('uploadDailyAttendance', { date: '2999-01-01', rows }))).toContain('invalid-argument');
    expect(await errCode(waiter.call('attendanceTemplate', {}))).toContain('permission-denied');
    expect((await cap.call<any>('attendanceTemplate', {})).employees.some((e: any) => e.code === code)).toBe(true);
  }, 60000);

  it('daily training: one question at a time, graded on the server, counted once a day', async () => {
    const peek = await waiter.call<any>('getDailyDrill', { peek: true });
    expect(peek.status).toBe('not_started');
    let v = await waiter.call<any>('getDailyDrill', {});
    expect(v.total).toBe(5);
    expect(v.question.prompt).toBeTruthy();
    expect(v.question).not.toHaveProperty('correct'); // the answer key never reaches the phone
    expect(v.question).not.toHaveProperty('explanation');
    expect(await errCode(cap.call('answerDailyQuestion', { drillId: v.drillId, index: 0, answer: 0 }))).toContain('permission-denied');
    for (let i = 0; i < 5; i++) {
      const a = await waiter.call<any>('answerDailyQuestion', { drillId: v.drillId, index: i, answer: v.question.type === 'tf' ? true : 0 });
      expect(typeof a.correct).toBe('boolean');
      if (i === 0) expect(await errCode(waiter.call('answerDailyQuestion', { drillId: v.drillId, index: 0, answer: 0 }))).toContain('failed-precondition');
      if (!a.done) v = await waiter.call<any>('getDailyDrill', {});
      else expect(i).toBe(4);
    }
    const again = await waiter.call<any>('getDailyDrill', {});
    expect(again.status).toBe('done');
    const stats = await getDoc(doc(waiter.db, `restaurants/${RID}/` + 'dailyStats', `${waiterId}_${month}`));
    expect(stats.get('days')).toBe(1);
    expect(stats.get('total')).toBe(5);
    expect((await getDoc(doc(waiter.db, `restaurants/${RID}/` + 'dailyTotals', waiterId))).get('days')).toBe(1);
  }, 60000);

  it('imports employees from a sheet without duplicating codes', async () => {
    const rows = [{ code: 'IMP-1', name: 'موظف مستورد', position: 'الكاشير' }, { code: 'IMP-1', name: 'تكرار' }];
    const dry = await gm.call<any>('importEmployees', { rows, dryRun: true });
    expect(dry.toAdd.length).toBe(1);
    expect(dry.skipped.length).toBe(1);
    expect(await errCode(cap.call('importEmployees', { rows }))).toContain('permission-denied');
    expect((await gm.call<any>('importEmployees', { rows })).added).toBe(1);
    expect((await gm.call<any>('importEmployees', { rows, dryRun: true })).toAdd.length).toBe(0);
  }, 60000);

  it('computes a transparent KPI, locks it, blocks edits, and allows audited GM reopen', async () => {
    await gm.call('updateSettings', { key: 'kpi', value: { practicalSource: 'assessments' } });
    await gm.call('computeMonthlyKpi', { month, employeeId: waiterId });
    const k = await getDoc(doc(waiter.db, `restaurants/${RID}/` + 'monthlyKPI', `${waiterId}_${month}`));
    const result = k.get('result');
    expect(result.total).toBeGreaterThan(0);
    expect(result.components.find((c: any) => c.key === 'practicalEvaluations').sources.length).toBe(1);
    expect(result.notesAr.join(' ')).toContain('توصية');
    await gm.call('lockMonthlyKpi', { month, employeeId: waiterId });
    expect(await errCode(gm.call('submitPracticalAssessment', { employeeId: waiterId, templateId: 'waiter', type: 'observation', date: today, shift: 'x', ratings: [{ competencyId: 'teamwork', rating: 5 }], observedSkill: 'x', specificBehavior: 'x' }))).toContain('failed-precondition');
    expect(await errCode(cap.call('reopenMonthlyKpi', { month, employeeId: waiterId, reason: 'x' }))).toContain('permission-denied');
    await gm.call('reopenMonthlyKpi', { month, employeeId: waiterId, reason: 'تصحيح خطأ إدخال' });
    const audits = await getDocs(query(collection(gm.db, `restaurants/${RID}/` + 'auditLogs'), where('action', '==', 'kpi.reopen')));
    expect(audits.size).toBe(1);
  }, 60000);

  it('protects other evaluators’ records and suspends accounts securely', async () => {
    const pa = await getDocs(query(collection(gm.db, `restaurants/${RID}/` + 'practicalAssessments'), where('employeeId', '==', waiterId)));
    // GM may amend via the audited workflow; the waiter may not
    expect(await errCode(waiter.call('amendPracticalAssessment', { id: pa.docs[0].id, action: 'void', reason: 'x' }))).toContain('permission-denied');
    await gm.call('amendPracticalAssessment', { id: pa.docs[0].id, action: 'amend', reason: 'خطأ في التقييم', notes: 'مراجعة' });
    const after = await getDoc(doc(gm.db, `restaurants/${RID}/` + 'practicalAssessments', pa.docs[0].id));
    expect(after.get('amendments').length).toBe(1);
    await gm.call('setEmployeeStatus', { id: waiterId, status: 'suspended', reason: 'اختبار' });
    const emp = await getDoc(doc(gm.db, `restaurants/${RID}/` + 'employees', waiterId));
    expect(emp.get('status')).toBe('suspended');
  });

  it('a manager can remove an employee; the account loses access and the code is free again', async () => {
    await gm.call('importEmployees', { rows: [{ code: '0888', name: 'موظف هيمشي', position: 'ويتر' }] });
    const leaver = await login('leaver@gmail.com', 'موظف هيمشي');
    expect((await leaver.call<any>('requestAccess', { restaurantCode: JOIN, employeeCode: '888', fullName: 'موظف هيمشي', phone: '01001234567', shiftId: 'morning' })).linked).toBe(true);
    const id = (await getDocs(query(collection(gm.db, `restaurants/${RID}/employees`), where('employeeCode', '==', '0888')))).docs[0].id;
    expect(await errCode(waiter.call('deleteEmployee', { id, reason: 'x' }))).toContain('permission-denied');
    expect(await errCode(gm.call('deleteEmployee', { id, reason: '' }))).toContain('invalid-argument');
    await gm.call('deleteEmployee', { id, reason: 'ساب الشغل' });
    expect((await getDoc(doc(gm.db, `restaurants/${RID}/employees`, id))).exists()).toBe(false);
    expect((await leaver.call<any>('syncAccount')).status).not.toBe('active');
    expect((await gm.call<any>('importEmployees', { rows: [{ code: '0888', name: 'موظف جديد مكانه', position: 'ويتر' }] })).added).toBe(1);
  }, 60000);

  it('another restaurant cannot see this one', async () => {
    const other = await login('other.owner@gmail.com', 'مدير تاني');
    await other.call('createRestaurant', { name: 'مطعم تاني', managerName: 'مدير تاني', phone: '01001234567', city: 'الجيزة', address: 'شارع الهرم، الجيزة' , ...SIGNUP });
    await other.auth.currentUser!.getIdToken(true);
    expect(await errCode(getDoc(doc(other.db, `restaurants/${RID}/employees`, waiterId)))).toContain('permission-denied');
    const list = await other.call<any>('syncAccount');
    expect(list.rid).not.toBe(RID);
    expect(await errCode(other.call('requestAccess', { restaurantCode: 'NOPE00', employeeCode: '1', fullName: 'حد بيخمن', phone: '01001234567', shiftId: 'morning' }))).not.toBe('ok');
  });

  it('joining: the restaurant code shows the restaurant name; wrong codes lock the account for a while', async () => {
    const guess = await login('guesser@gmail.com', 'حد بيخمن');
    const info = await guess.call<any>('lookupJoinCode', { code: JOIN });
    expect(info.restaurantName).toBe('مطعم تجربة');
    for (let i = 0; i < 6; i++) expect(await errCode(guess.call('lookupJoinCode', { code: `ZZZZ${i}9` }))).toContain('not-found');
    expect(await errCode(guess.call('lookupJoinCode', { code: JOIN }))).toContain('resource-exhausted');
    expect(await errCode(guess.call('requestAccess', { restaurantCode: JOIN, employeeCode: '1', fullName: 'حد بيخمن', phone: '01001234567', shiftId: 'morning' }))).toContain('resource-exhausted');
  }, 60000);

  it('a manager can replace a leaked code and require approval for every join', async () => {
    const { joinCode } = await gm.call<{ joinCode: string }>('rotateJoinCode', {});
    expect(joinCode).not.toBe(JOIN);
    const late = await login('late.joiner@gmail.com', 'متأخر جديد');
    expect(await errCode(late.call('lookupJoinCode', { code: JOIN }))).toContain('not-found');
    expect((await late.call<any>('lookupJoinCode', { code: joinCode })).restaurantName).toBe('مطعم تجربة');
    JOIN = joinCode;
    await gm.call('setJoinPolicy', { autoLink: false });
    await gm.call('importEmployees', { rows: [{ code: '0777', name: 'متأخر جديد', position: 'ويتر' }] });
    const r = await late.call<any>('requestAccess', { restaurantCode: JOIN, employeeCode: '777', fullName: 'متأخر جديد', phone: '01001234567', shiftId: 'morning' });
    expect(r.match).toBe('ok');
    expect(r.linked).toBeFalsy();
    expect((await late.call<any>('syncAccount')).status).toBe('pending');
    await gm.call('setJoinPolicy', { autoLink: true });
  }, 60000);

  it('platform owner console: only the owner; stop / reopen a restaurant; approve new sign-ups', async () => {
    expect(await errCode(gm.call('platformOverview'))).toContain('permission-denied');
    const owner = await login('tarven2025@gmail.com', 'صاحب المنصة');
    const ov = await owner.call<any>('platformOverview');
    expect(ov.restaurants.some((x: any) => x.id === RID)).toBe(true);
    expect((await owner.call<any>('platformRestaurant', { rid: RID })).name).toBe('مطعم تجربة');
    await owner.call('platformAction', { action: 'suspend', rid: RID });
    expect((await gm.call<any>('syncAccount')).status).toBe('blocked');
    await owner.call('platformAction', { action: 'activate', rid: RID });
    expect((await gm.call<any>('syncAccount')).status).toBe('active');
    await owner.call('platformAction', { action: 'extendTrial', rid: RID, days: 10 });
    await owner.call('platformAction', { action: 'grant', rid: RID, tier: 'pro', months: 2 });
    const d = await owner.call<any>('platformRestaurant', { rid: RID });
    expect(d.plan.tier).toBe('pro');
    expect(d.active).toBe(true);
    await owner.call('platformAction', { action: 'settings', requireApproval: true, trialDays: 21 });
    const fresh = await login('fresh.owner@gmail.com', 'مطعم جديد');
    const { rid } = await fresh.call<{ rid: string }>('createRestaurant', { name: 'مطعم مستني', managerName: 'مطعم جديد', phone: '01001234567', city: 'الإسكندرية', address: 'كورنيش البحر، سيدي جابر' , ...SIGNUP });
    await fresh.auth.currentUser!.getIdToken(true);
    expect((await fresh.call<any>('syncAccount')).status).toBe('review');
    await owner.call('platformAction', { action: 'approve', rid });
    expect((await fresh.call<any>('syncAccount')).status).toBe('active');
    const fd = await owner.call<any>('platformRestaurant', { rid });
    expect(Math.round((fd.plan.trialEndsAtMs - Date.now()) / 86400000)).toBe(21);
    await owner.call('platformAction', { action: 'settings', requireApproval: false, trialDays: 14 });
    expect((await owner.call<any>('platformOverview')).log.length).toBeGreaterThan(3);
    // Delete a restaurant: needs its exact name, hides it, blocks its people and its join code; restore brings it back.
    const fjoin = (await getDoc(doc(fresh.db, 'restaurants', rid))).get('joinCode');
    expect(await errCode(owner.call('platformAction', { action: 'delete', rid, confirmName: 'غلط' }))).toContain('invalid-argument');
    expect(await errCode(gm.call('platformAction', { action: 'delete', rid, confirmName: 'مطعم مستني' }))).toContain('permission-denied');
    await owner.call('platformAction', { action: 'delete', rid, confirmName: 'مطعم مستني' });
    const ov2 = await owner.call<any>('platformOverview');
    expect(ov2.restaurants.some((x: any) => x.id === rid)).toBe(false);
    expect(ov2.deleted.some((x: any) => x.id === rid)).toBe(true);
    expect((await fresh.call<any>('syncAccount')).status).toBe('blocked');
    if (fjoin) { const j = await login('joiner.deleted@gmail.com', 'حد'); expect(await errCode(j.call('lookupJoinCode', { code: fjoin }))).toContain('not-found'); }
    await owner.call('platformAction', { action: 'restore', rid });
    expect((await fresh.call<any>('syncAccount')).status).toBe('active');
  }, 120000);

  it('owner controls: theme, feature switches, announcement, prices, per-restaurant switches, read-only peek', async () => {
    const owner = await login('tarven2025@gmail.com', 'صاحب المنصة');
    // only the owner
    expect(await errCode(gm.call('platformAction', { action: 'config', part: 'theme', value: null }))).toContain('permission-denied');
    expect(await errCode(gm.call('platformPeek', { rid: RID }))).toContain('permission-denied');
    // bad input is refused
    expect(await errCode(owner.call('platformAction', { action: 'config', part: 'theme', value: { primary: 'red' } }))).toContain('invalid-argument');
    expect(await errCode(owner.call('platformAction', { action: 'config', part: 'nope', value: 1 }))).toContain('invalid-argument');
    // theme + announcement + features + prices are saved to the public doc everyone can read
    const theme = { primary: '#1f3f78', accent: '#e8833a', canvas: '#f3f6fa', surface: '#ffffff', ink: '#16202e', headFont: 'cairo', bodyFont: 'cairo', radius: 'normal', solidHeader: true };
    await owner.call('platformAction', { action: 'config', part: 'theme', value: theme });
    await owner.call('platformAction', { action: 'config', part: 'announcement', value: { text: 'ميزة جديدة نزلت', audience: 'managers' } });
    await owner.call('platformAction', { action: 'config', part: 'features', value: { hiring: false, ai: false } });
    await owner.call('platformAction', { action: 'config', part: 'plans', value: { starter: { priceEgp: 2500 } } });
    const pub = (await getDoc(doc(waiter.db, 'servioMeta', 'public'))).data()!;
    expect(pub.theme.primary).toBe('#1f3f78');
    expect(pub.announcement.text).toBe('ميزة جديدة نزلت');
    expect(pub.features).toEqual({ hiring: false, ai: false });
    expect(pub.plans.starter.priceEgp).toBe(2500);
    // the AI switch is enforced on the server
    expect(await errCode(gm.call('aiAssistant', { messages: [{ role: 'user', content: 'مين متأخر' }] }))).toContain('failed-precondition');
    // per restaurant: open a feature just for this restaurant + its own theme
    await owner.call('platformAction', { action: 'restaurantConfig', rid: RID, features: { hiring: true, bogus: true }, theme });
    const d = await owner.call<any>('platformRestaurant', { rid: RID });
    expect(d.platformFeatures).toEqual({ hiring: true });
    expect(d.platformTheme.primary).toBe('#1f3f78');
    await owner.call('platformAction', { action: 'restaurantConfig', rid: RID, theme: null, features: {} });
    expect((await owner.call<any>('platformRestaurant', { rid: RID })).platformTheme).toBeNull();
    // read-only look inside
    const peek = await owner.call<any>('platformPeek', { rid: RID });
    expect(peek.employees.length).toBeGreaterThan(0);
    expect(Array.isArray(peek.activity)).toBe(true);
    // clean up so other tests see the defaults
    for (const part of ['theme', 'announcement', 'plans']) await owner.call('platformAction', { action: 'config', part, value: null });
    await owner.call('platformAction', { action: 'config', part: 'features', value: {} });
  }, 120000);

  it('restaurant logo: managers upload it, employees see it on the join screen; bad files refused', async () => {
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    expect(await errCode(waiter.call('setRestaurantLogo', { logo: png }))).toContain('permission-denied');
    expect(await errCode(gm.call('setRestaurantLogo', { logo: 'data:text/html;base64,PHNjcmlwdD4=' }))).toContain('invalid-argument');
    expect(await errCode(gm.call('setRestaurantLogo', { logo: 'data:image/png;base64,' + 'A'.repeat(200000) }))).toContain('invalid-argument');
    await gm.call('setRestaurantLogo', { logo: png });
    expect((await getDoc(doc(waiter.db, 'restaurants', RID))).get('logo')).toBe(png);
    const someone = await login('logo.viewer@gmail.com', 'حد جديد');
    expect((await someone.call<any>('lookupJoinCode', { code: JOIN })).logo).toBe(png);
    await gm.call('setRestaurantLogo', { logo: null });
    expect((await getDoc(doc(gm.db, 'restaurants', RID))).get('logo')).toBeUndefined();
  }, 60000);

  it('lifetime: the first branch is free, each extra branch needs the paid branches subscription', async () => {
    const owner = await login('tarven2025@gmail.com', 'صاحب المنصة');
    const life = await login('life.owner@gmail.com', 'مطعم مدى الحياة');
    const { rid } = await life.call<{ rid: string }>('createRestaurant', { name: 'مطعم مجاني', managerName: 'مطعم مدى الحياة', phone: '01001234567', city: 'القاهرة', address: 'شارع الهرم، الجيزة' , ...SIGNUP });
    await life.auth.currentUser!.getIdToken(true);
    await owner.call('platformAction', { action: 'grant', rid, tier: 'lifetime' });
    expect(await errCode(life.call('addBranch', { nameAr: 'فرع تاني' }))).toContain('failed-precondition');
    // the platform owner gifts one extra branch for free → one more branch opens, the next one is blocked
    expect(await errCode(life.call('platformAction', { action: 'freeBranches', rid, n: 1 }))).toContain('permission-denied');
    await owner.call('platformAction', { action: 'freeBranches', rid, n: 1 });
    expect(await errCode(life.call('addBranch', { nameAr: 'فرع مجاني' }))).toBe('ok');
    expect(await errCode(life.call('addBranch', { nameAr: 'فرع تاني' }))).toContain('failed-precondition');
    // a lifetime account can't buy a plan (it would lose lifetime), only extra branches
    expect(await errCode(life.call('paypalSubscribe', { tier: 'pro', origin: 'http://localhost' }))).toContain('failed-precondition');
    expect(await errCode(life.call('paypalSubscribe', { tier: 'branches', extraBranches: 0, origin: 'http://localhost' }))).toContain('invalid-argument');
    // paid for 1 extra branch (what PayPal activation writes) → one more branch, then blocked again
    const plan = (await getDoc(doc(life.db, 'restaurants', rid))).get('plan');
    const until = Date.now() + 30 * 86400000;
    const res = await fetch(`http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents/restaurants/${rid}?updateMask.fieldPaths=plan`, {
      method: 'PATCH', headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
      body: JSON.stringify({ fields: { plan: { mapValue: { fields: { tier: { stringValue: plan.tier }, status: { stringValue: plan.status }, extraBranches: { integerValue: '1' }, branchesPaidThroughMs: { integerValue: String(until) }, paypalSubscriptionId: { stringValue: 'I-TEST' }, freeBranches: { integerValue: String(plan.freeBranches) } } } } } }),
    });
    expect(res.ok).toBe(true);
    expect(await errCode(life.call('addBranch', { nameAr: 'فرع تاني' }))).toBe('ok');
    expect(await errCode(life.call('addBranch', { nameAr: 'فرع تالت' }))).toContain('failed-precondition');
    expect((await owner.call<any>('platformOverview')).mrr).toBeGreaterThanOrEqual(2000);
  }, 120000);

  it('branch transfer: new branch, new supervisor, fingerprint ID, salary from next month, duties dropped, team handed over', async () => {
    const boss = await login('branches.owner@gmail.com', 'صاحب فروع');
    const { rid } = await boss.call<{ rid: string }>('createRestaurant', { name: 'مطعم فروع', managerName: 'صاحب فروع', phone: '01001234567', city: 'القاهرة', address: 'شارع الهرم، الجيزة', ...SIGNUP });
    await boss.auth.currentUser!.getIdToken(true);
    const { branchId } = await boss.call<{ branchId: string }>('addBranch', { nameAr: 'فرع مدينة نصر' });
    const sup = await boss.call<{ id: string }>('createEmployee', { fullName: 'مشرف ينتقل', positionId: 'supervisor', accessRole: 'supervisor', deviceUserId: '7' });
    const w = await boss.call<{ id: string }>('createEmployee', { fullName: 'ويتر في فريقه', positionId: 'waiter', supervisorId: sup.id, deviceUserId: '8' });
    await boss.call('setEmployeeDuties', { employeeId: sup.id, duties: ['attendance_upload'] });
    // the main branch's 8 is free on the new branch's device, until somebody there takes it
    await boss.call('createEmployee', { fullName: 'ويتر الفرع الجديد', positionId: 'waiter', branchId, deviceUserId: '8' });
    // a bad branch, a taken fingerprint ID and a missing reason are refused
    expect(await errCode(boss.call('transferEmployee', { id: sup.id, branchId: 'nope', reason: 'نقل' }))).toContain('not-found');
    expect(await errCode(boss.call('transferEmployee', { id: sup.id, branchId, deviceUserId: '8', reason: 'نقل' }))).toContain('already-exists');
    expect(await errCode(boss.call('transferEmployee', { id: sup.id, branchId }))).toContain('invalid-argument');
    const next = (() => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7); })();
    const r = await boss.call<{ payFrom: string }>('transferEmployee', { id: sup.id, branchId, deviceUserId: '1', newBase: 9000, payFrom: 'nextMonth', clearDuties: true, teamTo: null, reason: 'افتتاح الفرع الجديد' });
    expect(r.payFrom).toBe(next);
    const e = (await getDoc(doc(boss.db, 'restaurants', rid, 'employees', sup.id))).data()!;
    expect(e.branchId).toBe(branchId);
    expect(e.deviceUserId).toBe('1');
    expect(e.supervisorId).toBeNull();
    expect(e.duties).toEqual([]);
    expect((await getDoc(doc(boss.db, 'restaurants', rid, 'employees', w.id))).get('supervisorId')).toBeNull();
    expect((await getDoc(doc(boss.db, 'restaurants', rid))).get('dutyHolders.attendance_upload')).toEqual([]);
    // the salary applies from next month only; this month keeps the old rate
    const own = (await getDoc(doc(boss.db, 'restaurants', rid, 'systemSettings', 'pay'))).get(`employeeRates.${sup.id}`);
    expect(own).toMatchObject({ base: 9000, fromMonth: next });
    // the waiter he supervised stays in the main branch with no supervisor until one is picked
    const sheet = await boss.call<{ rows: { employeeId: string; branchId: string | null }[] }>('paySheet', { month });
    expect(sheet.rows.find((x) => x.employeeId === sup.id)?.branchId).toBe(branchId);
    expect(sheet.rows.find((x) => x.employeeId === w.id)?.branchId).toBe('saada-main');
  }, 120000);
  it('staff codes: every branch numbers its own staff, the full name says who joins, and a row of a file never lands on the wrong person', async () => {
    const boss = await login('codes.owner@gmail.com', 'صاحب الأكواد');
    const { rid, joinCode } = await boss.call<{ rid: string; joinCode: string }>('createRestaurant', { name: 'مطعم الأكواد', managerName: 'صاحب الأكواد', phone: '01001234567', city: 'القاهرة', address: 'شارع الهرم، الجيزة', ...SIGNUP, staffCodes: true });
    await boss.auth.currentUser!.getIdToken(true);
    const { branchId, joinCode: joinB2 } = await boss.call<{ branchId: string; joinCode: string }>('addBranch', { nameAr: 'فرع الزمالك', sameAsMain: true, staffCodes: true });
    const emp = async (id: string) => (await getDoc(doc(boss.db, 'restaurants', rid, 'employees', id))).data()!;
    const add = async (fullName: string, employeeCode: string, branch = 'saada-main', more: object = {}) => (await boss.call<{ id: string }>('createEmployee', { fullName, employeeCode, positionId: 'waiter', branchId: branch, ...more })).id;

    // the same number in two branches is two people; twice in one branch is refused, however it is written
    const ahmed = await add('أحمد محمد علي', '101');
    const mostafa = await add('مصطفى عادل جابر', '101', branchId);
    expect(await errCode(add('حد تاني هنا', '101'))).toContain('already-exists');
    expect(await errCode(add('حد تاني هناك', '٠١٠١', branchId))).toContain('already-exists');
    // a fingerprint number works the same way
    const karim = await add('كريم حسن سالم', '102', 'saada-main', { deviceUserId: '9' });
    expect(await errCode(add('حد تاني هنا', '9'))).toContain('already-exists');
    const nada = await add('ندى سمير فتحي', '9', branchId);
    expect(await errCode(boss.call('updateEmployee', { id: ahmed, patch: { deviceUserId: '9' } }))).toContain('already-exists');
    expect(await errCode(boss.call('updateEmployee', { id: mostafa, patch: { deviceUserId: '8' } }))).toBe('ok');

    // joining: a first name confirms nobody, a wrong name is refused, and the name picks between the two
    const person = (email: string, fullName: string) => login(email, fullName).then((c) => ({ c, join: (restaurantCode: string, name = fullName, employeeCode = '101') => c.call<any>('requestAccess', { restaurantCode, employeeCode, fullName: name, phone: '01001234567', shiftId: 'morning' }) }));
    const a = await person('codes.ahmed@gmail.com', 'أحمد محمد علي');
    expect(await errCode(a.join(joinCode, 'أحمد'))).toContain('invalid-argument');
    expect(await errCode(a.join(joinCode, 'حد غلط خالص'))).toContain('permission-denied');
    expect((await a.join(joinCode)).linked).toBe(true);
    expect((await emp(ahmed)).uid).toBe(a.c.auth.currentUser!.uid);
    expect((await emp(mostafa)).uid).toBeNull();
    // he opened the other branch's link: still his own record, in his own branch, and the shift he picked there isn't his
    const m = await person('codes.mostafa@gmail.com', 'مصطفى عادل جابر');
    expect((await m.join(joinCode)).linked).toBe(true);
    expect(await emp(mostafa)).toMatchObject({ uid: m.c.auth.currentUser!.uid, branchId, shiftId: null });
    expect((await getDoc(doc(boss.db, 'restaurants', rid, 'accessRequests', m.c.auth.currentUser!.uid))).get('branchId')).toBe(branchId);
    // a record somebody took stays his, even from the other branch's link
    const again = await person('codes.again@gmail.com', 'أحمد محمد علي');
    expect(await errCode(again.join(joinCode))).toContain('already-exists');
    expect(await errCode(again.join(joinB2))).toContain('already-exists');

    // the attendance file: every branch on screen → the name decides, and a code alone is asked about
    const row = (line: number, code: string, name: string) => ({ line, code, name, time: '09:00', status: 'normal', note: '' });
    const day = async (rows: object[], more: object = {}) => (await boss.call<any>('uploadDailyAttendance', { date: today, rows, dryRun: true, ...more })).rows.map((x: any) => [x.employeeId, x.problem, x.warn ?? null]);
    expect(await day([row(1, '101', 'أحمد محمد'), row(2, '101', 'مصطفى عادل'), row(3, '102', '')])).toEqual([[ahmed, null, null], [mostafa, null, null], [karim, null, null]]);
    const [[nobody, asked]] = await day([row(1, '101', '')]);
    expect(nobody).toBeNull();
    expect(asked).toContain('اكتب الاسم جنب الكود');
    // one branch on screen → its own people, a row of the other branch is reported, and a nickname is flagged
    const b2 = { _vb: branchId, _cb: branchId };
    expect(await day([row(1, '101', '')], b2)).toEqual([[mostafa, null, null]]);
    expect(await day([row(1, '101', 'أحمد محمد علي')], b2)).toEqual([[null, 'الاسم من فرع تاني، والكود هنا بتاع «مصطفى عادل جابر»', null]]);
    expect(await day([row(1, '101', 'ندى سمير')], b2)).toEqual([[null, 'الكود بتاع «مصطفى عادل جابر»، والاسم بتاع «ندى سمير فتحي»', null]]);
    expect(await day([row(1, '101', 'دودو')], b2)).toEqual([[mostafa, null, 'الكود بتاع «مصطفى عادل جابر»']]);
    const whole = await boss.call<any>('uploadMonthAttendance', { rows: [{ ...row(4, '101', 'دودو'), date: today }, { ...row(5, '9', 'ندى سمير'), date: today }], dryRun: true, ...b2 });
    expect([whole.employees.length, whole.problems, whole.warnings]).toEqual([2, [], [{ line: 4, code: '101', name: 'دودو', warn: 'الكود بتاع «مصطفى عادل جابر»' }]]);

    // the staff file: read against the branch it is for
    const file = [{ code: '102', name: 'سارة إبراهيم فؤاد' }, { code: '101', name: 'حد جديد خالص' }, { code: '300', name: 'كريم حسن سالم' }, { code: '102', name: 'اسم متكرر الكود' }];
    expect(await errCode(boss.call('importEmployees', { rows: file, dryRun: true, branchId: 'nope' }))).toContain('not-found');
    const seen = await boss.call<any>('importEmployees', { rows: file, dryRun: true, branchId });
    expect(seen.toAdd.map((x: any) => x.name)).toEqual(['سارة إبراهيم فؤاد']);
    expect(seen.skipped.map((x: any) => x.reason)).toEqual(['الكود مع «مصطفى عادل جابر» في الفرع ده', 'متسجل في «مطعم الأكواد – الفرع الرئيسي». لو هو نفس الشخص انقله من ملفه، ولو حد تاني ضيفه لوحده', 'الكود متكرر في الملف']);
    expect((await boss.call<any>('importEmployees', { rows: file, branchId })).added).toBe(1);
    const sara = (await getDocs(query(collection(boss.db, `restaurants/${rid}/employees`), where('fullName', '==', 'سارة إبراهيم فؤاد')))).docs[0];
    expect([sara.get('branchId'), sara.get('employeeCode'), (await emp(karim)).deviceUserId]).toEqual([branchId, '102', '9']);

    // moving to a branch where somebody has his code: a new one is asked for, and the old one is free again
    expect(await errCode(boss.call('transferEmployee', { id: ahmed, branchId, reason: 'نقل' }))).toContain('already-exists');
    expect(await errCode(boss.call('transferEmployee', { id: ahmed, branchId, employeeCode: '9', reason: 'نقل' }))).toContain('already-exists');
    expect((await emp(ahmed)).branchId).toBe('saada-main');
    await boss.call('transferEmployee', { id: ahmed, branchId, employeeCode: '150', reason: 'نقل' });
    expect(await emp(ahmed)).toMatchObject({ branchId, employeeCode: '150', uid: a.c.auth.currentUser!.uid });
    expect(await errCode(add('موظف جديد مكانه', '101'))).toBe('ok');
    // moving inside the same branch never touches the code, and an unchanged code is fine where it is free
    await boss.call('transferEmployee', { id: nada, branchId: 'saada-main', deviceUserId: null, employeeCode: '209', reason: 'نقل' });
    expect(await emp(nada)).toMatchObject({ branchId: 'saada-main', employeeCode: '209' });
  }, 180000);
  it('branch managers: see and act on their branch only; GM and all-branch managers are not affected', async () => {
    const boss = await login('scope.owner@gmail.com', 'صاحب فرعين');
    const { rid } = await boss.call<{ rid: string }>('createRestaurant', { name: 'مطعم فرعين', managerName: 'صاحب فرعين', phone: '01001234567', city: 'القاهرة', address: 'شارع الهرم، الجيزة', ...SIGNUP });
    await boss.auth.currentUser!.getIdToken(true);
    const { branchId } = await boss.call<{ branchId: string }>('addBranch', { nameAr: 'فرع التجمع' });
    const mgr = await boss.call<{ id: string }>('createEmployee', { fullName: 'مدير فرع التجمع', email: 'b2.mgr@gmail.com', positionId: 'branch_manager', accessRole: 'manager', invite: true });
    const wMain = await boss.call<{ id: string }>('createEmployee', { fullName: 'ويتر الرئيسي', positionId: 'waiter' });
    const wB2 = await boss.call<{ id: string }>('createEmployee', { fullName: 'ويتر التجمع', positionId: 'waiter', branchId });
    await boss.call('updateSettings', { key: 'pay', value: { enabled: true, rates: { waiter: { base: 5000, kpiBonus: 600 } } }, _cb: branchId });
    const m = await login('b2.mgr@gmail.com', 'مدير فرع التجمع');
    // only the GM ties a manager to a branch
    expect(await errCode(m.call('setBranchScope', { employeeId: mgr.id, branchId }))).toContain('permission-denied');
    expect(await errCode(boss.call('setBranchScope', { employeeId: wB2.id, branchId }))).toContain('failed-precondition');
    const set = await boss.call<{ stamped: number }>('setBranchScope', { employeeId: mgr.id, branchId });
    expect(typeof set.stamped).toBe('number'); // old records without a branch get one (here the trigger already stamped them)
    await m.auth.currentUser!.getIdToken(true);
    expect((await m.auth.currentUser!.getIdTokenResult()).claims.br).toBe(branchId);

    // server: lists hold his branch only, other-branch people are refused
    const ids = async (c: Client) => (await c.call<{ rows: { employeeId: string }[] }>('paySheet', { month })).rows.map((x) => x.employeeId);
    expect(await ids(m)).toContain(wB2.id);
    expect(await ids(m)).not.toContain(wMain.id);
    expect(await errCode(m.call('addPenalty', { employeeId: wMain.id, days: 1, reasonAr: 'تأخير' }))).toContain('permission-denied');
    expect(await errCode(m.call('updateEmployee', { id: wMain.id, patch: { phone: '01001112223' } }))).toContain('permission-denied');
    expect(await errCode(m.call('myPay', { employeeId: wMain.id, month }))).toContain('permission-denied');
    expect(await errCode(m.call('transferEmployee', { id: wB2.id, branchId: 'saada-main', reason: 'نقل' }))).toContain('permission-denied');
    expect(await errCode(m.call('updateSettings', { key: 'billing', value: {} }))).toContain('permission-denied');
    expect(await errCode(m.call('addPenalty', { employeeId: wB2.id, days: 1, reasonAr: 'تأخير' }))).toBe('ok');
    // people he adds join his branch
    const cap = await m.call<{ id: string }>('createEmployee', { fullName: 'كابتن التجمع', positionId: 'captain', branchId: 'saada-main' });
    expect((await getDoc(doc(boss.db, 'restaurants', rid, 'employees', cap.id))).get('branchId')).toBe(branchId);

    // database rules: his branch with the branch filter; never the main branch or salaries
    const col = (c: Client, name: string) => collection(c.db, `restaurants/${rid}/${name}`);
    const mine = await getDocs(query(col(m, 'employees'), where('branchId', '==', branchId)));
    expect(mine.docs.map((d) => d.id)).toEqual(expect.arrayContaining([wB2.id, cap.id, mgr.id]));
    expect(await errCode(getDocs(col(m, 'employees')))).toContain('permission-denied');
    expect(await errCode(getDoc(doc(m.db, 'restaurants', rid, 'employees', wMain.id)))).toContain('permission-denied');
    expect(await errCode(getDoc(doc(m.db, 'restaurants', rid, 'systemSettings', 'pay')))).toContain('permission-denied');

    // new records get stamped with the employee's branch
    const inv = await m.call<{ inviteId: string }>('inviteEmployee', { employeeId: cap.id, email: 'cap.b2@gmail.com' });
    let stamped: unknown = null;
    for (let i = 0; i < 40 && !stamped; i++) { stamped = (await getDoc(doc(boss.db, 'restaurants', rid, 'invites', inv.inviteId))).get('branchId'); if (!stamped) await new Promise((res) => setTimeout(res, 250)); }
    expect(stamped).toBe(branchId);
    expect(await errCode(getDoc(doc(m.db, 'restaurants', rid, 'invites', inv.inviteId)))).toBe('ok');

    // somebody asks to join: only the managers of that branch (and the GM) are told
    const alerts = async (c: Client, name: string) => (await getDocs(query(col(c, 'notifications'), where('uid', '==', c.auth.currentUser!.uid)))).docs.filter((d) => String(d.get('bodyAr')).includes(name)).length;
    await boss.call('setJoinPolicy', { codes: false });
    await boss.call('setJoinPolicy', { branchId, codes: false }); // each branch has its own answer
    const mainCode = (await getDoc(doc(boss.db, 'restaurants', rid))).get('joinCode') as string;
    const b2Code = (await getDoc(doc(boss.db, 'restaurants', rid, 'branches', branchId))).get('code') as string;
    const jMain = await login('join.main@gmail.com', 'كاشير الرئيسي الجديد');
    const jB2 = await login('join.b2@gmail.com', 'كاشير التجمع الجديد');
    await jMain.call('requestAccess', { restaurantCode: mainCode, fullName: 'كاشير الرئيسي الجديد', phone: '01001234571', shiftId: 'morning', positionId: 'cashier' });
    await jB2.call('requestAccess', { restaurantCode: b2Code, fullName: 'كاشير التجمع الجديد', phone: '01001234572', shiftId: 'morning', positionId: 'cashier' });
    expect([await alerts(boss, 'كاشير الرئيسي الجديد'), await alerts(boss, 'كاشير التجمع الجديد')]).toEqual([1, 1]);
    expect([await alerts(m, 'كاشير الرئيسي الجديد'), await alerts(m, 'كاشير التجمع الجديد')]).toEqual([0, 1]);
    expect(await errCode(m.call('reviewAccessRequest', { uid: jMain.auth.currentUser!.uid, approve: true }))).toContain('permission-denied');
    const okB2 = await m.call<{ employeeId: string }>('reviewAccessRequest', { uid: jB2.auth.currentUser!.uid, approve: true });
    const newB2 = await getDoc(doc(boss.db, 'restaurants', rid, 'employees', okB2.employeeId));
    expect([newB2.get('branchId'), newB2.get('positionId'), newB2.get('accessRole')]).toEqual([branchId, 'cashier', 'staff']);

    // the GM still sees everything; giving him all branches back restores the full view
    expect(await ids(boss)).toEqual(expect.arrayContaining([wMain.id, wB2.id]));
    await boss.call('setBranchScope', { employeeId: mgr.id, branchId: null });
    await m.auth.currentUser!.getIdToken(true);
    expect((await m.auth.currentUser!.getIdTokenResult()).claims.br).toBeUndefined();
    expect(await ids(m)).toContain(wMain.id);
    expect(await errCode(getDocs(col(m, 'employees')))).toBe('ok');
  }, 120000);
  it('a branch can have its own billing / service style without touching the main branch', async () => {
    const boss = await login('content.owner@gmail.com', 'صاحب محتوى');
    const { rid } = await boss.call<{ rid: string }>('createRestaurant', { name: 'مطعم محتوى', managerName: 'صاحب محتوى', phone: '01001234567', city: 'القاهرة', address: 'شارع الهرم، الجيزة', ...SIGNUP });
    await boss.auth.currentUser!.getIdToken(true);
    const { branchId } = await boss.call<{ branchId: string }>('addBranch', { nameAr: 'فرع المسرح' });
    await boss.call('updateSettings', { key: 'billing', value: { serviceRatePercent: 12, taxRatePercent: 14 } });
    expect(await errCode(boss.call('updateSettings', { key: 'billing', value: { serviceRatePercent: 10 }, branchId: 'nope' }))).toContain('not-found');
    await boss.call('updateSettings', { key: 'billing', value: { serviceRatePercent: 10, taxRatePercent: 14 }, branchId, _cb: branchId });
    const set = (id: string) => getDoc(doc(boss.db, 'restaurants', rid, 'systemSettings', id));
    expect((await set(`billing_${branchId}`)).get('serviceRatePercent')).toBe(10);
    expect((await set('billing')).get('serviceRatePercent')).toBe(12);
    expect((await set(`billing_${branchId}`)).get('_cb')).toBeUndefined(); // the branch hint never reaches the data
    expect((await getDoc(doc(boss.db, 'restaurants', rid, 'branches', branchId))).get('content')).toBe('own');
  }, 60000);
  it('a restaurant without staff codes: the employee sends his details and the manager approves him', async () => {
    const boss = await login('nocodes.owner@gmail.com', 'صاحب من غير أكواد');
    const { rid, joinCode: code } = await boss.call<{ rid: string; joinCode: string }>('createRestaurant', { name: 'مطعم بلا أكواد', managerName: 'صاحب من غير أكواد', phone: '01001234567', city: 'القاهرة', address: 'شارع الهرم، الجيزة', staffCodes: false, ...SIGNUP });
    await boss.auth.currentUser!.getIdToken(true);
    const emp = await login('nocodes.staff@gmail.com', 'كابتن جديد');
    const found = await emp.call<{ codes: boolean }>('lookupJoinCode', { code });
    expect(found.codes).toBe(false);
    expect(await errCode(emp.call('requestAccess', { restaurantCode: code, fullName: 'كابتن جديد', phone: '01001234568', shiftId: 'morning' }))).toContain('invalid-argument'); // no job picked
    const r = await emp.call<{ match: string }>('requestAccess', { restaurantCode: code, fullName: 'كابتن جديد', phone: '01001234568', shiftId: 'morning', positionId: 'captain' });
    expect(r.match).toBe('new');
    // Nobody makes himself a manager from the join screen, and asking twice tells the managers once.
    expect(await errCode(emp.call('requestAccess', { restaurantCode: code, fullName: 'كابتن جديد', phone: '01001234568', shiftId: 'morning', positionId: 'branch_manager' }))).toContain('invalid-argument');
    await emp.call('requestAccess', { restaurantCode: code, fullName: 'كابتن جديد', phone: '01001234568', shiftId: 'morning', positionId: 'captain', note: 'تاني مرة' });
    const told = await getDocs(query(collection(boss.db, `restaurants/${rid}/notifications`), where('uid', '==', boss.auth.currentUser!.uid)));
    expect(told.docs.filter((d) => d.get('type') === 'access_request').length).toBe(1);
    const out = await boss.call<{ employeeId: string }>('reviewAccessRequest', { uid: emp.auth.currentUser!.uid, approve: true, positionId: 'captain', accessRole: 'staff' });
    const e = await getDoc(doc(boss.db, 'restaurants', rid, 'employees', out.employeeId));
    expect(e.get('fullName')).toBe('كابتن جديد');
    expect(e.get('positionId')).toBe('captain');
    // Opening the join link again never touches the account that is already working.
    expect(await errCode(emp.call('requestAccess', { restaurantCode: code, fullName: 'كابتن جديد', phone: '01001234568', shiftId: 'morning', positionId: 'captain' }))).toContain('already-exists');
    expect((await getDoc(doc(emp.db, 'memberships', emp.auth.currentUser!.uid))).get('status')).toBe('active');
    // The owner can switch back to codes later.
    await boss.call('setJoinPolicy', { codes: true });
    expect((await emp.call<{ codes: boolean }>('lookupJoinCode', { code })).codes).toBe(true);
  }, 60000);
  it('adding a branch step by step: same menu as the main branch or its own, with its own rule for staff codes', async () => {
    const boss = await login('wizard.owner@gmail.com', 'صاحب فرع جديد');
    const { rid, joinCode: main } = await boss.call<{ rid: string; joinCode: string }>('createRestaurant', { name: 'مطعم الفرع الجديد', managerName: 'صاحب فرع جديد', phone: '01001234567', city: 'القاهرة', address: 'شارع الهرم، الجيزة', ...SIGNUP, staffCodes: true });
    await boss.auth.currentUser!.getIdToken(true);
    expect(await errCode(boss.call('addBranch', { nameAr: 'فرع غلط', phone: '123' }))).toContain('invalid-argument');
    const { branchId, joinCode } = await boss.call<{ branchId: string; joinCode: string }>('addBranch', { nameAr: 'فرع المعادي', city: 'القاهرة', address: 'شارع 9', phone: '01001234569', sameAsMain: true, staffCodes: false });
    const branch = async () => (await getDoc(doc(boss.db, 'restaurants', rid, 'branches', branchId))).data()!;
    expect(await branch()).toMatchObject({ nameAr: 'فرع المعادي', city: 'القاهرة', address: 'شارع 9', content: 'main', staffCodes: false });
    expect((await branch()).setup).toBeUndefined(); // nothing left to set up
    expect((await getDocs(collection(boss.db, `restaurants/${rid}/branches`))).docs.filter((d) => d.get('nameAr') === 'فرع غلط').length).toBe(0); // the refused one was never made

    // the branch's staff join without codes while the main branch still asks for them
    const emp = await login('wizard.staff@gmail.com', 'شيف المعادي');
    const codes = async (code: string) => (await emp.call<{ codes: boolean }>('lookupJoinCode', { code })).codes;
    expect([await codes(joinCode), await codes(main)]).toEqual([false, true]);
    const me = { fullName: 'شيف المعادي', phone: '01001234570', shiftId: 'morning', positionId: 'commis_chef' };
    expect(await errCode(emp.call('requestAccess', { ...me, restaurantCode: main }))).toContain('invalid-argument');
    expect((await emp.call<{ match: string }>('requestAccess', { ...me, restaurantCode: joinCode })).match).toBe('new');
    expect((await getDoc(doc(boss.db, 'restaurants', rid, 'accessRequests', emp.auth.currentUser!.uid))).get('branchId')).toBe(branchId);

    // the owner changes his mind later: codes for this branch only, then its own menu, then back
    expect(await errCode(boss.call('setJoinPolicy', { branchId: 'nope', codes: true }))).toContain('not-found');
    expect(await errCode(boss.call('setJoinPolicy', { branchId }))).toContain('invalid-argument');
    expect(await errCode(emp.call('setJoinPolicy', { branchId, codes: true }))).not.toBe('ok');
    await boss.call('setJoinPolicy', { branchId, codes: true });
    expect([await codes(joinCode), await codes(main)]).toEqual([true, true]);
    expect((await getDoc(doc(boss.db, 'restaurants', rid))).get('joinPolicy')).toEqual({ autoLink: true, codes: true });
    expect(await errCode(emp.call('setBranchContent', { branchId, content: 'own' }))).not.toBe('ok');
    expect(await errCode(boss.call('setBranchContent', { branchId: 'saada-main', content: 'own' }))).toContain('invalid-argument');
    await boss.call('setBranchContent', { branchId, content: 'own' });
    expect((await branch()).content).toBe('own');
    await boss.call('setBranchContent', { branchId, content: 'main' });
    expect((await branch()).content).toBe('main');

    // every branch has its own answer: the main branch's one changes only the main branch
    const zamalek = await boss.call<{ branchId: string; joinCode: string }>('addBranch', { nameAr: 'فرع الزمالك', sameAsMain: true });
    const answerOf = async (id: string) => (await getDoc(doc(boss.db, 'restaurants', rid, 'branches', id))).get('staffCodes');
    const three = async () => [await codes(main), await codes(joinCode), await codes(zamalek.joinCode)];
    expect(await answerOf(zamalek.branchId)).toBe(true); // wasn't asked: like the main branch today
    // a branch from before the question has no answer of its own: it was following the main branch
    const old = await fetch(`http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents/restaurants/${rid}/branches/${zamalek.branchId}?updateMask.fieldPaths=staffCodes`, {
      method: 'PATCH', headers: { authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify({ fields: {} }),
    });
    expect(old.ok).toBe(true);
    expect(await answerOf(zamalek.branchId)).toBeUndefined();
    expect(await three()).toEqual([true, true, true]);
    await boss.call('setJoinPolicy', { branchId: 'saada-main', codes: false });
    expect(await three()).toEqual([false, true, true]);
    await boss.call('setJoinPolicy', { branchId, codes: false });
    await boss.call('setJoinPolicy', { branchId: 'saada-main', codes: true });
    expect(await three()).toEqual([true, false, true]);
    // «ماحدش يدخل غير بموافقتي» stays the restaurant's, and touches nobody's answer
    await boss.call('setJoinPolicy', { autoLink: false });
    expect((await getDoc(doc(boss.db, 'restaurants', rid))).get('joinPolicy')).toEqual({ autoLink: false, codes: true });
    expect(await three()).toEqual([true, false, true]);
  }, 120000);
});
