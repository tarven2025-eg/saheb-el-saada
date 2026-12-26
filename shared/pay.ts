/**
 * "فلوسي" — the employee's expected pay for the month (pure, deterministic).
 * Base salary + KPI bonus (by grade tier) + unused off days − unexcused absences ± manual adjustments
 * (tips, advances, extra bonuses). It is an ESTIMATE until the month's KPI is locked.
 */
import type { GradeKey } from './kpi';
import { DEFAULT_BRANCH } from './roles';
import { UNEXCUSED_ABSENCE_PENALTY_DAYS, EXCUSED_ABSENCE_DAYS } from './attendance';

export interface PayRate { base: number; kpiBonus: number }
/** A per-employee rate can start from a given pay month (e.g. a branch transfer with a new salary);
 *  months before it keep the previous rate. */
export interface EmployeeRate extends PayRate { fromMonth?: string; prev?: PayRate | null }

export interface PayConfig {
  enabled: boolean;
  /** Monthly base salary and full KPI bonus per position id. */
  rates: Record<string, PayRate>;
  /** Per-employee override (employee id → rate) for people paid differently from their position. */
  employeeRates: Record<string, EmployeeRate>;
  /** Share (%) of the KPI bonus paid for each grade. */
  bonusTiers: Record<GradeKey, number>;
  /** Unused monthly off days are paid at one day's wage (base ÷ 30). */
  payUnusedOffDays: boolean;
  /** Extra paid day(s) for an employee who took no day off at all in the month (on top of the unused days). 0 = off. */
  noOffBonusDays: number;
  /** Absences are deducted: without permission a 3-day penalty per day (manager can lower it), with permission one day. */
  deductUnexcusedAbsence: boolean;
  /** Extra cash for winning the monthly challenge (0 = none). */
  challengeBonus: number;
  /** The base salary fills up day by day: each day's wage is added when the employee's shift ends. */
  accrueDaily: boolean;
  /** Positions that see "فلوسي" (the gold money panel). Empty = everyone with a salary. */
  visiblePositions: string[];
}

export const DEFAULT_PAY: PayConfig = {
  enabled: true,
  rates: {
    waiter: { base: 6000, kpiBonus: 750 },
    captain: { base: 7500, kpiBonus: 1000 },
  },
  employeeRates: {},
  bonusTiers: { excellent: 100, very_good: 80, good: 50, needs_improvement: 0 },
  payUnusedOffDays: true,
  noOffBonusDays: 1,
  deductUnexcusedAbsence: true,
  challengeBonus: 0,
  accrueDaily: true,
  visiblePositions: ['waiter', 'captain'],
};

const money = (x: unknown, hi = 1_000_000) => {
  const n = Math.round(Number(x));
  return Number.isFinite(n) ? Math.min(hi, Math.max(0, n)) : 0;
};
const pct = (x: unknown, d: number) => {
  const n = Number(x);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : d;
};

export function withPayDefaults(v?: Partial<PayConfig> | null): PayConfig {
  const s = v ?? {};
  const clean = (src: unknown, keyRe: RegExp, max: number) => {
    const out: Record<string, EmployeeRate> = {};
    if (!src || typeof src !== 'object') return out;
    for (const [k, r] of Object.entries(src as Record<string, PayRate>).slice(0, max)) {
      if (!keyRe.test(k) || !r) continue;
      const base = money(r.base), kpiBonus = money(r.kpiBonus);
      if (!(base || kpiBonus)) continue;
      const e = r as EmployeeRate;
      const prev = e.prev && typeof e.prev === 'object' ? { base: money(e.prev.base), kpiBonus: money(e.prev.kpiBonus) } : null;
      out[k] = typeof e.fromMonth === 'string' && /^\d{4}-\d{2}$/.test(e.fromMonth)
        ? { base, kpiBonus, fromMonth: e.fromMonth, prev: prev && (prev.base || prev.kpiBonus) ? prev : null }
        : { base, kpiBonus };
    }
    return out as Record<string, EmployeeRate>;
  };
  const rates = s.rates ? clean(s.rates, /^[a-z0-9_]{1,40}$/, 80) : { ...DEFAULT_PAY.rates };
  const employeeRates = clean(s.employeeRates, /^[A-Za-z0-9_-]{1,64}$/, 500);
  const t = (s.bonusTiers ?? {}) as Partial<Record<GradeKey, number>>;
  const D = DEFAULT_PAY.bonusTiers;
  return {
    enabled: s.enabled ?? true,
    rates,
    employeeRates,
    bonusTiers: { excellent: pct(t.excellent, D.excellent), very_good: pct(t.very_good, D.very_good), good: pct(t.good, D.good), needs_improvement: pct(t.needs_improvement, D.needs_improvement) },
    payUnusedOffDays: s.payUnusedOffDays ?? true,
    noOffBonusDays: Math.min(5, Math.max(0, Number.isFinite(Number(s.noOffBonusDays)) ? Number(s.noOffBonusDays) : 1)),
    deductUnexcusedAbsence: s.deductUnexcusedAbsence ?? true,
    challengeBonus: money(s.challengeBonus, 100_000),
    accrueDaily: s.accrueDaily ?? true,
    visiblePositions: Array.isArray(s.visiblePositions) ? s.visiblePositions.filter((x) => typeof x === 'string' && /^[a-z0-9_]{1,40}$/.test(x)).slice(0, 40) : [...DEFAULT_PAY.visiblePositions],
  };
}

/** One branch's salaries and bonus rules, without the rates set for a person (those follow him wherever he works). */
export type BranchPay = Omit<PayConfig, 'employeeRates'>;
/** What `systemSettings/pay` holds: the main branch's settings, everyone's own rates, and each other branch's settings. */
export type PayDoc = Partial<PayConfig> & { branches?: Record<string, BranchPay> };
export const branchPay = ({ employeeRates: _own, ...rest }: PayConfig): BranchPay => rest;

/**
 * The pay settings of one branch. A branch that never had its own shows the main branch's until any branch is saved
 * (from then on each keeps its own copy). The built-in salaries are Saheb El Saada's: a restaurant that hasn't typed
 * its salaries has none.
 */
export function payOf(doc: PayDoc | null | undefined, branch: string | null | undefined, saada: boolean): PayConfig {
  const d = doc ?? {};
  const own = branch && branch !== DEFAULT_BRANCH.id ? d.branches?.[branch] : undefined;
  const src: Partial<PayConfig> = own ? { ...own, employeeRates: d.employeeRates } : d;
  return withPayDefaults({ ...src, rates: src.rates ?? (saada ? undefined : {}) });
}
/** A branch opened on its own: the restaurant's bonus rules, and no salary until its manager types them. */
export const emptyBranchPay = (doc: PayDoc | null | undefined, saada: boolean): BranchPay => ({ ...branchPay(payOf(doc, null, saada)), rates: {} });

/** The employee's pay rate for a pay month (today's rate when no month is given). */
export function rateFor(cfg: PayConfig, employeeId: string, positionId?: string | null, month?: string): PayRate | null {
  const own = cfg.employeeRates[employeeId];
  const pos = (positionId ? cfg.rates[positionId] : undefined) ?? null;
  if (!own) return pos;
  if (own.fromMonth && month && month < own.fromMonth) return own.prev ?? pos;
  return { base: own.base, kpiBonus: own.kpiBonus };
}

/** Self-entered salary (positions the restaurant hasn't priced): the full KPI bonus is 12% of it. */
export const SELF_PAY_KPI_PCT = 12;
export const SELF_PAY_MIN = 1000, SELF_PAY_MAX = 100000;
export const selfKpiBonus = (base: number) => Math.round((base * SELF_PAY_KPI_PCT) / 100);

export const dayWage = (base: number) => Math.round(base / 30);

/** Can this position see its own money panel? */
export const seesPay = (cfg: PayConfig, positionId?: string | null) => !cfg.visiblePositions.length || (!!positionId && cfg.visiblePositions.includes(positionId));

/** A penalty in days (¼ … 30) → its amount from the monthly base (base ÷ 30 per day). */
export const penaltyAmount = (base: number, days: number) => Math.round((base * days) / 30);
export const PENALTY_DAYS = [0.25, 0.5, 1, 2, 3] as const;
export const daysAr = (d: number) => d === 0.25 ? 'ربع يوم' : d === 0.5 ? 'نص يوم' : d === 0.75 ? 'تلت ربع يوم' : d === 1 ? 'يوم' : d === 2 ? 'يومين' : d <= 10 && Number.isInteger(d) ? `${d} أيام` : `${d} يوم`;

/**
 * Daily accrual: the month's base fills up one day at a time. A day counts once that day's shift
 * has ended (night shifts end after midnight). `shiftEndMs(date)` gives the end of the shift that starts on `date`.
 */
export interface Accrual { earned: number; daysDone: number; daysTotal: number; perDay: number; addedToday: number; nextAtMs: number | null }
export function accrue(base: number, days: string[], nowMs: number, shiftEndMs: (date: string) => number): Accrual {
  const total = days.length || 30;
  let done = 0, next: number | null = null;
  for (const d of days) { const end = shiftEndMs(d); if (end <= nowMs) done++; else if (next == null) next = end; }
  const at = (n: number) => Math.round((base * n) / total);
  const earned = at(done);
  return { earned, daysDone: done, daysTotal: total, perDay: Math.round(base / total), addedToday: done ? earned - at(done - 1) : 0, nextAtMs: next };
}

export interface PayAdjustment { id?: string; amount: number; reasonAr: string; kind: 'tip' | 'bonus' | 'advance' | 'deduction' | 'penalty' | 'other'; days?: number; /** Who recorded it (shown to the employee). */ byName?: string }
export const ADJ_KINDS: Record<PayAdjustment['kind'], { ar: string; sign: 1 | -1 }> = {
  tip: { ar: 'تيبس', sign: 1 },
  bonus: { ar: 'مكافأة', sign: 1 },
  advance: { ar: 'سلفة', sign: -1 },
  deduction: { ar: 'خصم', sign: -1 },
  penalty: { ar: 'جزاء', sign: -1 },
  other: { ar: 'تسوية', sign: 1 },
};

export interface PayInputs {
  rate: PayRate | null;
  kpi: { total: number; grade: GradeKey; locked: boolean } | null;
  /** noOffMonth: the month is over and the employee took no day off at all. */
  attendance: { offUnused: number; unexcusedAbsences: number; noOffMonth?: boolean; absencePenaltyDays?: number; excusedAbsences?: number } | null;
  challengeWon: boolean;
  adjustments: PayAdjustment[];
  /** When set, the base line shows only what has been earned so far this month. */
  accrual?: Accrual | null;
  /** The employee left during this cycle: pay only the days up to his last working day (تصفية). */
  left?: { worked: number; total: number; lastDay: string } | null;
  /** How the restaurant uses the KPI: 'pay' = a bonus line from the grade (default), 'score' = graded but no money, 'off' = no KPI. */
  kpiMode?: KpiPayMode;
  /** The cycle's last day is over: without a KPI bonus to wait for, the month is final then. */
  cycleOver?: boolean;
}
export type KpiPayMode = 'pay' | 'score' | 'off';

/** Days of the cycle up to (and including) the last working day; null when he worked the whole cycle. */
export function leftPart(cycleDays: string[], lastDay: string | null | undefined): { worked: number; total: number; lastDay: string } | null {
  if (!lastDay || !cycleDays.length || lastDay >= cycleDays[cycleDays.length - 1]) return null;
  return { worked: cycleDays.filter((d) => d <= lastDay).length, total: cycleDays.length, lastDay };
}

export interface PayLine { key: string; labelAr: string; amount: number; noteAr?: string }

export interface PayResult {
  hasRate: boolean;
  lines: PayLine[];
  total: number;
  final: boolean;
  kpiBonusEarned: number;
  kpiBonusMax: number;
  /** Motivation: what the next grade would add. */
  nextTier: { gradeAr: string; atScore: number; extra: number } | null;
  accrual: Accrual | null;
}

const GRADE_AR: Record<GradeKey, string> = { excellent: 'ممتاز', very_good: 'جيد جدًا', good: 'جيد', needs_improvement: 'يحتاج إلى تحسين' };
const GRADE_MIN: Record<GradeKey, number> = { excellent: 90, very_good: 80, good: 70, needs_improvement: 0 };
const ORDER: GradeKey[] = ['needs_improvement', 'good', 'very_good', 'excellent'];

export function computePay(i: PayInputs, cfg: PayConfig, gradeMins: Partial<Record<GradeKey, number>> = {}): PayResult {
  const mins = { ...GRADE_MIN, ...gradeMins };
  const lines: PayLine[] = [];
  const rate = i.rate;
  const pays = (i.kpiMode ?? 'pay') === 'pay';
  const base = rate?.base ?? 0, maxBonus = pays ? rate?.kpiBonus ?? 0 : 0;
  const left = rate && i.left ? i.left : null;
  const part = (n: number) => (left ? Math.round((n * left.worked) / left.total) : n);
  const acc = rate && i.accrual && !left ? i.accrual : null;
  if (rate && left) lines.push({ key: 'base', labelAr: 'المرتب (تصفية)', amount: part(base), noteAr: `${left.worked} يوم من ${left.total} — آخر يوم شغل ${left.lastDay} — المرتب كامل ${base}` });
  else if (rate) lines.push(acc
    ? { key: 'base', labelAr: 'يوميتك اللي اتجمعت', amount: acc.earned, noteAr: `${acc.daysDone} يوم من ${acc.daysTotal} × ${acc.perDay} — المرتب كامل ${base}` }
    : { key: 'base', labelAr: 'المرتب الأساسي', amount: base });
  let earned = 0;
  if (rate && maxBonus) {
    if (i.kpi) {
      const share = cfg.bonusTiers[i.kpi.grade] ?? 0;
      earned = part(Math.round((maxBonus * share) / 100));
      lines.push({ key: 'kpi', labelAr: 'حافز الـ KPI', amount: earned, noteAr: `تقييمك ${i.kpi.total}% (${GRADE_AR[i.kpi.grade]}) ← ${share}% من ${maxBonus}${left ? ` × ${left.worked}/${left.total} يوم` : ''}` });
    } else lines.push({ key: 'kpi', labelAr: 'حافز الـ KPI', amount: 0, noteAr: `لسه بيتحسب — الحافز الكامل ${maxBonus}` });
  }
  if (rate && i.attendance) {
    const w = dayWage(base);
    if (cfg.payUnusedOffDays && i.attendance.offUnused > 0) lines.push({ key: 'off', labelAr: 'أيام أجازة ماخدتهاش', amount: i.attendance.offUnused * w, noteAr: `${i.attendance.offUnused} يوم × ${w}` });
    if (cfg.noOffBonusDays > 0 && i.attendance.noOffMonth && !left) lines.push({ key: 'nooff', labelAr: 'مكافأة الالتزام 🎁', amount: Math.round(cfg.noOffBonusDays * w), noteAr: `ماخدتش ولا يوم أجازة طول الشهر ← ${cfg.noOffBonusDays} يوم زيادة هدية` });
    if (cfg.deductUnexcusedAbsence) {
      const n = i.attendance.unexcusedAbsences, pd = i.attendance.absencePenaltyDays ?? n * UNEXCUSED_ABSENCE_PENALTY_DAYS;
      if (n > 0 && pd > 0) lines.push({ key: 'absence', labelAr: 'غياب بدون إذن', amount: -pd * w, noteAr: `${daysAr(n)} غياب ← جزاء ${daysAr(pd)} × ${w}` });
      const ex = (i.attendance.excusedAbsences ?? 0) * EXCUSED_ABSENCE_DAYS;
      if (ex > 0) lines.push({ key: 'absence_excused', labelAr: 'غياب بإذن', amount: -ex * w, noteAr: `${daysAr(ex)} × ${w}` });
    }
  }
  if (i.challengeWon && cfg.challengeBonus > 0) lines.push({ key: 'challenge', labelAr: 'مكافأة تحدي الشهر 🏆', amount: cfg.challengeBonus });
  for (const a of i.adjustments) {
    const k = ADJ_KINDS[a.kind] ?? ADJ_KINDS.other;
    const amt = a.kind === 'other' ? Math.round(a.amount) : k.sign * Math.abs(Math.round(a.amount));
    const base = a.kind === 'penalty' && a.days ? `${daysAr(a.days)}${a.reasonAr ? ` — ${a.reasonAr}` : ''}` : a.reasonAr || '';
    const note = [base, a.byName ? `من: ${a.byName}` : ''].filter(Boolean).join(' · ') || undefined;
    lines.push({ key: `adj_${a.id ?? lines.length}`, labelAr: k.ar, amount: amt, noteAr: note });
  }
  let nextTier: PayResult['nextTier'] = null;
  if (rate && maxBonus && i.kpi && !i.kpi.locked) {
    const idx = ORDER.indexOf(i.kpi.grade);
    for (const g of ORDER.slice(idx + 1)) {
      const extra = Math.round((maxBonus * cfg.bonusTiers[g]) / 100) - earned;
      if (extra > 0) { nextTier = { gradeAr: GRADE_AR[g], atScore: mins[g], extra }; break; }
    }
  }
  return {
    hasRate: !!rate,
    lines,
    total: lines.reduce((s, l) => s + l.amount, 0),
    // With a KPI bonus the month is final once its KPI is locked; without one, once the cycle is over.
    final: pays ? !!i.kpi?.locked : !!(i.kpi?.locked || i.cycleOver),
    kpiBonusEarned: earned,
    kpiBonusMax: maxBonus,
    nextTier,
    accrual: acc,
  };
}
