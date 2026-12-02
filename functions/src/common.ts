import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue, type DocumentReference, type Transaction } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2';
import { atLeast, isAccessRole, type AccessRole } from '../../shared/roles';
import { localDate } from '../../shared/dates';

if (!getApps().length) initializeApp();
export const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });
export const auth = getAuth();
export { FieldValue, HttpsError };

export const REGION = 'europe-west1';
setGlobalOptions({ region: REGION, maxInstances: 10 });

/** Set ENFORCE_APP_CHECK=true in functions/.env once App Check is configured in the web app. */
const ENFORCE_APP_CHECK = process.env.ENFORCE_APP_CHECK === 'true';

export interface Caller {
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
  if (!isAccessRole(role) || typeof t.eid !== 'string') throw new HttpsError('permission-denied', 'حسابك غير مفعّل بعد. تواصل مع الإدارة.');
  if (!atLeast(role, min)) throw new HttpsError('permission-denied', 'ليست لديك صلاحية لهذا الإجراء.');
  return { uid: req.auth.uid, email: String(t.email ?? ''), role, eid: t.eid, name: String(t.name ?? t.email ?? '') };
}

/** Callable wrapper: region, optional App Check, and uniform error handling. */
export function callable<T, R>(handler: (req: CallableRequest<T>) => Promise<R>, extra: { secrets?: string[]; timeoutSeconds?: number } = {}) {
  return onCall<T>({ enforceAppCheck: ENFORCE_APP_CHECK, cors: true, memory: '256MiB', timeoutSeconds: 120, ...extra }, async (req) => {
    try {
      return await handler(req);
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

export async function notify(uid: string | null | undefined, titleAr: string, bodyAr: string, link = '/', type = 'info') {
  if (!uid) return;
  await db.collection('notifications').add({ uid, titleAr, bodyAr, link, type, read: false, createdAt: FieldValue.serverTimestamp() });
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
    if (c.role === 'manager' && emp.accessRole === 'gm') throw new HttpsError('permission-denied', 'لا يمكن للمدير التعامل مع سجل المدير العام.');
    return emp;
  }
  if (c.role === 'supervisor' && emp.supervisorId === c.eid) return emp;
  throw new HttpsError('permission-denied', 'هذا الموظف ليس ضمن فريقك.');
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

export async function createIfAbsent(ref: DocumentReference, data: Record<string, unknown>): Promise<boolean> {
  try {
    await ref.create(data);
    return true;
  } catch (e: any) {
    if (e?.code === 6 || /already exists/i.test(String(e?.message))) return false;
    throw e;
  }
}
