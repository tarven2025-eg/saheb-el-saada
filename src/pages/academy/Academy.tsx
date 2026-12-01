import { Link } from 'react-router-dom';
import { GraduationCap, FileText, CheckCircle2, BadgeCheck } from 'lucide-react';
import { useProgress, useCollection } from '@/lib/hooks';
import { Alert, Badge, Card, PageHeader, Progress } from '@/components/ui';
import { LEARNING_PATHS } from '@shared/academy';
import { jobTrack } from '@shared/jobTrack';
import { useAuth } from '@/lib/auth';
import { BADGES } from '@shared/gamification';
import { JOB_DESCRIPTIONS } from '@shared/roles';

const COLORS = { teal: 'bg-teal-soft text-teal', gold: 'bg-gold-soft text-gold', crimson: 'bg-crimson-soft text-crimson', slate: 'bg-surface-2 text-ink' };

export default function Academy() {
  const { progress } = useProgress();
  const { employee } = useAuth();
  const mine = jobTrack(employee?.positionId);
  const mineDone = mine ? mine.lessons.filter((l) => progress.lessonsDone?.[l.id]).length : 0;
  const approvals = useCollection<{ approved: boolean }>('learningModules', [], 'lm');
  return (
    <div>
      <PageHeader title="أكاديمية التدريب" subtitle="مسار وظيفتك + أربعة مسارات عامة + الدليل الوظيفي الكامل لكل وظيفة" icon={<GraduationCap className="size-6" />} />
      {mine && (
        <Link to={`/academy/${mine.id}`} className="mb-4 block rounded-2xl border-2 border-gold bg-surface p-5 hover:border-teal">
          <div className="flex items-start gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-gold-soft text-gold"><BadgeCheck className="size-6" /></span>
            <div className="flex-1">
              <p className="text-xs font-bold text-gold">ابدأ من هنا</p>
              <p className="text-lg font-bold">{mine.titleAr}</p>
              <p className="text-sm text-muted">{mine.descAr}</p>
              <div className="mt-3 flex items-center gap-2"><div className="flex-1"><Progress value={(mineDone / mine.lessons.length) * 100} tone="gold" /></div><span className="text-xs num text-muted">{mineDone}/{mine.lessons.length}</span></div>
              <div className="mt-2"><Badge tone={progress.badges?.includes('role_pro') ? 'gold' : 'neutral'}>{progress.badges?.includes('role_pro') && <CheckCircle2 className="size-3" />}شارة: محترف وظيفتي</Badge></div>
            </div>
          </div>
        </Link>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {LEARNING_PATHS.map((p) => {
          const done = p.lessons.filter((l) => progress.lessonsDone?.[l.id]).length;
          const approved = approvals.data.find((a) => a.id === p.id)?.approved;
          const badge = BADGES.find((b) => b.id === p.badgeId);
          return (
            <Link key={p.id} to={`/academy/${p.id}`} className="rounded-2xl border border-line bg-surface p-5 hover:border-teal">
              <div className="flex items-start gap-3">
                <span className={`grid size-12 shrink-0 place-items-center rounded-xl text-xl font-extrabold num ${COLORS[p.color]}`}>{p.number}</span>
                <div className="flex-1">
                  <p className="text-lg font-bold">{p.titleAr}</p>
                  <p className="text-sm text-muted">{p.descAr}</p>
                  <div className="mt-3 flex items-center gap-2"><div className="flex-1"><Progress value={(done / p.lessons.length) * 100} /></div><span className="text-xs num text-muted">{done}/{p.lessons.length}</span></div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {badge && <Badge tone={progress.badges?.includes(badge.id) ? 'gold' : 'neutral'}>{progress.badges?.includes(badge.id) && <CheckCircle2 className="size-3" />}شارة: {badge.titleAr}</Badge>}
                    {approved ? <Badge tone="ok">معتمد من الإدارة</Badge> : <Badge tone="gold">محتوى عام بانتظار الاعتماد</Badge>}
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
      <div className="mt-4"><Alert tone="info">محتوى المسارات مبني على معايير الضيافة العامة ولا يحتوي معلومات خاصة بالمطعم إلا ما ورد في المنيو الرسمي. تعتمده الإدارة من صفحة الإعدادات.</Alert></div>
      <Card className="mt-5" title={<span className="flex items-center gap-2"><FileText className="size-4 text-teal" />الدليل الوظيفي الكامل</span>} subtitle={`${JOB_DESCRIPTIONS.length} وظيفة في 7 أقسام — من ملف الوصف الوظيفي المعتمد`}>
        <div className="flex flex-wrap gap-2">{JOB_DESCRIPTIONS.map((j) => <Link key={j.id} to={`/academy/jobs/${j.id}`} className="rounded-full border border-line px-3 py-1 text-sm hover:border-teal">{j.titleAr}</Link>)}</div>
      </Card>
    </div>
  );
}
