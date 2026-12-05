import { createRequire } from 'node:module';
const { chromium, devices } = createRequire('/home/user/saheb-el-saada/package.json')('playwright');
const OUT = new URL('./shots/', import.meta.url).pathname; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch();
for (let i = 0; i < 12; i++) {
  const ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'ar-EG', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('g')) { sessionStorage.setItem('g', '1'); localStorage.setItem('saada.demo.as', 'barista'); localStorage.setItem('saada.theme', 'light'); } setInterval(() => document.querySelectorAll('div.bg-\\[\\#9e2228\\]').forEach((n) => { n.style.display = 'none'; }), 60); });
  const p = await ctx.newPage(); await p.goto('http://127.0.0.1:5175/'); await sleep(1500);
  await p.evaluate(() => { history.pushState({}, '', '/daily'); dispatchEvent(new PopStateEvent('popstate')); }); await sleep(1200);
  await p.locator('main').getByRole('button', { name: 'يلا نبدأ' }).click(); await sleep(1200);
  await p.locator('main button.border-2').nth(i % 2).click(); await sleep(1100);
  if (!(await p.getByText('الإجابة الصح').count())) { await p.screenshot({ path: OUT + 'ph_daily_ok.png' }); console.log('ok', i); break; }
  await ctx.close();
}
await b.close();
