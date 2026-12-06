// Records real screen clips from the demo build (http://127.0.0.1:5175) into stage/clips/<name>/
// as 30fps JPEG frames + meta.json {frames, w, h, marks, boxes}. Boxes are element rectangles
// (in recorded-pixel space) captured live, used by the stage for tracked zoom + highlight.
// Usage: node record.mjs [name,name...]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium, devices } = createRequire('/home/user/saheb-el-saada/package.json')('playwright');
const SITE = 'http://127.0.0.1:5175';
const CLIPS = new URL('./stage/clips/', import.meta.url).pathname;
const only = process.argv[2] ? process.argv[2].split(',') : null;
const want = (k) => !only || only.includes(k);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
const DSF = 1.25;

async function open(as, kind, path) {
  const opts = kind === 'phone' ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: DSF };
  const ctx = await browser.newContext({ ...opts, locale: 'ar-EG', colorScheme: 'light' });
  await ctx.addInitScript(({ as, kind }) => {
    try { if (!sessionStorage.getItem('g')) { sessionStorage.setItem('g', '1'); localStorage.setItem('saada.demo.as', as); localStorage.setItem('saada.theme', 'light'); } } catch {}
    const clean = () => {
      document.querySelectorAll('div.bg-\\[\\#9e2228\\]').forEach((n) => { n.style.display = 'none'; });
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { const o = n.nodeValue; const v = o.replace(/ ?تجريبي ?– ?/g, ' ').replace(/ تجريبي/g, '').replace(/^ +/, '').replace(/demo\.([a-z0-9]+)@example\.com/g, '$1@saheb.app').replace(/tarven1900@gmail\.com/g, 'gm@saheb.app'); if (v !== o) n.nodeValue = v; }
      document.querySelectorAll('span,div').forEach((e) => { if (e.childElementCount === 0 && /^(تجريبي|بيانات تجريبية)$/.test(e.textContent.trim())) e.style.display = 'none'; });
    };
    setInterval(() => { if (document.body) clean(); }, 40);
    addEventListener('DOMContentLoaded', () => {
      const st = document.createElement('style');
      st.textContent = `.__tap{position:fixed;z-index:99999;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(13,122,115,.28);border:3px solid rgba(13,122,115,.9);pointer-events:none;animation:__t .55s ease-out forwards}@keyframes __t{from{transform:scale(.4);opacity:1}to{transform:scale(1.6);opacity:0}}
      .__cur{position:fixed;z-index:99999;left:0;top:0;width:24px;height:24px;pointer-events:none}`;
      document.head.appendChild(st);
      if (kind !== 'phone') {
        const c = document.createElement('div'); c.className = '__cur';
        c.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M3 2l7 19 2.5-7.5L20 11z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg>';
        c.style.transform = 'translate(-60px,-60px)'; document.body.appendChild(c);
        addEventListener('mousemove', (e) => { c.style.transform = `translate(${e.clientX - 3}px,${e.clientY - 2}px)`; }, true);
      }
      addEventListener('pointerdown', (e) => { const d = document.createElement('div'); d.className = '__tap'; d.style.left = e.clientX + 'px'; d.style.top = e.clientY + 'px'; document.body.appendChild(d); setTimeout(() => d.remove(), 650); }, true);
    });
  }, { as, kind });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto(SITE + '/'); await sleep(1500);
  if (path !== '/') await go(p, path, 1500);
  return p;
}
const go = async (p, u, w = 900) => { await p.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }, u); await sleep(w); };
const main = (p) => p.locator('main');
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const scroll = async (p, dy, ms = 900) => { const y0 = await p.evaluate(() => scrollY); const n = Math.round(ms / 30); for (let i = 1; i <= n; i++) { await p.evaluate((y) => window.scrollTo(0, y), y0 + dy * ease(i / n)); await sleep(30); } };
const glide = async (p, loc, steps = 22) => { const b = await loc.boundingBox(); if (b) await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps }); return b; };
let TAPS = [];
const tap = async (p, loc, pause = 700) => { await loc.scrollIntoViewIfNeeded(); await glide(p, loc); await sleep(160); TAPS.push(Date.now() / 1000); await loc.click(); await sleep(pause); };

async function record(p, name, fn, maxW) {
  const cdp = await p.context().newCDPSession(p);
  const frames = [];
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => { frames.push({ ts: metadata.timestamp, data }); try { await cdp.send('Page.screencastFrameAck', { sessionId }); } catch {} });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: maxW, maxHeight: 2600, everyNthFrame: 1 });
  await p.evaluate(() => { document.body.style.outline = '0px solid transparent'; });
  await sleep(300);
  const t0 = Date.now() / 1000; TAPS = []; const marks = []; const boxes = [];
  const now = () => +(Date.now() / 1000 - t0).toFixed(2);
  const vw = await p.evaluate(() => innerWidth);
  const api = {
    mark: (k) => marks.push([k, now()]),
    box: async (loc, label, hold = 1.6, card = true) => {
      let b = null;
      try { b = await loc.first().evaluate((el, card) => { const c = card ? (el.closest('table') || el.closest('[class*="rounded-2xl"]') || el.closest('[class*="rounded-xl"]') || el) : el; const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, innerHeight - r.y) }; }, card, { timeout: 4000 }); } catch (e) { console.log('box miss', label); }
      if (b) boxes.push({ t: now(), hold, label, x: b.x / vw, y: b.y / vw, w: b.width / vw, h: b.height / vw }); },
  };
  const ok = await fn(api);
  await sleep(350);
  const dur = Date.now() / 1000 - t0;
  await cdp.send('Page.stopScreencast');
  if (ok === false) return false;
  const dir = CLIPS + name + '/'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const n = Math.floor(dur * 30); let j = 0;
  for (let f = 0; f < n; f++) {
    const t = t0 + f / 30;
    while (j + 1 < frames.length && frames[j + 1].ts <= t) j++;
    fs.writeFileSync(`${dir}${String(f).padStart(4, '0')}.jpg`, Buffer.from(frames[j].data, 'base64'));
  }
  const vh = await p.evaluate(() => innerHeight);
  fs.writeFileSync(`${dir}meta.json`, JSON.stringify({ frames: n, aspect: vh / vw, marks, boxes, taps: TAPS.map((x) => +(x - t0).toFixed(2)) }));
  console.log('✓', name, n, 'frames', JSON.stringify(marks), boxes.map((b) => b.label + '@' + b.t).join(' '));
  return true;
}

// ---------- desktop (general manager) ----------
if (want('dash')) {
  const d = await open('generalManager', 'desk', '/manager');
  await record(d, 'dash', async ({ mark, box }) => {
    await d.mouse.move(1100, 160); await sleep(500);
    const cards = main(d).locator('.grid').first();
    await glide(d, main(d).getByText('عدد الموظفين').first()); await box(cards, 'stats', 2.2); await sleep(2000);
    mark('kpi'); await scroll(d, 520, 1500);
    const dist = main(d).getByText('توزيع تقديرات KPI').first(); await glide(d, dist); await sleep(300);
    await box(dist, 'dist', 2.0); await sleep(1900);
    mark('dept'); await scroll(d, 420, 1300);
    const dept = main(d).getByText('مقارنة الأقسام').first(); await glide(d, dept); await sleep(300);
    await box(dept, 'dept', 2.0); await sleep(2000);
  }, 1800);
  await d.context().close();
}

if (want('emps')) {
  const d = await open('generalManager', 'desk', '/employees');
  await record(d, 'emps', async ({ mark, box }) => {
    await d.mouse.move(900, 200); await sleep(400);
    await box(main(d).locator('table').first(), 'table', 2.2);
    await glide(d, main(d).locator('table tbody tr').nth(1)); await sleep(500);
    await glide(d, main(d).locator('table tbody tr').nth(3)); await sleep(500);
    await scroll(d, 260, 1000); await sleep(300); await scroll(d, -260, 700);
    mark('requests'); const tab = main(d).getByText(/طلبات الانضمام/).first();
    await tap(d, tab, 1100);
    await box(main(d).locator('table, ul, .space-y-3').first(), 'requests', 2.4);
    const ok = main(d).getByRole('button', { name: /اعتماد|قبول|موافقة|ربط/ }).first();
    if (await ok.count()) await glide(d, ok, 26); await sleep(1800);
  }, 1800);
  await d.context().close();
}

if (want('eval')) {
  const d = await open('generalManager', 'desk', '/evaluate');
  await record(d, 'eval', async ({ mark, box }) => {
    await d.mouse.move(800, 220); await sleep(300);
    const sels = main(d).locator('select');
    await glide(d, sels.nth(0)); await sleep(200);
    const ev = await sels.nth(0).locator('option').evaluateAll((os) => os.map((o) => [o.value, o.textContent]).filter(([v, t]) => v && /الكابتن/.test(t)));
    TAPS.push(Date.now() / 1000); await sels.nth(0).selectOption(ev[0]?.[0] ?? { index: 3 }); await sleep(500);
    await glide(d, sels.nth(1)); await sleep(200);
    const tv = await sels.nth(1).locator('option').evaluateAll((os) => os.map((o) => o.value).filter(Boolean));
    TAPS.push(Date.now() / 1000); await sels.nth(1).selectOption(tv[0]); await sleep(900);
    mark('ratings');
    const first = main(d).getByRole('button', { name: 'تقييم 1' }).first(); await first.scrollIntoViewIfNeeded().catch(() => {});
    const y = await d.evaluate(() => scrollY); await d.evaluate((y) => scrollTo(0, y - 140), y); await sleep(300);
    const rows = await main(d).getByRole('button', { name: 'تقييم 4' }).count();
    const pick = [5, 4, 4, 2, 5, 3];
    for (let i = 0; i < Math.min(rows, 6); i++) { await tap(d, main(d).getByRole('button', { name: `تقييم ${pick[i]}` }).nth(i), 260); if (i === 2) await box(main(d).getByRole('button', { name: 'تقييم 1' }).nth(0), 'criteria', 2.2); }
    await sleep(700);
  }, 1800);
  await d.context().close();
}

if (want('dev')) {
  const d = await open('generalManager', 'desk', '/development/manage');
  await record(d, 'dev', async ({ mark, box }) => {
    await d.mouse.move(900, 220); await sleep(500);
    const plan = main(d).getByText(/خطة|استقبال الضيف/).nth(1);
    await glide(d, plan); await box(plan, 'plan', 2.4); await sleep(2200);
    await scroll(d, 380, 1400); await sleep(900);
  }, 1800);
  await d.context().close();
}

if (want('cup')) {
  const d = await open('generalManager', 'desk', '/leaderboard');
  await record(d, 'cup', async ({ mark, box }) => {
    await d.mouse.move(900, 220); await sleep(400);
    const cup = main(d).getByText(/كاس الأقسام/).first();
    await glide(d, cup); await box(cup, 'cup', 2.0); await sleep(1900);
    mark('rank'); await scroll(d, 420, 1400); await sleep(400);
    await box(main(d).getByText('520 XP').first(), 'rank', 2.0); await sleep(1800);
  }, 1800);
  await d.context().close();
}

if (want('kpi')) {
  const d = await open('generalManager', 'desk', '/kpi');
  await record(d, 'kpi', async ({ mark, box }) => {
    await d.mouse.move(900, 200); await sleep(400);
    await glide(d, main(d).getByRole('button', { name: /حساب الكل/ }).first()); await sleep(600);
    await scroll(d, 380, 1300); await sleep(500);
    mark('reports'); await go(d, '/reports', 900);
    await box(main(d).locator('table').first(), 'report', 2.2);
    await glide(d, main(d).getByRole('button', { name: /طباعة|CSV/ }).first()); await sleep(900);
    await scroll(d, 300, 1100); await sleep(700);
  }, 1800);
  await d.context().close();
}

if (want('promo')) {
  const d = await open('generalManager', 'desk', '/employees/demo_bar');
  await record(d, 'promo', async ({ mark, box }) => {
    await d.mouse.move(900, 200); await sleep(500);
    const h = main(d).getByText('امتحان الترقية', { exact: true }).first();
    await glide(d, h); await box(h, 'card', 3.2); await sleep(700);
    const sel = main(d).locator('select').first();
    if (await sel.count()) { await glide(d, sel); const vals = await sel.locator('option').evaluateAll((os) => os.map((o) => o.value).filter(Boolean)); TAPS.push(Date.now() / 1000); if (vals.length) await sel.selectOption(vals[0]); await sleep(700); }
    const btn = main(d).getByRole('button', { name: /افتح امتحان الترقية/ });
    if (await btn.count()) { await tap(d, btn, 1600); mark('opened'); }
    await scroll(d, 300, 1200); const path = main(d).getByText('المسار الوظيفي').first(); await glide(d, path); await box(path, 'path', 2.4); await sleep(2400);
  }, 1800);
  await d.context().close();
}

if (want('promoph')) {
  const p = await open('barista', 'phone', '/promotion');
  await record(p, 'promoph', async ({ mark }) => {
    await sleep(1200); await scroll(p, 200, 800); await sleep(600);
    const start = main(p).getByRole('button', { name: /ابدأ الامتحان/ }).first();
    if (await start.count()) { await tap(p, start, 1800); mark('exam'); }
    await sleep(800);
    const opt = main(p).locator('button.border-2, label:has(input[type=radio]), .grid button').first();
    if (await opt.count()) { await tap(p, opt, 1200); mark('ans'); }
    await scroll(p, 250, 900); await sleep(1200);
  }, 800);
  await p.context().close();
}

if (want('ai')) {
  const d = await open('generalManager', 'desk', '/ai');
  await record(d, 'ai', async ({ mark, box }) => {
    await d.mouse.move(900, 300); await sleep(500);
    const inp = main(d).getByLabel('رسالتك').first();
    await inp.scrollIntoViewIfNeeded(); await glide(d, inp); await sleep(200); TAPS.push(Date.now() / 1000); await inp.click();
    mark('type'); await inp.pressSequentially('ذكّر اللي لسه متدربوش النهارده', { delay: 85 }); await sleep(400);
    const send = main(d).locator('button[type=submit]').first(); await tap(d, send, 300); mark('sent');
    const run = main(d).getByRole('button', { name: /نفّذ/ }).first();
    await run.waitFor({ timeout: 8000 }); await sleep(500); mark('card');
    await box(run, 'card', 2.6); await glide(d, run, 26); await sleep(1500);
    TAPS.push(Date.now() / 1000); await run.click(); mark('run'); await sleep(2200);
  }, 1800);
  await d.context().close();
}

if (want('weekly')) {
  const d = await open('generalManager', 'desk', '/weekly');
  await record(d, 'weekly', async ({ mark, box }) => {
    await d.mouse.move(900, 220); await sleep(500);
    await box(main(d).locator('.grid').first(), 'stats', 2.2); await sleep(1800);
    await scroll(d, 380, 1400); await sleep(1200);
  }, 1800);
  await d.context().close();
}

if (want('traps')) {
  const p = await open('barista', 'phone', '/menu/traps');
  await record(p, 'traps', async ({ mark }) => {
    await sleep(900); await scroll(p, 260, 900); await sleep(700); await scroll(p, -260, 600);
    const t = main(p).getByRole('button', { name: /اختبر نفسك/ }).first();
    if (await t.count()) { await tap(p, t, 1100); mark('quiz'); }
    const o = main(p).locator('button.rounded-xl.border').first();
    if (await o.count()) { await tap(p, o, 1500); mark('ans'); }
    await sleep(800);
  }, 800);
  await p.context().close();
}

if (want('pos')) {
  const p = await open('barista', 'phone', '/menu/pos');
  await record(p, 'pos', async ({ mark }) => {
    await sleep(800); await scroll(p, 300, 900);
    const items = main(p).locator('button.rounded-lg.border');
    for (const i of [0, 2, 3]) { if (await items.nth(i).count()) await tap(p, items.nth(i), 550); }
    mark('added'); await scroll(p, 700, 1300); await sleep(1300);
  }, 800);
  await p.context().close();
}

if (want('rush')) {
  const p = await open('barista', 'phone', '/menu/rush');
  await record(p, 'rush', async ({ mark }) => {
    await sleep(700);
    const b = main(p).getByRole('button', { name: /ابدأ/ }).first();
    if (await b.count()) { await tap(p, b, 900); mark('go'); }
    for (let k = 0; k < 3; k++) { const o = main(p).locator('button.rounded-xl.border, .grid button').first(); if (await o.count()) await tap(p, o, 750); }
    await sleep(800);
  }, 800);
  await p.context().close();
}
await browser.close();
