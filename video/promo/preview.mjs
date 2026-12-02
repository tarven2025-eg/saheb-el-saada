import { createRequire } from 'module';
const require = createRequire('/home/user/saheb-el-saada/package.json');
const { chromium } = require('playwright');
const out = process.argv[2]; const times = process.argv.slice(3).map(Number);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
p.on('pageerror', (e) => console.log('PAGEERR', e.message));
p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
await p.goto('http://127.0.0.1:8765/index.html');
await p.evaluate(() => window.ready);
for (const t of times) {
  await p.evaluate((t) => window.render(t), t);
  await p.screenshot({ path: `${out}/f_${t.toFixed(2)}.jpg`, type: 'jpeg', quality: 80 });
}
await b.close();
