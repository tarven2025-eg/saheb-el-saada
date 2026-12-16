import { cx } from '@/components/ui';

/** The IVRA wordmark (teal on light, white on dark). */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <span className={cx('inline-flex', className)} dir="ltr">
      <img src="/ivra-logo.png" alt="IVRA" className="h-full w-auto dark:hidden" />
      <img src="/ivra-logo-white.png" alt="IVRA" className="hidden h-full w-auto dark:block" />
    </span>
  );
}
