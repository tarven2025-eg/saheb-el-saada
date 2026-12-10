/** The supervisor's daily floor rating of waiters and captains (1–5 on each point). Its monthly average is the KPI's practical part. */
export const RATING_CRITERIA = [
  { id: 'speed', ar: 'سرعة الخدمة والتنظيم' },
  { id: 'guest', ar: 'التعامل مع الضيف' },
  { id: 'menu', ar: 'معرفة المنيو والترشيح' },
  { id: 'look', ar: 'المظهر والنظافة' },
  { id: 'team', ar: 'الالتزام والتعاون مع الفريق' },
] as const;
export type RatingKey = (typeof RATING_CRITERIA)[number]['id'];
/** Positions the supervisor rates every day. */
export const RATED_POSITIONS = ['waiter', 'captain'];
/** 1–5 on each point → percent (1 = 0%, 5 = 100%). */
export function ratingPercent(scores: Partial<Record<RatingKey, number>>): number | null {
  const v = RATING_CRITERIA.map((c) => scores[c.id]).filter((x): x is number => typeof x === 'number' && x >= 1 && x <= 5);
  if (v.length !== RATING_CRITERIA.length) return null;
  return Math.round(((v.reduce((s, x) => s + x, 0) / v.length - 1) / 4) * 1000) / 10;
}
