import { createRequire } from 'module';
const require = createRequire('/home/user/saheb-el-saada/package.json');
const { chromium } = require('playwright');
const br = await chromium.launch();
const p = await br.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:8767/index.html'); await p.evaluate(() => window.ready);
for (const t of process.argv.slice(2).map(Number)) { await p.evaluate((t) => window.render(t), t); await p.screenshot({ path: `prev_${t}.jpg`, type: 'jpeg', quality: 70 }); }
await br.close();
