/**
 * Platform-side staff import (used by the IVRA team when a restaurant sends its staff file).
 * Write servioMeta/staffImport_<anything> = { rid, rows: [{ code?, name, position, altCodes? }] } with the Firebase console/tools;
 * this function adds the employees inside that restaurant with the same rules as the in-app import, then writes the result back.
 * An optional `branchId` puts them in that branch (none = the main one).
 * Rows with altCodes: the file wasn't sure which fingerprint code is theirs; the join page accepts any of them (the name decides).
 */
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { db, gdb, withTenant, FieldValue, branchOfData } from './common';
import { nextEmployeeCode } from './accounts';
import { DEFAULT_BRANCH, POSITIONS, positionFromTitle } from '../../shared/roles';
import { normCode, normName } from '../../shared/dailySheet';

type Row = { code?: string; name: string; position?: string; altCodes?: string[] };

export const staffImport = onDocumentCreated({ document: 'servioMeta/{id}', region: 'europe-west1' }, async (ev) => {
  if (!ev.params.id.startsWith('staffImport_') || !ev.data) return;
  const ref = ev.data.ref;
  const { rid, rows, branchId = DEFAULT_BRANCH.id } = ev.data.data() as { rid?: string; rows?: Row[]; branchId?: string };
  if (!rid || !Array.isArray(rows) || !(await gdb.collection('restaurants').doc(rid).get()).exists) { await ref.update({ status: 'failed', error: 'rid/rows missing' }); return; }
  if (branchId !== DEFAULT_BRANCH.id && !(await gdb.collection('restaurants').doc(rid).collection('branches').doc(String(branchId)).get()).exists) { await ref.update({ status: 'failed', error: 'branch not found' }); return; }
  const result = await withTenant(rid, async () => {
    // Every branch numbers its own staff: only this branch's codes and names count.
    const everyone = (await db.collection('employees').get()).docs;
    const existing = everyone.filter((e) => branchOfData(e.data()) === branchId);
    const codes = new Set(existing.flatMap((e) => [e.get('employeeCode'), e.get('deviceUserId')].filter(Boolean).map(normCode)));
    const added: string[] = []; const skipped: { name: string; reason: string }[] = []; const attached: string[] = [];
    for (const r of rows.slice(0, 1000)) {
      const name = String(r.name ?? '').trim().replace(/\s+/g, ' ');
      const code = String(r.code ?? '').trim();
      if (!name) continue;
      if (code && codes.has(normCode(code))) { skipped.push({ name, reason: `الكود ${code} موجود` }); continue; }
      // Same person already on the site under another code: give him the fingerprint code instead of a second record.
      const same = existing.filter((e) => normName(e.get('fullName')) === normName(name));
      if (code && same.length === 1 && !same[0].get('deviceUserId')) {
        await same[0].ref.update({ deviceUserId: normCode(code), updatedAt: FieldValue.serverTimestamp() });
        codes.add(normCode(code)); attached.push(`${name} ← ${code}`); continue;
      }
      if (same.length) { skipped.push({ name, reason: 'الاسم موجود بالفعل' }); continue; }
      if (everyone.some((e) => branchOfData(e.data()) !== branchId && normName(e.get('fullName')) === normName(name))) { skipped.push({ name, reason: 'متسجل في فرع تاني' }); continue; }
      const positionId = positionFromTitle(r.position ?? '') ?? 'waiter';
      const pos = POSITIONS.find((p) => p.id === positionId)!;
      const alt = (r.altCodes ?? []).map((c) => normCode(c)).filter(Boolean);
      const employeeCode = code || (await nextEmployeeCode());
      const jobTitle = String(r.position ?? '').trim() || null;
      await db.collection('employees').add({
        employeeCode, fullName: name, positionId, department: pos.department, family: pos.family, accessRole: 'staff', status: 'unlinked', uid: null,
        photoURL: null, email: null, employmentDate: null, supervisorId: null, shiftId: null, weeklyOffDays: [], deviceUserId: null, altCodes: alt,
        branchId, careerLevel: 'trainee', phone: null, jobTitle,
        notes: [jobTitle ? `الوظيفة في الملف: ${jobTitle}` : '', alt.length ? `كود البصمة مش مؤكد — المحتمل: ${alt.join(' / ')}` : ''].filter(Boolean).join(' — ') || null,
        isDemo: false, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), createdBy: 'servio-import',
      });
      if (code) codes.add(normCode(code));
      added.push(name);
    }
    return { added: added.length, attached, skipped };
  });
  await ref.update({ status: 'done', ...result, doneAt: FieldValue.serverTimestamp() });
});
