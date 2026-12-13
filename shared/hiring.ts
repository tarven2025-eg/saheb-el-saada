/**
 * Hiring: a job test for a candidate (not an employee yet) + a structured interview for HR.
 * The test uses general craft knowledge for the position he applies to (never this restaurant's own menu,
 * which a newcomer can't know yet). The interview gives HR fixed questions, what a good answer sounds like,
 * and a 1–5 score for each, so two interviewers judge the same way.
 */
import type { Question, SessionQuestion, SessionKeyEntry } from './exam';
import { shuffle } from './exam';
import { familyOfPosition } from './roles';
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

export interface InterviewQuestion { id: string; q: string; listen: string }

/** Asked to everyone. */
const GENERAL: InterviewQuestion[] = [
  { id: 'g1', q: 'عرّفنا بنفسك وبآخر مكان اشتغلت فيه — كنت بتعمل إيه بالظبط؟', listen: 'كلام واضح ومرتب، مهام محددة مش كلام عام، ونبرة محترمة عن الشغل القديم.' },
  { id: 'g2', q: 'سبت شغلك اللي فات ليه؟', listen: 'سبب منطقي ومن غير شتيمة في المكان أو المدير القديم.' },
  { id: 'g3', q: 'ليه عاوز تشتغل هنا بالذات؟', listen: 'يكون عارف حاجة عن المكان، ومهتم بالشغل نفسه مش بالفلوس بس.' },
  { id: 'g4', q: 'الشيفت عندنا ممكن يطوّل والجمعة والخميس زحمة — ده مناسبك؟ وبتيجي منين وبتاخد قد إيه في المواصلات؟', listen: 'التزام حقيقي بالمواعيد، ومواصلات معقولة متخليهوش يتأخر.' },
  { id: 'g5', q: 'احكيلي عن مرة ضيف كان متضايق جدًا منك أو من المكان — عملت إيه؟', listen: 'هدوء، سمع الضيف، اعتذر، وبلّغ المسؤول لما احتاج — مش ردّ على الضيف ولا خناق.' },
  { id: 'g6', q: 'زميلك غلط غلطة قدام الضيف — تعمل إيه؟', listen: 'يساعد من غير ما يحرج زميله قدام الضيف، ويتكلم بعدين.' },
  { id: 'g7', q: 'لو المدير اداك ملاحظة على شغلك قدام الناس، هتتصرف إزاي؟', listen: 'يقبل الملاحظة ويتعلم منها، حتى لو هيتكلم بعدين بهدوء.' },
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

/** The interview for a position: the general questions + his section's questions. */
export function interviewFor(positionId: string): InterviewQuestion[] {
  const fam = familyOfPosition(positionId);
  const sec = fam === 'management' || positionId === 'supervisor' || positionId === 'captain' ? 'management' : focusGroup(positionId);
  const own = BY_SECTION[sec] ?? [];
  // captains and supervisors get floor questions plus the leadership ones
  const floorToo = sec === 'management' && (positionId === 'captain' || positionId === 'supervisor') ? BY_SECTION.floor ?? [] : [];
  return [...GENERAL, ...floorToo, ...own];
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
