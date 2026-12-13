import { Star } from 'lucide-react';
import { cx } from '@/components/ui';

/** 1–5 stars on each point of a rating form. */
export function StarScores({ criteria, scores, onChange }: { criteria: readonly { id: string; ar: string }[]; scores: Record<string, number>; onChange: (s: Record<string, number>) => void }) {
  return (
    <div className="space-y-2">
      {criteria.map((c) => (
        <div key={c.id} className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm">{c.ar}</span>
          <span className="flex gap-1" dir="ltr">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-label={`${c.ar}: ${n}`} onClick={() => onChange({ ...scores, [c.id]: n })} className="p-0.5">
                <Star className={cx('size-7', (scores[c.id] ?? 0) >= n ? 'fill-gold text-gold' : 'text-line')} />
              </button>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

export const starsOf = (p: number) => Math.round((1 + (p / 100) * 4) * 10) / 10;
