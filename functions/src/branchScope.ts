/**
 * Branch managers (phase 2): the GM ties a manager to one branch; from then on the server and the
 * database rules only let him see and act on that branch's people and records.
 */
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { callable, callerOf, db, gdb, FieldValue, HttpsError, audit, notify, str, tenantRoot, branchOfData } from './common';
import { setClaims } from './accounts';
import { DEFAULT_BRANCH } from '../../shared/roles';
import { BRANCH_STAMPED, KEYED_BY_EMPLOYEE as KEYED, recordEmployee } from '../../shared/branchScope';

/** Puts each employee's branch on his records that don't have one yet (one-time, safe to re-run). */
export async function backfillBranches(): Promise<number> {
  const emps = await db.collection('employees').get();
  const branchOf = new Map(emps.docs.map((d) => [d.id, branchOfData(d.data())]));
  const w = gdb.bulkWriter();
  let n = 0;
  for (const d of emps.docs) if (!d.get('branchId')) { w.update(d.ref, { branchId: DEFAULT_BRANCH.id }); n++; }
  for (const col of BRANCH_STAMPED) {
    const snap = await db.collection(col).get();
    for (const d of snap.docs) {
      if (d.get('branchId')) continue;
      const eid = recordEmployee(col, d.id, d.data());
      if (!eid || !branchOf.has(eid)) continue;
      w.update(d.ref, { branchId: branchOf.get(eid) });
      n++;
    }
  }
  await w.close();
  await tenantRoot().set({ branchStampedAt: FieldValue.serverTimestamp() }, { merge: true });
  return n;
}

/** GM: tie a manager to one branch (branchId) or give him all branches back (null). */
export const setBranchScope = callable<{ employeeId: string; branchId: string | null }, { ok: true; stamped: number }>(async (r) => {
  const c = callerOf(r, 'gm');
  const ref = db.collection('employees').doc(str(r.data.employeeId, 60));
  const emp = await ref.get();
  if (!emp.exists) throw new HttpsError('not-found', 'الموظف غير موجود.');
  if (emp.get('accessRole') !== 'manager') throw new HttpsError('failed-precondition', 'تحديد الفرع للمديرين بس (المشرف بيشوف فريقه بس من الأول).');
  let branchId: string | null = null;
  if (r.data.branchId) {
    branchId = str(r.data.branchId, 60);
    const b = await db.collection('branches').doc(branchId).get();
    if (branchId !== DEFAULT_BRANCH.id && !(b.exists && b.get('active') !== false)) throw new HttpsError('not-found', 'الفرع ده مش موجود.');
  }
  // Records must carry their branch before anyone is limited by it.
  const root = await tenantRoot().get();
  const stamped = branchId && !root.get('branchStampedAt') ? await backfillBranches() : 0;
  await ref.update({ branchScope: branchId, ...(branchId ? { branchId } : {}), updatedAt: FieldValue.serverTimestamp() });
  if (branchId && branchOfData(emp.data()) !== branchId) await restampEmployee(emp.id, branchId);
  if (emp.get('uid')) {
    await setClaims(emp.get('uid'), 'manager', emp.id);
    const name = branchId ? String((await db.collection('branches').doc(branchId).get()).get('nameAr') ?? 'الفرع الرئيسي') : null;
    await notify(emp.get('uid'), 'تحديث صلاحياتك', branchId ? `بقيت مدير ${name}: هتشوف موظفين وحضور ومرتبات الفرع ده بس.` : 'بقيت تشوف كل الفروع.', '/');
  }
  await audit(c, 'employee.branch_scope', 'employee', emp.id, { from: emp.get('branchScope') ?? null, to: branchId, stamped });
  return { ok: true, stamped };
});

/** Keeps the branch on every record of a branch-scoped collection (one extra read+write, only when the branch is missing). */
export const stampRecordBranch = onDocumentWritten({ document: 'restaurants/{rid}/{col}/{id}', region: 'europe-west1', maxInstances: 5 }, async (ev) => {
  const { rid, col, id } = ev.params as { rid: string; col: string; id: string };
  if (!(BRANCH_STAMPED as readonly string[]).includes(col)) return;
  const after = ev.data?.after;
  if (!after?.exists || after.get('branchId')) return;
  const eid = recordEmployee(col, id, after.data());
  if (!eid) return;
  const emp = await gdb.collection('restaurants').doc(rid).collection('employees').doc(eid).get();
  if (!emp.exists) return;
  await after.ref.update({ branchId: branchOfData(emp.data()) }).catch(() => undefined); // deleted meanwhile
});

/** After a transfer, the employee's file (records) moves with him to the new branch. */
export async function restampEmployee(eid: string, branchId: string) {
  const w = gdb.bulkWriter();
  let n = 0;
  for (const col of BRANCH_STAMPED) {
    const refs = KEYED.includes(col) ? [db.collection(col).doc(eid)] : (await db.collection(col).where('employeeId', '==', eid).get()).docs.map((d) => d.ref);
    for (const ref of refs) {
      if (KEYED.includes(col) && !(await ref.get()).exists) continue;
      w.update(ref, { branchId }); n++;
    }
  }
  await w.close();
  return n;
}
