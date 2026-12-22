/**
 * Site visitors for the platform owner (like a shop's "live view"): how many visited, who is on the site now,
 * their country/city and device. Country/city come from an IP lookup service (ipapi.co, then ipwho.is) once per
 * visit, else from the browser's time zone. The IP address itself is never stored.
 */
import type { CallableRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { callable, gdb, FieldValue, str, assertRate, clientIp } from './common';
import { assertPlatformAdmin } from './platform';
import { isPlatformAdmin } from '../../shared/platform';
import { localDate } from '../../shared/dates';
import { addDays } from '../../shared/srs';
import { TZ_PLACE, DEVICE_KINDS } from '../../shared/visits';

const ROOT = gdb.collection('servioMeta').doc('visits');
const LIVE = ROOT.collection('live');
const DAYS = ROOT.collection('days');
export const LIVE_MS = 75_000;

const key = (v: string) => v.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || 'other';
function header(r: CallableRequest<unknown>, name: string): string {
  const h = (r.rawRequest as unknown as { headers?: Record<string, string | string[] | undefined> } | undefined)?.headers?.[name];
  const v = Array.isArray(h) ? h[0] : h;
  return v && v !== 'ZZ' && v !== '?' ? String(v).slice(0, 60) : '';
}
type Place = { country: string; city: string; geo: 'ip' | 'tz' | 'none' };
const ipCache = new Map<string, { p: Place; at: number }>();
async function fetchJson(url: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2000), headers: { 'User-Agent': 'ivra-visits/1.0' } });
    return res.ok ? ((await res.json()) as Record<string, unknown>) : null;
  } catch { return null; }
}
/** Country and city of an IP address from a free lookup service; null when unknown. */
async function ipPlace(ip: string): Promise<Place | null> {
  if (!/^[0-9a-fA-F:.]{3,45}$/.test(ip)) return null;
  const hit = ipCache.get(ip);
  if (hit && Date.now() - hit.at < 6 * 3600_000) return hit.p;
  const ok = (cc: unknown, city: unknown): Place | null => (typeof cc === 'string' && /^[A-Z]{2}$/i.test(cc) ? { country: cc.toUpperCase(), city: typeof city === 'string' ? city.slice(0, 60) : '', geo: 'ip' } : null);
  let p: Place | null = null;
  const a = await fetchJson(`https://ipapi.co/${encodeURIComponent(ip)}/json/`);
  if (a && !a.error) p = ok(a.country_code, a.city);
  if (!p) { const b = await fetchJson(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country_code,city`); if (b && b.success !== false) p = ok(b.country_code, b.city); }
  if (p) { ipCache.set(ip, { p, at: Date.now() }); if (ipCache.size > 5000) ipCache.clear(); }
  return p;
}

async function placeOf(r: CallableRequest<unknown>, tz: string): Promise<Place> {
  const viaIp = await ipPlace(clientIp(r));
  if (viaIp) return viaIp;
  return placeFromHeaders(r, tz);
}
function placeFromHeaders(r: CallableRequest<unknown>, tz: string): Place {
  const cc = header(r, 'x-appengine-country') || header(r, 'x-client-geo-country') || header(r, 'cf-ipcountry');
  if (cc) {
    const city = header(r, 'x-appengine-city') || header(r, 'x-client-geo-city');
    return { country: cc.toUpperCase().slice(0, 2), city: city ? city.replace(/\b\w/g, (c) => c.toUpperCase()) : '', geo: 'ip' as const };
  }
  const p = TZ_PLACE[tz];
  return p ? { country: p[0], city: p[1], geo: 'tz' as const } : { country: '', city: '', geo: 'none' as const };
}

interface Ping { vid?: string; sid?: string; path?: string; device?: string; os?: string; browser?: string; tz?: string; lang?: string; ref?: string; first?: boolean; returning?: boolean }

/** Called by every open page: once when it opens, then every 30 seconds while it is in front. */
export const trackVisit = callable<Ping, { ok: true }>(async (r) => {
  assertRate(r, 'trackVisit', 12, 60_000);
  const d = r.data ?? {};
  const sid = key(str(d.sid, 40));
  const vid = key(str(d.vid, 40));
  if (sid === 'other' || vid === 'other') return { ok: true };
  const tok = (r.auth?.token ?? {}) as Record<string, unknown>;
  if (r.auth && isPlatformAdmin(tok.email as string)) return { ok: true }; // the owner himself isn't counted
  const device = DEVICE_KINDS.includes(d.device as never) ? (d.device as string) : 'desktop';
  const tz = str(d.tz, 60);
  const ref = LIVE.doc(sid);
  const now = Date.now();
  const base = {
    path: str(d.path, 120).replace(/[0-9A-Za-z]{18,}/g, ':id') || '/', lastSeenMs: now,
    signedIn: !!r.auth, rid: typeof tok.rid === 'string' ? tok.rid : null, role: typeof tok.role === 'string' ? tok.role : null,
  };
  if (!d.first) {
    // heartbeat: one small update; a session we never saw starts below
    try { await ref.update(base); return { ok: true }; } catch { /* unknown session: record it */ }
  }
  const place = await placeOf(r, tz);
  const session = {
    ...base, vid, device, os: str(d.os, 20), browser: str(d.browser, 20), lang: str(d.lang, 12), tz,
    referrer: str(d.ref, 80), startedMs: now, returning: d.returning === true, ...place,
  };
  const day = localDate();
  const inc = FieldValue.increment(1);
  const b = gdb.batch();
  b.set(ref, session);
  b.set(DAYS.doc(day), {
    day, sessions: inc, ...(d.returning ? {} : { newVisitors: inc }),
    byCountry: { [key(place.country || 'unknown')]: inc }, byDevice: { [device]: inc },
  }, { merge: true });
  b.set(ROOT, { sessions: inc, ...(d.returning ? {} : { visitors: inc }), firstDay: day }, { merge: true });
  await b.commit();
  return { ok: true };
}, { always: true });

/** The owner's view: totals, the last 7 days, and everyone on the site right now. */
export const visitsOverview = callable<void, unknown>(async (r) => {
  assertPlatformAdmin(r);
  const now = Date.now();
  const since = addDays(localDate(), -6);
  const [root, days, live] = await Promise.all([
    ROOT.get(),
    DAYS.where('day', '>=', since).get(),
    LIVE.where('lastSeenMs', '>=', now - LIVE_MS).orderBy('lastSeenMs', 'desc').limit(200).get(),
  ]);
  const rids = [...new Set(live.docs.map((x) => x.get('rid')).filter((x): x is string => !!x))];
  const names: Record<string, string> = {};
  await Promise.all(rids.map(async (id) => { const s = await gdb.collection('restaurants').doc(id).get(); names[id] = (s.get('name') as string) ?? id; }));
  return {
    nowMs: now,
    total: { sessions: root.get('sessions') ?? 0, visitors: root.get('visitors') ?? 0, since: root.get('firstDay') ?? null },
    days: days.docs.map((x) => ({ day: x.id, sessions: x.get('sessions') ?? 0, newVisitors: x.get('newVisitors') ?? 0, byCountry: x.get('byCountry') ?? {}, byDevice: x.get('byDevice') ?? {} })).sort((a, b) => a.day.localeCompare(b.day)),
    live: live.docs.map((x) => {
      const v = x.data();
      return {
        id: x.id, path: v.path, device: v.device, os: v.os, browser: v.browser, country: v.country, city: v.city, geo: v.geo,
        signedIn: v.signedIn, role: v.role, restaurant: v.rid ? names[v.rid] ?? v.rid : null, returning: v.returning,
        startedMs: v.startedMs, lastSeenMs: v.lastSeenMs, referrer: v.referrer,
      };
    }),
  };
}, { always: true });

/** Live-session docs are only for "who is here now"; the daily counters keep the history. */
export const cleanupLiveVisits = onSchedule({ schedule: '40 4 * * *', timeZone: 'Africa/Cairo', region: 'europe-west1' }, async () => {
  const old = await LIVE.where('lastSeenMs', '<', Date.now() - 2 * 86400000).limit(5000).get();
  for (let i = 0; i < old.docs.length; i += 400) {
    const b = gdb.batch();
    old.docs.slice(i, i + 400).forEach((x) => b.delete(x.ref));
    await b.commit();
  }
});
