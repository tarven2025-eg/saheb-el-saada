/**
 * First 14 days of a new employee: a short path with 4 clear steps, all measured from server data only.
 * The certificate is earned when all steps are done (whenever that happens), never by clicking.
 */
export const ONBOARDING_DAYS = 14;
export const ONB_TRAIN_DAYS = 10;
export const ONB_ACCURACY = 70;

export interface OnbStep { id: string; titleAr: string; done: boolean; progress: string; link: string }
export interface Onboarding { start: string | null; day: number | null; isNew: boolean; steps: OnbStep[]; certified: boolean; accuracy: number | null }

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);

export function onboardingStatus(i: { start: string | null; today: string; days: number; correct: number; total: number; practical: number; floorConfirmed: number }): Onboarding {
  const accuracy = i.total ? Math.round((i.correct / i.total) * 100) : null;
  const day = i.start ? Math.max(1, daysBetween(i.start, i.today) + 1) : null;
  const steps: OnbStep[] = [
    { id: 'train', titleAr: `اتدرّب ${ONB_TRAIN_DAYS} أيام (5 أسئلة في اليوم)`, done: i.days >= ONB_TRAIN_DAYS, progress: `${Math.min(i.days, ONB_TRAIN_DAYS)}/${ONB_TRAIN_DAYS}`, link: '/daily' },
    { id: 'accuracy', titleAr: `دقتك ${ONB_ACCURACY}% أو أكتر`, done: i.days >= 3 && (accuracy ?? 0) >= ONB_ACCURACY, progress: accuracy == null ? '—' : `${accuracy}%`, link: '/daily/history' },
    { id: 'floor', titleAr: 'تحدي في الصالة يأكده المشرف', done: i.floorConfirmed >= 1, progress: `${Math.min(i.floorConfirmed, 1)}/1`, link: '/' },
    { id: 'practical', titleAr: 'تقييم عملي من المشرف', done: i.practical >= 1, progress: `${Math.min(i.practical, 1)}/1`, link: '/development' },
  ];
  const certified = steps.every((s) => s.done);
  return { start: i.start, day, isNew: day != null && day <= ONBOARDING_DAYS + 7, steps, certified, accuracy };
}

/**
 * Keeping the certificate ("تجديد الشهادة"), like hotels re-certify their staff: after the first
 * weeks, the level is checked continuously from the same data (no extra exam). In the last 30 days
 * he trained enough with good accuracy, and a supervisor rated him on the floor in the last 90 days.
 * When one of them slips the certificate shows "محتاجة تجديد" until he catches up — nothing else changes.
 */
export const RENEW_AFTER_DAYS = ONBOARDING_DAYS + 30;
export const RENEW_WINDOW = 30;
export const RENEW_TRAIN_DAYS = 12;
export const RENEW_ACCURACY = 70;
export const RENEW_PRACTICAL_DAYS = 90;

export interface Renewal { due: boolean; valid: boolean; steps: OnbStep[] }

export function renewalStatus(i: { start: string | null; today: string; days: number; correct: number; total: number; lastPractical: string | null }): Renewal {
  const day = i.start ? daysBetween(i.start, i.today) + 1 : null;
  const accuracy = i.total ? Math.round((i.correct / i.total) * 100) : null;
  const sincePractical = i.lastPractical ? daysBetween(i.lastPractical, i.today) : null;
  const steps: OnbStep[] = [
    { id: 'r_train', titleAr: `اتدرّب ${RENEW_TRAIN_DAYS} يوم في آخر ${RENEW_WINDOW} يوم`, done: i.days >= RENEW_TRAIN_DAYS, progress: `${Math.min(i.days, RENEW_TRAIN_DAYS)}/${RENEW_TRAIN_DAYS}`, link: '/daily' },
    { id: 'r_accuracy', titleAr: `دقتك ${RENEW_ACCURACY}% أو أكتر في آخر ${RENEW_WINDOW} يوم`, done: (accuracy ?? 0) >= RENEW_ACCURACY, progress: accuracy == null ? '—' : `${accuracy}%`, link: '/daily/history' },
    { id: 'r_practical', titleAr: `تقييم عملي من المشرف في آخر ${RENEW_PRACTICAL_DAYS} يوم`, done: sincePractical != null && sincePractical <= RENEW_PRACTICAL_DAYS, progress: sincePractical == null ? 'لسه' : `من ${sincePractical} يوم`, link: '/development' },
  ];
  // Unknown start date: treat him as an old employee (the check matters most for them).
  const due = day == null || day > RENEW_AFTER_DAYS;
  return { due, valid: steps.every((s) => s.done), steps };
}
