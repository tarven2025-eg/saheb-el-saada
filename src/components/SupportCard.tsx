import { Link } from 'react-router-dom';
import { Instagram, Mail, MessageCircle, ScrollText } from 'lucide-react';
import { SOCIAL, SUPPORT, supportMailto } from '@shared/support';
import { cx } from './ui';
import { usePlatformConfig } from '@/lib/platformConfig';

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.53.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
    </svg>
  );
}

/** Instagram + TikTok icon buttons. */
export function SocialLinks({ className, size = 'sm' }: { className?: string; size?: 'sm' | 'md' }) {
  const box = size === 'md' ? 'size-10' : 'size-8';
  const icon = size === 'md' ? 'size-5' : 'size-4';
  const btn = cx('inline-flex items-center justify-center rounded-full border border-line bg-surface text-muted transition hover:border-teal hover:text-teal', box);
  return (
    <div className={cx('flex items-center justify-center gap-2', className)}>
      <a href={SOCIAL.instagram} target="_blank" rel="noreferrer" aria-label="IVRA على إنستجرام" title="إنستجرام" className={btn}><Instagram className={icon} /></a>
      <a href={SOCIAL.tiktok} target="_blank" rel="noreferrer" aria-label="IVRA على تيك توك" title="تيك توك" className={btn}><TikTokIcon className={icon} /></a>
    </div>
  );
}

/** IVRA support contact (sign-in, onboarding, inside the site). `compact` = one line of links. */
export function SupportCard({ compact, className }: { compact?: boolean; className?: string }) {
  usePlatformConfig(); // re-render when the owner changes the support contact
  if (compact) {
    return (
      <div className={cx('flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted', className)}>
        <span className="font-semibold">الدعم الفني:</span>
        <a href={SUPPORT.whatsapp} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-teal" dir="ltr"><MessageCircle className="size-3.5" />{SUPPORT.phone}</a>
        <a href={supportMailto()} className="inline-flex items-center gap-1 hover:text-teal" dir="ltr"><Mail className="size-3.5" />{SUPPORT.email}</a>
        <Link to="/policies" className="inline-flex items-center gap-1 underline hover:text-teal"><ScrollText className="size-3.5" />السياسات</Link>
        <SocialLinks className="w-full" />
      </div>
    );
  }
  return (
    <div className={cx('rounded-2xl border border-line bg-surface p-4 text-sm', className)}>
      <p className="font-bold">محتاج مساعدة؟ فريق IVRA معاك</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <a href={SUPPORT.whatsapp} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 font-semibold hover:border-teal"><MessageCircle className="size-4 shrink-0 text-teal" />واتساب <span dir="ltr" className="text-muted">{SUPPORT.phone}</span></a>
        <a href={supportMailto()} className="flex min-w-0 items-center gap-2 rounded-xl border border-line px-3 py-2 font-semibold hover:border-teal"><Mail className="size-4 shrink-0 text-teal" /><span dir="ltr" className="truncate">{SUPPORT.email}</span></a>
      </div>
      <Link to="/policies" className="mt-3 inline-flex items-center gap-1 text-xs text-muted underline hover:text-teal"><ScrollText className="size-3.5" />الشروط وسياسة الخصوصية</Link>
      <div className="mt-3 flex items-center gap-2 text-xs text-muted"><span className="font-semibold">تابعنا:</span><SocialLinks /></div>
    </div>
  );
}
