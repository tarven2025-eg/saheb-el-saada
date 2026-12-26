/**
 * Motivational layer only (XP, levels, badges). Never an input to official KPI.
 * Daily XP cap discourages farming the practice tools.
 */
import { isSaadaRules } from './roles';

export const DAILY_XP_CAP = 400;

export const XP_RULES = {
  flashcardReview: 2,
  flashcardCorrect: 3,
  challengeCorrect: 5,
  rushPracticeCorrect: 4,
  lessonCompleted: 30,
  exerciseCompleted: 20,
  weeklyActivityCompleted: 40,
} as const;

export const LEVELS = [
  { level: 1, minXp: 0, titleAr: 'متدرب جديد' },
  { level: 2, minXp: 500, titleAr: 'متعلم نشيط' },
  { level: 3, minXp: 1500, titleAr: 'متمكن' },
  { level: 4, minXp: 3500, titleAr: 'محترف' },
  { level: 5, minXp: 7000, titleAr: 'أسطورة الضيافة' },
] as const;

export function levelOf(xp: number) {
  let cur: (typeof LEVELS)[number] = LEVELS[0];
  for (const l of LEVELS) if (xp >= l.minXp) cur = l;
  const next = LEVELS.find((l) => l.minXp > xp) ?? null;
  const progress = next ? Math.round(((xp - cur.minXp) / (next.minXp - cur.minXp)) * 100) : 100;
  return { ...cur, next, progress };
}

export interface BadgeDef { id: string; titleAr: string; descAr: string; icon: string; official?: boolean }
/** Saheb El Saada calls its top badge by its own name; every other restaurant gets the general one. */
export const ownWords = (text: string, rid: string | null | undefined) => (isSaadaRules(rid) ? text.replaceAll('سفير الضيافة', 'سفير السعادة') : text);

export const BADGES: BadgeDef[] = [
  { id: 'menu_expert', titleAr: 'خبير المنيو', descAr: 'إتقان 80% من أصناف المنيو في البطاقات التعليمية', icon: 'BookOpenCheck' },
  { id: 'rush_hero', titleAr: 'بطل ساعة الذروة', descAr: 'تحقيق 15 إجابة صحيحة في تحدي الـ 60 ثانية (تدريب)', icon: 'Timer' },
  { id: 'service_star', titleAr: 'نجم الخدمة', descAr: 'إكمال مسار الخدمة والخطوات الخمس عشرة', icon: 'ConciergeBell' },
  { id: 'guest_whisperer', titleAr: 'صديق الضيوف', descAr: 'إكمال مسار سيكولوجية الضيف و LAST', icon: 'HeartHandshake' },
  { id: 'sales_maker', titleAr: 'صانع المبيعات', descAr: 'إكمال مسار المبيعات وشخصيات الضيوف', icon: 'TrendingUp' },
  { id: 'role_pro', titleAr: 'محترف وظيفتي', descAr: 'إكمال مسار وظيفتك في الأكاديمية', icon: 'BadgeCheck' },
  { id: 'dept_pro', titleAr: 'محترف قسمي', descAr: 'إكمال مسار احتراف قسمك (أدوات ومصطلحات وتقنيات)', icon: 'BadgeCheck' },
  { id: 'ambassador_of_happiness', titleAr: 'سفير الضيافة', descAr: 'اجتياز الاختبار النهائي الرسمي (يُمنح من الخادم فقط)', icon: 'Award', official: true },
];

export function applyXp(state: { xp: number; xpDay?: string; xpToday?: number }, amount: number, today: string) {
  const sameDay = state.xpDay === today;
  const already = sameDay ? state.xpToday ?? 0 : 0;
  const granted = Math.max(0, Math.min(amount, DAILY_XP_CAP - already));
  return { xp: state.xp + granted, xpDay: today, xpToday: already + granted, granted, capped: granted < amount };
}
