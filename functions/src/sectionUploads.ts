/**
 * Who uploads the weekly off-days table and the advances sheet, per section, and the reminders when it is late.
 *
 * - The GM (and whoever holds the old restaurant-wide duty) uploads for the whole restaurant, or for one section.
 * - A section uploader (its managers, or the person the GM named with `sectionDuty`) uploads his section's off-days only.
 * - The advances sheet is restaurant-wide: only the control desk (or whoever holds the advances duty) and the GM.
 * - Late off-days table (Saturday passed, nothing uploaded for this week): a nudge to the section's uploaders
 *   every 3 hours from noon, and a daily summary to the GM.
 * - Advances day (the 15th): nudges to the control desk until the sheet is in (or it said "no advances").
 */
import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, notifyRole, today, scheduled, currentRid, tenantRoot, type Caller, assertInCallerBranch, assertAllBranches, allEmployees } from './common';
import type { DocumentSnapshot } from 'firebase-admin/firestore';
import { atLeast, isSaadaRules } from '../../shared/roles';
import { dutiesOf } from '../../shared/duties';
import { SECTIONS, UPLOAD_SECTIONS, ADVANCES_DAY, OFF_NUDGES, ADV_NUDGES, isSectionId, sectionOf, uploadSectionsOf, type SectionId } from '../../shared/sections';
import { saturdayOf } from '../../shared/offSchedule';
import { monthKey } from '../../shared/dates';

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
  return { c, whole, mine, section, anyDay: c.role === 'gm' };
}

export const advancesDay = () => Number(today().slice(8, 10)) === ADVANCES_DAY;

/** Active staff of one section (no GM). */
export const sectionMembers = <T extends DocumentSnapshot>(emps: T[], s: SectionId): T[] => emps.filter((e) => sectionOf(e.data() ?? {}) === s);

/** The section's name in a sentence. */
export const secAr = (s: SectionId) => SECTIONS[s].ar;

/** Upload status this week / this month, per section. */
export async function uploadStatus(weekStart: string, month: string) {
  const ids = UPLOAD_SECTIONS.flatMap((s) => [db.collection('offScheduleUploads').doc(`${weekStart}_${s}`), db.collection('advancesUploads').doc(`${month}_${s}`)]);
  const [wholeOff, wholeAdv, ...docs] = await db.getAll(db.collection('offScheduleUploads').doc(weekStart), db.collection('advancesUploads').doc(month), ...ids);
  return UPLOAD_SECTIONS.map((s, i) => {
    const off = docs[i * 2], adv = docs[i * 2 + 1];
    return {
      section: s,
      off: off.exists ? { byName: off.get('byName') as string, employees: off.get('employees') as number } : wholeOff.exists ? { byName: wholeOff.get('byName') as string, employees: null, whole: true } : null,
      adv: adv.exists ? { byName: adv.get('byName') as string, rows: adv.get('rows') as number, none: !!adv.get('none') } : wholeAdv.exists ? { byName: wholeAdv.get('byName') as string, rows: null, none: !!wholeAdv.get('none'), whole: true } : null,
    };
  });
}

async function uploaders() {
  const snap = await db.collection('employees').where('status', 'in', ACTIVE).get();
  const by = new Map<SectionId, DocumentSnapshot[]>();
  for (const d of snap.docs) for (const s of uploadSectionsOf(d.data())) by.set(s, [...(by.get(s) ?? []), d]);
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
  const ref = db.collection('advancesUploads').doc(sc.section ? `${month}_${sc.section}` : month);
  const cur = await ref.get();
  if (cur.exists && !cur.get('none')) throw new HttpsError('failed-precondition', 'ورقة سلف الشهر ده مترفوعة بالفعل.');
  await ref.set({ month, section: sc.section, rows: 0, total: 0, none: true, byUid: sc.c.uid, byName: sc.c.name, uploadedAt: FieldValue.serverTimestamp() });
  await audit(sc.c, 'pay.advances_none', 'payroll', month, { section: sc.section });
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
  const status = await uploadStatus(weekStart, monthKey(t));
  const people = await uploaders();
  const control = all ? await controlInfo(monthKey(t)) : null;
  return {
    on: true, mine, weekStart, month: monthKey(t), advancesDay: advancesDay(), control,
    sections: status.filter((x) => all || mine.includes(x.section)).map((x) => ({ ...x, uploaders: (people.get(x.section) ?? []).map((d) => ({ id: d.id, name: d.get('fullName') as string, linked: !!d.get('uid'), duty: d.get('sectionDuty') === x.section })) })),
  };
});

/** The control desk: who uploads the restaurant-wide advances sheet, and whether this month's is in. */
const isControl = (d: DocumentSnapshot) =>
  dutiesOf(d.data() as never).includes('advances') || (d.get('positionId') === 'control' && !isSectionId(d.get('managesSection')));
async function controlInfo(month: string) {
  const [snap, adv] = await Promise.all([db.collection('employees').where('status', 'in', ACTIVE).get(), db.collection('advancesUploads').doc(month).get()]);
  return {
    adv: adv.exists ? { byName: adv.get('byName') as string, rows: (adv.get('rows') as number) ?? null, none: !!adv.get('none') } : null,
    holders: snap.docs.filter(isControl).map((d) => ({ id: d.id, name: d.get('fullName') as string, linked: !!d.get('uid'), duty: dutiesOf(d.data() as never).includes('advances') })),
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
  const [status, people, emps] = await Promise.all([uploadStatus(weekStart, month), uploaders(), db.collection('employees').where('status', 'in', ACTIVE).get()]);
  const staff = emps.docs.filter((d) => d.get('accessRole') !== 'gm');
  const has = (s: SectionId) => sectionMembers(staff, s).length > 0;
  const k = Number(t.slice(8)) + Math.floor(hour / 3);
  const sent: Record<string, string[]> = { off: [], adv: [] };
  // Off-days: from Sunday (the day after the week started) until Friday.
  if (t > weekStart) {
    for (const x of status) {
      if (x.off || !has(x.section)) continue;
      const [title, body] = OFF_NUDGES[k % OFF_NUDGES.length];
      for (const p of people.get(x.section) ?? []) await notify(p.get('uid'), title, body(secAr(x.section)), `/off-schedule?s=${x.section}`, 'info');
      sent.off.push(x.section);
    }
  }
  // Advances: one restaurant-wide sheet from the control desk.
  if (advancesDay() && !(await db.collection('advancesUploads').doc(month).get()).exists) {
    const [title, body] = ADV_NUDGES[Math.min(ADV_NUDGES.length - 1, Math.max(0, Math.floor((hour - 12) / 3)))];
    for (const p of staff.filter((d) => d.get('positionId') === 'control' || dutiesOf(d.data() as never).includes('advances'))) await notify(p.get('uid'), title, body, '/advances', 'pay');
    sent.adv.push('all');
  }
  // The GM gets one summary a day (at noon), and the last call for advances at 9 pm.
  const noOne = UPLOAD_SECTIONS.filter((s) => has(s) && !(people.get(s) ?? []).length);
  if (hour === 12 && (sent.off.length || noOne.length)) {
    const parts = [sent.off.length ? `لسه مرفعوش جدول الإجازات: ${sent.off.map((s) => secAr(s as SectionId)).join('، ')}` : '', noOne.length ? `أقسام ملهاش مسؤول رفع: ${noOne.map(secAr).join('، ')}` : ''].filter(Boolean);
    await notifyRole('gm', 'جداول الإجازات المتأخرة 📋', parts.join(' — '), '/sections', 'manager');
  }
  if (hour === 21 && sent.adv.length) await notifyRole('gm', 'ورقة السلف لسه مترفعتش 💵', 'النهارده آخر يوم، والكنترول لسه مرفعش ورقة السلف.', '/advances', 'manager');
  if (sent.off.length || sent.adv.length) await audit('system', 'section.upload_reminder', 'sectionUploads', t, { hour, ...sent });
});
