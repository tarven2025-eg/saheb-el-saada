/**
 * Looks of the site. "classic" (the official look) is the default for everyone; the others are opt-in.
 * The palettes follow what colour research supports (not random picks):
 *  - Colour (vs. grey) helps attention and memory of what is studied (Dzulkifli & Mustafar 2013, review).
 *  - Blue backgrounds/accents go with calm, focused work; red/orange draw the eye to details (Mehta & Zhu 2009, Science).
 *    → blue for the base, a little orange only where attention is needed (main button, highlights).
 *  - Green is restful for long use (Lichtenfeld et al. 2012; attention-restoration research).
 *  - Off-white backgrounds and strong text contrast (WCAG AA) are easier on the eyes than pure white or saturated fills.
 */
export const UI_STYLES = ['classic', 'focus', 'calm', 'play', 'minimal'] as const;
export type UiStyle = (typeof UI_STYLES)[number];
/** Restaurant default: one look for everyone, or "mixed" = playful for staff, classic for management. */
export const RESTAURANT_STYLES = ['classic', 'mixed', 'focus', 'calm', 'play', 'minimal'] as const;
export type RestaurantStyle = (typeof RESTAURANT_STYLES)[number];

export const STYLE_META: Record<RestaurantStyle, { ar: string; desc: string; swatch: [string, string, string] }> = {
  classic: { ar: 'الرسمي (الأساسي)', desc: 'شكل المطعم الرسمي — أخضر وذهبي.', swatch: ['#0b4540', '#e0a82e', '#f5efe2'] },
  focus: { ar: 'تركيز', desc: 'أزرق هادي مع لمسة برتقالي للمهم — الأزرق بيساعد على التركيز والبرتقالي بيلفت العين للتفاصيل.', swatch: ['#1f5fa8', '#e8833a', '#f3f6fa'] },
  calm: { ar: 'هادي', desc: 'أخضر زرعي على خلفية كريمي — مريح للعين في المذاكرة الطويلة ومبيتعبش.', swatch: ['#2f6f4f', '#c9922e', '#f6f3ea'] },
  play: { ar: 'حماسي', desc: 'فيروزي وبرتقالي وزراير كبيرة — للي بيحب التدريب يبقى زي اللعبة.', swatch: ['#0e8a8a', '#f08a24', '#f2f8f8'] },
  minimal: { ar: 'بسيط', desc: 'أبيض وأسود من غير ألوان — أقل حاجة تشتت.', swatch: ['#111111', '#e5e5e5', '#ffffff'] },
  mixed: { ar: 'حماسي للموظفين + رسمي للإدارة', desc: 'الموظف يتدرب بالشكل الحماسي، والمدير والتقارير بالرسمي.', swatch: ['#0e8a8a', '#f08a24', '#0b4540'] },
};

export const isUiStyle = (v: unknown): v is UiStyle => typeof v === 'string' && (UI_STYLES as readonly string[]).includes(v);
export const isRestaurantStyle = (v: unknown): v is RestaurantStyle => typeof v === 'string' && (RESTAURANT_STYLES as readonly string[]).includes(v);

/** The look to show: the person's own pick wins; otherwise the restaurant's (classic when none is set). */
export function effectiveStyle(choice: UiStyle | 'auto', restaurant: RestaurantStyle | null | undefined, management: boolean): UiStyle {
  if (choice !== 'auto') return choice;
  const rs = restaurant ?? 'classic';
  if (rs === 'mixed') return management ? 'classic' : 'play';
  return rs;
}
