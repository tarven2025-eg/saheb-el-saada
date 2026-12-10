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
