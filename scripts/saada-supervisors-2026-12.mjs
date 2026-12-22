/**
 * One-time data change for Saheb El Saada (December 2026), asked by the owner:
 *  - كل المشرفين (وظيفتهم «مشرف») يدخلوا فريق الإدارة بصلاحية «مشرف».
 *  - المشرف بيدّي جزاءات لموظفين قسمه بس (الكود)، فمهمة «الجزاءات» اللي كانت لكل المطعم بتتشال من المشرفين.
 *
 * By default it only PRINTS what would change. Nothing is written without --apply.
 *   GOOGLE_APPLICATION_CREDENTIALS=key.json node scripts/saada-supervisors-2026-12.mjs --project <id> [--apply]
 */
import { createRequire } from 'node:module';
const require = createRequire(new URL('../functions/package.json', import.meta.url));
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const args = process.argv.slice(2);
const project = args.includes('--project') ? args[args.indexOf('--project') + 1] : undefined;
const APPLY = args.includes('--apply');
const ACTIVE = ['active', 'invited', 'unlinked'];
const BY = 'تعديل الصلاحيات (طلب صاحب المطعم)';
if (!project) { console.error('--project <id> مطلوب'); process.exit(1); }
initializeApp({ projectId: project });
const root = getFirestore().collection('restaurants').doc('saada');

const sups = (await root.collection('employees').get()).docs
  .filter((d) => ACTIVE.includes(d.get('status')) && (d.get('positionId') === 'supervisor' || d.get('accessRole') === 'supervisor'));
const batch = getFirestore().batch();
let n = 0;
for (const d of sups) {
  const patch = {};
  const notes = [];
  if (!['supervisor', 'manager', 'gm'].includes(d.get('accessRole'))) { patch.accessRole = 'supervisor'; notes.push('اتضاف لفريق الإدارة بصلاحية مشرف'); }
  const duties = d.get('duties') ?? [];
  if (duties.includes('penalties')) { patch.duties = duties.filter((x) => x !== 'penalties'); notes.push('الجزاءات بقت لقسمه بس'); }
  if (!notes.length) continue;
  n++;
  console.log(`${d.get('fullName')} [${d.id}]: ${notes.join('، ')}`);
  batch.update(d.ref, { ...patch, updatedAt: FieldValue.serverTimestamp() });
  batch.set(d.ref.collection('history').doc(), { type: 'updated', detailsAr: notes.join('، '), data: patch, byUid: 'system', byName: BY, at: FieldValue.serverTimestamp() });
  batch.set(root.collection('auditLogs').doc(), { action: 'employee.role', targetType: 'employee', targetId: d.id, details: { before: { accessRole: d.get('accessRole'), duties }, after: patch, source: BY }, actorUid: 'system', actorName: 'النظام', actorRole: 'system', at: FieldValue.serverTimestamp() });
}
if (APPLY && n) {
  await batch.commit();
  const holders = (await root.collection('employees').where('duties', 'array-contains', 'penalties').get()).docs.map((x) => x.id);
  await root.set({ dutyHolders: { penalties: holders } }, { merge: true });
}
console.log(APPLY ? `اتنفذ على ${n}` : `تجربة بس (${n}) — مفيش حاجة اتكتبت. ضيف --apply للتنفيذ.`);
