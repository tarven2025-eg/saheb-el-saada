/**
 * One-time, automatic move of the original single-restaurant data (root collections) into
 * restaurants/saada (Saheb El Saada, lifetime plan). COPY only — root data is kept as a backup.
 * Runs on the first sign-in after the Brigenza release; concurrent callers wait for it.
 */
import { gdb, auth, FieldValue } from './common';
import type { CollectionReference } from 'firebase-admin/firestore';

const RID = 'saada';
const JOIN = 'SAADA2026';
const ADMIN_EMAIL = 'tarven2050@gmail.com'; // Saheb El Saada's own manager account (the platform owner uses another)
const GLOBAL = new Set(['restaurants', 'memberships', 'joinCodes', 'billingEvents', 'servioMeta']);
const flag = () => gdb.collection('servioMeta').doc('legacyMigration');

async function copyTree(src: CollectionReference, dst: CollectionReference): Promise<number> {
  let n = 0;
  const snap = await src.get();
  let batch = gdb.batch(); let k = 0;
  for (const d of snap.docs) {
    batch.set(dst.doc(d.id), d.data());
    n++; if (++k === 400) { await batch.commit(); batch = gdb.batch(); k = 0; }
    for (const sub of await d.ref.listCollections()) n += await copyTree(sub, dst.doc(d.id).collection(sub.id));
  }
  if (k) await batch.commit();
  return n;
}

async function run() {
  const root = gdb.collection('restaurants').doc(RID);
  const legacy = (await gdb.listCollections()).filter((c) => !GLOBAL.has(c.id));
  let total = 0;
  for (const c of legacy) total += await copyTree(c, root.collection(c.id));
  const owner = (await gdb.collection('employees').where('accessRole', '==', 'gm').limit(1).get()).docs[0];
  await root.set({
    name: 'صاحب السعادة – مسرح ومطعم', joinCode: JOIN, codePrefix: 'SS', ownerUid: owner?.get('uid') ?? null, ownerEmail: ADMIN_EMAIL,
    plan: { tier: 'lifetime', status: 'lifetime', trialEndsAtMs: null, paidThroughMs: null, extraBranches: 0 }, branchCount: 1,
    setup: { status: 'done' }, createdAt: FieldValue.serverTimestamp(),
  }, { merge: true });
  await gdb.collection('joinCodes').doc(JOIN).set({ rid: RID, branchId: 'saada-main' });

  for (const e of (await root.collection('employees').where('uid', '!=', null).get()).docs) {
    const uid = e.get('uid') as string; const role = e.get('accessRole'); const st = e.get('status');
    if (!uid || !role || st === 'suspended' || st === 'left') continue;
    await gdb.collection('memberships').doc(uid).set({ rid: RID, status: 'active', role, eid: e.id, updatedAt: FieldValue.serverTimestamp() });
    try { await auth.setCustomUserClaims(uid, { role, eid: e.id, rid: RID }); } catch (err) { console.warn('claims', uid, err); }
  }
  // pending join requests keep waiting for the manager inside the restaurant
  for (const q of (await root.collection('accessRequests').where('status', '==', 'pending').get()).docs) {
    await gdb.collection('memberships').doc(q.id).set({ rid: RID, status: 'pending', role: null, eid: null, match: q.get('match') ?? null, matchedName: q.get('matchedName') ?? null, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  }

  // Management account of Saheb El Saada
  const emps = root.collection('employees');
  const already = (await emps.where('email', '==', ADMIN_EMAIL).limit(1).get()).docs[0];
  const eRef = already ? already.ref : emps.doc();
  if (!already) await eRef.set({
    employeeCode: 'SS-ADMIN', fullName: 'إدارة صاحب السعادة', email: ADMIN_EMAIL, photoURL: null, positionId: 'general_manager', department: 'management', family: 'management',
    accessRole: 'gm', branchId: 'saada-main', employmentDate: null, supervisorId: null, shiftId: null, weeklyOffDays: [], deviceUserId: null,
    status: 'invited', uid: null, careerLevel: 'trainee', phone: null, notes: null, isDemo: false, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: 'migration',
  });
  else await eRef.update({ accessRole: 'gm', updatedAt: FieldValue.serverTimestamp() });
  let admin = null; try { admin = await auth.getUserByEmail(ADMIN_EMAIL); } catch { /* not signed up yet */ }
  const adminLinkedElsewhere = admin ? (await gdb.collection('memberships').doc(admin.uid).get()).exists : false;
  if (admin && (!already || already.get('uid') === admin.uid || !already.get('uid')) && !adminLinkedElsewhere) {
    await eRef.update({ uid: admin.uid, status: 'active' });
    await gdb.collection('memberships').doc(admin.uid).set({ rid: RID, status: 'active', role: 'gm', eid: eRef.id, updatedAt: FieldValue.serverTimestamp() });
    await auth.setCustomUserClaims(admin.uid, { role: 'gm', eid: eRef.id, rid: RID });
  } else if (!already?.get('uid')) {
    await root.collection('invites').add({ email: ADMIN_EMAIL, employeeId: eRef.id, status: 'pending', createdBy: 'migration', createdByName: 'Brigenza', createdAt: FieldValue.serverTimestamp(), expiresAtMs: Date.now() + 365 * 86400000 });
  }
  return total;
}

let done = false;
export async function ensureLegacyMigrated() {
  if (done) return;
  const f = await flag().get();
  if (f.get('status') === 'done') { done = true; return; }
  let mine = false;
  try { await flag().create({ status: 'running', startedAt: Date.now() }); mine = true; } catch { /* someone else is running it */ }
  if (!mine && f.exists && f.get('status') === 'running' && Date.now() - (f.get('startedAt') as number) > 8 * 60000) {
    await flag().set({ status: 'running', startedAt: Date.now() }); mine = true; // stale lock
  }
  if (mine) {
    try { const n = await run(); await flag().set({ status: 'done', docs: n, finishedAt: Date.now() }); done = true; }
    catch (e) { await flag().delete(); throw e; }
    return;
  }
  for (let i = 0; i < 100; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    if ((await flag().get()).get('status') === 'done') { done = true; return; }
  }
}
