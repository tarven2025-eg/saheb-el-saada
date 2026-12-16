import type { MistakeData } from '../Mistake';
import WORDS from './mistake1_words.json';
import ENV from './mistake1_env.json';

/* «غلطة مدير» #1 — vague feedback («شد حيلك») vs one specific, measurable ask. */
export const MISTAKE_1: MistakeData = {
  n: 1,
  quote: '«شد حيلك»',
  hook: 'غلطة مدير… يمكن عملتها النهارده',
  bossLine: 'شد حيلك! 😤',
  thought: 'أشد إيه بالظبط؟ 🤔',
  result: 'نفس الغلط… تاني',
  bad: '«شد حيلك»',
  good: '«ترابيزة الشباك استنت 4 دقايق من غير منيو… عاوزها دقيقة»',
  chips: ['حاجة واحدة', 'تتقاس', 'تتعمل'],
  marks: { fix: 'بدلها', chips: 'حاجة', cta: 'تابعني' },
  voice: 'mistake1/voice.mp3',
  words: WORDS,
  env: ENV,
};
