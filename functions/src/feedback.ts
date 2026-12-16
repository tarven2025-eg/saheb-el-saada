/**
 * "اقتراحاتك": people inside a restaurant send ideas / problems straight to the IVRA platform owner.
 * Stored globally (servioMeta/platform/feedback), never inside the restaurant, so its managers can't read them.
 * The owner sets a status and can reply; the sender is notified in the app.
 */
import { callable, callerOf, gdb, db, FieldValue, HttpsError, notify, str, withTenant } from './common';
import { assertPlatformAdmin } from './platform';
import { localDate } from '../../shared/dates';
import { positionById } from '../../shared/roles';
import {
  FEEDBACK_MAX_CHARS, FEEDBACK_MIN_CHARS, FEEDBACK_PER_DAY, FEEDBACK_REPLY_MAX, FEEDBACK_STATUS,
  isFeedbackKind, isFeedbackStatus, type FeedbackItem,
} from '../../shared/feedback';

const meta = () => gdb.collection('servioMeta').doc('platform');
const col = () => meta().collection('feedback');

function toItem(d: FirebaseFirestore.DocumentSnapshot): FeedbackItem {
  const v = d.data() ?? {};
  return {
    id: d.id, kind: v.kind, text: v.text ?? '', status: v.status ?? 'new', reply: v.reply ?? '',
    createdAtMs: v.createdAtMs ?? 0, updatedAtMs: v.updatedAtMs ?? null, rid: v.rid ?? '', restaurantName: v.restaurantName ?? '',
    uid: v.uid ?? '', name: v.name ?? '', role: v.role ?? '', position: v.position ?? '', path: v.path ?? '',
  };
}

export const sendFeedback = callable<{ kind?: string; text?: string; path?: string }, { ok: true; left: number }>(async (r) => {
  const c = callerOf(r, 'staff');
  if (!isFeedbackKind(r.data?.kind)) throw new HttpsError('invalid-argument', 'اختار نوع الرسالة.');
  const text = str(r.data?.text, FEEDBACK_MAX_CHARS);
  if (text.length < FEEDBACK_MIN_CHARS) throw new HttpsError('invalid-argument', 'اكتب رسالتك الأول.');
  const [rest, emp] = await Promise.all([gdb.collection('restaurants').doc(c.rid).get(), db.collection('employees').doc(c.eid).get()]);
  const day = localDate();
  const limitRef = meta().collection('feedbackDaily').doc(`${c.uid}_${day}`);
  let left = 0;
  await gdb.runTransaction(async (tx) => {
    const n = Number((await tx.get(limitRef)).get('count')) || 0;
    if (n >= FEEDBACK_PER_DAY) throw new HttpsError('resource-exhausted', `وصلت للحد النهارده (${FEEDBACK_PER_DAY} رسايل). ابعت تاني بكرة.`);
    left = FEEDBACK_PER_DAY - n - 1;
    tx.set(limitRef, { count: n + 1, day, uid: c.uid }, { merge: true });
    tx.set(col().doc(), {
      kind: r.data.kind, text, status: 'new', reply: '', createdAtMs: Date.now(), updatedAtMs: null,
      rid: c.rid, restaurantName: (rest.get('name') as string) ?? c.rid,
      uid: c.uid, eid: c.eid, name: (emp.get('fullName') as string) || c.name, role: c.role,
      position: positionById(emp.get('positionId'))?.titleAr ?? '', path: str(r.data?.path, 120),
      createdAt: FieldValue.serverTimestamp(),
    });
  });
  return { ok: true, left };
}, { always: true });

/** The sender's own messages with their status and the owner's reply. */
export const myFeedback = callable<void, { items: FeedbackItem[] }>(async (r) => {
  const c = callerOf(r, 'staff');
  const s = await col().where('uid', '==', c.uid).limit(100).get();
  const items = s.docs.map(toItem).filter((x) => x.rid === c.rid).sort((a, b) => b.createdAtMs - a.createdAtMs)
    .map((x) => ({ ...x, uid: '', rid: '', restaurantName: '' }));
  return { items };
}, { always: true });

export const platformFeedback = callable<void, { items: FeedbackItem[] }>(async (r) => {
  assertPlatformAdmin(r);
  const s = await col().orderBy('createdAtMs', 'desc').limit(500).get();
  return { items: s.docs.map(toItem) };
}, { always: true });

export const platformFeedbackSet = callable<{ id?: string; status?: string; reply?: string }, { ok: true; notified: boolean }>(async (r) => {
  const admin = assertPlatformAdmin(r);
  const id = str(r.data?.id, 60);
  if (!id) throw new HttpsError('invalid-argument', 'رسالة غير معروفة.');
  const ref = col().doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'الرسالة مش موجودة.');
  const prev = toItem(snap);
  const status = r.data?.status === undefined ? prev.status : r.data.status;
  if (!isFeedbackStatus(status)) throw new HttpsError('invalid-argument', 'حالة غير معروفة.');
  const reply = r.data?.reply === undefined ? prev.reply : str(r.data.reply, FEEDBACK_REPLY_MAX);
  await ref.update({ status, reply, updatedAtMs: Date.now(), updatedBy: admin.email });
  await meta().collection('log').add({ rid: prev.rid || null, action: 'feedback', details: { id, status, replied: reply !== prev.reply }, byEmail: admin.email, at: FieldValue.serverTimestamp() });

  // Tell the sender when it is done, or when the owner wrote a new reply.
  const becameDone = status === 'done' && prev.status !== 'done';
  const newReply = !!reply && reply !== prev.reply;
  let notified = false;
  if ((becameDone || newReply) && prev.rid && prev.uid) {
    const title = becameDone ? 'اقتراحك اتنفذ في IVRA 🎉' : `رد على رسالتك — ${FEEDBACK_STATUS[status].ar}`;
    const body = reply || 'اللي طلبته اتضاف. شكرًا إنك بتساعدنا نطوّر التطبيق.';
    try { await withTenant(prev.rid, () => notify(prev.uid, title, body, '/feedback', 'info')); notified = true; } catch (e) { console.error('feedback notify', e); }
  }
  return { ok: true, notified };
}, { always: true });
