import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { Award, Play, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useCollection } from '@/lib/hooks';
import { call, errorMessage } from '@/lib/firebase';
import { Alert, Badge, Button, Card, Empty, PageHeader, useToast } from '@/components/ui';
import { growthPositions } from '@shared/positionFocus';
import { positionById } from '@shared/roles';
import { PROMOTION } from '@shared/promotion';
import { localDate, monthKey } from '@shared/dates';
import type { ExamSessionDoc } from '@shared/types';

type Sess = ExamSessionDoc & { id: string; promotionTarget?: string; kind?: string; month?: string };

export default function Promotion() {
  const { eid, employee } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const targets = growthPositions(employee?.positionId);
  const sessions = useCollection<Sess>(eid ? 'examSessions' : null, [where('employeeId', '==', eid ?? '')], `promo${eid}`);
  const month = monthKey(localDate());
  const ready = (employee as { promotionReady?: { target: string; percent: number; date: string } } | null)?.promotionReady;

  async function start(target: string) {
    setBusy(target);
    try {
      const r = await call<{ sessionId: string }>('startPromotionExam', { target });
      nav(`/exams/take/${r.sessionId}`);
    } catch (e) { toast('error', errorMessage(e)); }
    setBusy(null);
  }

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title="امتحان الترقية" subtitle="لو عديته، الإدارة بتتبلّغ إنك جاهز للخطوة الجاية" icon={<Award className="size-6" />} />
      {ready && <Alert tone="ok" title="إنت جاهز للترقية 🎉">نجحت في امتحان {positionById(ready.target)?.titleAr} بنسبة {ready.percent}% يوم {ready.date}. الإدارة اتبلّغت.</Alert>}
      {!targets.length ? <Empty title="مفيش امتحان ترقية لوظيفتك حاليًا">كلّم مديرك عن خطوتك الجاية.</Empty> : (
        <div className="space-y-3 mt-3">
          <Alert tone="info">{PROMOTION.questions} سؤال من شغل الوظيفة الجديدة (وصفها الوظيفي، أسرار القسم، المنيو بتاعها، ومواقف حقيقية). الوقت {PROMOTION.seconds / 60} دقيقة، والنجاح من {PROMOTION.passPercent}%. عندك {PROMOTION.attemptsPerMonth} محاولات في الشهر، وكل محاولة أسئلة مختلفة.</Alert>
          {targets.map((t) => {
            const mine = sessions.data.filter((s) => s.promotionTarget === t);
            const used = mine.filter((s) => s.month === month && s.status !== 'voided').length;
            const best = Math.max(-1, ...mine.map((s) => s.result?.percent ?? -1));
            const live = mine.find((s) => s.status === 'in_progress');
            return (
              <Card key={t} title={`ترقية لـ ${positionById(t)?.titleAr ?? t}`} subtitle={<Link className="text-teal underline" to={`/academy/jobs/${t}`}>اقرا الوصف الوظيفي الأول</Link>}>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge tone="neutral">محاولات الشهر: {used}/{PROMOTION.attemptsPerMonth}</Badge>
                  {best >= 0 && <Badge tone={best >= PROMOTION.passPercent ? 'ok' : 'gold'}>أحسن نتيجة: {best}%</Badge>}
                  {best >= PROMOTION.passPercent && <span className="flex items-center gap-1 text-ok font-bold"><CheckCircle2 className="size-4" />ناجح</span>}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {live ? <Button onClick={() => nav(`/exams/take/${live.id}`)}><Play className="size-4" />كمّل الامتحان</Button>
                    : <Button loading={busy === t} disabled={used >= PROMOTION.attemptsPerMonth} onClick={() => start(t)}><Play className="size-4" />{used >= PROMOTION.attemptsPerMonth ? 'خلصت محاولات الشهر' : 'ابدأ الامتحان'}</Button>}
                  <Link to="/daily/history"><Button variant="secondary">ذاكر الأول</Button></Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
