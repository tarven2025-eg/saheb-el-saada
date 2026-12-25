/**
 * Daily nudge messages for employees in Egyptian Arabic
 * (playful, never insulting, always for the employee's benefit).
 */
import { DAILY_LENGTH_AR } from './daily';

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
  /** A dish from this restaurant's own menu (so the joke is about their menu, not someone else's). */
  itemName?: string | null;
  /** False when the menu prints no price for it (a set menu): then nobody is asked how much it costs. */
  itemPriced?: boolean;
}
export interface Nudge { title: string; body: string; link: string; mood: 'tease' | 'cheer' | 'proud' }

const pick = <T,>(arr: T[], seed: number) => arr[Math.abs(seed) % arr.length];

/** Light Egyptian motivation for staff who already trained today. */
function proudLines(n: string, streak: number): Nudge[] {
  return [
    { title: 'إيه الجمال ده 😎', body: `برافو يا ${n}! خلصت تدريب النهارده. ${streak > 1 ? `بقالك ${streak} يوم ورا بعض 🔥` : 'كمّل بكرة كمان!'}`, link: '/', mood: 'proud' },
    { title: 'كده الشغل 👏', body: `يا ${n} إنت ماشي زي الساعة. الضيوف هيحسوا الفرق 😉`, link: '/', mood: 'proud' },
    { title: 'عاش يا وحش 🦁', body: `يا ${n} خلّصت النهارده… كده إنت بتسخّن للترقية 😏`, link: '/leaderboard', mood: 'proud' },
    { title: 'نجم الشيفت ⭐', body: `اللي زيك يا ${n} الضيف يطلبه بالاسم. استنى بكرة سؤال أصعب 😄`, link: '/', mood: 'proud' },
    { title: 'المدير مبسوط منك 😌', body: `تدريب النهارده خلص يا ${n}. ارتاح بقى وسيب الباقي يحصّلك 😂`, link: '/leaderboard', mood: 'proud' },
  ];
}

/** Deterministic per day so the same person gets one consistent message per day. */
export function pickNudge(c: NudgeCtx, daySeed: number): Nudge {
  const n = c.firstName || 'يا بطل';
  if (c.studiedToday) return pick(proudLines(n, c.streak), daySeed);
  // The "افتح هتتشلوح" line is the signature one, so it is listed twice (shows up more often).
  const hatshloh: Nudge = { title: 'افتح هتتشلوح 😂', body: `يا ${n}، افتح وراجع دقيقة… وإلا كوته هيشلوحك! كله لمصلحتك 😉`, link: '/daily', mood: 'tease' };
  const dish = c.itemName?.trim();
  const options: Nudge[] = [
    hatshloh,
    hatshloh,
    { title: 'كوته عدّى وسأل عليك 👀', body: `يا ${n} ادخل اعمل تدريب النهارده قبل ما يشوفك 😅`, link: '/daily', mood: 'tease' },
    { title: 'البقشيش بيحب الشاطر 😉', body: `اللي عارف المنيو كويس بيرشّح أحسن وبيبيع أكتر. دقيقة واحدة يا ${n}`, link: '/menu/flashcards', mood: 'cheer' },
    { title: 'قبل الشيفت 🍽️', body: `${DAILY_LENGTH_AR} تدريب دلوقتي أحسن من غلطة في الأوردر بالليل. يلا يا ${n}`, link: '/daily', mood: 'cheer' },
    { title: 'إنت أشطر من كده 💪', body: `يا ${n} ورّينا الشطارة… 5 أسئلة وخلاص`, link: '/daily', mood: 'cheer' },
    { title: 'الموبايل في إيدك أصلًا 📱', body: `بدل ما تقلّب في الريلز يا ${n}، 5 أسئلة وارجع قلّب براحتك 😂`, link: '/daily', mood: 'tease' },
    { title: 'ده مش امتحان ثانوية عامة 😅', body: `يا ${n} دول 5 أسئلة بس ومحدش هيشيلك مادة. ادخل 😄`, link: '/daily', mood: 'tease' },
    { title: 'الشاي لسه سخن ☕', body: `على ما الشاي يبرد تكون خلصت تدريب النهارده يا ${n}`, link: '/daily', mood: 'cheer' },
    { title: 'مين ده اللي غايب؟ 🤨', body: `القسم كله دخل اتدرب وإنت لسه يا ${n}؟ متفضحناش 😂`, link: '/daily', mood: 'tease' },
    { title: 'الضيف الرخم جاي النهارده 😬', body: `وهيسأل في كل حاجة… جهّز نفسك يا ${n} بدقيقة تدريب`, link: '/academy/scenarios', mood: 'tease' },
    { title: 'الترقية مش بتيجي بالدعا بس 🙏', body: `ادعي وذاكر يا ${n}… دقيقة النهارده تقرّبك خطوة 😉`, link: '/daily', mood: 'cheer' },
    { title: 'دماغك محتاجة تسخين 🔥', body: `زي الفرن بالظبط يا ${n}… سخّنها بـ 5 أسئلة قبل الزحمة`, link: '/daily', mood: 'cheer' },
    { title: 'قسمك بيعتمد عليك 🏆', body: `كاس الأقسام شغال يا ${n}، وكل سؤال بتحله بيرفع قسمك كله`, link: '/leaderboard', mood: 'cheer' },
    { title: 'متخليش زميلك يكسب 😤', body: `هو دخل اتدرب الصبح… وإنت يا ${n}؟ ورّيه مين الأحسن`, link: '/daily', mood: 'tease' },
    { title: 'يا عم خليك جامد 💪', body: `الشاطر في المطعم مش اللي بيجري… الشاطر اللي عارف. ادخل يا ${n}`, link: '/daily', mood: 'cheer' },
    { title: 'هتعمل نفسك مش شايف؟ 👀', body: `الإشعار ده ليك إنت يا ${n} 😂 دقيقة وخلّصنا`, link: '/daily', mood: 'tease' },
    { title: 'موقف سريع ⚡', body: `ضيف اشتكى إن الأكل اتأخر… تعمل إيه؟ ادخل جاوب يا ${n}`, link: '/academy/scenarios', mood: 'tease' },
  ];
  if (dish) {
    options.push(
      { title: 'سؤال سريع ⚡', body: `فاكر "${dish}" فيه إيه؟ 😏 تعالى نراجع 3 أصناف بس يا ${n}`, link: '/menu/flashcards', mood: 'tease' },
      { title: 'الضيف مش هيستنى 😅', body: `يا ${n} لو ضيف سألك عن "${dish}" هتقوله إيه؟ ادخل جاوب`, link: '/menu/captain', mood: 'tease' },
      { title: 'الشيف بيسأل 👨‍🍳', body: `${c.itemPriced === false ? `مين يوصف "${dish}" في جملة؟` : `مين عارف سعر "${dish}"؟`} ادخل وريه إنك عارف يا ${n}`, link: '/menu/flashcards', mood: 'tease' },
    );
  }
  if (c.streak >= 2) options.push({ title: 'السلسلة هتقطع 🔥', body: `يا ${n} بقالك ${c.streak} يوم ورا بعض… هتسيبهم يضيعوا؟ 😤`, link: '/daily', mood: 'tease' });
  if (c.dueCards > 0) options.push({ title: `${c.dueCards} صنف مستنيين 📚`, body: `في ${c.dueCards} صنف لازم تراجعهم النهارده يا ${n}. يلا بسرعة 😄`, link: '/menu/flashcards', mood: 'tease' });
  if (c.weekLeft > 0) options.push({ title: 'تدريب الأسبوع 💪', body: `فاضلك ${c.weekLeft} نشاط صغيرين. كل واحد 10 دقايق بس يا ${n}`, link: '/development', mood: 'cheer' });
  if (c.rankAhead) options.push({ title: 'في حد سابقك 👀', body: `${c.rankAhead} سبقك في لوحة الأبطال! هتسيبه كده؟`, link: '/leaderboard', mood: 'tease' });
  if (c.examAvailable) options.push({ title: 'اختبار مستنيك 📝', body: `يا ${n} في اختبار متاح وإنت قدها 💪`, link: '/exams', mood: 'cheer' });
  return pick(options, daySeed);
}

/** Morning wake-up line for every staff member (no personal data needed). */
export const MORNING_LINES: { title: string; body: string }[] = [
  { title: 'صباح الفل ☀️', body: 'يوم جديد وفلوس جديدة 😄 ابدأ بـ 5 أسئلة وانت بتشرب الشاي' },
  { title: 'صباحك سكر 🍯', body: 'اللي يتدرب الصبح، الشيفت بتاعه يعدّي زي الحلاوة' },
  { title: 'قوم يا بطل 💪', body: 'الضيوف جايين جعانين والشاطر اللي عارف المنيو. دقيقة تدريب؟' },
  { title: 'صباح الشغل الحلو 🍽️', body: 'تدريب النهارده مستنيك… وكوته مستني يشوف مين أول واحد يخلّص 👀' },
  { title: 'نهارك أبيض 🤍', body: 'خلّي أول حاجة تعملها النهارده تكون حاجة تفيدك. 5 أسئلة وخلاص' },
  { title: 'يا صباح الأبطال 🏆', body: 'كاس الأقسام اتفتح النهارده… مين هيرفع قسمه؟' },
  { title: 'صحصح كده ☕', body: 'دماغك محتاجة فطار هي كمان 😂 أسئلة النهارده جاهزة' },
];

/** Night reminder for who hasn't trained yet. */
export const EVENING_LINES: { title: string; body: string }[] = [
  { title: 'لسه فاضل النهارده ⏰', body: `${DAILY_LENGTH_AR} قبل ما اليوم يخلص… 5 أسئلة وخلاص 💪` },
  { title: 'السلسلة مستنياك 🔥', body: `متضيعش يومك… تدريب النهارده ${DAILY_LENGTH_AR} بس 😉` },
  { title: 'قبل ما تنام 😴', body: 'خلّص الـ 5 أسئلة ونام وضميرك مرتاح 😂' },
  { title: 'اليوم قرّب يخلص 🌙', body: 'كوته لسه صاحي ومستنيك… متكسفهوش 😅' },
  { title: 'آخر فرصة النهارده 🚨', body: 'قسمك بيخسر نقط من غيرك! 3 دقايق وتلحق' },
  { title: 'يا ساهر 🌃', body: 'طالما صاحي يبقى تدرّب… 5 أسئلة وارجع للمسلسل 😂' },
];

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
