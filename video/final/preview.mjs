import { createRequire } from 'module';
const { chromium } = createRequire('/home/user/saheb-el-saada/package.json')('playwright');
const [out, ...ts] = process.argv.slice(2);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (e) => console.log('PAGEERR', e.message));
await p.goto('http://127.0.0.1:8767/index.html'); await p.evaluate(() => window.ready);
for (const t of ts) { await p.evaluate((t) => window.render(t), +t); await p.screenshot({ path: `${out}/f_${t}.jpg`, type: 'jpeg', quality: 80 }); }
await b.close();
