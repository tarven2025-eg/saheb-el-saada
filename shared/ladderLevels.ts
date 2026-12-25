/** The five levels of every ladder. Kept apart from the questions, so a page that only shows the level doesn't download them. */
export const LADDER_LEVELS = [
  { level: 1, ar: 'مبتدئ', hint: 'أساسيات الخدمة الصح' },
  { level: 2, ar: 'أساسي', hint: 'الطلب والحساسية والاقتراح' },
  { level: 3, ar: 'محترف', hint: 'الشكاوى وقراية الضيف' },
  { level: 4, ar: 'متقدم', hint: 'الزحمة والمطبخ والمواقف الصعبة' },
  { level: 5, ar: 'خبير', hint: 'قرارات القائد على الفلور' },
] as const;
export type LadderLevel = 1 | 2 | 3 | 4 | 5;
export const ladderName = (lv: number) => LADDER_LEVELS[Math.min(5, Math.max(1, lv)) - 1].ar;
