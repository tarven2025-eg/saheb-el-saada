/**
 * One-time data change for Saheb El Saada (December 2026), asked by the owner:
 *  - فارس: مدير مطبخ بس (الوظيفة "مدير المطبخ"، مدير قسم المطبخ)، ومالوش رفع ورقة السلف (تتشال منه مهمة السلف).
 *  - مدحت جاب الله: مدير الفرع (الوظيفة الجديدة "مدير الفرع") بصلاحية مدير → بيشوف كل الأقسام.
 *  - سيد عبدالقادر: مدير المطعم بصلاحية مدير → بيشوف كل الأقسام.
 *
 * By default it only PRINTS what would change. Nothing is written without --apply.
 *
 *   GOOGLE_APPLICATION_CREDENTIALS=key.json node scripts/saada-permissions-2026-12.mjs --project <id>            (dry run)
 *   GOOGLE_APPLICATION_CREDENTIALS=key.json node scripts/saada-permissions-2026-12.mjs --project <id> --apply
 *   If a name matches more than one person, pass the record id: --fares <id> --medhat <id> --sayed <id>
 */
import { createRequire } from 'node:module';
const require = createRequire(new URL('../functions/package.json', import.meta.url));
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');

const args = process.argv.slice(2);
const arg = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const project = arg('--project');
const APPLY = args.includes('--apply');
const RID = 'saada';
const ACTIVE = ['active', 'invited', 'unlinked'];
const BY = 'تعديل الصلاحيات (طلب صاحب المطعم)';

if (!project) { console.error('--project <id> مطلوب'); process.exit(1); }
initializeApp({ projectId: project });
const gdb = getFirestore();
const auth = getAuth();
const root = gdb.collection('restaurants').doc(RID);
const emps = root.collection('employees');

const norm = (s) => String(s ?? '').replace(/[أإآا]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, '').trim();

const PEOPLE = [
  {
    key: 'fares', words: ['فارس'], label: 'فارس',
    patch: (d) => ({
      positionId: 'kitchen_manager',
      managesSection: 'kitchen',
      duties: (d.duties ?? []).filter((x) => x !== 'advances'),
    }),
    note: 'بقى مدير مطبخ بس (مش كنترول)، واتشالت منه ورقة السلف',
  },
  {
    key: 'medhat', words: ['مدحت', 'جاب الله'], label: 'مدحت جاب الله',
    patch: () => ({ positionId: 'branch_manager', accessRole: 'manager', managesSection: FieldValue.delete() }),
    note: 'بقى مدير الفرع، وليه صلاحيات على كل الأقسام',
  },
  {
    key: 'sayed', words: ['سيد', 'عبدالقادر'], label: 'سيد عبدالقادر',
    patch: () => ({ positionId: 'restaurant_manager', accessRole: 'manager', managesSection: FieldValue.delete() }),
    note: 'بقى مدير المطعم، وليه صلاحيات على كل الأقسام',
  },
];

const all = (await emps.get()).docs.filter((d) => ACTIVE.includes(d.get('status')));
const show = (d) => `${d.get('fullName')} [${d.id}] وظيفة=${d.get('positionId')} صلاحية=${d.get('accessRole')} قسم=${d.get('managesSection') ?? '—'} مهام=${JSON.stringify(d.get('duties') ?? [])}`;
const plain = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v instanceof FieldValue ? '(يتشال)' : v]));

let problems = 0;
const plan = [];
for (const p of PEOPLE) {
  const id = arg(`--${p.key}`);
  const found = id ? all.filter((d) => d.id === id) : all.filter((d) => p.words.every((w) => norm(d.get('fullName')).includes(norm(w))));
  if (found.length !== 1) {
    problems++;
    console.log(`\n✗ ${p.label}: لقيت ${found.length} — حدد بـ --${p.key} <id>`);
    found.forEach((d) => console.log(`   ${show(d)}`));
    continue;
  }
  const d = found[0];
  const patch = p.patch(d.data());
  console.log(`\n• ${p.label}\n   قبل: ${show(d)}\n   بعد: ${JSON.stringify(plain(patch))}`);
  plan.push({ p, d, patch });
}

if (problems) { console.log(`\nفي ${problems} اسم محتاج تحديد. مفيش حاجة اتكتبت.`); process.exit(1); }
if (!APPLY) { console.log('\n(تجربة بس — مفيش حاجة اتكتبت. شغّل بـ --apply للتنفيذ.)'); process.exit(0); }

for (const { p, d, patch } of plan) {
  const before = { positionId: d.get('positionId') ?? null, accessRole: d.get('accessRole') ?? null, managesSection: d.get('managesSection') ?? null, duties: d.get('duties') ?? [] };
  await d.ref.update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
  await d.ref.collection('history').add({ type: 'updated', detailsAr: p.note, data: { before, after: plain(patch) }, byUid: null, byName: BY, at: FieldValue.serverTimestamp() });
  // A new access role reaches the person's sign-in (custom claims + membership), as the app does.
  const uid = d.get('uid');
  if (patch.accessRole && patch.accessRole !== before.accessRole && uid && d.get('status') === 'active') {
    await auth.setCustomUserClaims(uid, { role: patch.accessRole, eid: d.id, rid: RID });
    await gdb.collection('memberships').doc(uid).set({ rid: RID, status: 'active', role: patch.accessRole, eid: d.id, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    await root.collection('users').doc(uid).set({ role: patch.accessRole, employeeId: d.id, claimsUpdatedAt: FieldValue.serverTimestamp() }, { merge: true });
  }
  console.log(`✓ ${p.label}`);
}

// Who holds each duty, on the restaurant doc (Fares no longer holds the advances sheet).
const DUTY_IDS = ['attendance_upload', 'attendance_view', 'off_schedule', 'advances', 'penalties'];
const holders = {};
for (const k of DUTY_IDS) holders[k] = (await emps.where('duties', 'array-contains', k).get()).docs.map((x) => x.id);
await root.set({ dutyHolders: holders }, { merge: true });
console.log('✓ اتحدّث مين ماسك كل مهمة');
console.log('\nخلصت. اللي اتغيرت صلاحيته يعمل تحديث للصفحة أو يخرج ويدخل.');
