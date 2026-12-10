import { app, call, IS_DEMO } from './firebase';

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
/** iPhone only allows web notifications for a site added to the Home Screen. */
export const needsInstallForPush = () => isIos() && !isStandalone();

async function register(ask: boolean): Promise<boolean> {
  if (IS_DEMO) throw new Error('التذكيرات على الموبايل بتشتغل في النسخة الكاملة. هنا بتشوفها جوه الموقع بس.');
  // Without a custom key the Firebase SDK uses its built-in public key, which works for this project.
  const vapidKey = import.meta.env.VITE_FCM_VAPID_KEY || undefined;
  const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
  if (!(await isSupported())) {
    if (!ask) return false;
    throw new Error(needsInstallForPush()
      ? 'على الآيفون: دوس زرار المشاركة ⬆️ ← «Add to Home Screen»، وافتح Servio من الأيقونة اللي على الشاشة، وبعدين فعّل الإشعارات.'
      : 'المتصفح ده مش بيدعم الإشعارات. افتح الموقع من Chrome.');
  }
  if (Notification.permission !== 'granted') {
    if (!ask) return false;
    if ((await Notification.requestPermission()) !== 'granted') throw new Error('الإشعارات اترفضت. افتح إعدادات الموقع في المتصفح وخلّي «الإشعارات» مسموحة.');
  }
  const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const messaging = getMessaging(app);
  const token = await getToken(messaging, { ...(vapidKey ? { vapidKey } : {}), serviceWorkerRegistration: reg });
  await call('registerPushToken', { token });
  listenForeground(reg);
  return true;
}

/** Turns phone notifications on (asks the browser). */
export async function enablePush(): Promise<void> { await register(true); }

/** On every visit: if he already allowed notifications, refresh his device token silently (tokens change). */
export async function syncPush(): Promise<void> {
  try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') await register(false); } catch { /* best effort */ }
}

let listening = false;
/** While the site is open, the browser doesn't show pushes by itself — show it as a real notification anyway. */
async function listenForeground(reg: ServiceWorkerRegistration) {
  if (listening) return;
  listening = true;
  const { getMessaging, onMessage } = await import('firebase/messaging');
  onMessage(getMessaging(app), (p) => {
    const n = p.notification ?? {};
    reg.showNotification(n.title ?? 'Servio', { body: n.body, icon: '/servio-192.png', badge: '/badge-96.png', dir: 'rtl', lang: 'ar', data: { link: p.data?.link ?? '/' }, tag: p.messageId } as NotificationOptions);
  });
}

export const pushPermission = () => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
