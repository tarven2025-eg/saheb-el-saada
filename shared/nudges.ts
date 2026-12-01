/**
 * Daily nudge messages for employees in Egyptian Arabic
 * (playful, never insulting, always for the employee's benefit).
 */
/** Name shown on the daily-message card (the mascot is not named after anyone). */
export const MASCOT = 'رسالة النهارده';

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
      { title: 'إيه الجمال ده 😎', body: `برافو يا ${n}! خلصت تدريب النهارده. ${c.streak > 1 ? `بقالك ${c.streak} يوم ورا بعض 🔥` : 'كمّل بكرة كمان!'}`, link: '/', mood: 'proud' },
      { title: 'كده الشغل 👏', body: `يا ${n} إنت ماشي زي الساعة. الضيوف هيحسوا الفرق 😉`, link: '/', mood: 'proud' },
    ], daySeed);
  }
  // The "افتح هتتشلوح" line is the signature one, so it is listed twice (shows up more often).
  // "كوته" appears in exactly two messages.
  const hatshloh: Nudge = { title: 'افتح هتتشلوح 😂', body: `يا ${n}، افتح وراجع دقيقتين… وإلا كوته هيشلوحك! كله لمصلحتك 😉`, link: '/menu/flashcards', mood: 'tease' };
  const options: Nudge[] = [
    hatshloh,
    hatshloh,
    { title: 'كوته عدّى وسأل عليك 👀', body: `يا ${n} ادخل راجع المنيو قبل ما يشوفك 😅`, link: '/menu/flashcards', mood: 'tease' },
    { title: 'سؤال سريع ⚡', body: `إنت نسيت أم علي بكام؟ 😏 تعالى نراجع 3 أصناف بس`, link: '/menu/flashcards', mood: 'tease' },
    { title: 'الضيف مش هيستنى 😅', body: `يا ${n} لو ضيف سألك عن صوص صدور الدجاج هتقوله إيه؟ ادخل جاوب`, link: '/menu/captain', mood: 'tease' },
    { title: 'البقشيش بيحب الشاطر 😉', body: `اللي عارف المنيو كويس بيرشّح أحسن وبيبيع أكتر. دقيقتين يا ${n}`, link: '/menu/flashcards', mood: 'cheer' },
    { title: 'قبل الشيفت 🍽️', body: `خمس دقايق دلوقتي = ولا غلطة في الأوردر بالليل. يلا يا ${n}`, link: '/menu/flashcards', mood: 'cheer' },
    { title: 'إنت أشطر من كده 💪', body: `يا ${n} ورّينا الشطارة… بطاقتين وخلاص`, link: '/menu/flashcards', mood: 'cheer' },
    { title: 'الشيف بيسأل 👨‍🍳', body: `مين عارف الفتة بالضلوع بكام؟ ادخل وريه إنك عارف يا ${n}`, link: '/menu/flashcards', mood: 'tease' },
  ];
  if (c.streak >= 2) options.push({ title: 'السلسلة هتقطع 🔥', body: `يا ${n} بقالك ${c.streak} يوم ورا بعض… هتسيبهم يضيعوا؟ 😤`, link: '/menu/flashcards', mood: 'tease' });
  if (c.dueCards > 0) options.push({ title: `${c.dueCards} صنف مستنيين 📚`, body: `في ${c.dueCards} صنف لازم تراجعهم النهارده يا ${n}. يلا بسرعة 😄`, link: '/menu/flashcards', mood: 'tease' });
  if (c.weekLeft > 0) options.push({ title: 'تدريب الأسبوع 💪', body: `فاضلك ${c.weekLeft} نشاط صغيرين. كل واحد 10 دقايق بس يا ${n}`, link: '/development', mood: 'cheer' });
  if (c.rankAhead) options.push({ title: 'في حد سابقك 👀', body: `${c.rankAhead} سبقك في لوحة الأبطال! هتسيبه كده؟`, link: '/leaderboard', mood: 'tease' });
  if (c.examAvailable) options.push({ title: 'اختبار مستنيك 📝', body: `يا ${n} في اختبار متاح وإنت قدها 💪`, link: '/exams', mood: 'cheer' });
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
