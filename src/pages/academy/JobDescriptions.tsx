import { Link, useParams } from 'react-router-dom';
import { posKey } from '@shared/roles';
import { FileText, Printer } from 'lucide-react';
import { Badge, Button, Card, PageHeader } from '@/components/ui';
import { DEPARTMENTS, JOB_DESCRIPTIONS, positionById, ROLE_FAMILIES, type DepartmentId } from '@shared/roles';
import { useAuth } from '@/lib/auth';
import { canReadJob } from '@shared/positionFocus';

export default function JobDescriptions() {
  const { jobId } = useParams();
  const { employee, can } = useAuth();
  const isManager = can('manager');
  const readable = JOB_DESCRIPTIONS.filter((j) => canReadJob(posKey(employee?.positionId, employee?.stewardArea), j.id, isManager));
  const job = readable.find((j) => j.id === (jobId ?? employee?.positionId)) ?? readable[0] ?? JOB_DESCRIPTIONS[0];
  return (
    <div>
      <PageHeader title="الدليل الوظيفي الكامل" subtitle={`المصدر: ملف الوصف الوظيفي المعتمد (${JOB_DESCRIPTIONS.length} وظيفة)`} icon={<FileText className="size-6" />} actions={<><Button variant="secondary" size="sm" onClick={() => window.print()}><Printer className="size-4" />طباعة</Button><Link to="/academy"><Button variant="secondary" size="sm">الأكاديمية</Button></Link></>} />
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <Card className="no-print lg:sticky lg:top-20 lg:self-start lg:max-h-[80vh] lg:overflow-y-auto">
          {(Object.keys(DEPARTMENTS) as DepartmentId[]).map((d) => (
            <div key={d} className="mb-3">
              <p className="text-xs font-bold text-muted mb-1">{DEPARTMENTS[d].ar}</p>
              {readable.filter((j) => j.department === d).map((j) => (
                <Link key={j.id} to={`/academy/jobs/${j.id}`} className={`block rounded-lg px-2 py-1.5 text-sm ${j.id === job.id ? 'bg-teal-soft text-teal font-bold' : 'hover:bg-surface-2'}`}>{j.number}. {j.titleAr}</Link>
              ))}
            </div>
          ))}
        </Card>
        <Card>
          <div className="flex flex-wrap items-center gap-2"><h2 className="text-2xl font-bold">{job.number}. {job.titleAr}</h2><span dir="ltr" className="text-muted">({job.titleEn})</span></div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone="teal">القسم: {DEPARTMENTS[job.department].ar}</Badge>
            <Badge tone="neutral">يتبع إلى: {job.reportsTo}</Badge>
            <Badge tone="neutral">يشرف على: {job.supervises}</Badge>
            <Badge tone="gold">فئة التقييم: {ROLE_FAMILIES[positionById(job.id)!.family].ar}</Badge>
          </div>
          <div className="mt-5 space-y-5 leading-8">
            <section><h3 className="font-bold text-teal">الملخص الوظيفي</h3><p>{job.summary}</p></section>
            <section><h3 className="font-bold text-teal">المهام والمسؤوليات</h3><ul className="list-disc ps-6">{job.duties.map((d) => <li key={d}>{d}</li>)}</ul></section>
            <section><h3 className="font-bold text-teal">المؤهلات والخبرة</h3><ul className="list-disc ps-6">{job.qualifications.map((d) => <li key={d}>{d}</li>)}</ul></section>
            <section><h3 className="font-bold text-teal">المهارات</h3><div className="flex flex-wrap gap-2">{job.skillsList.map((s) => <Badge key={s} tone="neutral">{s}</Badge>)}</div></section>
            <section><h3 className="font-bold text-teal">بيئة وساعات العمل</h3><p>{job.environment}</p></section>
            <section><h3 className="font-bold text-teal">مؤشرات الأداء (KPIs)</h3><ul className="list-disc ps-6">{job.kpisList.map((k) => <li key={k}>{k}</li>)}</ul></section>
            <section><h3 className="font-bold text-teal">مسار الترقي</h3><p>{job.careerPath}</p></section>
            <section><h3 className="font-bold text-teal">محاور التدريب في الأكاديمية</h3><div className="flex flex-wrap gap-2">{job.trainingAreasList.map((s) => <Badge key={s} tone="teal">{s}</Badge>)}</div></section>
          </div>
        </Card>
      </div>
    </div>
  );
}
