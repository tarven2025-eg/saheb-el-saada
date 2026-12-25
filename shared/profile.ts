/**
 * Restaurant profile («ظبّط إيفرا على مطعمك»): what kind of place it is, which service styles the floor uses,
 * and how the staff are evaluated. The rest of the site adapts to it: training is weighted toward the chosen
 * service styles, and the KPI (and its money) only shows where the restaurant actually works with it.
 *
 * Restaurants that never set it keep today's behaviour: American (plated) service and the KPI linked to the bonus.
 * Sources for the service styles are listed in docs/service-styles-research.md.
 */

export type ServiceStyle = 'american' | 'french' | 'russian' | 'english' | 'family' | 'buffet' | 'banquet' | 'counter';
export type DiningType = 'fine' | 'casual' | 'cafe' | 'qsr' | 'hotel' | 'events';
/** kpi_bonus = monthly KPI linked to the bonus; kpi_score = KPI as a score/rank only (no money); none = training only. */
export type EvalMode = 'kpi_bonus' | 'kpi_score' | 'none';

export const SERVICE_STYLES: Record<ServiceStyle, { ar: string; en: string; icon: string; short: string; how: string }> = {
  american: { ar: 'الخدمة الأمريكي', en: 'American (Plated)', icon: '🍽️', short: 'الطبق بيطلع جاهز ومتجهّز من المطبخ.', how: 'الأكل من شمال الضيف، المشروبات من يمينه، والرفع من اليمين.' },
  french: { ar: 'الخدمة الفرنسي (جيريدون)', en: 'French / Guéridon', icon: '🔥', short: 'التحضير أو التقطيع أو الفلامبيه على عربية جنب الترابيزة.', how: 'شيف دي رانج بيشتغل على العربية وكومي بيساعده.' },
  russian: { ar: 'الخدمة الروسي (الفضية)', en: 'Russian / Silver', icon: '🥄', short: 'الأكل في أطباق كبيرة والكابتن بيغرف للضيف.', how: 'الغرف بالمعلقة والشوكة من شمال الضيف.' },
  english: { ar: 'الخدمة الإنجليزي', en: 'English (Host)', icon: '🎩', short: 'صاحب العزومة بيقطّع أو بيغرف لضيوفه.', how: 'الطاقم بيجهّز ويساعد، والمضيف هو اللي بيوزّع.' },
  family: { ar: 'فاميلي ستايل', en: 'Family Style', icon: '🥘', short: 'أطباق كبيرة في نص الترابيزة والضيوف بيغرفوا لنفسهم.', how: 'الكابتن بيرتّب ويملا ويتابع النواقص.' },
  buffet: { ar: 'البوفيه', en: 'Buffet', icon: '🍱', short: 'الضيف بيخدم نفسه من الكاونتر.', how: 'متابعة الحرارة والنواقص والنظافة طول الوقت.' },
  banquet: { ar: 'البانكيت والمناسبات', en: 'Banquet', icon: '🎉', short: 'أعداد كبيرة في وقت واحد بمنيو ثابت.', how: 'كل الترابيزات بتاخد نفس الكورس مع بعض.' },
  counter: { ar: 'كاونتر / تيك أواي', en: 'Counter / Quick Service', icon: '🥡', short: 'الضيف بيطلب ويستلم من الكاونتر.', how: 'سرعة ودقة في الطلب والتسليم.' },
};
export const STYLE_KEYS = Object.keys(SERVICE_STYLES) as ServiceStyle[];
export const isServiceStyle = (v: unknown): v is ServiceStyle => typeof v === 'string' && v in SERVICE_STYLES;

export const DINING_TYPES: Record<DiningType, { ar: string; icon: string; suggest: ServiceStyle[] }> = {
  fine: { ar: 'فاين داينينج', icon: '🥂', suggest: ['american', 'french', 'russian'] },
  casual: { ar: 'مطعم كاجوال', icon: '🍔', suggest: ['american', 'family'] },
  cafe: { ar: 'كافيه', icon: '☕', suggest: ['american', 'counter'] },
  qsr: { ar: 'وجبات سريعة', icon: '🌯', suggest: ['counter'] },
  hotel: { ar: 'مطعم فندق', icon: '🏨', suggest: ['american', 'buffet', 'banquet'] },
  events: { ar: 'قاعة مناسبات', icon: '💍', suggest: ['banquet', 'buffet', 'russian'] },
};
export const isDiningType = (v: unknown): v is DiningType => typeof v === 'string' && v in DINING_TYPES;

export const EVAL_MODES: Record<EvalMode, { ar: string; desc: string }> = {
  kpi_bonus: { ar: 'KPI مربوط بالحافز', desc: 'درجة شهرية لكل موظف، والحافز بتاعه بيتحسب منها.' },
  kpi_score: { ar: 'KPI من غير فلوس', desc: 'درجة شهرية وترتيب بس، من غير ما تأثّر على المرتب.' },
  none: { ar: 'من غير تقييم', desc: 'تدريب وتطوير بس. صفحات الـKPI بتختفي.' },
};
export const isEvalMode = (v: unknown): v is EvalMode => typeof v === 'string' && v in EVAL_MODES;

export interface RestaurantProfile {
  diningType: DiningType;
  primaryStyle: ServiceStyle;
  otherStyles: ServiceStyle[];
  evalMode: EvalMode;
  /** Set when the manager saved it; missing = never set (defaults apply). */
  setAtMs?: number | null;
  setByName?: string | null;
}

export const DEFAULT_PROFILE: RestaurantProfile = { diningType: 'casual', primaryStyle: 'american', otherStyles: [], evalMode: 'kpi_bonus', setAtMs: null, setByName: null };

export function withProfileDefaults(p: Partial<RestaurantProfile> | null | undefined): RestaurantProfile {
  const d = p ?? {};
  const primary = isServiceStyle(d.primaryStyle) ? d.primaryStyle : DEFAULT_PROFILE.primaryStyle;
  const others = Array.isArray(d.otherStyles) ? [...new Set(d.otherStyles.filter(isServiceStyle))].filter((s) => s !== primary) : [];
  return {
    diningType: isDiningType(d.diningType) ? d.diningType : DEFAULT_PROFILE.diningType,
    primaryStyle: primary,
    otherStyles: others,
    evalMode: isEvalMode(d.evalMode) ? d.evalMode : DEFAULT_PROFILE.evalMode,
    setAtMs: typeof d.setAtMs === 'number' ? d.setAtMs : null,
    setByName: typeof d.setByName === 'string' ? d.setByName : null,
  };
}

/** Problems with a profile a manager is about to save (Arabic, empty = fine). */
export function validateProfile(p: Partial<RestaurantProfile>): string[] {
  const errs: string[] = [];
  if (!isDiningType(p.diningType)) errs.push('اختار نوع المكان');
  if (!isServiceStyle(p.primaryStyle)) errs.push('اختار نوع الخدمة الأساسي');
  if (p.otherStyles != null && (!Array.isArray(p.otherStyles) || p.otherStyles.some((s) => !isServiceStyle(s)))) errs.push('نوع خدمة غير معروف');
  if (Array.isArray(p.otherStyles) && p.otherStyles.length > 4) errs.push('اختار 4 أنواع إضافية بالكتير');
  if (!isEvalMode(p.evalMode)) errs.push('اختار نظام التقييم');
  return errs;
}

/** The KPI is used at all (pages, monthly score). */
export const kpiOn = (p: Pick<RestaurantProfile, 'evalMode'>) => p.evalMode !== 'none';
/** One pay sheet can hold people of branches that evaluate differently: its KPI columns show when any of them needs them. `empty` = nobody on it. */
export const widestEvalMode = (modes: EvalMode[], empty: EvalMode): EvalMode =>
  !modes.length ? empty : modes.includes('kpi_bonus') ? 'kpi_bonus' : modes.includes('kpi_score') ? 'kpi_score' : 'none';
/** The KPI moves money (the bonus line on the payslip). */
export const kpiPays = (p: Pick<RestaurantProfile, 'evalMode'>) => p.evalMode === 'kpi_bonus';
/** The evaluation system as the pay calculation sees it. */
export const kpiPayMode = (p: Pick<RestaurantProfile, 'evalMode'>): 'pay' | 'score' | 'off' => (p.evalMode === 'kpi_bonus' ? 'pay' : p.evalMode === 'kpi_score' ? 'score' : 'off');

/**
 * How much of the floor training goes to each service style: the main style gets 70%, the other chosen styles
 * share 30%. Styles the restaurant does not use get nothing (they stay available as general knowledge).
 */
export function styleWeights(p: Pick<RestaurantProfile, 'primaryStyle' | 'otherStyles'>): Record<ServiceStyle, number> {
  const w = Object.fromEntries(STYLE_KEYS.map((s) => [s, 0])) as Record<ServiceStyle, number>;
  const others = p.otherStyles.filter((s) => s !== p.primaryStyle);
  if (!others.length) { w[p.primaryStyle] = 1; return w; }
  w[p.primaryStyle] = 0.7;
  for (const s of others) w[s] = 0.3 / others.length;
  return w;
}

/** The styles a restaurant uses, main first. */
export const usedStyles = (p: Pick<RestaurantProfile, 'primaryStyle' | 'otherStyles'>): ServiceStyle[] => [p.primaryStyle, ...p.otherStyles.filter((s) => s !== p.primaryStyle)];
