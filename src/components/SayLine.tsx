import { MessageCircle } from 'lucide-react';
import { cx } from '@/components/ui';

/** «قول كده»: the ready sentence that goes with a situation, shown after the answer. */
export function SayLine({ say, className }: { say?: string | null; className?: string }) {
  if (!say) return null;
  return (
    <div className={cx('mt-2 flex items-start gap-2 rounded-xl border border-gold/40 bg-gold-soft px-3 py-2 text-sm leading-7 text-ink', className)}>
      <MessageCircle className="mt-1.5 size-4 shrink-0 text-gold" />
      <p><span className="font-bold text-gold">قول كده: </span>{say}</p>
    </div>
  );
}
