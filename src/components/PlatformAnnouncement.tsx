import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Megaphone, Lock, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { usePlatformConfig } from '@/lib/platformConfig';
import { announcementFor, featureOfPath, FEATURES } from '@shared/platformConfig';
import { useLocation } from 'react-router-dom';
import { cx } from './ui';

const KEY = 'servio.ann.closed';
const TONE = {
  info: 'border-teal/40 bg-teal-soft text-teal',
  ok: 'border-ok/40 bg-teal-soft text-ok',
  warn: 'border-gold/50 bg-gold-soft text-gold',
} as const;

/** The owner's banner (owner console → الإعلانات). Each person can close it; a new announcement shows again. */
export function PlatformAnnouncement() {
  const { cfg } = usePlatformConfig();
  const { rid, can } = useAuth();
  const [closed, setClosed] = useState(() => { try { return localStorage.getItem(KEY); } catch { return null; } });
  const a = announcementFor(cfg.announcement, rid, can('manager'));
  if (!a || closed === a.id) return null;
  const close = () => { try { localStorage.setItem(KEY, a.id); } catch { /* storage blocked */ } setClosed(a.id); };
  const ext = a.link && /^https?:/.test(a.link);
  return (
    <div className={cx('mb-4 flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm no-print', TONE[a.tone])} role="status">
      <Megaphone className="mt-0.5 size-4 shrink-0" />
      <p className="min-w-0 flex-1 font-semibold leading-relaxed text-ink">
        {a.text}
        {a.link && (ext
          ? <a href={a.link} target="_blank" rel="noreferrer" className="ms-2 font-bold underline">{a.linkLabel}</a>
          : <Link to={a.link} className="ms-2 font-bold underline">{a.linkLabel}</Link>)}
      </p>
      <button onClick={close} className="rounded-lg p-1 hover:bg-black/5" aria-label="اقفل الإعلان"><X className="size-4" /></button>
    </div>
  );
}

/** Shown instead of a page whose feature the platform owner switched off. */
export function FeatureOff() {
  const loc = useLocation();
  const f = FEATURES.find((x) => x.key === featureOfPath(loc.pathname));
  return (
    <div className="mx-auto mt-10 max-w-md rounded-3xl border border-line bg-surface p-6 text-center">
      <Lock className="mx-auto size-8 text-muted" />
      <p className="mt-3 text-lg font-bold">{f ? `«${f.ar}» مش متاحة دلوقتي` : 'الصفحة دي مش متاحة دلوقتي'}</p>
      <p className="mt-1 text-sm text-muted">الميزة دي متقفلة على مطعمك حاليًا. لو محتاجها كلّم الدعم الفني.</p>
      <Link to="/" className="mt-4 inline-block font-bold text-teal underline">ارجع للرئيسية</Link>
    </div>
  );
}
