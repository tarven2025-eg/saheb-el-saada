import { planActive } from '../../shared/plans';
import { platformBlock } from '../../shared/platform';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue, type DocumentReference, type DocumentSnapshot, type Transaction, type Firestore } from 'firebase-admin/firestore';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { getMessaging } from 'firebase-admin/messaging';
import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { onSchedule, type ScheduleOptions } from 'firebase-functions/v2/scheduler';
import { setGlobalOptions } from 'firebase-functions/v2';
import { atLeast, isAccessRole, type AccessRole } from '../../shared/roles';
import { localDate, normalizeCycleStart, setCycleStartResolver } from '../../shared/dates';
import { OWN_BRANCH_RECORDS, recordEmployee } from '../../shared/branchScope';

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

/* ───────── Branch scope ─────────
 * A manager the GM tied to one branch (employees/{eid}.branchScope) only sees and acts on that branch.
 * The live value is read from his employee record on every call (claims can be up to an hour old). */
interface Scope {
  /** The one branch this call sees, or null = every branch. */
  br: string | null;
  eid: string;
  /** Limited by the branch on screen (a manager of all branches picked it), not by his permissions. */
  view?: boolean;
  branches?: Promise<Map<string, string>>;
}
const scopeStore = new AsyncLocalStorage<Scope>();
/** Every employee of the restaurant, ignoring the caller's branch: for uniqueness checks and restaurant-wide state. */
export const allEmployees = () => tenantRoot().collection('employees');
/** The branch this call is limited to, or null = every branch (see withScope and stayInOwnBranch). */
export const callerBranch = (): string | null => scopeStore.getStore()?.br ?? null;
/** The branch an employee record belongs to ('saada-main' when it has none). */
export const branchOfData = (d: { branchId?: unknown } | undefined | null) => (typeof d?.branchId === 'string' && d.branchId ? d.branchId : 'saada-main');
/** Does this employee belong to the caller's branch (always true for unscoped callers, and for the caller himself unless he only picked the branch on screen)? */
export function inCallerBranch(id: string, d: { branchId?: unknown } | undefined | null) {
  const st = scopeStore.getStore();
  if (!st?.br || (id === st.eid && !st.view)) return true;
  return branchOfData(d) === st.br;
}
export function assertInCallerBranch(id: string, d: { branchId?: unknown } | undefined | null) {
  if (!inCallerBranch(id, d)) throw new HttpsError('permission-denied', 'الموظف ده في فرع تاني — مش من صلاحياتك.');
}
/** The same for a record that carries its own branch (a join request, a candidate, an inspection). */
export function assertRecordInBranch(d: { branchId?: unknown } | undefined | null) {
  const br = callerBranch();
  if (br && branchOfData(d) !== br) throw new HttpsError('permission-denied', 'ده تبع فرع تاني — مش من صلاحياتك.');
}
/** The same when the record only names the employee it is about. Nothing is read unless the call is limited to a branch. */
export async function assertEmployeeInBranch(employeeId: unknown) {
  if (!callerBranch() || typeof employeeId !== 'string' || !employeeId) return;
  const e = await tenantRoot().collection('employees').doc(employeeId).get();
  if (e.exists) assertInCallerBranch(e.id, e.data());
}
/** Restaurant-wide settings, money settings and branches are for the GM and managers of all branches (whichever branch they are looking at). */
export function assertAllBranches(msg = 'الإجراء ده للمدير العام أو مدير كل الفروع.') {
  if (callerBranch() && !scopeStore.getStore()?.view) throw new HttpsError('permission-denied', msg);
}
/* ───────── Branch content ─────────
 * A branch the GM set up on its own (branches/{id}.content == 'own') has its own menu, restaurant profile
 * and billing (menu/{id}, systemSettings/profile_{id}, systemSettings/billing_{id}). Each call serves the
 * content of the caller's branch; a manager looking at another branch (the switcher) sends `_cb`. */
const contentStore = new AsyncLocalStorage<{ branch: string }>();
const MAIN = 'saada-main';
const ownCache = new Map<string, { own: boolean; at: number }>();
const empBranchCache = new Map<string, { b: string; at: number }>();
/** The branch whose content (menu, service style, billing) this call uses. */
export const contentBranch = (): string => contentStore.getStore()?.branch ?? MAIN;
export const withContentBranch = <T>(branch: string | null | undefined, fn: () => Promise<T>): Promise<T> => contentStore.run({ branch: branch || MAIN }, fn);
/** The content branch when it has its own content, else null (= the restaurant's main content). */
export async function ownContentBranch(): Promise<string | null> {
  const b = contentBranch();
  const rid = currentRid();
  if (b === MAIN || !rid) return null;
  const k = `${rid}/${b}`;
  const c = ownCache.get(k);
  if (c && Date.now() - c.at < 60_000) return c.own ? b : null;
  // Every branch other than the main one starts empty and is set up on its own (unless the GM set it to follow the main branch).
  const snap = await tenantRoot().collection('branches').doc(b).get();
  const own = snap.exists && snap.get('content') !== 'main';
  ownCache.set(k, { own, at: Date.now() });
  return own ? b : null;
}
export const forgetBranchContent = (branch: string) => ownCache.delete(`${currentRid()}/${branch}`);
/** Settings that each branch may have on its own. */
export const BRANCH_SETTINGS = new Set(['profile', 'billing']);
async function withContent<T>(token: Record<string, unknown>, data: unknown, fn: () => Promise<T>): Promise<T> {
  const asked = data && typeof data === 'object' ? (data as Record<string, unknown>)._cb : undefined;
  if (asked !== undefined) delete (data as Record<string, unknown>)._cb; // never reaches the handlers
  let branch = MAIN;
  if (typeof asked === 'string' && asked && (token.role === 'gm' || token.role === 'manager')) {
    branch = callerBranch() ?? asked.slice(0, 60); // a branch manager always sees his own branch
  } else if (typeof token.eid === 'string' && token.eid) {
    const k = `${token.rid}/${token.eid}`;
    const c = empBranchCache.get(k);
    if (c && Date.now() - c.at < 60_000) branch = c.b;
    else {
      branch = branchOfData((await tenantRoot().collection('employees').doc(token.eid).get()).data());
      empBranchCache.set(k, { b: branch, at: Date.now() });
    }
  }
  return contentStore.run({ branch }, fn);
}

/** Runs restaurant-wide work (leaderboards, weekly plans) without the caller's branch filter. */
export const asSystem = <T>(fn: () => Promise<T>): Promise<T> => scopeStore.run({ br: null, eid: '' }, fn);
/**
 * A manager tied to one branch sees that branch only. The GM and managers of all branches see everything, or, when they
 * picked a branch on screen, that branch only (`_vb`, sent with the calls in VIEW_CALLS): it can only narrow what they see.
 */
async function withScope<T>(token: Record<string, unknown>, data: unknown, fn: () => Promise<T>): Promise<T> {
  const asked = data && typeof data === 'object' ? (data as Record<string, unknown>)._vb : undefined;
  if (asked !== undefined) delete (data as Record<string, unknown>)._vb; // never reaches the handlers
  if (typeof token.eid !== 'string') return fn();
  let br: string | null = null;
  if (token.role === 'manager') {
    const s = await tenantRoot().collection('employees').doc(token.eid).get();
    br = typeof s.get('branchScope') === 'string' && s.get('branchScope') ? String(s.get('branchScope')) : null;
  }
  const view = !br && (token.role === 'gm' || token.role === 'manager') && typeof asked === 'string' && /^[\w-]{1,60}$/.test(asked) ? asked : null;
  return scopeStore.run({ br: br ?? view, eid: token.eid, view: !!view }, fn);
}
const branchesCache = new Map<string, { names: Map<string, string>; at: number }>();
/** The restaurant's open branches, id → name (the main one always counts), cached for a minute. */
export async function branchNames(): Promise<Map<string, string>> {
  const rid = currentRid()!;
  const c = branchesCache.get(rid);
  if (c && Date.now() - c.at < 60_000) return c.names;
  const s = await tenantRoot().collection('branches').get();
  const names = new Map([[MAIN, 'الفرع الرئيسي'], ...s.docs.filter((d) => d.get('active') !== false).map((d): [string, string] => [d.id, String(d.get('nameAr') || (d.id === MAIN ? 'الفرع الرئيسي' : 'فرع'))])]);
  branchesCache.set(rid, { names, at: Date.now() });
  return names;
}
export const activeBranches = async (): Promise<string[]> => [...(await branchNames()).keys()];
/** The branches this call is about: the one it is limited to, or every open branch. */
export const branchesInView = async (): Promise<string[]> => { const b = callerBranch(); return b ? [b] : activeBranches(); };
/**
 * Whoever isn't management (a supervisor, a section manager, someone with a duty, an employee swapping a shift) works
 * inside his own branch: from here on this call only sees its people. Nothing changes in a restaurant with one branch.
 */
export async function stayInOwnBranch(c: Caller): Promise<void> {
  const st = scopeStore.getStore();
  if (!st || st.br || atLeast(c.role, 'manager')) return;
  if ((await activeBranches()).length > 1) st.br = contentBranch(); // for staff: the branch in his own record
}
export async function withTenant<T>(rid: string, fn: () => Promise<T>): Promise<T> {
  let cycleStart = 1;
  try { cycleStart = await cycleStartOf(rid); } catch (e) { console.warn('cycle start', rid, e); }
  return tenantStore.run({ rid, cycleStart }, fn);
}
export function tenantRoot(rid = currentRid()) {
  if (!rid) throw new Error('No restaurant in context');
  return gdb.collection('restaurants').doc(rid);
}
/* Lists read during a branch manager's call only return his branch: employees, and records that carry
 * an employee's branch (see shared/branchScope.ts). Single documents are checked where they're used. */
const UNSCOPED_LISTS = new Set(['systemSettings', 'counters', 'branches', 'questions', 'examTemplates', 'learningModules', 'shifts', 'notifications', 'auditLogs', 'users']);
const QUERY_CHAIN = new Set(['where', 'orderBy', 'limit', 'limitToLast', 'offset', 'select', 'startAt', 'startAfter', 'endAt', 'endBefore']);
type Keep = (d: FirebaseFirestore.QueryDocumentSnapshot, branchOf: Map<string, string>) => boolean;
/** employee id → branch, loaded once per call (only when a branch manager lists something). */
function branchMap() {
  const st = scopeStore.getStore()!;
  st.branches ??= allEmployees().get().then((s) => new Map(s.docs.map((d) => [d.id, branchOfData(d.data())])));
  return st.branches;
}
function scopedQuery<Q extends object>(q: Q, keep: Keep, needsMap = false): Q {
  return new Proxy(q, {
    get(t, prop, receiver) {
      const v = (t as Record<string | symbol, unknown>)[prop];
      if (prop === 'get') return async () => {
        const snap = (await (t as unknown as FirebaseFirestore.Query).get());
        const map = needsMap ? await branchMap() : new Map<string, string>();
        const docs = snap.docs.filter((d) => keep(d, map));
        return new Proxy(snap, { get(s, k) {
          if (k === 'docs') return docs;
          if (k === 'size') return docs.length;
          if (k === 'empty') return docs.length === 0;
          if (k === 'forEach') return (fn: (d: FirebaseFirestore.QueryDocumentSnapshot) => void) => docs.forEach(fn);
          const x = (s as unknown as Record<string | symbol, unknown>)[k];
          return typeof x === 'function' ? (x as (...a: unknown[]) => unknown).bind(s) : x;
        } });
      };
      if (prop === 'count') return () => ({ get: async () => { const n = (await (receiver as { get: () => Promise<{ size: number }> }).get()).size; return { data: () => ({ count: n }) }; } });
      if (typeof prop === 'string' && QUERY_CHAIN.has(prop)) return (...a: unknown[]) => scopedQuery((v as (...a: unknown[]) => object).apply(t, a), keep, needsMap);
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(t) : v;
    },
  });
}
function tenantCollection(name: string) {
  const col = tenantRoot().collection(name);
  if (!callerBranch()) return col;
  if (name === 'employees') return scopedQuery(col, (d) => inCallerBranch(d.id, d.data()));
  if (UNSCOPED_LISTS.has(name)) return col;
  if (OWN_BRANCH_RECORDS.includes(name)) return scopedQuery(col, (d) => branchOfData(d.data()) === callerBranch());
  // Any record that belongs to an employee (employeeId) follows that employee's branch.
  return scopedQuery(col, (d, map) => {
    const eid = recordEmployee(name, d.id, d.data());
    if (!eid || !map.has(eid)) return true;
    return inCallerBranch(eid, { branchId: map.get(eid) });
  }, true);
}

export const db: Firestore = new Proxy(gdb, {
  get(target, prop) {
    if (prop === 'collection') return (name: string) => (GLOBAL_COLLECTIONS.has(name) ? target.collection(name) : tenantCollection(name));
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

/** Only IVRA's own sites (and local development) may call the functions from a browser. */
export const TRUSTED_ORIGINS: (string | RegExp)[] = [
  /^https:\/\/(ivra|brigenza|servioapp|saheb-el-saada)\.(web\.app|firebaseapp\.com)$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];

/**
 * A security event for Cloud Logging (log-based alerts can watch `securityEvent`).
 * Never pass passwords, tokens, emails or file contents here: ids are hashed.
 */
export function securityEvent(kind: string, details: Record<string, string | number | boolean | null> = {}) {
  console.warn(JSON.stringify({ securityEvent: kind, ...details }));
}
const hashId = (v: string) => createHash('sha256').update(v).digest('hex').slice(0, 12);

/**
 * Request rate limiting, per signed-in account (or per IP address when signed out), per function instance.
 * The functions run on at most 2 instances (setGlobalOptions), so the real ceiling is at most twice these numbers.
 * Generous enough that no person working normally ever meets it; it stops scripts hammering an endpoint.
 */
const RATE = { user: { n: 240, ms: 60_000 }, anon: { n: 40, ms: 60_000 } };
const hits = new Map<string, number[]>();
let lastSweep = Date.now();
export function rateLimited(key: string, n: number, ms: number): boolean {
  const now = Date.now();
  if (now - lastSweep > 5 * 60_000) {
    lastSweep = now;
    for (const [k, v] of hits) if (!v.length || v[v.length - 1] < now - 10 * 60_000) hits.delete(k);
  }
  const list = (hits.get(key) ?? []).filter((t) => t > now - ms);
  list.push(now);
  hits.set(key, list.slice(-(n + 1)));
  return list.length > n;
}
export function clientIp(req: CallableRequest<unknown>): string {
  const raw = req.rawRequest as unknown as { ip?: string; headers?: Record<string, string | string[] | undefined> } | undefined;
  const fwd = raw?.headers?.['x-forwarded-for'];
  // Google's front end appends the real client address last; earlier entries can be faked by the caller.
  const last = (Array.isArray(fwd) ? fwd.join(',') : fwd)?.split(',').map((x) => x.trim()).filter(Boolean).pop();
  return last || raw?.ip || 'unknown';
}
/** Throws `resource-exhausted` when this caller went over `n` calls of `name` in `ms`. */
export function assertRate(req: CallableRequest<unknown>, name: string, n: number, ms: number) {
  const who = req.auth?.uid ? `u:${req.auth.uid}` : `ip:${clientIp(req)}`;
  if (rateLimited(`${name}|${who}`, n, ms)) {
    securityEvent('rate_limited', { fn: name, who: hashId(who) });
    throw new HttpsError('resource-exhausted', 'طلبات كتير ورا بعض. استنى دقيقة وجرّب تاني.');
  }
}

/** Critical actions need a fresh sign-in (not only a long-lived session on some device). */
export function assertRecentLogin(req: CallableRequest<unknown>, maxAgeMin = 60) {
  const at = Number((req.auth?.token as Record<string, unknown> | undefined)?.auth_time ?? 0) * 1000;
  if (!at || Date.now() - at > maxAgeMin * 60_000) {
    securityEvent('stale_login_for_critical_action', { uid: req.auth?.uid ? hashId(req.auth.uid) : null });
    throw new HttpsError('unauthenticated', 'للأمان: الخطوة دي محتاجة دخول جديد. اعمل خروج وادخل تاني وكرّرها.');
  }
}

/** Uploaded files arrive as base64: read the real type from the first bytes (the browser's claim is not trusted).
 *  Returns the real type; throws when the file is not a real JPG/PNG/WEBP/PDF. A wrongly named but real image passes with its real type. */
export function assertFileMatches(mimeType: string, b64: string): string {
  const head = Buffer.from(String(b64).slice(0, 24), 'base64');
  const is = (...bytes: number[]) => bytes.every((b, i) => head[i] === b);
  const real =
    is(0xff, 0xd8, 0xff) ? 'image/jpeg'
    : is(0x89, 0x50, 0x4e, 0x47) ? 'image/png'
    : is(0x52, 0x49, 0x46, 0x46) && head.subarray(8, 12).toString('latin1') === 'WEBP' ? 'image/webp'
    : head.subarray(0, 5).toString('latin1') === '%PDF-' ? 'application/pdf'
    : '';
  if (!real) {
    securityEvent('upload_type_mismatch', { claimed: String(mimeType).slice(0, 40) });
    throw new HttpsError('invalid-argument', 'الملف ده مش صورة أو PDF حقيقي. ارفع JPG أو PNG أو PDF.');
  }
  return real;
}

/** Callable wrapper: region, optional App Check, restaurant context + subscription check, uniform error handling.
 *  `always`: keeps working after the trial/subscription ends (sign-in, billing). */
export function callable<T, R>(handler: (req: CallableRequest<T>) => Promise<R>, extra: { secrets?: string[]; timeoutSeconds?: number; memory?: '256MiB' | '512MiB' | '1GiB'; always?: boolean } = {}) {
  const { always, ...opts } = extra;
  return onCall<T>({ enforceAppCheck: ENFORCE_APP_CHECK, cors: TRUSTED_ORIGINS, invoker: 'public', memory: '256MiB', timeoutSeconds: 120, ...opts }, async (req) => {
    try {
      if (req.auth) {
        if (rateLimited(`all|u:${req.auth.uid}`, RATE.user.n, RATE.user.ms)) {
          securityEvent('rate_limited', { fn: 'all', who: hashId(req.auth.uid) });
          throw new HttpsError('resource-exhausted', 'طلبات كتير ورا بعض. استنى دقيقة وجرّب تاني.');
        }
      } else {
        const ip = clientIp(req);
        if (rateLimited(`all|ip:${ip}`, RATE.anon.n, RATE.anon.ms)) {
          securityEvent('rate_limited', { fn: 'all', who: hashId(ip), anon: true });
          throw new HttpsError('resource-exhausted', 'طلبات كتير ورا بعض. استنى دقيقة وجرّب تاني.');
        }
      }
      const rid = (req.auth?.token as Record<string, unknown> | undefined)?.rid;
      if (typeof rid !== 'string' || !rid) return await handler(req);
      if (!always && !(await serviceOn(rid))) throw new HttpsError('failed-precondition', 'اشتراك المطعم انتهى. المدير يقدر يجدده من صفحة الاشتراك.');
      const tok = req.auth!.token as Record<string, unknown>;
      return await withTenant(rid, () => withScope(tok, req.data, () => withContent(tok, req.data, () => handler(req))));
    } catch (e) {
      if (e instanceof HttpsError) {
        if (e.code === 'permission-denied' || e.code === 'unauthenticated') securityEvent('denied', { code: e.code, who: req.auth?.uid ? hashId(req.auth.uid) : hashId(clientIp(req)) });
        throw e;
      }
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

/** The branch a log entry belongs to: the branch or the person it is about, else the branch he was working on. */
async function auditBranch(actor: Partial<Caller> | 'system', targetType: string, targetId: string, details: Record<string, unknown>): Promise<string | null> {
  if ('branchId' in details) return branchOfData(details);
  if (targetType === 'branch') return targetId;
  const eid = targetType === 'employee' ? targetId : details.employeeId;
  if (typeof eid === 'string' && eid && !['all', 'bulk'].includes(eid)) {
    const e = await db.collection('employees').doc(eid).get();
    if (e.exists) return branchOfData(e.data());
  }
  return actor === 'system' ? null : callerBranch() ?? contentBranch();
}

export async function audit(actor: Partial<Caller> | 'system', action: string, targetType: string, targetId: string, details: Record<string, unknown> = {}, tx?: Transaction) {
  const ref = db.collection('auditLogs').doc();
  const branchId = await auditBranch(actor, targetType, targetId, details);
  const data = {
    action, targetType, targetId, details,
    actorUid: actor === 'system' ? 'system' : actor.uid ?? null,
    actorEmail: actor === 'system' ? null : actor.email ?? null,
    actorRole: actor === 'system' ? 'system' : actor.role ?? null,
    ...(branchId ? { branchId } : {}),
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
        notification: { icon: '/ivra-192.png', badge: '/badge-96.png', dir: 'rtl', lang: 'ar', vibrate: st.vibrate, requireInteraction: st.sticky, tag: `${type}-${Date.now() % 100000}`, renotify: true },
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

/** `branchId`: about one branch's people, so a manager limited to another branch doesn't get it. */
export async function notifyRole(minRole: AccessRole, titleAr: string, bodyAr: string, link = '/', type = 'info', branchId?: string) {
  const roles: AccessRole[] = minRole === 'gm' ? ['gm'] : minRole === 'manager' ? ['gm', 'manager'] : ['gm', 'manager', 'supervisor'];
  const snap = await db.collection('users').where('role', 'in', roles).where('status', '==', 'active').get();
  let docs = snap.docs;
  if (branchId) {
    // A manager tied to another branch and a supervisor who works in another one don't get it.
    const heads = await allEmployees().where('accessRole', 'in', ['manager', 'supervisor']).get();
    const elsewhere = new Set(heads.docs.filter((e) => (e.get('accessRole') === 'manager' ? (e.get('branchScope') || branchId) : branchOfData(e.data())) !== branchId).map((e) => e.get('uid') as string));
    docs = docs.filter((d) => !elsewhere.has(d.id));
  }
  await Promise.all(docs.map((d) => notify(d.id, titleAr, bodyAr, link, type)));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type EmployeeRecord = { id: string; branchId?: string } & Record<string, any>;
export async function getEmployee(id: string): Promise<EmployeeRecord> {
  const s = await db.collection('employees').doc(id).get();
  if (!s.exists) throw new HttpsError('not-found', 'الموظف غير موجود.');
  assertInCallerBranch(s.id, s.data());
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
  if (BRANCH_SETTINGS.has(key)) {
    const own = await ownContentBranch();
    if (own) {
      const b = await db.collection('systemSettings').doc(`${key}_${own}`).get();
      return b.exists ? ({ ...fallback, ...(b.data() as object) } as T) : fallback; // never the main branch's
    }
  }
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
  if (c.role === 'gm' || (minRole && atLeast(c.role, minRole)) || want.some((d) => mine.includes(d))) {
    await stayInOwnBranch(c);
    return { ...c, duties: mine };
  }
  throw new HttpsError('permission-denied', 'المهمة دي مش متعيّنالك. اطلبها من المدير العام.');
}
/** True when somebody in the restaurant holds this duty (then only he — and the GM — does it). */
export async function dutyAssigned(duty: DutyId): Promise<boolean> {
  return !(await allEmployees().where('duties', 'array-contains', duty).limit(1).get()).empty;
}
