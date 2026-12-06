/**
 * One-time Servio migration: COPY the current single-restaurant data (root collections)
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
    name: 'صاحب السعادة – مسرح ومطعم', joinCode: JOIN, codePrefix: 'SS', ownerUid: owner?.get('uid') ?? null, ownerEmail: owner?.get('email') ?? null,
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
console.log(`${DRY ? '[dry] ' : ''}copied ${total} docs into restaurants/${RID}; memberships: ${linked.length}`);
