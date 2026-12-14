/** Servio support contact: shown on the sign-in page, inside the site, in the policies, and given by the assistants. */
export const SUPPORT = {
  email: 'servio.team96@gmail.com',
  phone: '01120182765',
  /** wa.me needs the international form (Egypt = 20, without the leading 0). */
  whatsapp: 'https://wa.me/201120182765',
} as const;
export const SUPPORT_LINE_AR = `الدعم الفني لـ Servio: موبايل/واتساب ${SUPPORT.phone} — إيميل ${SUPPORT.email}`;
