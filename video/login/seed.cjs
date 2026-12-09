process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'; process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099';
const admin = require('/home/user/saheb-el-saada/functions/node_modules/firebase-admin');
admin.initializeApp({ projectId: 'demo-saheb' });
const R = admin.firestore().collection('restaurants').doc('saada');
(async () => {
  await R.collection('employees').doc('vidAhmed').set({ status: 'unlinked', uid: null, positionId: 'waiter', accessRole: 'staff', deviceUserId: null, employeeCode: '2481', fullName: 'أحمد محمد علي', altCodes: [] });
  try { const u = await admin.auth().getUserByEmail('ahmed.servio@gmail.com'); await admin.auth().deleteUser(u.uid); await admin.firestore().doc('memberships/'+u.uid).delete(); } catch {}
  console.log((await R.get()).get('joinCode')); process.exit(0);
})();
