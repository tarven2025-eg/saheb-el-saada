import { describe, it, expect } from 'vitest';
import { normalizeArabic, matchesQuery } from '../../shared/arabic';
import { computeBill, DEFAULT_BILLING_POLICY } from '../../shared/billing';
import { newCard, review, isWeak, buildQueue, isMastered } from '../../shared/srs';
import { computeKpi, DEFAULT_KPI_CONFIG, gradeOf, validateKpiConfig, type KpiInputs } from '../../shared/kpi';
import { computeDay, parseAttlog, parseAttendanceCsv, punchId, summarizeMonth, matchShift, type ShiftDef, type Punch } from '../../shared/attendance';
import { buildExam, gradeSession, mulberry32, validateQuestion, type Question } from '../../shared/exam';
import { MENU_ITEMS, MENU_CATEGORIES, MENU_STATS } from '../../shared/data/menu2026';
import { generateMenuQuestions } from '../../shared/menuQuestions';
import { similarItemTraps, mandatoryGuestQuestions } from '../../shared/menuInsights';
import { PRACTICAL_TEMPLATES, scoreAssessment } from '../../shared/practical';
import { POSITIONS, JOB_DESCRIPTIONS, isTrainingOnly } from '../../shared/roles';
import { applyXp, DAILY_XP_CAP, levelOf } from '../../shared/gamification';
import { toCsv } from '../../shared/csv';
import { weeklyActivities } from '../../shared/micro';
import { isoWeek, monthDays } from '../../shared/dates';
import { academySeedQuestions } from '../../shared/academy';

describe('Arabic normalization', () => {
  it('applies the required letter mappings', () => {
    expect(normalizeArabic('أإآ')).toBe('ااا');
    expect(normalizeArabic('شوربة')).toBe('شوربه');
    expect(normalizeArabic('فلاحى')).toBe('فلاحي');
    expect(normalizeArabic('ميلك ڤانيليا')).toBe('ميلك فانيليا');
    expect(normalizeArabic('يُقَدَّم')).toBe('يقدم');
    expect(normalizeArabic('٤ كفتة')).toBe('4 كفته');
  });
  it('matches queries regardless of spelling variants', () => {
    expect(matchesQuery('أم علي سادة', 'ام علي')).toBe(true);
    expect(matchesQuery('شوربة ملوخية', 'ملوخيه')).toBe(true);
    expect(matchesQuery('Molokhia Soup', 'soup')).toBe(true);
    expect(matchesQuery('شوربة عدس', 'فتة')).toBe(false);
  });
});

describe('Menu dataset (official PDF)', () => {
  it('has unique ids and valid categories/prices', () => {
    const ids = new Set(MENU_ITEMS.map((i) => i.id));
    expect(ids.size).toBe(MENU_ITEMS.length);
    for (const i of MENU_ITEMS) {
      expect(MENU_CATEGORIES.some((c) => c.id === i.categoryId)).toBe(true);
      expect(i.price).toBeGreaterThan(0);
      expect(i.page).toBeGreaterThanOrEqual(2);
      expect(i.page).toBeLessThanOrEqual(26);
    }
  });
  it('matches spot-checked prices from the PDF', () => {
    const p = (id: string) => MENU_ITEMS.find((i) => i.id === id)!.price;
    expect(p('oriental_breakfast')).toBe(220);
    expect(p('saheb_el_saada_grill')).toBe(2250);
    expect(p('lamb_shank_vine_leaves')).toBe(1350);
    expect(p('cocktail_blue_pina_colada')).toBe(181);
    expect(p('rice_pudding_classic')).toBe(99);
    expect(p('single_turkish_coffee')).toBe(69);
    expect(p('small_mineral_water')).toBe(35);
  });
  it('reports counts', () => {
    expect(MENU_STATS.items).toBe(210);
    expect(MENU_STATS.addons).toBe(13);
    expect(MENU_STATS.categories).toBe(28);
  });
  it('derives mandatory guest questions from printed choices', () => {
    const chops = MENU_ITEMS.find((i) => i.id === 'grilled_chops')!;
    expect(mandatoryGuestQuestions(chops)[0]).toContain('ضاني');
    const grill = MENU_ITEMS.find((i) => i.id === 'el_saada_grill')!;
    expect(mandatoryGuestQuestions(grill).some((q) => q.includes('فردين'))).toBe(true);
  });
  it('detects similar-item traps (e.g. mango juice vs smoothie)', () => {
    const traps = similarItemTraps();
    expect(traps.some((t) => [t.a.id, t.b.id].sort().join() === ['juice_mango', 'smoothie_mango'].join())).toBe(true);
  });
  it('generates only draft questions that validate', () => {
    const qs = [...generateMenuQuestions(), ...academySeedQuestions()];
    expect(qs.length).toBeGreaterThan(300);
    expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
    for (const q of qs) {
      expect(q.status).toBe('draft');
      expect(validateQuestion(q)).toEqual([]);
    }
  });
});

describe('Billing policy', () => {
  it('computes 12% service and 14% tax on subtotal+service by default', () => {
    const r = computeBill([{ itemId: 'x', nameAr: 'x', unitPrice: 100, qty: 2 }], { guests: 2, attendingShow: false }, DEFAULT_BILLING_POLICY);
    expect(r.subtotal).toBe(200);
    expect(r.service).toBe(24);
    expect(r.tax).toBe(31.36);
    expect(r.total).toBe(255.36);
    expect(r.warnings.some((w) => w.includes('غير معتمدة'))).toBe(true);
  });
  it('supports alternative calculation orders and show fees', () => {
    const pol = { ...DEFAULT_BILLING_POLICY, taxBase: 'subtotal' as const, showFeePerPerson: 50, verified: true };
    const r = computeBill([{ itemId: 'x', nameAr: 'x', unitPrice: 100, qty: 1 }], { guests: 3, attendingShow: true }, pol);
    expect(r.showFee).toBe(150);
    expect(r.service).toBe(12);
    expect(r.tax).toBe(14);
    expect(r.total).toBe(276);
    expect(r.warnings).toEqual([]);
  });
  it('warns when show fee is not configured', () => {
    const r = computeBill([], { guests: 2, attendingShow: true }, DEFAULT_BILLING_POLICY);
    expect(r.showFee).toBe(0);
    expect(r.warnings.some((w) => w.includes('رسوم الحفلة'))).toBe(true);
  });
});

describe('Spaced repetition', () => {
  it('schedules, lapses and detects weak items', () => {
    let c = newCard('2026-11-01');
    c = review(c, 2, '2026-11-01');
    expect(c.due).toBe('2026-11-02');
    c = review(c, 0, '2026-11-02');
    c = review(c, 0, '2026-11-02');
    expect(c.lapses).toBe(2);
    expect(isWeak(c)).toBe(true);
    expect(c.due).toBe('2026-11-02');
  });
  it('masters after consistent correct answers', () => {
    let c = newCard('2026-11-01');
    for (const d of ['2026-11-01', '2026-11-04', '2026-11-11', '2026-11-30']) c = review(c, 2, d);
    expect(isMastered(c)).toBe(true);
  });
  it('prioritises weak due items in the queue', () => {
    const weak = { ...newCard('2026-11-01'), seen: 4, lapses: 3, recent: [0, 0, 1, 0] };
    const q = buildQueue(['a', 'b', 'c'], { b: weak, c: { ...newCard('2026-11-01'), due: '2026-12-30' } }, '2026-11-10', { rand: mulberry32(1) });
    expect(q[0]).toBe('b');
    expect(q).toContain('a');
    expect(q).not.toContain('c');
  });
});

describe('KPI engine', () => {
  const EX = { ...DEFAULT_KPI_CONFIG, theoreticalSource: 'exams' as const };
  const full: KpiInputs = {
    exams: [
      { sessionId: 'm1', kind: 'monthly', percent: 80, menuCorrect: 8, menuTotal: 10, submittedAt: '2026-11-10' },
      { sessionId: 'r1', kind: 'rush', percent: 60, submittedAt: '2026-11-05' },
      { sessionId: 'r2', kind: 'rush', percent: 100, submittedAt: '2026-11-06' },
      { sessionId: 'f1', kind: 'final', percent: 90, submittedAt: '2026-11-20' },
    ],
    academy: { assignedModuleIds: ['a', 'b'], results: [{ moduleId: 'a', firstAttemptPercent: 100 }] },
    practical: [
      { id: 'p1', percent: 80, byCategory: { guest_last: 80 }, countsTowardKpi: true, type: 'monthly' },
      { id: 'p2', percent: 60, byCategory: { guest_last: 60 }, countsTowardKpi: true, type: 'observation' },
      { id: 'p3', percent: 0, byCategory: {}, countsTowardKpi: false, type: 'observation' },
    ],
    attendance: { scheduledDays: 20, presentDays: 19, unexcusedAbsences: 1, lateArrivals: 2, earlyDepartures: 0, unresolvedMissingPunches: 0, lateMinutes: 30, workedMinutes: 9000, overtimeMinutes: 0 },
  };
  it('uses the short daily training for the theoretical half (default)', () => {
    const r = computeKpi({ ...full, daily: { days: 15, correct: 60, total: 75, expectedDays: 20 }, manualPractical: { id: 'm', score: 40, maxPoints: 50 } });
    const by = Object.fromEntries(r.components.map((c) => [c.key, c]));
    expect(by.dailyAccuracy.earnedPoints).toBe(24); // 80% × 30
    expect(by.dailyCommitment.earnedPoints).toBe(7.5); // 75% × 10
    expect(by.examAccuracy).toBeUndefined();
    expect(r.theoretical).toBe(35); // no mission due yet → its weight is spread over the rest (31.5 / 45 × 50)
    // weekly missions: average of the best score per week, a skipped week counts 0
    const wm = computeKpi({ ...full, daily: { days: 15, correct: 60, total: 75, expectedDays: 20 }, missions: [{ week: 'w1', best: 100 }, { week: 'w2', best: null }] });
    expect(wm.components.find((c) => c.key === 'weeklyMission')!.earnedPoints).toBe(5);
    // no training at all while he was expected to train = 0 accuracy (not "not applicable")
    const lazy = computeKpi({ ...full, daily: { days: 0, correct: 0, total: 0, expectedDays: 10 } });
    expect(lazy.components.find((c) => c.key === 'dailyAccuracy')!.rawPercent).toBe(0);
    const capped = computeKpi({ ...full, daily: { days: 25, correct: 5, total: 5, expectedDays: 20 } });
    expect(capped.components.find((c) => c.key === 'dailyCommitment')!.rawPercent).toBe(100);
  });
  it('computes transparent components', () => {
    const r = computeKpi(full, { ...EX, practicalSource: 'assessments' });
    const by = Object.fromEntries(r.components.map((c) => [c.key, c]));
    expect(by.menuMastery.earnedPoints).toBe(12); // 80% of 15
    expect(by.examAccuracy.earnedPoints).toBe(8);
    expect(by.rushHour.earnedPoints).toBe(3); // FIRST attempt only (60%), not the best
    expect(by.academy.earnedPoints).toBe(5); // (100 + 0)/2 × 10
    expect(by.finalExam.earnedPoints).toBe(9);
    expect(by.practicalEvaluations.earnedPoints).toBe(28); // avg 70% × 40 (non-KPI record ignored)
    expect(by.attendance.earnedPoints).toBe(8.6); // (100-10-4)=86% × 10
    expect(r.theoretical).toBe(37);
    expect(r.practical).toBe(36.6);
    expect(r.total).toBe(73.6);
    expect(r.grade).toBe('good');
    expect(r.incomplete).toBe(false);
    expect(r.practicalByCategory.find((c) => c.category === 'guest_last')!.percent).toBe(70);
  });
  it('averages repeated assessments instead of summing (no double counting)', () => {
    const many = { ...full, practical: Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, percent: 70, byCategory: {}, countsTowardKpi: true, type: 'observation' })) };
    const r = computeKpi(many, { ...EX, practicalSource: 'assessments' });
    expect(r.components.find((c) => c.key === 'practicalEvaluations')!.earnedPoints).toBe(28);
  });
  it('renormalizes when data is missing and flags it', () => {
    const r = computeKpi({ exams: [], academy: { assignedModuleIds: [], results: [] }, practical: [{ id: 'p', percent: 100, byCategory: {}, countsTowardKpi: true, type: 'monthly' }], attendance: null }, { ...EX, practicalSource: 'assessments' });
    expect(r.incomplete).toBe(true);
    expect(r.total).toBe(100);
    const z = computeKpi({ exams: [], academy: { assignedModuleIds: [], results: [] }, practical: [{ id: 'p', percent: 100, byCategory: {}, countsTowardKpi: true, type: 'monthly' }], attendance: null }, { ...EX, missingDataPolicy: 'zero', practicalSource: 'assessments' });
    expect(z.total).toBe(50);
  });
  it('uses the manually entered practical score + attendance from the device', () => {
    const noAtt = computeKpi({ ...full, attendance: null, manualPractical: { id: 'm1', score: 40, maxPoints: 50 } });
    const m = noAtt.components.find((c) => c.key === 'practicalManual')!;
    expect(m.maxPoints).toBe(50);
    expect(m.earnedPoints).toBe(40);
    expect(noAtt.components.some((c) => c.key === 'practicalEvaluations' || c.key === 'attendance')).toBe(false);
    const withAtt = computeKpi({ ...full, manualPractical: { id: 'm1', score: 40, maxPoints: 50 } });
    expect(withAtt.components.find((c) => c.key === 'practicalManual')!.maxPoints).toBe(40);
    expect(withAtt.components.find((c) => c.key === 'attendance')!.maxPoints).toBe(10);
    const onlyAtt = computeKpi({ exams: [], academy: { assignedModuleIds: [], results: [] }, practical: [], attendance: full.attendance, manualPractical: null });
    expect(onlyAtt.total).toBeLessThanOrEqual(10);
    const none = computeKpi({ ...full, manualPractical: null });
    expect(none.missing).toContain('التقييم العملي (يُسجَّل خارج الموقع)');
  });
  it('grades and validates config', () => {
    expect(gradeOf(95)).toBe('excellent');
    expect(gradeOf(85)).toBe('very_good');
    expect(gradeOf(70)).toBe('good');
    expect(gradeOf(69.9)).toBe('needs_improvement');
    expect(validateKpiConfig(DEFAULT_KPI_CONFIG)).toEqual([]);
    expect(validateKpiConfig({ ...DEFAULT_KPI_CONFIG, practicalPoints: 60 }).length).toBe(1);
  });
});

describe('Attendance engine', () => {
  const day: ShiftDef = { id: 'd', nameAr: 'صباحي', start: '09:00', end: '17:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 30, overtimeAfterMinutes: 15 };
  const night: ShiftDef = { id: 'n', nameAr: 'ليلي', start: '18:00', end: '02:00', graceMinutes: 10, earlyLeaveGraceMinutes: 5, breakMinutes: 0, overtimeAfterMinutes: 15 };
  const P = (ts: string, type: Punch['type'] = 'unknown'): Punch => ({ deviceId: 'D1', deviceUserId: '7', ts, type, source: 'zk_adms' });

  it('calculates late arrival, early departure and worked hours', () => {
    const r = computeDay('2026-11-10', day, [P('2026-11-10T09:25:00', 'in'), P('2026-11-10T16:30:00', 'out')]);
    expect(r.status).toBe('present');
    expect(r.lateMinutes).toBe(25);
    expect(r.earlyLeaveMinutes).toBe(30);
    expect(r.workedMinutes).toBe(425 - 30);
  });
  it('respects grace period and calculates overtime', () => {
    const r = computeDay('2026-11-10', day, [P('2026-11-10T09:08:00'), P('2026-11-10T18:30:00')]);
    expect(r.lateMinutes).toBe(0);
    expect(r.overtimeMinutes).toBe(82);
  });
  it('supports overnight shifts', () => {
    const r = computeDay('2026-11-10', night, [P('2026-11-10T18:05:00', 'in'), P('2026-11-11T02:10:00', 'out')]);
    expect(r.status).toBe('present');
    expect(r.workedMinutes).toBe(485);
    expect(r.lateMinutes).toBe(0);
    expect(r.flags.some((f) => f.includes('ليلية'))).toBe(true);
  });
  it('detects missing punches, absences and double taps', () => {
    expect(computeDay('2026-11-10', day, [P('2026-11-10T09:00:00', 'in')]).status).toBe('missing_out');
    expect(computeDay('2026-11-10', day, []).status).toBe('absent');
    const dbl = computeDay('2026-11-10', day, [P('2026-11-10T09:00:00'), P('2026-11-10T09:01:00'), P('2026-11-10T17:00:00')]);
    expect(dbl.status).toBe('present');
    expect(dbl.punches.length).toBe(2);
  });
  it('produces deterministic punch ids (duplicate prevention)', () => {
    expect(punchId(P('2026-11-10T09:00:00'))).toBe(punchId(P('2026-11-10T09:00:00')));
    expect(punchId(P('2026-11-10T09:00:00'))).not.toBe(punchId(P('2026-11-10T09:00:01')));
  });
  it('matches shifts and summarizes the month', () => {
    expect(matchShift('2026-11-10', [P('2026-11-10T17:50:00')], [day, night])?.id).toBe('n');
    const days = [
      computeDay('2026-11-10', day, [P('2026-11-10T09:30:00'), P('2026-11-10T17:00:00')]),
      { ...computeDay('2026-11-11', day, []), excused: true },
      { ...computeDay('2026-11-12', day, []), id: 'd12' },
      { ...computeDay('2026-11-13', day, []), id: 'd13' },
    ];
    const s = summarizeMonth(days, 0);
    expect(s.lateArrivals).toBe(1);
    expect(s.unexcusedAbsences).toBe(2);
    expect(s.absencePenaltyDays).toBe(6);
    expect(s.excusedAbsences).toBe(1);
    expect(s.scheduledDays).toBe(4);
    // The manager lowered one day to a single day and removed the other.
    expect(summarizeMonth([days[0], days[1], { ...days[2], penaltyDays: 1 }, { ...days[3], penaltyDays: 0 }], 0).absencePenaltyDays).toBe(1);
    // Monthly day-off allowance: the first absences count as the day off, unused days are paid.
    const w = summarizeMonth(days, 1);
    expect(w.offDays).toBe(1);
    expect(w.offFromAbsenceIds).toEqual(['d12']);
    expect(w.unexcusedAbsences).toBe(1);
    expect(w.absencePenaltyDays).toBe(3);
    expect(w.offUnused).toBe(0);
    const four = summarizeMonth(days);
    expect(four.unexcusedAbsences).toBe(0);
    expect(four.offDays).toBe(2);
    expect(four.offUnused).toBe(2);
  });
  it('parses ADMS ATTLOG and CSV exports', () => {
    const a = parseAttlog('7\t2026-11-10 09:00:12\t0\t1\t0\n8\t2026-11-10 09:05:00\t1\t1\t0\nbad line', 'SN123');
    expect(a.punches.length).toBe(2);
    expect(a.punches[0].type).toBe('in');
    expect(a.errors.length).toBe(1);
    const c = parseAttendanceCsv('﻿AC-No.,Name,Time,State\n7,Ali,2026/11/10 09:00,C/In\n7,Ali,10-11-2026 05:10 PM,C/Out');
    expect(c.errors).toEqual([]);
    expect(c.punches[1].ts).toBe('2026-11-10T17:10:00');
    expect(c.punches[1].type).toBe('out');
  });
});

describe('Exam builder & grader', () => {
  const mk = (id: string, competency: string, difficulty: 1 | 2 | 3, status: Question['status'] = 'approved'): Question => ({
    id, type: 'mcq', roles: ['all'], competency, difficulty, prompt: id, choices: ['a', 'b', 'c', 'd'], correct: 2,
    explanation: 'x', reference: 'r', status, author: 't', lastReviewedAt: null,
  });
  const bank = [
    ...Array.from({ length: 10 }, (_, i) => mk(`m1_${i}`, 'menu', 1)),
    ...Array.from({ length: 10 }, (_, i) => mk(`m3_${i}`, 'menu', 3)),
    ...Array.from({ length: 5 }, (_, i) => mk(`s_${i}`, 'service', 2)),
    mk('draft', 'menu', 1, 'draft'),
  ];
  const tpl = { pools: [{ competency: 'menu', difficulty: 1 as const, count: 3 }, { competency: 'menu', difficulty: 3 as const, count: 2 }, { competency: 'service', count: 2 }], shuffleChoices: true, roleFamilies: ['all' as const] };
  it('keeps topic/difficulty distribution and never uses drafts', () => {
    const r = buildExam(bank, tpl, mulberry32(42));
    expect(r.questions.length).toBe(7);
    expect(r.questions.filter((q) => q.competency === 'menu' && q.difficulty === 1).length).toBe(3);
    expect(r.questions.filter((q) => q.difficulty === 3).length).toBe(2);
    expect(r.questions.some((q) => q.qid === 'draft')).toBe(false);
    expect(r.shortages).toEqual([]);
  });
  it('creates a different version when previous questions are avoided', () => {
    const a = buildExam(bank, tpl, mulberry32(1));
    const b = buildExam(bank, tpl, mulberry32(2), new Set(a.questions.map((q) => q.qid)));
    const overlap = b.questions.filter((q) => a.questions.some((x) => x.qid === q.qid)).length;
    expect(overlap).toBeLessThanOrEqual(2); // only the small service pool may repeat
    expect(a.versionId).not.toBe(b.versionId);
  });
  it('grades against shuffled choices on the server key', () => {
    const r = buildExam(bank, tpl, mulberry32(7));
    const answers: Record<string, number> = {};
    r.questions.forEach((q, i) => {
      const k = r.key[i];
      const shownIdx = k.choiceOrder!.indexOf(2);
      answers[q.qid] = i === 0 ? (shownIdx + 1) % 4 : shownIdx;
    });
    const g = gradeSession(r.questions, r.key, answers);
    expect(g.correctCount).toBe(6);
    expect(g.percent).toBeCloseTo(85.7, 1);
  });
  it('reports shortages', () => {
    const r = buildExam(bank, { ...tpl, pools: [{ competency: 'haccp', count: 3 }] }, mulberry32(3));
    expect(r.shortages.length).toBe(1);
  });
});

describe('Roles, templates & misc', () => {
  it('loads all 30 job descriptions + GM + kitchen (training only) positions', () => {
    expect(JOB_DESCRIPTIONS.length).toBe(30);
    expect(POSITIONS.length).toBe(33);
    expect(JOB_DESCRIPTIONS.every((j) => j.duties.length > 0 && j.kpisList.length > 0)).toBe(true);
    expect(isTrainingOnly('kitchen', 'saada') && !isTrainingOnly('kitchen', 'other') && !isTrainingOnly('feteer_maker', 'saada')).toBe(true);
  });
  it('practical templates have weights summing to 100 and score correctly', () => {
    for (const t of PRACTICAL_TEMPLATES) expect(Math.round(t.competencies.reduce((s, c) => s + c.weight, 0))).toBe(100);
    const w = PRACTICAL_TEMPLATES.find((t) => t.id === 'waiter')!;
    const s = scoreAssessment(w.competencies, w.competencies.map((c) => ({ competencyId: c.id, rating: 4 })));
    expect(s.percent).toBe(80);
    const partial = scoreAssessment(w.competencies, [{ competencyId: 'teamwork', rating: 5 }]);
    expect(partial.percent).toBe(100);
  });
  it('caps daily XP', () => {
    let s = { xp: 0, xpDay: '2026-11-30', xpToday: 0 };
    s = applyXp(s, 300, '2026-11-30');
    const r = applyXp(s, 300, '2026-11-30');
    expect(r.xpToday).toBe(DAILY_XP_CAP);
    expect(r.capped).toBe(true);
    expect(applyXp(r, 50, '2026-12-01').granted).toBe(50);
    expect(levelOf(1600).level).toBe(3);
  });
  it('writes CSV with BOM and escaping', () => {
    expect(toCsv([['الاسم', 'a,b'], ['x"y', 1]])).toBe('﻿الاسم,"a,b"\r\n"x""y",1');
  });
  it('generates weekly micro-training and date helpers', () => {
    const a = weeklyActivities('2026-W48', 'waiter', ['desserts']);
    expect(a[0].refId).toBe('desserts');
    expect(a.length).toBe(5);
    expect(a.every((x) => x.minutes >= 6 && x.minutes <= 15)).toBe(true);
    expect(isoWeek('2026-11-30')).toBe('2026-W49');
    expect(monthDays('2026-02').length).toBe(28);
  });
});
