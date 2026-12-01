// Exports the LOCAL emulator Firestore to public/demo-data.json for the offline preview build.
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
const { initializeApp } = require(require.resolve('firebase-admin/app', { paths: [__dirname + '/../functions'] }));
const { getFirestore, Timestamp } = require(require.resolve('firebase-admin/firestore', { paths: [__dirname + '/../functions'] }));
initializeApp({ projectId: 'demo-saheb' });
const db = getFirestore();
const conv = (v) => v instanceof Timestamp ? { seconds: v.seconds, nanoseconds: v.nanoseconds } : Array.isArray(v) ? v.map(conv) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, conv(x)])) : v;
(async () => {
  const out = {};
  async function walk(cols) {
    for (const c of cols) {
      const s = await c.get();
      for (const d of s.docs) { out[d.ref.path] = conv(d.data()); await walk(await d.ref.listCollections()); }
    }
  }
  await walk(await db.listCollections());
  for (const p of Object.keys(out)) if (/^(examKeys|examEventSecrets|deviceSecrets|counters)\//.test(p)) delete out[p];
  require('fs').writeFileSync(process.argv[2], JSON.stringify(out));
  console.log(Object.keys(out).length, 'docs');
})();
