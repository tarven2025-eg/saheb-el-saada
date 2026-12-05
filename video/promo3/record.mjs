// Records real screen clips of the demo site (taps, scrolls, answers) as 30fps frame folders
// under stage/clips/<name>/ for the promo stage. Usage: node record.mjs [name,name...]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium, devices } = createRequire('/home/user/saheb-el-saada/package.json')('playwright');
const SITE = 'http://127.0.0.1:5175';
const CLIPS = new URL('./stage/clips/', import.meta.url).pathname;
const only = process.argv[2] ? process.argv[2].split(',') : null;
const want = (k) => !only || only.includes(k);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();

async function open(as, kind, path) {
  const opts = kind === 'phone' ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
  const ctx = await browser.newContext({ ...opts, locale: 'ar-EG', colorScheme: 'light' });
  await ctx.addInitScript(({ as, kind }) => {
    try { if (!sessionStorage.getItem('g')) { sessionStorage.setItem('g', '1'); localStorage.setItem('saada.demo.as', as); localStorage.setItem('saada.theme', 'light'); } } catch {}
    const clean = () => {
      document.querySelectorAll('div.bg-\\[\\#9e2228\\]').forEach((n) => { n.style.display = 'none'; });
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { const o = n.nodeValue; const v = o.replace(/ ?تجريبي ?– ?/g, ' ').replace(/ تجريبي/g, '').replace(/^ +/, ''); if (v !== o) n.nodeValue = v; }
    };
    setInterval(() => { if (document.body) clean(); }, 50);
    // visible touch ripple / desktop cursor
    addEventListener('DOMContentLoaded', () => {
      const st = document.createElement('style');
      st.textContent = `.__tap{position:fixed;z-index:99999;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;background:rgba(13,122,115,.35);border:3px solid rgba(13,122,115,.9);pointer-events:none;animation:__t .6s ease-out forwards}@keyframes __t{from{transform:scale(.4);opacity:1}to{transform:scale(1.5);opacity:0}}
      .__cur{position:fixed;z-index:99999;left:0;top:0;width:26px;height:26px;pointer-events:none;transition:none}`;
      document.head.appendChild(st);
      if (kind !== 'phone') {
        const c = document.createElement('div'); c.className = '__cur';
        c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M3 2l7 19 2.5-7.5L20 11z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg>';
        document.body.appendChild(c);
        addEventListener('mousemove', (e) => { c.style.transform = `translate(${e.clientX - 3}px,${e.clientY - 2}px)`; }, true);
      }
      addEventListener('pointerdown', (e) => { const d = document.createElement('div'); d.className = '__tap'; d.style.left = e.clientX + 'px'; d.style.top = e.clientY + 'px'; document.body.appendChild(d); setTimeout(() => d.remove(), 700); }, true);
    });
  }, { as, kind });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto(SITE + '/'); await sleep(1500);
  if (path !== '/') await go(p, path, 1400);
  return p;
}
const go = async (p, u, w = 900) => { await p.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }, u); await sleep(w); };
const main = (p) => p.locator('main');
const scroll = async (p, dy, ms = 900) => { const n = Math.round(ms / 30); for (let i = 0; i < n; i++) { await p.evaluate((d) => window.scrollBy(0, d), dy / n); await sleep(30); } };
const tap = async (p, loc, pause = 700) => { await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(); if (!b) return; const x = b.x + b.width / 2, y = b.y + b.height / 2; await p.mouse.move(x, y, { steps: 18 }); await sleep(180); await loc.click(); await sleep(pause); };

// CDP screencast -> timestamped frames -> resampled 30fps folder
async function record(p, name, fn, maxW) {
  const cdp = await p.context().newCDPSession(p);
  const frames = [];
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => { frames.push({ ts: metadata.timestamp, data }); try { await cdp.send('Page.screencastFrameAck', { sessionId }); } catch {} });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: maxW, maxHeight: 2400, everyNthFrame: 1 });
  // nudge a repaint so the first frame exists
  await p.evaluate(() => { document.body.style.outline = '0px solid transparent'; });
  await sleep(250);
  const t0 = Date.now() / 1000; const marks = [];
  const mark = (k) => marks.push([k, +(Date.now() / 1000 - t0).toFixed(2)]);
  const ok = await fn(mark);
  await sleep(400);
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
  fs.writeFileSync(`${dir}meta.json`, JSON.stringify({ frames: n, marks }));
  console.log('✓', name, n, 'frames', JSON.stringify(marks));
  return true;
}

if (want('daily')) {
  for (let i = 0; i < 16; i++) {
    const p = await open('barista', 'phone', '/');
    const ok = await record(p, 'daily', async (mark) => {
      await sleep(600); await scroll(p, 180, 700); await sleep(300); await scroll(p, -180, 500);
      mark('go'); await go(p, '/daily', 900);
      await tap(p, main(p).getByRole('button', { name: 'يلا نبدأ' }), 1300); mark('q1');
      await sleep(900);
      await tap(p, main(p).locator('button.border-2').nth(i % 3), 1100); mark('a1');
      await sleep(300); if (await main(p).locator('.bg-crimson-soft').count()) { console.log('wrong, retry'); return false; }
      await sleep(900);
      await tap(p, main(p).getByRole('button', { name: 'السؤال اللي بعده' }), 1100); mark('q2');
      await sleep(700);
      await tap(p, main(p).locator('button.border-2').nth(1), 1300); mark('a2');
      await scroll(p, 220, 700); await sleep(600);
    }, 800);
    await p.context().close();
    if (ok) break;
  }
}

if (want('menu')) {
  const p = await open('barista', 'phone', '/menu');
  await record(p, 'menu', async (mark) => {
    await sleep(500); await scroll(p, 700, 1400); await sleep(300); await scroll(p, -300, 700);
    mark('flash'); await go(p, '/menu/flashcards', 1000);
    const card = main(p).getByRole('button', { name: 'اقلب البطاقة' });
    if (await card.count()) await tap(p, card.first(), 1000);
    else { const o = main(p).locator('button.border-2, .grid button').first(); if (await o.count()) await tap(p, o, 1000); }
    mark('flipped'); await scroll(p, 350, 1000); await sleep(1200);
  }, 800);
  await p.context().close();
}

if (want('listen')) {
  const p = await open('barista', 'phone', '/menu/listen');
  await record(p, 'listen', async (mark) => {
    await sleep(800);
    const play = main(p).getByRole('button').filter({ hasText: /اسمع|شغّل|تاني|ابدأ/ }).first();
    if (await play.count()) { await tap(p, play, 1600); mark('play'); }
    await sleep(600);
    await tap(p, main(p).locator('.grid button').first(), 1400); mark('ans');
    await scroll(p, 260, 800); await sleep(900);
  }, 800);
  await p.context().close();
}

if (want('scen')) {
  const p = await open('barista', 'phone', '/academy/scenarios');
  await record(p, 'scen', async (mark) => {
    await sleep(900); await scroll(p, 150, 600);
    await tap(p, main(p).locator('.grid button').first(), 1400); mark('ans');
    await scroll(p, 300, 900); await sleep(900);
  }, 800);
  await p.context().close();
}

if (want('check')) {
  const p = await open('barista', 'phone', '/checklist');
  await record(p, 'check', async (mark) => {
    await sleep(600);
    const b = main(p).locator('input[type=checkbox]'); const n = Math.min(await b.count(), 7);
    for (let i = 0; i < n; i++) { const box = b.nth(i); await box.scrollIntoViewIfNeeded(); const bb = await box.boundingBox(); if (bb) await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, { steps: 8 }); await box.check(); await sleep(380); }
    mark('done'); await sleep(800);
  }, 800);
  await p.context().close();
}

if (want('cup')) {
  const p = await open('barista', 'phone', '/leaderboard');
  await record(p, 'cup', async () => { await sleep(900); await scroll(p, 600, 1800); await sleep(500); await scroll(p, 500, 1500); await sleep(600); }, 800);
  await p.context().close();
}

if (want('promo')) {
  const d = await open('generalManager', 'desk', '/employees/demo_bar');
  await record(d, 'promo_desk', async (mark) => {
    await d.mouse.move(700, 300); await sleep(500);
    const h = main(d).getByText('امتحان الترقية', { exact: true }).first();
    if (await h.count()) { const bb = await h.boundingBox(); await scroll(d, Math.max(0, bb.y - 250), 1200); }
    await sleep(400);
    const sel = main(d).locator('select').last();
    if (await sel.count()) { await tap(d, sel, 300); const vals = await sel.locator('option').evaluateAll((os) => os.map((o) => o.value).filter(Boolean)); if (vals.length) await sel.selectOption(vals[0]); await sleep(600); }
    const btn = main(d).getByRole('button', { name: /افتح امتحان الترقية/ });
    if (await btn.count()) { await tap(d, btn, 1500); mark('opened'); }
    await sleep(800);
  }, 1440);
  await d.context().close();
  const p = await open('barista', 'phone', '/');
  await record(p, 'promo_phone', async (mark) => {
    await sleep(600);
    const tile = main(p).getByText(/امتحان الترقية مفتوح/).first();
    if (await tile.count()) await tap(p, tile, 1000); else await go(p, '/promotion', 1000);
    mark('promo'); await scroll(p, 250, 900); await sleep(900);
  }, 800);
  await p.context().close();
}

if (want('manager')) {
  const d = await open('generalManager', 'desk', '/');
  await record(d, 'manager', async (mark) => {
    await d.mouse.move(900, 400); await sleep(400); await scroll(d, 500, 1300); await sleep(300);
    for (const u of ['/weekly', '/kpi', '/attendance', '/employees']) {
      mark(u); await go(d, u, 700); await d.mouse.move(500 + Math.random() * 600, 300 + Math.random() * 300, { steps: 20 }); await scroll(d, 450, 1200); await sleep(400);
    }
  }, 1440);
  await d.context().close();
}
await browser.close();
