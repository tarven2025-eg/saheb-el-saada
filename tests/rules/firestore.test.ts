import { readFileSync } from 'node:fs';
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import { initializeTestEnvironment, assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, query, where, deleteDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;

const GM = { uid: 'u_gm', token: { role: 'gm', eid: 'e_gm', email: 'tarven1900@gmail.com' } };
const MGR = { uid: 'u_mgr', token: { role: 'manager', eid: 'e_mgr' } };
const CAP = { uid: 'u_cap', token: { role: 'supervisor', eid: 'e_cap' } };
const W1 = { uid: 'u_w1', token: { role: 'staff', eid: 'e_w1' } };
const W2 = { uid: 'u_w2', token: { role: 'staff', eid: 'e_w2' } };
const PENDING = { uid: 'u_new', token: {} as Record<string, string> };

const ctx = (u: { uid: string; token: Record<string, string> }) => env.authenticatedContext(u.uid, u.token).firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-saheb-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(async () => { await env?.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'employees/e_w1'), { fullName: 'W1', supervisorId: 'e_cap', accessRole: 'staff' });
    await setDoc(doc(db, 'employees/e_w2'), { fullName: 'W2', supervisorId: 'e_other', accessRole: 'staff' });
    await setDoc(doc(db, 'employees/e_cap'), { fullName: 'Cap', supervisorId: 'e_mgr', accessRole: 'supervisor' });
    await setDoc(doc(db, 'monthlyKPI/e_w1_2026-11'), { employeeId: 'e_w1', supervisorId: 'e_cap', month: '2026-11', result: { total: 80 } });
    await setDoc(doc(db, 'monthlyKPI/e_w2_2026-11'), { employeeId: 'e_w2', supervisorId: 'e_other', month: '2026-11', result: { total: 60 } });
    await setDoc(doc(db, 'questionBank/q1'), { prompt: 'x', correct: 1, status: 'approved' });
    await setDoc(doc(db, 'examKeys/s1'), { key: [] });
    await setDoc(doc(db, 'examSessions/s1'), { employeeId: 'e_w1', supervisorId: 'e_cap', status: 'in_progress' });
    await setDoc(doc(db, 'surpriseAssessments/sp1'), { employeeId: 'e_w1', supervisorId: 'e_cap', status: 'assigned' });
    await setDoc(doc(db, 'surpriseAssessments/sp2'), { employeeId: 'e_w1', supervisorId: 'e_cap', status: 'completed' });
    await setDoc(doc(db, 'notifications/n1'), { uid: 'u_w1', titleAr: 'x', read: false });
    await setDoc(doc(db, 'trainingProgress/e_w1'), { xp: 100, badges: ['menu_expert'], cards: {}, lessonsDone: {}, exercisesDone: {} });
    await setDoc(doc(db, 'attendancePunches/p1'), { employeeId: 'e_w1' });
    await setDoc(doc(db, 'systemSettings/billing'), { serviceRatePercent: 12 });
    await setDoc(doc(db, 'systemSettings/attendance'), { admsEnabled: false });
    await setDoc(doc(db, 'auditLogs/a1'), { action: 'x' });
    await setDoc(doc(db, 'users/u_w1'), { role: 'staff' });
  });
});

describe('authentication & identity', () => {
  it('blocks unauthenticated and not-yet-approved users', async () => {
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'employees/e_w1')));
    await assertFails(getDoc(doc(ctx(PENDING), 'employees/e_w1')));
    await assertFails(getDoc(doc(ctx(PENDING), 'systemSettings/billing')));
  });
  it('nobody can grant themselves a role by writing Firestore', async () => {
    await assertFails(setDoc(doc(ctx(W1), 'users/u_w1'), { role: 'gm' }));
    await assertFails(updateDoc(doc(ctx(W1), 'employees/e_w1'), { accessRole: 'gm' }));
    await assertFails(setDoc(doc(ctx(PENDING), 'users/u_new'), { role: 'gm' }));
    await assertFails(setDoc(doc(ctx(GM), 'employees/e_w1'), { accessRole: 'gm' })); // even GM writes go through functions
  });
});

describe('employee privacy', () => {
  it('staff read only their own records', async () => {
    await assertSucceeds(getDoc(doc(ctx(W1), 'employees/e_w1')));
    await assertFails(getDoc(doc(ctx(W1), 'employees/e_w2')));
    await assertSucceeds(getDoc(doc(ctx(W1), 'monthlyKPI/e_w1_2026-11')));
    await assertFails(getDoc(doc(ctx(W1), 'monthlyKPI/e_w2_2026-11')));
    await assertFails(getDocs(collection(ctx(W1), 'monthlyKPI')));
    await assertSucceeds(getDocs(query(collection(ctx(W1), 'monthlyKPI'), where('employeeId', '==', 'e_w1'))));
  });
  it('captains read their assigned team only', async () => {
    await assertSucceeds(getDoc(doc(ctx(CAP), 'employees/e_w1')));
    await assertFails(getDoc(doc(ctx(CAP), 'employees/e_w2')));
    await assertSucceeds(getDocs(query(collection(ctx(CAP), 'monthlyKPI'), where('supervisorId', '==', 'e_cap'))));
    await assertFails(getDocs(query(collection(ctx(CAP), 'monthlyKPI'), where('supervisorId', '==', 'e_other'))));
    await assertSucceeds(getDoc(doc(ctx(CAP), 'trainingProgress/e_w1')));
  });
  it('managers read everything employee-related', async () => {
    await assertSucceeds(getDocs(collection(ctx(MGR), 'monthlyKPI')));
    await assertSucceeds(getDoc(doc(ctx(MGR), 'employees/e_w2')));
    await assertSucceeds(getDoc(doc(ctx(MGR), 'auditLogs/a1')));
    await assertFails(getDoc(doc(ctx(W1), 'auditLogs/a1')));
  });
});

describe('official records are server-written only', () => {
  it('rejects client writes to scores, evaluations and attendance', async () => {
    await assertFails(updateDoc(doc(ctx(W1), 'monthlyKPI/e_w1_2026-11'), { 'result.total': 100 }));
    await assertFails(updateDoc(doc(ctx(MGR), 'monthlyKPI/e_w1_2026-11'), { locked: false }));
    await assertFails(setDoc(doc(ctx(CAP), 'practicalAssessments/x'), { employeeId: 'e_w1', percent: 100 }));
    await assertFails(updateDoc(doc(ctx(W1), 'examSessions/s1'), { status: 'graded' }));
    await assertFails(setDoc(doc(ctx(MGR), 'attendanceDays/e_w1_2026-11-01'), { employeeId: 'e_w1' }));
    await assertFails(deleteDoc(doc(ctx(GM), 'auditLogs/a1')));
  });
});

describe('exam integrity', () => {
  it('daily training: own (even missing) stats readable, others and answer keys hidden', async () => {
    await assertSucceeds(getDoc(doc(ctx(W1), 'dailyStats/e_w1_2026-12')));
    await assertSucceeds(getDoc(doc(ctx(W1), 'dailyTotals/e_w1')));
    await assertFails(getDoc(doc(ctx(W1), 'dailyStats/e_w2_2026-12')));
    await assertFails(getDoc(doc(ctx(W1), 'dailyTotals/e_w2')));
    await assertFails(getDoc(doc(ctx(W1), 'dailyDrillKeys/e_w1_2026-12-01')));
    await assertFails(setDoc(doc(ctx(W1), 'dailyStats/e_w1_2026-12'), { days: 30, correct: 150, total: 150 }));
    await assertSucceeds(getDoc(doc(ctx(MGR), 'dailyTotals/e_w2')));
  });
  it('answer keys and the question bank are hidden from employees', async () => {
    await assertFails(getDoc(doc(ctx(W1), 'questionBank/q1')));
    await assertFails(getDoc(doc(ctx(W1), 'examKeys/s1')));
    await assertFails(getDoc(doc(ctx(GM), 'examKeys/s1')));
    await assertSucceeds(getDoc(doc(ctx(MGR), 'questionBank/q1')));
  });
  it('sessions are visible to the owner, their captain and managers', async () => {
    await assertSucceeds(getDoc(doc(ctx(W1), 'examSessions/s1')));
    await assertFails(getDoc(doc(ctx(W2), 'examSessions/s1')));
    await assertSucceeds(getDoc(doc(ctx(CAP), 'examSessions/s1')));
  });
  it('surprise assessments stay hidden from the employee until completed', async () => {
    await assertFails(getDoc(doc(ctx(W1), 'surpriseAssessments/sp1')));
    await assertSucceeds(getDoc(doc(ctx(W1), 'surpriseAssessments/sp2')));
    await assertSucceeds(getDoc(doc(ctx(CAP), 'surpriseAssessments/sp1')));
  });
});

describe('practice progress (client-writable, constrained)', () => {
  const base = { cards: {}, lessonsDone: {}, exercisesDone: {} };
  it('allows normal owner updates', async () => {
    await assertSucceeds(setDoc(doc(ctx(W1), 'trainingProgress/e_w1'), { ...base, xp: 150, xpToday: 50, badges: ['menu_expert', 'rush_hero'] }));
  });
  it('rejects XP farming, badge forging and writing others', async () => {
    await assertFails(setDoc(doc(ctx(W1), 'trainingProgress/e_w1'), { ...base, xp: 5000, badges: ['menu_expert'] }));
    await assertFails(setDoc(doc(ctx(W1), 'trainingProgress/e_w1'), { ...base, xp: 90, badges: ['menu_expert'] }));
    await assertFails(setDoc(doc(ctx(W1), 'trainingProgress/e_w1'), { ...base, xp: 110, badges: ['menu_expert', 'ambassador_of_happiness'] }));
    await assertFails(setDoc(doc(ctx(W1), 'trainingProgress/e_w1'), { ...base, xp: 110, badges: [] }));
    await assertFails(setDoc(doc(ctx(W1), 'trainingProgress/e_w2'), { ...base, xp: 10, badges: [] }));
    await assertFails(setDoc(doc(ctx(W1), 'trainingProgress/e_w1'), { ...base, xp: 110, badges: ['menu_expert'], kpiScore: 100 }));
  });
});

describe('misc', () => {
  it('notifications are private; raw punches & attendance settings are managers only', async () => {
    await assertSucceeds(getDoc(doc(ctx(W1), 'notifications/n1')));
    await assertFails(getDoc(doc(ctx(W2), 'notifications/n1')));
    await assertFails(updateDoc(doc(ctx(W1), 'notifications/n1'), { read: true }));
    await assertFails(getDoc(doc(ctx(W1), 'attendancePunches/p1')));
    await assertSucceeds(getDoc(doc(ctx(MGR), 'attendancePunches/p1')));
    await assertFails(getDoc(doc(ctx(W1), 'systemSettings/attendance')));
    await assertSucceeds(getDoc(doc(ctx(W1), 'systemSettings/billing')));
  });
});
