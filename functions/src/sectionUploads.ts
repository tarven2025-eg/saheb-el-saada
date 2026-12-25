/**
 * Who uploads the weekly off-days table and the advances sheet, per section, and the reminders when it is late.
 *
 * - The GM (and whoever holds the old restaurant-wide duty) uploads for the whole restaurant, or for one section.
 * - A section uploader (its managers, or the person the GM named with `sectionDuty`) uploads his section's off-days only.
 * - The advances sheet is restaurant-wide: only the control desk (or whoever holds the advances duty) and the GM.
 * - Late off-days table (Saturday passed, nothing uploaded for this week): a nudge to the section's uploaders
 *   every 3 hours from noon, and a daily summary to the GM.
 * - Advances day (the 15th): nudges to the control desk until the sheet is in (or it said "no advances").
 *
 * A restaurant with several branches has one table and one sheet per branch: whoever isn't management uploads for the
 * people of his own branch, and the GM for the branch he picked (see stayInOwnBranch and withScope in common.ts).
 */
import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, notifyRole, today, scheduled, currentRid, tenantRoot, type Caller, assertInCallerBranch, assertAllBranches, allEmployees, branchNames, branchesInView, branchOfData, callerBranch, stayInOwnBranch } from './common';
import type { DocumentSnapshot } from 'firebase-admin/firestore';
import { atLeast, isSaadaRules } from '../../shared/roles';
import { dutiesOf } from '../../shared/duties';
import { SECTIONS, UPLOAD_SECTIONS, ADVANCES_DAY, OFF_NUDGES, ADV_NUDGES, isSectionId, sectionOf, uploadSectionsOf, type SectionId } from '../../shared/sections';
import { saturdayOf } from '../../shared/offSchedule';
import { monthKey } from '../../shared/dates';
import { branchDocId } from '../../shared/branchScope';

const ACTIVE = ['active', 'invited', 'unlinked'];
export type UploadKind = 'off' | 'adv';

export interface UploadScope {
  c: Caller;
  /** May upload for the whole restaurant (GM / old restaurant-wide duty). */
  whole: boolean;
  /** Sections this person uploads for. */
  mine: SectionId[];
  /** The section this request is for; null = the whole restaurant. */
  section: SectionId | null;
  /** GM: may upload advances any day. */
  anyDay: boolean;
}

/** Section uploads only exist where sections are on (Saheb El Saada); elsewhere everything stays restaurant-wide. */
export const sectionsOn = () => isSaadaRules(currentRid());

export async function uploadScope(r: Parameters<typeof callerOf>[0], kind: UploadKind, wanted?: unknown): Promise<UploadScope> {
  const c = callerOf(r);
  const me = c.eid ? await db.collection('employees').doc(c.eid).get() : null;
  const data = (me?.exists ? me.data() : undefined) as Record<string, unknown> | undefined;
  const duties = dutiesOf(data as never);
  // The control desk uploads the advances sheet — but not a control-desk person who manages a section
  // (advances stay off a section manager's hands unless the GM names him for them).
  const controlDesk = data?.positionId === 'control' && (atLeast(c.role, 'manager') || !isSectionId(data?.managesSection));
  const whole = c.role === 'gm' || (kind === 'off' ? duties.includes('off_schedule') : controlDesk || duties.includes('advances'));
  const mine = kind === 'off' && sectionsOn() && data && ACTIVE.includes(String(data.status)) ? uploadSectionsOf(data) : [];
  if (!whole && !mine.length) {
    throw new HttpsError('permission-denied', kind === 'off' ? 'رفع جدول الإجازات مش متعيّنلك. اطلبه من المدير العام.' : 'ورقة السلف بيرفعها الكنترول بس.');
  }
  let section: SectionId | null = null;
  if (sectionsOn() && isSectionId(wanted) && UPLOAD_SECTIONS.includes(wanted)) {
    if (!whole && !mine.includes(wanted)) throw new HttpsError('permission-denied', `إنت مش مسؤول عن قسم ${SECTIONS[wanted].ar}.`);
    section = wanted;
  } else if (!whole) section = mine[0];
  await stayInOwnBranch(c);
  return { c, whole, mine, section, anyDay: c.role === 'gm' };
}

/**
 * The branches a sheet is about: the branch on screen (or his own), else the branches of the people in it. A sheet only
 * ever replaces what was saved for those branches.
 */
export const sheetBranches = (people: Pick<DocumentSnapshot, 'data'>[]): Set<string> => { const b = callerBranch(); return new Set(b ? [b] : people.map((p) => branchOfData(p.data()))); };
/** Which branch each person works in (people who left the restaurant count in the main one). */
export async function branchOfPeople(): Promise<(employeeId: string) => string> {
  const by = new Map((await allEmployees().get()).docs.map((d) => [d.id, branchOfData(d.data())]));
  return (id) => by.get(id) ?? branchOfData(null);
}
type SheetCol = 'offScheduleUploads' | 'advancesUploads';
/** Where a branch keeps the note that its table / sheet is in. */
export const sheetNote = (col: SheetCol, base: string, branch: string) => db.collection(col).doc(branchDocId(base, branch));
/** The branches on screen that have people working in them: a branch that hasn't hired yet owes no table and no sheet. */
async function staffedBranches(staff: DocumentSnapshot[]) {
  const all = await branchesInView();
  if (all.length === 1) return all;
  const has = new Set(staff.filter((d) => d.get('accessRole') !== 'gm').map((d) => branchOfData(d.data())));
  const open = all.filter((b) => has.has(b));
  return open.length ? open : all.slice(0, 1);
}
const activeStaff = async (): Promise<DocumentSnapshot[]> => (await db.collection('employees').where('status', 'in', ACTIVE).get()).docs;
/** Are there no advances this month in any of the branches on screen? */
export async function noAdvances(base: string, staff: DocumentSnapshot[]) {
  const notes = await db.getAll(...(await staffedBranches(staff)).map((b) => sheetNote('advancesUploads', base, b)));
  return notes.every((d) => d.exists && !!d.get('none'));
}
/** Who uploaded this off-days table (the last one, when several branches are on screen) and how many people are in it. */
export async function offUpload(base: string) {
  const docs = (await db.getAll(...(await branchesInView()).map((b) => sheetNote('offScheduleUploads', base, b)))).filter((d) => d.exists);
  if (!docs.length) return null;
  const last = docs.reduce((a, b) => ((b.get('uploadedAt')?.toMillis?.() ?? 0) > (a.get('uploadedAt')?.toMillis?.() ?? 0) ? b : a));
  return { byName: last.get('byName') as string, employees: docs.reduce((n, d) => n + Number(d.get('employees') ?? 0), 0), fileName: last.get('fileName') as string };
}

export const advancesDay = () => Number(today().slice(8, 10)) === ADVANCES_DAY;

/** Active staff of one section (no GM). */
export const sectionMembers = <T extends DocumentSnapshot>(emps: T[], s: SectionId): T[] => emps.filter((e) => sectionOf(e.data() ?? {}) === s);

/** The section's name in a sentence. */
export const secAr = (s: SectionId) => SECTIONS[s].ar;

/** `whole` = it came with a table / sheet of the whole branch, not the section's own. */
interface Status {
  section: SectionId;
  off: { byName: string; employees: number | null; whole?: boolean } | null;
  adv: { byName: string; rows: number | null; none: boolean; whole?: boolean } | null;
}
/** One branch's upload status this week / this month, per section. */
async function branchStatus(weekStart: string, month: string, branch: string): Promise<Status[]> {
  const ids = UPLOAD_SECTIONS.flatMap((s) => [sheetNote('offScheduleUploads', `${weekStart}_${s}`, branch), sheetNote('advancesUploads', `${month}_${s}`, branch)]);
  const [wholeOff, wholeAdv, ...docs] = await db.getAll(sheetNote('offScheduleUploads', weekStart, branch), sheetNote('advancesUploads', month, branch), ...ids);
  return UPLOAD_SECTIONS.map((s, i) => {
    const off = docs[i * 2], adv = docs[i * 2 + 1];
    return {
      section: s,
      off: off.exists ? { byName: off.get('byName') as string, employees: off.get('employees') as number } : wholeOff.exists ? { byName: wholeOff.get('byName') as string, employees: null, whole: true } : null,
      adv: adv.exists ? { byName: adv.get('byName') as string, rows: adv.get('rows') as number, none: !!adv.get('none') } : wholeAdv.exists ? { byName: wholeAdv.get('byName') as string, rows: null, none: !!wholeAdv.get('none'), whole: true } : null,
    };
  });
}

const names = (xs: { byName: string }[]) => [...new Set(xs.map((x) => x.byName))].join(' و');
/**
 * Upload status per section for the branches on screen. With several branches a section's table is in only when every
 * branch that has people in it uploaded its own.
 */
export async function uploadStatus(weekStart: string, month: string, people: DocumentSnapshot[]): Promise<Status[]> {
  const branches = await staffedBranches(people);
  const all = await Promise.all(branches.map((b) => branchStatus(weekStart, month, b)));
  if (all.length === 1) return all[0];
  return UPLOAD_SECTIONS.map((section, i) => {
    const has = branches.map((b) => sectionMembers(people, section).some((p) => branchOfData(p.data()) === b));
    const mine = all.map((x) => x[i]).filter((_, k) => has[k]);
    const off = mine.map((x) => x.off).filter((x) => x !== null), adv = mine.map((x) => x.adv).filter((x) => x !== null);
    const done = <T,>(xs: T[]) => xs.length > 0 && xs.length === mine.length;
    return {
      section,
      off: done(off) ? { byName: names(off), employees: off.some((x) => x.employees === null) ? null : off.reduce((n, x) => n + (x.employees ?? 0), 0) } : null,
      adv: done(adv) ? { byName: names(adv), rows: adv.some((x) => x.rows === null) ? null : adv.reduce((n, x) => n + (x.rows ?? 0), 0), none: adv.every((x) => x.none) } : null,
    };
  });
}

function uploaders(people: DocumentSnapshot[]) {
  const by = new Map<SectionId, DocumentSnapshot[]>();
  for (const d of people) for (const s of uploadSectionsOf(d.data() ?? {})) by.set(s, [...(by.get(s) ?? []), d]);
  return by;
}

/** GM: name (or clear) the person who uploads a section's weekly off-days table. */
export const setSectionDuty = callable<{ employeeId: string; section: string | null }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  assertAllBranches();
  const s = r.data.section;
  if (s !== null && !(isSectionId(s) && UPLOAD_SECTIONS.includes(s))) throw new HttpsError('invalid-argument', 'اختار القسم.');
  const ref = db.collection('employees').doc(String(r.data.employeeId ?? ''));
  const emp = await ref.get();
  if (emp.exists) assertInCallerBranch(emp.id, emp.data());
  if (!emp.exists || !ACTIVE.includes(emp.get('status'))) throw new HttpsError('not-found', 'الموظف غير موجود أو مش شغال');
  if (emp.get('accessRole') === 'gm') throw new HttpsError('failed-precondition', 'المدير العام بيرفع لكل الأقسام أصلًا.');
  const prev = emp.get('sectionDuty') ?? null;
  await ref.update({ sectionDuty: s, updatedAt: FieldValue.serverTimestamp() });
  await ref.collection('history').add({ type: 'updated', detailsAr: s ? `مسؤول عن رفع جدول إجازات قسم ${secAr(s)}` : 'اتشال من مسؤولية رفع جدول الإجازات', data: { prev, sectionDuty: s }, byUid: c.uid, byName: c.name, at: FieldValue.serverTimestamp() });
  await audit(c, 'section.duty', 'employee', emp.id, { prev, sectionDuty: s });
  if (s) await notify(emp.get('uid'), `بقيت مسؤول عن قسم ${secAr(s)} 📋`, `كل أسبوع ترفع جدول إجازات ${secAr(s)} — أول ما يتحفظ كل واحد بيوصله يوم أجازته.`, '/off-schedule', 'info');
  return { ok: true };
});

/** Advances day: the control desk says there are no advances this month (so the reminders stop). */
export const markNoAdvances = callable<{ section?: string }, { ok: true }>(async (r) => {
  const sc = await uploadScope(r, 'adv', r.data.section);
  if (!sc.anyDay && !advancesDay()) throw new HttpsError('failed-precondition', `رفع ورقة السلف بيبقى يوم ${ADVANCES_DAY} في الشهر بس.`);
  const month = monthKey(today());
  const branches = await staffedBranches(await activeStaff());
  const notes = await db.getAll(...branches.map((b) => sheetNote('advancesUploads', sc.section ? `${month}_${sc.section}` : month, b)));
  const open = notes.map((d, i) => ({ d, branchId: branches[i] })).filter((x) => !x.d.exists || x.d.get('none'));
  if (!open.length) throw new HttpsError('failed-precondition', 'ورقة سلف الشهر ده مترفوعة بالفعل.');
  await Promise.all(open.map(({ d, branchId }) => d.ref.set({ month, section: sc.section, branchId, rows: 0, total: 0, none: true, byUid: sc.c.uid, byName: sc.c.name, uploadedAt: FieldValue.serverTimestamp() })));
  await audit(sc.c, 'pay.advances_none', 'payroll', month, { section: sc.section, branches: open.map((x) => x.branchId) });
  return { ok: true };
});

/** What the upload pages show: which sections this person uploads for and where each one stands. */
export const sectionUploadInfo = callable<{ weekStart?: string }, unknown>(async (r) => {
  const c = callerOf(r);
  const me = c.eid ? await db.collection('employees').doc(c.eid).get() : null;
  const data = me?.exists ? me.data() : undefined;
  const mine = sectionsOn() && data && ACTIVE.includes(String(data.status)) ? uploadSectionsOf(data) : [];
  const t = today();
  const weekStart = typeof r.data.weekStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.data.weekStart) ? r.data.weekStart : saturdayOf(t);
  const all = c.role === 'gm' || c.role === 'manager';
  if (!sectionsOn() || (!all && !mine.length)) return { on: sectionsOn(), mine: [], sections: [] };
  await stayInOwnBranch(c);
  const staff = await activeStaff();
  const status = await uploadStatus(weekStart, monthKey(t), staff.filter((d) => d.get('accessRole') !== 'gm'));
  const people = uploaders(staff);
  const control = all ? await controlInfo(monthKey(t), staff) : null;
  return {
    on: true, mine, weekStart, month: monthKey(t), advancesDay: advancesDay(), control,
    sections: status.filter((x) => all || mine.includes(x.section)).map((x) => ({ ...x, uploaders: (people.get(x.section) ?? []).map((d) => ({ id: d.id, name: d.get('fullName') as string, linked: !!d.get('uid'), duty: d.get('sectionDuty') === x.section })) })),
  };
});

/** The control desk: who uploads the restaurant-wide advances sheet, and whether this month's is in. */
const isControl = (d: DocumentSnapshot) =>
  dutiesOf(d.data() as never).includes('advances') || (d.get('positionId') === 'control' && !isSectionId(d.get('managesSection')));
async function controlInfo(month: string, staff: DocumentSnapshot[]) {
  const docs = await db.getAll(...(await staffedBranches(staff)).map((b) => sheetNote('advancesUploads', month, b)));
  return {
    // With several branches on screen the sheet is in when every branch's is.
    adv: docs.every((d) => d.exists) ? { byName: names(docs.map((d) => ({ byName: d.get('byName') as string }))), rows: docs.reduce((n, d) => n + Number(d.get('rows') ?? 0), 0), none: docs.every((d) => !!d.get('none')) } : null,
    holders: staff.filter(isControl).map((d) => ({ id: d.id, name: d.get('fullName') as string, linked: !!d.get('uid'), duty: dutiesOf(d.data() as never).includes('advances') })),
  };
}

/** Management: add or remove someone from the control desk (the only ones who upload the advances sheet). */
export const setControlDuty = callable<{ employeeId: string; on: boolean }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  assertAllBranches();
  const ref = db.collection('employees').doc(String(r.data.employeeId ?? '').slice(0, 60));
  const emp = await ref.get();
  if (emp.exists) assertInCallerBranch(emp.id, emp.data());
  if (!emp.exists || !ACTIVE.includes(emp.get('status'))) throw new HttpsError('not-found', 'الموظف غير موجود أو مش شغال');
  if (emp.get('accessRole') === 'gm') throw new HttpsError('failed-precondition', 'المدير العام بيرفع ورقة السلف أصلًا.');
  const before = dutiesOf(emp.data() as never);
  const on = r.data.on === true;
  const duties = on ? [...new Set([...before, 'advances'])] : before.filter((x) => x !== 'advances');
  await ref.update({ duties, updatedAt: FieldValue.serverTimestamp() });
  const holders = (await allEmployees().where('duties', 'array-contains', 'advances').get()).docs.map((x) => x.id);
  await tenantRoot().set({ dutyHolders: { advances: holders } }, { merge: true });
  await ref.collection('history').add({ type: 'updated', detailsAr: on ? 'بقى في الكنترول: بيرفع ورقة السلف للمطعم كله' : 'اتشال من الكنترول (رفع ورقة السلف)', data: { before, after: duties }, byUid: c.uid, byName: c.name, at: FieldValue.serverTimestamp() });
  await audit(c, 'employee.duties', 'employee', emp.id, { before, after: duties, source: 'control' });
  if (on) await notify(emp.get('uid'), 'بقيت مسؤول الكنترول 💵', `إنت اللي بترفع ورقة السلف للمطعم كله يوم ${ADVANCES_DAY} في الشهر.`, '/advances', 'pay');
  return { ok: true };
});

/** Nudges for late off-days tables and advances sheets. Runs at noon, 3, 6 and 9 pm (Cairo). */
export const sectionUploadReminders = scheduled({ schedule: '0 12,15,18,21 * * *', timeZone: 'Africa/Cairo' }, async () => {
  if (!sectionsOn()) return;
  const t = today();
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', hour12: false }).format(new Date()));
  const weekStart = saturdayOf(t);
  const month = monthKey(t);
  const emps = await activeStaff();
  const branches = await branchNames();
  const k = Number(t.slice(8)) + Math.floor(hour / 3);
  const sent: Record<string, string[]> = { off: [], adv: [] };
  const lateOff: string[] = [], noOne: string[] = [], lateAdv: string[] = []; // for the GM's summary: with several branches each line says which
  for (const [branch, branchName] of branches) {
    const here = branches.size > 1 ? emps.filter((d) => branchOfData(d.data()) === branch) : emps;
    const staff = here.filter((d) => d.get('accessRole') !== 'gm');
    if (!staff.length) continue;
    const people = uploaders(here);
    const has = (s: SectionId) => sectionMembers(staff, s).length > 0;
    const label = (s: SectionId) => (branches.size > 1 ? `${secAr(s)} (${branchName})` : secAr(s));
    // Off-days: from Sunday (the day after the week started) until Friday.
    if (t > weekStart) {
      for (const x of await branchStatus(weekStart, month, branch)) {
        if (x.off || !has(x.section)) continue;
        const [title, body] = OFF_NUDGES[k % OFF_NUDGES.length];
        for (const p of people.get(x.section) ?? []) await notify(p.get('uid'), title, body(secAr(x.section)), `/off-schedule?s=${x.section}`, 'info');
        sent.off.push(branchDocId(x.section, branch));
        lateOff.push(label(x.section));
      }
    }
    // Advances: one sheet from the branch's control desk.
    if (advancesDay() && !(await sheetNote('advancesUploads', month, branch).get()).exists) {
      const [title, body] = ADV_NUDGES[Math.min(ADV_NUDGES.length - 1, Math.max(0, Math.floor((hour - 12) / 3)))];
      for (const p of staff.filter((d) => d.get('positionId') === 'control' || dutiesOf(d.data() as never).includes('advances'))) await notify(p.get('uid'), title, body, '/advances', 'pay');
      sent.adv.push(branches.size > 1 ? branch : 'all');
      lateAdv.push(branchName);
    }
    noOne.push(...UPLOAD_SECTIONS.filter((s) => has(s) && !(people.get(s) ?? []).length).map(label));
  }
  // The GM gets one summary a day (at noon), and the last call for advances at 9 pm.
  if (hour === 12 && (lateOff.length || noOne.length)) {
    const parts = [lateOff.length ? `لسه مرفعوش جدول الإجازات: ${lateOff.join('، ')}` : '', noOne.length ? `أقسام ملهاش مسؤول رفع: ${noOne.join('، ')}` : ''].filter(Boolean);
    await notifyRole('gm', 'جداول الإجازات المتأخرة 📋', parts.join(' — '), '/sections', 'manager');
  }
  if (hour === 21 && lateAdv.length) await notifyRole('gm', 'ورقة السلف لسه مترفعتش 💵', branches.size > 1 ? `النهارده آخر يوم، وورقة السلف لسه مترفعتش في: ${lateAdv.join('، ')}.` : 'النهارده آخر يوم، والكنترول لسه مرفعش ورقة السلف.', '/advances', 'manager');
  if (sent.off.length || sent.adv.length) await audit('system', 'section.upload_reminder', 'sectionUploads', t, { hour, ...sent });
});
