import { Link, useNavigate, useParams } from 'react-router-dom';
import { posKey } from '@shared/roles';
import { Lightbulb } from 'lucide-react';
import { useProgress } from '@/lib/hooks';
import { usePrefs } from '@/lib/prefs';
import { Alert, Button, Card, Empty, PageHeader, useToast } from '@/components/ui';
import type { Block } from '@shared/academy';
import { findPath } from '@shared/jobTrack';
import { canOpenPath } from '@shared/positionFocus';
import { useAuth } from '@/lib/auth';
import { ownWords, XP_RULES } from '@shared/gamification';
import { localDate } from '@shared/dates';
import { isPrintedMenu } from '@shared/data/menu2026';
import { Exercise } from './Exercises';
import { LessonCheck } from './LessonCheck';

function RenderBlock({ b }: { b: Block }) {
  const { rid } = useAuth();
  switch (b.kind) {
    case 'text': return <p className="leading-8">{ownWords(b.ar, rid)}</p>;
    case 'tip': return <div className="flex gap-2 rounded-xl bg-gold-soft p-3 text-sm"><Lightbulb className="size-5 text-gold shrink-0" />{b.ar}</div>;
    case 'list': return <div>{b.titleAr && <p className="font-bold mb-2">{b.titleAr}</p>}<ul className="list-disc ps-6 space-y-1 leading-7">{b.items.map((i) => <li key={i}>{i}</li>)}</ul></div>;
    case 'steps': return <ol className="space-y-2">{b.items.map((s, i) => <li key={s.title} className="flex gap-3 rounded-xl border border-line p-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-teal text-white dark:text-[#14171a] font-bold num">{i + 1}</span><div><p className="font-bold">{s.title}</p><p className="text-sm text-muted">{s.detail}</p>{s.timing && <p className="text-xs text-gold font-semibold mt-1">⏱ {s.timing}</p>}</div></li>)}</ol>;
    case 'cards': return <div className="grid gap-3 md:grid-cols-2">{b.items.map((c) => <div key={c.title} className="rounded-xl border border-line p-4"><p className="font-bold">{c.title}</p>{c.subtitle && <p className="text-xs text-muted">{c.subtitle}</p>}<ul className="mt-2 list-disc ps-5 text-sm space-y-1">{c.points.map((p, i) => <li key={p}>{p}{i === 0 && c.printedNote && isPrintedMenu() ? ` (${c.printedNote})` : ''}</li>)}</ul></div>)}</div>;
    case 'exercise': return <Exercise id={b.exerciseId} />;
  }
}

export default function LessonPage() {
  const { pathId, lessonId } = useParams();
  const path = findPath(pathId);
  const lesson = path?.lessons.find((l) => l.id === lessonId);
  const { progress, update } = useProgress();
  const { play } = usePrefs();
  const toast = useToast();
  const nav = useNavigate();
  const { employee, can, rid } = useAuth();
  if (!path || !lesson) return <Empty title="الدرس غير موجود" />;
  if (!canOpenPath(posKey(employee?.positionId, employee?.stewardArea), path.id, can('manager'))) return <Empty title="الدرس ده لقسم تاني">افتح مساراتك ومسار ترقيتك من الأكاديمية.</Empty>;
  const idx = path.lessons.indexOf(lesson);
  const next = path.lessons[idx + 1];
  const done = !!progress.lessonsDone?.[lesson.id];

  async function complete() {
    if (done) { if (next) nav(`/academy/${path!.id}/${next.id}`); else nav(`/academy/${path!.id}`); return; }
    const lessonsDone = { ...progress.lessonsDone, [lesson!.id]: localDate() };
    const allDone = path!.lessons.every((l) => lessonsDone[l.id]);
    const badges = progress.badges ?? [];
    const addBadge = allDone && path!.badgeId !== 'ambassador_of_happiness' && !badges.includes(path!.badgeId);
    const r = await update(() => ({ lessonsDone, badges: addBadge ? [...badges, path!.badgeId] : badges }), done ? 0 : XP_RULES.lessonCompleted);
    play('done');
    toast('ok', addBadge ? 'نجحت وأكملت المسار وحصلت على شارة جديدة! 🏅' : r.granted ? `نجحت في اختبار الدرس! +${r.granted} XP` : 'نجحت — الدرس اتسجل');
    if (next) nav(`/academy/${path!.id}/${next.id}`);
  }

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title={ownWords(lesson.titleAr, rid)} subtitle={`${path.titleAr} · ${lesson.minutes} دقيقة`} actions={<Link to={`/academy/${path.id}`}><Button variant="secondary" size="sm">دروس المسار</Button></Link>} />
      <Card><div className="space-y-5">{lesson.blocks.map((b, i) => <RenderBlock key={i} b={b} />)}</div></Card>
      {path.contentStatus === 'draft_general' && <div className="mt-3"><Alert tone="info">محتوى تدريبي عام يخضع لمراجعة واعتماد الإدارة.</Alert></div>}
      {lesson.id === 'final_assessment' && <div className="mt-4"><Link to="/exams"><Button variant="gold">الذهاب إلى الاختبارات الرسمية</Button></Link></div>}
      <LessonCheck key={lesson.id} path={path} lesson={lesson} done={done} last={!next} onPass={complete} />
    </div>
  );
}
