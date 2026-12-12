/**
 * Weekly micro-training generator (10–15 minute activities).
 * Rotates through content deterministically by week and prioritises the
 * employee's weakest menu categories (from practice data).
 */
import { MENU_CATEGORIES } from './data/menu2026';
import { LEARNING_PATHS, GUEST_SCENARIOS } from './academy';
import { jobDescriptionOf, isStewardSection } from './roles';
import { jobTrack } from './jobTrack';
import { proDeptsFor, proTrack } from './proKnowledge';

export interface MicroActivity {
  kind: 'menu_category' | 'service_skill' | 'complaint_scenario' | 'procedure' | 'hygiene' | 'craft';
  refId: string;
  titleAr: string;
  minutes: number;
  link: string;
}

const weekNum = (week: string) => Number(week.split('-W')[1] ?? 1) + Number(week.slice(0, 4)) * 53;

export function weeklyActivities(week: string, positionId: string | null, weakCategoryIds: string[] = []): MicroActivity[] {
  const n = weekNum(week);
  const cats = MENU_CATEGORIES.filter((c) => c.group !== 'addons');
  const cat = cats.find((c) => c.id === weakCategoryIds[0]) ?? cats[n % cats.length];
  const service = LEARNING_PATHS[0].lessons;
  const haccp = LEARNING_PATHS[3].lessons.filter((l) => l.id !== 'final_assessment');
  const scen = GUEST_SCENARIOS[n % GUEST_SCENARIOS.length];
  const jd = jobDescriptionOf(positionId);
  const duty = jd?.duties.length ? jd.duties[n % jd.duties.length] : null;
  if (isStewardSection(positionId)) {
    // Stewards: their own craft (dishes, chemicals, glass, machine), their job path and hygiene — no menu or floor service.
    const list: MicroActivity[] = [];
    const pro = proDeptsFor(positionId).map(proTrack)[0];
    if (pro?.lessons.length) { const l = pro.lessons[n % pro.lessons.length]; list.push({ kind: 'craft', refId: l.id, titleAr: `احتراف قسمك: ${l.titleAr}`, minutes: l.minutes, link: `/academy/${pro.id}/${l.id}` }); }
    const job = jobTrack(positionId);
    if (job?.lessons.length) { const l = job.lessons[n % job.lessons.length]; list.push({ kind: 'craft', refId: l.id, titleAr: `من شغلك: ${l.titleAr}`, minutes: l.minutes, link: `/academy/${job.id}/${l.id}` }); }
    list.push({ kind: 'hygiene', refId: haccp[n % haccp.length].id, titleAr: `سلامة الغذاء: ${haccp[n % haccp.length].titleAr}`, minutes: haccp[n % haccp.length].minutes, link: `/academy/path_haccp/${haccp[n % haccp.length].id}` });
    if (duty) list.push({ kind: 'procedure', refId: `${jd!.id}_duty_${n % jd!.duties.length}`, titleAr: `إجراء من وصفك الوظيفي: ${duty}`, minutes: 10, link: `/academy/jobs/${jd!.id}` });
    return list;
  }
  const list: MicroActivity[] = [
    { kind: 'menu_category', refId: cat.id, titleAr: `مراجعة قسم "${cat.nameAr}" بالبطاقات التعليمية`, minutes: 12, link: `/menu/flashcards?category=${cat.id}` },
    { kind: 'service_skill', refId: service[n % service.length].id, titleAr: `مهارة خدمة: ${service[n % service.length].titleAr}`, minutes: service[n % service.length].minutes, link: `/academy/path_service/${service[n % service.length].id}` },
    { kind: 'complaint_scenario', refId: scen.id, titleAr: `سيناريو شكوى: ${scen.titleAr}`, minutes: 10, link: `/academy/path_guest/guest_scenarios` },
    { kind: 'hygiene', refId: haccp[n % haccp.length].id, titleAr: `سلامة الغذاء: ${haccp[n % haccp.length].titleAr}`, minutes: haccp[n % haccp.length].minutes, link: `/academy/path_haccp/${haccp[n % haccp.length].id}` },
  ];
  if (duty) list.push({ kind: 'procedure', refId: `${jd!.id}_duty_${n % jd!.duties.length}`, titleAr: `إجراء تشغيلي من وصفك الوظيفي: ${duty}`, minutes: 10, link: `/academy/jobs/${jd!.id}` });
  return list;
}
