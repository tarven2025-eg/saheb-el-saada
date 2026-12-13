/**
 * Monthly KPI engine (pure, deterministic, used by Cloud Functions and tests).
 *
 * Principles enforced here:
 *  - Only OFFICIAL data is accepted (official exam sessions, submitted practical
 *    assessments, attendance days). Practice/XP data has no input path.
 *  - Repeated assessments are AVERAGED, never summed → no double counting / farming.
 *  - Every component returns its formula, inputs and source record ids.
 *  - Grades are recommendations for management review only.
 */
import type { PracticalCategory } from './practical';
import { PRACTICAL_CATEGORIES } from './practical';

export interface KpiConfig {
  /** 'daily' = the theoretical half comes from the short daily training (recommended); 'exams' = from official exams. */
  theoreticalSource: 'daily' | 'exams';
  /** Weights used when theoreticalSource = 'daily'. */
  daily: { accuracy: number; commitment: number; mission: number };
  theoretical: { menuMastery: number; examAccuracy: number; rushHour: number; academy: number; finalExam: number };
  practicalPoints: number;
  attendance: {
    enabled: boolean;
    /** Share (0–1) of the practical points that comes from attendance. */
    shareOfPractical: number;
    deductPerUnexcusedAbsence: number;
    deductPerLateArrival: number;
    deductPerEarlyDeparture: number;
    deductPerUnresolvedMissingPunch: number;
    /** Days off per month (one per week). Absences up to this number count as the day off; unused days are paid. */
    monthlyOffDays: number;
  };
  /** 'renormalize' = missing components are excluded and the rest scaled to 100; 'zero' = missing counts as 0. */
  missingDataPolicy: 'renormalize' | 'zero';
  /** 'manual' = the practical score is evaluated outside the system and typed in by a manager; 'assessments' = averaged from in-app practical assessments. Attendance is added in both modes. */
  practicalSource: 'manual' | 'assessments';
  grades: { excellent: number; veryGood: number; good: number };
  /** Weights (out of 100) of the section tracks (bar / kitchen / feteer, and shisha). */
  tracks: {
    section: { attendance: number; manager: number; inspection: number };
    shisha: { attendance: number; manager: number };
  };
}

export const DEFAULT_TRACKS: KpiConfig['tracks'] = {
  section: { attendance: 50, manager: 20, inspection: 30 },
  shisha: { attendance: 40, manager: 60 },
};

export const DEFAULT_KPI_CONFIG: KpiConfig = {
  theoreticalSource: 'daily',
  daily: { accuracy: 30, commitment: 10, mission: 10 },
  theoretical: { menuMastery: 15, examAccuracy: 10, rushHour: 5, academy: 10, finalExam: 10 },
  practicalPoints: 50,
  attendance: {
    enabled: true,
    shareOfPractical: 0.2,
    deductPerUnexcusedAbsence: 10,
    deductPerLateArrival: 2,
    deductPerEarlyDeparture: 2,
    deductPerUnresolvedMissingPunch: 0,
    monthlyOffDays: 4,
  },
  missingDataPolicy: 'renormalize',
  practicalSource: 'manual',
  grades: { excellent: 90, veryGood: 80, good: 70 },
  tracks: DEFAULT_TRACKS,
};

export interface OfficialExamResult {
  sessionId: string;
  kind: 'monthly' | 'final' | 'rush' | 'academy' | 'surprise' | 'paper' | 'micro';
  percent: number;
  /** Optional menu-competency subtotal inside the exam. */
  menuCorrect?: number;
  menuTotal?: number;
  submittedAt: string;
}

export interface AcademyResult { moduleId: string; firstAttemptPercent: number | null; sessionId?: string }

export interface PracticalAssessmentInput {
  id: string;
  percent: number; // weighted 0–100 from scoreAssessment()
  byCategory: Partial<Record<PracticalCategory, number>>;
  countsTowardKpi: boolean;
  type: string;
}

export interface AttendanceSummary {
  scheduledDays: number;
  presentDays: number;
  unexcusedAbsences: number;
  lateArrivals: number;
  earlyDepartures: number;
  unresolvedMissingPunches: number;
  lateMinutes: number;
  workedMinutes: number;
  overtimeMinutes: number;
  dayIds?: string[];
}

export interface KpiInputs {
  exams: OfficialExamResult[];
  academy: { assignedModuleIds: string[]; results: AcademyResult[] };
  practical: PracticalAssessmentInput[];
  attendance: AttendanceSummary | null;
  /** Daily training this month: questions answered/correct, days trained and the days he was expected to train (days worked). */
  daily?: { days: number; correct: number; total: number; expectedDays: number; ids?: string[] } | null;
  /** Weekly missions due this month: best score per week (null = not done → 0). */
  missions?: { week: string; best: number | null; id?: string }[] | null;
  /** Practical score entered by a manager (points out of `maxPoints`). */
  manualPractical?: { id: string; score: number; maxPoints: number; note?: string } | null;
  /** The supervisor's daily floor ratings this month (average %), used when no manual score was entered. */
  dailyPractical?: { percent: number; count: number; ids: string[] } | null;
}

export interface KpiComponent {
  key: string;
  group: 'theoretical' | 'practical';
  labelAr: string;
  maxPoints: number;
  earnedPoints: number | null;
  rawPercent: number | null;
  status: 'ok' | 'missing';
  formulaAr: string;
  sources: string[];
}

export interface KpiResult {
  total: number;
  theoretical: number;
  practical: number;
  components: KpiComponent[];
  practicalByCategory: { category: PracticalCategory; labelAr: string; percent: number | null }[];
  grade: GradeKey;
  gradeAr: string;
  incomplete: boolean;
  missing: string[];
  scaleFactor: number;
  notesAr: string[];
}

export type GradeKey = 'excellent' | 'very_good' | 'good' | 'needs_improvement';
export const GRADE_LABELS: Record<GradeKey, string> = {
  excellent: 'ممتاز',
  very_good: 'جيد جدًا',
  good: 'جيد',
  needs_improvement: 'يحتاج إلى تحسين',
};

export function gradeOf(total: number, cfg: KpiConfig = DEFAULT_KPI_CONFIG): GradeKey {
  if (total >= cfg.grades.excellent) return 'excellent';
  if (total >= cfg.grades.veryGood) return 'very_good';
  if (total >= cfg.grades.good) return 'good';
  return 'needs_improvement';
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const clampPct = (n: number) => Math.max(0, Math.min(100, n));

export function attendanceScore(s: AttendanceSummary, cfg: KpiConfig['attendance']): { percent: number; formulaAr: string } {
  const d =
    s.unexcusedAbsences * cfg.deductPerUnexcusedAbsence +
    s.lateArrivals * cfg.deductPerLateArrival +
    s.earlyDepartures * cfg.deductPerEarlyDeparture +
    s.unresolvedMissingPunches * cfg.deductPerUnresolvedMissingPunch;
  const percent = clampPct(100 - d);
  const formulaAr =
    `100 − (${s.unexcusedAbsences} غياب بدون إذن × ${cfg.deductPerUnexcusedAbsence}) − (${s.lateArrivals} تأخير بدون إذن × ${cfg.deductPerLateArrival})` +
    (s.earlyDepartures ? ` − (${s.earlyDepartures} انصراف مبكر × ${cfg.deductPerEarlyDeparture})` : '') + ` = ${r1(percent)}%`;
  return { percent, formulaAr };
}

export function computeKpi(inputs: KpiInputs, cfg: KpiConfig = DEFAULT_KPI_CONFIG): KpiResult {
  const comps: KpiComponent[] = [];
  const notesAr: string[] = [];
  const t = cfg.theoretical;

  if (cfg.theoreticalSource === 'daily') {
    // Short daily training (5 timed questions a day). Many small checks over the month → one lucky/cheated day barely matters.
    const dd = inputs.daily;
    // No training at all while he was working counts as 0 — never "missing" (otherwise not training would be rewarded).
    const accPct = dd && dd.total > 0 ? (dd.correct / dd.total) * 100 : (dd?.expectedDays ?? 0) > 0 ? 0 : null;
    comps.push(mk('dailyAccuracy', 'theoretical', 'دقة التدريب اليومي', cfg.daily.accuracy, accPct,
      dd && dd.total ? `${dd.correct} إجابة صحيحة من ${dd.total} سؤال خلال ${dd.days} يوم تدريب × ${cfg.daily.accuracy}` : 'لم يتدرب هذا الشهر بعد',
      dd?.ids ?? []));
    const exp = dd?.expectedDays ?? 0;
    const comPct = dd && exp > 0 ? Math.min(100, (dd.days / exp) * 100) : null;
    comps.push(mk('dailyCommitment', 'theoretical', 'الالتزام بالتدريب اليومي', cfg.daily.commitment, comPct,
      exp > 0 ? `اتدرب ${dd?.days ?? 0} يوم من ${exp} يوم شغل × ${cfg.daily.commitment}` : 'لا توجد أيام عمل محسوبة بعد',
      dd?.ids ?? []));
    if (cfg.daily.mission > 0) {
      const ms = inputs.missions ?? [];
      const mPct = ms.length ? ms.reduce((s2, m) => s2 + (m.best ?? 0), 0) / ms.length : null;
      comps.push(mk('weeklyMission', 'theoretical', 'مهمة الأسبوع', cfg.daily.mission, mPct,
        ms.length ? `متوسط ${ms.length} مهمة (${ms.map((m) => (m.best == null ? 'ماتعملتش = 0' : `${r1(m.best)}%`)).join('، ')}) × ${cfg.daily.mission}` : 'مفيش مهمات مطلوبة لسه الشهر ده',
        ms.map((m) => m.id ?? m.week)));
    }
  } else {
    // 1) Menu mastery — menu-competency questions in official exams.
    const menuExams = inputs.exams.filter((e) => (e.menuTotal ?? 0) > 0);
    const menuCorrect = menuExams.reduce((s, e) => s + (e.menuCorrect ?? 0), 0);
    const menuTotal = menuExams.reduce((s, e) => s + (e.menuTotal ?? 0), 0);
    const menuPct = menuTotal ? (menuCorrect / menuTotal) * 100 : null;
    comps.push(mk('menuMastery', 'theoretical', 'إتقان المنيو', t.menuMastery, menuPct,
      menuTotal ? `${menuCorrect} إجابة صحيحة ÷ ${menuTotal} سؤال منيو في الاختبارات الرسمية × ${t.menuMastery}` : 'لا توجد أسئلة منيو في اختبارات رسمية هذا الشهر',
      menuExams.map((e) => e.sessionId)));

    // 2) Exam accuracy — average of official monthly/surprise/paper exams.
    const accExams = inputs.exams.filter((e) => ['monthly', 'surprise', 'paper', 'micro'].includes(e.kind));
    const accPct = avg(accExams.map((e) => e.percent));
    comps.push(mk('examAccuracy', 'theoretical', 'دقة الاختبارات', t.examAccuracy, accPct,
      accExams.length ? `متوسط (${accExams.map((e) => r1(e.percent) + '%').join('، ')}) × ${t.examAccuracy}` : 'لا توجد اختبارات رسمية هذا الشهر',
      accExams.map((e) => e.sessionId)));

    // 3) Rush hour — FIRST official rush attempt of the month only (no farming).
    const rush = inputs.exams.filter((e) => e.kind === 'rush').sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))[0];
    comps.push(mk('rushHour', 'theoretical', 'تحدي ساعة الذروة (60 ثانية)', t.rushHour, rush ? rush.percent : null,
      rush ? `أول محاولة رسمية فقط: ${r1(rush.percent)}% × ${t.rushHour}` : 'لا توجد محاولة رسمية لتحدي ساعة الذروة',
      rush ? [rush.sessionId] : []));

    // 4) Academy — first-attempt scores of assigned modules; unfinished assigned modules count 0.
    const assigned = inputs.academy.assignedModuleIds;
    let academyPct: number | null = null;
    let academyFormula = 'لا توجد مسارات أكاديمية مُسندة هذا الشهر';
    if (assigned.length) {
      const scores = assigned.map((m) => inputs.academy.results.find((r) => r.moduleId === m)?.firstAttemptPercent ?? 0);
      academyPct = avg(scores);
      academyFormula = `متوسط أول محاولة لـ ${assigned.length} وحدة مُسندة (غير المكتمل = 0) × ${t.academy}`;
    }
    comps.push(mk('academy', 'theoretical', 'مسارات الأكاديمية وسيناريوهات المبيعات', t.academy, academyPct, academyFormula,
      inputs.academy.results.map((r) => r.sessionId ?? r.moduleId)));

    // 5) Final exam — best official final exam (attempts are limited server-side).
    const finals = inputs.exams.filter((e) => e.kind === 'final');
    const finalBest = finals.length ? Math.max(...finals.map((e) => e.percent)) : null;
    comps.push(mk('finalExam', 'theoretical', 'الاختبار النهائي', t.finalExam, finalBest,
      finals.length ? `أعلى نتيجة من ${finals.length} محاولة رسمية مسموحة: ${r1(finalBest!)}% × ${t.finalExam}` : 'لم يُؤدَّ الاختبار النهائي الرسمي',
      finals.map((e) => e.sessionId)));
  }

  // 6) Practical
  const official = inputs.practical.filter((p) => p.countsTowardKpi);
  // Attendance (from the fingerprint device) is part of the practical half in both modes.
  const attShare = cfg.attendance.enabled && inputs.attendance && inputs.attendance.scheduledDays > 0 ? cfg.attendance.shareOfPractical : 0;
  const evalPoints = cfg.practicalPoints * (1 - attShare);
  if (cfg.practicalSource === 'manual') {
    const m = inputs.manualPractical;
    const dp = inputs.dailyPractical;
    const pct = m && m.maxPoints > 0 ? (m.score / m.maxPoints) * 100 : null;
    if (!m && dp && dp.count > 0) comps.push(mk('practicalManual', 'practical', 'التقييم العملي اليومي (من المشرف)', evalPoints, dp.percent,
      `متوسط ${dp.count} تقييم يومي = ${r1(dp.percent)}% × ${r1(evalPoints)}`, dp.ids.slice(-40)));
    else comps.push(mk('practicalManual', 'practical', 'التقييم العملي (يُسجَّل خارج الموقع)', evalPoints, pct,
      m ? `الدرجة المُدخلة ${r1(m.score)} من ${m.maxPoints} = ${r1(pct!)}% × ${r1(evalPoints)}${m.note ? ` — ${m.note}` : ''}` : 'لم يتم إدخال الدرجة العملية لهذا الشهر بعد',
      m ? [m.id] : []));
  } else {
    const practicalPct = avg(official.map((p) => p.percent));
    comps.push(mk('practicalEvaluations', 'practical', 'التقييمات العملية حسب الوظيفة', evalPoints, practicalPct,
      official.length ? `متوسط ${official.length} تقييم رسمي (${official.map((p) => r1(p.percent) + '%').join('، ')}) × ${r1(evalPoints)}` : 'لا توجد تقييمات عملية رسمية هذا الشهر',
      official.map((p) => p.id)));
  }
  if (attShare > 0 && inputs.attendance) {
    const a = attendanceScore(inputs.attendance, cfg.attendance);
    comps.push(mk('attendance', 'practical', 'الحضور والانضباط (من ملف الحضور اليومي)', cfg.practicalPoints * attShare, a.percent,
      `${a.formulaAr} × ${r1(cfg.practicalPoints * attShare)}`, inputs.attendance.dayIds ?? []));
  } else if (cfg.attendance.enabled) {
    notesAr.push('لا توجد سجلات حضور لهذا الشهر؛ لم يُحتسب الحضور.');
  }

  const practicalByCategory = (Object.keys(PRACTICAL_CATEGORIES) as PracticalCategory[]).map((category) => {
    const vals = official.map((p) => p.byCategory[category]).filter((v): v is number => typeof v === 'number');
    const m = avg(vals);
    return { category, labelAr: PRACTICAL_CATEGORIES[category], percent: m == null ? null : r1(m) };
  });

  // Missing data handling.
  const missing = comps.filter((x) => x.status === 'missing').map((x) => x.labelAr);
  const maxAll = comps.reduce((s, x) => s + x.maxPoints, 0);
  const maxAvailable = comps.filter((x) => x.status === 'ok').reduce((s, x) => s + x.maxPoints, 0);
  let scaleFactor = 1;
  // Attendance alone must never be scaled up to a full score.
  const onlyAttendance = comps.every((x) => x.status === 'missing' || x.key === 'attendance');
  if (onlyAttendance && maxAvailable > 0) notesAr.push('لا توجد درجات اختبارات أو تقييم عملي بعد؛ المحسوب هو الحضور فقط.');
  if (cfg.missingDataPolicy === 'renormalize' && !onlyAttendance && maxAvailable > 0 && maxAvailable < maxAll) {
    scaleFactor = maxAll / maxAvailable;
    notesAr.push(`تم استبعاد مكونات بلا بيانات (${missing.join('، ')}) وإعادة التحجيم بمعامل ${r1(scaleFactor * 100) / 100}.`);
  }
  if (cfg.missingDataPolicy === 'zero') for (const x of comps) if (x.status === 'missing') x.earnedPoints = 0;

  const sumGroup = (g: 'theoretical' | 'practical') =>
    r1(comps.filter((x) => x.group === g).reduce((s, x) => s + (x.earnedPoints ?? 0), 0) * scaleFactor);
  const theoretical = sumGroup('theoretical');
  const practical = sumGroup('practical');
  const total = maxAvailable === 0 ? 0 : r1(Math.min(100, theoretical + practical));
  const grade = gradeOf(total, cfg);
  notesAr.push('التقدير توصية لمراجعة الإدارة وليس قرارًا وظيفيًا تلقائيًا.');
  return {
    total, theoretical, practical, components: comps, practicalByCategory,
    grade, gradeAr: GRADE_LABELS[grade], incomplete: missing.length > 0, missing, scaleFactor, notesAr,
  };
}

function mk(key: string, group: 'theoretical' | 'practical', labelAr: string, maxPoints: number, pct: number | null, formulaAr: string, sources: string[]): KpiComponent {
  const raw = pct == null ? null : r1(clampPct(pct));
  return {
    key, group, labelAr, maxPoints: r1(maxPoints), rawPercent: raw,
    earnedPoints: raw == null ? null : r1((raw / 100) * maxPoints),
    status: raw == null ? 'missing' : 'ok', formulaAr, sources,
  };
}

/** Three-month trend helper: returns delta between the last two available months. */
export function trendOf(history: { month: string; total: number }[]): { direction: 'up' | 'down' | 'flat' | 'none'; delta: number } {
  const h = [...history].sort((a, b) => a.month.localeCompare(b.month)).slice(-3);
  if (h.length < 2) return { direction: 'none', delta: 0 };
  const delta = r1(h[h.length - 1].total - h[h.length - 2].total);
  return { direction: delta > 1 ? 'up' : delta < -1 ? 'down' : 'flat', delta };
}

export function validateKpiConfig(cfg: KpiConfig): string[] {
  const errs: string[] = [];
  const tSum = cfg.theoreticalSource === 'daily' ? cfg.daily.accuracy + cfg.daily.commitment + (cfg.daily.mission ?? 0) : Object.values(cfg.theoretical).reduce((a, b) => a + b, 0);
  if (Math.abs(tSum + cfg.practicalPoints - 100) > 0.001) errs.push(`مجموع الأوزان يجب أن يساوي 100 (الحالي ${tSum + cfg.practicalPoints}).`);
  if (cfg.attendance.shareOfPractical < 0 || cfg.attendance.shareOfPractical > 1) errs.push('نسبة الحضور من الجزء العملي يجب أن تكون بين 0 و 1.');
  if (!(cfg.grades.excellent > cfg.grades.veryGood && cfg.grades.veryGood > cfg.grades.good)) errs.push('حدود التقديرات غير متسلسلة.');
  for (const [k, v] of Object.entries(cfg.attendance)) if (typeof v === 'number' && v < 0) errs.push(`قيمة سالبة غير مسموحة: ${k}`);
  const ts = cfg.tracks.section, tsh = cfg.tracks.shisha;
  if ([ts.attendance, ts.manager, ts.inspection, tsh.attendance, tsh.manager].some((v) => !(v >= 0))) errs.push('أوزان تقييم الأقسام لازم تكون أرقام موجبة.');
  if (Math.abs(ts.attendance + ts.manager + ts.inspection - 100) > 0.001) errs.push('أوزان تقييم البار والمطبخ والفطير لازم مجموعها 100.');
  if (Math.abs(tsh.attendance + tsh.manager - 100) > 0.001) errs.push('أوزان تقييم الشيشة لازم مجموعها 100.');
  return errs;
}

/** Fills fields missing from a stored (older) config with the defaults, including nested groups. */
export function withKpiDefaults(stored?: Partial<KpiConfig> | null): KpiConfig {
  const s = (stored ?? {}) as Partial<KpiConfig>;
  const d = DEFAULT_KPI_CONFIG;
  return {
    ...d, ...s,
    // Older configs had only accuracy + commitment (= 50): they move to the new split that includes the weekly mission.
    daily: s.daily && (s.daily as Partial<KpiConfig['daily']>).mission == null
      ? (s.daily.accuracy + s.daily.commitment === 50 ? { ...d.daily } : { ...d.daily, ...s.daily, mission: 0 })
      : { ...d.daily, ...(s.daily ?? {}) },
    theoretical: { ...d.theoretical, ...(s.theoretical ?? {}) },
    attendance: { ...d.attendance, ...(s.attendance ?? {}) },
    grades: { ...d.grades, ...(s.grades ?? {}) },
    tracks: {
      section: { ...d.tracks.section, ...(s.tracks?.section ?? {}) },
      shisha: { ...d.tracks.shisha, ...(s.tracks?.shisha ?? {}) },
    },
  };
}

/* ───────── Section tracks (bar / kitchen / feteer, shisha) ───────── */

export interface TrackInputs {
  attendance: AttendanceSummary | null;
  /** The section manager's ratings this month (daily for stewards, one monthly rating for the others). */
  ratings: { id: string; percent: number; kind: 'daily' | 'monthly' }[];
  /** Surprise inspections of his section this month (the same score for everyone in the section). */
  inspections: { id: string; percent: number; date: string }[];
}

/**
 * KPI of the section tracks. Attendance uses the same deductions as the standard KPI.
 * Missing parts are left out and the rest scaled to 100 — except that attendance alone is never scaled up.
 */
export function computeTrackKpi(track: 'section' | 'shisha', i: TrackInputs, cfg: KpiConfig = DEFAULT_KPI_CONFIG): KpiResult {
  const w = track === 'section' ? cfg.tracks.section : { ...cfg.tracks.shisha, inspection: 0 };
  const comps: KpiComponent[] = [];
  const notesAr: string[] = [];
  const att = i.attendance && i.attendance.scheduledDays > 0 ? i.attendance : null;
  if (att) {
    const a = attendanceScore(att, cfg.attendance);
    comps.push(mk('attendance', 'practical', 'المواعيد والالتزام والغياب (من البصمة)', w.attendance, a.percent, `${a.formulaAr} × ${w.attendance}`, att.dayIds ?? []));
  } else comps.push(mk('attendance', 'practical', 'المواعيد والالتزام والغياب (من البصمة)', w.attendance, null, 'لسه مفيش شيت حضور الشهر ده', []));
  const rs = i.ratings.filter((x) => Number.isFinite(x.percent));
  const rAvg = avg(rs.map((x) => x.percent));
  const daily = rs.some((x) => x.kind === 'daily');
  comps.push(mk('sectionManager', 'practical', track === 'shisha' ? 'التقييم العملي (من مدير الشيشة)' : 'التقييم العملي (من مدير القسم)', w.manager, rAvg,
    rs.length ? (daily ? `متوسط ${rs.length} تقييم يومي = ${r1(rAvg!)}% × ${w.manager}` : `تقييم الشهر ${r1(rAvg!)}% × ${w.manager}`) : 'مدير القسم لسه ماقيّمش الشهر ده',
    rs.map((x) => x.id).slice(-40)));
  if (track === 'section') {
    const ins = [...i.inspections].sort((a, b) => a.date.localeCompare(b.date));
    const iAvg = avg(ins.map((x) => x.percent));
    comps.push(mk('inspection', 'practical', 'التشييك المفاجئ على القسم (المدير العام / مدير الفرع)', w.inspection, iAvg,
      ins.length ? `متوسط ${ins.length} تشييك (${ins.map((x) => `${x.date}: ${r1(x.percent)}%`).join('، ')}) × ${w.inspection} — بينزل على القسم كله` : 'لسه مفيش تشييك على القسم الشهر ده',
      ins.map((x) => x.id)));
  }
  const missing = comps.filter((x) => x.status === 'missing').map((x) => x.labelAr);
  const maxAll = comps.reduce((s2, x) => s2 + x.maxPoints, 0);
  const maxAvailable = comps.filter((x) => x.status === 'ok').reduce((s2, x) => s2 + x.maxPoints, 0);
  const onlyAttendance = comps.every((x) => x.status === 'missing' || x.key === 'attendance');
  let scaleFactor = 1;
  if (onlyAttendance && maxAvailable > 0) notesAr.push('لسه مفيش تقييم من مدير القسم ولا تشييك؛ المحسوب هو الحضور بس.');
  else if (maxAvailable > 0 && maxAvailable < maxAll) {
    scaleFactor = maxAll / maxAvailable;
    notesAr.push(`اتشال اللي مالوش بيانات (${missing.join('، ')}) والباقي اتحسب من 100 (× ${r1(scaleFactor * 100) / 100}).`);
  }
  const practical = r1(comps.reduce((s2, x) => s2 + (x.earnedPoints ?? 0), 0) * scaleFactor);
  const total = maxAvailable === 0 ? 0 : r1(Math.min(100, practical));
  const grade = gradeOf(total, cfg);
  notesAr.push(track === 'shisha' ? `تقييم الشيشة: ${w.attendance}% حضور والتزام + ${w.manager}% تقييم عملي. التدريبات مش داخلة في التقييم.` : `تقييم القسم: ${w.attendance}% حضور والتزام + ${w.manager}% مدير القسم + ${w.inspection}% تشييك مفاجئ. التدريبات مش داخلة في التقييم.`);
  notesAr.push('التقدير توصية لمراجعة الإدارة وليس قرارًا وظيفيًا تلقائيًا.');
  return {
    total, theoretical: 0, practical: total, components: comps,
    practicalByCategory: (Object.keys(PRACTICAL_CATEGORIES) as PracticalCategory[]).map((category) => ({ category, labelAr: PRACTICAL_CATEGORIES[category], percent: null })),
    grade, gradeAr: GRADE_LABELS[grade], incomplete: missing.length > 0, missing, scaleFactor, notesAr,
  };
}
