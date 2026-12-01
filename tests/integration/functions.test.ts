/**
 * End-to-end backend tests against the Firebase Emulator Suite
 * (Auth + Firestore + Functions). Run with: npm run test:integration
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithCredential, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, getDocs, collection, query, where, type Firestore } from 'firebase/firestore';
import { createHmac } from 'node:crypto';
import { localDate, monthKey } from '../../shared/dates';

const PROJECT = 'demo-saheb';
const cfg = { apiKey: 'demo-key', authDomain: `${PROJECT}.firebaseapp.com`, projectId: PROJECT, appId: 'demo-app' };
let n = 0;

interface Client { app: FirebaseApp; auth: Auth; db: Firestore; call: <T = any>(name: string, data?: unknown) => Promise<T> }

async function login(email: string, name: string): Promise<Client> {
  const app = initializeApp(cfg, `app${n++}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const fns = getFunctions(app, 'europe-west1');
  connectFunctionsEmulator(fns, '127.0.0.1', 5001);
  const idToken = JSON.stringify({ sub: `sub-${email}`, email, email_verified: true, name });
  await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  const call = async <T,>(fn: string, data?: unknown) => (await httpsCallable(fns, fn)(data ?? {})).data as T;
  const sync = await call<{ claimsChanged: boolean }>('syncAccount');
  if (sync.claimsChanged) await auth.currentUser!.getIdToken(true);
  return { app, auth, db, call };
}

const errCode = async (p: Promise<unknown>) => {
  try { await p; return 'ok'; } catch (e: any) { return String(e.code ?? e.message); }
};

const today = localDate();
const month = monthKey(today);
let gm: Client, cap: Client, waiter: Client, outsider: Client;
let capId = '', waiterId = '';

describe('backend end-to-end (emulators)', () => {
  beforeAll(async () => {
    gm = await login('tarven1900@gmail.com', 'المدير العام');
  }, 60000);

  it('bootstraps the main administrator from the verified Google email', async () => {
    const tok = await gm.auth.currentUser!.getIdTokenResult();
    expect(tok.claims.role).toBe('gm');
    expect(typeof tok.claims.eid).toBe('string');
  });

  it('keeps unknown users pending and requires the branch code + approval', async () => {
    outsider = await login('new.person@gmail.com', 'شخص جديد');
    const tok = await outsider.auth.currentUser!.getIdTokenResult();
    expect(tok.claims.role).toBeUndefined();
    expect(await errCode(outsider.call('createEmployee', { fullName: 'x', positionId: 'waiter', accessRole: 'gm' }))).toContain('permission-denied');
    expect(await errCode(outsider.call('requestAccess', { branchCode: 'WRONG', fullName: 'شخص', positionId: 'waiter' }))).toContain('invalid-argument');
    expect(await errCode(outsider.call('requestAccess', { branchCode: 'saada2026', fullName: 'شخص جديد', positionId: 'busser' }))).toBe('ok');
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

  it('enforces role limits on privileged operations', async () => {
    expect(await errCode(waiter.call('createEmployee', { fullName: 'x', positionId: 'waiter', accessRole: 'staff' }))).toContain('permission-denied');
    expect(await errCode(cap.call('updateSettings', { key: 'billing', value: {} }))).toContain('permission-denied');
    expect(await errCode(waiter.call('setEmployeeStatus', { id: capId, status: 'suspended', reason: 'x' }))).toContain('permission-denied');
  });

  it('approves an access request (manager approval flow)', async () => {
    const reqs = await getDocs(collection(gm.db, 'accessRequests'));
    expect(reqs.size).toBe(1);
    await gm.call('reviewAccessRequest', { uid: reqs.docs[0].id, approve: true, accessRole: 'staff', supervisorId: capId });
    await outsider.call('syncAccount');
    await outsider.auth.currentUser!.getIdToken(true);
    expect((await outsider.auth.currentUser!.getIdTokenResult()).claims.role).toBe('staff');
  });

  it('runs a server-graded official exam without exposing answers', async () => {
    await gm.call('generateQuestionDrafts', { source: 'academy' });
    const tpl = await gm.call<{ id: string }>('upsertExamTemplate', { template: { titleAr: 'اختبار سلامة الغذاء', kind: 'monthly', mode: 'official', pools: [{ competency: 'haccp', count: 5 }], durationSeconds: 600, passingPercent: 60, maxAttempts: 1, oralFollowUps: 1 } });
    expect(await errCode(waiter.call('startExam', { templateId: tpl.id }))).toContain('failed-precondition'); // drafts are not usable
    const drafts = await getDocs(query(collection(gm.db, 'questionBank'), where('competency', '==', 'haccp')));
    await gm.call('setQuestionStatus', { ids: drafts.docs.map((d) => d.id), status: 'approved' });
    const { sessionId } = await waiter.call<{ sessionId: string }>('startExam', { templateId: tpl.id });
    const s = await getDoc(doc(waiter.db, 'examSessions', sessionId));
    const qs = s.get('questions') as any[];
    expect(qs.length).toBe(5);
    expect(JSON.stringify(qs)).not.toContain('"correct"');
    expect(JSON.stringify(qs)).not.toContain('explanation');
    expect(await errCode(getDoc(doc(waiter.db, 'examKeys', sessionId)))).toContain('permission-denied');
    const answers = Object.fromEntries(qs.map((q) => [q.qid, q.type === 'tf' ? true : 0]));
    const res = await waiter.call<{ percent: number }>('submitExam', { sessionId, answers });
    expect(res.percent).toBeGreaterThanOrEqual(0);
    const graded = await getDoc(doc(waiter.db, 'examSessions', sessionId));
    expect(graded.get('status')).toBe('graded');
    expect(graded.get('review').length).toBe(5);
    expect(graded.get('oralFollowUps').length).toBe(1);
    expect(await errCode(waiter.call('startExam', { templateId: tpl.id }))).toContain('resource-exhausted');
  }, 60000);

  it('records evidence-based practical assessments for the captain’s team only', async () => {
    const ratings = ['guest_greeting', 'menu_knowledge', 'order_accuracy', 'service_sequence', 'complaint_handling', 'communication', 'teamwork', 'appearance_hygiene'].map((id) => ({ competencyId: id, rating: id === 'order_accuracy' ? 2 : 4 }));
    const r = await cap.call<{ percent: number; proposedPlans: number }>('submitPracticalAssessment', { employeeId: waiterId, templateId: 'waiter', type: 'observation', date: today, shift: 'مسائي', ratings, observedSkill: 'خدمة طاولة 5', specificBehavior: 'نسي سؤال الضيف عن صوص صدور الدجاج' });
    expect(r.percent).toBeCloseTo(74.4, 0);
    expect(r.proposedPlans).toBe(1);
    expect(await errCode(cap.call('submitPracticalAssessment', { employeeId: waiterId, templateId: 'waiter', type: 'observation', date: today, shift: 'x', ratings, observedSkill: 'x', specificBehavior: '' }))).toContain('invalid-argument');
    const gmEid = (await gm.auth.currentUser!.getIdTokenResult()).claims.eid as string;
    expect(await errCode(cap.call('submitPracticalAssessment', { employeeId: gmEid, templateId: 'waiter', type: 'observation', date: today, shift: 'x', ratings, observedSkill: 'x', specificBehavior: 'x' }))).toContain('permission-denied');
    const plans = await getDocs(query(collection(waiter.db, 'developmentPlans'), where('employeeId', '==', waiterId)));
    expect(plans.docs[0].get('status')).toBe('proposed');
  });

  it('imports attendance (duplicate-safe) and computes late arrivals', async () => {
    const { id: shiftId } = await gm.call<{ id: string }>('upsertShift', { shift: { nameAr: 'صباحي', start: '09:00', end: '17:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 30, overtimeAfterMinutes: 15 } });
    await gm.call('updateEmployee', { id: waiterId, patch: { shiftId } });
    const d = today;
    const csv = `AC-No.,Name,Time,State\n7,W,${d} 09:25:00,C/In\n7,W,${d} 17:00:00,C/Out\n99,Unknown,${d} 09:00:00,C/In`;
    const a = await gm.call<any>('importAttendanceCsv', { csvText: csv, fileName: 'test.csv' });
    expect(a.inserted).toBe(3);
    expect(a.unmatched).toBe(1);
    const b = await gm.call<any>('importAttendanceCsv', { csvText: csv, fileName: 'test.csv' });
    expect(b.duplicates).toBe(3);
    const day = await getDoc(doc(waiter.db, 'attendanceDays', `${waiterId}_${d}`));
    expect(day.get('lateMinutes')).toBe(25);
    expect(day.get('status')).toBe('present');
  }, 60000);

  it('accepts ADMS push only from registered, verified, enabled devices', async () => {
    const base = 'http://127.0.0.1:5001/demo-saheb/europe-west1/zkAdms/iclock/cdata';
    const body = `7\t${today} 18:00:00\t1\t1\t0\n`;
    expect((await fetch(`${base}?SN=ZK1&table=ATTLOG`, { method: 'POST', body })).status).toBe(503); // disabled by default
    await gm.call('updateSettings', { key: 'attendance', value: { admsEnabled: true, allowedIps: [] } });
    expect((await fetch(`${base}?SN=ZK1&table=ATTLOG`, { method: 'POST', body })).status).toBe(403); // unknown device
    expect(await errCode(gm.call('upsertDevice', { device: { id: 'ZK1', nameAr: 'جهاز', protocol: 'adms', model: 'TEST', enabled: true, modelVerified: false } }))).toContain('failed-precondition');
    await gm.call('upsertDevice', { device: { id: 'ZK1', nameAr: 'جهاز', protocol: 'adms', model: 'TEST', enabled: true, modelVerified: true } });
    const r = await fetch(`${base}?SN=ZK1&table=ATTLOG`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body });
    expect(r.status).toBe(200);
    expect(await r.text()).toContain('OK: 1');
    expect((await fetch(`${base}?SN=ZK1&table=ATTLOG`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body })).status).toBe(200);
    const punches = await getDocs(query(collection(gm.db, 'attendancePunches'), where('deviceId', '==', 'ZK1')));
    expect(punches.size).toBe(1); // re-sent log did not duplicate
  }, 60000);

  it('verifies HMAC signatures on the local connector endpoint', async () => {
    const { secret } = await gm.call<{ secret: string }>('upsertDevice', { device: { id: 'CONN1', nameAr: 'موصل', protocol: 'connector', model: 'TEST', enabled: true, modelVerified: true } });
    const url = 'http://127.0.0.1:5001/demo-saheb/europe-west1/zkConnectorIngest';
    const body = JSON.stringify({ punches: [{ deviceUserId: '7', ts: `${today}T19:00:00`, type: 'in' }] });
    const ts = String(Date.now());
    const bad = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-device-id': 'CONN1', 'x-timestamp': ts, 'x-signature': 'deadbeef' }, body });
    expect(bad.status).toBe(401);
    const sig = createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');
    const ok = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-device-id': 'CONN1', 'x-timestamp': ts, 'x-signature': sig }, body });
    expect(ok.status).toBe(200);
    expect((await ok.json()).inserted).toBe(1);
    const stale = String(Date.now() - 10 * 60_000);
    const sig2 = createHmac('sha256', secret).update(`${stale}.${body}`).digest('hex');
    expect((await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-device-id': 'CONN1', 'x-timestamp': stale, 'x-signature': sig2 }, body })).status).toBe(401);
  }, 60000);

  it('computes a transparent KPI, locks it, blocks edits, and allows audited GM reopen', async () => {
    await gm.call('updateSettings', { key: 'kpi', value: { practicalSource: 'assessments' } });
    await gm.call('computeMonthlyKpi', { month, employeeId: waiterId });
    const k = await getDoc(doc(waiter.db, 'monthlyKPI', `${waiterId}_${month}`));
    const result = k.get('result');
    expect(result.total).toBeGreaterThan(0);
    expect(result.components.find((c: any) => c.key === 'practicalEvaluations').sources.length).toBe(1);
    expect(result.notesAr.join(' ')).toContain('توصية');
    await gm.call('lockMonthlyKpi', { month, employeeId: waiterId });
    expect(await errCode(cap.call('submitPracticalAssessment', { employeeId: waiterId, templateId: 'waiter', type: 'observation', date: today, shift: 'x', ratings: [{ competencyId: 'teamwork', rating: 5 }], observedSkill: 'x', specificBehavior: 'x' }))).toContain('failed-precondition');
    expect(await errCode(cap.call('reopenMonthlyKpi', { month, employeeId: waiterId, reason: 'x' }))).toContain('permission-denied');
    await gm.call('reopenMonthlyKpi', { month, employeeId: waiterId, reason: 'تصحيح خطأ إدخال' });
    const audits = await getDocs(query(collection(gm.db, 'auditLogs'), where('action', '==', 'kpi.reopen')));
    expect(audits.size).toBe(1);
  }, 60000);

  it('protects other evaluators’ records and suspends accounts securely', async () => {
    const pa = await getDocs(query(collection(gm.db, 'practicalAssessments'), where('employeeId', '==', waiterId)));
    // GM may amend via the audited workflow; the waiter may not
    expect(await errCode(waiter.call('amendPracticalAssessment', { id: pa.docs[0].id, action: 'void', reason: 'x' }))).toContain('permission-denied');
    await gm.call('amendPracticalAssessment', { id: pa.docs[0].id, action: 'amend', reason: 'خطأ في التقييم', notes: 'مراجعة' });
    const after = await getDoc(doc(gm.db, 'practicalAssessments', pa.docs[0].id));
    expect(after.get('amendments').length).toBe(1);
    await gm.call('setEmployeeStatus', { id: waiterId, status: 'suspended', reason: 'اختبار' });
    const emp = await getDoc(doc(gm.db, 'employees', waiterId));
    expect(emp.get('status')).toBe('suspended');
  });
});
