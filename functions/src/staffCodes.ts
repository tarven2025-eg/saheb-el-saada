/** Staff codes on the server: every branch numbers its own staff (the rules themselves are in shared/staffCodes). */
import { allEmployees, branchOfData, HttpsError } from './common';
import { codeHolder, type CodedPerson } from '../../shared/staffCodes';

/** An employee record the way the shared rules read it. */
export const codedPerson = (e: FirebaseFirestore.DocumentSnapshot): CodedPerson => ({
  id: e.id, name: String(e.get('fullName') ?? ''), positionId: e.get('positionId') ?? null, aliases: (e.get('sheetNames') as string[] | undefined) ?? [],
  branchId: branchOfData(e.data()), codes: [e.get('employeeCode'), e.get('deviceUserId')].filter(Boolean).map(String), alt: ((e.get('altCodes') as unknown[] | undefined) ?? []).map(String), linked: !!e.get('uid'),
});
export const allCoded = async () => (await allEmployees().get()).docs.map(codedPerson);

/** Refuses a code or a fingerprint number somebody else of the same branch has. The same number in another branch is fine. */
export async function assertCodesFree(branchId: string, want: { code?: unknown; device?: unknown }, exceptId?: string, people?: CodedPerson[]) {
  if (!want.code && !want.device) return;
  const list = people ?? await allCoded();
  for (const [label, value] of [['كود', want.code], ['رقم البصمة', want.device]] as const) {
    const who = value ? codeHolder(list, value, branchId, exceptId) : undefined;
    if (who) throw new HttpsError('already-exists', `${label} ${String(value)} مع ${who.name} في نفس الفرع. اكتب رقم تاني.`);
  }
}
