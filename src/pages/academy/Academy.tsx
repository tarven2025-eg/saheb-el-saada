import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { GraduationCap, FileText, CheckCircle2, BadgeCheck, Wrench, Swords } from 'lucide-react';
import { useProgress, useCollection } from '@/lib/hooks';
import { Alert, Badge, Card, PageHeader, Progress } from '@/components/ui';
import type { LearningPath } from '@shared/academy';
import { myPaths, focusOf, canReadJob, growthLabel } from '@shared/positionFocus';
import { useAuth } from '@/lib/auth';
import { BADGES } from '@shared/gamification';
import { JOB_DESCRIPTIONS, positionById } from '@shared/roles';

const COLORS = { teal: 'bg-teal-soft text-teal', gold: 'bg-gold-soft text-gold', crimson: 'bg-crimson-soft text-crimson', slate: 'bg-surface-2 text-ink' };

export default function Academy() {
  const { progress } = useProgress();
  const { employee, can } = useAuth();
  const isManager = can('manager');
  const { mine, general, growth, all } = myPaths(employee?.positionId, isManager);
  const jobs = JOB_DESCRIPTIONS.filter((j) => canReadJob(employee?.positionId, j.id, isManager));
  const focus = focusOf(employee?.positionId);
  const approvals = useCollection<{ approved: boolean }>('learningModules', [], 'lm');
  const card = (p: LearningPath, highlight = false) => {
    const done = p.lessons.filter((l) => progress.lessonsDone?.[l.id]).length;
    const approved = approvals.data.find((a) => a.id === p.id)?.approved;
    const badge = BADGES.find((b) => b.id === p.badgeId);
    const own = p.id.startsWith('job_') || p.id.startsWith('pro_');
    return (
      <Link key={p.id} to={`/academy/${p.id}`} className={`rounded-2xl bg-surface p-5 hover:border-teal ${highlight ? 'border-2 border-gold' : 'border border-line'}`}>
        <div className="flex items-start gap-3">
          <span className={`grid size-12 shrink-0 place-items-center rounded-xl text-xl font-extrabold num ${own ? COLORS.gold : COLORS[p.color]}`}>{own ? (p.id.startsWith('pro_') ? <Wrench className="size-6" /> : <BadgeCheck className="size-6" />) : p.number}</span>
          <div className="flex-1">
            {highlight && <p className="text-xs font-bold text-gold">{p.id.startsWith('pro_') ? `خاص بقسمك: ${focus.labelAr}` : 'ابدأ من هنا'}</p>}
            <p className="text-lg font-bold">{p.titleAr}</p>
            <p className="text-sm text-muted">{p.descAr}</p>
            <div className="mt-3 flex items-center gap-2"><div className="flex-1"><Progress value={(done / p.lessons.length) * 100} tone={highlight ? 'gold' : undefined} /></div><span className="text-xs num text-muted">{done}/{p.lessons.length}</span></div>
            <div className="mt-2 flex flex-wrap gap-1">
              {badge && <Badge tone={progress.badges?.includes(badge.id) ? 'gold' : 'neutral'}>{progress.badges?.includes(badge.id) && <CheckCircle2 className="size-3" />}شارة: {badge.titleAr}</Badge>}
              {!own && (approved ? <Badge tone="ok">معتمد من الإدارة</Badge> : <Badge tone="gold">محتوى عام بانتظار الاعتماد</Badge>)}
            </div>
          </div>
        </div>
      </Link>
    );
  };
  return (
    <div>
      <PageHeader title="أكاديمية التدريب" subtitle={`مساراتك كـ${positionById(employee?.positionId)?.titleAr ?? 'موظف'} الأول، وبعدها المسارات العامة والدليل الوظيفي`} icon={<GraduationCap className="size-6" />} />
      <HouseRules />
      {mine.length > 0 && <div className="mb-4 grid gap-4 md:grid-cols-2">{mine.map((p) => card(p, true))}</div>}
      {focus.group !== 'steward' && (
        <Link to="/academy/scenarios" className="mb-4 flex items-center gap-3 rounded-2xl border border-gold bg-gold-soft/40 p-4 hover:border-teal">
          <Swords className="size-8 text-gold" />
          <span><span className="block font-bold">مواقف الشغل: تعمل إيه لو…؟</span><span className="text-sm text-muted">ضيف زعلان، أوردر اتأخر، حساسية، ضغط ذروة — اختار التصرف الصح وافهم ليه</span></span>
        </Link>
      )}
      <h2 className="mb-2 mt-2 font-bold">مسارات تهمّك</h2>
      <div className="grid gap-4 md:grid-cols-2">{general.map((p) => card(p))}</div>
      {growth.length > 0 && (
        <>
          <h2 className="mb-1 mt-6 font-bold">عاوز تترقّى لـ{growthLabel(employee?.positionId)}؟ ذاكر دول</h2>
          <p className="mb-2 text-sm text-muted">اختياري — مش داخل في تقييمك، بس بيجهّزك للخطوة الجاية في مسارك.</p>
          <div className="grid gap-4 md:grid-cols-2">{growth.map((p) => card(p))}</div>
        </>
      )}
      {all.length > 0 && (
        <details className="mt-4 rounded-2xl border border-line bg-surface p-4">
          <summary className="cursor-pointer font-bold">مسارات كل الأقسام (للإدارة) — {all.length}</summary>
          <div className="mt-3 grid gap-4 md:grid-cols-2">{all.map((p) => card(p))}</div>
        </details>
      )}
      <div className="mt-4"><Alert tone="info">محتوى المسارات مبني على معايير الضيافة العامة ولا يحتوي معلومات خاصة بالمطعم إلا ما ورد في المنيو الرسمي. تعتمده الإدارة من صفحة الإعدادات.</Alert></div>
      <Card className="mt-5" title={<span className="flex items-center gap-2"><FileText className="size-4 text-teal" />{isManager ? "الدليل الوظيفي الكامل" : "الوصف الوظيفي"}</span>} subtitle={isManager ? `${JOB_DESCRIPTIONS.length} وظيفة` : 'وصف وظيفتك ووظيفة ترقيتك'}>
        <div className="flex flex-wrap gap-2">{jobs.map((j) => <Link key={j.id} to={`/academy/jobs/${j.id}`} className="rounded-full border border-line px-3 py-1 text-sm hover:border-teal">{j.titleAr}</Link>)}</div>
      </Card>
    </div>
  );
}

/** The restaurant's own work rules (written by the manager / extracted by the AI setup). */
function HouseRules() {
  const { restaurant } = useAuth();
  const [p, setP] = useState<{ summaryAr?: string; rulesAr?: string[] } | null>(null);
  useEffect(() => {
    if (!restaurant || restaurant.isSaada) return;
    return onSnapshot(doc(db, 'restaurants', restaurant.id), (s) => setP(((s.data?.() ?? {}) as { setup?: { profile?: { summaryAr?: string; rulesAr?: string[] } } }).setup?.profile ?? null), () => setP(null));
  }, [restaurant]);
  if (!restaurant || restaurant.isSaada || !p?.rulesAr?.length) return null;
  return (
    <Card title={`قواعد الشغل في ${restaurant.name}`} subtitle={p.summaryAr} className="mb-4">
      <ul className="space-y-2 text-sm">{p.rulesAr.map((r, i) => <li key={i} className="flex gap-2"><BadgeCheck className="size-4 shrink-0 text-teal" />{r}</li>)}</ul>
    </Card>
  );
}
