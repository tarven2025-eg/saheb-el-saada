import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, str, today, getEmployee, assertEmployeeInBranch } from './common';
import { isoWeek } from '../../shared/dates';
import { familyOfPosition, atLeast } from '../../shared/roles';
import { withFloor, practicalBySkill, skillMap, skillsForFamily, weakestSkills, type SkillStats } from '../../shared/skills';
import { pickChallenge } from '../../shared/floorChallenge';

type Status = 'open' | 'claimed' | 'confirmed' | 'rejected';
export interface FloorDoc { id: string; employeeId: string; employeeName: string; supervisorId: string | null; uid: string | null; week: string; challengeId: string; skill: string; textAr: string; howAr: string; status: Status; note?: string | null }

/** This week's floor challenge for the caller (created on first open). */
export const getFloorChallenge = callable<Record<string, never>, FloorDoc>(async (r) => {
  const c = callerOf(r, 'staff');
  const week = isoWeek(today());
  const ref = db.collection('floorChallenges').doc(`${c.eid}_${week}`);
  const snap = await ref.get();
  if (snap.exists) return { id: ref.id, ...(snap.data() as Omit<FloorDoc, 'id'>) };
  const emp = await getEmployee(c.eid);
  const fam = familyOfPosition(emp.positionId);
  const [sk, pa] = await Promise.all([db.collection('skillStats').doc(c.eid).get(), db.collection('practicalAssessments').where('employeeId', '==', c.eid).get()]);
  const rows = skillMap(sk.get('skills') as SkillStats | undefined, withFloor(practicalBySkill(pa.docs.map((d) => d.data() as Parameters<typeof practicalBySkill>[0][number])), sk.get('floor') as Record<string, number> | undefined), skillsForFamily(fam, emp.positionId));
  const ch = pickChallenge(skillsForFamily(fam, emp.positionId), weakestSkills(rows, 3).map((x) => x.skill), week);
  const doc: Omit<FloorDoc, 'id'> = { employeeId: c.eid, employeeName: emp.fullName, supervisorId: emp.supervisorId ?? null, uid: c.uid, week, challengeId: ch.id, skill: ch.skill, textAr: ch.textAr, howAr: ch.howAr, status: 'open', note: null };
  await ref.create({ ...doc, createdAt: FieldValue.serverTimestamp() }).catch(() => undefined);
  const fresh = await ref.get();
  return { id: ref.id, ...(fresh.data() as Omit<FloorDoc, 'id'>) };
});

/** He says he did it: goes to his supervisor (or the managers) to confirm. */
export const claimFloorChallenge = callable<Record<string, never>, { ok: true }>(async (r) => {
  const c = callerOf(r, 'staff');
  const ref = db.collection('floorChallenges').doc(`${c.eid}_${isoWeek(today())}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'افتح تحدي الأسبوع الأول.');
  if (!['open', 'rejected'].includes(snap.get('status'))) return { ok: true };
  await ref.update({ status: 'claimed', claimedAt: FieldValue.serverTimestamp(), note: null });
  const supId = snap.get('supervisorId') as string | null;
  if (supId) {
    const sup = await db.collection('employees').doc(supId).get();
    await notify(sup.get('uid'), 'تحدي محتاج تأكيدك', `${snap.get('employeeName')} بيقول إنه عمل: ${snap.get('textAr')}`, '/team-skills', 'challenge');
  }
  return { ok: true };
});

/** Supervisor/manager confirms only what he saw on the floor. */
export const reviewFloorChallenge = callable<{ id: string; ok: boolean; note?: string }, { ok: true }>(async (r) => {
  const c = callerOf(r, 'supervisor');
  const ref = db.collection('floorChallenges').doc(str(r.data.id, 120));
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'التحدي مش موجود.');
  if (!atLeast(c.role, 'manager') && snap.get('supervisorId') !== c.eid) throw new HttpsError('permission-denied', 'ده مش من فريقك.');
  if (snap.get('employeeId') === c.eid) throw new HttpsError('permission-denied', 'مينفعش تأكد تحدي نفسك.');
  await assertEmployeeInBranch(snap.get('employeeId'));
  if (snap.get('status') !== 'claimed') throw new HttpsError('failed-precondition', 'التحدي مش مستني تأكيد.');
  const ok = r.data.ok === true;
  const note = str(r.data.note, 300) || null;
  await db.runTransaction(async (tx) => {
    const skRef = db.collection('skillStats').doc(snap.get('employeeId'));
    const sk = await tx.get(skRef);
    tx.update(ref, { status: ok ? 'confirmed' : 'rejected', note, reviewedBy: c.eid, reviewedAt: FieldValue.serverTimestamp() });
    if (ok) {
      const floor = { ...((sk.get('floor') as Record<string, number> | undefined) ?? {}) };
      floor[snap.get('skill')] = (floor[snap.get('skill')] ?? 0) + 1;
      tx.set(skRef, { employeeId: snap.get('employeeId'), supervisorId: snap.get('supervisorId') ?? null, floor, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    }
  });
  await notify(snap.get('uid'), ok ? 'برافو! التحدي اتأكد ✔' : 'التحدي محتاج تعيده', ok ? `المشرف أكد إنك عملت: ${snap.get('textAr')}` : (note ?? 'المشرف ماشافش التحدي اتعمل — جرّب تاني الأسبوع ده.'), '/', 'challenge');
  await audit(c, ok ? 'floor.confirm' : 'floor.reject', 'floorChallenge', ref.id, { employeeId: snap.get('employeeId'), note });
  return { ok: true };
});
