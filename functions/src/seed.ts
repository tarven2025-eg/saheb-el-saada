/**
 * The training content every restaurant starts with: lessons, ready exams and approved questions. It is IVRA's own, written
 * from the code. Nothing is copied from another restaurant's records: a question, an exam or a note that one of our customers
 * writes stays with him.
 */
import { gdb, FieldValue } from './common';
import { countsMap } from './bank';
import { academySeedQuestions, LEARNING_PATHS } from '../../shared/academy';
import { jobQuestions } from '../../shared/jobTrack';
import { EXAM_PRESETS } from '../../shared/examPresets';

/** Bump when the shared training content changes: every restaurant gets the new items on its manager's next sign-in. */
export const SEED_VERSION = 3;
/** Before version 3 the content was copied from this restaurant's live records. */
const OLD_TEMPLATE = 'saada';
const BUILT_IN = new Set(['saada', 'demo']);

/** Adds what is missing; items the restaurant already has are left as they are, so it is safe to run again. */
export async function seedSharedContent(rid: string) {
  if (BUILT_IN.has(rid)) return 0;
  const dst = gdb.collection('restaurants').doc(rid);
  await dropCopiedRecords(rid);
  const at = { createdAt: FieldValue.serverTimestamp(), seededFrom: 'ivra' };
  const questions = [...academySeedQuestions(), ...jobQuestions()];
  const [bank, exams, lessons] = await Promise.all(['questionBank', 'examTemplates', 'learningModules'].map(async (c) => new Set((await dst.collection(c).select().get()).docs.map((d) => d.id))));
  const writes: [FirebaseFirestore.DocumentReference, Record<string, unknown>][] = [
    ...questions.filter((q) => !bank.has(q.id)).map((q): [FirebaseFirestore.DocumentReference, Record<string, unknown>] => [dst.collection('questionBank').doc(q.id), {
      ...q, status: 'approved', approvedByName: 'IVRA', stats: { attempts: 0, correct: 0, choiceCounts: countsMap(q.choices?.length ?? 0) }, ...at,
    }]),
    // A restaurant that already has exams of its own keeps them as they are.
    ...(exams.size ? [] : EXAM_PRESETS.map((p): [FirebaseFirestore.DocumentReference, Record<string, unknown>] => [dst.collection('examTemplates').doc(`ivra_${p.id}`), { ...p.t, ...at }])),
    ...LEARNING_PATHS.filter((p) => !lessons.has(p.id)).map((p): [FirebaseFirestore.DocumentReference, Record<string, unknown>] => [dst.collection('learningModules').doc(p.id), { approved: true, notes: '', reviewedBy: 'IVRA', ...at }]),
  ];
  for (let i = 0; i < writes.length; i += 400) {
    const batch = gdb.batch();
    writes.slice(i, i + 400).forEach(([ref, v]) => batch.set(ref, v));
    await batch.commit();
  }
  return writes.length;
}

/**
 * Copies made before version 3 may hold what the other restaurant's managers typed. What this restaurant changed since is
 * its own and stays; an untouched copy goes, and its lesson notes and names are cleared.
 */
async function dropCopiedRecords(rid: string) {
  const dst = gdb.collection('restaurants').doc(rid), src = gdb.collection('restaurants').doc(OLD_TEMPLATE);
  const copied = async (c: string) => (await dst.collection(c).where('seededFrom', '==', OLD_TEMPLATE).get()).docs;
  const [questions, exams, lessons, users] = await Promise.all([copied('questionBank'), copied('examTemplates'), copied('learningModules'), dst.collection('users').select().get()]);
  if (!questions.length && !exams.length && !lessons.length) return;
  const ours = new Set(users.docs.map((d) => d.id));
  const touchedHere = (d: FirebaseFirestore.DocumentSnapshot) => ours.has(String(d.get('updatedBy') ?? '')) || ours.has(String(d.get('approvedBy') ?? ''));
  const original = new Map((await src.collection('learningModules').get()).docs.map((d) => [d.id, d.data()]));
  const batch: ((b: FirebaseFirestore.WriteBatch) => void)[] = [];
  for (const q of questions) {
    if (touchedHere(q)) continue;
    // Written or rewritten by a person there, or made for one of its branches.
    if (!String(q.get('author') ?? '').startsWith('system:') || q.get('authorUid') || q.get('updatedBy') || q.get('branchId')) batch.push((b) => b.delete(q.ref));
    else batch.push((b) => b.update(q.ref, { importedBy: FieldValue.delete(), approvedBy: FieldValue.delete(), approvedByName: 'IVRA', seededFrom: 'ivra' }));
  }
  for (const e of exams) if (!touchedHere(e)) batch.push(e.get('branchId') ? (b) => b.delete(e.ref) : (b) => b.update(e.ref, { updatedBy: FieldValue.delete(), seededFrom: 'ivra' }));
  for (const l of lessons) {
    const o = original.get(l.id);
    if (o && l.get('reviewedBy') === o.reviewedBy && (l.get('notes') ?? '') === (o.notes ?? '')) batch.push((b) => b.update(l.ref, { reviewedBy: 'IVRA', notes: '', seededFrom: 'ivra' }));
  }
  for (let i = 0; i < batch.length; i += 400) { const b = gdb.batch(); batch.slice(i, i + 400).forEach((f) => f(b)); await b.commit(); }
}
