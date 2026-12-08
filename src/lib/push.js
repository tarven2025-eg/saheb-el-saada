import { app, call, IS_DEMO } from './firebase';
/** Enables daily reminders as phone/desktop notifications (Firebase Cloud Messaging). */
export async function enablePush() {
    if (IS_DEMO)
        throw new Error('التذكيرات على الموبايل بتشتغل في النسخة الكاملة. هنا بتشوفها جوه الموقع بس.');
    // Without a custom key the Firebase SDK uses its built-in public key, which works for this project.
    const vapidKey = import.meta.env.VITE_FCM_VAPID_KEY || undefined;
    const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
    if (!(await isSupported()))
        throw new Error('المتصفح ده مش بيدعم الإشعارات. على الآيفون: ضيف الموقع للشاشة الرئيسية الأول (مشاركة ← Add to Home Screen) وافتحه من هناك.');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted')
        throw new Error('لازم توافق على الإشعارات من المتصفح.');
    const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const token = await getToken(getMessaging(app), { ...(vapidKey ? { vapidKey } : {}), serviceWorkerRegistration: reg });
    await call('registerPushToken', { token });
}
export const pushPermission = () => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
