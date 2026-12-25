/**
 * Staff codes. Every branch numbers its own staff, so code 101 can be one person in the main branch and somebody else in
 * the next one. Inside a branch a code has one owner; between branches the full name says who is meant. When the code and
 * the name don't lead to the same person nobody is guessed: the site says what doesn't fit.
 */
import { matchSheetEmployee, nameTokens, namesMatch, normCode, type MatchEmp } from './dailySheet';

export interface CodedPerson extends MatchEmp {
  branchId: string;
  /** His own code and his number on the branch's fingerprint device. */
  codes: string[];
  /** "Possible codes": the staff file wasn't sure which one is his. */
  alt?: string[];
  /** Already has an account. */
  linked?: boolean;
}

export const NOT_ON_SITE = 'مش متسجل في الموقع';

const owns = (p: CodedPerson, want: string) => p.codes.some((c) => normCode(c) === want);
const maybeHis = (p: CodedPerson, want: string) => (p.alt ?? []).some((c) => normCode(c) === want);

/** Who has this code in the branch already (leave out `exceptId`: a person keeps his own code). */
export function codeHolder<T extends CodedPerson>(people: T[], code: unknown, branchId: string, exceptId?: string): T | undefined {
  const want = normCode(code);
  return want ? people.find((p) => p.id !== exceptId && p.branchId === branchId && owns(p, want)) : undefined;
}

/** «الاسم بالكامل»: a first name alone doesn't confirm anybody. */
export const isFullName = (name: unknown) => nameTokens(name).length > 1;

/** 2 = one name is all inside the other, 1 = the same person with a part written differently, 0 = somebody else. */
export function nameFit(typed: string, name: string): 0 | 1 | 2 {
  if (!namesMatch(typed, name)) return 0;
  const a = nameTokens(typed), b = nameTokens(name);
  return a.every((t) => b.includes(t)) || b.every((t) => a.includes(t)) ? 2 : 1;
}

/**
 * The record an employee means when he joins with a code and his full name. The name decides; between two people it fits
 * equally the branch he is joining comes first, then a record nobody took yet, then the one whose own code it is.
 * Still equal → ambiguous (a manager decides). Nobody by that name → the closest one, and the caller refuses the name.
 */
export function findJoiner<T extends CodedPerson>(people: T[], code: unknown, fullName: string, branchId: string): { person: T; ambiguous: boolean; viaAlt: boolean } | undefined {
  const want = normCode(code);
  if (!want) return undefined;
  const all = people.filter((p) => owns(p, want) || maybeHis(p, want));
  if (!all.length) return undefined;
  const typed = nameTokens(fullName);
  const rank = (p: T) => [nameFit(fullName, p.name), +(p.branchId === branchId), +!p.linked, +owns(p, want)];
  // Nobody has that name: whoever really owns the code (here first), else the possible owner sharing most of the name.
  const closest = (p: T) => [+owns(p, want), +(p.branchId === branchId), +!p.linked, nameTokens(p.name).filter((t) => typed.includes(t)).length];
  const named = all.filter((p) => nameFit(fullName, p.name) > 0);
  const by = named.length ? rank : closest;
  const [first, second] = (named.length ? named : all).map((p) => ({ p, r: by(p) })).sort((x, y) => { const i = x.r.findIndex((v, k) => v !== y.r[k]); return i < 0 ? 0 : y.r[i] - x.r[i]; });
  return { person: first.p, ambiguous: named.length > 0 && !!second && second.r.join() === first.r.join(), viaAlt: !owns(first.p, want) };
}

export interface SheetHit { id?: string; /** why nobody was picked */ reason?: string; /** found by his code, but the file calls him something else */ warn?: string }

/**
 * Finds the person each row of a file means: by code, confirmed by the name when the row has one; without a known code, by
 * the name alone. `others` = the people of the branches that aren't on screen, so a row of theirs never lands on somebody here.
 */
export function sheetFinder(people: CodedPerson[], others: CodedPerson[] = []): (row: { code?: string; name?: string; job?: string }) => SheetHit {
  const own = new Map<string, CodedPerson[]>(), alt = new Map<string, CodedPerson[]>();
  const put = (m: typeof own, code: string, p: CodedPerson) => { const c = normCode(code), had = m.get(c) ?? []; if (c && !had.includes(p)) m.set(c, [...had, p]); };
  for (const p of people) { p.codes.forEach((c) => put(own, c, p)); (p.alt ?? []).forEach((c) => put(alt, c, p)); }
  /** Whoever has the code on screen. A possible code counts only when nobody else of his branch has it. */
  const holders = (code: string) => {
    const sure = own.get(code) ?? [], maybe = alt.get(code) ?? [];
    return [...sure, ...maybe.filter((p) => !sure.includes(p) && ![...sure, ...maybe].some((x) => x !== p && x.branchId === p.branchId))];
  };
  const seen = new Map<string, { id: string | null; reason?: string }>();
  const byName = (name: string, job: string | undefined, list: CodedPerson[]) => {
    const k = `${list === people ? 'here' : 'away'}|${nameTokens(name).join(' ')}|${job ?? ''}`;
    if (!seen.has(k)) seen.set(k, matchSheetEmployee(name, job, list));
    return seen.get(k)!;
  };
  const isHim = (name: string, p: CodedPerson) => namesMatch(name, p.name) || !!matchSheetEmployee(name, undefined, [p]).id;
  const names = (list: CodedPerson[]) => list.slice(0, 3).map((p) => `«${p.name}»`).join(' و');

  return ({ code, name = '', job }) => {
    const held = code ? holders(normCode(code)) : [];
    if (!name.trim()) return held.length === 1 ? { id: held[0].id } : { reason: held.length ? `الكود ده ل${held.length === 2 ? 'اتنين' : 'أكتر من واحد'}: ${names(held)}. اكتب الاسم جنب الكود` : NOT_ON_SITE };
    if (!held.length) { const m = byName(name, job, people); return m.id ? { id: m.id } : { reason: m.reason }; }
    const him = held.filter((p) => isHim(name, p));
    if (him.length === 1) return { id: him[0].id };
    if (him.length) { const m = matchSheetEmployee(name, job, him); return m.id ? { id: m.id } : { reason: `الكود والاسم ينفعوا ل${names(him)}. اكتب الاسم بالكامل${him.some((p) => p.branchId !== him[0].branchId) ? '، أو اختار الفرع من فوق وارفع ملفه لوحده' : ''}` }; }
    // The code is one person's and the name is somebody else's: never guessed.
    const m = byName(name, job, people);
    if (m.id) return { reason: `الكود بتاع ${names(held)}، والاسم بتاع ${names(people.filter((p) => p.id === m.id))}` };
    if (m.reason !== NOT_ON_SITE || held.length > 1) return { reason: `الكود بتاع ${names(held)}، والاسم ${held.length > 1 ? 'مش لحد فيهم' : 'مش اسمه'}` };
    if (isFullName(name) && byName(name, job, others).reason !== NOT_ON_SITE) return { reason: `الاسم من فرع تاني، والكود هنا بتاع ${names(held)}` };
    return { id: held[0].id, warn: `الكود بتاع «${held[0].name}»` }; // a nickname, or a name spelled another way
  };
}
