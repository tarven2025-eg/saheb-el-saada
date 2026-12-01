// Records each scene (stage page + live preview site inside a device frame) and muxes it with its voiceover.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const V = process.argv[2];
const only = process.argv[3] ? process.argv[3].split(',') : null;
const SITE = 'http://127.0.0.1:4173';
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SCENES = {
  s01: {}, s02: {}, s03: {}, s10: {}, s12: {}, s13: {}, s14: {}, s15: {}, s16: {},
  // the chain builds up silently, then the voice lands the punchline as the banner appears
  s17: { delay: 6.8, visual: 9.5 },
  s04: { as: 'waiter', src: '/', run: async (f, T) => { await at(T, .45); await f.evaluate(() => window.scrollTo({ top: 330, behavior: 'smooth' })); await at(T, .8); await f.evaluate(() => window.scrollTo({ top: 120, behavior: 'smooth' })); } },
  s05: { as: 'waiter', src: '/daily', extra: 3.5, run: async (f, T) => {
    await at(T, .12); await hiClick(f, 'button:has-text("يلا نبدأ")');
    await at(T, .38); await hiClick(f, 'main .grid.gap-2 > button >> nth=0');
    await at(T, .62); await hiClick(f, 'button:has-text("السؤال اللي بعده")');
    await at(T, .8); await hiClick(f, 'main .grid.gap-2 > button >> nth=1');
  } },
  s06: { as: 'waiter', src: '/menu/flashcards', run: async (f, T) => {
    await at(T, .18); await hiClick(f, 'main button.rounded-lg.border >> nth=0').catch(() => {});
    await at(T, .4); await f.goto(SITE + '/academy'); await sleep(900);
    await at(T, .55); await hiClick(f, 'a:has-text("مسار وظيفتك")');
    await at(T, .7); await hiClick(f, 'a:has-text("دورك ومسؤولياتك")');
  } },
  s07: { as: 'waiter', src: '/leaderboard', run: async (f, T) => { await at(T, .55); await f.evaluate(() => window.scrollTo({ top: 260, behavior: 'smooth' })); } },
  s08: { as: 'captain', src: '/attendance', run: async (f, T) => {
    await at(T, .1); await f.setInputFiles('input[type=file]', V + '/today.xlsx');
    await at(T, .3); await f.evaluate(() => window.scrollTo({ top: 420, behavior: 'smooth' }));
    await at(T, .5); await f.evaluate(() => window.scrollTo({ top: 300, behavior: 'smooth' }));
    await at(T, .6); await hiClick(f, 'button:has-text("تأكيد وحفظ")');
    await at(T, .78); await hiClick(f, 'button:has-text("ملخص بالذكاء الاصطناعي")');
    await sleep(900); await f.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
  } },
  s09: { as: 'gm', src: '/manager', run: async (f, T) => {
    await at(T, .3); await f.evaluate(() => window.scrollTo({ top: 200, behavior: 'smooth' }));
    await at(T, .62); await hiClick(f, 'button:has-text("فكّر اللي متدربوش")');
  } },
  s11: { as: 'gm', src: '/attendance', run: async (f, T) => {
    await at(T, .05); await hiClick(f, 'button:has-text("كشف الشهر (Excel)")');
    await sleep(500); await f.fill('input[type=month]', '2026-11');
    await at(T, .3); await hiClick(f, 'button:has-text("تصدير Excel")').catch(() => {});
    await at(T, .48); await hiClick(f, 'button[aria-label="افتح المساعد"]');
    await sleep(600); await f.fill('input[aria-label="رسالتك"]', 'لخّصلي الكي بي آي بتاع الفريق');
    await at(T, .6); await f.press('input[aria-label="رسالتك"]', 'Enter');
  } },
};

let t0 = 0;
async function at(T, frac) { const target = t0 + frac * T * 1000; const w = target - Date.now(); if (w > 0) await sleep(w); }
async function hiClick(f, sel) {
  const el = f.locator(sel).first();
  await el.scrollIntoViewIfNeeded().catch(() => {});
  await el.evaluate((n) => { n.style.transition = 'box-shadow .3s'; n.style.boxShadow = '0 0 0 5px #b8841e, 0 0 30px 6px rgba(184,132,30,.6)'; n.style.borderRadius = n.style.borderRadius || '12px'; }).catch(() => {});
  await sleep(550);
  await el.click({ force: true }).catch(() => {});
  await el.evaluate((n) => { n.style.boxShadow = ''; }).catch(() => {});
}

(async () => {
  const b = await chromium.launch();
  const list = Object.keys(SCENES).sort().filter((s) => (!only || only.includes(s)) && fs.existsSync(`${V}/audio/${s}.mp3`));
  fs.mkdirSync(`${V}/rec`, { recursive: true }); fs.mkdirSync(`${V}/clips`, { recursive: true });
  for (const s of list) {
    const sc = SCENES[s];
    const A = dur(`${V}/audio/${s}.mp3`);
    const delay = sc.delay ?? 0.4;
    const T = delay + A + 0.8 + (sc.extra || 0); // lead-in + voice + tail (+ hold for demos)
    const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: `${V}/rec/${s}`, size: { width: 1920, height: 1080 } } });
    const born = Date.now();
    await ctx.addInitScript((as) => {
      if (location.port !== '4173') return;
      try { localStorage.setItem('saada.demo.as', as); } catch {}
      const hide = () => { document.querySelectorAll('[class*="9e2228"]').forEach((n) => { if (n.textContent.includes('نسخة تجريبية')) n.style.display = 'none'; }); };
      // The video never shows the GM's name: swap any message that mentions him for a neutral one.
      const clean = () => { const w = document.createTreeWalker(document.body || document, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (n.nodeValue.includes('قبل ما يشوفك')) n.nodeValue = 'دقيقتين تدريب دلوقتي = ولا غلطة في الأوردر بالليل. يلا يا محمود'; if (n.nodeValue.includes('كوته')) n.nodeValue = n.nodeValue.includes('عدّى') ? 'قبل الشيفت 🍽️' : n.nodeValue.includes('وإلا') ? 'يا محمود، افتح وراجع دقيقتين… كله لمصلحتك 😉' : 'دقيقتين تدريب دلوقتي = ولا غلطة في الأوردر بالليل 💪'; } };
      setInterval(() => { hide(); if (document.body) clean(); }, 100);
    }, sc.as || 'gm');
    const page = await ctx.newPage();
    const src = sc.src ? `&src=${encodeURIComponent(SITE + sc.src)}` : '';
    await page.goto(`http://127.0.0.1:4180/index.html?s=${s}&d=${(sc.visual ?? A).toFixed(2)}${src}`);
    await page.evaluate(() => document.fonts.ready);
    let f = null;
    if (sc.src) {
      for (let i = 0; i < 50 && !f; i++) { f = page.frames().find((x) => x.url().startsWith(SITE)); if (!f) await sleep(100); }
      await f.waitForLoadState('networkidle').catch(() => {});
      await sleep(2200);
    } else await sleep(700);
    const offset = (Date.now() - born) / 1000;
    await page.evaluate(() => window.start());
    t0 = Date.now();
    if (sc.run) await sc.run(f, T - 1.2).catch((e) => console.log(s, 'action error', e.message.split('\n')[0]));
    const left = t0 + T * 1000 + 600 - Date.now(); if (left > 0) await sleep(left);
    const vid = await page.video().path();
    await ctx.close();
    const out = `${V}/clips/${s}.mp4`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', offset.toFixed(2), '-i', vid, '-i', `${V}/audio/${s}.mp3`, '-filter_complex',
      `[0:v]trim=duration=${T.toFixed(2)},setpts=PTS-STARTPTS,fps=30,scale=1920:1080,format=yuv420p,fade=t=in:st=0:d=0.35,fade=t=out:st=${(T - 0.45).toFixed(2)}:d=0.45[v];[1:a]adelay=${Math.round(delay * 1000)}|${Math.round(delay * 1000)},apad,atrim=duration=${T.toFixed(2)},afade=t=out:st=${(T - 0.3).toFixed(2)}:d=0.3[a]`,
      '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-r', '30', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-ac', '2', out]);
    console.log(s, 'audio', A.toFixed(1), 'offset', offset.toFixed(2), '->', out);
  }
  await b.close();
})();
