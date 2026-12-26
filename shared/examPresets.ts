/** The ready exams: every restaurant starts with them, and the manager can add one of them again from the exams page. */
import type { ExamTemplate } from './exam';

export const EMPTY_EXAM: Partial<ExamTemplate> = { titleAr: '', kind: 'monthly', mode: 'official', roleFamilies: ['all'], pools: [{ competency: 'menu', count: 10 }], durationSeconds: 900, passingPercent: 70, maxAttempts: 1, shuffleChoices: true, oralFollowUps: 2, reviewAfterSubmit: true, supervisedOnly: false, active: true };
export const EXAM_PRESETS: { id: string; label: string; t: Partial<ExamTemplate> }[] = [
  { id: 'monthly', label: 'الاختبار الشهري (منيو + خدمة)', t: { ...EMPTY_EXAM, titleAr: 'الاختبار الشهري', pools: [{ competency: 'menu', difficulty: 1, count: 5 }, { competency: 'menu', difficulty: 2, count: 5 }, { competency: 'menu', difficulty: 3, count: 3 }, { competency: 'service', count: 3 }, { competency: 'guest_last', count: 2 }, { competency: 'haccp', count: 2 }] } },
  { id: 'rush', label: 'تحدي ساعة الذروة الرسمي (60 ثانية)', t: { ...EMPTY_EXAM, titleAr: 'تحدي ساعة الذروة الرسمي', kind: 'rush', durationSeconds: 60, oralFollowUps: 0, reviewAfterSubmit: true, pools: [{ competency: 'menu', difficulty: 1, count: 10 }, { competency: 'menu', difficulty: 2, count: 10 }] } },
  { id: 'final', label: 'الاختبار النهائي (سفير الضيافة)', t: { ...EMPTY_EXAM, titleAr: 'الاختبار النهائي – سفير الضيافة', kind: 'final', maxAttempts: 2, durationSeconds: 1800, passingPercent: 80, supervisedOnly: true, pools: [{ competency: 'menu', count: 10 }, { competency: 'service', count: 5 }, { competency: 'guest_last', count: 5 }, { competency: 'sales', count: 5 }, { competency: 'haccp', count: 5 }] } },
];
