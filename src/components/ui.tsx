import { createPortal } from 'react-dom';
import { createContext, useCallback, useContext, useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { X, Loader2, AlertTriangle, CheckCircle2, Info, Inbox } from 'lucide-react';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold';
export function Button({ variant = 'primary', size = 'md', loading, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; loading?: boolean }) {
  const v = {
    primary: 'bg-gradient-to-l from-teal to-teal-2 text-white shadow-[0_6px_16px_-8px_var(--teal)] hover:shadow-[0_10px_22px_-8px_var(--teal)] hover:brightness-105 dark:text-[#0f1716]',
    secondary: 'bg-surface text-ink border border-line hover:bg-surface-2',
    ghost: 'text-ink hover:bg-surface-2',
    danger: 'bg-crimson text-white hover:brightness-110 dark:text-[#0f1716]',
    gold: 'bg-gradient-to-l from-gold to-gold-2 text-white shadow-[0_6px_16px_-8px_var(--gold)] hover:brightness-105 dark:text-[#0f1716]',
  }[variant];
  const s = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm', lg: 'h-12 px-6 text-base' }[size];
  return (
    <button {...p} disabled={p.disabled || loading} className={cx('press inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap', v, s, className)}>
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Card({ className, children, title, actions, subtitle }: { className?: string; children?: ReactNode; title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <section className={cx('min-w-0 rounded-2xl border border-line bg-surface/95 p-4 sm:p-5 shadow-[0_1px_0_rgb(0_0_0/0.02),0_8px_24px_-18px_rgb(13_122_115/0.35)] backdrop-blur-sm print-area', className)}>
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title && <h3 className="text-base font-bold text-ink font-sans">{title}</h3>}
            {subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap gap-2 no-print">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, actions, icon }: { title: string; subtitle?: ReactNode; actions?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="flex items-center gap-3">
        {icon && <div className="floaty grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-teal to-teal-2 text-white shadow-[0_8px_20px_-8px_var(--teal)]">{icon}</div>}
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold leading-tight">{title}</h1>
          {subtitle && <p className="text-sm text-muted mt-1">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2 no-print">{actions}</div>}
    </div>
  );
}

export function Badge({ tone = 'neutral', children, className }: { tone?: 'neutral' | 'teal' | 'gold' | 'crimson' | 'ok' | 'green' | 'black'; children: ReactNode; className?: string }) {
  const t = { neutral: 'bg-surface-2 text-muted', teal: 'bg-teal-soft text-teal', gold: 'bg-gold-soft text-gold', crimson: 'bg-crimson-soft text-crimson', ok: 'bg-teal-soft text-ok', green: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200', black: 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900' }[tone];
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', t, className)}>{children}</span>;
}

export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-crimson">{error}</span>}
    </label>
  );
}
const inputCls = 'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-teal focus:outline-none';
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(inputCls, 'h-10', p.className)} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...p} className={cx(inputCls, p.className)} />;
export const Select = ({ children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(inputCls, 'h-10', p.className)}>{children}</select>;

export function Checkbox({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; disabled?: boolean }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" disabled={disabled} checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[var(--teal)]" />
      <span>{label}</span>
    </label>
  );
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  // rendered on <body>: an animated parent (transform) would otherwise trap the fixed overlay inside the page box
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4" onMouseDown={onClose} role="dialog" aria-modal>
      <div onMouseDown={(e) => e.stopPropagation()} className={cx('toast-in flex max-h-[92vh] w-full flex-col rounded-t-2xl sm:rounded-2xl border border-line bg-surface shadow-xl', wide ? 'sm:max-w-4xl' : 'sm:max-w-xl')}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="text-lg font-bold font-sans">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-surface-2" aria-label="إغلاق"><X className="size-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function SidePanel({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode }) {
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-40 flex bg-black/30" onMouseDown={onClose}>
      <aside onMouseDown={(e) => e.stopPropagation()} className="ms-auto h-full w-full max-w-2xl overflow-y-auto border-s border-line bg-canvas shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-5 py-3">
          <h2 className="text-lg font-bold font-sans">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-surface-2" aria-label="إغلاق"><X className="size-5" /></button>
        </div>
        <div className="p-4 sm:p-5 space-y-4">{children}</div>
      </aside>
    </div>,
    document.body,
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: ReactNode; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1 no-print" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={cx('press shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold transition-all duration-200', value === t.id ? 'bg-gradient-to-l from-teal to-teal-2 text-white shadow-sm dark:text-[#0f1716]' : 'text-muted hover:bg-surface-2')}>
          {t.label}{t.count != null && <span className="ms-1.5 num opacity-80">({t.count})</span>}
        </button>
      ))}
    </div>
  );
}

export function Spinner({ label = 'جارٍ التحميل…' }: { label?: string }) {
  return <div className="flex items-center justify-center gap-2 py-10 text-muted"><Loader2 className="size-5 animate-spin" />{label}</div>;
}

export function Empty({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line px-4 py-10 text-center">
      <div className="text-muted">{icon ?? <Inbox className="size-8" />}</div>
      <p className="font-semibold">{title}</p>
      {children && <div className="text-sm text-muted max-w-md">{children}</div>}
    </div>
  );
}

export function Alert({ tone = 'info', children, title }: { tone?: 'info' | 'warn' | 'error' | 'ok'; children: ReactNode; title?: string }) {
  const map = {
    info: ['border-teal/30 bg-teal-soft', <Info key="i" className="size-5 text-teal shrink-0" />],
    warn: ['border-gold/40 bg-gold-soft', <AlertTriangle key="w" className="size-5 text-gold shrink-0" />],
    error: ['border-crimson/40 bg-crimson-soft', <AlertTriangle key="e" className="size-5 text-crimson shrink-0" />],
    ok: ['border-ok/30 bg-teal-soft', <CheckCircle2 key="o" className="size-5 text-ok shrink-0" />],
  } as const;
  return (
    <div className={cx('flex gap-3 rounded-xl border p-3 text-sm', map[tone][0])} role={tone === 'error' ? 'alert' : 'status'}>
      {map[tone][1]}
      <div>{title && <p className="font-bold mb-0.5">{title}</p>}<div className="text-ink/90">{children}</div></div>
    </div>
  );
}

export function Stat({ label, value, hint, icon, tone = 'teal' }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: 'teal' | 'gold' | 'crimson' }) {
  const t = { teal: 'bg-teal-soft text-teal', gold: 'bg-gold-soft text-gold', crimson: 'bg-crimson-soft text-crimson' }[tone];
  return (
    <div className="lift rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted">{label}</p>
        {icon && <span className={cx('grid size-8 place-items-center rounded-lg', t)}>{icon}</span>}
      </div>
      <p className="mt-2 text-2xl font-extrabold num">{typeof value === 'number' ? <CountUp value={value} /> : value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Progress({ value, tone = 'teal', label }: { value: number; tone?: 'teal' | 'gold' | 'crimson'; label?: string }) {
  const c = { teal: 'bg-gradient-to-l from-teal to-teal-2', gold: 'bg-gradient-to-l from-gold to-gold-2', crimson: 'bg-gradient-to-l from-crimson to-coral' }[tone];
  const v = Math.max(0, Math.min(100, value || 0));
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = requestAnimationFrame(() => setShown(v)); return () => cancelAnimationFrame(t); }, [v]);
  return (
    <div aria-label={label} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2">
        <div className={cx('relative h-full overflow-hidden rounded-full transition-[width] duration-1000 ease-out', c)} style={{ width: `${shown}%` }}>
          {shown > 0 && shown < 100 && <span className="shimmer-bar absolute inset-0" />}
        </div>
      </div>
    </div>
  );
}

/** Single-series horizontal bars (one hue, direct labels in text ink, native tooltip). */
export function BarList({ rows, max, unit = '', emptyText = 'لا توجد بيانات' }: { rows: { label: string; value: number | null; hint?: string }[]; max?: number; unit?: string; emptyText?: string }) {
  const m = max ?? Math.max(1, ...rows.map((r) => r.value ?? 0));
  if (!rows.length) return <p className="text-sm text-muted">{emptyText}</p>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm" title={`${r.label}: ${r.value ?? '—'}${unit}${r.hint ? ' — ' + r.hint : ''}`}>
          <span className="truncate text-muted">{r.label}</span>
          <span className="h-3 rounded bg-surface-2"><span className="block h-3 rounded bg-teal" style={{ width: `${!r.value ? 0 : Math.max(2, (r.value / m) * 100)}%` }} /></span>
          <span className="num font-semibold w-14 text-start">{r.value == null ? '—' : `${Math.round(r.value * 10) / 10}${unit}`}</span>
        </li>
      ))}
    </ul>
  );
}

/** Numbers that count up when they appear (XP, scores) — small thing, feels alive. */
export function CountUp({ value, ms = 900 }: { value: number; ms?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setN(value); return; }
    let raf = 0; const start = performance.now(); const from = 0;
    const step = (t: number) => { const k = Math.min(1, (t - start) / ms); const e = 1 - Math.pow(1 - k, 3); setN(Math.round(from + (value - from) * e)); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{n.toLocaleString('en-US')}</>;
}

// ───────────── Toasts ─────────────
interface Toast { id: number; tone: 'ok' | 'error' | 'info'; text: string }
const ToastCtx = createContext<(tone: Toast['tone'], text: string) => void>(() => undefined);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((tone: Toast['tone'], text: string) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, tone, text }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-20 sm:bottom-4 inset-x-4 sm:inset-x-auto sm:start-4 z-[60] flex flex-col gap-2 no-print" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx('toast-in flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-xl backdrop-blur sm:max-w-sm', t.tone === 'ok' ? 'border-ok/30 bg-surface/95 text-ok' : t.tone === 'error' ? 'border-crimson/40 bg-surface/95 text-crimson' : 'border-line bg-surface/95 text-ink')}>
            {t.tone === 'ok' ? <CheckCircle2 className="size-5 shrink-0" /> : t.tone === 'error' ? <AlertTriangle className="size-5 shrink-0" /> : <Info className="size-5 shrink-0" />}{t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

export function Table({ head, children, empty }: { head: ReactNode[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-surface-2 text-muted"><tr>{head.map((h, i) => <th key={i} className="px-3 py-2 text-start font-semibold whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
      {empty && <p className="p-6 text-center text-sm text-muted">لا توجد بيانات</p>}
    </div>
  );
}
