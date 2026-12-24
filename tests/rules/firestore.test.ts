import { readFileSync } from 'node:fs';
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import { initializeTestEnvironment, assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, query, where, deleteDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;

const GM = { uid: 'u_gm', token: { role: 'gm', eid: 'e_gm', rid: 'r1', email: 'owner@example.com' } };
const MGR = { uid: 'u_mgr', token: { role: 'manager', eid: 'e_mgr', rid: 'r1' } };
const CAP = { uid: 'u_cap', token: { role: 'supervisor', eid: 'e_cap', rid: 'r1' } };
const W1 = { uid: 'u_w1', token: { role: 'staff', eid: 'e_w1', rid: 'r1' } };
const W2 = { uid: 'u_w2', token: { role: 'staff', eid: 'e_w2', rid: 'r1' } };
const OTHER_GM = { uid: 'u_x', token: { role: 'gm', eid: 'e_gm', rid: 'r2' } };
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
    await setDoc(doc(db, 'restaurants/r1/employees/e_w1'), { fullName: 'W1', supervisorId: 'e_cap', accessRole: 'staff' });
    await setDoc(doc(db, 'restaurants/r1/employees/e_w2'), { fullName: 'W2', supervisorId: 'e_other', accessRole: 'staff' });
    await setDoc(doc(db, 'restaurants/r1/employees/e_cap'), { fullName: 'Cap', supervisorId: 'e_mgr', accessRole: 'supervisor' });
    await setDoc(doc(db, 'restaurants/r1/monthlyKPI/e_w1_2026-11'), { employeeId: 'e_w1', supervisorId: 'e_cap', month: '2026-11', result: { total: 80 } });
    await setDoc(doc(db, 'restaurants/r1/monthlyKPI/e_w2_2026-11'), { employeeId: 'e_w2', supervisorId: 'e_other', month: '2026-11', result: { total: 60 } });
    await setDoc(doc(db, 'restaurants/r1/questionBank/q1'), { prompt: 'x', correct: 1, status: 'approved' });
    await setDoc(doc(db, 'restaurants/r1/examKeys/s1'), { key: [] });
    await setDoc(doc(db, 'restaurants/r1/examSessions/s1'), { employeeId: 'e_w1', supervisorId: 'e_cap', status: 'in_progress' });
    await setDoc(doc(db, 'restaurants/r1/surpriseAssessments/sp1'), { employeeId: 'e_w1', supervisorId: 'e_cap', status: 'assigned' });
    await setDoc(doc(db, 'restaurants/r1/surpriseAssessments/sp2'), { employeeId: 'e_w1', supervisorId: 'e_cap', status: 'completed' });
    await setDoc(doc(db, 'restaurants/r1/notifications/n1'), { uid: 'u_w1', titleAr: 'x', read: false });
    await setDoc(doc(db, 'restaurants/r1/trainingProgress/e_w1'), { xp: 100, badges: ['menu_expert'], cards: {}, lessonsDone: {}, exercisesDone: {} });
    await setDoc(doc(db, 'restaurants/r1/attendancePunches/p1'), { employeeId: 'e_w1' });
    await setDoc(doc(db, 'restaurants/r1/systemSettings/billing'), { serviceRatePercent: 12 });
    await setDoc(doc(db, 'restaurants/r1/systemSettings/attendance'), { admsEnabled: false });
    await setDoc(doc(db, 'restaurants/r1/auditLogs/a1'), { action: 'x' });
    await setDoc(doc(db, 'restaurants/r1/users/u_w1'), { role: 'staff' });
  });
});

describe('authentication & identity', () => {
  it('blocks unauthenticated and not-yet-approved users', async () => {
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'restaurants/r1/employees/e_w1')));
    await assertFails(getDoc(doc(ctx(PENDING), 'restaurants/r1/employees/e_w1')));
    await assertFails(getDoc(doc(ctx(PENDING), 'restaurants/r1/systemSettings/billing')));
  });
  it('the owner\'s public settings are readable by anyone and writable by nobody', async () => {
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'servioMeta/public')));
    await assertFails(setDoc(doc(ctx(GM), 'servioMeta/public'), { theme: null }));
    await assertFails(getDoc(doc(ctx(GM), 'servioMeta/keys')));
    // feedback goes to the platform owner only: no restaurant user (even the GM) can read or write it directly
    await assertFails(getDoc(doc(ctx(GM), 'servioMeta/platform/feedback/x')));
    await assertFails(setDoc(doc(ctx(GM), 'servioMeta/platform/feedback/x'), { text: 'hi' }));
  });
  it('nobody can grant themselves a role by writing Firestore', async () => {
    await assertFails(setDoc(doc(ctx(W1), 'restaurants/r1/users/u_w1'), { role: 'gm' }));
    await assertFails(updateDoc(doc(ctx(W1), 'restaurants/r1/employees/e_w1'), { accessRole: 'gm' }));
    await assertFails(setDoc(doc(ctx(PENDING), 'restaurants/r1/users/u_new'), { role: 'gm' }));
    await assertFails(setDoc(doc(ctx(GM), 'restaurants/r1/employees/e_w1'), { accessRole: 'gm' })); // even GM writes go through functions
  });
});

describe('employee privacy', () => {
  it('staff read only their own records', async () => {
    await assertSucceeds(getDoc(doc(ctx(W1), 'restaurants/r1/employees/e_w1')));
    await assertFails(getDoc(doc(ctx(W1), 'restaurants/r1/employees/e_w2')));
    await assertSucceeds(getDoc(doc(ctx(W1), 'restaurants/r1/monthlyKPI/e_w1_2026-11')));
    await assertFails(getDoc(doc(ctx(W1), 'restaurants/r1/monthlyKPI/e_w2_2026-11')));
    await assertFails(getDocs(collection(ctx(W1), 'restaurants/r1/monthlyKPI')));
    await assertSucceeds(getDocs(query(collection(ctx(W1), 'restaurants/r1/monthlyKPI'), where('employeeId', '==', 'e_w1'))));
  });
  it('captains read their assigned team only', async () => {
    await assertSucceeds(getDoc(doc(ctx(CAP), 'restaurants/r1/employees/e_w1')));
    await assertFails(getDoc(doc(ctx(CAP), 'restaurants/r1/employees/e_w2')));
    await assertSucceeds(getDocs(query(collection(ctx(CAP), 'restaurants/r1/monthlyKPI'), where('supervisorId', '==', 'e_cap'))));
    await assertFails(getDocs(query(collection(ctx(CAP), 'restaurants/r1/monthlyKPI'), where('supervisorId', '==', 'e_other'))));
    await assertSucceeds(getDoc(doc(ctx(CAP), 'restaurants/r1/trainingProgress/e_w1')));
  });
  it('managers read everything employee-related', async () => {
    await assertSucceeds(getDocs(collection(ctx(MGR), 'restaurants/r1/monthlyKPI')));
    await assertSucceeds(getDoc(doc(ctx(MGR), 'restaurants/r1/employees/e_w2')));
    await assertSucceeds(getDoc(doc(ctx(MGR), 'restaurants/r1/auditLogs/a1')));
    await assertFails(getDoc(doc(ctx(W1), 'restaurants/r1/auditLogs/a1')));
  });
});

describe('official records are server-written only', () => {
  it('rejects client writes to scores, evaluations and attendance', async () => {
    await assertFails(updateDoc(doc(ctx(W1), 'restaurants/r1/monthlyKPI/e_w1_2026-11'), { 'result.total': 100 }));
    await assertFails(updateDoc(doc(ctx(MGR), 'restaurants/r1/monthlyKPI/e_w1_2026-11'), { locked: false }));
    await assertFails(setDoc(doc(ctx(CAP), 'restaurants/r1/practicalAssessments/x'), { employeeId: 'e_w1', percent: 100 }));
    await assertFails(updateDoc(doc(ctx(W1), 'restaurants/r1/examSessions/s1'), { status: 'graded' }));
    await assertFails(setDoc(doc(ctx(MGR), 'restaurants/r1/attendanceDays/e_w1_2026-11-01'), { employeeId: 'e_w1' }));
    await assertFails(deleteDoc(doc(ctx(GM), 'restaurants/r1/auditLogs/a1')));
  });
});

describe('exam integrity', () => {
  it('daily training: own (even missing) stats readable, others and answer keys hidden', async () => {
    await assertSucceeds(getDoc(doc(ctx(W1), 'restaurants/r1/dailyStats/e_w1_2026-12')));
    await assertSucceeds(getDoc(doc(ctx(W1), 'restaurants/r1/dailyTotals/e_w1')));
    await assertFails(getDoc(doc(ctx(W1), 'restaurants/r1/dailyStats/e_w2_2026-12')));
    await assertFails(getDoc(doc(ctx(W1), 'restaurants/r1/dailyTotals/e_w2')));
    await assertFails(getDoc(doc(ctx(W1), 'restaurants/r1/dailyDrillKeys/e_w1_2026-12-01')));
    await assertFails(setDoc(doc(ctx(W1), 'restaurants/r1/dailyStats/e_w1_2026-12'), { days: 30, correct: 150, total: 150 }));
    await assertSucceeds(getDoc(doc(ctx(MGR), 'restaurants/r1/dailyTotals/e_w2')));
  });
  it('skill map and floor challenges: server-written, own or scoped reads only', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'restaurants/r1/floorChallenges/e_w2_2026-W50'), { employeeId: 'e_w2', supervisorId: 'e_cap', status: 'claimed' });
    });
    await assertSucceeds(getDoc(doc(ctx(W1), 'restaurants/r1/skillStats/e_w1')));
    await assertFails(getDoc(doc(ctx(W1), 'restaurants/r1/skillStats/e_w2')));
    await assertFails(setDoc(doc(ctx(W1), 'restaurants/r1/skillStats/e_w1'), { skills: { menu: { n: 99, correct: 99 } } }));
    await assertFails(getDoc(doc(ctx(W1), 'restaurants/r1/floorChallenges/e_w2_2026-W50')));
    await assertFails(updateDoc(doc(ctx(W2), 'restaurants/r1/floorChallenges/e_w2_2026-W50'), { status: 'confirmed' }));
    await assertFails(updateDoc(doc(ctx(CAP), 'restaurants/r1/floorChallenges/e_w2_2026-W50'), { status: 'confirmed' }));
    await assertSucceeds(getDoc(doc(ctx(MGR), 'restaurants/r1/skillStats/e_w2')));
  });
  it('answer keys and the question bank are hidden from employees', async () => {
    await assertFails(getDoc(doc(ctx(W1), 'restaurants/r1/questionBank/q1')));
    await assertFails(getDoc(doc(ctx(W1), 'restaurants/r1/examKeys/s1')));
    await assertFails(getDoc(doc(ctx(GM), 'restaurants/r1/examKeys/s1')));
    await assertSucceeds(getDoc(doc(ctx(MGR), 'restaurants/r1/questionBank/q1')));
  });
  it('sessions are visible to the owner, their captain and managers', async () => {
    await assertSucceeds(getDoc(doc(ctx(W1), 'restaurants/r1/examSessions/s1')));
    await assertFails(getDoc(doc(ctx(W2), 'restaurants/r1/examSessions/s1')));
    await assertSucceeds(getDoc(doc(ctx(CAP), 'restaurants/r1/examSessions/s1')));
  });
  it('surprise assessments stay hidden from the employee until completed', async () => {
    await assertFails(getDoc(doc(ctx(W1), 'restaurants/r1/surpriseAssessments/sp1')));
    await assertSucceeds(getDoc(doc(ctx(W1), 'restaurants/r1/surpriseAssessments/sp2')));
    await assertSucceeds(getDoc(doc(ctx(CAP), 'restaurants/r1/surpriseAssessments/sp1')));
  });
});

describe('practice progress (client-writable, constrained)', () => {
  const base = { cards: {}, lessonsDone: {}, exercisesDone: {} };
  it('allows normal owner updates', async () => {
    await assertSucceeds(setDoc(doc(ctx(W1), 'restaurants/r1/trainingProgress/e_w1'), { ...base, xp: 150, xpToday: 50, badges: ['menu_expert', 'rush_hero'] }));
  });
  it('rejects XP farming, badge forging and writing others', async () => {
    await assertFails(setDoc(doc(ctx(W1), 'restaurants/r1/trainingProgress/e_w1'), { ...base, xp: 5000, badges: ['menu_expert'] }));
    await assertFails(setDoc(doc(ctx(W1), 'restaurants/r1/trainingProgress/e_w1'), { ...base, xp: 90, badges: ['menu_expert'] }));
    await assertFails(setDoc(doc(ctx(W1), 'restaurants/r1/trainingProgress/e_w1'), { ...base, xp: 110, badges: ['menu_expert', 'ambassador_of_happiness'] }));
    await assertFails(setDoc(doc(ctx(W1), 'restaurants/r1/trainingProgress/e_w1'), { ...base, xp: 110, badges: [] }));
    await assertFails(setDoc(doc(ctx(W1), 'restaurants/r1/trainingProgress/e_w2'), { ...base, xp: 10, badges: [] }));
    await assertFails(setDoc(doc(ctx(W1), 'restaurants/r1/trainingProgress/e_w1'), { ...base, xp: 110, badges: ['menu_expert'], kpiScore: 100 }));
  });
});

describe('misc', () => {
  it('notifications are private; raw punches & attendance settings are managers only', async () => {
    await assertSucceeds(getDoc(doc(ctx(W1), 'restaurants/r1/notifications/n1')));
    await assertFails(getDoc(doc(ctx(W2), 'restaurants/r1/notifications/n1')));
    await assertFails(updateDoc(doc(ctx(W1), 'restaurants/r1/notifications/n1'), { read: true }));
    await assertFails(getDoc(doc(ctx(W1), 'restaurants/r1/attendancePunches/p1')));
    await assertSucceeds(getDoc(doc(ctx(MGR), 'restaurants/r1/attendancePunches/p1')));
    await assertFails(getDoc(doc(ctx(W1), 'restaurants/r1/systemSettings/attendance')));
    await assertSucceeds(getDoc(doc(ctx(W1), 'restaurants/r1/systemSettings/billing')));
  });
});

describe('restaurant isolation (IVRA)', () => {
  it('a manager of another restaurant cannot read anything here', async () => {
    await assertFails(getDoc(doc(ctx(OTHER_GM), 'restaurants/r1/employees/e_w1')));
    await assertFails(getDoc(doc(ctx(OTHER_GM), 'restaurants/r1/systemSettings/billing')));
    await assertFails(getDocs(collection(ctx(OTHER_GM), 'restaurants/r1/monthlyKPI')));
    await assertFails(getDoc(doc(ctx(OTHER_GM), 'restaurants/r1')));
  });
  it('members read their own restaurant doc and own membership only', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'restaurants/r1'), { name: 'R1' });
      await setDoc(doc(c.firestore(), 'memberships/u_w1'), { rid: 'r1', status: 'active' });
      await setDoc(doc(c.firestore(), 'joinCodes/ABC123'), { rid: 'r1' });
    });
    await assertSucceeds(getDoc(doc(ctx(W1), 'restaurants/r1')));
    await assertSucceeds(getDoc(doc(ctx(W1), 'memberships/u_w1')));
    await assertFails(getDoc(doc(ctx(W2), 'memberships/u_w1')));
    await assertFails(getDoc(doc(ctx(W1), 'joinCodes/ABC123')));
    await assertFails(setDoc(doc(ctx(PENDING), 'memberships/u_new'), { rid: 'r1', status: 'active' }));
  });
  it('old root-level paths are closed', async () => {
    await assertFails(getDoc(doc(ctx(GM), 'employees/e_w1')));
  });
});

describe('branch managers (claim br)', () => {
  const BR = { uid: 'u_br', token: { role: 'manager', eid: 'e_br', rid: 'r1', br: 'b2' } };
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await setDoc(doc(db, 'restaurants/r1/employees/e_b2'), { fullName: 'B2 waiter', accessRole: 'staff', branchId: 'b2' });
      await setDoc(doc(db, 'restaurants/r1/employees/e_b2/history/h1'), { kind: 'transfer' });
      await setDoc(doc(db, 'restaurants/r1/employees/e_w1/history/h1'), { kind: 'transfer' });
      await setDoc(doc(db, 'restaurants/r1/monthlyKPI/e_b2_2026-11'), { employeeId: 'e_b2', month: '2026-11', branchId: 'b2' });
      await setDoc(doc(db, 'restaurants/r1/attendanceDays/e_b2_2026-11-01'), { employeeId: 'e_b2', date: '2026-11-01', branchId: 'b2' });
      await setDoc(doc(db, 'restaurants/r1/attendanceDays/e_w1_2026-11-01'), { employeeId: 'e_w1', date: '2026-11-01', branchId: 'saada-main' });
      await setDoc(doc(db, 'restaurants/r1/trainingProgress/e_b2'), { xp: 10, badges: [], cards: {}, branchId: 'b2' });
      await setDoc(doc(db, 'restaurants/r1/systemSettings/pay'), { employeeRates: { e_w1: { base: 9000 } } });
    });
  });
  it('reads his branch only: people, records, history', async () => {
    const db = ctx(BR);
    await assertSucceeds(getDoc(doc(db, 'restaurants/r1/employees/e_b2')));
    await assertSucceeds(getDoc(doc(db, 'restaurants/r1/employees/e_b2/history/h1')));
    await assertSucceeds(getDoc(doc(db, 'restaurants/r1/monthlyKPI/e_b2_2026-11')));
    await assertSucceeds(getDoc(doc(db, 'restaurants/r1/attendanceDays/e_b2_2026-11-01')));
    await assertSucceeds(getDoc(doc(db, 'restaurants/r1/trainingProgress/e_b2')));
    // the main branch (records without a branch count as main)
    await assertFails(getDoc(doc(db, 'restaurants/r1/employees/e_w1')));
    await assertFails(getDoc(doc(db, 'restaurants/r1/employees/e_w1/history/h1')));
    await assertFails(getDoc(doc(db, 'restaurants/r1/monthlyKPI/e_w1_2026-11')));
    await assertFails(getDoc(doc(db, 'restaurants/r1/attendanceDays/e_w1_2026-11-01')));
    await assertFails(getDoc(doc(db, 'restaurants/r1/trainingProgress/e_w1')));
    await assertFails(getDoc(doc(db, 'restaurants/r1/attendancePunches/p1')));
  });
  it('lists only with his branch filter; never salaries, audit log or accounts', async () => {
    const db = ctx(BR);
    await assertSucceeds(getDocs(query(collection(db, 'restaurants/r1/employees'), where('branchId', '==', 'b2'))));
    await assertSucceeds(getDocs(query(collection(db, 'restaurants/r1/monthlyKPI'), where('branchId', '==', 'b2'), where('month', '==', '2026-11'))));
    await assertFails(getDocs(collection(db, 'restaurants/r1/employees')));
    await assertFails(getDocs(query(collection(db, 'restaurants/r1/monthlyKPI'), where('month', '==', '2026-11'))));
    await assertFails(getDocs(query(collection(db, 'restaurants/r1/employees'), where('branchId', '==', 'saada-main'))));
    await assertFails(getDoc(doc(db, 'restaurants/r1/systemSettings/pay')));
    await assertFails(getDoc(doc(db, 'restaurants/r1/auditLogs/a1')));
    await assertFails(getDoc(doc(db, 'restaurants/r1/users/u_w1')));
  });
  it('GM and managers of all branches are not affected', async () => {
    for (const u of [GM, MGR]) {
      const db = ctx(u);
      await assertSucceeds(getDocs(collection(db, 'restaurants/r1/employees')));
      await assertSucceeds(getDoc(doc(db, 'restaurants/r1/monthlyKPI/e_b2_2026-11')));
      await assertSucceeds(getDoc(doc(db, 'restaurants/r1/systemSettings/pay')));
      await assertSucceeds(getDoc(doc(db, 'restaurants/r1/employees/e_w1/history/h1')));
    }
  });
  it('the phone may keep or drop the stamped branch of its progress, never change it', async () => {
    const b2 = ctx({ uid: 'u_b2', token: { role: 'staff', eid: 'e_b2', rid: 'r1' } });
    const base = { xp: 20, badges: [], cards: {} };
    await assertSucceeds(setDoc(doc(b2, 'restaurants/r1/trainingProgress/e_b2'), { ...base, branchId: 'b2' }));
    await assertSucceeds(setDoc(doc(b2, 'restaurants/r1/trainingProgress/e_b2'), { ...base, xp: 30 }));
    await assertFails(setDoc(doc(b2, 'restaurants/r1/trainingProgress/e_b2'), { ...base, xp: 40, branchId: 'saada-main' }));
  });
});
