import { Component, type ReactNode } from 'react';

const RELOAD_KEY = 'servio.chunkReloadAt';

/** After a new version is published, an open tab can ask for a page file that no longer exists: reload once to get the new version. */
function isStaleChunk(e: unknown) {
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError/i.test(String((e as Error)?.message ?? e));
}
function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
    if (Date.now() - last < 30_000) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch { /* storage blocked: still reload */ }
  window.location.reload();
  return true;
}
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (ev) => { if (reloadOnce()) ev.preventDefault(); });
}

/** Any crash inside a page shows a clear message with a reload button instead of a blank white screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) { return { error }; }
  componentDidCatch(error: unknown) {
    console.error('page crashed', error);
    if (isStaleChunk(error)) reloadOnce();
    else void import('@/lib/errorLog').then((m) => m.reportError(error, 'crash'));
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-[60dvh] place-items-center p-6 text-center">
        <div className="max-w-sm">
          <p className="text-lg font-bold">حصلت مشكلة في الصفحة دي 😕</p>
          <p className="mt-2 text-sm text-muted">جرّب تحدّث الصفحة. لو المشكلة فضلت، ارجع للرئيسية.</p>
          <div className="mt-4 flex justify-center gap-2">
            <button className="rounded-xl bg-teal px-4 py-2 font-semibold text-white" onClick={() => window.location.reload()}>تحديث الصفحة</button>
            <button className="rounded-xl border border-line px-4 py-2 font-semibold" onClick={() => { window.location.href = '/'; }}>الرئيسية</button>
          </div>
        </div>
      </div>
    );
  }
}
