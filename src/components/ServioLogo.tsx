import { cx } from '@/components/ui';

/** The Servio wordmark (teal on light, white on dark). */
export function ServioLogo({ className }: { className?: string }) {
  return (
    <span className={cx('inline-flex', className)} dir="ltr">
      <img src="/servio-logo.png" alt="Servio" className="h-full w-auto dark:hidden" />
      <img src="/servio-logo-white.png" alt="Servio" className="hidden h-full w-auto dark:block" />
    </span>
  );
}
