import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, ChevronLeft } from 'lucide-react';
import { call } from '@/lib/firebase';
import { Card } from '@/components/ui';
import { fmtNum } from '@/lib/format';
import type { PayResult } from '@shared/pay';

/** Home card: expected pay this month + what the next KPI grade would add. */
export function PayTeaser() {
  const [d, setD] = useState<(PayResult & { enabled: boolean }) | null>(null);
  useEffect(() => { call<PayResult & { enabled: boolean }>('myPay').then(setD).catch(() => setD(null)); }, []);
  if (!d || !d.enabled || !d.hasRate) return null;
  return (
    <Link to="/pay" className="block">
      <Card>
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-teal-soft text-teal"><Wallet className="size-6" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-muted">فلوسي — المتوقع الشهر ده</p>
            <p className="text-2xl font-extrabold num">{fmtNum(d.total)} <span className="text-sm">جنيه</span></p>
            {d.nextTier && <p className="text-xs font-semibold text-gold">وصّل الـ KPI لـ {d.nextTier.atScore}% وتاخد +{fmtNum(d.nextTier.extra)} جنيه</p>}
          </div>
          <ChevronLeft className="size-5 text-muted" />
        </div>
      </Card>
    </Link>
  );
}
