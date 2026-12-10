import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck2, Hand, Target, Brain } from 'lucide-react';
import { call, errorMessage } from '@/lib/firebase';
import { Badge, Button, Card, useToast } from '@/components/ui';
import { OnboardingPath, type MySkills } from '@/pages/Skills';
import { STAGES } from '@shared/skills';

interface Floor { id: string; textAr: string; howAr: string; status: 'open' | 'claimed' | 'confirmed' | 'rejected'; note?: string | null }

const STATUS: Record<Floor['status'], { ar: string; tone: 'neutral' | 'gold' | 'ok' | 'crimson' }> = {
  open: { ar: 'لسه', tone: 'neutral' }, claimed: { ar: 'مستني المشرف يأكد', tone: 'gold' },
  confirmed: { ar: 'اتأكد ✔', tone: 'ok' }, rejected: { ar: 'المشرف قال لسه — جرّب تاني', tone: 'crimson' },
};

/** "Required from you this week": one floor challenge from his weakest skill + his weakest skills + the 14-day path for new staff. */
export function WeekCard() {
  const toast = useToast();
  const [f, setF] = useState<Floor | null>(null);
  const [s, setS] = useState<MySkills | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    call<Floor>('getFloorChallenge', {}).then(setF).catch(() => undefined);
    call<MySkills>('getMySkills', {}).then(setS).catch(() => undefined);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function claim() {
    setBusy(true);
    try { await call('claimFloorChallenge', {}); toast('ok', 'اتبعت للمشرف يأكد'); load(); } catch (e) { toast('error', errorMessage(e)); }
    setBusy(false);
  }
  const weak = s?.rows.filter((r) => s.weakest.includes(r.skill)) ?? [];

  return (
    <>
      {s?.onboarding.isNew && !s.onboarding.certified && <OnboardingPath o={s.onboarding} compact />}
      <Card title={<span className="flex items-center gap-2"><CalendarCheck2 className="size-4 text-crimson" />مطلوب منك الأسبوع ده</span>} subtitle="3 حاجات بس — خلّصهم قبل آخر الأسبوع">
        <ol className="space-y-3 text-sm">
          <li className="rounded-xl border border-line p-3">
            <div className="flex items-start justify-between gap-2">
              <p className="font-bold"><Hand className="me-1 inline size-4 text-gold" />تحدي الصالة{f ? `: ${f.textAr}` : ''}</p>
              {f && <Badge tone={STATUS[f.status].tone}>{STATUS[f.status].ar}</Badge>}
            </div>
            {f && <p className="mt-1 text-xs text-muted">{f.howAr}</p>}
            {f?.note && f.status === 'rejected' && <p className="mt-1 text-xs text-crimson">ملاحظة المشرف: {f.note}</p>}
            {f && (f.status === 'open' || f.status === 'rejected') && <Button size="sm" className="mt-2" loading={busy} onClick={claim}>عملته — ابعت للمشرف</Button>}
          </li>
          <li className="flex items-center justify-between gap-2 rounded-xl border border-line p-3">
            <span className="font-bold"><Target className="me-1 inline size-4 text-teal" />مهمة الأسبوع</span>
            <Link to="/mission"><Button size="sm" variant="secondary">افتح</Button></Link>
          </li>
          <li className="rounded-xl border border-line p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold"><Brain className="me-1 inline size-4 text-teal" />قوّي أضعف مهاراتك</span>
              <Link to="/skills"><Button size="sm" variant="secondary">مهاراتي</Button></Link>
            </div>
            {weak.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{weak.map((r) => <Badge key={r.skill} tone={STAGES[r.stage].tone}>{r.labelAr}</Badge>)}</div>}
          </li>
        </ol>
      </Card>
    </>
  );
}
