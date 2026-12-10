import { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { call } from '@/lib/firebase';
import { localDate } from '@shared/dates';

const DAY_AR = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const dayAr = (d: string) => `${DAY_AR[new Date(`${d}T12:00:00Z`).getUTCDay()]} ${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;

/** "Your next day off" from the weekly off-days table. Hidden when there is none. */
export function MyOffDays() {
  const [dates, setDates] = useState<string[]>([]);
  useEffect(() => { call<{ dates: string[] }>('myOffDays', {}).then((r) => setDates(r.dates ?? [])).catch(() => setDates([])); }, []);
  const t = localDate();
  const next = dates.filter((d) => d >= t);
  if (!next.length) return null;
  return (
    <section className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
      <CalendarDays className="size-6 shrink-0 text-gold" />
      <p className="text-sm"><b>{next[0] === t ? 'النهارده أجازتك 🌴' : 'أجازتك الجاية:'}</b> {next.map(dayAr).join(' · ')}</p>
    </section>
  );
}
