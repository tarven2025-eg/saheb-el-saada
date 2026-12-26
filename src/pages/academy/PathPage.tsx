import { Link, useParams } from 'react-router-dom';
import { posKey } from '@shared/roles';
import { CheckCircle2, Circle, Clock } from 'lucide-react';
import { useProgress } from '@/lib/hooks';
import { Button, Card, Empty, PageHeader } from '@/components/ui';
import { findPath } from '@shared/jobTrack';
import { canOpenPath } from '@shared/positionFocus';
import { useAuth } from '@/lib/auth';
import { ownWords } from '@shared/gamification';

export default function PathPage() {
  const { pathId } = useParams();
  const path = findPath(pathId);
  const { progress } = useProgress();
  const { employee, can, rid } = useAuth();
  if (!path) return <Empty title="المسار غير موجود" />;
  if (!canOpenPath(posKey(employee?.positionId, employee?.stewardArea), path.id, can('manager'))) return <Empty title="المسار ده لقسم تاني">افتح مساراتك ومسار ترقيتك من الأكاديمية.</Empty>;
  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title={/^(job|pro)_/.test(path.id) ? path.titleAr : `المسار ${path.number}: ${path.titleAr}`} subtitle={ownWords(path.descAr, rid)} actions={<Link to="/academy"><Button variant="secondary" size="sm">الأكاديمية</Button></Link>} />
      <Card>
        <ol className="divide-y divide-line">
          {path.lessons.map((l, i) => (
            <li key={l.id}>
              <Link to={`/academy/${path.id}/${l.id}`} className="flex items-center gap-3 py-3 hover:bg-surface-2 rounded-lg px-2">
                {progress.lessonsDone?.[l.id] ? <CheckCircle2 className="size-5 text-ok" /> : <Circle className="size-5 text-muted" />}
                <span className="flex-1 font-semibold"><span className="num text-muted me-1">{i + 1}.</span>{ownWords(l.titleAr, rid)}</span>
                <span className="flex items-center gap-1 text-xs text-muted"><Clock className="size-3" /><span className="num">{l.minutes}</span> د</span>
              </Link>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
