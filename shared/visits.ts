/** Site visitor tracking: shared between the browser and the server. */
export const DEVICE_KINDS = ['mobile', 'tablet', 'desktop'] as const;
export type DeviceKind = (typeof DEVICE_KINDS)[number];

/** Time zone → [country code, city], used only when Google's request headers don't give the country. */
export const TZ_PLACE: Record<string, [string, string]> = {
  'Africa/Cairo': ['EG', 'Cairo'], 'Asia/Riyadh': ['SA', 'Riyadh'], 'Asia/Dubai': ['AE', 'Dubai'], 'Asia/Kuwait': ['KW', 'Kuwait'],
  'Asia/Qatar': ['QA', 'Doha'], 'Asia/Bahrain': ['BH', 'Manama'], 'Asia/Muscat': ['OM', 'Muscat'], 'Asia/Amman': ['JO', 'Amman'],
  'Asia/Beirut': ['LB', 'Beirut'], 'Asia/Baghdad': ['IQ', 'Baghdad'], 'Asia/Damascus': ['SY', 'Damascus'], 'Asia/Aden': ['YE', 'Aden'],
  'Asia/Gaza': ['PS', 'Gaza'], 'Asia/Hebron': ['PS', 'Hebron'], 'Africa/Tripoli': ['LY', 'Tripoli'], 'Africa/Tunis': ['TN', 'Tunis'],
  'Africa/Algiers': ['DZ', 'Algiers'], 'Africa/Casablanca': ['MA', 'Casablanca'], 'Africa/Khartoum': ['SD', 'Khartoum'],
  'Europe/Istanbul': ['TR', 'Istanbul'], 'Europe/London': ['GB', 'London'], 'Europe/Berlin': ['DE', 'Berlin'], 'Europe/Paris': ['FR', 'Paris'],
  'Europe/Rome': ['IT', 'Rome'], 'Europe/Madrid': ['ES', 'Madrid'], 'Europe/Amsterdam': ['NL', 'Amsterdam'], 'America/New_York': ['US', 'New York'],
  'America/Chicago': ['US', 'Chicago'], 'America/Denver': ['US', 'Denver'], 'America/Los_Angeles': ['US', 'Los Angeles'], 'America/Toronto': ['CA', 'Toronto'],
  'Asia/Kolkata': ['IN', 'India'], 'Asia/Karachi': ['PK', 'Karachi'], 'Australia/Sydney': ['AU', 'Sydney'],
};

/** Phone / tablet / computer, system and browser from the browser's user agent. */
export function deviceOf(ua: string): { device: DeviceKind; os: string; browser: string } {
  const u = ua || '';
  const tablet = /iPad|Tablet|(Android(?!.*Mobile))/i.test(u);
  const mobile = !tablet && /Mobi|iPhone|Android/i.test(u);
  const os = /iPhone|iPad|iPod/i.test(u) ? 'iOS' : /Android/i.test(u) ? 'Android' : /Windows/i.test(u) ? 'Windows' : /Mac OS X|Macintosh/i.test(u) ? 'Mac' : /Linux/i.test(u) ? 'Linux' : 'أخرى';
  const browser = /SamsungBrowser/i.test(u) ? 'Samsung' : /Edg\//i.test(u) ? 'Edge' : /OPR\/|Opera/i.test(u) ? 'Opera' : /FBAN|FBAV|Instagram/i.test(u) ? 'فيسبوك/انستجرام' : /CriOS|Chrome\//i.test(u) ? 'Chrome' : /FxiOS|Firefox/i.test(u) ? 'Firefox' : /Safari/i.test(u) ? 'Safari' : 'أخرى';
  return { device: tablet ? 'tablet' : mobile ? 'mobile' : 'desktop', os, browser };
}
