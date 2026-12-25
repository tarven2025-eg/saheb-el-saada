/**
 * Weekly section cup (bar vs floor vs kitchen …) and the manager's weekly report.
 * The cup is fair between big and small sections: it uses averages, not totals.
 */
import { addDays } from './srs';
import { focusGroup, focusOf, type FocusGroup } from './positionFocus';
import { positionById } from './roles';

/** Weeks start on Saturday (the restaurant's week). */
export function weekStart(date: string): string {
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 Sun … 6 Sat
  return addDays(date, -((dow + 1) % 7));
}

export function daysBetween(from: string, to: string): number {
  return Math.max(1, Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1);
}

export interface CEmp { id: string; fullName?: string; positionId?: string | null; accessRole?: string; status?: string; supervisorId?: string | null; branchId?: string }
export interface CDrill { employeeId: string; date: string; status: string; correct?: number; total?: number }
export interface CChecklist { employeeId: string; date: string; kind: string; missing?: string[] }

/** Four teams: الصالة، البار (بار + باريستا)، المطبخ (مطبخ + ستيوارد)، الفطير (فطاطري + حلويات). */
export type CupTeam = 'floor' | 'bar' | 'kitchen' | 'feteer';
export const CUP_TEAMS: Record<CupTeam, string> = { floor: 'الصالة', bar: 'البار', kitchen: 'المطبخ', feteer: 'الفطير' };
export const CUP_ORDER: CupTeam[] = ['floor', 'bar', 'kitchen', 'feteer'];
const TEAM_OF: Partial<Record<FocusGroup, CupTeam>> = { floor: 'floor', cashier: 'floor', bar: 'bar', barista: 'bar', kitchen: 'kitchen', steward: 'kitchen', pastry: 'feteer' };
export const cupTeam = (positionId?: string | null): CupTeam | null => TEAM_OF[focusGroup(positionId)] ?? null;

const learner = (e: CEmp) => e.status === 'active' && !['gm', 'manager'].includes(e.accessRole ?? '');

export interface DeptRow { group: CupTeam; label: string; members: number; trainedDays: number; accuracy: number; participation: number; score: number }

/** Score = 70% accuracy + 30% participation (training days ÷ possible days). */
export function deptBoard(emps: CEmp[], drills: CDrill[], from: string, to: string): DeptRow[] {
  const days = daysBetween(from, to);
  // Every team is always on the board (an empty section shows 0 members) so the staff sees the whole competition.
  const groups = new Map<CupTeam, { members: Set<string>; trained: number; correct: number; total: number }>(CUP_ORDER.map((t) => [t, { members: new Set<string>(), trained: 0, correct: 0, total: 0 }]));
  for (const e of emps.filter(learner)) {
    const g = cupTeam(e.positionId);
    if (!g) continue;
    const x = groups.get(g) ?? { members: new Set(), trained: 0, correct: 0, total: 0 };
    x.members.add(e.id);
    groups.set(g, x);
  }
  for (const d of drills) {
    if (d.status !== 'done' || d.date < from || d.date > to) continue;
    const x = [...groups.values()].find((g) => g.members.has(d.employeeId));
    if (!x) continue;
    x.trained++; x.correct += d.correct ?? 0; x.total += d.total ?? 0;
  }
  return [...groups].map(([group, x]) => {
    const accuracy = x.total ? x.correct / x.total : 0;
    const participation = x.members.size ? Math.min(1, x.trained / (x.members.size * days)) : 0;
    return { group, label: CUP_TEAMS[group], members: x.members.size, trainedDays: x.trained, accuracy: Math.round(accuracy * 100), participation: Math.round(participation * 100), score: Math.round(accuracy * 70 + participation * 30) };
  }).sort((a, b) => Number(b.members > 0) - Number(a.members > 0) || b.score - a.score || b.participation - a.participation || CUP_ORDER.indexOf(a.group) - CUP_ORDER.indexOf(b.group));
}

export type WeeklyTag = 'star' | 'ok' | 'needs_training' | 'lazy';
export const WEEKLY_TAGS: Record<WeeklyTag, string> = { star: 'نجم الأسبوع', ok: 'كويس', needs_training: 'محتاج تدريب', lazy: 'مكسّل' };

export interface WeeklyRow { eid: string; name: string; position: string; group: string; days: number; possible: number; accuracy: number | null; checklists: number; checklistMisses: number; tag: WeeklyTag }

export function weeklyReport(emps: CEmp[], drills: CDrill[], checklists: CChecklist[], from: string, to: string): WeeklyRow[] {
  const possible = daysBetween(from, to);
  return emps.filter(learner).map((e): WeeklyRow => {
    const mine = drills.filter((d) => d.employeeId === e.id && d.status === 'done' && d.date >= from && d.date <= to);
    const c = mine.reduce((s, d) => s + (d.correct ?? 0), 0);
    const t = mine.reduce((s, d) => s + (d.total ?? 0), 0);
    const accuracy = t ? Math.round((c / t) * 100) : null;
    const cl = checklists.filter((x) => x.employeeId === e.id && x.date >= from && x.date <= to);
    const ratio = mine.length / possible;
    const tag: WeeklyTag = ratio <= 0.35 ? 'lazy' : accuracy !== null && accuracy < 60 ? 'needs_training' : ratio >= 0.7 && (accuracy ?? 0) >= 80 ? 'star' : 'ok';
    return { eid: e.id, name: e.fullName ?? '', position: positionById(e.positionId ?? '')?.titleAr ?? '', group: (() => { const t = cupTeam(e.positionId); return t ? CUP_TEAMS[t] : focusOf(e.positionId).labelAr; })(), days: mine.length, possible, accuracy, checklists: cl.length, checklistMisses: cl.reduce((s, x) => s + (x.missing?.length ?? 0), 0), tag };
  }).sort((a, b) => ['lazy', 'needs_training', 'ok', 'star'].indexOf(a.tag) - ['lazy', 'needs_training', 'ok', 'star'].indexOf(b.tag) || a.days - b.days);
}
