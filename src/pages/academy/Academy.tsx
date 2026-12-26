import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { GraduationCap, FileText, CheckCircle2, BadgeCheck, Wrench, Swords } from 'lucide-react';
import { useProgress, useCollection, useRestaurantProfile } from '@/lib/hooks';
import { contentState, useContentVersion } from '@/lib/tenantMenu';
import { STYLE_POSITIONS, styleOfTrack, styleSources, styleTracksFor } from '@shared/serviceStyleContent';
import { SERVICE_STYLES, DINING_TYPES, usedStyles } from '@shared/profile';
import { DINING_TRACKS, diningPositions, diningSources } from '@shared/diningContent';
import { Alert, Badge, Card, PageHeader, Progress } from '@/components/ui';
import type { LearningPath } from '@shared/academy';
import { myPaths, focusOf, canReadJob, growthLabel } from '@shared/positionFocus';
import { useAuth } from '@/lib/auth';
import { BADGES, ownWords } from '@shared/gamification';
import { JOB_DESCRIPTIONS, positionById, posKey } from '@shared/roles';

const COLORS = { teal: 'bg-teal-soft text-teal', gold: 'bg-gold-soft text-gold', crimson: 'bg-crimson-soft text-crimson', slate: 'bg-surface-2 text-ink' };

export default function Academy() {
  const { progress } = useProgress();
  const { employee, can, rid } = useAuth();
  const isManager = can('manager');
  const pk = posKey(employee?.positionId, employee?.stewardArea);
  const { mine, general, growth, all } = myPaths(pk, isManager);
  const jobs = JOB_DESCRIPTIONS.filter((j) => canReadJob(pk, j.id, isManager));
  const focus = focusOf(employee?.positionId);
  const approvals = useCollection<{ approved: boolean }>('learningModules', [], 'lm');
  // Service styles: the restaurant's own first (main style on top), the rest as general knowledge.
  const { on: profileOn, profile } = useRestaurantProfile();
  const floor = isManager || STYLE_POSITIONS.includes(employee?.positionId ?? '');
  const styles = (profileOn && styleTracksFor(employee?.positionId, isManager)) || [];
  const ours = styles.length ? usedStyles(profile).map((s) => styles.find((t) => styleOfTrack(t.id) === s)!) : [];
  const others = styles.filter((t) => !ours.includes(t));
  // Kind of place: ours on top (its questions come in the daily drill), the other kinds as general knowledge.
  const placeOk = isManager || diningPositions(profile.diningType).includes(employee?.positionId ?? '');
  const ourPlace = profileOn && placeOk ? DINING_TRACKS.find((t) => t.id === `dining_${profile.diningType}`) ?? null : null;
  const otherPlaces = profileOn && (isManager || floor) ? DINING_TRACKS.filter((t) => t !== ourPlace) : [];
  const card = (p: LearningPath, highlight = false) => {
    const done = p.lessons.filter((l) => progress.lessonsDone?.[l.id]).length;
    const approved = approvals.data.find((a) => a.id === p.id)?.approved;
    const badge = BADGES.find((b) => b.id === p.badgeId);
    const own = p.id.startsWith('job_') || p.id.startsWith('pro_') || !!styleOfTrack(p.id) || p.id.startsWith('dining_');
    return (
      <Link key={p.id} to={`/academy/${p.id}`} className={`rounded-2xl bg-surface p-5 hover:border-teal ${highlight ? 'border-2 border-gold' : 'border border-line'}`}>
        <div className="flex items-start gap-3">
          <span className={`grid size-12 shrink-0 place-items-center rounded-xl text-xl font-extrabold num ${own ? COLORS.gold : COLORS[p.color]}`}>{own ? (p.id.startsWith('pro_') ? <Wrench className="size-6" /> : <BadgeCheck className="size-6" />) : p.number}</span>
          <div className="flex-1">
            {highlight && <p className="text-xs font-bold text-gold">{p.id.startsWith('pro_') ? `خاص بقسمك: ${focus.labelAr}` : styleOfTrack(p.id) ? 'نوع الخدمة الأساسي عندنا' : p.id.startsWith('dining_') ? 'نوع مطعمنا' : 'ابدأ من هنا'}</p>}
            <p className="text-lg font-bold">{ownWords(p.titleAr, rid)}</p>
            <p className="text-sm text-muted">{ownWords(p.descAr, rid)}</p>
            {styleOfTrack(p.id) && <p className="mt-1 text-[11px] text-muted">المصادر: {styleSources(styleOfTrack(p.id)!)}</p>}
            {p.id.startsWith('dining_') && <p className="mt-1 text-[11px] text-muted">المصادر: {diningSources(p.id.slice(7) as Parameters<typeof diningSources>[0])}</p>}
            <div className="mt-3 flex items-center gap-2"><div className="flex-1"><Progress value={(done / p.lessons.length) * 100} tone={highlight ? 'gold' : undefined} /></div><span className="text-xs num text-muted">{done}/{p.lessons.length}</span></div>
            <div className="mt-2 flex flex-wrap gap-1">
              {badge && <Badge tone={progress.badges?.includes(badge.id) ? 'gold' : 'neutral'}>{progress.badges?.includes(badge.id) && <CheckCircle2 className="size-3" />}شارة: {ownWords(badge.titleAr, rid)}</Badge>}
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
      {(
        <Link to="/academy/scenarios" className="mb-4 flex items-center gap-3 rounded-2xl border border-gold bg-gold-soft/40 p-4 hover:border-teal">
          <Swords className="size-8 text-gold" />
          <span><span className="block font-bold">مواقف الشغل: تعمل إيه لو…؟</span><span className="text-sm text-muted">ضيف زعلان، أوردر اتأخر، حساسية، ضغط ذروة — اختار التصرف الصح وافهم ليه</span></span>
        </Link>
      )}
      {ours.length > 0 && (
        <>
          <h2 className="mb-1 mt-2 font-bold">نوع الخدمة في مطعمنا</h2>
          <p className="mb-2 text-sm text-muted">الأساسي عندنا: {SERVICE_STYLES[profile.primaryStyle].icon} {SERVICE_STYLES[profile.primaryStyle].ar} — والتدريب اليومي بيركز عليه.</p>
          <div className="mb-4 grid gap-4 md:grid-cols-2">{ours.map((p, i) => card(p, i === 0))}</div>
        </>
      )}
      {ourPlace && (
        <>
          <h2 className="mb-1 mt-2 font-bold">نوع مطعمنا: {DINING_TYPES[profile.diningType].icon} {DINING_TYPES[profile.diningType].ar}</h2>
          <p className="mb-2 text-sm text-muted">اللي بيفرق في شغلنا عن أي مكان تاني — وسؤال منه بيجيلك في التدريب اليومي.</p>
          <div className="mb-4 grid gap-4 md:grid-cols-2">{card(ourPlace, true)}</div>
        </>
      )}
      <h2 className="mb-2 mt-2 font-bold">مسارات تهمّك</h2>
      <div className="grid gap-4 md:grid-cols-2">{general.map((p) => card(p))}</div>
      {growth.length > 0 && (
        <>
          <h2 className="mb-1 mt-6 font-bold">عاوز تترقّى لـ{growthLabel(pk)}؟ ذاكر دول</h2>
          <p className="mb-2 text-sm text-muted">اختياري — مش داخل في تقييمك، بس بيجهّزك للخطوة الجاية في مسارك.</p>
          <div className="grid gap-4 md:grid-cols-2">{growth.map((p) => card(p))}</div>
        </>
      )}
      {others.length > 0 && (
        <details className="mt-4 rounded-2xl border border-line bg-surface p-4">
          <summary className="cursor-pointer font-bold">أنواع خدمة تانية — ثقافة عامة ({others.length})</summary>
          <p className="mt-1 text-xs text-muted">مطعمنا مش شغال بيها، بس الكابتن الشاطر يعرفها. مش بتيجي في التدريب اليومي.</p>
          <div className="mt-3 grid gap-4 md:grid-cols-2">{others.map((p) => card(p))}</div>
        </details>
      )}
      {otherPlaces.length > 0 && (
        <details className="mt-4 rounded-2xl border border-line bg-surface p-4">
          <summary className="cursor-pointer font-bold">أنواع مطاعم تانية — ثقافة عامة ({otherPlaces.length})</summary>
          <p className="mt-1 text-xs text-muted">إزاي الشغل بيختلف في الفاين داينينج والكافيه والوجبات السريعة والفنادق والقاعات. مش بتيجي في التدريب اليومي.</p>
          <div className="mt-3 grid gap-4 md:grid-cols-2">{otherPlaces.map((p) => card(p))}</div>
        </details>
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

/** The restaurant's own work rules (written by the manager / extracted by the AI setup). A branch set up on its own shows its own, never the main branch's. */
function HouseRules() {
  const { restaurant } = useAuth();
  useContentVersion();
  const { own, branch } = contentState();
  const [d, setD] = useState<{ nameAr?: string; setup?: { profile?: { summaryAr?: string; rulesAr?: string[] } } } | null>(null);
  const rid = restaurant?.id;
  const shown = !!rid && (own || !restaurant.isSaada);
  useEffect(() => {
    setD(null);
    if (!shown) return;
    return onSnapshot(own ? doc(db, 'restaurants', rid, 'branches', branch) : doc(db, 'restaurants', rid), (s) => setD(s.data?.() ?? null), () => setD(null));
  }, [shown, rid, own, branch]);
  const p = d?.setup?.profile;
  if (!shown || !p?.rulesAr?.length) return null;
  return (
    <Card title={`قواعد الشغل في ${own ? d?.nameAr ?? 'الفرع' : restaurant.name}`} subtitle={p.summaryAr} className="mb-4">
      <ul className="space-y-2 text-sm">{p.rulesAr.map((r, i) => <li key={i} className="flex gap-2"><BadgeCheck className="size-4 shrink-0 text-teal" />{r}</li>)}</ul>
    </Card>
  );
}
