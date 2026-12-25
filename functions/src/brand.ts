/** Logos the browser already shrank, and the name and logo a branch goes by (shared/brand.ts). */
import { db, tenantRoot, HttpsError } from './common';
import { brandOf, type Brand, type LogoTone } from '../../shared/brand';
import { DEFAULT_BRANCH } from '../../shared/roles';

const LOGO_MAX = 150_000;
export interface LogoInput { logo?: string | null; logoTone?: LogoTone }

/** The checked logo fields to save on a restaurant or branch record. */
export function logoFields({ logo, logoTone }: LogoInput) {
  if (typeof logo !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logo)) throw new HttpsError('invalid-argument', 'الصورة دي مش مدعومة، جرّب PNG أو JPG.');
  if (logo.length > LOGO_MAX) throw new HttpsError('invalid-argument', 'الصورة كبيرة — جرّب صورة أصغر.');
  return { logo, logoTone: logoTone === 'light' || logoTone === 'dark' ? logoTone : null };
}

/** The name and logo the people of this branch go by. */
export async function brandFor(branchId?: string | null): Promise<Brand> {
  const other = branchId && branchId !== DEFAULT_BRANCH.id ? branchId : null;
  const [r, b] = await Promise.all([tenantRoot().get(), other ? db.collection('branches').doc(other).get() : null]);
  return brandOf(r.data(), other, b?.data());
}
