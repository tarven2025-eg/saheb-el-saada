/** Sends unexpected page errors to the platform owner (Servio console → أخطاء الموقع). At most a few per visit. */
import { call } from './firebase';

let sent = 0;
const seen = new Set<string>();
const IGNORE = /ResizeObserver loop|Loading chunk|dynamically imported module|Failed to fetch|NetworkError|network-request-failed|Load failed|AbortError/i;

export function reportError(err: unknown, kind = 'error') {
  try {
    const e = err as { message?: string; stack?: string } | undefined;
    const message = String(e?.message ?? err ?? '').slice(0, 300);
    if (!message || IGNORE.test(message) || sent >= 5 || seen.has(message)) return;
    seen.add(message); sent++;
    void call('logClientError', { kind, message, stack: String(e?.stack ?? '').slice(0, 1500), path: location.pathname, ua: navigator.userAgent.slice(0, 200) }).catch(() => {});
  } catch { /* never let reporting break the page */ }
}

export function installErrorLog() {
  window.addEventListener('error', (ev) => reportError(ev.error ?? ev.message));
  window.addEventListener('unhandledrejection', (ev) => reportError(ev.reason, 'promise'));
}
