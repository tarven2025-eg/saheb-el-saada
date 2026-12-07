/** Shared training content every restaurant gets (copied from the template restaurant). */
import { gdb } from './common';

export const TEMPLATE_RID = 'saada';

/** Bump when the shared training content changes: every restaurant gets the new items on its manager's next sign-in. */
export const SEED_VERSION = 2;

/** Copies the shared training content (lessons, exam templates, question bank — not menu questions) from the template
 *  restaurant. Items the restaurant already has are left as they are, so it is safe to run again. */
export async function seedSharedContent(rid: string) {
  if (rid === TEMPLATE_RID || rid === 'demo') return 0;
  const src = gdb.collection('restaurants').doc(TEMPLATE_RID);
  const dst = gdb.collection('restaurants').doc(rid);
  let n = 0;
  for (const col of ['learningModules', 'examTemplates', 'questionBank']) {
    const [snap, have] = await Promise.all([src.collection(col).get(), dst.collection(col).select().get()]);
    const existing = new Set(have.docs.map((d) => d.id));
    let batch = gdb.batch(); let k = 0;
    for (const d of snap.docs) {
      if (existing.has(d.id)) continue;
      const v = d.data();
      if (v.menuItemId || v.source === 'menu_generator' || v.status === 'retired') continue;
      if (col === 'questionBank') { delete v.stats; }
      batch.set(dst.collection(col).doc(d.id), { ...v, seededFrom: TEMPLATE_RID });
      n++; if (++k === 400) { await batch.commit(); batch = gdb.batch(); k = 0; }
    }
    if (k) await batch.commit();
  }
  return n;
}

