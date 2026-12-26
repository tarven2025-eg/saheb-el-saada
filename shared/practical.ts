import { JOB_DESCRIPTIONS, type RoleFamily } from './roles';

/** The five legacy practical KPI categories (kept for reporting / grouping). */
export type PracticalCategory = 'attendance_appearance' | 'speed_standards' | 'guest_last' | 'sales' | 'teamwork_integrity';

export const PRACTICAL_CATEGORIES: Record<PracticalCategory, string> = {
  attendance_appearance: 'الحضور والمظهر والنظافة الشخصية',
  speed_standards: 'سرعة الخدمة ومعايير الأداء',
  guest_last: 'التعامل مع الضيوف ومنهج LAST',
  sales: 'المبيعات والترشيحات',
  teamwork_integrity: 'العمل الجماعي والأمانة والانضباط',
};

/** Standardized 1–5 rubric used by every practical template. */
export const RUBRIC: { score: number; labelAr: string; descriptorAr: string }[] = [
  { score: 1, labelAr: 'غير مقبول', descriptorAr: 'لم يُظهر السلوك المطلوب أو أخطأ بشكل أثّر على الضيف/الفريق.' },
  { score: 2, labelAr: 'يحتاج تحسين', descriptorAr: 'يؤدي جزءًا من المعيار ويحتاج توجيهًا مباشرًا ومتكررًا.' },
  { score: 3, labelAr: 'مقبول', descriptorAr: 'يحقق الحد الأدنى من المعيار مع أخطاء بسيطة.' },
  { score: 4, labelAr: 'جيد', descriptorAr: 'يحقق المعيار بثبات دون توجيه.' },
  { score: 5, labelAr: 'ممتاز', descriptorAr: 'يتجاوز المعيار ويصلح قدوة لزملائه.' },
];

export interface Competency {
  id: string;
  labelAr: string;
  category: PracticalCategory;
  weight: number;
  /** What the evaluator should look for (observable behaviour). */
  observeAr: string;
}

export interface PracticalTemplate {
  id: string;
  family: RoleFamily;
  titleAr: string;
  /** Where the competency list comes from. */
  sourceAr: string;
  competencies: Competency[];
}

const c = (id: string, labelAr: string, category: PracticalCategory, weight: number, observeAr: string): Competency => ({ id, labelAr, category, weight, observeAr });
const APPEARANCE = c('appearance_hygiene', 'المظهر والزي والنظافة الشخصية', 'attendance_appearance', 10, 'الزي الرسمي كامل ونظيف، الالتزام بقواعد النظافة الشخصية وغسل اليدين.');

/** Templates for the five roles specified in the product requirements. */
const SPEC_TEMPLATES: PracticalTemplate[] = [
  {
    id: 'waiter', family: 'waiter', titleAr: 'تقييم عملي – ويتر', sourceAr: 'متطلبات النظام + الوصف الوظيفي (الويتر)',
    competencies: [
      c('guest_greeting', 'استقبال الضيف والترحيب', 'guest_last', 12, 'التحية خلال الدقائق الأولى، التواصل البصري، الابتسامة، تقديم النفس.'),
      c('menu_knowledge', 'معرفة المنيو', 'sales', 14, 'شرح الأصناف بدقة (المكونات المطبوعة، الأسعار، الخيارات الإلزامية).'),
      c('order_accuracy', 'دقة الطلب', 'speed_standards', 14, 'تكرار الطلب للضيف، سؤال الخيارات الإلزامية، عدم وجود أخطاء في الإدخال.'),
      c('service_sequence', 'تسلسل الخدمة', 'speed_standards', 14, 'الالتزام بخطوات الخدمة والتوقيتات ورفع الأطباق في الوقت المناسب.'),
      c('complaint_handling', 'التعامل مع الشكاوى', 'guest_last', 12, 'تطبيق LAST: استماع، اعتذار، حل، شكر، والتصعيد عند الحاجة.'),
      c('communication', 'التواصل', 'guest_last', 12, 'وضوح العبارة واللباقة مع الضيف والزملاء.'),
      c('teamwork', 'العمل الجماعي', 'teamwork_integrity', 12, 'مساعدة الزملاء، تنفيذ توجيهات الكابتن، التنسيق مع المطبخ والبار.'),
      APPEARANCE,
    ],
  },
  {
    id: 'captain', family: 'captain', titleAr: 'تقييم عملي – كابتن / مشرف', sourceAr: 'متطلبات النظام + الوصف الوظيفي (الكابتن / السوبرفايزر)',
    competencies: [
      c('team_leadership', 'قيادة الفريق', 'teamwork_integrity', 15, 'توزيع المهام داخل القسم، متابعة الفريق، القدوة.'),
      c('shift_management', 'إدارة الوردية والقسم', 'speed_standards', 15, 'جاهزية القسم (Mise en Place)، متابعة توقيت خروج الأطباق.'),
      c('service_quality', 'جودة الخدمة', 'speed_standards', 15, 'الالتزام بمعايير الخدمة والمتابعة (Check Back).'),
      c('problem_solving', 'حل المشكلات', 'guest_last', 12, 'اتخاذ قرار سريع ومناسب تحت الضغط.'),
      c('staff_coaching', 'تدريب وتوجيه الفريق', 'teamwork_integrity', 12, 'تصحيح الأخطاء فوريًا وبشكل محترم، شرح المعايير.'),
      c('complaint_resolution', 'حل شكاوى الضيوف', 'guest_last', 12, 'تطبيق LAST وإغلاق الشكوى برضا الضيف.'),
      c('suggestive_selling', 'الترشيح والمبيعات الإضافية', 'sales', 9, 'ترشيح المشروبات والحلويات (Suggestive Selling) بلباقة.'),
      { ...APPEARANCE, weight: 10 },
    ],
  },
  {
    id: 'cashier', family: 'cashier', titleAr: 'تقييم عملي – كاشير', sourceAr: 'متطلبات النظام + الوصف الوظيفي (الكاشير)',
    competencies: [
      c('billing_accuracy', 'دقة الفواتير', 'speed_standards', 20, 'مطابقة الفاتورة للطلبات وتطبيق الخصومات المعتمدة فقط.'),
      c('pos_operation', 'تشغيل نظام POS', 'speed_standards', 15, 'سرعة وصحة استخدام النظام وفتح/إقفال الوردية.'),
      c('payment_handling', 'التعامل مع وسائل الدفع', 'teamwork_integrity', 20, 'نقدي/بطاقات/محافظ، إعطاء الباقي بدقة، سرية بيانات الدفع.'),
      c('cash_reconciliation', 'جرد ومطابقة الدرج', 'teamwork_integrity', 20, 'استلام العهدة، الجرد، صفر عجز أو زيادة، الإبلاغ عن الفروق.'),
      c('guest_communication', 'التواصل مع الضيف', 'guest_last', 15, 'اللباقة والوضوح عند تسليم الفاتورة والرد على الاستفسارات.'),
      APPEARANCE,
    ],
  },
  {
    id: 'kitchen', family: 'kitchen', titleAr: 'تقييم عملي – المطبخ', sourceAr: 'متطلبات النظام + الوصف الوظيفي (المطبخ)',
    competencies: [
      c('recipe_accuracy', 'دقة الوصفة', 'speed_standards', 18, 'الالتزام بالوصفة القياسية المعتمدة من الشيف وحجم الحصة.'),
      c('prep_standards', 'معايير التجهيز', 'speed_standards', 16, 'التجهيز المسبق (Mise en Place) وزمن التحضير.'),
      c('hygiene', 'النظافة', 'attendance_appearance', 16, 'نظافة المحطة والأدوات والنظافة الشخصية.'),
      c('food_safety', 'سلامة الغذاء', 'attendance_appearance', 18, 'درجات الحرارة، الفصل بين النيء والمطهو، الملصقات والتواريخ.'),
      c('quality_consistency', 'ثبات الجودة', 'speed_standards', 16, 'ثبات الطعم والشكل من طبق لآخر.'),
      c('team_coordination', 'التنسيق مع الفريق', 'teamwork_integrity', 16, 'التواصل مع الصالة والمحطات الأخرى وقت الذروة.'),
    ],
  },
  {
    id: 'management', family: 'management', titleAr: 'تقييم عملي – مدير', sourceAr: 'متطلبات النظام + الوصف الوظيفي (الإدارة)',
    competencies: [
      c('operational_management', 'الإدارة التشغيلية', 'speed_standards', 18, 'افتتاح/إغلاق، متابعة الأقسام، الالتزام بالمعايير.'),
      c('staff_development', 'تطوير الموظفين', 'teamwork_integrity', 18, 'التقييمات، خطط التحسين، اجتماعات التطوير.'),
      c('performance_analysis', 'تحليل الأداء', 'sales', 16, 'قراءة التقارير والمبيعات واتخاذ قرارات مبنية على البيانات.'),
      c('shift_planning', 'تخطيط الورديات', 'speed_standards', 16, 'جداول عمل متوازنة ومتابعة الحضور.'),
      c('quality_control', 'مراقبة الجودة', 'guest_last', 16, 'متابعة رضا الضيوف وحل الشكاوى ونتائج التفتيش.'),
      c('leadership', 'القيادة', 'teamwork_integrity', 16, 'القدوة، اتخاذ القرار تحت الضغط، التواصل.'),
    ],
  },
];

/**
 * Templates for the remaining families are built from the KPIs listed in the
 * owner's Job Descriptions document (no invented criteria) + appearance + teamwork.
 */
function fromJobKpis(id: string, family: RoleFamily, titleAr: string, positionIds: string[], category: PracticalCategory): PracticalTemplate {
  const kpis = Array.from(new Set(JOB_DESCRIPTIONS.filter((j) => positionIds.includes(j.id)).flatMap((j) => j.kpisList)));
  const base = 70 / Math.max(1, kpis.length);
  return {
    id, family, titleAr,
    sourceAr: `مؤشرات الأداء الواردة في الوصف الوظيفي: ${positionIds.map((p) => JOB_DESCRIPTIONS.find((j) => j.id === p)?.titleAr).join('، ')}`,
    competencies: [
      ...kpis.map((k, i) => c(`${id}_kpi_${i + 1}`, k, /ضيوف|رضا|تقييم|ملاحظات|شكاوى/.test(k) ? 'guest_last' : /مبيعات|الفاتورة/.test(k) ? 'sales' : /نظافة|سلامة/.test(k) ? 'attendance_appearance' : category, Math.round(base * 10) / 10, `مؤشر من الوصف الوظيفي: ${k}`)),
      c(`${id}_teamwork`, 'العمل الجماعي والانضباط', 'teamwork_integrity', 20, 'التعاون، تنفيذ التعليمات، الالتزام.'),
      { ...APPEARANCE, id: `${id}_appearance` },
    ],
  };
}

export const PRACTICAL_TEMPLATES: PracticalTemplate[] = [
  ...SPEC_TEMPLATES,
  {
    id: 'busser', family: 'busboy', titleAr: 'تقييم عملي – الباص بوي', sourceAr: 'الوصف الوظيفي للباص بوي ومعايير الرفع والتنضيف',
    competencies: [
      c('bb_reset', 'تجهيز الترابيزة بين ضيف وضيف', 'speed_standards', 18, 'رفع، مسح وتطهير، غسل إيد، رصّ كامل، وبلّغ الهوست.'),
      c('bb_clear', 'الرفع في وقته ومن غير إزعاج', 'guest_last', 14, 'بيستنى الترابيزة كلها تخلّص، ومن يمين الضيف، وبيستأذن.'),
      c('bb_carry', 'الحمل الآمن والكسر', 'speed_standards', 12, 'التقيل في النص، وضهره مفرود، وبيقول «باب» و«وراك».'),
      c('bb_clean', 'النضافة: الفوط والمطهر وغسل الإيد', 'attendance_appearance', 14, 'فوطة لكل مكان، وبيغسل إيده بين المستعمل والنضيف.'),
      c('bb_station', 'محطة الخدمة والمية والعيش', 'speed_standards', 12, 'بيشوف الناقص ويكمّله من غير ما حد يطلب.'),
      c('bb_teamwork', 'سند الفريق وتبليغ الكابتن', 'teamwork_integrity', 20, 'بيساعد في الزحمة، وأي طلب ضيف بيوصل الكابتن في ساعته.'),
      { ...APPEARANCE, id: 'bb_appearance' },
    ],
  },
  fromJobKpis('busboy', 'busboy', 'تقييم عملي – الستيورد / مساعد البار', ['bar_back', 'steward', 'chief_steward'], 'speed_standards'),
  fromJobKpis('hospitality', 'hospitality', 'تقييم عملي – الضيافة (هوست / هاوس كيبينج / أمن)', ['host', 'housekeeping', 'security'], 'speed_standards'),
  fromJobKpis('bar', 'bar', 'تقييم عملي – البار والباريستا', ['bartender', 'barista', 'head_bartender', 'head_barista'], 'speed_standards'),
  fromJobKpis('support', 'support', 'تقييم عملي – الدعم (مخزن / مشتريات / جودة)', ['storekeeper', 'purchasing_officer', 'food_safety_officer'], 'speed_standards'),
];

export const templateForFamily = (family: RoleFamily) => PRACTICAL_TEMPLATES.find((t) => t.family === family && t.id !== 'busser') ?? PRACTICAL_TEMPLATES[0];
/** The template of one job: its own when it has one, or its family's. */
export const templateForPosition = (positionId: string | null | undefined, family: RoleFamily) => (positionId === 'busser' ? PRACTICAL_TEMPLATES.find((t) => t.id === 'busser')! : templateForFamily(family));
export const templateById = (id: string) => PRACTICAL_TEMPLATES.find((t) => t.id === id);

export interface CompetencyRating { competencyId: string; rating: number | null; evidence?: string }

/** Weighted 0–100 score of one assessment (unrated competencies are excluded and weights renormalized). */
export function scoreAssessment(competencies: Competency[], ratings: CompetencyRating[]): { percent: number | null; byCategory: Partial<Record<PracticalCategory, number>> } {
  let wSum = 0, sSum = 0;
  const cat: Partial<Record<PracticalCategory, { w: number; s: number }>> = {};
  for (const comp of competencies) {
    const r = ratings.find((x) => x.competencyId === comp.id)?.rating;
    if (r == null) continue;
    const norm = Math.min(5, Math.max(1, r)) / 5; // 1→20% … 5→100% (rating ÷ 5)
    wSum += comp.weight; sSum += comp.weight * norm;
    const cc = (cat[comp.category] ??= { w: 0, s: 0 });
    cc.w += comp.weight; cc.s += comp.weight * norm;
  }
  const byCategory: Partial<Record<PracticalCategory, number>> = {};
  for (const [k, v] of Object.entries(cat)) byCategory[k as PracticalCategory] = Math.round((v!.s / v!.w) * 1000) / 10;
  return { percent: wSum ? Math.round((sSum / wSum) * 1000) / 10 : null, byCategory };
}

/** Competencies rated ≤ threshold → candidates for an improvement plan (manager decides). */
export function weakCompetencies(competencies: Competency[], ratings: CompetencyRating[], threshold = 2) {
  return competencies.filter((comp) => {
    const r = ratings.find((x) => x.competencyId === comp.id)?.rating;
    return r != null && r <= threshold;
  });
}
