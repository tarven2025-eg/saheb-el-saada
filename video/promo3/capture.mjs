// Screenshots for the 2-minute sales video, from the demo build on :5175.
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire('/home/user/saheb-el-saada/package.json')('playwright');
const SITE = 'http://127.0.0.1:5175';
const OUT = new URL('./shots/', import.meta.url).pathname;
const only = process.argv[2] ? process.argv[2].split(',') : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
const want = (k) => !only || only.includes(k);

async function open(as, kind, path, dark = false) {
  const opts = kind === 'phone' ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
  const ctx = await browser.newContext({ ...opts, locale: 'ar-EG', colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce' });
  await ctx.addInitScript(({ as, dark }) => {
    try { if (!sessionStorage.getItem('g')) { sessionStorage.setItem('g', '1'); localStorage.setItem('saada.demo.as', as); localStorage.setItem('saada.theme', dark ? 'dark' : 'light'); } } catch {}
    const clean = () => {
      document.querySelectorAll('div.bg-\\[\\#9e2228\\]').forEach((n) => { n.style.display = 'none'; });
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { const o = n.nodeValue; const v = o.replace(/ ?تجريبي ?– ?/g, ' ').replace(/ تجريبي/g, '').replace(/^ +/, ''); if (v !== o) n.nodeValue = v; }
    };
    setInterval(() => { if (document.body) clean(); }, 60);
  }, { as, dark });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('pageerror', as, path, e.message));
  await p.goto(SITE + '/'); await sleep(1500);
  if (path !== '/') { await p.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, path); await sleep(1400); }
  return p;
}
const go = async (p, u) => { await p.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, u); await sleep(1400); };
const shot = async (p, name, full = false) => { await sleep(400); await p.screenshot({ path: `${OUT}${name}.png`, fullPage: full }); console.log('✓', name); };
const main = (p) => p.locator('main');

if (want('phone')) {
  const p = await open('barista', 'phone', '/');
  await shot(p, 'ph_home'); await shot(p, 'ph_home_full', true);
  await go(p, '/daily'); await main(p).getByRole('button', { name: 'يلا نبدأ' }).click(); await sleep(1200);
  await shot(p, 'ph_daily_q');
  await main(p).locator('button.border-2').first().click(); await sleep(1200);
  await shot(p, 'ph_daily_fb');
  for (let k = 0; k < 6; k++) { const n = main(p).getByRole('button', { name: 'السؤال اللي بعده' }); if (await n.count()) await n.click(); await sleep(900); const o = main(p).locator('button.border-2:not([disabled])'); if (await o.count()) { await o.first().click(); await sleep(900); } }
  await shot(p, 'ph_daily_done');
  await go(p, '/menu/flashcards'); await shot(p, 'ph_flash');
  const card = main(p).locator('button').filter({ hasText: /اقلب|اضغط|شوف/ }).first(); if (await card.count()) { await card.click(); await sleep(700); }
  await shot(p, 'ph_flash_back');
  await go(p, '/menu/listen'); await shot(p, 'ph_listen');
  await main(p).locator('.grid button').first().click(); await sleep(800); await shot(p, 'ph_listen_ans');
  await go(p, '/academy/scenarios'); await shot(p, 'ph_scen');
  await main(p).locator('.grid button').first().click(); await sleep(800); await shot(p, 'ph_scen_ans');
  await go(p, '/checklist');
  const b = main(p).locator('input[type=checkbox]'); const n = await b.count(); for (let i = 0; i < n - 2; i++) await b.nth(i).check();
  await shot(p, 'ph_check');
  await go(p, '/promotion'); await shot(p, 'ph_promo');
  await go(p, '/leaderboard'); await shot(p, 'ph_cup');
  await go(p, '/daily/history'); await shot(p, 'ph_history');
  await go(p, '/menu'); await shot(p, 'ph_menu');
  await p.context().close();
  const d = await open('barista', 'phone', '/', true); await shot(d, 'ph_home_dark'); await d.context().close();
  const w = await open('waiter', 'phone', '/'); await shot(w, 'ph_home_waiter'); await go(w, '/menu/listen'); await shot(w, 'ph_listen_waiter'); await w.context().close();
}

if (want('desk')) {
  const p = await open('generalManager', 'desk', '/');
  await shot(p, 'dk_manager');
  for (const [u, n] of [['/weekly', 'dk_weekly'], ['/kpi', 'dk_kpi'], ['/attendance', 'dk_att'], ['/employees', 'dk_emps'], ['/leaderboard', 'dk_cup'], ['/reports', 'dk_reports'], ['/menu/reference', 'dk_menuref']]) { await go(p, u); await shot(p, n); }
  await go(p, '/employees/demo_bar'); await shot(p, 'dk_profile');
  const pg = main(p).getByText('امتحان الترقية', { exact: true }); if (await pg.count()) { await pg.first().scrollIntoViewIfNeeded(); await sleep(400); await shot(p, 'dk_profile_promo'); }
  await go(p, '/menu/reference?item=iced_latte'); await sleep(600); await shot(p, 'dk_recipe');
  await p.context().close();
}
await browser.close();
