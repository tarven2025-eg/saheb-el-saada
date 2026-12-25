/** The name and logo on screen. Staff see their own branch's, managers the branch they are looking at (shared/brand.ts). */
import { useAuth } from './auth';
import { useBranch } from './branch';
import { brandOf, type Brand, type LogoTone } from '@shared/brand';

export interface ScreenBrand extends Brand {
  /** Short name for tight places, full name for papers and the footer (they differ for Saheb El Saada only). */
  short: string; full: string;
  /** Not known yet: show nothing, never another place's logo. */
  loading: boolean;
}

export function useBrand(): ScreenBrand {
  const { restaurant, employee, myBranch, can } = useAuth();
  const { current, pending } = useBranch();
  const isMgr = can('manager');
  const b = isMgr ? current : myBranch;
  const brand = brandOf(restaurant, b?.id, b);
  const saada = !brand.own && !!restaurant?.isSaada;
  return {
    ...brand, short: saada ? 'صاحب السعادة' : brand.name, full: saada ? 'صاحب السعادة – مسرح ومطعم' : brand.name,
    loading: !restaurant || (isMgr ? pending : !employee || myBranch === undefined),
  };
}

/** Managers: the name and logo any branch goes by (e.g. each payslip in its employee's branch's name). */
export function useBrandOf(): (branchId?: string | null) => Brand {
  const { restaurant } = useAuth();
  const { branches } = useBranch();
  return (id) => brandOf(restaurant, id, branches.find((b) => b.id === id));
}

/**
 * An uploaded logo. `on`: what is behind it: the page (light or dark mode), the header, white paper or a dark band.
 * A see-through logo drawn in the same kind of colour as what is behind it gets a plate (src/index.css).
 */
export function LogoImg({ logo, tone, name, on = 'page', className = '' }: { logo: string; tone?: LogoTone; name: string; on?: 'page' | 'header' | 'paper' | 'band'; className?: string }) {
  return <img src={logo} alt={name} className={`object-contain ${tone ? `logo-${tone} logo-on-${on}` : ''} ${className}`} />;
}
