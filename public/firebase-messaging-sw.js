/* Background notifications (Firebase Cloud Messaging). Config below is the public web config. */
importScripts('https://www.gstatic.com/firebasejs/12.6.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey: 'AIzaSyA8zyScPyNul1gtaKha4eF0FDm0kAWCVNg',
  authDomain: 'saheb-el-saada.firebaseapp.com',
  projectId: 'saheb-el-saada',
  storageBucket: 'saheb-el-saada.firebasestorage.app',
  messagingSenderId: '1086349467678',
  appId: '1:1086349467678:web:96d7cfa3ffd71c38ec0e0f',
});
firebase.messaging();

/* Tapping a notification opens (or focuses) the site on the right page. */
self.addEventListener('notificationclick', (event) => {
  const d = event.notification.data || {};
  const link = (d.FCM_MSG && d.FCM_MSG.data && d.FCM_MSG.data.link) || d.link || '/';
  event.notification.close();
  event.waitUntil((async () => {
    const url = new URL(link, self.location.origin).href;
    const wins = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) { if (w.url.startsWith(self.location.origin)) { await w.focus(); if ('navigate' in w) await w.navigate(url).catch(() => {}); return; } }
    await clients.openWindow(url);
  })());
});
