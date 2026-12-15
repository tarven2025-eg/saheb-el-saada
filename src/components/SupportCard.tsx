import { Link } from 'react-router-dom';
import { Mail, MessageCircle, Phone, ScrollText } from 'lucide-react';
import { SUPPORT } from '@shared/support';
import { cx } from './ui';
import { usePlatformConfig } from '@/lib/platformConfig';

/** Brigenza support contact (sign-in, onboarding, inside the site). `compact` = one line of links. */
export function SupportCard({ compact, className }: { compact?: boolean; className?: string }) {
  usePlatformConfig(); // re-render when the owner changes the support contact
  if (compact) {
    return (
      <div className={cx('flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted', className)}>
        <span className="font-semibold">الدعم الفني:</span>
        <a href={`tel:${SUPPORT.phone}`} className="inline-flex items-center gap-1 hover:text-teal" dir="ltr"><Phone className="size-3.5" />{SUPPORT.phone}</a>
        <a href={`mailto:${SUPPORT.email}`} className="inline-flex items-center gap-1 hover:text-teal" dir="ltr"><Mail className="size-3.5" />{SUPPORT.email}</a>
        <Link to="/policies" className="inline-flex items-center gap-1 underline hover:text-teal"><ScrollText className="size-3.5" />السياسات</Link>
      </div>
    );
  }
  return (
    <div className={cx('rounded-2xl border border-line bg-surface p-4 text-sm', className)}>
      <p className="font-bold">محتاج مساعدة؟ فريق Brigenza معاك</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <a href={SUPPORT.whatsapp} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 font-semibold hover:border-teal"><MessageCircle className="size-4 text-teal" />واتساب</a>
        <a href={`tel:${SUPPORT.phone}`} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 font-semibold hover:border-teal"><Phone className="size-4 text-teal" /><span dir="ltr">{SUPPORT.phone}</span></a>
        <a href={`mailto:${SUPPORT.email}`} className="flex min-w-0 items-center gap-2 rounded-xl border border-line px-3 py-2 font-semibold hover:border-teal"><Mail className="size-4 shrink-0 text-teal" /><span dir="ltr" className="truncate">{SUPPORT.email}</span></a>
      </div>
      <Link to="/policies" className="mt-3 inline-flex items-center gap-1 text-xs text-muted underline hover:text-teal"><ScrollText className="size-3.5" />الشروط وسياسة الخصوصية</Link>
    </div>
  );
}
