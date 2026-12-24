/** The GM hands duties (مهام) to named employees — see shared/duties.ts. */
import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, str, tenantRoot, allEmployees } from './common';
import { cleanDuties, dutiesOf, dutyAr, DUTIES } from '../../shared/duties';

/** Who holds what, on the restaurant doc, so every screen knows. */
export async function refreshDutyHolders() {
  const holders: Record<string, string[]> = {};
  for (const d of DUTIES) holders[d.id] = (await allEmployees().where('duties', 'array-contains', d.id).get()).docs.map((x) => x.id);
  await tenantRoot().set({ dutyHolders: holders }, { merge: true });
}

export const setEmployeeDuties = callable<{ employeeId: string; duties: string[] }, { duties: string[] }>(async (r) => {
  const c = callerOf(r, 'gm');
  const ref = db.collection('employees').doc(str(r.data.employeeId, 60));
  const emp = await ref.get();
  if (!emp.exists) throw new HttpsError('not-found', 'الموظف غير موجود');
  const before = dutiesOf(emp.data() as never);
  const duties = cleanDuties(r.data.duties);
  await ref.update({ duties, canUploadOffSchedule: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
  // Who holds what, on the restaurant doc, so every screen knows (e.g. "only Esraa uploads attendance").
  await refreshDutyHolders();
  await audit(c, 'employee.duties', 'employee', emp.id, { before, after: duties });
  const added = duties.filter((d) => !before.includes(d));
  if (added.length) await notify(emp.get('uid'), 'اتعيّنتلك مهمة جديدة ✨', `المدير العام عيّنك: ${added.map(dutyAr).join('، ')}. هتلاقيها في القايمة.`, '/', 'manager');
  return { duties };
});
