/** Tells the platform owner's "visitors" panel this page is open (once on open, then every 30s while in front). No IP or personal data is sent. */
import { call } from './firebase';
import { deviceOf } from '@shared/visits';

const rand = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
function id(store: Storage, k: string): { v: string; fresh: boolean } {
  try { const v = store.getItem(k); if (v) return { v, fresh: false }; const n = rand(); store.setItem(k, n); return { v: n, fresh: true }; } catch { return { v: rand(), fresh: true }; }
}

let started = false;
export function startVisitTracking() {
  if (started || typeof window === 'undefined' || /localhost|127\.0\.0\.1/.test(location.hostname) || navigator.webdriver) return;
  started = true;
  const vid = id(localStorage, 'ivra.vid');
  const sid = id(sessionStorage, 'ivra.sid');
  const d = deviceOf(navigator.userAgent);
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* old browser */ }
  let ref = ''; try { ref = document.referrer ? new URL(document.referrer).hostname : ''; if (ref === location.hostname) ref = ''; } catch { /* ignore */ }
  let first = sid.fresh;
  const ping = () => {
    if (document.visibilityState === 'hidden') return;
    void call('trackVisit', { vid: vid.v, sid: sid.v, path: location.pathname, ...d, tz, lang: navigator.language, ref, first, returning: !vid.fresh }).catch(() => {});
    first = false;
  };
  setTimeout(ping, 4000); // after the page has settled, so it never competes with the first load
  setInterval(ping, 30_000);
  document.addEventListener('visibilitychange', ping);
  let last = location.pathname;
  setInterval(() => { if (location.pathname !== last) { last = location.pathname; ping(); } }, 2000);
}
