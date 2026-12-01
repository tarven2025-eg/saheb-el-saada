import { app, call, IS_DEMO } from './firebase';

/** Enables "كوته" reminders as phone/desktop notifications (Firebase Cloud Messaging). */
export async function enablePush(): Promise<void> {
  if (IS_DEMO) throw new Error('التذكيرات على الموبايل بتشتغل في النسخة الكاملة. هنا بتشوفها جوه الموقع بس.');
  const vapidKey = import.meta.env.VITE_FCM_VAPID_KEY;
  if (!vapidKey) throw new Error('لم يتم إعداد مفتاح الإشعارات (VITE_FCM_VAPID_KEY) بعد.');
  const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
  if (!(await isSupported())) throw new Error('المتصفح ده مش بيدعم الإشعارات. على الآيفون: ضيف الموقع للشاشة الرئيسية الأول (مشاركة ← Add to Home Screen) وافتحه من هناك.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('لازم توافق على الإشعارات من المتصفح.');
  const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: reg });
  await call('registerPushToken', { token });
}
export const pushPermission = () => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
