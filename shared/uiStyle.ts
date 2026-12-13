/** Looks of the site. "classic" is the original look; the restaurant picks a default, each person can override it. */
export const UI_STYLES = ['classic', 'play', 'minimal', 'warm'] as const;
export type UiStyle = (typeof UI_STYLES)[number];
/** Restaurant default: one look for everyone, or "mixed" = playful for staff, classic for management. */
export const RESTAURANT_STYLES = ['mixed', ...UI_STYLES] as const;
export type RestaurantStyle = (typeof RESTAURANT_STYLES)[number];

export const STYLE_META: Record<RestaurantStyle, { ar: string; desc: string; swatch: [string, string, string] }> = {
  mixed: { ar: 'لعبة للموظفين + كلاسيك للإدارة', desc: 'الموظف يتدرب في شكل مرح ميزهقش، والمدير والتقارير بشكل رسمي. (مقترح)', swatch: ['#6a3df0', '#ff9b21', '#0b4540'] },
  classic: { ar: 'كلاسيك', desc: 'الشكل الرسمي الحالي — أخضر وذهبي.', swatch: ['#0b4540', '#e0a82e', '#f5efe2'] },
  play: { ar: 'لعبة', desc: 'ألوان زاهية وزراير كبيرة مدورة — التدريب يبقى زي اللعب.', swatch: ['#6a3df0', '#ff9b21', '#ff5d7a'] },
  minimal: { ar: 'بسيط', desc: 'أبيض ونضيف، حاجات أقل على الشاشة وكلام واضح.', swatch: ['#111111', '#e5e5e5', '#ffffff'] },
  warm: { ar: 'مصري دافي', desc: 'ألوان طين ورملي وزيتوني — دافي وقريب من روح المطعم.', swatch: ['#b5532a', '#6b7a2e', '#f7ecdc'] },
};

export const isUiStyle = (v: unknown): v is UiStyle => typeof v === 'string' && (UI_STYLES as readonly string[]).includes(v);
export const isRestaurantStyle = (v: unknown): v is RestaurantStyle => typeof v === 'string' && (RESTAURANT_STYLES as readonly string[]).includes(v);

/** The look to show: the person's own pick wins; otherwise the restaurant's ("mixed" splits staff / management). */
export function effectiveStyle(choice: UiStyle | 'auto', restaurant: RestaurantStyle | null | undefined, management: boolean): UiStyle {
  if (choice !== 'auto') return choice;
  const rs = restaurant ?? 'mixed';
  if (rs === 'mixed') return management ? 'classic' : 'play';
  return rs;
}
