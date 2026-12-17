/** Career development levels and readiness indicators (decision support only — never auto-promotion). */
export const CAREER_LEVELS = [
  { id: 'trainee', ar: 'متدرب', en: 'Trainee' },
  { id: 'junior', ar: 'مبتدئ', en: 'Junior' },
  { id: 'qualified', ar: 'مؤهل', en: 'Qualified' },
  { id: 'advanced', ar: 'متقدم', en: 'Advanced' },
  { id: 'senior', ar: 'أول (Senior)', en: 'Senior' },
  { id: 'team_leader', ar: 'قائد فريق', en: 'Team Leader' },
] as const;
export type CareerLevelId = (typeof CAREER_LEVELS)[number]['id'];
export const careerLabel = (id?: string | null) => CAREER_LEVELS.find((l) => l.id === id)?.ar ?? 'غير محدد';

export interface ReadinessInputs {
  kpiHistory: { month: string; total: number }[];
  practicalAvgByCompetency: Record<string, number>; // 0–100
  trainingCompletionPercent: number;
  menuMasteryPercent: number; // practice indicator, shown separately
  leadershipAvg?: number | null; // from captain/management competencies
  openImprovementPlans: number;
  /** false = the restaurant works without a KPI (ظبّط إيفرا على مطعمك): no KPI indicator. */
  kpiOn?: boolean;
}

export interface Indicator { labelAr: string; value: string; met: boolean }

export function readinessIndicators(r: ReadinessInputs): { indicators: Indicator[]; summaryAr: string } {
  const last3 = [...r.kpiHistory].sort((a, b) => a.month.localeCompare(b.month)).slice(-3);
  const avg3 = last3.length ? last3.reduce((s, x) => s + x.total, 0) / last3.length : null;
  const comps = Object.values(r.practicalAvgByCompetency);
  const mastered = comps.length ? comps.filter((v) => v >= 80).length / comps.length : 0;
  const indicators: Indicator[] = [
    ...(r.kpiOn === false ? [] : [{ labelAr: 'متوسط KPI لآخر 3 أشهر ≥ 85', value: avg3 == null ? 'لا بيانات' : avg3.toFixed(1), met: avg3 != null && avg3 >= 85 && last3.length === 3 }]),
    { labelAr: 'إتقان ≥ 80% من الكفاءات العملية', value: comps.length ? `${Math.round(mastered * 100)}%` : 'لا بيانات', met: mastered >= 0.8 },
    { labelAr: 'إكمال التدريب المُسند ≥ 90%', value: `${Math.round(r.trainingCompletionPercent)}%`, met: r.trainingCompletionPercent >= 90 },
    { labelAr: 'إتقان المنيو (تدريب) ≥ 80%', value: `${Math.round(r.menuMasteryPercent)}%`, met: r.menuMasteryPercent >= 80 },
    { labelAr: 'مهارات القيادة ≥ 70%', value: r.leadershipAvg == null ? 'لا بيانات' : `${Math.round(r.leadershipAvg)}%`, met: (r.leadershipAvg ?? 0) >= 70 },
    { labelAr: 'لا توجد خطط تحسين مفتوحة', value: String(r.openImprovementPlans), met: r.openImprovementPlans === 0 },
  ];
  const met = indicators.filter((i) => i.met).length;
  const n = indicators.length;
  const summaryAr = met >= n - 1 ? 'مؤشرات قوية للاستعداد لمسؤوليات إضافية — تتطلب قرار الإدارة.' : met >= Math.ceil(n / 2) ? 'في الطريق — يحتاج تطوير في بعض الجوانب.' : 'يحتاج مزيدًا من التطوير قبل مسؤوليات إضافية.';
  return { indicators, summaryAr };
}
