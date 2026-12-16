/** The restaurant profile as the server should apply it (defaults while the feature is still switched off). */
import { gdb, getSetting, currentRid } from './common';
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
