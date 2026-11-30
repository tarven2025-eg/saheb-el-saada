#!/usr/bin/env node
/**
 * Seeds the LOCAL EMULATORS ONLY with clearly-labelled demo data, through the
 * same Cloud Functions the app uses. Refuses to run against a real project.
 *
 *   npm run emulators            (terminal 1)
 *   npm run seed:demo            (terminal 2)
 *
 * Demo employees are named "تجريبي" and flagged isDemo. Never use in production.
 */
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithCredential, GoogleAuthProvider } from 'firebase/auth';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { getFirestore, connectFirestoreEmulator, collection, getDocs, query, where, doc, setDoc } from 'firebase/firestore';

const PROJECT = process.env.SEED_PROJECT || 'demo-saheb';
if (!PROJECT.startsWith('demo-')) { console.error('Refusing to seed a non-demo project.'); process.exit(1); }
const HOST = '127.0.0.1';
let n = 0;

async function as(email, name) {
  const app = initializeApp({ apiKey: 'demo-key', projectId: PROJECT, appId: 'demo-app', authDomain: `${PROJECT}.firebaseapp.com` }, `seed${n++}`);
  const auth = getAuth(app); connectAuthEmulator(auth, `http://${HOST}:9099`, { disableWarnings: true });
  const db = getFirestore(app); connectFirestoreEmulator(db, HOST, 8080);
  const fns = getFunctions(app, 'europe-west1'); connectFunctionsEmulator(fns, HOST, 5001);
  await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: `sub-${email}`, email, email_verified: true, name })));
  const call = async (fn, data) => (await httpsCallable(fns, fn, { timeout: 300000 })(data ?? {})).data;
  const s = await call('syncAccount');
  if (s.claimsChanged) await auth.currentUser.getIdToken(true);
  const claims = (await auth.currentUser.getIdTokenResult()).claims;
  return { call, db, eid: claims.eid };
}

const pad = (x) => String(x).padStart(2, '0');
const now = new Date();
const month = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
const today = now.getDate();
const date = (d) => `${month}-${pad(d)}`;

const gm = await as('tarven1900@gmail.com', 'المدير العام');
console.log('GM ready', gm.eid);

const people = [
  { key: 'cap', fullName: 'كابتن تجريبي – أحمد', email: 'demo.captain@example.com', positionId: 'captain', accessRole: 'supervisor', deviceUserId: '101' },
  { key: 'w1', fullName: 'ويتر تجريبي – محمود', email: 'demo.waiter1@example.com', positionId: 'waiter', accessRole: 'staff', deviceUserId: '102' },
  { key: 'w2', fullName: 'ويتر تجريبي – سارة', email: 'demo.waiter2@example.com', positionId: 'waiter', accessRole: 'staff', deviceUserId: '103' },
  { key: 'bus', fullName: 'باسر تجريبي – كريم', email: 'demo.busser@example.com', positionId: 'busser', accessRole: 'staff', deviceUserId: '104' },
  { key: 'cash', fullName: 'كاشير تجريبي – منى', email: 'demo.cashier@example.com', positionId: 'cashier', accessRole: 'staff', deviceUserId: '105' },
  { key: 'chef', fullName: 'شيف تجريبي – حسن', email: 'demo.chef@example.com', positionId: 'chef_de_partie', accessRole: 'staff', deviceUserId: '106' },
];
const { id: dayShift } = await gm.call('upsertShift', { shift: { nameAr: 'صباحي', start: '10:00', end: '18:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 30, overtimeAfterMinutes: 15 } });
const { id: nightShift } = await gm.call('upsertShift', { shift: { nameAr: 'مسائي (عروض)', start: '18:00', end: '02:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 30, overtimeAfterMinutes: 15 } });
const ids = {};
for (const p of people) {
  const { key, ...data } = p;
  const r = await gm.call('createEmployee', { ...data, invite: true, isDemo: true, supervisorId: key === 'cap' ? gm.eid : ids.cap, shiftId: key === 'w2' || key === 'cap' ? nightShift : dayShift, weeklyOffDays: [5], employmentDate: '2025-06-01' });
  ids[key] = r.id;
}
console.log('Employees', ids);

await gm.call('generateQuestionDrafts', { source: 'menu' });
await gm.call('generateQuestionDrafts', { source: 'academy' });
const qs = await getDocs(collection(gm.db, 'questionBank'));
const qids = qs.docs.map((d) => d.id);
for (let i = 0; i < qids.length; i += 400) await gm.call('setQuestionStatus', { ids: qids.slice(i, i + 400), status: 'approved' });
console.log('Questions approved', qids.length);

const monthly = await gm.call('upsertExamTemplate', { template: { titleAr: 'الاختبار الشهري (تجريبي)', kind: 'monthly', mode: 'official', roleFamilies: ['all'], pools: [{ competency: 'menu', difficulty: 1, count: 4 }, { competency: 'menu', difficulty: 2, count: 4 }, { competency: 'menu', difficulty: 3, count: 2 }, { competency: 'service', count: 2 }, { competency: 'haccp', count: 2 }], durationSeconds: 900, passingPercent: 70, maxAttempts: 1, oralFollowUps: 1, reviewAfterSubmit: true } });
await gm.call('upsertExamTemplate', { template: { titleAr: 'تحدي ساعة الذروة الرسمي', kind: 'rush', mode: 'official', roleFamilies: ['all'], pools: [{ competency: 'menu', difficulty: 1, count: 10 }, { competency: 'menu', difficulty: 2, count: 10 }], durationSeconds: 60, passingPercent: 50, maxAttempts: 1, oralFollowUps: 0 } });
await gm.call('upsertExamTemplate', { template: { titleAr: 'الاختبار النهائي – سفير السعادة', kind: 'final', mode: 'official', roleFamilies: ['all'], supervisedOnly: true, pools: [{ competency: 'menu', count: 8 }, { competency: 'service', count: 4 }, { competency: 'guest_last', count: 4 }, { competency: 'sales', count: 4 }, { competency: 'haccp', count: 5 }], durationSeconds: 1800, passingPercent: 80, maxAttempts: 2, oralFollowUps: 2 } });

// Attendance (manual-import mode) for the current month so far
const lines = ['AC-No.,Name,Time,State'];
for (const p of people) {
  for (let d = 1; d < today; d++) {
    const wd = new Date(`${date(d)}T00:00:00Z`).getUTCDay();
    if (wd === 5) continue;
    if ((d * p.deviceUserId.length + Number(p.deviceUserId)) % 13 === 0) continue; // a few absences
    const night = p.key === 'w2' || p.key === 'cap';
    const lateMin = (d + Number(p.deviceUserId)) % 7 === 0 ? 25 : (d % 3);
    const inT = night ? `18:${pad(lateMin)}` : `10:${pad(lateMin)}`;
    lines.push(`${p.deviceUserId},${p.key},${date(d)} ${inT}:00,C/In`);
    if ((d + Number(p.deviceUserId)) % 11 === 0) continue; // missing out punch
    if (night) { const next = new Date(`${date(d)}T00:00:00Z`); next.setUTCDate(next.getUTCDate() + 1); lines.push(`${p.deviceUserId},${p.key},${next.toISOString().slice(0, 10)} 02:0${d % 9}:00,C/Out`); }
    else lines.push(`${p.deviceUserId},${p.key},${date(d)} 18:${pad((d * 7) % 50)}:00,C/Out`);
  }
}
if (lines.length > 1) console.log('Attendance import', await gm.call('importAttendanceCsv', { csvText: lines.join('\n'), fileName: 'demo.csv', deviceId: 'DEMO-CSV' }));

// Captain observations
const cap = await as('demo.captain@example.com', 'كابتن تجريبي');
const waiterComps = ['guest_greeting', 'menu_knowledge', 'order_accuracy', 'service_sequence', 'complaint_handling', 'communication', 'teamwork', 'appearance_hygiene'];
for (const [k, base] of [['w1', 4], ['w2', 3], ['bus', 4]]) {
  const tpl = k === 'bus' ? 'busboy' : 'waiter';
  const comps = tpl === 'waiter' ? waiterComps : null;
  const ratings = comps ? comps.map((c, i) => ({ competencyId: c, rating: Math.max(1, Math.min(5, base + ((i % 3) - 1))), evidence: 'ملاحظة تجريبية' })) : [{ competencyId: 'busboy_teamwork', rating: base }, { competencyId: 'busboy_appearance', rating: base + 1 }];
  await cap.call('submitPracticalAssessment', { employeeId: ids[k], templateId: tpl, type: 'observation', date: date(Math.max(1, today - 1)), shift: 'مسائي', ratings, observedSkill: 'خدمة الطاولات (تجريبي)', specificBehavior: 'سلوك تجريبي للعرض فقط', recommendation: 'مراجعة الخطوات الخمس عشرة' });
}

// Waiters take the monthly exam + practice progress
for (const [email, name, eidKey, pick] of [['demo.waiter1@example.com', 'ويتر 1', 'w1', 0], ['demo.waiter2@example.com', 'ويتر 2', 'w2', 1]]) {
  const w = await as(email, name);
  const { sessionId } = await w.call('startExam', { templateId: monthly.id });
  const s = (await getDocs(query(collection(w.db, 'examSessions'), where('employeeId', '==', ids[eidKey])))).docs.find((d) => d.id === sessionId);
  const answers = Object.fromEntries(s.get('questions').map((q, i) => [q.qid, q.type === 'tf' ? true : (i + pick) % (q.choices?.length || 2)]));
  console.log(name, 'exam', await w.call('submitExam', { sessionId, answers }));
  await setDoc(doc(w.db, 'trainingProgress', ids[eidKey]), { xp: 380, xpDay: '2000-01-01', xpToday: 0, badges: [], cards: {}, lessonsDone: { service_styles: date(1), last_method: date(2) }, exercisesDone: {} });
}

await gm.call('runWeeklyTrainingNow');
console.log('KPI', await gm.call('computeMonthlyKpi', { month }));
console.log('Demo seed complete. Sign in on the emulator UI with any of the demo emails.');
process.exit(0);
