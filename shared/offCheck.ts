/**
 * End-of-month check: the attendance file is the final word, so it is compared with the weekly off-days tables the
 * sections uploaded. Nothing is blocked; the person uploading sees each mismatch with its line number.
 */
import { saturdayOf } from './offSchedule';

const DAY_AR = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
/** e.g. «الأحد 13/12». */
export const dayNameAr = (date: string) => `${DAY_AR[new Date(`${date}T12:00:00Z`).getUTCDay()]} ${Number(date.slice(8))}/${Number(date.slice(5, 7))}`;

export type OffCheckKind = 'came_on_off' | 'off_not_planned' | 'absent_on_off' | 'too_many' | 'no_table';
export interface OffCheck { line: number; code: string; name: string; date: string; kind: OffCheckKind; problem: string }

export interface OffCheckRow { line: number; employeeId: string; code: string; name: string; date: string; month: string; status: 'present' | 'absent' | 'off'; section: string | null }
/** Planned off day, keyed `${employeeId}_${date}`. */
export interface PlannedOff { byName: string; sectionAr: string }

export function crossCheckOff(rows: OffCheckRow[], planned: Map<string, PlannedOff>, tables: Set<string>, allowance: number, sectionAr: (s: string | null) => string): OffCheck[] {
  const out: OffCheck[] = [];
  /** A table covers this person's week when the whole restaurant's or his section's table was uploaded. */
  const covered = (r: OffCheckRow) => { const w = saturdayOf(r.date); return tables.has(w) || (!!r.section && tables.has(`${w}_${r.section}`)); };
  const noTable = new Map<string, OffCheck>();
  const offs = new Map<string, OffCheckRow[]>();
  for (const r of rows) {
    const p = planned.get(`${r.employeeId}_${r.date}`);
    const day = dayNameAr(r.date);
    if (p && r.status === 'present') out.push({ ...pick(r), kind: 'came_on_off', problem: `كان أجازة ${day} في جدول ${p.sectionAr} (رفعه ${p.byName}) وفي الملف حاضر — اتبدّل اليوم؟` });
    if (p && r.status === 'absent') out.push({ ...pick(r), kind: 'absent_on_off', problem: `كان أجازة ${day} في جدول ${p.sectionAr} وفي الملف غياب — المفروض «أجازة»` });
    if (r.status === 'off') {
      offs.set(`${r.employeeId}_${r.month}`, [...(offs.get(`${r.employeeId}_${r.month}`) ?? []), r]);
      if (!p && covered(r)) out.push({ ...pick(r), kind: 'off_not_planned', problem: `أخد أجازة ${day} ومش مكتوبة في جدول الإجازات` });
      if (!covered(r)) {
        const w = saturdayOf(r.date);
        const k = `${w}_${r.section ?? ''}`;
        if (!noTable.has(k)) noTable.set(k, { line: r.line, code: '', name: '', date: w, kind: 'no_table', problem: `مفيش جدول إجازات مترفوع لـ${sectionAr(r.section)} أسبوع ${w} — مش هنقدر نتأكد من أجازات الأسبوع ده` });
      }
    }
  }
  for (const list of offs.values()) {
    if (list.length <= allowance) continue;
    const last = list.sort((a, b) => a.date.localeCompare(b.date))[list.length - 1];
    out.push({ ...pick(last), date: last.month, kind: 'too_many', problem: `أخد ${list.length} أيام أجازة في الشهر والمسموح ${allowance} — زيادة ${list.length - allowance}` });
  }
  // Only flag missing tables when some table was uploaded in this period (a restaurant that doesn't use the tables isn't nagged).
  if (tables.size) out.push(...noTable.values());
  return sortChecks(out);
}

const ORDER: OffCheckKind[] = ['too_many', 'came_on_off', 'off_not_planned', 'absent_on_off', 'no_table'];
/** The most serious first, then as they come in the file. */
export const sortChecks = (list: OffCheck[]) => list.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.line - b.line);

const pick = (r: OffCheckRow) => ({ line: r.line, code: r.code, name: r.name, date: r.date });
