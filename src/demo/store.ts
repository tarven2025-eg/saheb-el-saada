/* In-browser data store for the offline PREVIEW build only (sample data, nothing is saved). */
type Data = Record<string, unknown>;
const docs = new Map<string, Data>();
const listeners = new Set<() => void>();
let ready: Promise<void> | null = null;

export function loadStore(): Promise<void> {
  ready ??= fetch(`${import.meta.env.BASE_URL}demo/data.json`).then((r) => r.json()).then((j: Record<string, Data>) => {
    for (const [k, v] of Object.entries(j)) docs.set(k, v);
  });
  return ready;
}
export const storeReady = () => loadStore();
export const getDoc = (path: string) => docs.get(path);
export function setDocData(path: string, data: Data, merge = false) {
  docs.set(path, merge ? { ...(docs.get(path) ?? {}), ...data } : data);
  queueMicrotask(() => listeners.forEach((l) => l()));
}
export function listDocs(colPath: string) {
  const depth = colPath.split('/').length + 1;
  return [...docs.entries()].filter(([k]) => k.startsWith(colPath + '/') && k.split('/').length === depth);
}
export function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export const newId = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);

export const DEMO_USERS = {
  gm: { email: 'tarven1900@gmail.com', name: 'الإدارة العليا', role: 'gm' },
  generalManager: { email: 'demo.generalmanager@example.com', name: 'المدير العام', role: 'manager' },
  captain: { email: 'demo.captain@example.com', name: 'كابتن تجريبي – أحمد', role: 'staff' },
  waiter: { email: 'demo.waiter1@example.com', name: 'ويتر تجريبي – محمود', role: 'staff' },
  supervisor: { email: 'demo.supervisor@example.com', name: 'سوبرفايزر تجريبي – ياسر', role: 'staff' },
  attendance: { email: 'demo.attendance@example.com', name: 'المشرف تجريبي – رامي', role: 'supervisor' },
  headBarista: { email: 'demo.headbarista@example.com', name: 'هيد باريستا تجريبي – نور', role: 'staff' },
  barista: { email: 'demo.barista@example.com', name: 'باريستا تجريبي – عمر', role: 'staff' },
  bartender: { email: 'demo.bartender@example.com', name: 'بارتندر تجريبي – كريم', role: 'staff' },
  chef: { email: 'demo.chef@example.com', name: 'شيف تجريبي – حسن', role: 'staff' },
  housekeeping: { email: 'demo.housekeeping@example.com', name: 'هاوس كيبنج تجريبي – سعاد', role: 'staff' },
  steward: { email: 'demo.steward@example.com', name: 'ستيورد تجريبي – سيد', role: 'staff' },
} as const;
export type DemoUserKey = keyof typeof DEMO_USERS;
export function demoIdentity(key: DemoUserKey) {
  const u = DEMO_USERS[key];
  const emp = [...docs.entries()].find(([k, v]) => k.startsWith('employees/') && k.split('/').length === 2 && (v.email === u.email || (key === 'gm' && v.accessRole === 'gm')));
  const eid = emp ? emp[0].split('/')[1] : 'gm';
  return { uid: String(emp?.[1].uid ?? `demo-${key}`), eid, ...u };
}
