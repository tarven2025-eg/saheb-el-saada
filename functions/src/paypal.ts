/**
 * PayPal subscriptions: the restaurant manager subscribes to a plan; the money goes to the platform owner's PayPal.
 * Keys (client id / secret / mode) are entered by the owner in his console. Plans are created in PayPal on first use.
 */
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { callable, callerOf, gdb, tenantRoot, currentRid, HttpsError, FieldValue, audit, securityEvent, assertAllBranches } from './common';
import { platformKeys } from './keys';
import { PLANS, EXTRA_BRANCH_EGP, usdOf, type RestaurantPlan } from '../../shared/plans';
import { publicConfig } from './publicConfig';

/** 'branches' = extra branches only, for lifetime (free) accounts. */
type Tier = 'starter' | 'pro' | 'branches';
const DAY = 86400000;

async function creds() {
  const k = await platformKeys();
  if (!k.paypalClientId || !k.paypalSecret) throw new HttpsError('failed-precondition', 'الدفع لسه متفعلش — تواصل مع فريق IVRA.');
  const mode = k.paypalMode === 'sandbox' ? 'sandbox' : 'live';
  return { id: k.paypalClientId, secret: k.paypalSecret, mode, base: mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com' };
}

let tok: { key: string; value: string; exp: number } | null = null;
async function pp<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const c = await creds();
  const key = `${c.mode}:${c.id}`;
  if (!tok || tok.key !== key || tok.exp < Date.now()) {
    const r = await fetch(`${c.base}/v1/oauth2/token`, {
      method: 'POST', body: 'grant_type=client_credentials',
      headers: { authorization: 'Basic ' + Buffer.from(`${c.id}:${c.secret}`).toString('base64'), 'content-type': 'application/x-www-form-urlencoded' },
    });
    const j = (await r.json().catch(() => ({}))) as any;
    if (!r.ok) { console.error('paypal token', r.status, j); throw new HttpsError('failed-precondition', 'مفاتيح PayPal غلط — صاحب المنصة لازم يراجعها.'); }
    tok = { key, value: j.access_token, exp: Date.now() + (Number(j.expires_in) - 120) * 1000 };
  }
  const r = await fetch(`${c.base}${path}`, {
    method, body: body ? JSON.stringify(body) : undefined,
    headers: { authorization: `Bearer ${tok.value}`, 'content-type': 'application/json', prefer: 'return=representation' },
  });
  if (r.status === 204) return {} as T;
  const j = (await r.json().catch(() => ({}))) as any;
  if (!r.ok) { console.error('paypal', method, path, r.status, JSON.stringify(j).slice(0, 800)); throw new HttpsError('unavailable', 'PayPal مش متاح دلوقتي، جرب تاني بعد شوية.'); }
  return j as T;
}

/** Monthly price in EGP. */
export const priceOf = (tier: Tier, extra: number) => (tier === 'branches' ? 0 : PLANS[tier].priceEgp) + extra * EXTRA_BRANCH_EGP;

/** One PayPal plan per (tier, extra branches), created once and remembered in servioMeta/paypal. */
async function planId(tier: Tier, extra: number): Promise<string> {
  await publicConfig(true); // the owner may have changed the prices
  const c = await creds();
  const ref = gdb.collection('servioMeta').doc('paypal');
  const scope = `${c.mode}_${c.id.slice(0, 10)}`.replace(/[^A-Za-z0-9_]/g, '');
  const snap = await ref.get();
  const saved = snap.get(scope) as { productId?: string; plans?: Record<string, string> } | undefined;
  const usd = usdOf(priceOf(tier, extra));
  // the price is part of the key, so a price change makes new PayPal plans instead of reusing old ones
  const k = `${tier}_${extra}_${Math.round(usd * 100)}`;
  if (saved?.plans?.[k]) return saved.plans[k];
  let productId = saved?.productId;
  if (!productId) {
    const p = await pp<{ id: string }>('POST', '/v1/catalogs/products', { name: 'IVRA', description: 'Restaurant staff training & performance', type: 'SERVICE', category: 'SOFTWARE' });
    productId = p.id;
  }
  const name = tier === 'branches' ? `IVRA فروع زيادة × ${extra}` : `IVRA ${PLANS[tier].nameAr}${extra ? ` + ${extra} فرع` : ''}`;
  const plan = await pp<{ id: string }>('POST', '/v1/billing/plans', {
    product_id: productId, name, status: 'ACTIVE',
    billing_cycles: [{ frequency: { interval_unit: 'MONTH', interval_count: 1 }, tenure_type: 'REGULAR', sequence: 1, total_cycles: 0, pricing_scheme: { fixed_price: { value: usd.toFixed(2), currency_code: 'USD' } } }],
    payment_preferences: { auto_bill_outstanding: true, payment_failure_threshold: 2 },
  });
  await ref.set({ [scope]: { productId, plans: { ...(saved?.plans ?? {}), [k]: plan.id } } }, { merge: true });
  return plan.id;
}

const ALLOWED_ORIGINS = /^https:\/\/(ivra|brigenza|servioapp|saheb-el-saada)\.(web\.app|firebaseapp\.com)$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

/** Manager picks a plan → a PayPal subscription is created → he is sent to PayPal to approve it. */
export const paypalSubscribe = callable<{ tier: Tier; extraBranches?: number; origin: string }, { approveUrl: string; subscriptionId: string }>(async (r) => {
  const c = callerOf(r, 'gm');
  assertAllBranches();
  const tier = r.data.tier;
  if (tier !== 'starter' && tier !== 'pro' && tier !== 'branches') throw new HttpsError('invalid-argument', 'اختار الباقة.');
  const extra = Math.max(0, Math.min(20, Math.round(Number(r.data.extraBranches) || 0)));
  const cur = ((await tenantRoot().get()).get('plan') ?? {}) as RestaurantPlan;
  const lifetime = cur.status === 'lifetime' || cur.tier === 'lifetime';
  // a lifetime account never buys a plan (it would lose "lifetime"); it only pays for extra branches
  if (lifetime && tier !== 'branches') throw new HttpsError('failed-precondition', 'مطعمك مفعّل مدى الحياة — مش محتاج باقة.');
  if (!lifetime && tier === 'branches') throw new HttpsError('failed-precondition', 'اختار الباقة.');
  if (tier === 'branches' && extra < 1) throw new HttpsError('invalid-argument', 'اختار عدد الفروع الزيادة.');
  if (lifetime && cur.paypalSubscriptionId && (cur.branchesPaidThroughMs ?? 0) > Date.now()) throw new HttpsError('failed-precondition', 'عندك اشتراك فروع شغال — الغيه الأول وبعدين اشترك بالعدد الجديد.');
  const origin = ALLOWED_ORIGINS.test(String(r.data.origin)) ? String(r.data.origin) : 'https://ivra.web.app';
  const rid = currentRid()!;
  const sub = await pp<{ id: string; links: { rel: string; href: string }[] }>('POST', '/v1/billing/subscriptions', {
    plan_id: await planId(tier, extra), custom_id: rid,
    application_context: { brand_name: 'IVRA', locale: 'ar-EG', shipping_preference: 'NO_SHIPPING', user_action: 'SUBSCRIBE_NOW', return_url: `${origin}/setup?paypal=return`, cancel_url: `${origin}/setup?paypal=cancel` },
  });
  const approveUrl = sub.links?.find((l) => l.rel === 'approve')?.href;
  if (!approveUrl) throw new HttpsError('unavailable', 'PayPal مردش بلينك الدفع، جرب تاني.');
  let host = '';
  try { const u = new URL(approveUrl); host = u.protocol === 'https:' ? u.hostname : ''; } catch { /* not a URL */ }
  if (host !== 'www.paypal.com' && host !== 'www.sandbox.paypal.com') {
    securityEvent('paypal_bad_approve_url', { rid, host });
    throw new HttpsError('unavailable', 'PayPal مردش بلينك الدفع، جرب تاني.');
  }
  await tenantRoot().set({ paypalPending: { id: sub.id, tier, extraBranches: extra, at: Date.now() } }, { merge: true });
  await audit(c, 'billing.subscribe_start', 'restaurant', rid, { tier, extra, subscriptionId: sub.id });
  return { approveUrl, subscriptionId: sub.id };
}, { always: true });

type PPSub = { id: string; status: string; custom_id?: string; plan_id: string; billing_info?: { next_billing_time?: string; last_payment?: { time?: string } } };

/** What was actually bought: the tier and extra branches of the PayPal plan the subscription is on (from the plans we created). */
async function boughtOf(planIdValue: string): Promise<{ tier: Tier; extra: number } | null> {
  const doc = (await gdb.collection('servioMeta').doc('paypal').get()).data() ?? {};
  for (const scope of Object.values(doc)) {
    const plans = (scope as { plans?: Record<string, string> } | null)?.plans ?? {};
    for (const [k, v] of Object.entries(plans)) {
      if (v !== planIdValue) continue;
      const [t, e] = k.split('_');
      if (t === 'starter' || t === 'pro' || t === 'branches') return { tier: t, extra: Math.max(0, Math.round(Number(e) || 0)) };
    }
  }
  return null;
}

/** Writes the PayPal subscription state onto the restaurant's plan. The tier always comes from the PayPal plan that was paid, never from the caller. */
async function applySub(rid: string, s: PPSub, claimedTier: Tier, claimedExtra: number) {
  const bought = await boughtOf(s.plan_id);
  if (!bought && s.status === 'ACTIVE') {
    securityEvent('paypal_unknown_plan', { rid, subscriptionId: s.id, planId: s.plan_id });
    return 'pending';
  }
  if (bought && (bought.tier !== claimedTier || bought.extra !== claimedExtra)) securityEvent('paypal_plan_mismatch', { rid, subscriptionId: s.id, claimed: `${claimedTier}_${claimedExtra}`, paid: `${bought.tier}_${bought.extra}` });
  const tier = bought?.tier ?? claimedTier;
  const extra = bought?.extra ?? claimedExtra;
  const ref = gdb.collection('restaurants').doc(rid);
  const cur = ((await ref.get()).get('plan') ?? {}) as RestaurantPlan;
  const next = s.billing_info?.next_billing_time ? Date.parse(s.billing_info.next_billing_time) : Date.now() + 31 * DAY;
  let plan: RestaurantPlan;
  if (tier === 'branches' || cur.tier === 'lifetime') {
    // lifetime account: only the extra-branches part changes; it stays lifetime whatever PayPal says
    if (s.status === 'APPROVAL_PENDING' || s.status === 'APPROVED') return 'pending';
    plan = s.status === 'ACTIVE'
      ? { ...cur, tier: 'lifetime', status: 'lifetime', extraBranches: extra, paypalSubscriptionId: s.id, branchesPaidThroughMs: next + DAY }
      : { ...cur, tier: 'lifetime', status: 'lifetime', paypalSubscriptionId: null }; // ended: extra branches run until branchesPaidThroughMs
  } else if (s.status === 'ACTIVE') plan = { ...cur, tier, status: 'active', paypalSubscriptionId: s.id, paidThroughMs: next + DAY, extraBranches: extra };
  else if (s.status === 'APPROVAL_PENDING' || s.status === 'APPROVED') return 'pending';
  else plan = { ...cur, status: cur.status === 'lifetime' ? 'lifetime' : 'canceled', paypalSubscriptionId: s.id };
  await ref.set({ plan, paypalPending: FieldValue.delete(), billingUpdatedAt: FieldValue.serverTimestamp() }, { merge: true });
  await gdb.collection('billingEvents').add({ rid, subscriptionId: s.id, status: s.status, tier, extraBranches: extra, at: FieldValue.serverTimestamp() });
  return s.status === 'ACTIVE' ? 'active' : 'ended';
}

/** After returning from PayPal: check the subscription and turn the plan on. */
export const paypalConfirm = callable<{ subscriptionId?: string }, { status: string }>(async (r) => {
  const c = callerOf(r, 'gm');
  assertAllBranches();
  const rid = currentRid()!;
  const pend = (await tenantRoot().get()).get('paypalPending') as { id: string; tier: Tier; extraBranches: number } | undefined;
  const id = String(r.data.subscriptionId || pend?.id || '');
  if (!/^I-[A-Z0-9]+$/.test(id)) throw new HttpsError('invalid-argument', 'مفيش اشتراك نأكده.');
  const s = await pp<PPSub>('GET', `/v1/billing/subscriptions/${id}`);
  if (s.custom_id !== rid) throw new HttpsError('permission-denied', 'الاشتراك ده مش لمطعمك.');
  const curPlan = (await tenantRoot().get()).get('plan') as RestaurantPlan | undefined;
  const tier = pend?.id === id ? pend.tier : curPlan?.tier === 'lifetime' ? 'branches' : (curPlan?.tier as Tier) ?? 'starter';
  const extra = pend?.id === id ? pend.extraBranches : curPlan?.extraBranches ?? 0;
  const status = await applySub(rid, s, tier === 'pro' || tier === 'branches' ? tier : 'starter', extra);
  await audit(c, 'billing.confirm', 'restaurant', rid, { subscriptionId: id, status: s.status });
  return { status };
}, { always: true });

export const paypalCancel = callable<void, { ok: true }>(async (r) => {
  const c = callerOf(r, 'gm');
  assertAllBranches();
  const rid = currentRid()!;
  const plan = ((await tenantRoot().get()).get('plan') ?? {}) as RestaurantPlan;
  if (!plan.paypalSubscriptionId) throw new HttpsError('failed-precondition', 'مفيش اشتراك PayPal شغال.');
  await pp('POST', `/v1/billing/subscriptions/${plan.paypalSubscriptionId}/cancel`, { reason: 'Canceled by the restaurant manager' });
  // stays usable until the end of what was paid (lifetime: the extra branches run until branchesPaidThroughMs)
  await tenantRoot().set({ plan: plan.status === 'lifetime' ? { ...plan, paypalSubscriptionId: null } : { ...plan, status: 'canceled' } }, { merge: true });
  await audit(c, 'billing.cancel', 'restaurant', rid, { subscriptionId: plan.paypalSubscriptionId });
  return { ok: true };
}, { always: true });

/** Daily: renewals extend the paid date, failed/cancelled subscriptions end at the paid date. */
export const paypalSync = onSchedule({ schedule: '30 4 * * *', timeZone: 'Africa/Cairo' }, async () => {
  const k = await platformKeys();
  if (!k.paypalClientId || !k.paypalSecret) return;
  const snap = await gdb.collection('restaurants').get();
  for (const d of snap.docs) {
    const plan = d.get('plan') as RestaurantPlan | undefined;
    const pend = d.get('paypalPending') as { id: string; tier: Tier; extraBranches: number } | undefined;
    const id = pend?.id ?? (plan?.status === 'active' || plan?.status === 'lifetime' ? plan.paypalSubscriptionId : null);
    if (!id) continue;
    try {
      const s = await pp<PPSub>('GET', `/v1/billing/subscriptions/${id}`);
      if (s.custom_id !== d.id) continue;
      const t = pend?.id === id ? pend.tier : plan?.tier;
      const tier: Tier = t === 'pro' ? 'pro' : t === 'branches' || t === 'lifetime' ? 'branches' : 'starter';
      await applySub(d.id, s, tier, pend?.id === id ? pend.extraBranches : plan?.extraBranches ?? 0);
    } catch (e) { console.error('paypal sync', d.id, e); }
  }
});

/** Owner console: check the PayPal keys work. */
export async function testPaypal() {
  tok = null;
  const c = await creds();
  await pp('GET', '/v1/catalogs/products?page_size=1');
  return c.mode;
}
