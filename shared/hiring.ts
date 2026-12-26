/**
 * Hiring: a job test for a candidate (not an employee yet) + a structured interview for HR.
 * The test uses general craft knowledge for the position he applies to (never this restaurant's own menu,
 * which a newcomer can't know yet). The interview gives HR fixed questions, what a good answer sounds like,
 * and a 1–5 score for each, so two interviewers judge the same way.
 */
import type { Question, SessionQuestion, SessionKeyEntry } from './exam';
import { shuffle, COMPETENCIES } from './exam';
import { familyOfPosition, basePos } from './roles';
import { focusGroup, sectionCompetencies, type FocusGroup } from './positionFocus';

export const CANDIDATE_QUESTIONS = 15;
export const CANDIDATE_SECONDS = 20;
/** Extra seconds allowed for network delay before an answer counts as late. */
export const CANDIDATE_GRACE_SECONDS = 3;
/** The test link works for this many days. */
export const CANDIDATE_LINK_DAYS = 7;
export const CANDIDATE_PASS_PCT = 60;

export type CandidateStatus = 'new' | 'testing' | 'tested' | 'interviewed' | 'accepted' | 'rejected' | 'hold';
export const CANDIDATE_STATUS_AR: Record<CandidateStatus, string> = {
  new: 'لسه ما امتحنش', testing: 'بيمتحن دلوقتي', tested: 'امتحن', interviewed: 'اتعمله إنترفيو', accepted: 'اتقبل', rejected: 'اترفض', hold: 'مؤجل',
};
export const DECISIONS = ['accepted', 'rejected', 'hold'] as const;
export type Decision = (typeof DECISIONS)[number];

/** Questions a newcomer can fairly be asked: general craft knowledge only (no menu, no this-restaurant job duties). */
export function candidatePool(bank: Question[], positionId: string): Question[] {
  const fam = familyOfPosition(positionId);
  const only = sectionCompetencies(positionId);
  return bank.filter((q) =>
    q.type === 'mcq' && (q.choices?.length ?? 0) >= 2 && typeof q.correct === 'number'
    && q.competency !== 'menu' && q.competency !== 'role' && !(q as Question & { menuItemId?: string }).menuItemId
    && (q.roles.includes('all') || q.roles.includes(fam))
    && (!q.positions?.length || q.positions.includes(positionId))
    && (!only || only.includes(q.competency) || q.source === 'scenario')
    && !q.topic?.startsWith('steward_'));
}

/** Picks the test: spread across his section's competencies, easier questions first. */
export function pickCandidateTest(bank: Question[], positionId: string, rand: () => number, n = CANDIDATE_QUESTIONS): { questions: SessionQuestion[]; key: SessionKeyEntry[] } {
  const pool = shuffle(candidatePool(bank, positionId), rand);
  const byComp = new Map<string, Question[]>();
  for (const q of pool) byComp.set(q.competency, [...(byComp.get(q.competency) ?? []), q]);
  const picked: Question[] = [];
  // round-robin over competencies so one topic doesn't fill the test
  while (picked.length < n && [...byComp.values()].some((l) => l.length)) {
    for (const l of byComp.values()) { const q = l.shift(); if (q && picked.length < n) picked.push(q); }
  }
  picked.sort((a, b) => a.difficulty - b.difficulty);
  const questions: SessionQuestion[] = [];
  const key: SessionKeyEntry[] = [];
  for (const q of picked) {
    const choiceOrder = shuffle(q.choices!.map((_, i) => i), rand);
    questions.push({ qid: q.id, type: q.type, prompt: q.prompt, imageUrl: null, choices: choiceOrder.map((i) => q.choices![i]), competency: q.competency, difficulty: q.difficulty });
    key.push({ qid: q.id, correct: q.correct, choiceOrder, type: q.type, explanation: q.explanation, reference: q.reference });
  }
  return { questions, key };
}

/* ───────────── Interview ───────────── */

/** listen = what a 5 sounds like; low = what a 1 sounds like; flag = a red flag to note. */
export interface InterviewQuestion { id: string; q: string; listen: string; low?: string; flag?: string }

/** When an answer stays general, ask these until you hear a real story (what happened, what HE did, the result). */
export const INTERVIEW_PROBES = ['ده حصل إمتى وفين؟', 'إنت بالظبط عملت إيه؟', 'النتيجة كانت إيه؟', 'لو رجع بيك الوقت هتعمل إيه مختلف؟'];

/** Asked to everyone. */
const GENERAL: InterviewQuestion[] = [
  { id: 'g1', q: 'عرّفنا بنفسك وبآخر مكان اشتغلت فيه — كنت بتعمل إيه بالظبط؟', listen: 'كلام واضح ومرتب، مهام محددة مش كلام عام، ونبرة محترمة عن الشغل القديم.' },
  { id: 'g2', q: 'سبت شغلك اللي فات ليه؟', listen: 'سبب منطقي ومن غير شتيمة في المكان أو المدير القديم.', flag: 'يشتم المكان القديم أو المدير — غالبًا هيعمل كده هنا.' },
  { id: 'g3', q: 'ليه عاوز تشتغل هنا بالذات؟', listen: 'يكون عارف حاجة عن المكان، ومهتم بالشغل نفسه مش بالفلوس بس.' },
  { id: 'g4', q: 'الشيفت عندنا ممكن يطوّل والجمعة والخميس زحمة — ده مناسبك؟ وبتيجي منين وبتاخد قد إيه في المواصلات؟', listen: 'التزام حقيقي بالمواعيد، ومواصلات معقولة متخليهوش يتأخر.' },
  { id: 'g5', q: 'احكيلي عن مرة ضيف كان متضايق جدًا منك أو من المكان — عملت إيه؟', listen: 'هدوء، سمع الضيف، اعتذر، وبلّغ المسؤول لما احتاج — مش ردّ على الضيف ولا خناق.', low: 'مفيش موقف حقيقي، أو «الضيف كان غلطان».', flag: 'ردّ على الضيف أو اتخانق معاه.' },
  { id: 'g6', q: 'زميلك غلط غلطة قدام الضيف — تعمل إيه؟', listen: 'يساعد من غير ما يحرج زميله قدام الضيف، ويتكلم بعدين.' },
  { id: 'g7', q: 'لو المدير اداك ملاحظة على شغلك قدام الناس، هتتصرف إزاي؟', listen: 'يقبل الملاحظة ويتعلم منها، حتى لو هيتكلم بعدين بهدوء.', flag: 'يقول إنه هيرد على المدير قدام الناس.' },
  { id: 'g8', q: 'إيه أكتر حاجة بتعرف تعملها كويس في شغلك؟ وإيه حاجة محتاج تتعلمها؟', listen: 'يعرف نفسه بصدق — اللي بيقول «معنديش عيوب» إشارة مش كويسة.' },
  { id: 'g9', q: 'النضافة الشخصية واللبس في شغلنا مهمين جدًا — إيه اللي بتعمله قبل ما تبدأ الشيفت؟', listen: 'ضوافر، شعر، يونيفورم نضيف، غسيل إيد — تفاصيل حقيقية مش كلام عام.' },
  { id: 'g10', q: 'متوقع مرتب قد إيه؟ وتقدر تبدأ إمتى؟', listen: 'رقم واقعي ووقت بداية واضح.' },
];

/** Asked by section (what he applies to). */
const BY_SECTION: Partial<Record<FocusGroup | 'management', InterviewQuestion[]>> = {
  floor: [
    { id: 'f1', q: 'ضيف قعد على الترابيزة — قولي خطوات الخدمة من أول ما يقعد لحد ما يمشي.', listen: 'ترحيب في أول دقيقة، منيو، مشروبات، أخذ الأوردر وتكراره، متابعة، رفع، حساب، توديع.' },
    { id: 'f2', q: 'الضيف سألك «إيه أحلى حاجة عندكم؟» — هترد إزاي؟', listen: 'يسأل الضيف عن ذوقه الأول، ويقترح صنفين بوصف يفتح النفس — مش «كله حلو».' },
    { id: 'f3', q: 'الأكل اتأخر على ترابيزة والضيف بدأ يتضايق — تعمل إيه؟', listen: 'يعترف ويعتذر، يسأل المطبخ عن الوقت الحقيقي، يطمّن الضيف، ويبلّغ المشرف لو محتاج.' },
    { id: 'f4', q: 'ضيف قالك عنده حساسية من حاجة — تعمل إيه؟', listen: 'يتأكد من المكونات من الشيف ومايخمنش، ويبلّغ المطبخ بوضوح.' },
    { id: 'f5', q: 'عندك 5 ترابيزات في نفس الوقت والصالة زحمة — بترتب شغلك إزاي؟', listen: 'أولويات واضحة، بيجمع المشاوير، بيطلب مساعدة بدري.' },
  ],
  cashier: [
    { id: 'c1', q: 'اشتغلت على أي نظام POS قبل كده؟ بتعمل إيه لو الضيف عاوز يقسم الحساب؟', listen: 'خبرة عملية بالنظام وتقسيم الحساب من غير لخبطة.' },
    { id: 'c2', q: 'آخر اليوم الدرج ناقص 100 جنيه — تعمل إيه؟', listen: 'يبلّغ فورًا ويراجع الإيصالات — عمره ما يكمّل من جيبه أو يخبي.' },
    { id: 'c3', q: 'ضيف بيقول الحساب غلط وصوته عالي — هتتعامل إزاي؟', listen: 'هدوء، يراجع البنود قدامه واحدة واحدة، ويبلّغ المشرف لو فيه خصم.' },
    { id: 'c4', q: 'إيه اللي بتعمله لما يجيلك فلوس شاكك إنها مزوّرة؟', listen: 'يتعامل بأدب ومن غير اتهام، ويبلّغ المسؤول.' },
  ],
  bar: [
    { id: 'b1', q: 'قولي إزاي بتجهّز البار قبل الشيفت.', listen: 'تلج، فواكه وتزيين، كاسات نضيفة، أدوات، مخزون — ترتيب واضح.' },
    { id: 'b2', q: 'وصفلي إزاي بتعمل موهيتو أو أي مشروب مشهور بتعرفه.', listen: 'مقادير وخطوات مظبوطة، مش تخمين.' },
    { id: 'b3', q: 'جالك 10 أوردرات مشروبات مرة واحدة — بتبدأ بإيه؟', listen: 'يجمع المتشابه، يبدأ بالأسرع أو اللي بيسيح، ويحافظ على الجودة.' },
    { id: 'b4', q: 'إزاي بتحافظ على نضافة البار والكاسات وانت شغال زحمة؟', listen: '«نضّف وانت ماشي»، فوط منفصلة، مغرفة للتلج.' },
  ],
  barista: [
    { id: 'ba1', q: 'إيه الفرق بين الكابتشينو واللاتيه والفلات وايت؟', listen: 'الفرق في نسبة اللبن والفوم بشكل صحيح.' },
    { id: 'ba2', q: 'الإسبريسو بيطلع مر أو سريع جدًا — السبب إيه وبتظبطه إزاي؟', listen: 'الطحنة والكمية والضغط ووقت الاستخلاص.' },
    { id: 'ba3', q: 'بتنضّف ماكينة القهوة إمتى وإزاي؟', listen: 'تنضيف الرأس والبخار بعد كل استخدام، وتنضيف كامل آخر اليوم.' },
    { id: 'ba4', q: 'بتعرف تعمل لاتيه آرت؟ إيه أكتر شكل بتعرفه؟', listen: 'لو بيعرف ميزة — مش شرط في الأول.' },
  ],
  kitchen: [
    { id: 'k1', q: 'اشتغلت في أنهي سيكشن قبل كده؟ وإيه أكتر حاجة بتعرف تعملها؟', listen: 'خبرة محددة وأصناف حقيقية.' },
    { id: 'k2', q: 'إزاي بتخزن اللحمة النيّة والخضار في التلاجة؟', listen: 'النيّ تحت والجاهز فوق، تغطية، تاريخ، FIFO.' },
    { id: 'k3', q: 'الأوردرات كترت مرة واحدة — بتنظم نفسك إزاي؟', listen: 'ميز أون بلاس جاهز، أولويات، تواصل مع الشيف والباص.' },
    { id: 'k4', q: 'إيه درجات الحرارة المهمة في المطبخ اللي لازم تعرفها؟', listen: 'التلاجة تحت 5، الفريزر تحت -18، الطبخ الكامل للفراخ.' },
  ],
  pastry: [
    { id: 'p1', q: 'بتعرف تعمل أنهي أنواع فطير أو حلويات؟', listen: 'أصناف حقيقية وطريقة شغل واضحة.' },
    { id: 'p2', q: 'العجينة باظت أو مش مظبوطة — بتعرف السبب منين؟', listen: 'خبرة بالمقادير والحرارة والتخمير.' },
    { id: 'p3', q: 'إزاي بتحافظ إن الطلب يطلع بنفس الشكل والطعم كل مرة؟', listen: 'وزن ثابت ومقادير ثابتة وستاندرد.' },
  ],
  steward: [
    { id: 's1', q: 'إزاي بتغسل الأطباق بالترتيب الصح؟', listen: 'تشيل البواقي، غسيل بالصابون، شطف، تعقيم، تنشيف في الهوا.' },
    { id: 's2', q: 'ينفع تخلط الكلور مع منظف تاني؟ ليه؟', listen: 'لأ — بيطلّع غاز خطير.' },
    { id: 's3', q: 'لقيت كاس مشروخ أو طبق مكسور — تعمل إيه؟', listen: 'يشيله من الخدمة ويبلّغ.' },
    { id: 's4', q: 'تحب تشتغل ستيوارد صالة ولا مطبخ ولا بار؟ وليه؟', listen: 'اختيار واضح يساعدنا نحطه في المكان الصح.' },
  ],
  support: [
    { id: 'u1', q: 'إيه أهم حاجة في شغلك اللي فات كانت بتتراجع كل يوم؟', listen: 'دقة وتنظيم.' },
    { id: 'u2', q: 'لقيت حاجة غلط أو ناقصة في الاستلام — تعمل إيه؟', listen: 'يسجّل ويبلّغ فورًا ومايوقّعش على حاجة ناقصة.' },
  ],
  management: [
    { id: 'm1', q: 'فريقك فيه حد بيتأخر كتير — بتتعامل معاه إزاي؟', listen: 'كلام مباشر، توثيق، إنذار حسب اللايحة، ومتابعة — مش تجاهل ومش فضيحة.' },
    { id: 'm2', q: 'إزاي بتقسّم الشغل على الفريق في يوم زحمة؟', listen: 'تخطيط قبل الشيفت، توزيع سكاشن، بريفينج.' },
    { id: 'm3', q: 'إيه الأرقام اللي بتتابعها عشان تعرف إن الشيفت ماشي كويس؟', listen: 'وقت التقديم، الشكاوى، المبيعات، الحضور.' },
    { id: 'm4', q: 'احكيلي عن موظف درّبته واتحسّن — عملت معاه إيه؟', listen: 'خطوات تدريب حقيقية ومتابعة.' },
  ],
};

/**
 * Asked only for one position, on top of the general + section questions. Mostly «احكيلي عن مرة…» (what he
 * really did before) plus one situation from that job. Each has: what a 5 sounds like (listen), what a 1 sounds
 * like (low) and a red flag. Anchored scores like these make two interviewers agree and predict the work better
 * (structured interviews: McDaniel et al. 1994; US OPM guidance on structured interviews).
 */
const BY_POSITION: Record<string, InterviewQuestion[]> = {
  waiter: [
    { id: 'wt1', q: 'احكيلي عن مرة خلّيت ضيف مبسوط زيادة عن العادي — عملت إيه بالظبط؟', listen: 'موقف حقيقي بتفاصيل: لاحظ حاجة الضيف مقالهاش وعملها، والضيف رجع أو شكر.', low: 'مش فاكر ولا مرة، أو «بعمل شغلي عادي».', flag: 'مايفتكرش غير مرات «عمل اللي مطلوب» بس.' },
    { id: 'wt2', q: 'الضيف طلب حاجة مش في المنيو أو تعديل على صنف — بتعمل إيه؟', listen: 'يقول «هسأل المطبخ» ومايوعدش بحاجة قبل ما يتأكد، ويرجع للضيف بسرعة بالرد.', low: 'يقول «لأ مينفعش» على طول أو يوعد من غير ما يسأل.', flag: 'يوعد الضيف ويحط المطبخ قدام الأمر الواقع.' },
    { id: 'wt3', q: 'بتعمل إيه علشان الضيف يطلب حلو أو مشروب زيادة من غير ما يحس إنك بتزنّ؟', listen: 'اقتراح محدد في الوقت الصح (بعد الأكل مثلاً) بوصف يفتح النفس، ويقبل «لأ» بابتسامة.', low: '«بسأله عاوز حاجة تانية؟» وخلاص.', flag: 'يضغط على الضيف أو يقول إنه «بيلبّس» الضيف أصناف.' },
  ],
  food_runner: [
    { id: 'fr1', q: 'طلع طبق من المطبخ وانت شايف فيه حاجة غلط (ناقص أو شكله وحش) — تعمل إيه؟', listen: 'يوقّفه ويرجّعه للشيف فورًا بهدوء — الطبق الغلط مايطلعش للضيف.', low: 'يطلّعه ويقول «مش شغلي».', flag: 'يصلّح الطبق بإيده من غير ما يقول للشيف.' },
    { id: 'fr2', q: 'إزاي بتعرف الطبق ده لأنهي ترابيزة ولأنهي كرسي من غير ما تسأل الضيوف؟', listen: 'رقم الترابيزة ورقم الكرسي على الشيك، ويحط الطبق قدام صاحبه من غير «مين طالب ده؟».', low: 'يسأل الترابيزة كلها «مين الفراخ؟».' },
  ],
  host: [
    { id: 'hs1', q: 'المكان مليان وفيه عيلة داخلة ومفيش ترابيزة — بتقولهم إيه؟', listen: 'ترحيب فوري، وقت انتظار صادق مش «دقيقتين» وخلاص، اسم ورقم موبايل، ومكان يستنوا فيه.', low: 'يقول «مفيش مكان» من غير بديل.', flag: 'يدّي وقت انتظار أقل من الحقيقي علشان يمشّي الموقف.' },
    { id: 'hs2', q: 'إزاي بتوزّع الضيوف على السكاشن علشان ويتر واحد ميتزحمش؟', listen: 'بالدور على السكاشن، وبيبص مين عنده ترابيزات لسه قاعدة، وبيكلم الكابتن.', low: 'يقعّد الناس في أقرب ترابيزة فاضية.' },
  ],
  busser: [
    { id: 'bs1', q: 'الضيف لسه بياكل وطبقه فيه أكل — ترفعه إمتى؟', listen: 'يستنى لما الكل يخلّص أو الضيف يشاور/يحط الشوكة والسكينة جنب بعض، ويستأذن.', low: 'يشيل الطبق وهو لسه بياكل.' },
    { id: 'bs2', q: 'الترابيزة اتفضت والصالة زحمة — بتجهّزها إزاي وفي قد إيه؟', listen: 'ترتيب ثابت: رفع، مسح بفوطة نضيفة ومطهر، فرش، تأكد من الملح والمناديل — بسرعة ومن غير دوشة.', low: 'مسح بنفس الفوطة اللي مسح بيها كل حاجة.' },
    { id: 'bs3', q: 'كوباية اتكسرت جنب ضيوف قاعدين — بتعمل إيه بالترتيب؟', listen: 'يقف عند المكان ويبعّد الناس، حد يجيب مكنسة وجاروف، ميلمّش بإيده، يرمي الأكل المكشوف اللي جنبها، ويبلّغ المشرف.', low: 'يلمّه بإيده بسرعة أو يسيب المكان يجيب مكنسة.' },
    { id: 'bs4', q: 'ضيف وقّفك وطلب منك صنف زيادة — بتعمل إيه؟', listen: 'يرد بذوق ويبلّغ الكابتن في ساعتها، وميطلبش من المطبخ بنفسه.', low: '«مش شغلي» أو يطلبه من ورا الكابتن.' },
    { id: 'bs5', q: 'رفعت أطباق مستعملة وعاوز ترصّ ترابيزة نضيفة — إيه اللي بينهم؟', listen: 'غسل إيد بمية وصابون، وفوطة ترابيزات نضيفة مش فوطة الأرض.', low: 'يمسح إيده في المريلة ويكمّل.' },
  ],
  captain: [
    { id: 'cp1', q: 'احكيلي عن شيفت باظ (زحمة، حد غاب، شكاوى) — عملت إيه علشان ترجّعه؟', listen: 'خطوات محددة: وزّع تاني، نزل يشتغل بنفسه، كلّم الضيوف المتضايقين، وبعدها راجع مع الفريق.', low: 'يلوم الفريق أو المطبخ بس.', flag: 'مايعترفش بأي حاجة كان ممكن يعملها أحسن.' },
    { id: 'cp2', q: 'ويتر في فريقك بيتعامل بقلة ذوق مع زمايله — بتعمل إيه؟', listen: 'يكلمه على جنب بسرعة، يوضح المتوقع، ويتابع، ولو اتكرر يصعّد حسب اللايحة.', low: 'يسيبه «علشان شغال كويس».', flag: 'يفضحه قدام الناس.' },
  ],
  supervisor: [
    { id: 'sv1', q: 'احكيلي عن مرة اكتشفت غلطة قبل ما توصل للضيف أو المدير — إزاي اكتشفتها؟', listen: 'متابعة بعينه وبالأرقام (حضور، وقت تقديم، تشيك ليست) — مش صدفة.', low: 'مش فاكر، أو «المدير هو اللي بيكتشف».' },
    { id: 'sv2', q: 'موظف بيطلب منك تعدّي تأخيره من غير ما تسجّله «علشان خاطره» — تعمل إيه؟', listen: 'يسجّل الحقيقة بأدب ويشرح له إن ده عدل للكل، ويشوف لو عنده ظرف حقيقي يبلّغ المدير.', low: 'يعدّيها.', flag: 'يقول «بعدّيها للناس اللي بحبهم».' },
  ],
  cashier: [
    { id: 'cs1', q: 'احكيلي عن مرة الفلوس أو الحساب ماكانش مظبوط آخر الشيفت — حصل إيه وعملت إيه؟', listen: 'بلّغ فورًا، راجع الإيصالات خطوة خطوة، وعرف السبب وغيّر طريقته علشان ماتتكررش.', low: 'يقول عمرها ما حصلت خالص (نادر يكون صح).', flag: 'كمّل الناقص من جيبه أو سكت.' },
    { id: 'cs2', q: 'زميلك طلب منك تعمل خصم لصاحبه من غير إذن المدير — تعمل إيه؟', listen: 'يرفض بأدب ويقول إن الخصم بإذن المسؤول بس.', low: 'يعمله «مرة واحدة».', flag: 'يشوف إن ده عادي.' },
  ],
  bartender: [
    { id: 'bt1', q: 'احكيلي عن مرة ضيف رجّع مشروب وقال طعمه وحش — عملت إيه؟', listen: 'اعتذر، سأل إيه اللي مش عاجبه، عمل غيره بسرعة، وراجع المقادير.', low: 'دافع عن المشروب وقال للضيف إنه كده.' },
    { id: 'bt2', q: 'إزاي بتحافظ إن نفس المشروب يطلع بنفس الطعم كل مرة؟', listen: 'جيجر/مقياس، ريسبي مكتوبة، نفس الكاس ونفس التلج.', low: '«بالعين» أو «على حسب».' },
  ],
  bar_back: [
    { id: 'bb1', q: 'البارتندر مضغوط — إيه الحاجات اللي بتعملها من غير ما يطلب؟', listen: 'تلج، كاسات نضيفة، فاكهة متقطعة، يشيل الفاضي — بيشوف الناقص قبل ما يخلص.', low: 'يستنى لحد ما حد يقوله.' },
  ],
  head_bartender: [
    { id: 'hb1', q: 'إزاي بتعرف إن مخزون البار ناقص أو فيه هدر؟', listen: 'جرد ثابت، مقارنة المبيعات بالمستهلك، وتسجيل الهالك.', low: 'لما الحاجة تخلص.' },
    { id: 'hb2', q: 'احكيلي عن بارتندر دربته — بدأ إزاي وبقى إزاي؟', listen: 'خطوات تدريب واضحة ومتابعة ونتيجة.', low: 'كلام عام.' },
  ],
  barista: [
    { id: 'br1', q: 'جالك 6 أوردرات قهوة مختلفة مرة واحدة — بترتبهم إزاي من غير ما الجودة تقع؟', listen: 'يجمّع اللبن المتشابه، يطحن بالترتيب، ومايسيبش الإسبريسو مستني.', low: 'واحد واحد بالدور من غير تخطيط.', flag: 'يقول إنه بيعمل الإسبريسو بدري ويسيبه.' },
    { id: 'br2', q: 'احكيلي عن ضيف ليه طلب خاص جدًا في القهوة — اتعاملت معاه إزاي؟', listen: 'سمع وكرر الطلب وعمله مظبوط وافتكره المرة الجاية.', low: 'اتضايق أو عمله زي ما هو.' },
  ],
  head_barista: [
    { id: 'hba1', q: 'إزاي بتظبط الطحنة أول اليوم ولما البن يتغير؟', listen: 'يجرب شوت، يقيس الوقت والوزن، ويعدّل خطوة صغيرة كل مرة.', low: 'مابيغيرهاش.' },
  ],
  bar_manager: [
    { id: 'bm1', q: 'إزاي بتحسب تكلفة المشروب وبتعرف إن البار بيكسب؟', listen: 'تكلفة كل مكون بالريسبي، نسبة التكلفة من السعر، وجرد يكشف الهدر.', low: 'مابيحسبهاش.' },
  ],
  executive_chef: [
    { id: 'ec1', q: 'إزاي بتحسب تكلفة الطبق وبتقرر سعره؟', listen: 'ريسبي بالجرام، تكلفة كل مكون، نسبة تكلفة مستهدفة، ومراجعة لما الأسعار تتغير.', low: 'بالتقريب.' },
    { id: 'ec2', q: 'احكيلي عن مرة غيرت حاجة في المطبخ وقللت الشكاوى أو الهدر — عملت إيه؟', listen: 'مشكلة محددة، تغيير واضح، ونتيجة اتقاست.', low: 'كلام عام.' },
  ],
  kitchen_manager: [
    { id: 'km1', q: 'إزاي بتعمل جدول الشيفتات في المطبخ علشان الزحمة تتغطى من غير زيادة في المرتبات؟', listen: 'بيبص على مبيعات الأيام والساعات، وبيحط أقوى ناس في الذروة.', low: 'نفس الجدول كل أسبوع.' },
  ],
  kitchen: [
    { id: 'kt1', q: 'احكيلي عن مرة شيف أو زميل انتقد شغلك — عملت إيه بعدها؟', listen: 'سمع، صلّح، وسأل لو مش فاهم — مش زعل.', low: 'اتخانق أو ساب الشغل.', flag: 'كل الحكاية «هو اللي غلطان».' },
    { id: 'kt2', q: 'لقيت حاجة في التلاجة ريحتها مش مظبوطة ومفيش تاريخ — تعملها؟', listen: 'لأ — يشيلها ويبلّغ الشيف. «لو شاكك ارميها».', low: 'يدوقها ويقرر.', flag: 'يقول «بنطبخها كويس وخلاص».' },
  ],
  commis_chef: [
    { id: 'cc1', q: 'قولي ترتيب الميز أون بلاس بتاعك قبل الشيفت.', listen: 'قايمة محددة: تقطيع، صوصات، تتبيل، كميات حسب التوقعات، أدوات جاهزة.', low: 'مش عارف يرتب.' },
    { id: 'cc2', q: 'احكيلي عن حاجة اتعلمتها في المطبخ بسرعة — اتعلمتها إزاي؟', listen: 'بيسأل، بيكتب، بيجرب، وبيتعلم من الغلط.', low: 'كلام عام.' },
  ],
  chef_de_partie: [
    { id: 'cd1', q: 'السيكشن بتاعك اتأخر في الزحمة وفيه طلبات واقفة — بتعمل إيه؟', listen: 'يقول للشيف/الباص الوقت الحقيقي، يرتب حسب الترابيزة، ويطلب مساعدة بدري.', low: 'يسكت ويكمل.', flag: 'يقلل الجودة علشان يلحق من غير ما يقول.' },
    { id: 'cd2', q: 'إزاي بتتأكد إن الطبق طلع بنفس الوزن والشكل كل مرة؟', listen: 'ميزان، صورة الطبق، ستاندرد مكتوب.', low: '«بالخبرة».' },
  ],
  sous_chef: [
    { id: 'sc1', q: 'إزاي بتقلل الهدر في المطبخ؟', listen: 'FIFO، طلبيات على قد البيع، استخدام البواقي صح، وتسجيل الهالك.', low: 'مايعرفش.' },
    { id: 'sc2', q: 'احكيلي عن مرة الشيف غاب وانت مسكت المطبخ — مشيت إزاي؟', listen: 'توزيع، متابعة الوقت والجودة، وحل مشاكل من غير ما يوقف الشغل.', low: 'ما مسكش قبل كده (مش عيب بس سجّلها).' },
  ],
  pastry_chef: [
    { id: 'pc1', q: 'إزاي بتحسب وتظبط وصفة لو هتعملها ضعف الكمية؟', listen: 'يضرب كل المقادير بنفس النسبة ويوزن بالجرام، وعارف إن الخبز/التخمير ممكن يحتاج تعديل.', low: 'بالكوباية والعين.' },
  ],
  feteer_maker: [
    { id: 'ft1', q: 'إزاي بتعرف إن العجينة جاهزة للفرد؟ وبتعمل إيه لو اتقطعت وانت بتفردها؟', listen: 'مرونة ونعومة وراحة كفاية، ولو اتقطعت يسيبها ترتاح أو يعدّل المية/الزبدة.', low: 'مايعرفش السبب.' },
    { id: 'ft2', q: 'الفرن زحمة وعندك 5 فطاير — بتظبط وقت كل واحدة إزاي؟', listen: 'ترتيب حسب الطلب والحشوة، ومتابعة اللون والقاع، ويبلّغ الويتر بالوقت.', low: 'بيدخلهم كلهم مرة واحدة.' },
  ],
  shisha: [
    { id: 'sh1', q: 'إزاي بتجهز حجر الشيشة والفحم عشان يفضل ماشي كويس من غير ما يتحرق؟', listen: 'تعبئة على قد الحجر، تهوية صح، فحم مولّع كويس ومتوزع، وبيقلّب ويغيّر الفحم في وقته.', low: 'مايعرفش يظبط الحرارة.' },
    { id: 'sh2', q: 'زبون اشتكى إن الشيشة طعمها محروق — بتعمل إيه؟', listen: 'يعتذر، يغيّر الحجر أو يظبط الفحم فورًا، ويتأكد من النضافة والخرطوم.', low: 'يقوله هي كده.' },
    { id: 'sh3', q: 'بتنضف الشيشة والخراطيم إزاي وكل قد إيه؟', listen: 'تنضيف بعد كل استخدام، تغيير المية، خرطوم/مبسم نضيف لكل زبون، وأمان الفحم.', low: 'لما تبان وسخة.' },
  ],
  steward: [
    { id: 'st1', q: 'احكيلي عن يوم كانت الأطباق متكومة والمطبخ بيستعجلك — رتبت نفسك إزاي؟', listen: 'بيبدأ بالناقص في الخدمة (كاسات/أطباق التقديم)، بيفرز، وبيطلب مساعدة.', low: 'بالدور على الكومة.' },
  ],
  chief_steward: [
    { id: 'cs3', q: 'إزاي بتتأكد إن النضافة اتعملت صح من غير ما تقف على كل واحد؟', listen: 'تشيك ليست، توزيع واضح، ومرور في أوقات ثابتة.', low: 'بيثق وخلاص.' },
  ],
  housekeeping: [
    { id: 'hk1', q: 'الحمام لازم يتراجع كل قد إيه في يوم زحمة؟ وبتعمل إيه لو لقيته وحش بين المرور والتاني؟', listen: 'وقت ثابت مع تسجيل، ويصلحه فورًا ويبلّغ لو فيه عطل.', low: 'لما حد يشتكي.' },
  ],
  control: [
    { id: 'ct1', q: 'لقيت أوردر خارج من المطبخ مش متسجل على السيستم — تعمل إيه؟', listen: 'يوقفه بهدوء، يتأكد من الويتر، ويتسجل قبل ما يطلع، ويبلّغ لو اتكرر.', low: 'يعدّيه.' },
  ],
  storekeeper: [
    { id: 'sk1', q: 'إزاي بترتب المخزن علشان القديم يطلع الأول؟', listen: 'FIFO/FEFO، تواريخ ظاهرة، الجديد ورا.', low: 'مايعرفش يرتب.' },
    { id: 'sk2', q: 'المورد جاب بضاعة أقل من الفاتورة وقالك «وقّع وهنكمّلها بكرة» — تعمل إيه؟', listen: 'مايوقعش غير على اللي استلمه فعلاً، ويكتب الفرق، ويبلّغ.', low: 'يوقّع.', flag: 'يوقّع «علشان المورد صاحبه».' },
  ],
  purchasing_officer: [
    { id: 'po1', q: 'إزاي بتختار بين موردين بسعرين مختلفين؟', listen: 'الجودة، الثبات، المواعيد، شروط الدفع — مش السعر بس — وعروض مكتوبة.', low: 'الأرخص وخلاص.' },
  ],
  food_safety_officer: [
    { id: 'fs1', q: 'لقيت الشيف بيدوق بالمعلقة ويرجعها في الحلة — هتكلمه إزاي؟', listen: 'يوقف الغلط فورًا بأدب، يشرح ليه، ويسجّله ويتابع.', low: 'يسكت علشان ده الشيف.' },
  ],
  security: [
    { id: 'sc3', q: 'ضيف متعصب وبيعلّي صوته قدام الباب — بتتعامل إزاي؟', listen: 'هدوء، مسافة، كلام بصوت واطي، ويبلّغ المدير — من غير إيد.', low: 'يزعق أو يزق.', flag: 'يبدأ بالقوة.' },
  ],
};

/** The interview for a position: general + his section's questions + questions for that exact job. */
export function interviewFor(positionId: string): InterviewQuestion[] {
  const fam = familyOfPosition(positionId);
  const sec = fam === 'management' || positionId === 'supervisor' || positionId === 'captain' ? 'management' : focusGroup(positionId);
  const own = BY_SECTION[sec] ?? [];
  // captains and supervisors get floor questions plus the leadership ones
  const floorToo = sec === 'management' && (positionId === 'captain' || positionId === 'supervisor') ? BY_SECTION.floor ?? [] : [];
  const mine = BY_POSITION[basePos(positionId) ?? positionId] ?? [];
  const seen = new Set<string>();
  return [...GENERAL, ...floorToo, ...own, ...mine].filter((q) => !seen.has(q.id) && !!seen.add(q.id));
}

/** Only the questions written for this exact job (shown first in the add form so HR sees what is coming). */
export function positionInterview(positionId: string): InterviewQuestion[] {
  return BY_POSITION[basePos(positionId) ?? positionId] ?? [];
}

/** The topics his job test covers (Arabic labels), for the add form. */
export function candidateTestTopics(positionId: string): string[] {
  const only = sectionCompetencies(positionId);
  const ids = (only ?? Object.keys(COMPETENCIES)).filter((c) => c !== 'menu' && c !== 'role' && (only || c !== 'leadership' || positionId === 'captain' || positionId === 'supervisor'));
  return ids.map((c) => COMPETENCIES[c] ?? c);
}

export const SCORE_AR: Record<number, string> = { 1: 'ضعيف', 2: 'أقل من المطلوب', 3: 'مقبول', 4: 'كويس', 5: 'ممتاز' };

/** Interview percent from 1–5 scores (unanswered questions don't count). */
export function interviewPercent(scores: Record<string, number>): number | null {
  const v = Object.values(scores).filter((x) => x >= 1 && x <= 5);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / (v.length * 5)) * 100) : null;
}

/** Overall: test 40% + interview 60% (whatever exists). */
export function overallPercent(testPct: number | null, interviewPct: number | null): number | null {
  if (testPct == null && interviewPct == null) return null;
  if (testPct == null) return interviewPct;
  if (interviewPct == null) return testPct;
  return Math.round(testPct * 0.4 + interviewPct * 0.6);
}
