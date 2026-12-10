/**
 * Weekly floor challenge ("تحدي الصالة"): one practical task a week, picked from his weakest skill.
 * He taps "عملته"; his supervisor confirms only if he saw it on the floor. A confirmed challenge is
 * evidence that the skill is applied (the "بيطبّق" rung), next to the formal practical ratings.
 */
export interface FloorChallenge { id: string; skill: string; textAr: string; howAr: string }

export const FLOOR_CHALLENGES: FloorChallenge[] = [
  { id: 'fc_repeat', skill: 'service', textAr: 'كرّر الطلب للضيف قبل ما تبعته، في كل ترابيزة لشيفت كامل', howAr: 'المشرف يسمعك في ترابيزتين على الأقل' },
  { id: 'fc_sequence', skill: 'service', textAr: 'امشِ بخطوات الخدمة بالترتيب في 5 ترابيزات من الترحيب لحد الحساب', howAr: 'المشرف يتابع ترابيزة كاملة معاك' },
  { id: 'fc_last', skill: 'guest_last', textAr: 'اتعامل مع ملاحظة أو شكوى ضيف بخطوات LAST: اسمع، اعتذر، حل، اشكر', howAr: 'المشرف يكون شاهد أو الضيف يأكد' },
  { id: 'fc_greet', skill: 'guest_last', textAr: 'رحّب بكل ترابيزة في أول دقيقتين من قعدتها لشيفت كامل', howAr: 'المشرف يتابع وقت الترحيب' },
  { id: 'fc_upsell', skill: 'sales', textAr: 'رشّح حلو أو مشروب إضافي على 10 ترابيزات في شيفت واحد', howAr: 'المشرف يشوف الطلبات الإضافية على الكاشير' },
  { id: 'fc_menu3', skill: 'menu', textAr: 'اشرح مكونات 3 أطباق للمشرف من غير ما تبص في المنيو', howAr: 'المشرف يختار الأطباق' },
  { id: 'fc_hygiene', skill: 'haccp', textAr: 'اعمل تشييك نظافة محطتك ودرجات الحرارة قبل الشيفت 3 أيام ورا بعض', howAr: 'المشرف يراجع المحطة والتسجيل' },
  { id: 'fc_drawer', skill: 'pos', textAr: 'اقفل الوردية والدرج مطابق من غير أي فرق 3 مرات', howAr: 'المشرف يراجع تقرير الإقفال' },
  { id: 'fc_mise', skill: 'operations', textAr: 'جهّز محطتك كاملة قبل الشيفت من غير ما حد يفكّرك 3 أيام', howAr: 'المشرف يشيّك قبل الفتح' },
  { id: 'fc_recipe', skill: 'kitchen', textAr: 'حضّر طبقين بالوصفة والجرامات المظبوطة والمشرف يراجع', howAr: 'الشيف أو المشرف يوزن ويتذوق' },
  { id: 'fc_drinks', skill: 'bar', textAr: 'حضّر 3 مشروبات بالمقادير المظبوطة والمشرف يتذوق', howAr: 'المشرف يراجع المقادير' },
  { id: 'fc_brief', skill: 'leadership', textAr: 'اعمل briefing 5 دقايق للفريق قبل الشيفت', howAr: 'المدير يحضر الـ briefing' },
  { id: 'fc_role', skill: 'role', textAr: 'نفّذ مهمة من وصفك الوظيفي المشرف يختارها ليك', howAr: 'المشرف يحدد المهمة ويتابعها' },
];

/** This week's challenge: from his weakest skill when there is one, else rotating through his section's skills. */
export function pickChallenge(skills: string[], weakest: string[], weekKey: string): FloorChallenge {
  const n = Number(weekKey.replace(/\D/g, '')) || 0;
  for (const s of weakest) {
    const opts = FLOOR_CHALLENGES.filter((c) => c.skill === s);
    if (opts.length) return opts[n % opts.length];
  }
  const pool = FLOOR_CHALLENGES.filter((c) => skills.includes(c.skill));
  const list = pool.length ? pool : FLOOR_CHALLENGES.filter((c) => c.skill === 'role');
  return list[n % list.length];
}
