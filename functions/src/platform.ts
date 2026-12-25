/**
 * IVRA platform owner panel: every restaurant on the platform, its plan, and the owner's controls
 * (approve new restaurants, stop / reopen, extend the trial, grant a plan).
 */
import type { CallableRequest } from 'firebase-functions/v2/https';
import { callable, gdb, FieldValue, HttpsError, str, assertRate, assertRecentLogin } from './common';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { isPlatformAdmin } from '../../shared/platform';
import { planActive, PLANS, EXTRA_BRANCH_EGP, TRIAL_DAYS, paidExtraBranches, type RestaurantPlan } from '../../shared/plans';
import { localDate } from '../../shared/dates';
import { createHash } from 'node:crypto';
import { addDays } from '../../shared/srs';
import { platformKeys, clearKeysCache, mask, claudeKey } from './keys';
import { testPaypal } from './paypal';
import { tts, DEFAULT_VOICE, DEFAULT_TTS_MODEL } from './voice';
import { geminiGenerate, GEMINI_SECRET } from './gemini';
import { claudeGenerate } from './claude';
import { CONFIG_PARTS, cleanConfigPart, cleanTheme, isFeatureKey } from '../../shared/platformConfig';
import { clearPublicConfigCache, publicConfig } from './publicConfig';

const DAY = 86400000;

export function assertPlatformAdmin(r: CallableRequest<unknown>) {
  if (!r.auth) throw new HttpsError('unauthenticated', 'يجب تسجيل الدخول.');
  const t = r.auth.token;
  if (t.email_verified !== true || !isPlatformAdmin(t.email)) throw new HttpsError('permission-denied', 'الصفحة دي لصاحب المنصة بس.');
  return { uid: r.auth.uid, email: String(t.email) };
}

const ms = (v: unknown): number | null => (v && typeof (v as { toMillis?: () => number }).toMillis === 'function' ? (v as { toMillis: () => number }).toMillis() : null);

export const platformOverview = callable<void, unknown>(async (r) => {
  assertPlatformAdmin(r);
  await publicConfig(true); // plan prices the owner set
  const [snap, meta] = await Promise.all([gdb.collection('restaurants').get(), gdb.collection('servioMeta').doc('platform').get()]);
  const deleted = snap.docs.filter((d) => d.get('deleted') === true).map((d) => ({ id: d.id, name: (d.get('name') as string) ?? d.id, deletedAtMs: (d.get('deletedAtMs') as number) ?? null }));
  const restaurants = await Promise.all(snap.docs.filter((d) => d.get('deleted') !== true).map(async (d) => {
    const v = d.data();
    let employees = 0;
    try { employees = (await d.ref.collection('employees').where('status', '==', 'active').count().get()).data().count; } catch { /* count unavailable */ }
    let trainedToday = 0;
    try { trainedToday = (await d.ref.collection('dailyDrills').where('date', '==', localDate()).where('status', '==', 'done').count().get()).data().count; } catch { /* count unavailable */ }
    return {
      id: d.id, name: v.name ?? d.id, city: v.city ?? '', phone: v.phone ?? '', ownerEmail: v.ownerEmail ?? null,
      createdAtMs: ms(v.createdAt), plan: v.plan ?? null, active: planActive(v.plan), branchCount: v.branchCount ?? 1,
      employees, trainedToday, suspended: v.suspended === true, approval: v.approval ?? 'approved', joinCode: v.joinCode ?? '',
      setupDone: v.setup?.status === 'done', note: v.platformNote ?? '', autoArchived: v.autoArchived === true,
      featureOverrides: v.platformFeatures ?? {}, hasTheme: !!v.platformTheme,
    };
  }));
  restaurants.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  // monthly recurring revenue (EGP) from paid, running PayPal subscriptions; lifetime only pays for its extra branches
  let mrr = 0;
  for (const x of restaurants) {
    const p = x.plan as RestaurantPlan | null;
    if (!p || x.suspended || !p.paypalSubscriptionId) continue;
    if (p.status === 'lifetime') { mrr += paidExtraBranches(p) * EXTRA_BRANCH_EGP; continue; }
    if (!x.active || p.status !== 'active') continue;
    mrr += (PLANS[p.tier as 'starter' | 'pro']?.priceEgp ?? 0) + (p.extraBranches ?? 0) * EXTRA_BRANCH_EGP;
  }
  const byMonth = new Map<string, number>();
  for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); byMonth.set(d.toISOString().slice(0, 7), 0); }
  for (const x of restaurants) { const k = x.createdAtMs ? new Date(x.createdAtMs).toISOString().slice(0, 7) : null; if (k && byMonth.has(k)) byMonth.set(k, byMonth.get(k)! + 1); }
  const logSnap = await meta.ref.collection('log').orderBy('at', 'desc').limit(60).get();
  const names = new Map(restaurants.map((x) => [x.id, x.name]));
  const log = logSnap.docs.map((d) => ({ id: d.id, rid: d.get('rid') ?? null, name: d.get('rid') ? names.get(d.get('rid')) ?? d.get('rid') : null, action: d.get('action'), details: d.get('details') ?? {}, byEmail: d.get('byEmail'), atMs: ms(d.get('at')) }));
  const errSnap = await gdb.collection('clientErrors').where('lastAtMs', '>=', Date.now() - 7 * 86400000).orderBy('lastAtMs', 'desc').limit(40).get().catch(() => null);
  const errors = (errSnap?.docs ?? []).map((d) => ({ id: d.id, message: d.get('message'), path: d.get('path'), kind: d.get('kind'), count: d.get('count') ?? 1, rid: d.get('rid') ?? null, name: d.get('rid') ? names.get(d.get('rid')) ?? d.get('rid') : null, lastAtMs: d.get('lastAtMs') }));
  let feedbackNew = 0;
  try { feedbackNew = (await meta.ref.collection('feedback').where('status', '==', 'new').count().get()).data().count; } catch { /* count unavailable */ }
  return {
    restaurants, deleted, mrr, errors, feedbackNew, signups: [...byMonth.entries()].map(([month, count]) => ({ month, count })), log,
    settings: { requireApproval: meta.get('requireApproval') === true, signupsOpen: meta.get('signupsOpen') !== false, trialDays: Number(meta.get('trialDays')) || TRIAL_DAYS },
    requireApproval: meta.get('requireApproval') === true,
  };
}, { always: true, timeoutSeconds: 120 });

type Action =
  | { action: 'approve' | 'reject' | 'suspend' | 'activate'; rid: string; reason?: string }
  | { action: 'extendTrial'; rid: string; days: number }
  | { action: 'grant'; rid: string; tier: 'starter' | 'pro' | 'lifetime'; months?: number }
  | { action: 'note'; rid: string; note: string }
  | { action: 'freeBranches'; rid: string; n: number }
  | { action: 'delete'; rid: string; confirmName: string }
  | { action: 'restore'; rid: string }
  | { action: 'setRequireApproval'; value: boolean }
  | { action: 'settings'; signupsOpen?: boolean; trialDays?: number; requireApproval?: boolean }
  | { action: 'config'; part: string; value: unknown }
  | { action: 'restaurantConfig'; rid: string; theme?: unknown; features?: Record<string, boolean | null> };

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

  if (a.action === 'settings') {
    const patch: Record<string, unknown> = {};
    if (typeof a.signupsOpen === 'boolean') patch.signupsOpen = a.signupsOpen;
    if (typeof a.requireApproval === 'boolean') patch.requireApproval = a.requireApproval;
    if (a.trialDays !== undefined) {
      const d = Math.round(Number(a.trialDays));
      if (!(d >= 1 && d <= 90)) throw new HttpsError('invalid-argument', 'أيام التجربة من 1 لـ 90.');
      patch.trialDays = d;
      await gdb.collection('servioMeta').doc('public').set({ trialDays: d }, { merge: true });
    }
    await gdb.collection('servioMeta').doc('platform').set(patch, { merge: true });
    await log(null, patch);
    return { ok: true };
  }

  // Owner console → theme / features / announcement / prices / support / policies / landing texts (servioMeta/public).
  if (a.action === 'config') {
    const part = String(a.part);
    if (!(CONFIG_PARTS as readonly string[]).includes(part)) throw new HttpsError('invalid-argument', 'جزء غير معروف.');
    let value: unknown;
    try { value = cleanConfigPart(part, a.value); } catch (e) { throw new HttpsError('invalid-argument', (e as Error).message); }
    const extra = part === 'policies' ? { policiesAtMs: Date.now() } : {};
    await gdb.collection('servioMeta').doc('public').set({ [part]: value ?? null, updatedAtMs: Date.now(), ...extra }, { mergeFields: [part, 'updatedAtMs', ...Object.keys(extra)] });
    clearPublicConfigCache();
    const info: Record<string, unknown> = { part, cleared: value == null };
    if (part === 'announcement' && value) info.text = (value as { text: string }).text.slice(0, 120);
    if (part === 'features' && value) info.off = Object.entries(value as Record<string, boolean>).filter(([, v]) => !v).map(([k]) => k);
    await log(null, info);
    return { ok: true };
  }

  const rid = str(a.rid, 60);
  const ref = gdb.collection('restaurants').doc(rid);
  const cur = await ref.get();
  if (!cur.exists) throw new HttpsError('not-found', 'المطعم مش موجود.');

  // This restaurant only: its own theme and feature switches (they win over the platform's).
  if (a.action === 'restaurantConfig') {
    const fields: string[] = [];
    const data: Record<string, unknown> = {};
    if (a.theme !== undefined) {
      const t = a.theme === null ? null : cleanTheme(a.theme);
      if (a.theme !== null && !t) throw new HttpsError('invalid-argument', 'ألوان الثيم لازم تكون بصيغة #RRGGBB.');
      data.platformTheme = t ?? FieldValue.delete(); fields.push('platformTheme');
    }
    if (a.features !== undefined) {
      const f: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(a.features ?? {})) if (isFeatureKey(k) && typeof v === 'boolean') f[k] = v;
      data.platformFeatures = f; fields.push('platformFeatures');
    }
    if (!fields.length) throw new HttpsError('invalid-argument', 'مفيش تغيير.');
    await ref.set(data, { mergeFields: fields });
    await log(rid, { theme: a.theme === undefined ? undefined : a.theme === null ? 'reset' : 'custom', features: data.platformFeatures });
    return { ok: true };
  }
  const plan = (cur.get('plan') ?? { tier: 'trial', status: 'trial' }) as RestaurantPlan;
  const now = Date.now();
  let patch: Record<string, unknown>;

  // Delete: the restaurant disappears from the console, nobody of it can sign in or join, the data is kept so it can be restored.
  if (a.action === 'delete' || a.action === 'grant') assertRecentLogin(r, 60);
  if (a.action === 'delete') {
    if (str(a.confirmName, 200).trim() !== String(cur.get('name') ?? '').trim()) throw new HttpsError('invalid-argument', 'اكتب اسم المطعم بالظبط علشان تأكد الحذف.');
    await ref.set({ deleted: true, deletedAtMs: now, deletedBy: admin.email, suspended: true, platformReason: 'المطعم اتحذف من المنصة' }, { merge: true });
    await log(rid, { name: cur.get('name') });
    return { ok: true };
  }
  if (a.action === 'restore') {
    if (cur.get('deleted') !== true) throw new HttpsError('failed-precondition', 'المطعم ده مش محذوف.');
    await ref.set({ deleted: false, deletedAtMs: FieldValue.delete(), deletedBy: FieldValue.delete(), suspended: false, platformReason: FieldValue.delete() }, { merge: true });
    await log(rid, { name: cur.get('name') });
    return { ok: true };
  }

  switch (a.action) {
    case 'approve': patch = { approval: 'approved', suspended: false }; break;
    case 'reject': patch = { approval: 'rejected', platformReason: str(a.reason, 300) }; break;
    case 'suspend': patch = { suspended: true, platformReason: str(a.reason, 300) }; break;
    case 'activate': patch = { suspended: false, approval: 'approved', platformReason: FieldValue.delete(), autoArchived: FieldValue.delete() }; break;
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
    case 'freeBranches': {
      const n = Math.round(Number(a.n));
      if (!(n >= 0 && n <= 10)) throw new HttpsError('invalid-argument', 'عدد الفروع المجانية من 0 لـ 10.');
      patch = { plan: { ...plan, freeBranches: n } };
      break;
    }
    default: throw new HttpsError('invalid-argument', 'إجراء غير معروف.');
  }
  await ref.set(patch, { merge: true });
  await log(rid, { ...a, rid: undefined });
  return { ok: true };
}, { always: true });

/** One restaurant in depth: managers, branches, team size by role, training activity, setup profile. */
export const platformRestaurant = callable<{ rid: string }, unknown>(async (r) => {
  assertPlatformAdmin(r);
  const rid = str(r.data.rid, 60);
  const ref = gdb.collection('restaurants').doc(rid);
  const doc = await ref.get();
  if (!doc.exists) throw new HttpsError('not-found', 'المطعم مش موجود.');
  const v = doc.data()!;
  const since = addDays(localDate(), -6);
  const [emps, branches, drills, pending, menu] = await Promise.all([
    ref.collection('employees').get(),
    ref.collection('branches').get(),
    ref.collection('dailyDrills').where('date', '>=', since).get(),
    ref.collection('accessRequests').where('status', '==', 'pending').get(),
    ref.collection('menu').doc('current').get(),
  ]);
  const roles: Record<string, number> = { gm: 0, manager: 0, supervisor: 0, staff: 0 };
  let linked = 0;
  for (const e of emps.docs) {
    if (e.get('status') === 'suspended' || e.get('status') === 'archived') continue;
    roles[e.get('accessRole') ?? 'staff'] = (roles[e.get('accessRole') ?? 'staff'] ?? 0) + 1;
    if (e.get('uid')) linked++;
  }
  const perDay = new Map<string, number>();
  for (let i = 6; i >= 0; i--) perDay.set(addDays(localDate(), -i), 0);
  const trainers = new Set<string>();
  for (const d of drills.docs) { if (d.get('status') !== 'done') continue; perDay.set(d.get('date'), (perDay.get(d.get('date')) ?? 0) + 1); trainers.add(d.get('employeeId')); }
  return {
    id: rid, name: v.name, city: v.city ?? '', phone: v.phone ?? '', ownerEmail: v.ownerEmail ?? null, createdAtMs: ms(v.createdAt),
    plan: v.plan ?? null, active: planActive(v.plan), suspended: v.suspended === true, approval: v.approval ?? 'approved', joinCode: v.joinCode ?? '',
    note: v.platformNote ?? '', reason: v.platformReason ?? '', joinAutoLink: v.joinPolicy?.autoLink !== false,
    ownerName: v.ownerName ?? '', address: v.address ?? '', signup: v.signup ?? null, autoArchived: v.autoArchived === true,
    setup: { done: v.setup?.status === 'done', summaryAr: v.setup?.profile?.summaryAr ?? '', cuisineAr: v.setup?.profile?.cuisineAr ?? '', serviceStyleAr: v.setup?.profile?.serviceStyleAr ?? '', rulesAr: v.setup?.profile?.rulesAr ?? [], menuItems: ((menu.get('items') as unknown[] | undefined) ?? []).length },
    managers: emps.docs.filter((e) => ['gm', 'manager'].includes(e.get('accessRole')) && e.get('status') !== 'suspended').map((e) => ({ name: e.get('fullName'), email: e.get('email') ?? null, role: e.get('accessRole'), linked: !!e.get('uid') })),
    branches: branches.docs.map((b) => ({ id: b.id, nameAr: b.get('nameAr'), code: b.get('code'), active: b.get('active') !== false })),
    team: { total: Object.values(roles).reduce((a, b) => a + b, 0), linked, roles },
    training: { perDay: [...perDay.entries()].map(([date, count]) => ({ date, count })), activeTrainees: trainers.size },
    pendingRequests: pending.size,
    platformTheme: v.platformTheme ?? null, platformFeatures: v.platformFeatures ?? {},
  };
}, { always: true });

/**
 * Owner console → "شوف المطعم من جوه": a read-only look inside one restaurant (team, recent activity, attendance,
 * requests, pay items) without signing in as anybody. Nothing here can change the restaurant's data.
 */
export const platformPeek = callable<{ rid: string }, unknown>(async (r) => {
  const admin = assertPlatformAdmin(r);
  const rid = str(r.data.rid, 60);
  const ref = gdb.collection('restaurants').doc(rid);
  if (!(await ref.get()).exists) throw new HttpsError('not-found', 'المطعم مش موجود.');
  const month = localDate().slice(0, 7);
  const safe = <T,>(p: Promise<T>, fb: T) => p.catch(() => fb);
  const empty = { docs: [] as FirebaseFirestore.QueryDocumentSnapshot[] } as unknown as FirebaseFirestore.QuerySnapshot;
  const [emps, audits, att, reqs, adj, kpi, ratings] = await Promise.all([
    ref.collection('employees').get(),
    safe(ref.collection('auditLogs').orderBy('at', 'desc').limit(40).get(), empty),
    safe(ref.collection('attendanceUploads').orderBy('uploadedAt', 'desc').limit(14).get(), empty),
    safe(ref.collection('staffRequests').orderBy('createdAtMs', 'desc').limit(20).get(), empty),
    safe(ref.collection('payAdjustments').where('month', '==', month).limit(200).get(), empty),
    safe(ref.collection('monthlyKPI').where('month', '==', month).limit(400).get(), empty),
    safe(ref.collection('dailyRatings').orderBy('date', 'desc').limit(1).get(), empty),
  ]);
  const name = new Map(emps.docs.map((e) => [e.id, String(e.get('fullName') ?? '')]));
  const kpiBy = new Map(kpi.docs.map((k) => [String(k.get('employeeId') ?? ''), Number(k.get('result.total') ?? NaN)]));
  const employees = emps.docs.filter((e) => e.get('status') !== 'archived').map((e) => ({
    id: e.id, name: String(e.get('fullName') ?? ''), code: String(e.get('employeeCode') ?? e.get('code') ?? ''), position: String(e.get('positionId') ?? ''),
    role: String(e.get('accessRole') ?? 'staff'), status: String(e.get('status') ?? ''), hasAccount: !!e.get('uid'), shift: e.get('shift') ?? null,
    section: e.get('managesSection') ?? null, kpi: Number.isFinite(kpiBy.get(e.id)) ? Math.round(kpiBy.get(e.id)!) : null,
  })).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  const adjSum: Record<string, { count: number; amount: number }> = {};
  for (const d of adj.docs) { const k = String(d.get('kind') ?? 'other'); const x = (adjSum[k] ??= { count: 0, amount: 0 }); x.count++; x.amount += Math.abs(Number(d.get('amount')) || 0); }
  await gdb.collection('servioMeta').doc('platform').collection('log').add({ rid, action: 'peek', details: {}, byEmail: admin.email, at: FieldValue.serverTimestamp() });
  return {
    month, employees,
    activity: audits.docs.map((d) => ({ action: String(d.get('action') ?? ''), by: d.get('actorEmail') ?? (d.get('actorUid') === 'system' ? 'النظام' : null), role: d.get('actorRole') ?? null, target: d.get('targetType') ?? null, targetName: name.get(String(d.get('targetId') ?? '')) ?? null, atMs: ms(d.get('at')) })),
    attendance: att.docs.map((d) => { const c = (d.get('counts') ?? {}) as Record<string, number>; return { date: String(d.get('date') ?? (d.get('from') ? `${d.get('from')} → ${d.get('to')}` : d.id)), rows: Number(d.get('rows') ?? 0), counts: c, uploadedBy: d.get('uploadedByName') ?? null, atMs: ms(d.get('uploadedAt')) }; }),
    requests: reqs.docs.map((d) => ({ type: String(d.get('type') ?? ''), status: String(d.get('status') ?? ''), from: name.get(String(d.get('employeeId') ?? '')) ?? '', date: d.get('date') ?? d.get('fromDate') ?? null, atMs: Number(d.get('createdAtMs')) || null })),
    payItems: adjSum,
    lastRatingDate: ratings.docs[0]?.get('date') ?? null,
  };
}, { always: true, timeoutSeconds: 60 });

/** Owner console → "الربط والمفاتيح": Gemini + PayPal keys (only masked values ever leave the server). */
export const platformKeysGet = callable<void, unknown>(async (r) => {
  assertPlatformAdmin(r);
  const k = await platformKeys();
  return {
    claude: { set: !!(k.claudeKey || process.env.ANTHROPIC_API_KEY), masked: mask(k.claudeKey) },
    gemini: { set: !!(k.geminiKey || process.env.GEMINI_API_KEY), masked: mask(k.geminiKey) || (process.env.GEMINI_API_KEY ? 'من Secret Manager' : '') },
    paypal: { set: !!(k.paypalClientId && k.paypalSecret), clientId: mask(k.paypalClientId), mode: k.paypalMode === 'sandbox' ? 'sandbox' : 'live' },
    eleven: { set: !!k.elevenKey, masked: mask(k.elevenKey), voiceId: k.elevenVoiceId || DEFAULT_VOICE, model: k.elevenModel || DEFAULT_TTS_MODEL },
  };
}, { always: true, secrets: [GEMINI_SECRET], timeoutSeconds: 120 });

export const platformKeysSet = callable<{ claudeKey?: string; geminiKey?: string; paypalClientId?: string; paypalSecret?: string; paypalMode?: 'sandbox' | 'live'; elevenKey?: string; elevenVoiceId?: string; elevenModel?: string }, { ok: true }>(async (r) => {
  const admin = assertPlatformAdmin(r);
  assertRecentLogin(r, 60);
  const patch: Record<string, unknown> = {};
  const ck = str(r.data.claudeKey, 300);
  if (ck) {
    if (/^sk-ant-oat/.test(ck)) throw new HttpsError('invalid-argument', 'ده توكن اشتراك Claude Code، مش بيشتغل في المواقع. محتاج مفتاح API بيبدأ بـ sk-ant-api من console.anthropic.com.');
    if (!/^sk-ant-api[A-Za-z0-9_\-]{20,}$/.test(ck)) throw new HttpsError('invalid-argument', 'مفتاح Claude شكله غلط — لازم يبدأ بـ sk-ant-api، انسخه كامل من console.anthropic.com.');
    patch.claudeKey = ck;
  }
  const g = str(r.data.geminiKey, 200);
  if (g) { if (!/^[A-Za-z0-9_.\-]{20,}$/.test(g)) throw new HttpsError('invalid-argument', 'مفتاح Gemini شكله غلط — انسخه كامل من Google AI Studio.'); patch.geminiKey = g; }
  const id = str(r.data.paypalClientId, 200); const sec = str(r.data.paypalSecret, 200);
  if (id) patch.paypalClientId = id;
  if (sec) patch.paypalSecret = sec;
  if (r.data.paypalMode === 'sandbox' || r.data.paypalMode === 'live') patch.paypalMode = r.data.paypalMode;
  const ek = str(r.data.elevenKey, 200);
  if (ek) { if (!/^[A-Za-z0-9_\-]{20,}$/.test(ek)) throw new HttpsError('invalid-argument', 'مفتاح ElevenLabs شكله غلط — انسخه كامل من الموقع بتاعهم.'); patch.elevenKey = ek; }
  const ev = str(r.data.elevenVoiceId, 60);
  if (ev) { if (!/^[A-Za-z0-9]{10,40}$/.test(ev)) throw new HttpsError('invalid-argument', 'كود الصوت (Voice ID) شكله غلط.'); patch.elevenVoiceId = ev; }
  const em = str(r.data.elevenModel, 60);
  if (em) { if (!/^eleven_[a-z0-9_]+$/.test(em)) throw new HttpsError('invalid-argument', 'اسم الموديل غلط.'); patch.elevenModel = em; }
  if (!Object.keys(patch).length) throw new HttpsError('invalid-argument', 'مفيش حاجة اتكتبت.');
  await gdb.collection('servioMeta').doc('keys').set(patch, { merge: true });
  clearKeysCache();
  await gdb.collection('servioMeta').doc('platform').collection('log').add({ rid: null, action: 'keys', details: { fields: Object.keys(patch) }, byEmail: admin.email, at: FieldValue.serverTimestamp() });
  return { ok: true };
}, { always: true });

/** Tries the saved keys for real and says what works. */
export const platformKeysTest = callable<{ which: 'claude' | 'gemini' | 'paypal' | 'eleven' }, { ok: boolean; message: string }>(async (r) => {
  assertPlatformAdmin(r);
  clearKeysCache();
  try {
    if (r.data.which === 'eleven') { const b = await tts('أهلًا بيك، الصوت شغال تمام.'); return { ok: true, message: `الصوت شغال ✔ (${Math.round(b.length / 1024)} كيلوبايت)` }; }
    if (r.data.which === 'paypal') { const mode = await testPaypal(); return { ok: true, message: `PayPal شغال ✔ (${mode === 'live' ? 'حقيقي — فلوس حقيقية' : 'تجريبي Sandbox'})` }; }
    if (r.data.which === 'claude') {
      const key = await claudeKey();
      if (!key) return { ok: false, message: 'مفتاح Claude مش متحط.' };
      const res = await claudeGenerate(key, { contents: [{ role: 'user', parts: [{ text: 'رد بكلمة واحدة: تمام' }] }], maxOutputTokens: 50, timeoutMs: 90000 });
      return { ok: true, message: `Claude شغال ✔ (${res.model}) — كل خدمات الذكاء الاصطناعي ماشية عليه دلوقتي` };
    }
    const res = await geminiGenerate({ contents: [{ role: 'user', parts: [{ text: 'رد بكلمة واحدة: تمام' }] }], maxOutputTokens: 50, timeoutMs: 90000, onlyGemini: true });
    return { ok: true, message: `الذكاء الاصطناعي شغال ✔ (${res.model})` };
  } catch (e) {
    return { ok: false, message: e instanceof HttpsError ? e.message : 'فشل الاختبار.' };
  }
}, { always: true, secrets: [GEMINI_SECRET], timeoutSeconds: 120 });

/** Unexpected errors from people's browsers. Same error on the same page is counted on one doc per day, so a broken page can't flood the database. */
export const logClientError = callable<{ kind?: string; message?: string; stack?: string; path?: string; ua?: string }, { ok: true }>(async (r) => {
  if (!r.auth) return { ok: true };
  assertRate(r, 'logClientError', 20, 60_000);
  const message = str(r.data?.message, 300);
  if (!message) return { ok: true };
  const path = str(r.data?.path, 120).replace(/[0-9A-Za-z]{18,}/g, ':id');
  const day = localDate();
  const id = `${day}_${createHash('sha1').update(`${message}|${path}`).digest('hex').slice(0, 16)}`;
  const tok = r.auth.token as Record<string, unknown>;
  await gdb.collection('clientErrors').doc(id).set({
    day, message, path, kind: str(r.data?.kind, 20) || 'error', stack: str(r.data?.stack, 1500), ua: str(r.data?.ua, 200),
    rid: typeof tok.rid === 'string' ? tok.rid : null, role: typeof tok.role === 'string' ? tok.role : null,
    count: FieldValue.increment(1), lastAtMs: Date.now(),
  }, { merge: true });
  return { ok: true };
}, { always: true });

/* ───────── Idle trial accounts ───────── */

/** A trial restaurant nobody added staff to in 14 days is paused (nothing is deleted; the owner can turn it back on). */
export const IDLE_TRIAL_DAYS = 14;
const KEEP = new Set(['saada', 'demo']);
export const archiveIdleTrials = onSchedule({ schedule: '15 5 * * *', timeZone: 'Africa/Cairo', region: 'europe-west1' }, async () => {
  const snap = await gdb.collection('restaurants').get();
  const cutoff = Date.now() - IDLE_TRIAL_DAYS * 86400000;
  for (const d of snap.docs) {
    const v = d.data();
    if (KEEP.has(d.id) || v.isDemo === true || v.deleted === true || v.suspended === true || v.approval === 'rejected') continue;
    if ((v.plan as RestaurantPlan | undefined)?.tier !== 'trial') continue;
    const created = ms(v.createdAt);
    if (!created || created > cutoff) continue;
    const staff = (await d.ref.collection('employees').count().get()).data().count;
    if (staff > 1) continue; // more than the owner himself = somebody is really using it
    await d.ref.set({ suspended: true, autoArchived: true, autoArchivedAtMs: Date.now(), platformReason: `الحساب اتوقف لوحده: مفيش موظفين اتضافوا خلال ${IDLE_TRIAL_DAYS} يوم. كلّم الدعم لو عاوز ترجّعه.` }, { merge: true });
    await gdb.collection('servioMeta').doc('platform').collection('log').add({ rid: d.id, action: 'auto_archive', details: { name: v.name ?? d.id, staff }, byEmail: 'system', at: FieldValue.serverTimestamp() });
  }
});
