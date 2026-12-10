/**
 * Weekly off-days table (جدول الإجازات). Only the employee the restaurant allowed (canUploadOffSchedule) and the GM
 * upload it. The client reads the Excel; a photo is read by the AI. Names are matched to the staff (short names,
 * saved aliases, job column) and each employee gets his day(s) off for that week plus a notification.
 */
import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, str, isDate, today, type Caller } from './common';
import { geminiGenerate, GEMINI_SECRET, type GTool } from './gemini';
import { employeeFinder } from './attendanceSheet';
import { weekDates, dateOfWeekday, weekdayOf } from '../../shared/offSchedule';
import { addDays } from '../../shared/srs';
import { positionById } from '../../shared/roles';

const DAY_AR = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const dayAr = (date: string) => `${DAY_AR[new Date(`${date}T12:00:00Z`).getUTCDay()]} ${Number(date.slice(8))}/${Number(date.slice(5, 7))}`;

async function offCaller(r: Parameters<typeof callerOf>[0]): Promise<Caller> {
  const c = callerOf(r);
  if (c.role === 'gm') return c;
  const me = c.eid ? await db.collection('employees').doc(c.eid).get() : null;
  if (!me?.get('canUploadOffSchedule')) throw new HttpsError('permission-denied', 'رفع جدول الإجازات للمشرف المسؤول والمدير العام بس.');
  return c;
}
const staff = async () => (await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get()).docs.filter((d) => d.get('accessRole') !== 'gm');
const okWeek = (w: unknown): string => {
  if (!isDate(w)) throw new HttpsError('invalid-argument', 'اختار أول يوم في الأسبوع');
  if (w < addDays(today(), -14) || w > addDays(today(), 21)) throw new HttpsError('invalid-argument', 'الأسبوع لازم يكون قريب من النهارده');
  return w as string;
};

const READ_TOOL: GTool = {
  name: 'save_off_days',
  description: 'Save every employee in the weekly off-days table with the day(s) he is off. Use the Arabic day names (السبت…الجمعة) or the date written.',
  parametersJsonSchema: {
    type: 'object',
    properties: { rows: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, job: { type: 'string' }, days: { type: 'array', items: { type: 'string' } } }, required: ['name', 'days'] } } },
    required: ['rows'],
  },
};

/** Photo of the table → rows {name, job, dates}. */
export const readOffSchedulePhoto = callable<{ weekStart: string; image: { mimeType: string; data: string } }, unknown>(async (r) => {
  const c = await offCaller(r);
  const weekStart = okWeek(r.data.weekStart);
  const img = r.data.image;
  if (!img || !/^image\/(jpeg|png|webp)$/.test(String(img.mimeType)) || typeof img.data !== 'string' || img.data.length > 8_000_000) throw new HttpsError('invalid-argument', 'ارفع صورة واضحة (JPG أو PNG).');
  const res = await geminiGenerate({
    system: 'You read an Egyptian restaurant weekly off-days table (جدول الإجازات). For every employee copy the name exactly as written in Arabic, the job if written, and the day(s) he is off. Never invent rows.',
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: img.mimeType, data: img.data } }, { text: 'استخرج كل موظف وأيام أجازته من الجدول ده وسجّلها بأداة save_off_days.' }] }],
    tools: [READ_TOOL], forceTool: READ_TOOL.name, maxOutputTokens: 8000, timeoutMs: 120000,
  });
  const raw = ((res.calls[0]?.args as { rows?: { name: string; job?: string; days: string[] }[] } | undefined)?.rows ?? []).slice(0, 400);
  const week = new Set(weekDates(weekStart));
  const rows = raw.map((x) => ({
    name: str(x?.name, 80), job: str(x?.job, 40) || undefined,
    dates: [...new Set((Array.isArray(x?.days) ? x.days : []).map((d) => { const wd = weekdayOf(d); return wd !== null ? dateOfWeekday(weekStart, wd) : isDate(d) && week.has(d) ? d : null; }).filter((d): d is string => !!d))],
  })).filter((x) => x.name && x.dates.length);
  if (!rows.length) throw new HttpsError('not-found', 'مقدرناش نقرا الجدول من الصورة. صوّره تاني في نور كويس، أو ارفع ملف الإكسيل.');
  await audit(c, 'off.read_photo', 'offSchedule', weekStart, { rows: rows.length });
  return { rows };
}, { secrets: [GEMINI_SECRET], timeoutSeconds: 180, memory: '512MiB' });

/** Preview (dryRun) or save the week's off days. A new upload for the same week replaces the earlier one. */
export const saveOffSchedule = callable<{ weekStart: string; rows: unknown; dryRun?: boolean; fileName?: string }, unknown>(async (r) => {
  const c = await offCaller(r);
  const weekStart = okWeek(r.data.weekStart);
  const week = weekDates(weekStart);
  const inWeek = new Set(week);
  const raw = Array.isArray(r.data.rows) ? r.data.rows.slice(0, 400) : [];
  const emps = await staff();
  const find = employeeFinder(emps);
  const per = new Map<string, { id: string; name: string; code: string; position: string; dates: Set<string>; uid: string | null; sheetName: string }>();
  const problems: { name: string; problem: string }[] = [];
  for (const x of raw as any[]) {
    const name = str(x?.name, 80), job = str(x?.job, 40) || undefined;
    const dates = (Array.isArray(x?.dates) ? x.dates : []).filter((d: unknown) => isDate(d) && inWeek.has(d as string)) as string[];
    if (!name) continue;
    if (!dates.length) { problems.push({ name, problem: 'مفيش يوم أجازة في الأسبوع ده' }); continue; }
    const { emp, reason } = find({ name, job });
    if (!emp) { problems.push({ name, problem: reason ?? 'مش متسجل في الموقع' }); continue; }
    const p = per.get(emp.id) ?? { id: emp.id, name: emp.get('fullName'), code: String(emp.get('employeeCode') ?? ''), position: positionById(emp.get('positionId'))?.titleAr ?? '', dates: new Set<string>(), uid: emp.get('uid') ?? null, sheetName: name };
    dates.forEach((d) => p.dates.add(d));
    per.set(emp.id, p);
  }
  const list = [...per.values()].map((p) => ({ ...p, dates: [...p.dates].sort() }));
  const noOff = emps.filter((e) => !per.has(e.id)).map((e) => ({ id: e.id, name: e.get('fullName') as string, code: String(e.get('employeeCode') ?? '') }));
  const out = { weekStart, weekEnd: week[6], employees: list.map(({ uid: _u, ...p }) => p), problems, noOff, saved: 0 };
  if (r.data.dryRun) return out;
  if (!list.length) throw new HttpsError('failed-precondition', 'مفيش ولا موظف في الجدول اتعرف عليه.');
  const old = await db.collection('offSchedule').where('weekStart', '==', weekStart).get();
  const docs = list.flatMap((p) => p.dates.map((d) => ({ id: `${p.id}_${d}`, data: { employeeId: p.id, employeeName: p.name, date: d, weekStart, sheetName: p.sheetName, byUid: c.uid, byName: c.name, createdAt: FieldValue.serverTimestamp() } })));
  const keep = new Set(docs.map((d) => d.id));
  const ops = [...old.docs.filter((d) => !keep.has(d.id)).map((d) => (b: FirebaseFirestore.WriteBatch) => b.delete(d.ref)), ...docs.map((d) => (b: FirebaseFirestore.WriteBatch) => b.set(db.collection('offSchedule').doc(d.id), d.data))];
  for (let i = 0; i < ops.length; i += 400) { const b = db.batch(); ops.slice(i, i + 400).forEach((f) => f(b)); await b.commit(); }
  await db.collection('offScheduleUploads').doc(weekStart).set({ weekStart, weekEnd: week[6], fileName: str(r.data.fileName, 200), employees: list.length, days: docs.length, problems: problems.length, byUid: c.uid, byName: c.name, uploadedAt: FieldValue.serverTimestamp() });
  await audit(c, 'off.save', 'offSchedule', weekStart, { employees: list.length, days: docs.length, problems: problems.length });
  await Promise.all(list.map((p) => notify(p.uid, 'جدول الإجازات نزل 🗓️', `أجازتك الأسبوع ده: ${p.dates.map(dayAr).join(' و ')}`, '/attendance', 'info')));
  return { ...out, saved: docs.length };
}, { timeoutSeconds: 120 });

/** The week as saved (for the uploader / GM). */
export const listOffSchedule = callable<{ weekStart: string }, unknown>(async (r) => {
  await offCaller(r);
  const weekStart = okWeek(r.data.weekStart);
  const [snap, up] = await Promise.all([db.collection('offSchedule').where('weekStart', '==', weekStart).get(), db.collection('offScheduleUploads').doc(weekStart).get()]);
  const by = new Map<string, { employeeId: string; name: string; dates: string[] }>();
  for (const d of snap.docs) { const k = d.get('employeeId') as string; const o = by.get(k) ?? { employeeId: k, name: d.get('employeeName'), dates: [] as string[] }; o.dates.push(d.get('date')); by.set(k, o); }
  return { weekStart, upload: up.exists ? { byName: up.get('byName'), employees: up.get('employees'), fileName: up.get('fileName') } : null, rows: [...by.values()].map((o) => ({ ...o, dates: o.dates.sort() })).sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || String(a.name).localeCompare(String(b.name), 'ar')) };
});

/** The employee's own coming days off. */
export const myOffDays = callable<Record<string, never>, { dates: string[] }>(async (r) => {
  const c = callerOf(r);
  if (!c.eid) return { dates: [] };
  const snap = await db.collection('offSchedule').where('employeeId', '==', c.eid).get();
  return { dates: snap.docs.map((d) => d.get('date') as string).filter((d) => d >= addDays(today(), -1)).sort().slice(0, 14) };
});
