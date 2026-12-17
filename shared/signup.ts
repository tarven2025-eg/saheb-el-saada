/** Extra details a new restaurant gives at sign-up (helps tell real restaurants from curious visitors). */
export const SIGNUP_CHOICES = {
  ownerRole: [['owner', 'صاحب المطعم'], ['manager', 'مدير المطعم'], ['branch_manager', 'مدير فرع']],
  venueType: [['restaurant', 'مطعم'], ['cafe', 'كافيه'], ['both', 'مطعم وكافيه'], ['other', 'غير كده']],
  staffCount: [['lt10', 'أقل من 10'], ['10_30', '10 – 30'], ['30_60', '30 – 60'], ['gt60', 'أكتر من 60']],
  branches: [['1', 'فرع واحد'], ['2_3', '2 – 3'], ['4p', '4 أو أكتر']],
} as const;

type Key<K extends keyof typeof SIGNUP_CHOICES> = (typeof SIGNUP_CHOICES)[K][number][0];
export interface SignupInfo {
  ownerRole: Key<'ownerRole'>;
  venueType: Key<'venueType'>;
  staffCount: Key<'staffCount'>;
  branches: Key<'branches'>;
}

/** Choices that were offered once and removed: kept only so restaurants that picked them still show a label. */
const RETIRED: Record<string, string> = { shisha_cafe: 'كافيه وشيشة' };
export const choiceLabel = <K extends keyof typeof SIGNUP_CHOICES>(k: K, v: unknown): string =>
  (SIGNUP_CHOICES[k] as readonly (readonly [string, string])[]).find(([id]) => id === v)?.[1] ?? (typeof v === 'string' ? RETIRED[v] ?? '' : '');

/** A link to the restaurant's page: only http(s), trimmed, short. Empty when invalid. */
export function cleanLink(v: unknown): string {
  const s = typeof v === 'string' ? v.trim().slice(0, 300) : '';
  if (!s) return '';
  const withProto = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try { const u = new URL(withProto); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.toString() : ''; } catch { return ''; }
}
