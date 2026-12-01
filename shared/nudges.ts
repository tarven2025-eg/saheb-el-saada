/**
 * "كوته" — the friendly mascot that nudges employees in Egyptian Arabic
 * (playful, never insulting, always for the employee's benefit).
 */
export const MASCOT = 'كوته';

export interface NudgeCtx {
  firstName: string;
  streak: number;
  studiedToday: boolean;
  dueCards: number;
  weekLeft: number;
  rankAhead?: string | null;
  examAvailable?: boolean;
}
export interface Nudge { title: string; body: string; link: string; mood: 'tease' | 'cheer' | 'proud' }

const pick = <T,>(arr: T[], seed: number) => arr[Math.abs(seed) % arr.length];

/** Deterministic per day so the same person gets one consistent message per day. */
export function pickNudge(c: NudgeCtx, daySeed: number): Nudge {
  const n = c.firstName || 'يا بطل';
  if (c.studiedToday) {
    return pick<Nudge>([
      { title: `${MASCOT} فخور بيك 😎`, body: `برافو يا ${n}! خلصت تدريب النهارده. ${c.streak > 1 ? `الـ streak بتاعك ${c.streak} يوم 🔥` : 'كمّل بكرة كمان!'}`, link: '/', mood: 'proud' },
      { title: 'إيه الجمال ده 👏', body: `يا ${n} إنت ماشي زي الساعة. ${MASCOT} مش هيشلوحك النهارده 😄`, link: '/', mood: 'proud' },
    ], daySeed);
  }
  const options: Nudge[] = [
    { title: `افتح هتتشلوح 😂`, body: `يا ${n}، افتح وراجع دقيقتين… وإلا ${MASCOT} هيشلوحك! كله لمصلحتك 😉`, link: '/menu/flashcards', mood: 'tease' },
    { title: `${MASCOT} مستنيك 👀`, body: `إنت نسيت أم علي بكام؟ ${MASCOT} فاكر 😏 تعالى نراجع 3 أصناف بس`, link: '/menu/flashcards', mood: 'tease' },
    { title: 'سؤال سريع ⚡', body: `يا ${n} لو ضيف سألك عن صوص صدور الدجاج هتقوله إيه؟ ادخل جاوب وخلّي ${MASCOT} يتبسط`, link: '/menu/captain', mood: 'tease' },
    { title: 'قبل الشيفت 🍽️', body: `دقيقتين مراجعة قبل الشيفت تفرق جامد قدام الضيف. ${MASCOT} قالك كده وخلاص 😄`, link: '/menu/flashcards', mood: 'cheer' },
  ];
  if (c.streak >= 2) options.push({ title: `الـ streak هيقع 🔥`, body: `يا ${n} عندك ${c.streak} يوم ورا بعض… هتسيبهم يضيعوا؟ ${MASCOT} مش هيسامحك 😤`, link: '/menu/flashcards', mood: 'tease' });
  if (c.dueCards > 0) options.push({ title: `${c.dueCards} صنف مستنيين 📚`, body: `في ${c.dueCards} صنف لازم تراجعهم النهارده يا ${n}. يلا قبل ما ${MASCOT} يشلوحك 😂`, link: '/menu/flashcards', mood: 'tease' });
  if (c.weekLeft > 0) options.push({ title: 'تدريب الأسبوع 💪', body: `فاضلك ${c.weekLeft} نشاط صغيرين في تدريب الأسبوع. كل واحد 10 دقايق بس يا ${n}`, link: '/development', mood: 'cheer' });
  if (c.rankAhead) options.push({ title: 'في حد سابقك 👀', body: `${c.rankAhead} سبقك في لوحة الأبطال! هتسيبه كده؟ ${MASCOT} مراهن عليك`, link: '/leaderboard', mood: 'tease' });
  if (c.examAvailable) options.push({ title: 'اختبار مستنيك 📝', body: `يا ${n} في اختبار متاح. ${MASCOT} عارف إنك قدها 💪`, link: '/exams', mood: 'cheer' });
  return pick(options, daySeed);
}

/** Streak bookkeeping for practice activity (motivational only). */
export function nextStreak(prev: { streak?: number; lastActiveDay?: string }, today: string, yesterday: string) {
  if (prev.lastActiveDay === today) return { streak: prev.streak ?? 1, lastActiveDay: today };
  return { streak: prev.lastActiveDay === yesterday ? (prev.streak ?? 0) + 1 : 1, lastActiveDay: today };
}

/** Public display name for the leaderboard: first name + first letter of the next part. */
export function shortName(full: string) {
  const parts = full.replace(/[–-]/g, ' ').split(/\s+/).filter(Boolean);
  return parts.length > 1 ? `${parts[0]} ${parts[1].slice(0, 1)}.` : parts[0] ?? '';
}
