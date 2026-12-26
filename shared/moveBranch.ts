/**
 * «النقل السريع»: moving one employee or a whole group to another branch. Before anything is saved it says what needs a word
 * first: a code somebody there already has (with a free one to take instead), a supervisor whose people stay behind, duties
 * that belong to the old branch. The saving itself is the same `transferEmployee` the full form uses, one person at a time.
 */
import { codeHolder, type CodedPerson } from './staffCodes';
import { normCode } from './dailySheet';

export interface Mover {
  id: string; fullName: string; branchId: string; accessRole: string; status?: string;
  employeeCode?: string | null; deviceUserId?: string | null; supervisorId?: string | null;
}
export interface MoveRow {
  id: string; name: string;
  /** Can't be moved from here, and why. */
  blocked?: string;
  /** His code, the person who has it there, and a free one he can take. */
  code: string; takenBy?: string; suggested?: string;
  /** The people he supervises who are not moving with him. */
  staying: string[];
  /** His supervisor when he moves too: they stay together. Otherwise he starts there without one. */
  supervisorId: string | null;
}

/** What the server reads as his codes in a branch: his own and his number on its fingerprint device. */
const codesOf = (p: Mover): CodedPerson => ({ id: p.id, name: p.fullName, branchId: p.branchId, codes: [p.employeeCode, p.deviceUserId].filter(Boolean).map(String) });

/** The next number nobody has in the branch: after the biggest one there, so it looks like the rest of its codes. */
export function freeCode(taken: Iterable<string>): string {
  const all = new Set([...taken].map((c) => c.trim()));
  const numbers = [...all].filter((c) => /^\d{1,6}$/.test(c)).map(Number);
  let n = (numbers.length ? Math.max(...numbers) : 100) + 1;
  while (all.has(String(n))) n++;
  return String(n);
}

/** `everyone` = the staff of all branches. The rows come in the order to save them: supervisors before their people. */
export function planMove(ids: string[], everyone: Mover[], to: string, byGm: boolean): MoveRow[] {
  const byId = new Map(everyone.map((p) => [p.id, p]));
  const going = ids.map((id) => byId.get(id)).filter((p): p is Mover => !!p);
  const blockedWhy = (p: Mover) => (p.branchId === to ? 'هو في الفرع ده أصلًا' : p.accessRole === 'gm' ? 'المدير العام مش بيتنقل' : p.accessRole === 'manager' && !byGm ? 'نقل المديرين من المدير العام بس' : undefined);
  const moving = new Set(going.filter((p) => !blockedWhy(p)).map((p) => p.id));
  const people = everyone.map(codesOf);
  const taken = new Set(people.filter((p) => p.branchId === to).flatMap((p) => p.codes).map(normCode));
  const team = (id: string) => everyone.filter((e) => e.supervisorId === id && e.status !== 'suspended');
  const rows = going.map((p): MoveRow => {
    const blocked = blockedWhy(p), code = String(p.employeeCode ?? '');
    const holder = !blocked && code ? codeHolder(people, code, to, p.id) : undefined;
    const twin = !blocked && code && !holder && taken.has(normCode(code)) ? going.find((x) => x.id !== p.id && normCode(x.employeeCode) === normCode(code)) : undefined;
    // Codes that move as they are count as taken there, before a free one is offered to anybody.
    if (!blocked && code && !holder && !twin) taken.add(normCode(code));
    return {
      id: p.id, name: p.fullName, blocked, code, takenBy: holder?.name ?? twin?.fullName, staying: blocked ? [] : team(p.id).filter((e) => !moving.has(e.id)).map((e) => e.fullName),
      supervisorId: p.supervisorId && moving.has(p.supervisorId) ? p.supervisorId : null,
    };
  });
  for (const r of rows) if (r.takenBy) { r.suggested = freeCode(taken); taken.add(r.suggested); }
  const leads = new Set(rows.filter((r) => team(r.id).length).map((r) => r.id));
  return [...rows.filter((r) => leads.has(r.id)), ...rows.filter((r) => !leads.has(r.id))];
}

/** Two people of the group typed the same new code, or one that somebody there has. */
export function codeProblem(rows: MoveRow[], codes: Record<string, string>, everyone: Mover[], to: string): { id: string; text: string } | null {
  const people = everyone.map(codesOf), used = new Map<string, string>();
  for (const r of rows) {
    if (r.blocked) continue;
    const code = (codes[r.id] ?? r.suggested ?? r.code).trim();
    if (!code) { if (r.takenBy) return { id: r.id, text: 'اكتبله كود' }; continue; }
    const holder = codeHolder(people, code, to, r.id);
    if (holder) return { id: r.id, text: `كود ${code} مع ${holder.name} هناك` };
    if (used.has(normCode(code))) return { id: r.id, text: `كود ${code} مكتوب لـ${used.get(normCode(code))} كمان` };
    used.set(normCode(code), r.name);
  }
  return null;
}
