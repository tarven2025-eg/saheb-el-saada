/**
 * Servio platform owner panel: every restaurant on the platform, its plan, and the owner's controls
 * (approve new restaurants, stop / reopen, extend the trial, grant a plan).
 */
import type { CallableRequest } from 'firebase-functions/v2/https';
import { callable, gdb, FieldValue, HttpsError, str } from './common';
import { isPlatformAdmin } from '../../shared/platform';
import { planActive, type RestaurantPlan } from '../../shared/plans';

const DAY = 86400000;

function assertPlatformAdmin(r: CallableRequest<unknown>) {
  if (!r.auth) throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول.');
  const t = r.auth.token;
  if (t.email_verified !== true || !isPlatformAdmin(t.email)) throw new HttpsError('permission-denied', 'الصفحة دي لصاحب المنصة بس.');
  return { uid: r.auth.uid, email: String(t.email) };
}

const ms = (v: unknown): number | null => (v && typeof (v as { toMillis?: () => number }).toMillis === 'function' ? (v as { toMillis: () => number }).toMillis() : null);

export const platformOverview = callable<void, unknown>(async (r) => {
  assertPlatformAdmin(r);
  const [snap, meta] = await Promise.all([gdb.collection('restaurants').get(), gdb.collection('servioMeta').doc('platform').get()]);
  const restaurants = await Promise.all(snap.docs.map(async (d) => {
    const v = d.data();
    let employees = 0;
    try { employees = (await d.ref.collection('employees').where('status', '==', 'active').count().get()).data().count; } catch { /* count unavailable */ }
    return {
      id: d.id, name: v.name ?? d.id, city: v.city ?? '', phone: v.phone ?? '', ownerEmail: v.ownerEmail ?? null,
      createdAtMs: ms(v.createdAt), plan: v.plan ?? null, active: planActive(v.plan), branchCount: v.branchCount ?? 1,
      employees, suspended: v.suspended === true, approval: v.approval ?? 'approved', joinCode: v.joinCode ?? '',
      setupDone: v.setup?.status === 'done', note: v.platformNote ?? '',
    };
  }));
  restaurants.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  return { restaurants, requireApproval: meta.get('requireApproval') === true };
}, { always: true, timeoutSeconds: 120 });

type Action =
  | { action: 'approve' | 'reject' | 'suspend' | 'activate'; rid: string; reason?: string }
  | { action: 'extendTrial'; rid: string; days: number }
  | { action: 'grant'; rid: string; tier: 'starter' | 'pro' | 'lifetime'; months?: number }
  | { action: 'note'; rid: string; note: string }
  | { action: 'setRequireApproval'; value: boolean };

export const platformAction = callable<Action, { ok: true }>(async (r) => {
  const admin = assertPlatformAdmin(r);
  const a = r.data;
  const log = (rid: string | null, details: Record<string, unknown>) =>
    gdb.collection('servioMeta').doc('platform').collection('log').add({ rid, action: a.action, details, byEmail: admin.email, at: FieldValue.serverTimestamp() });

  if (a.action === 'setRequireApproval') {
    await gdb.collection('servioMeta').doc('platform').set({ requireApproval: a.value === true }, { merge: true });
    await log(null, { value: a.value === true });
    return { ok: true };
  }

  const rid = str(a.rid, 60);
  const ref = gdb.collection('restaurants').doc(rid);
  const cur = await ref.get();
  if (!cur.exists) throw new HttpsError('not-found', 'المطعم مش موجود.');
  const plan = (cur.get('plan') ?? { tier: 'trial', status: 'trial' }) as RestaurantPlan;
  const now = Date.now();
  let patch: Record<string, unknown>;

  switch (a.action) {
    case 'approve': patch = { approval: 'approved', suspended: false }; break;
    case 'reject': patch = { approval: 'rejected', platformReason: str(a.reason, 300) }; break;
    case 'suspend': patch = { suspended: true, platformReason: str(a.reason, 300) }; break;
    case 'activate': patch = { suspended: false, approval: 'approved', platformReason: FieldValue.delete() }; break;
    case 'extendTrial': {
      const days = Math.round(Number(a.days));
      if (!(days >= 1 && days <= 365)) throw new HttpsError('invalid-argument', 'عدد الأيام من 1 لـ 365.');
      const from = Math.max(now, plan.trialEndsAtMs ?? 0);
      patch = { plan: { ...plan, tier: 'trial', status: 'trial', trialEndsAtMs: from + days * DAY } };
      break;
    }
    case 'grant': {
      if (a.tier === 'lifetime') { patch = { plan: { ...plan, tier: 'lifetime', status: 'lifetime', paidThroughMs: null } }; break; }
      if (a.tier !== 'starter' && a.tier !== 'pro') throw new HttpsError('invalid-argument', 'باقة غير معروفة.');
      const months = Math.round(Number(a.months ?? 1));
      if (!(months >= 1 && months <= 36)) throw new HttpsError('invalid-argument', 'عدد الشهور من 1 لـ 36.');
      const from = Math.max(now, plan.paidThroughMs ?? 0);
      patch = { plan: { ...plan, tier: a.tier, status: 'active', paidThroughMs: from + months * 30 * DAY } };
      break;
    }
    case 'note': patch = { platformNote: str(a.note, 1000) }; break;
    default: throw new HttpsError('invalid-argument', 'إجراء غير معروف.');
  }
  await ref.set(patch, { merge: true });
  await log(rid, { ...a, rid: undefined });
  return { ok: true };
}, { always: true });
