import { callable, callerOf, db } from './common';

/** What is waiting for the manager right now — one list, each item opens the page that clears it. */
export const managerToDo = callable<Record<string, never>, { items: { key: string; count: number; labelAr: string; to: string; people?: { id: string; name: string }[] }[] }>(async (r) => {
  callerOf(r, 'manager');
  const n = (q: FirebaseFirestore.Query) => q.count().get().then((s) => s.data().count).catch(() => 0);
  const [join, reqs, pay, cands, selfPayFirst] = await Promise.all([
    n(db.collection('accessRequests').where('status', '==', 'pending')),
    n(db.collection('staffRequests').where('status', '==', 'pending')),
    n(db.collection('employees').where('selfPay.status', '==', 'pending')),
    n(db.collection('candidates').where('status', '==', 'tested')),
    db.collection('employees').where('selfPay.status', '==', 'pending').get().then((s) => s.docs.slice(0, 10).map((d) => ({ id: d.id, name: String(d.get('fullName') ?? '') }))).catch(() => []),
  ]);
  return {
    items: [
      { key: 'join', count: join, labelAr: 'موظفين مستنيين توافق على دخولهم', to: '/employees' },
      { key: 'requests', count: reqs, labelAr: 'طلبات أجازة وتبديل شيفت', to: '/requests/manage' },
      { key: 'selfPay', count: pay, labelAr: 'مرتبات كتبها الموظفين محتاجة تأكيدك', to: selfPayFirst[0] ? `/employees/${selfPayFirst[0].id}` : '/employees', people: selfPayFirst },
      { key: 'hiring', count: cands, labelAr: 'متقدمين خلصوا الامتحان ومستنيين إنترفيو', to: '/hiring' },
    ],
  };
});
