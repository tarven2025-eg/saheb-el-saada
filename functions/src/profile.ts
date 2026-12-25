/** The restaurant profile as the server should apply it (defaults while the feature is still switched off). */
import { gdb, getSetting, currentRid, branchOfData, withContentBranch } from './common';
import { publicConfig } from './publicConfig';
import { featureOn } from '../../shared/platformConfig';
import { DEFAULT_PROFILE, withProfileDefaults, type RestaurantProfile } from '../../shared/profile';

export async function activeProfile(rid: string | null = currentRid()): Promise<RestaurantProfile> {
  const cfg = await publicConfig();
  let local: Record<string, boolean> | undefined;
  if (rid) { try { local = (await gdb.collection('restaurants').doc(rid).get()).get('platformFeatures') ?? undefined; } catch { /* default */ } }
  if (!featureOn('restaurantProfile', cfg.features, local)) return DEFAULT_PROFILE;
  return withProfileDefaults(await getSetting<Partial<RestaurantProfile>>('profile', {}));
}

type InBranch = { branchId?: unknown } | undefined | null;
/** The profile an employee works under: his own branch's, whichever branch the caller is looking at (or none, in a scheduled job). */
export const profileOf = (emp: InBranch): Promise<RestaurantProfile> => withContentBranch(branchOfData(emp), () => activeProfile());
/** The same for a whole team: every branch's profile is read once. */
export function profilesOfTeam() {
  const read = new Map<string, Promise<RestaurantProfile>>();
  return (emp: InBranch) => {
    const b = branchOfData(emp);
    if (!read.has(b)) read.set(b, profileOf(emp));
    return read.get(b)!;
  };
}
