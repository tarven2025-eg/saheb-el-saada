/** Stops guessing restaurant / employee codes: too many wrong tries from one account lock it for an hour. */
import { gdb, FieldValue, HttpsError } from './common';

const JOIN_WINDOW_MS = 60 * 60 * 1000;
const JOIN_MAX_FAILS = 6;

/** Too many wrong codes from one account → locked for an hour (stops guessing codes). */
export async function assertJoinAllowed(uid: string) {
  const s = await gdb.collection('joinGuard').doc(uid).get();
  const fails = ((s.get('fails') as number[] | undefined) ?? []).filter((t) => t > Date.now() - JOIN_WINDOW_MS);
  if (fails.length >= JOIN_MAX_FAILS) {
    const mins = Math.ceil((fails[0] + JOIN_WINDOW_MS - Date.now()) / 60000);
    throw new HttpsError('resource-exhausted', `محاولات غلط كتير. استنى ${mins} دقيقة وجرب تاني، أو خد الكود الصح من المدير.`);
  }
}
export async function recordJoinFail(uid: string) {
  const ref = gdb.collection('joinGuard').doc(uid);
  await gdb.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const fails = ((s.get('fails') as number[] | undefined) ?? []).filter((t) => t > Date.now() - JOIN_WINDOW_MS);
    tx.set(ref, { fails: [...fails, Date.now()].slice(-20), updatedAt: FieldValue.serverTimestamp() });
  });
}
