import type { WhatIfData } from '../WhatIf';
import QW from './whatif1_q_words.json';
import QE from './whatif1_q_env.json';
import AW from './whatif1_a_words.json';
import AE from './whatif1_a_env.json';

/* «تعمل إيه لو…؟» #1 — from the IVRA scenario bank (shared/scenarios.ts, sc_flr_4 «الأوردر اتأخر»).
   The options are re-ordered for the poll; the best answer and the reason are the bank's own. */
export const WHATIF_1: WhatIfData = {
  n: 1,
  title: 'الأوردر اتأخر',
  hook: ['سؤال واحد…', 'بيفرق بين ضيف راجع… وضيف مش راجع'],
  situation: 'أوردر اتأخر 25 دقيقة… والضيف بيبص في الساعة',
  badge: { from: 20, to: 25, unit: 'دقيقة' },
  options: ['يستخبى لحد ما الأكل يطلع', 'يقوله: «جاي حالًا»', 'يروحله قبل ما ينده… ويقوله وقت حقيقي', 'يقوله: «ده عادي»'],
  correct: 2,
  why: [
    { icon: '🏃', text: 'المبادرة قبل الشكوى بتقلب الموقف' },
    { icon: '🤥', text: '«جاي حالًا» من غير ما يعرف = كدبة بتتكشف بعد دقيقتين' },
  ],
  drill: { q: 'الأوردر اتأخر 25 دقيقة والضيف بيبص على الساعة. تعمل إيه؟', picked: 1, lesson: 'الأوردر اتأخر: روح للضيف قبل ما يندهك، واعتذر، وقوله وقت حقيقي بعد ما تسأل المطبخ' },
  q: { voice: 'whatif1/q.mp3', words: QW, env: QE },
  a: { voice: 'whatif1/a.mp3', words: AW, env: AE },
};
