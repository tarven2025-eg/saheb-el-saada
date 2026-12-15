import { cx } from '@/components/ui';

/** The Brigenza wordmark (teal on light, white on dark). */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <span className={cx('inline-flex', className)} dir="ltr">
      <img src="/brigenza-logo.png" alt="Brigenza" className="h-full w-auto dark:hidden" />
      <img src="/brigenza-logo-white.png" alt="Brigenza" className="hidden h-full w-auto dark:block" />
    </span>
  );
}
