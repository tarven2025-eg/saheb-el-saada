/** Live demo restaurant (rid 'demo'): fake staff, one sign-in per position, so the owner can try the site as anyone.
 *  These accounts exist only inside the demo restaurant. No password is stored anywhere: the server sets a fresh
 *  one-time password on each switch (functions/src/liveDemo.ts). */
export const LIVE_DEMO_RID = 'demo';
export const LIVE_DEMO_ACCOUNTS: { key: string; label: string; email: string; name: string; positionId: string; accessRole: 'gm' | 'manager' | 'supervisor' | 'staff' }[] = [
  { key: 'gm', label: 'المدير العام', email: 'saada-demo.gm@example.com', name: 'المدير العام (تجريبي)', positionId: 'general_manager', accessRole: 'gm' },
  { key: 'manager', label: 'مدير المطعم', email: 'saada-demo.manager@example.com', name: 'مدير المطعم – وليد (تجريبي)', positionId: 'restaurant_manager', accessRole: 'manager' },
  { key: 'attendance', label: 'المشرف (حضور)', email: 'saada-demo.attendance@example.com', name: 'المشرف – رامي (تجريبي)', positionId: 'supervisor', accessRole: 'supervisor' },
  { key: 'supervisor', label: 'سوبرفايزر', email: 'saada-demo.supervisor@example.com', name: 'سوبرفايزر – ياسر (تجريبي)', positionId: 'supervisor', accessRole: 'staff' },
  { key: 'captain', label: 'كابتن', email: 'saada-demo.captain@example.com', name: 'كابتن – أحمد (تجريبي)', positionId: 'captain', accessRole: 'staff' },
  { key: 'waiter', label: 'ويتر', email: 'saada-demo.waiter@example.com', name: 'ويتر – محمود (تجريبي)', positionId: 'waiter', accessRole: 'staff' },
  { key: 'host', label: 'هوستس', email: 'saada-demo.host@example.com', name: 'هوستس – منة (تجريبي)', positionId: 'host', accessRole: 'staff' },
  { key: 'cashier', label: 'كاشير', email: 'saada-demo.cashier@example.com', name: 'كاشير – منى (تجريبي)', positionId: 'cashier', accessRole: 'staff' },
  { key: 'barista', label: 'باريستا', email: 'saada-demo.barista@example.com', name: 'باريستا – عمر (تجريبي)', positionId: 'barista', accessRole: 'staff' },
  { key: 'bar_back', label: 'بار باك', email: 'saada-demo.barback@example.com', name: 'بار باك – كريم (تجريبي)', positionId: 'bar_back', accessRole: 'staff' },
  { key: 'steward', label: 'ستيورد', email: 'saada-demo.steward@example.com', name: 'ستيورد – سيد (تجريبي)', positionId: 'steward', accessRole: 'staff' },
  { key: 'kitchen', label: 'مطبخ', email: 'saada-demo.kitchen@example.com', name: 'مطبخ – حسن (تجريبي)', positionId: 'kitchen', accessRole: 'staff' },
  { key: 'feteer', label: 'فطاطري', email: 'saada-demo.feteer@example.com', name: 'فطاطري – سامي (تجريبي)', positionId: 'feteer_maker', accessRole: 'staff' },
  { key: 'security', label: 'أمن', email: 'saada-demo.security@example.com', name: 'أمن – عادل (تجريبي)', positionId: 'security', accessRole: 'staff' },
];
