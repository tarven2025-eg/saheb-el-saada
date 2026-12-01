/* Background notifications from "كوته" (Firebase Cloud Messaging). Config below is the public web config. */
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
