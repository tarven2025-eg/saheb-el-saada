// Takes the high-resolution screenshots used by the promo video, from the preview build (vite --mode demo on :5174).
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire('/home/user/saheb-el-saada/package.json')('playwright');
const SITE = 'http://127.0.0.1:5174';
const OUT = new URL('./shots/', import.meta.url).pathname;
const only = process.argv[2] ? process.argv[2].split(',') : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();

async function ctxFor(as, kind) {
  const opts = kind === 'phone' ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
  const ctx = await browser.newContext({ ...opts, locale: 'ar-EG', colorScheme: 'light' });
  await ctx.addInitScript((as) => {
    try { localStorage.setItem('saada.demo.as', as); localStorage.setItem('saada.dark', '0'); } catch {}
    const clean = () => {
      document.querySelectorAll('[class*="9e2228"]').forEach((n) => { if (n.textContent.includes('نسخة تجريبية')) n.style.display = 'none'; });
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) {
        let v = n.nodeValue; const o = v;
        if (v.includes('كوته')) v = v.includes('عدّى') ? 'قبل الشيفت 🍽️' : v.includes('وإلا') ? 'يا محمود، افتح وراجع دقيقتين… كله لمصلحتك 😉' : 'دقيقتين تدريب دلوقتي = ولا غلطة في الأوردر بالليل 💪';
        if (v.includes('قبل ما يشوفك')) v = 'دقيقتين تدريب دلوقتي = ولا غلطة في الأوردر بالليل. يلا يا محمود';
        v = v.replace(/ ?تجريبي ?– ?/g, ' ').replace(/ تجريبي/g, '').replace(/^ +/, '');
        if (v !== o) n.nodeValue = v;
      }
    };
    setInterval(() => { if (document.body) clean(); }, 80);
  }, as);
  return ctx;
}
async function open(as, kind, path) {
  const ctx = await ctxFor(as, kind); const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('pageerror', as, path, e.message));
  await p.goto(SITE + path); await p.waitForLoadState('networkidle').catch(() => {}); await sleep(1800);
  return p;
}
const shot = async (p, name, full = false) => { await sleep(350); await p.screenshot({ path: `${OUT}${name}.png`, fullPage: full }); console.log('✓', name); };
const want = (k) => !only || only.includes(k);

if (want('home')) {
  const p = await open('waiter', 'phone', '/');
  await shot(p, 'ph_home', true);
  await p.context().close();
}

if (want('daily')) {
  for (let i = 0; i < 16; i++) {
    const p = await open('waiter', 'phone', '/daily');
    if (i === 0) await shot(p, 'ph_daily_start');
    await p.getByRole('button', { name: 'يلا نبدأ' }).click(); await sleep(1100);
    await shot(p, 'ph_daily_q');
    await p.locator('main .grid.gap-2 > button').nth(i % 4).click(); await sleep(1100);
    const wrong = await p.getByText('الإجابة الصح:').count();
    if (!wrong) { await shot(p, 'ph_daily_ans'); console.log('correct on try', i + 1); await p.context().close(); break; }
    await p.context().close();
  }
}

if (want('chat')) {
  const p = await open('waiter', 'phone', '/');
  await p.getByLabel('افتح المساعد').click(); await sleep(800);
  const q = 'الشيش طاووق بيتقدم مع إيه؟';
  await p.getByLabel('رسالتك').fill(q); await sleep(300);
  await shot(p, 'ph_chat_typed');
  await p.getByLabel('رسالتك').press('Enter'); await sleep(1800);
  await shot(p, 'ph_chat_ans');
  await p.context().close();
}

if (want('att')) {
  const p = await open('captain', 'laptop', '/attendance');
  await shot(p, 'lt_att_empty');
  await p.setInputFiles('input[type=file]', '/home/user/saheb-el-saada/video/source/today.xlsx'); await sleep(1800);
  await shot(p, 'lt_att_preview');
  await shot(p, 'lt_att_preview_full', true);
  await p.getByRole('button', { name: 'تأكيد وحفظ' }).click().catch(() => {}); await sleep(1800);
  await shot(p, 'lt_att_saved');
  await p.context().close();
}

if (want('ai')) {
  const p = await open('gm', 'laptop', '/ai');
  await p.evaluate(async () => {
    const m = await import('/src/demo/store.ts');
    const names = [['مينا جرجس', '0021'], ['هبة سمير', '0022'], ['عمرو حسن', '0023'], ['ندى خالد', '0024'], ['كريم فتحي', '0025'], ['ياسمين علي', '0026']];
    for (const [n, c] of names) m.setDocData(`employees/promo${c}`, { employeeCode: `SS-${c}`, fullName: n, positionId: 'waiter', department: 'service', family: 'waiter', accessRole: 'staff', status: 'active', uid: `promo-${c}`, supervisorId: null, shiftId: null, careerLevel: 'trainee', branchId: 'saada-main' });
    for (const [path, v] of m.listDocs('employees')) if (v.accessRole === 'supervisor' && !['captain', 'supervisor'].includes(v.positionId)) m.setDocData(path, { accessRole: 'staff' }, true);
  });
  await p.addStyleTag({ content: 'main .h-\\[65dvh\\]{height:auto!important}main .h-\\[65dvh\\] .overflow-y-auto{overflow:visible!important}' });
  await sleep(400);
  const panel = p.locator('main div.flex.flex-col.bg-surface').first();
  const el = async (loc, name) => { await sleep(250); await loc.screenshot({ path: `${OUT}${name}.png` }); console.log('✓', name); };
  await el(panel.locator('> div').first(), 'ai_header');
  const box = p.getByLabel('رسالتك').last();
  await el(panel.locator('form'), 'ai_input_empty');
  await box.evaluate((n) => { n.placeholder = ''; n.focus(); });
  await el(panel.locator('form'), 'ai_input_blank');
  await box.fill('وزّع الويترز على المشرفين بالتساوي');
  await el(panel.locator('form'), 'ai_input_typed');
  const geo = await box.evaluate((n) => {
    const f = n.closest('form').getBoundingClientRect(); const r = n.getBoundingClientRect(); const cs = getComputedStyle(n);
    const c = document.createElement('canvas').getContext('2d'); c.font = cs.font;
    return { form: { w: f.width, h: f.height }, input: { x: r.x - f.x, y: r.y - f.y, w: r.width, h: r.height }, padR: parseFloat(cs.paddingRight), textW: c.measureText(n.value).width };
  });
  (await import('node:fs')).writeFileSync(`${OUT}ai_geo.json`, JSON.stringify(geo)); console.log(JSON.stringify(geo));
  await box.press('Enter'); await sleep(2600);
  await el(panel.locator('form'), 'ai_input_after');
  const bubbles = panel.locator('.whitespace-pre-wrap');
  await el(bubbles.nth(0), 'ai_user');
  await el(bubbles.nth(1), 'ai_reply');
  const cards = panel.locator('div.mt-2.rounded-xl.border');
  const n = await cards.count(); console.log('cards', n);
  for (let i = 0; i < n; i++) await el(cards.nth(i), `ai_card${i + 1}`);
  await el(panel.getByRole('button', { name: /نفّذ الكل/ }), 'ai_runall');
  await shot(p, 'lt_ai_cards_full', true);
  await panel.getByRole('button', { name: /نفّذ الكل/ }).click(); await sleep(2600);
  for (let i = 0; i < n; i++) await el(cards.nth(i), `ai_card${i + 1}_done`);
  await panel.getByRole('button', { name: 'تراجع' }).first().click(); await sleep(2000);
  await el(cards.nth(0), 'ai_card1_undone');
  await p.context().close();
}

if (want('attel')) {
  const p = await open('captain', 'laptop', '/attendance');
  await p.setInputFiles('input[type=file]', '/home/user/saheb-el-saada/video/source/today.xlsx'); await sleep(1800);
  const card = p.locator('main section, main div.rounded-2xl').filter({ hasText: 'راجع قبل الحفظ' }).last();
  await card.screenshot({ path: `${OUT}att_review.png` }); console.log('✓ att_review');
  await p.locator('input[type=file]').locator('xpath=ancestor::div[contains(@class,"rounded")][1]').screenshot({ path: `${OUT}att_upload.png` }).catch((e) => console.log('upload el', e.message.split('\n')[0]));
  await p.context().close();
}

if (want('mgr')) {
  const p = await open('gm', 'laptop', '/manager');
  await shot(p, 'lt_manager'); await shot(p, 'lt_manager_full', true);
  await p.goto(SITE + '/kpi'); await sleep(2200);
  await shot(p, 'lt_kpi'); await shot(p, 'lt_kpi_full', true);
  await p.context().close();
}
if (want('mont')) {
  for (const [path, name] of [['/menu/flashcards', 'ph_flash'], ['/academy', 'ph_academy'], ['/leaderboard', 'ph_leader']]) {
    const p = await open('waiter', 'phone', path); await shot(p, name); await p.context().close();
  }
  for (const [path, name] of [['/reports', 'lt_reports'], ['/employees', 'lt_employees']]) {
    const p = await open('gm', 'laptop', path); await shot(p, name); await p.context().close();
  }
}

if (want('coords')) {
  const c = {};
  const box = async (p, loc) => { const b = await loc.boundingBox(); return b && { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height }; };
  let p = await open('waiter', 'phone', '/');
  c.chatBtn = await box(p, p.getByLabel('افتح المساعد'));
  await p.getByLabel('افتح المساعد').click(); await sleep(700);
  c.chatSend = await box(p, p.getByLabel('إرسال'));
  await p.context().close();
  p = await open('waiter', 'phone', '/daily');
  await p.getByRole('button', { name: 'يلا نبدأ' }).click(); await sleep(1100);
  c.dailyOpts = [];
  for (let i = 0; i < 4; i++) c.dailyOpts.push(await box(p, p.locator('main .grid.gap-2 > button').nth(i)).catch(() => null));
  await p.context().close();
  (await import('node:fs')).writeFileSync(`${OUT}coords.json`, JSON.stringify(c, null, 1));
  console.log(JSON.stringify(c));
}

await browser.close();
