/**
 * Payroll file upload (Saheb El Saada first): the GM uploads the month's salary file, every row is matched to an
 * employee (code, then name + job), and each one sees his own payslip in "فلوسي". Nobody sees a colleague's.
 * dryRun = preview only (who matched, who didn't); then the GM fixes the unmatched rows and sends it again.
 */
import { callable, callerOf, db, FieldValue, HttpsError, audit, notify, str, isMonth, currentRid, assertAllBranches, branchesInView, branchOfData } from './common';
import { branchDocId } from '../../shared/branchScope';
import { employeeFinder, notFoundReason, otherBranchPeople } from './attendanceSheet';
import { isSaadaRules, isTrainingOnly, positionById } from '../../shared/roles';
import { payslipOf, PAYSLIP_MAX_ROWS, PAYSLIP_MAX_COLUMNS, type ColKind, type PayslipColumn, type PayslipFileRow, type PayslipLine } from '../../shared/payslip';
import { payOf, selfKpiBonus, SELF_PAY_MIN, SELF_PAY_MAX, type PayDoc } from '../../shared/pay';
import { monthLabel } from '../../shared/dates';

const KINDS: ColKind[] = ['base', 'add', 'deduct', 'total', 'net'];

function cleanInput(raw: { columns?: unknown; rows?: unknown }): { columns: PayslipColumn[]; rows: PayslipFileRow[] } {
  if (!Array.isArray(raw.columns) || !raw.columns.length || raw.columns.length > PAYSLIP_MAX_COLUMNS) throw new HttpsError('invalid-argument', 'أعمدة الملف غلط.');
  if (!Array.isArray(raw.rows) || !raw.rows.length) throw new HttpsError('invalid-argument', 'الملف فاضي.');
  if (raw.rows.length > PAYSLIP_MAX_ROWS) throw new HttpsError('invalid-argument', `الملف فيه أكتر من ${PAYSLIP_MAX_ROWS} موظف.`);
  const columns = raw.columns.map((c) => {
    const k = (c as PayslipColumn)?.kind;
    return { label: str((c as PayslipColumn)?.label, 40) || '—', kind: KINDS.includes(k) ? k : 'add' } as PayslipColumn;
  });
  const rows = raw.rows.map((x) => {
    const r = x as PayslipFileRow;
    const values = Array.isArray(r?.values) ? r.values.slice(0, columns.length).map((v) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 10_000_000 ? v : null)) : [];
    return { name: str(r?.name, 80), code: str(r?.code, 20), job: str(r?.job, 40), values };
  });
  return { columns, rows };
}

type PreviewRow = { line: number; name: string; code: string; employeeId: string | null; employeeName: string | null; net: number; base: number | null; problem: string | null; /** found by his code, but the file calls him something else */ warn?: string };

export const uploadPayslips = callable<{ month: string; columns: unknown; rows: unknown; assign?: Record<string, string>; setBase?: boolean; dryRun?: boolean; fileName?: string }, {
  rows: PreviewRow[]; missing: { id: string; name: string }[]; employees: { id: string; name: string; position: string }[]; saved: number; previous: { count: number; byName: string; atMs: number } | null;
}>(async (r) => {
  const c = callerOf(r, 'gm');
  assertAllBranches();
  if (!isSaadaRules(currentRid())) throw new HttpsError('failed-precondition', 'الميزة دي لسه مش متاحة لمطعمك.');
  const month = r.data.month;
  if (!isMonth(month)) throw new HttpsError('invalid-argument', 'اختار الشهر.');
  const { columns, rows } = cleanInput(r.data);
  const rid = currentRid();
  const empSnap = await db.collection('employees').where('status', 'in', ['active', 'invited', 'unlinked']).get();
  const emps = empSnap.docs.filter((e) => e.get('accessRole') !== 'gm');
  const byId = new Map(emps.map((e) => [e.id, e]));
  const find = employeeFinder(emps, await otherBranchPeople());
  const assign = r.data.assign && typeof r.data.assign === 'object' ? r.data.assign : {};

  const seen = new Set<string>();
  const preview: PreviewRow[] = [];
  const writes: { emp: FirebaseFirestore.QueryDocumentSnapshot; lines: PayslipLine[]; net: number; base: number | null; fileName: string }[] = [];
  rows.forEach((row, i) => {
    const { lines, net, base } = payslipOf(columns, row.values);
    const pick = assign[String(i)];
    let emp: FirebaseFirestore.QueryDocumentSnapshot | undefined;
    let problem: string | null = null;
    let warn: string | undefined;
    if (pick === '') problem = 'اتشال (مش هيتوزع)';
    else if (pick) { emp = byId.get(pick); if (!emp) problem = 'الموظف المختار مش موجود'; }
    else { const m = find(row); emp = m.emp; warn = m.warn; if (!emp) problem = notFoundReason(m.reason); }
    if (emp && seen.has(emp.id)) { problem = 'نفس الموظف متكرر في الملف (اتاخد أول سطر)'; emp = undefined; }
    if (emp && isTrainingOnly(emp.get('positionId'), rid)) { problem = 'وظيفته تدريب بس — مش بيشوف فلوسي'; emp = undefined; }
    if (emp && !lines.length) { problem = 'السطر مفيهوش أرقام'; emp = undefined; }
    if (emp) { seen.add(emp.id); writes.push({ emp, lines, net, base, fileName: row.name }); }
    preview.push({ line: i, name: row.name, code: row.code, employeeId: emp?.id ?? null, employeeName: emp ? String(emp.get('fullName') ?? '') : null, net, base, problem, ...(emp && warn ? { warn } : {}) });
  });
  const missing = emps.filter((e) => !seen.has(e.id) && !isTrainingOnly(e.get('positionId'), rid)).map((e) => ({ id: e.id, name: String(e.get('fullName') ?? '') }));
  const employees = emps.filter((e) => !isTrainingOnly(e.get('positionId'), rid)).map((e) => ({ id: e.id, name: String(e.get('fullName') ?? ''), position: positionById(e.get('positionId'))?.titleAr ?? '' }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  // Each branch keeps its own note of the upload, so one branch's file never reads as another's.
  const note = (branch: string) => db.collection('payslipUploads').doc(branchDocId(month, branch));
  const notes = (await Promise.all((await branchesInView()).map((b) => note(b).get()))).filter((d) => d.exists).sort((a, b) => Number(b.get('atMs') ?? 0) - Number(a.get('atMs') ?? 0));
  const previous = notes.length ? { count: notes.reduce((n, d) => n + Number(d.get('count') ?? 0), 0), byName: String(notes[0].get('byName') ?? ''), atMs: Number(notes[0].get('atMs') ?? 0) } : null;
  if (r.data.dryRun) return { rows: preview, missing, employees, saved: 0, previous };
  if (!writes.length) throw new HttpsError('failed-precondition', 'مفيش ولا موظف اتطابق — صلّح الأسامي الأول.');

  const now = Date.now();
  const fileName = str(r.data.fileName, 120) || null;
  const payRef = db.collection('systemSettings').doc('pay');
  const rates = r.data.setBase ? ((await payRef.get()).data() as PayDoc | undefined) ?? {} : {};
  const employeeRates: Record<string, { base: number; kpiBonus: number }> = {};
  for (let k = 0; k < writes.length; k += 200) {
    const batch = db.batch();
    for (const w of writes.slice(k, k + 200)) {
      batch.set(db.collection('payslips').doc(`${w.emp.id}_${month}`), { employeeId: w.emp.id, month, lines: w.lines, net: w.net, fileName, rowName: w.fileName, byName: c.name, byUid: c.uid, atMs: now });
      const upd: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
      if (String(w.emp.get('lastPayslipMonth') ?? '') < month) upd.lastPayslipMonth = month;
      // The file's basic salary becomes his pay rate (no need to type it himself).
      if (r.data.setBase && w.base != null && w.base >= SELF_PAY_MIN && w.base <= SELF_PAY_MAX) {
        const pos = w.emp.get('positionId') as string;
        const kpiBonus = payOf(rates, branchOfData(w.emp.data()), true).rates[pos]?.kpiBonus ?? selfKpiBonus(w.base);
        employeeRates[w.emp.id] = { base: w.base, kpiBonus };
        upd.selfPay = { base: w.base, kpiBonus, status: 'confirmed', atMs: now, note: 'من ملف المرتبات' };
      }
      batch.update(w.emp.ref, upd);
    }
    await batch.commit();
  }
  if (Object.keys(employeeRates).length) await payRef.set({ employeeRates }, { merge: true });
  const perBranch = new Map<string, number>();
  for (const w of writes) { const b = branchOfData(w.emp.data()); perBranch.set(b, (perBranch.get(b) ?? 0) + 1); }
  for (const [branchId, count] of perBranch) await note(branchId).set({ month, branchId, count, fileName, byName: c.name, byUid: c.uid, atMs: now, columns, setBase: !!r.data.setBase });
  await audit(c, 'pay.payslips_upload', 'payslips', month, { count: writes.length, unmatched: preview.length - writes.length, setBase: !!r.data.setBase });
  const label = monthLabel(month);
  for (let k = 0; k < writes.length; k += 25) {
    await Promise.all(writes.slice(k, k + 25).map((w) => notify(w.emp.get('uid'), 'مرتبك نزل 💰', `قسيمة مرتب ${label} بقت في «فلوسي».`, '/pay').catch(() => 0)));
  }
  return { rows: preview, missing, employees, saved: writes.length, previous };
});

/** The employee's own payslip for a month (or the GM/manager viewing someone's). Used by myPay. */
export async function payslipFor(employeeId: string, month: string) {
  const d = await db.collection('payslips').doc(`${employeeId}_${month}`).get();
  if (!d.exists) return null;
  return { month, lines: (d.get('lines') as PayslipLine[]) ?? [], net: Number(d.get('net') ?? 0), atMs: Number(d.get('atMs') ?? 0) };
}
