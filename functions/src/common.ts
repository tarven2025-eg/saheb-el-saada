import { planActive } from '../../shared/plans';
import { platformBlock } from '../../shared/platform';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue, type DocumentReference, type DocumentSnapshot, type Transaction, type Firestore } from 'firebase-admin/firestore';
import { AsyncLocalStorage } from 'node:async_hooks';
import { getAuth } from 'firebase-admin/auth';
import { getMessaging } from 'firebase-admin/messaging';
import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { onSchedule, type ScheduleOptions } from 'firebase-functions/v2/scheduler';
import { setGlobalOptions } from 'firebase-functions/v2';
import { atLeast, isAccessRole, type AccessRole } from '../../shared/roles';
import { localDate, normalizeCycleStart, setCycleStartResolver } from '../../shared/dates';

if (!getApps().length) initializeApp();
/** The raw (global) database: restaurants, memberships, join codes, billing events. */
export const gdb = getFirestore();
gdb.settings({ ignoreUndefinedProperties: true });

/**
 * Multi-restaurant: every restaurant's data lives under restaurants/{rid}/<collection>.
 * Code keeps calling db.collection('employees') etc.; the restaurant comes from the request
 * (custom claim `rid`) through AsyncLocalStorage, so one restaurant can never touch another's data.
 */
const tenantStore = new AsyncLocalStorage<{ rid: string; cycleStart: number }>();
/** Each restaurant's pay-month start day (restaurants/{rid}.payCycleStartDay), cached for a minute. */
const cycleCache = new Map<string, { v: number; at: number }>();
async function cycleStartOf(rid: string) {
  const c = cycleCache.get(rid);
  if (c && Date.now() - c.at < 60000) return c.v;
  const v = normalizeCycleStart((await gdb.collection('restaurants').doc(rid).get()).get('payCycleStartDay'));
  cycleCache.set(rid, { v, at: Date.now() });
  return v;
}
/** Use a new start day for the rest of this request (and the next ones) right after it is saved. */
export function setTenantCycleStart(rid: string, v: number) {
  cycleCache.set(rid, { v, at: Date.now() });
  const st = tenantStore.getStore();
  if (st && st.rid === rid) st.cycleStart = v;
}
setCycleStartResolver(() => tenantStore.getStore()?.cycleStart ?? 1);
export const GLOBAL_COLLECTIONS = new Set(['restaurants', 'memberships', 'joinCodes', 'billingEvents', 'servioMeta']);
export const currentRid = (): string | null => tenantStore.getStore()?.rid ?? null;
export async function withTenant<T>(rid: string, fn: () => Promise<T>): Promise<T> {
  let cycleStart = 1;
  try { cycleStart = await cycleStartOf(rid); } catch (e) { console.warn('cycle start', rid, e); }
  return tenantStore.run({ rid, cycleStart }, fn);
}
export function tenantRoot(rid = currentRid()) {
  if (!rid) throw new Error('No restaurant in context');
  return gdb.collection('restaurants').doc(rid);
}
export const db: Firestore = new Proxy(gdb, {
  get(target, prop) {
    if (prop === 'collection') return (name: string) => (GLOBAL_COLLECTIONS.has(name) ? target.collection(name) : tenantRoot().collection(name));
    const v = (target as unknown as Record<string | symbol, unknown>)[prop];
    return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v;
  },
});

/** Runs fn once per restaurant that is allowed to run (trial or paid), each inside its own tenant context. */
export async function forEachRestaurant(fn: (rid: string) => Promise<void>) {
  const snap = await gdb.collection('restaurants').get();
  for (const r of snap.docs) {
    if (!isServiceOn(r.data())) continue;
    try { await withTenant(r.id, () => fn(r.id)); } catch (e) { console.error('restaurant', r.id, e); }
  }
}

/** A restaurant can use the system while its trial or subscription is running (grace: 3 days). */
export function isServiceOn(r: Record<string, any> | undefined) { return planActive(r?.plan) && !platformBlock(r); }
export const auth = getAuth();
export { FieldValue, HttpsError };

export const REGION = 'europe-west1';
setGlobalOptions({ region: REGION, maxInstances: 2, cpu: 'gcf_gen1' });

/** Set ENFORCE_APP_CHECK=true in functions/.env once App Check is configured in the web app. */
const ENFORCE_APP_CHECK = process.env.ENFORCE_APP_CHECK === 'true';

export interface Caller {
  rid: string;
  uid: string;
  email: string;
  role: AccessRole;
  eid: string;
  name: string;
}

export function callerOf(req: CallableRequest<unknown>, min: AccessRole = 'staff'): Caller {
  if (!req.auth) throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول أولًا.');
  const t = req.auth.token as Record<string, unknown>;
  const role = t.role;
  if (!isAccessRole(role) || typeof t.eid !== 'string' || typeof t.rid !== 'string') throw new HttpsError('permission-denied', 'حسابك غير مفعّل بعد. تواصل مع الإدارة.');
  if (!atLeast(role, min)) throw new HttpsError('permission-denied', 'ليست لديك صلاحية لهذا الإجراء.');
  return { rid: t.rid, uid: req.auth.uid, email: String(t.email ?? ''), role, eid: t.eid, name: String(t.name ?? t.email ?? '') };
}

/** Callable wrapper: region, optional App Check, and uniform error handling. */
const planCache = new Map<string, { on: boolean; at: number }>();
async function serviceOn(rid: string) {
  const c = planCache.get(rid);
  if (c && Date.now() - c.at < 60000) return c.on;
  const on = isServiceOn((await gdb.collection('restaurants').doc(rid).get()).data());
  planCache.set(rid, { on, at: Date.now() });
  return on;
}

/** Callable wrapper: region, optional App Check, restaurant context + subscription check, uniform error handling.
 *  `always`: keeps working after the trial/subscription ends (sign-in, billing). */
export function callable<T, R>(handler: (req: CallableRequest<T>) => Promise<R>, extra: { secrets?: string[]; timeoutSeconds?: number; memory?: '256MiB' | '512MiB' | '1GiB'; always?: boolean } = {}) {
  const { always, ...opts } = extra;
  return onCall<T>({ enforceAppCheck: ENFORCE_APP_CHECK, cors: true, invoker: 'public', memory: '256MiB', timeoutSeconds: 120, ...opts }, async (req) => {
    try {
      const rid = (req.auth?.token as Record<string, unknown> | undefined)?.rid;
      if (typeof rid !== 'string' || !rid) return await handler(req);
      if (!always && !(await serviceOn(rid))) throw new HttpsError('failed-precondition', 'اشتراك المطعم انتهى. المدير يقدر يجدده من صفحة الاشتراك.');
      return await withTenant(rid, () => handler(req));
    } catch (e) {
      if (e instanceof HttpsError) throw e;
      console.error(e);
      throw new HttpsError('internal', 'حدث خطأ غير متوقع في الخادم.');
    }
  });
}

export function req<T>(v: T | undefined | null, msg: string): T {
  if (v === undefined || v === null || (typeof v === 'string' && !v.trim())) throw new HttpsError('invalid-argument', msg);
  return v;
}
export const str = (v: unknown, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const isMonth = (m: unknown): m is string => typeof m === 'string' && /^\d{4}-\d{2}$/.test(m);
export const isDate = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
export const today = () => localDate();

export async function audit(actor: Partial<Caller> | 'system', action: string, targetType: string, targetId: string, details: Record<string, unknown> = {}, tx?: Transaction) {
  const ref = db.collection('auditLogs').doc();
  const data = {
    action, targetType, targetId, details,
    actorUid: actor === 'system' ? 'system' : actor.uid ?? null,
    actorEmail: actor === 'system' ? null : actor.email ?? null,
    actorRole: actor === 'system' ? 'system' : actor.role ?? null,
    at: FieldValue.serverTimestamp(),
  };
  if (tx) tx.set(ref, data);
  else await ref.set(data);
}

/** How each kind of notification looks and feels on the phone. */
const PUSH_STYLE: Record<string, { prefix: string; vibrate: number[]; sticky: boolean }> = {
  manager: { prefix: '📣 ', vibrate: [400, 120, 400, 120, 700], sticky: true },
  nudge: { prefix: '', vibrate: [120, 60, 120], sticky: false },
  challenge: { prefix: '🎯 ', vibrate: [200, 80, 200], sticky: false },
  badge: { prefix: '🏆 ', vibrate: [150, 60, 150, 60, 400], sticky: false },
};

/** Sends a phone/desktop push to every device the user turned notifications on. Returns how many devices got it. */
export async function pushTo(uid: string, titleAr: string, bodyAr: string, link = '/', type = 'info'): Promise<number> {
  const user = await db.collection('users').doc(uid).get();
  const tokens = (user.get('fcmTokens') ?? []) as string[];
  if (!tokens.length) return 0;
  const st = PUSH_STYLE[type] ?? { prefix: '', vibrate: [150, 80, 150], sticky: false };
  const title = /^\p{Extended_Pictographic}/u.test(titleAr) ? titleAr : st.prefix + titleAr;
  try {
    const res = await getMessaging().sendEachForMulticast({
      tokens,
      notification: { title, body: bodyAr },
      data: { link, type },
      android: { priority: 'high' },
      webpush: {
        headers: { Urgency: 'high', TTL: '86400' },
        fcmOptions: { link },
        notification: { icon: '/brigenza-192.png', badge: '/badge-96.png', dir: 'rtl', lang: 'ar', vibrate: st.vibrate, requireInteraction: st.sticky, tag: `${type}-${Date.now() % 100000}`, renotify: true },
      },
    });
    const bad = res.responses.map((x, i) => (!x.success && /registration-token-not-registered|invalid-argument|invalid-registration/.test(x.error?.code ?? '') ? tokens[i] : null)).filter(Boolean) as string[];
    if (bad.length) await user.ref.update({ fcmTokens: FieldValue.arrayRemove(...bad), pushEnabled: tokens.length > bad.length });
    return res.successCount;
  } catch (e) { console.warn('push', uid, e); return 0; }
}

/** In-app notification + the same message on his phone (if he turned notifications on). */
export async function notify(uid: string | null | undefined, titleAr: string, bodyAr: string, link = '/', type = 'info'): Promise<number> {
  if (!uid) return 0;
  await db.collection('notifications').add({ uid, titleAr, bodyAr, link, type, read: false, createdAt: FieldValue.serverTimestamp() });
  return pushTo(uid, titleAr, bodyAr, link, type);
}

export async function notifyRole(minRole: AccessRole, titleAr: string, bodyAr: string, link = '/', type = 'info') {
  const roles: AccessRole[] = minRole === 'gm' ? ['gm'] : minRole === 'manager' ? ['gm', 'manager'] : ['gm', 'manager', 'supervisor'];
  const snap = await db.collection('users').where('role', 'in', roles).where('status', '==', 'active').get();
  await Promise.all(snap.docs.map((d) => notify(d.id, titleAr, bodyAr, link, type)));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type EmployeeRecord = { id: string } & Record<string, any>;
export async function getEmployee(id: string): Promise<EmployeeRecord> {
  const s = await db.collection('employees').doc(id).get();
  if (!s.exists) throw new HttpsError('not-found', 'الموظف غير موجود.');
  return { id: s.id, ...(s.data() as Record<string, unknown>) };
}

/** Supervisors may only act on their assigned team; managers on everyone; nobody on themselves for evaluations. */
export async function assertCanManageEmployee(c: Caller, employeeId: string, opts: { allowSelf?: boolean } = {}) {
  const emp = await getEmployee(employeeId);
  if (!opts.allowSelf && emp.id === c.eid) throw new HttpsError('permission-denied', 'لا يمكنك تنفيذ هذا الإجراء على نفسك.');
  if (atLeast(c.role, 'manager')) {
    if (c.role === 'manager' && emp.accessRole === 'gm') throw new HttpsError('permission-denied', 'لا يمكن للمدير التعامل مع سجل الإدارة العليا.');
    return emp;
  }
  throw new HttpsError('permission-denied', 'الإجراء ده للإدارة بس.');
}

export async function isMonthLocked(employeeId: string, month: string) {
  const s = await db.collection('monthlyKPI').doc(`${employeeId}_${month}`).get();
  return s.exists && s.get('locked') === true;
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const s = await db.collection('systemSettings').doc(key).get();
  return s.exists ? ({ ...fallback, ...(s.data() as object) } as T) : fallback;
}

export async function addHistory(employeeId: string, c: Caller | 'system', type: string, detailsAr: string, data: Record<string, unknown> = {}) {
  await db.collection('employees').doc(employeeId).collection('history').add({
    type, detailsAr, data, byUid: c === 'system' ? 'system' : c.uid, byName: c === 'system' ? 'النظام' : c.name, at: FieldValue.serverTimestamp(),
  });
}

/**
 * Tells an employee what was done on his file and by whom: a line in his record (السجل, on his profile) and a
 * notification that names the person. Never fails the action that called it.
 */
export async function tellEmployee(emp: { id: string; uid?: unknown } | DocumentSnapshot, c: Caller | 'system', type: string, titleAr: string, bodyAr: string, link = '/', ntype = 'info') {
  const id = emp.id;
  const uid = 'get' in emp && typeof emp.get === 'function' ? emp.get('uid') : (emp as { uid?: unknown }).uid;
  const by = c === 'system' ? 'النظام' : c.name || 'الإدارة';
  await addHistory(id, c, type, `${titleAr.replace(/\s*\p{Extended_Pictographic}\uFE0F?/gu, '').trim()}: ${bodyAr}`).catch(() => 0);
  await notify(typeof uid === 'string' ? uid : null, titleAr, `${bodyAr} — من: ${by}`, link, ntype).catch(() => 0);
}

export async function createIfAbsent(ref: DocumentReference, data: Record<string, unknown>): Promise<boolean> {
  try {
    await ref.create(data);
    return true;
  } catch (e: any) {
    if (e?.code === 6 || /already exists/i.test(String(e?.message))) return false;
    throw e;
  }
}

/** A scheduled job that runs once for every restaurant whose service is on. */
export function scheduled(opts: ScheduleOptions, fn: () => Promise<unknown>) {
  return onSchedule(opts, async () => { await forEachRestaurant(async () => { await fn(); }); });
}

/* ───────── Duties the GM hands to employees ───────── */
import { dutiesOf, type DutyId } from '../../shared/duties';
export async function dutiesOfCaller(c: Caller): Promise<DutyId[]> {
  return c.eid ? dutiesOf((await db.collection('employees').doc(c.eid).get()).data() as never) : [];
}
/** Allowed by role (the GM always; `minRole` and up when given) or by one of `duties` given to him. */
export async function callerFor(req: CallableRequest<unknown>, duties: DutyId | DutyId[], minRole?: AccessRole): Promise<Caller & { duties: DutyId[] }> {
  const c = callerOf(req);
  const mine = await dutiesOfCaller(c);
  const want = Array.isArray(duties) ? duties : [duties];
  if (c.role === 'gm' || (minRole && atLeast(c.role, minRole)) || want.some((d) => mine.includes(d))) return { ...c, duties: mine };
  throw new HttpsError('permission-denied', 'المهمة دي مش متعيّنالك. اطلبها من المدير العام.');
}
/** True when somebody in the restaurant holds this duty (then only he — and the GM — does it). */
export async function dutyAssigned(duty: DutyId): Promise<boolean> {
  return !(await db.collection('employees').where('duties', 'array-contains', duty).limit(1).get()).empty;
}
