/**
 * ZKTeco integration layer (device-model agnostic) + attendance processing.
 *
 *   Device ──ADMS push──▶ [secure gateway / reverse proxy] ──▶ zkAdms (HTTP)
 *   Device ◀─TCP SDK──── local connector (scripts/zk-connector) ──HMAC──▶ zkConnectorIngest (HTTP)
 *   Exported CSV ───────▶ importAttendanceCsv (manual-import mode, clearly labelled)
 *
 * Nothing here pretends a device is connected: every device must be registered
 * by the GM with its verified model/firmware/protocol, and is disabled by default.
 * Fingerprint templates are never requested or stored.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { callable, callerOf, db, FieldValue, HttpsError, audit, getSetting, str, req, isMonth, isDate, today, createIfAbsent, type Caller } from './common';
import { parseAttlog, parseAttendanceCsv, punchId, computeDay, matchShift, type Punch, type ShiftDef } from '../../shared/attendance';
import { monthDays, monthKey } from '../../shared/dates';
import { addDays } from '../../shared/srs';

interface AttendanceSettings { admsEnabled: boolean; allowedIps: string[]; doubleTapMinutes: number }
const DEFAULT_ATT: AttendanceSettings = { admsEnabled: false, allowedIps: [], doubleTapMinutes: 2 };

async function employeeMap() {
  const s = await db.collection('employees').where('deviceUserId', '!=', null).get();
  const m = new Map<string, { id: string; shiftId: string | null; weeklyOffDays: number[]; supervisorId: string | null }>();
  s.docs.forEach((d) => m.set(String(d.get('deviceUserId')), { id: d.id, shiftId: d.get('shiftId') ?? null, weeklyOffDays: d.get('weeklyOffDays') ?? [], supervisorId: d.get('supervisorId') ?? null }));
  return m;
}

/** Stores punches with deterministic ids (duplicates are impossible) and recomputes affected days. */
export async function ingestPunches(punches: Punch[], verification: 'device' | 'imported_unverified' | 'manual_approved') {
  const emap = await employeeMap();
  let inserted = 0, duplicates = 0, unmatched = 0;
  const affected = new Set<string>();
  for (const p of punches) {
    const emp = emap.get(String(p.deviceUserId));
    const id = punchId(p);
    const ok = await createIfAbsent(db.collection('attendancePunches').doc(id), {
      ...p, employeeId: emp?.id ?? null, syncStatus: emp ? 'processed' : 'unmatched', verification, ignored: false, receivedAt: FieldValue.serverTimestamp(),
    });
    if (!ok) { duplicates++; continue; }
    inserted++;
    if (!emp) { unmatched++; continue; }
    const date = p.ts.slice(0, 10);
    affected.add(`${emp.id}|${date}`);
    affected.add(`${emp.id}|${addDays(date, -1)}`); // overnight shifts belong to the previous business date
  }
  for (const key of affected) {
    const [eid, date] = key.split('|');
    await recomputeDay(eid, date);
  }
  return { inserted, duplicates, unmatched, affectedDays: affected.size };
}

async function shiftsMap() {
  const s = await db.collection('shifts').get();
  return new Map(s.docs.map((d) => [d.id, { id: d.id, ...(d.data() as Omit<ShiftDef, 'id'>) }]));
}

export async function recomputeDay(employeeId: string, date: string, shifts?: Map<string, ShiftDef>) {
  const emp = await db.collection('employees').doc(employeeId).get();
  if (!emp.exists) return;
  const sm = shifts ?? (await shiftsMap());
  const from = `${date}T00:00:00`, to = `${addDays(date, 2)}T00:00:00`;
  const ps = await db.collection('attendancePunches').where('employeeId', '==', employeeId).where('ts', '>=', addDays(date, -1) + 'T00:00:00').where('ts', '<', to).get();
  const punches = ps.docs.filter((d) => !d.get('ignored')).map((d) => d.data() as Punch);
  const weekday = new Date(date + 'T00:00:00Z').getUTCDay();
  const isOff = ((emp.get('weeklyOffDays') ?? []) as number[]).includes(weekday);
  let shift: ShiftDef | null = emp.get('shiftId') ? sm.get(emp.get('shiftId')) ?? null : null;
  if (!shift && punches.some((p) => p.ts >= from && p.ts < `${addDays(date, 1)}T00:00:00`)) shift = matchShift(date, punches, [...sm.values()]);
  if (isOff && !punches.some((p) => p.ts.startsWith(date))) shift = null;
  const day = computeDay(date, isOff ? null : shift, punches);
  const ref = db.collection('attendanceDays').doc(`${employeeId}_${date}`);
  const prev = await ref.get();
  const hasCorrections = prev.exists && (prev.get('correctionIds') ?? []).length > 0;
  if (!punches.length && !shift && !prev.exists) return; // nothing to record
  await ref.set({
    ...day, employeeId, employeeName: emp.get('fullName'), supervisorId: emp.get('supervisorId') ?? null, month: monthKey(date),
    excused: prev.exists ? prev.get('excused') ?? false : false, corrected: hasCorrections, correctionIds: prev.exists ? prev.get('correctionIds') ?? [] : [],
    offDay: isOff, computedAt: FieldValue.serverTimestamp(),
  });
}

// ───────────── HTTP: ADMS push (behind the secure gateway) ─────────────

export const zkAdms = onRequest({ cors: false, memory: '256MiB' }, async (rq, rs) => {
  const settings = await getSetting<AttendanceSettings>('attendance', DEFAULT_ATT);
  if (!settings.admsEnabled) { rs.status(503).send('ADMS disabled'); return; }
  const ip = String(rq.headers['x-forwarded-for'] ?? rq.ip ?? '').split(',')[0].trim();
  if (settings.allowedIps.length && !settings.allowedIps.includes(ip)) { rs.status(403).send('forbidden'); return; }
  const sn = String(rq.query.SN ?? '').trim();
  const dev = sn ? await db.collection('devices').doc(sn).get() : null;
  if (!dev?.exists || !dev.get('enabled') || dev.get('protocol') !== 'adms') { rs.status(403).send('unknown device'); return; }
  await dev.ref.update({ lastSeenAt: FieldValue.serverTimestamp(), lastIp: ip });
  const path = rq.path;
  if (rq.method === 'GET' && path.endsWith('/getrequest')) { rs.status(200).send('OK'); return; }
  if (rq.method === 'GET') {
    // Handshake: ask only for attendance logs (no user/fingerprint data).
    rs.status(200).type('text/plain').send(`GET OPTION FROM: ${sn}\nATTLOGStamp=None\nOPERLOGStamp=9999\nATTPHOTOStamp=None\nErrorDelay=60\nDelay=30\nTransTimes=00:00;14:05\nTransInterval=1\nTransFlag=TransData AttLog\nRealtime=1\nEncrypt=None\n`);
    return;
  }
  const table = String(rq.query.table ?? '');
  if (table !== 'ATTLOG') { rs.status(200).send('OK'); return; } // ignore OPERLOG/USERINFO/FP templates by design
  const body = typeof rq.body === 'string' ? rq.body : Buffer.isBuffer(rq.rawBody) ? rq.rawBody.toString('utf8') : '';
  const { punches, errors } = parseAttlog(body, sn);
  const res = await ingestPunches(punches, 'device');
  await db.collection('deviceSyncLogs').add({ deviceId: sn, protocol: 'adms', received: punches.length, ...res, errors: errors.slice(0, 20), at: FieldValue.serverTimestamp() });
  rs.status(200).send(`OK: ${punches.length}`);
});

// ───────────── HTTP: local connector (HMAC-signed) ─────────────

export const zkConnectorIngest = onRequest({ cors: false, memory: '256MiB' }, async (rq, rs) => {
  if (rq.method !== 'POST') { rs.status(405).send('method'); return; }
  const deviceId = String(rq.headers['x-device-id'] ?? '');
  const tsHeader = String(rq.headers['x-timestamp'] ?? '');
  const sig = String(rq.headers['x-signature'] ?? '');
  const raw = rq.rawBody?.toString('utf8') ?? '';
  const dev = deviceId ? await db.collection('devices').doc(deviceId).get() : null;
  const secret = deviceId ? (await db.collection('deviceSecrets').doc(deviceId).get()).get('secret') : null;
  if (!dev?.exists || !dev.get('enabled') || dev.get('protocol') !== 'connector' || !secret) { rs.status(403).send('unknown device'); return; }
  const age = Math.abs(Date.now() - Number(tsHeader));
  if (!(age < 5 * 60_000)) { rs.status(401).send('stale'); return; }
  const expected = createHmac('sha256', secret).update(`${tsHeader}.${raw}`).digest('hex');
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) { rs.status(401).send('bad signature'); return; }
  let payload: { punches?: { deviceUserId: string; ts: string; status?: string | number; type?: string }[] };
  try { payload = JSON.parse(raw); } catch { rs.status(400).send('json'); return; }
  const punches: Punch[] = (payload.punches ?? []).slice(0, 5000).filter((p) => p && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(p.ts) && p.deviceUserId)
    .map((p) => ({ deviceId, deviceUserId: String(p.deviceUserId), ts: p.ts, type: (['in', 'out', 'break_out', 'break_in', 'ot_in', 'ot_out'].includes(String(p.type)) ? p.type : 'unknown') as Punch['type'], source: 'zk_connector' }));
  const res = await ingestPunches(punches, 'device');
  await dev.ref.update({ lastSeenAt: FieldValue.serverTimestamp() });
  await db.collection('deviceSyncLogs').add({ deviceId, protocol: 'connector', received: punches.length, ...res, at: FieldValue.serverTimestamp() });
  rs.status(200).json(res);
});

// ───────────── Callables ─────────────

export const importAttendanceCsv = callable<{ csvText: string; deviceId?: string; fileName?: string }, { inserted: number; duplicates: number; unmatched: number; errors: string[]; total: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  const text = req(r.data.csvText, 'الملف فارغ');
  if (text.length > 5_000_000) throw new HttpsError('invalid-argument', 'الملف كبير جدًا (الحد 5MB)');
  const { punches, errors } = parseAttendanceCsv(text, str(r.data.deviceId, 60) || 'manual-import');
  if (!punches.length) throw new HttpsError('invalid-argument', errors.join(' | ') || 'لا توجد بصمات صالحة');
  const res = await ingestPunches(punches, 'imported_unverified');
  await db.collection('deviceSyncLogs').add({ deviceId: str(r.data.deviceId, 60) || 'manual-import', protocol: 'csv_import', fileName: str(r.data.fileName, 200), received: punches.length, ...res, errors: errors.slice(0, 50), by: c.uid, at: FieldValue.serverTimestamp() });
  await audit(c, 'attendance.import_csv', 'attendance', str(r.data.fileName, 200) || 'csv', { total: punches.length, ...res, errors: errors.length });
  return { ...res, errors: errors.slice(0, 50), total: punches.length };
});

export const recomputeAttendance = callable<{ month: string; employeeId?: string }, { days: number }>(async (r) => {
  const c = callerOf(r, 'manager');
  if (!isMonth(r.data.month)) throw new HttpsError('invalid-argument', 'الشهر غير صحيح');
  const sm = await shiftsMap();
  const emps = r.data.employeeId ? [await db.collection('employees').doc(r.data.employeeId).get()] : (await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get()).docs;
  const lastDay = today();
  let days = 0;
  for (const e of emps) {
    if (!e.exists || (!e.get('shiftId') && !e.get('deviceUserId'))) continue;
    for (const d of monthDays(r.data.month)) {
      if (d > lastDay) break;
      await recomputeDay(e.id, d, sm);
      days++;
    }
  }
  await audit(c, 'attendance.recompute', 'attendance', r.data.month, { days, employeeId: r.data.employeeId ?? 'all' });
  return { days };
});

export const correctAttendance = callable<{ employeeId: string; date: string; action: 'add_punch' | 'ignore_punch' | 'excuse' | 'unexcuse'; ts?: string; type?: 'in' | 'out'; punchId?: string; reason: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'manager');
  const d = r.data;
  if (!isDate(d.date)) throw new HttpsError('invalid-argument', 'التاريخ غير صحيح');
  const reason = req(str(d.reason, 1000), 'سبب التصحيح مطلوب');
  const emp = await db.collection('employees').doc(req(d.employeeId, '')).get();
  if (!emp.exists) throw new HttpsError('not-found', '');
  if (emp.id === c.eid) throw new HttpsError('permission-denied', 'لا يمكنك تصحيح حضورك بنفسك.');
  const kpi = await db.collection('monthlyKPI').doc(`${emp.id}_${monthKey(d.date)}`).get();
  if (kpi.exists && kpi.get('locked')) throw new HttpsError('failed-precondition', 'سجل الشهر مقفل.');
  const corrRef = db.collection('attendanceCorrections').doc();
  const dayRef = db.collection('attendanceDays').doc(`${emp.id}_${d.date}`);
  const before = (await dayRef.get()).data() ?? null;
  if (d.action === 'add_punch') {
    if (!d.ts || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(d.ts)) throw new HttpsError('invalid-argument', 'وقت البصمة غير صحيح');
    const p: Punch = { deviceId: 'manual', deviceUserId: String(emp.get('deviceUserId') ?? emp.id), ts: d.ts + ':00', type: d.type === 'out' ? 'out' : 'in', source: 'manual' };
    await createIfAbsent(db.collection('attendancePunches').doc(punchId(p)), { ...p, employeeId: emp.id, syncStatus: 'processed', verification: 'manual_approved', ignored: false, correctionId: corrRef.id, receivedAt: FieldValue.serverTimestamp() });
  } else if (d.action === 'ignore_punch') {
    const pRef = db.collection('attendancePunches').doc(req(d.punchId, 'البصمة مطلوبة'));
    const p = await pRef.get();
    if (!p.exists || p.get('employeeId') !== emp.id) throw new HttpsError('not-found', 'البصمة غير موجودة');
    await pRef.update({ ignored: true, ignoredBy: c.uid, correctionId: corrRef.id }); // raw punch is kept, only flagged
  }
  await corrRef.set({ employeeId: emp.id, employeeName: emp.get('fullName'), date: d.date, action: d.action, ts: d.ts ?? null, type: d.type ?? null, punchId: d.punchId ?? null, reason, by: c.uid, byName: c.name, before, at: FieldValue.serverTimestamp() });
  await dayRef.set({ correctionIds: FieldValue.arrayUnion(corrRef.id), ...(d.action === 'excuse' ? { excused: true } : d.action === 'unexcuse' ? { excused: false } : {}) }, { merge: true });
  await recomputeDay(emp.id, d.date);
  await audit(c, `attendance.${d.action}`, 'attendanceDay', dayRef.id, { reason, correctionId: corrRef.id });
  return { ok: true };
});

export const upsertShift = callable<{ shift: ShiftDef & { id?: string } }, { id: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const s = r.data.shift;
  const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!str(s?.nameAr) || !hhmm.test(s.start) || !hhmm.test(s.end)) throw new HttpsError('invalid-argument', 'بيانات الوردية غير صحيحة');
  const n = (v: unknown, max: number) => Math.min(max, Math.max(0, Math.round(Number(v) || 0)));
  const ref = s.id ? db.collection('shifts').doc(s.id) : db.collection('shifts').doc();
  const data = { nameAr: str(s.nameAr, 80), start: s.start, end: s.end, graceMinutes: n(s.graceMinutes, 120), earlyLeaveGraceMinutes: n(s.earlyLeaveGraceMinutes, 120), breakMinutes: n(s.breakMinutes, 180), overtimeAfterMinutes: n(s.overtimeAfterMinutes, 240), updatedAt: FieldValue.serverTimestamp() };
  await ref.set(data, { merge: true });
  await audit(c, 'shift.upsert', 'shift', ref.id, data);
  return { id: ref.id };
});

export const upsertDevice = callable<{ device: { id: string; nameAr: string; protocol: 'adms' | 'connector' | 'csv'; model: string; firmware?: string; location?: string; enabled: boolean; modelVerified: boolean }; rotateSecret?: boolean }, { id: string; secret?: string }>(async (r) => {
  const c = callerOf(r, 'gm');
  const d = r.data.device;
  const id = req(str(d?.id, 60), 'الرقم التسلسلي (SN) مطلوب').replace(/[^A-Za-z0-9_-]/g, '');
  if (!['adms', 'connector', 'csv'].includes(d.protocol)) throw new HttpsError('invalid-argument', 'بروتوكول غير صحيح');
  if (d.enabled && !d.modelVerified) throw new HttpsError('failed-precondition', 'لا يمكن تفعيل الجهاز قبل التحقق من الموديل والفيرموير وطريقة التكامل المدعومة.');
  const ref = db.collection('devices').doc(id);
  await ref.set({ nameAr: str(d.nameAr, 100), protocol: d.protocol, model: str(d.model, 100), firmware: str(d.firmware, 100), location: str(d.location, 200), enabled: !!d.enabled, modelVerified: !!d.modelVerified, updatedAt: FieldValue.serverTimestamp(), updatedBy: c.uid }, { merge: true });
  let secret: string | undefined;
  if (d.protocol === 'connector') {
    const ex = await db.collection('deviceSecrets').doc(id).get();
    if (!ex.exists || r.data.rotateSecret) {
      secret = randomBytes(32).toString('hex');
      await db.collection('deviceSecrets').doc(id).set({ secret, createdAt: FieldValue.serverTimestamp(), createdBy: c.uid });
    }
  }
  await audit(c, 'device.upsert', 'device', id, { protocol: d.protocol, enabled: !!d.enabled, secretIssued: !!secret });
  return { id, secret };
});

/** Nightly close: computes yesterday for everyone with a shift (so absences are recorded even without punches). */
export const dailyAttendanceClose = onSchedule({ schedule: '30 6 * * *', timeZone: 'Africa/Cairo' }, async () => {
  const sm = await shiftsMap();
  const y = addDays(today(), -1);
  const emps = await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get();
  for (const e of emps.docs) if (e.get('shiftId') || e.get('deviceUserId')) await recomputeDay(e.id, y, sm);
  await audit('system', 'attendance.daily_close', 'attendance', y, { employees: emps.size });
});

export type { Caller };
