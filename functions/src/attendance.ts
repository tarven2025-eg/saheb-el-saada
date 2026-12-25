/**
 * Shifts (each branch has its own times, see branchShifts). Attendance itself now comes from the supervisor's daily sheet (see attendanceSheet.ts);
 * the fingerprint-device integration was removed at the owner's request.
 */
import { callable, callerOf, contentBranch, db, FieldValue, HttpsError, audit, str, assertAllBranches } from './common';
import { DEFAULT_BRANCH } from '../../shared/roles';
import type { ShiftDef } from '../../shared/attendance';

export const upsertShift = callable<{ shift: ShiftDef & { id?: string } }, { id: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  assertAllBranches();
  const s = r.data.shift;
  const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!str(s?.nameAr) || !hhmm.test(s.start) || !hhmm.test(s.end)) throw new HttpsError('invalid-argument', 'بيانات الوردية غير صحيحة');
  const n = (v: unknown, max: number) => Math.min(max, Math.max(0, Math.round(Number(v) || 0)));
  // Saved for the branch on screen. Another branch changing one of the restaurant's shifts gets its own version of it, so
  // nobody else's lateness moves with it.
  const here = contentBranch();
  const old = s.id ? await db.collection('shifts').doc(str(s.id, 120)).get() : null;
  const owner = (old?.get('branchId') as string | undefined) ?? null;
  if (owner && owner !== here) throw new HttpsError('permission-denied', 'الوردية دي بتاعة فرع تاني.');
  const version = old && !owner && here !== DEFAULT_BRANCH.id ? { branchId: here, of: old.id } : !old ? { branchId: here } : {};
  const ref = version.of ? db.collection('shifts').doc(`${version.of}__${here}`) : old ? old.ref : db.collection('shifts').doc();
  const data = { nameAr: str(s.nameAr, 80), start: s.start, end: s.end, graceMinutes: n(s.graceMinutes, 120), earlyLeaveGraceMinutes: n(s.earlyLeaveGraceMinutes, 120), breakMinutes: n(s.breakMinutes, 180), overtimeAfterMinutes: n(s.overtimeAfterMinutes, 240), updatedAt: FieldValue.serverTimestamp() };
  await ref.set({ ...data, ...version }, { merge: true });
  await audit(c, 'shift.upsert', 'shift', ref.id, data);
  return { id: ref.id };
});
