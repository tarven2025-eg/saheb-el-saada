/**
 * Promotion certificates: created by the server the moment an employee is promoted (new higher job or
 * higher career level). Printed from the site and stamped by hand with the restaurant's stamp.
 */
import { callable, callerOf, db, tenantRoot, HttpsError, audit, notify, req, today, type Caller, type EmployeeRecord, assertInCallerBranch } from './common';
import { atLeast, positionById } from '../../shared/roles';
import { careerLabel } from '../../shared/career';
import { certSerial, type PromotionCert } from '../../shared/promotionCert';
import { brandFor } from './brand';

export async function issuePromotionCert(emp: EmployeeRecord, c: Caller | null, kind: 'position' | 'level', fromAr: string, toAr: string): Promise<string> {
  const date = today();
  const root = tenantRoot();
  const ref = db.collection('promotionCerts').doc();
  const brand = await brandFor(emp.branchId);
  let serial = '';
  await db.runTransaction(async (tx) => {
    const r = await tx.get(root);
    const n = Number(r.get('promoCertSeq') ?? 0) + 1;
    serial = certSerial(date.slice(0, 4), n);
    tx.set(root, { promoCertSeq: n }, { merge: true });
    tx.set(ref, {
      serial, employeeId: emp.id, employeeName: String(emp.fullName ?? ''), employeeCode: emp.employeeCode ?? null,
      kind, fromAr, toAr, date, restaurantName: brand.name, ...(brand.own ? { brandBranch: emp.branchId } : {}), byName: c?.name ?? null, byEid: c?.eid ?? null, createdAt: new Date(),
    });
  });
  if (c) await audit(c, 'promotion.certificate', 'employee', emp.id, { certId: ref.id, serial, kind, fromAr, toAr });
  await notify(emp.uid as string | undefined, 'مبروك الترقية 🎉 شهادتك جاهزة', `اترقيت لـ ${toAr}. شهادة الترقية بتاعتك جاهزة — هتتطبع وتتختم بختم المطعم.`, `/certificates/${ref.id}`, 'badge');
  return ref.id;
}

const toCert = (d: FirebaseFirestore.DocumentSnapshot): PromotionCert => ({ id: d.id, ...(d.data() as Omit<PromotionCert, 'id'>) }) as PromotionCert;

/** The employee's own certificates, or any employee's for management. */
export const listPromotionCerts = callable<{ employeeId?: string }, { certs: PromotionCert[] }>(async (r) => {
  const c = callerOf(r);
  const id = r.data.employeeId || c.eid;
  if (!id) return { certs: [] };
  if (id !== c.eid && !atLeast(c.role, 'manager')) throw new HttpsError('permission-denied', 'شهادات الموظفين التانيين للإدارة بس.');
  const s = await db.collection('promotionCerts').where('employeeId', '==', id).get();
  return { certs: s.docs.map(toCert).sort((a, b) => b.date.localeCompare(a.date) || b.serial.localeCompare(a.serial)) };
});

export const getPromotionCert = callable<{ id: string }, PromotionCert>(async (r) => {
  const c = callerOf(r);
  const d = await db.collection('promotionCerts').doc(req(r.data.id, 'الشهادة مطلوبة')).get();
  if (!d.exists) throw new HttpsError('not-found', 'الشهادة مش موجودة.');
  if (d.get('employeeId') !== c.eid && !atLeast(c.role, 'manager')) throw new HttpsError('permission-denied', 'الشهادة دي مش بتاعتك.');
  const own = d.get('brandBranch') as string | undefined; // issued in the name of a branch: its logo goes with it
  const brand = own ? await brandFor(own) : null;
  return { ...toCert(d), logo: brand?.own ? brand.logo : null, logoTone: brand?.own ? brand.tone : null };
});

/** For promotions that happened before certificates existed: management issues one for the current job. */
export const issueCurrentPromotionCert = callable<{ employeeId: string; fromAr?: string }, { id: string }>(async (r) => {
  const c = callerOf(r, 'manager');
  const e = await db.collection('employees').doc(req(r.data.employeeId, 'الموظف مطلوب')).get();
  if (!e.exists) throw new HttpsError('not-found', 'الموظف مش موجود.');
  assertInCallerBranch(e.id, e.data());
  const emp = { id: e.id, ...e.data() } as EmployeeRecord;
  const toAr = positionById(emp.positionId)?.titleAr ?? careerLabel(emp.careerLevel);
  const fromAr = typeof r.data.fromAr === 'string' ? r.data.fromAr.trim().slice(0, 60) : '';
  return { id: await issuePromotionCert(emp, c, 'position', fromAr, toAr) };
});
