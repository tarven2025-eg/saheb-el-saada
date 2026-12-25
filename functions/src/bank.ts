/**
 * The stored question bank (questionBank). A branch with a menu of its own has its own bank: its questions carry the
 * branch, in the record and in the id, so the same generated question can live in two banks. Every other branch uses
 * the main one.
 */
import { db, FieldValue, ownContentBranch } from './common';
import { tenantMenu, withMenuSync } from './menu';
import { bankOf, type Question } from '../../shared/exam';
import { generateMenuQuestions } from '../../shared/menuQuestions';

/** Firestore can't increment array elements → choice counts are stored as a map {"0": n, ...}. */
export const countsMap = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [String(i), 0]));

const prefix = (own: string | null) => (own ? `${own}__` : '');
/** The id the question generators know a stored question by. */
export const generatedId = (own: string | null, id: string) => (own && id.startsWith(prefix(own)) ? id.slice(prefix(own).length) : id);

/** The bank of the branch in use, without questions about dishes that are no longer on its menu. */
export async function bankQuestions(status?: Question['status']): Promise<Question[]> {
  const col = db.collection('questionBank');
  const [snap, own, menu] = await Promise.all([(status ? col.where('status', '==', status) : col).get(), ownContentBranch(), tenantMenu()]);
  return bankOf(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Question, 'id'>) })) as Question[], own, menu.items);
}

/** Is this stored question in the bank of the branch in use? */
export const inUse = (q: FirebaseFirestore.DocumentSnapshot, own: string | null) => (q.get('branchId') || null) === own;

/**
 * Adds generated questions to the bank as drafts. A question that is already there is left alone; `refresh` (the menu
 * was read again) rewrites the drafts nobody has touched.
 */
export async function saveDrafts(qs: Question[], uid: string, refresh = false): Promise<{ created: number; skipped: number }> {
  const own = await ownContentBranch();
  let created = 0, skipped = 0;
  for (let i = 0; i < qs.length; i += 300) {
    const chunk = qs.slice(i, i + 300).map((q) => ({ ...q, id: prefix(own) + q.id, ...(own ? { branchId: own } : {}) }));
    const refs = chunk.map((q) => db.collection('questionBank').doc(q.id));
    const existing = await db.getAll(...refs);
    const batch = db.batch();
    chunk.forEach((q, j) => {
      const old = existing[j];
      if (old.exists && !(refresh && old.get('status') === 'draft' && !old.get('updatedBy') && !old.get('lastReviewedAt'))) { skipped++; return; }
      batch.set(refs[j], { ...q, stats: { attempts: 0, correct: 0, choiceCounts: countsMap(q.choices?.length ?? 0) }, createdAt: FieldValue.serverTimestamp(), importedBy: uid });
      created++;
    });
    await batch.commit();
  }
  return { created, skipped };
}

/** Drafts about the dishes of the menu in use. */
export const draftMenuQuestions = async (uid: string, refresh = false) => saveDrafts(withMenuSync(await tenantMenu(), () => generateMenuQuestions()), uid, refresh);
