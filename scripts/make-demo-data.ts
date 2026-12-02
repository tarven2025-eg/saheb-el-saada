// Builds extra PREVIEW sample data (shifts, attendance, practical scores, KPI) into public/demo/data.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { DEFAULT_SHIFTS, summarizeMonth } from '../shared/attendance';
import { evaluateRow, type SheetStatus } from '../shared/dailySheet';
import { computeKpi, DEFAULT_KPI_CONFIG } from '../shared/kpi';
import { monthDays } from '../shared/dates';

const file = process.argv[2];
const d: Record<string, any> = JSON.parse(readFileSync(file, 'utf8'));
for (const k of Object.keys(d)) if (/^(shifts|attendanceDays|attendancePunches|devices|deviceSyncLogs|practicalScores|leaderboard|dailyStats|dailyTotals|dailyDrills|attendanceUploads|accessRequests)\//.test(k)) delete d[k];
const ts = (s: string) => ({ seconds: Math.floor(Date.parse(s + 'Z') / 1000), nanoseconds: 0 });
for (const s of DEFAULT_SHIFTS) { const { id, ...rest } = s; d[`shifts/${id}`] = rest; }
// Extra sample people so every kind of job can be previewed (supervisor, barista, head barista, steward).
const gmUid = (Object.values(d).find((v: any) => v?.accessRole === 'gm' && v?.uid) as any)?.uid ?? 'demo-gm';
const EXTRA = [
  { id: 'demo_sup', code: 'SS-0008', name: 'سوبرفايزر تجريبي – ياسر', email: 'demo.supervisor@example.com', positionId: 'supervisor', department: 'management', family: 'captain', accessRole: 'supervisor', shiftId: 'morning', supervisorId: null },
  { id: 'demo_hbar', code: 'SS-0009', name: 'هيد باريستا تجريبي – نور', email: 'demo.headbarista@example.com', positionId: 'head_barista', department: 'barista', family: 'bar', accessRole: 'supervisor', shiftId: 'morning', supervisorId: null },
  { id: 'demo_bar', code: 'SS-0010', name: 'باريستا تجريبي – عمر', email: 'demo.barista@example.com', positionId: 'barista', department: 'barista', family: 'bar', accessRole: 'staff', shiftId: 'night', supervisorId: 'demo_hbar' },
  { id: 'demo_stw', code: 'SS-0011', name: 'ستيورد تجريبي – سيد', email: 'demo.steward@example.com', positionId: 'steward', department: 'steward', family: 'busboy', accessRole: 'staff', shiftId: 'night', supervisorId: 'demo_sup' },
];
for (const e of EXTRA) {
  d[`employees/${e.id}`] = {
    employeeCode: e.code, photoURL: null, email: e.email, employmentDate: '2025-09-01', supervisorId: e.supervisorId, shiftId: e.shiftId, weeklyOffDays: [5],
    deviceUserId: null, branchId: 'saada-main', careerLevel: 'trainee', phone: null, notes: null, fullName: e.name, positionId: e.positionId,
    department: e.department, family: e.family, accessRole: e.accessRole, isDemo: true, createdBy: gmUid, uid: `uid_${e.id}`, status: 'active',
  };
  d[`users/uid_${e.id}`] = { photoURL: null, uid: `uid_${e.id}`, displayName: e.name, email: e.email, role: e.accessRole, employeeId: e.id, status: 'active' };
  d[`trainingProgress/${e.id}`] = d[`trainingProgress/${e.id}`] ?? { xp: 120, badges: [], cards: {}, lessonsDone: {}, exercisesDone: {} };
}
const emps = Object.entries(d).filter(([k, v]) => k.startsWith('employees/') && k.split('/').length === 2 && v.accessRole !== 'gm');
const night = (v: any) => /كابتن|سارة|عمر|سيد/.test(v.fullName);
const months = ['2026-11', '2026-12'];
let n = 0;
for (const [k, v] of emps) {
  const eid = k.split('/')[1];
  const shift = DEFAULT_SHIFTS[night(v) ? 1 : 0];
  d[k].shiftId = shift.id; d[k].weeklyOffDays = [5];
  for (const m of months) {
    const days = monthDays(m).filter((x) => x <= '2026-11-30');
    for (const date of days) {
      // Same shape the supervisor's daily Excel sheet produces.
      const wd = new Date(date + 'T00:00:00Z').getUTCDay();
      n++;
      const roll = (n * 7 + eid.length * 3) % 41;
      const status: SheetStatus = wd === 5 ? 'off' : roll === 0 ? 'absent' : roll === 1 || roll === 2 ? 'permission' : 'normal';
      const lateBy = (n * 13) % 11 === 0 ? 25 : (n % 4) * 2;
      const [h] = shift.start.split(':').map(Number);
      const time = status === 'absent' || status === 'off' || roll === 1 ? null : `${String(h).padStart(2, '0')}:${String(status === 'permission' ? 40 : lateBy).padStart(2, '0')}`;
      const day = evaluateRow(date, { time, status }, shift);
      d[`attendanceDays/${eid}_${date}`] = {
        date, employeeId: eid, employeeName: v.fullName, supervisorId: v.supervisorId ?? null, month: date.slice(0, 7),
        shiftId: day.shiftId, scheduledStart: day.scheduledStart, scheduledEnd: null, firstIn: day.firstIn, lastOut: null, punches: [],
        workedMinutes: 0, lateMinutes: day.lateMinutes, earlyLeaveMinutes: 0, overtimeMinutes: 0, status: day.status, flags: day.flags,
        excused: day.excused, corrected: false, correctionIds: [], note: status === 'permission' ? 'استأذن من المشرف' : null, source: 'daily_sheet', uploadedByName: 'كابتن تجريبي – أحمد',
      };
    }
  }
}
// practical scores (entered "outside the site") + KPI for both months
for (const m of months) {
  for (const [k, v] of emps) {
    const eid = k.split('/')[1];
    const base = 30 + ((eid.charCodeAt(0) + eid.charCodeAt(1)) % 18) + (m === '2026-12' ? 2 : 0);
    if (!(m === '2026-12' && /كاشير/.test(v.fullName))) d[`practicalScores/${eid}_${m}`] = { employeeId: eid, employeeName: v.fullName, supervisorId: v.supervisorId ?? null, month: m, score: base, maxPoints: 50, note: '', enteredByName: 'المدير العام' };
    const sessions = Object.entries(d).filter(([p, s]) => p.startsWith('examSessions/') && s.employeeId === eid && s.mode === 'official' && s.status === 'graded');
    const exams = m === '2026-12'
      ? sessions.map(([p, s]) => ({ sessionId: p.split('/')[1], kind: s.kind, percent: s.result.percent, menuCorrect: s.result.menuCorrect, menuTotal: s.result.menuTotal, submittedAt: String(s.submittedAtMs) }))
      : [{ sessionId: 'nov', kind: 'monthly' as const, percent: 55 + (eid.charCodeAt(2) % 35), menuCorrect: 6 + (eid.charCodeAt(3) % 5), menuTotal: 10, submittedAt: '1' }];
    const ps = d[`practicalScores/${eid}_${m}`];
    const att = Object.entries(d).filter(([p, a]) => p.startsWith('attendanceDays/') && a.employeeId === eid && a.month === m).map(([p, a]) => ({ id: p.split('/')[1], ...a }));
    const attendance = att.length ? summarizeMonth(att) : null;
    // Daily training sample: how many worked days he trained and how many answers were right.
    const seedN = eid.charCodeAt(0) + eid.charCodeAt(eid.length - 1);
    const worked = attendance?.presentDays ?? 0;
    const days = Math.max(0, Math.min(worked, Math.round(worked * (0.55 + (seedN % 40) / 100))));
    const total = days * 5;
    const correct = Math.round(total * (0.6 + (seedN % 35) / 100));
    if (days) d[`dailyStats/${eid}_${m}`] = { employeeId: eid, employeeName: v.fullName, supervisorId: v.supervisorId ?? null, month: m, days, correct, total };
    const tot = d[`dailyTotals/${eid}`] ?? { employeeId: eid, supervisorId: v.supervisorId ?? null, days: 0, correct: 0, total: 0 };
    d[`dailyTotals/${eid}`] = { ...tot, days: tot.days + days, correct: tot.correct + correct, total: tot.total + total };
    const result = computeKpi({ exams, academy: { assignedModuleIds: [], results: [] }, practical: [], attendance, daily: { days, correct, total, expectedDays: worked }, manualPractical: ps ? { id: `${eid}_${m}`, score: ps.score, maxPoints: 50 } : null }, DEFAULT_KPI_CONFIG);
    d[`monthlyKPI/${eid}_${m}`] = { employeeId: eid, month: m, result, employeeName: v.fullName, positionId: v.positionId, department: v.department, supervisorId: v.supervisorId ?? null, computedBy: 'demo', computedByName: 'المدير العام', computedAt: ts(`${m}-01T10:00:00`), locked: m === '2026-11', lockedByName: 'المدير العام' };
  }
}
// leaderboard + streaks (XP is motivational only)
const lbRows = emps.map(([k, v], i) => {
  const eid = k.split('/')[1];
  const xp = [520, 410, 380, 260, 190, 140][i % 6];
  const pk = `trainingProgress/${eid}`;
  d[pk] = { xp: 0, badges: [], cards: {}, lessonsDone: {}, exercisesDone: {}, ...(d[pk] ?? {}), xpMonth: '2026-12', xpThisMonth: xp, streak: [6, 3, 0, 2, 1, 0][i % 6], lastActiveDay: '2026-11-30' };
  d[pk].xp = Math.max(d[pk].xp ?? 0, xp);
  return { eid, name: String(v.fullName).replace(/[–-]/g, ' ').split(/\s+/).filter(Boolean).slice(-1)[0], position: '', xp, streak: d[pk].streak, badges: (d[pk].badges ?? []).length };
}).sort((a, b) => b.xp - a.xp);
d['leaderboard/2026-12'] = { month: '2026-12', rows: lbRows };
// Imported from the manager's file but not registered yet + their first sign-in requests (joined with their code).
const created = ts('2026-12-01T10:15:00');
for (const [id, code, name, positionId, family, reqName, match] of [
  ['demo_new1', '112', 'مصطفى عادل حسن', 'waiter', 'waiter', 'مصطفى عادل', 'ok'],
  ['demo_new2', '113', 'كريم سمير فؤاد', 'busser', 'busboy', 'كريم محمود', 'name_mismatch'],
] as const) {
  d[`employees/${id}`] = {
    employeeCode: code, photoURL: null, email: null, employmentDate: null, supervisorId: null, shiftId: null, weeklyOffDays: [], deviceUserId: null, branchId: 'saada-main',
    careerLevel: 'trainee', phone: null, notes: 'مستورد من ملف Excel', fullName: name, positionId, department: 'service', family, accessRole: 'staff', isDemo: true, createdBy: gmUid, uid: null, status: 'unlinked',
  };
  d[`accessRequests/uid_${id}`] = {
    uid: `uid_${id}`, email: `${id}@example.com`, fullName: reqName, employeeCode: code, matchedEmployeeId: id, matchedName: name, match,
    positionId, phone: null, note: '', branchId: 'saada-main', status: 'pending', createdAt: created,
  };
}

writeFileSync(file, JSON.stringify(d));
console.log('ok', Object.keys(d).length);
