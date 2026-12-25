/**
 * The name and logo people see. A branch with a logo of its own goes by its own name and logo (a second restaurant of
 * the same owner); every other branch goes by the restaurant's.
 */
import { DEFAULT_BRANCH } from './roles';

/** A see-through logo drawn only in light or only in dark colours: it needs a plate behind it on a background like it. */
export type LogoTone = 'light' | 'dark' | null;
export interface Brand { name: string; logo: string | null; tone: LogoTone; /** the branch's own name and logo */ own: boolean }
type Rec = { nameAr?: unknown; name?: unknown; logo?: unknown; logoTone?: unknown } | null | undefined;

const logoIn = (r: Rec) => (typeof r?.logo === 'string' && r.logo.startsWith('data:image/') ? r.logo : null);
const toneIn = (r: Rec): LogoTone => (r?.logoTone === 'light' || r?.logoTone === 'dark' ? r.logoTone : null);

export function brandOf(restaurant: Rec, branchId?: string | null, branch?: Rec): Brand {
  const mine = branchId && branchId !== DEFAULT_BRANCH.id ? logoIn(branch) : null;
  if (mine && branch?.nameAr) return { name: String(branch.nameAr), logo: mine, tone: toneIn(branch), own: true };
  return { name: String(restaurant?.name ?? ''), logo: logoIn(restaurant), tone: toneIn(restaurant), own: false };
}
