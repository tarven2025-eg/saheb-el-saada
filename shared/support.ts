/** IVRA support contact: shown on the sign-in page, inside the site, in the policies, and given by the assistants. */
export const SUPPORT = {
  email: 'ivra.support@gmail.com',
  phone: '01120182765',
  /** wa.me needs the international form (Egypt = 20, without the leading 0). */
  whatsapp: 'https://wa.me/201120182765',
};
const BASE = { ...SUPPORT };
/** The owner can change the support contact from the owner console (servioMeta/public.support). */
export function applySupportOverride(o: { email?: string; phone?: string } | null | undefined) {
  SUPPORT.email = o?.email || BASE.email;
  SUPPORT.phone = o?.phone || BASE.phone;
  const intl = SUPPORT.phone.replace(/^\+/, '').replace(/^0/, '20');
  SUPPORT.whatsapp = o?.phone ? `https://wa.me/${intl}` : BASE.whatsapp;
}
/** Opens the user's mail app with a ready subject. */
export const supportMailto = () => `mailto:${SUPPORT.email}?subject=${encodeURIComponent('دعم IVRA')}`;
export const supportLineAr = () => `الدعم الفني لـ IVRA: موبايل/واتساب ${SUPPORT.phone} — إيميل ${SUPPORT.email}`;
/** IVRA social pages (shown next to the support contact). */
export const SOCIAL = {
  instagram: 'https://www.instagram.com/ivra.platform/',
  tiktok: 'https://www.tiktok.com/@ivra.hq',
};
