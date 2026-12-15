/**
 * One-time Brigenza migration: COPY the current single-restaurant data (root collections)
 * into restaurants/saada/…, create the restaurant doc, join code and memberships, and add `rid` to claims.
 * Root data is left untouched (copy, not move) so nothing is lost; delete it later by hand once verified.
 *
 *   GOOGLE_APPLICATION_CREDENTIALS=key.json node scripts/migrate-to-tenants.mjs --project <id> [--dry]
 *   (emulator: FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node … --project demo-saheb)
 */
import { createRequire } from 'node:module';
const require = createRequire(new URL('../functions/package.json', import.meta.url));
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');

const args = process.argv.slice(2);
const project = args[args.indexOf('--project') + 1];
const DRY = args.includes('--dry');
const RID = 'saada';
const JOIN = 'SAADA2026';
/** Saheb El Saada's management account (restaurant owner inside Brigenza). */
const ADMIN_EMAIL = 'tarven2025@gmail.com';
const GLOBAL = new Set(['restaurants', 'memberships', 'joinCodes', 'billingEvents']);

initializeApp({ projectId: project });
const db = getFirestore();
const auth = getAuth();
const root = db.collection('restaurants').doc(RID);

async function copyTree(src, dst) {
  let n = 0;
  const snap = await src.get();
  let batch = db.batch(); let k = 0;
  for (const d of snap.docs) {
    if (!DRY) batch.set(dst.doc(d.id), d.data());
    n++; if (++k === 400) { if (!DRY) await batch.commit(); batch = db.batch(); k = 0; }
    for (const sub of await d.ref.listCollections()) n += await copyTree(sub, dst.doc(d.id).collection(sub.id));
  }
  if (k && !DRY) await batch.commit();
  return n;
}

const cols = (await db.listCollections()).filter((c) => !GLOBAL.has(c.id));
let total = 0;
for (const c of cols) { const n = await copyTree(c, root.collection(c.id)); total += n; console.log(`${c.id}: ${n}`); }

const owner = (await db.collection('employees').where('accessRole', '==', 'gm').limit(1).get()).docs[0];
if (!DRY) {
  await root.set({
    name: 'صاحب السعادة – مسرح ومطعم', joinCode: JOIN, codePrefix: 'SS', ownerUid: owner?.get('uid') ?? null, ownerEmail: ADMIN_EMAIL,
    plan: { tier: 'lifetime', status: 'lifetime', trialEndsAtMs: null, paidThroughMs: null, extraBranches: 0 }, branchCount: 1,
    setup: { status: 'done' }, createdAt: FieldValue.serverTimestamp(),
  }, { merge: true });
  await db.collection('joinCodes').doc(JOIN).set({ rid: RID, branchId: 'saada-main' });
}

const linked = (await db.collection('employees').where('uid', '!=', null).get()).docs;
for (const e of linked) {
  const uid = e.get('uid'); const role = e.get('accessRole'); const st = e.get('status');
  if (!uid || !role || st === 'suspended' || st === 'left') continue;
  if (!DRY) {
    await db.collection('memberships').doc(uid).set({ rid: RID, status: 'active', role, eid: e.id, updatedAt: FieldValue.serverTimestamp() });
    try { await auth.setCustomUserClaims(uid, { role, eid: e.id, rid: RID }); } catch (err) { console.warn('claims', uid, err.message); }
  }
}
// Management account: linked now if it already signed in, otherwise invited (links itself on first Google sign-in).
const emps = root.collection('employees');
const already = (await emps.where('email', '==', ADMIN_EMAIL).limit(1).get()).docs[0];
let adminUser = null; try { adminUser = await auth.getUserByEmail(ADMIN_EMAIL); } catch { /* not signed in yet */ }
if (!DRY) {
  const eRef = already ? already.ref : emps.doc();
  if (!already) await eRef.set({
    employeeCode: 'SS-ADMIN', fullName: 'إدارة صاحب السعادة', email: ADMIN_EMAIL, photoURL: null, positionId: 'general_manager', department: 'management', family: 'management',
    accessRole: 'gm', branchId: 'saada-main', employmentDate: null, supervisorId: null, shiftId: null, weeklyOffDays: [], deviceUserId: null,
    status: 'invited', uid: null, careerLevel: 'trainee', phone: null, notes: null, isDemo: false, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: 'migration',
  });
  else await eRef.update({ accessRole: 'gm', updatedAt: FieldValue.serverTimestamp() });
  if (adminUser) {
    await eRef.update({ uid: adminUser.uid, status: 'active' });
    await db.collection('memberships').doc(adminUser.uid).set({ rid: RID, status: 'active', role: 'gm', eid: eRef.id, updatedAt: FieldValue.serverTimestamp() });
    await auth.setCustomUserClaims(adminUser.uid, { role: 'gm', eid: eRef.id, rid: RID });
    await root.update({ ownerUid: adminUser.uid });
  } else {
    await root.collection('invites').add({ email: ADMIN_EMAIL, employeeId: eRef.id, status: 'pending', createdBy: 'migration', createdByName: 'Brigenza', createdAt: FieldValue.serverTimestamp(), expiresAtMs: Date.now() + 365 * 86400000 });
  }
}
console.log(`admin ${ADMIN_EMAIL}: ${adminUser ? 'linked' : 'invited'}`);
console.log(`${DRY ? '[dry] ' : ''}copied ${total} docs into restaurants/${RID}; memberships: ${linked.length}`);
