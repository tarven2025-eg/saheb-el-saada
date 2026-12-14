/**
 * The owner's live settings (servioMeta/public) on the server: plan prices for PayPal and the revenue numbers,
 * the support contact for the assistant, and the feature switches (the AI assistant is checked here too, since it costs money).
 */
import { gdb, HttpsError } from './common';
import { applyPlanOverrides } from '../../shared/plans';
import { applySupportOverride } from '../../shared/support';
import { featureOn, type FeatureKey, type PublicConfig } from '../../shared/platformConfig';

let cache: { at: number; cfg: PublicConfig } | null = null;
const TTL = 60_000;

export async function publicConfig(fresh = false): Promise<PublicConfig> {
  if (!fresh && cache && Date.now() - cache.at < TTL) return cache.cfg;
  let cfg: PublicConfig = {};
  try { cfg = ((await gdb.collection('servioMeta').doc('public').get()).data() ?? {}) as PublicConfig; } catch { /* keep built-ins */ }
  applyPlanOverrides(cfg.plans ?? null);
  applySupportOverride(cfg.support ?? null);
  cache = { at: Date.now(), cfg };
  return cfg;
}
export const clearPublicConfigCache = () => { cache = null; };

/** Throws when the owner switched this feature off for the restaurant. */
export async function assertFeature(rid: string | null, key: FeatureKey, labelAr: string) {
  const cfg = await publicConfig();
  let local: Record<string, boolean> | undefined;
  if (rid) { try { local = (await gdb.collection('restaurants').doc(rid).get()).get('platformFeatures') ?? undefined; } catch { /* default */ } }
  if (!featureOn(key, cfg.features, local)) throw new HttpsError('failed-precondition', `«${labelAr}» مش متاحة لمطعمك دلوقتي.`);
}
