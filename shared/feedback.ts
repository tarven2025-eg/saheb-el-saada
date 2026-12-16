/**
 * "اقتراحاتك": anyone in a restaurant (staff, supervisor, manager, owner) sends an idea or a problem
 * straight to the IVRA platform owner. The restaurant's own managers never see it, so people speak freely.
 */
export const FEEDBACK_KINDS = {
  feature: { ar: 'اقتراح ميزة', hint: 'حاجة نفسك تلاقيها في التطبيق' },
  bug: { ar: 'مشكلة في التطبيق', hint: 'حاجة مش شغالة أو غلط' },
  general: { ar: 'رأي عام', hint: 'أي كلام تحب توصّله لنا' },
} as const;
export type FeedbackKind = keyof typeof FEEDBACK_KINDS;
export const isFeedbackKind = (v: unknown): v is FeedbackKind => typeof v === 'string' && v in FEEDBACK_KINDS;

export const FEEDBACK_STATUS = {
  new: { ar: 'جديد', tone: 'gold' },
  doing: { ar: 'بنشتغل عليه', tone: 'teal' },
  done: { ar: 'اتعمل ✓', tone: 'ok' },
  declined: { ar: 'مش هيتعمل دلوقتي', tone: 'neutral' },
} as const;
export type FeedbackStatus = keyof typeof FEEDBACK_STATUS;
export const isFeedbackStatus = (v: unknown): v is FeedbackStatus => typeof v === 'string' && v in FEEDBACK_STATUS;

export const FEEDBACK_MAX_CHARS = 1000;
export const FEEDBACK_MIN_CHARS = 5;
export const FEEDBACK_PER_DAY = 5;
export const FEEDBACK_REPLY_MAX = 500;

export interface FeedbackItem {
  id: string;
  kind: FeedbackKind;
  text: string;
  status: FeedbackStatus;
  reply: string;
  createdAtMs: number;
  updatedAtMs: number | null;
  rid: string;
  restaurantName: string;
  uid: string;
  name: string;
  role: string;
  position: string;
  path: string;
}
