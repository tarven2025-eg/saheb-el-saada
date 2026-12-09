const { chromium } = require('playwright'); const fs = require('fs');
const W = process.argv[2]; const O = W + '/ov';
const PX = 195, PY = 360, PW = 690, PH = 1493;
const head = `<meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Amiri:wght@700&family=Cairo:wght@500;700;800;900&display=swap" rel="stylesheet"><style>
*{margin:0;box-sizing:border-box}html,body{width:1080px;height:1920px;background:transparent;font-family:Cairo;direction:rtl;overflow:hidden}
.cap{position:absolute;top:70px;left:60px;right:60px;text-align:center;color:#fff}
.chip{display:inline-flex;align-items:center;gap:12px;background:#c98c4b;color:#1d1f1c;font-weight:900;font-size:34px;padding:8px 26px;border-radius:999px;margin-bottom:18px}
.t{font-size:60px;font-weight:900;line-height:1.25;text-shadow:0 4px 24px rgba(0,0,0,.35)} .t b{color:#f3c98f}
.s{font-size:34px;font-weight:700;color:#ddebdf;margin-top:10px}
</style>`;
const pages = {
  bg: `<body style="background:radial-gradient(1200px 900px at 80% 0%,#2e7d4f 0%,transparent 60%),radial-gradient(900px 900px at 0% 100%,#a8702f55 0%,transparent 60%),linear-gradient(160deg,#0b4720,#083518 60%,#06280f)">
   <div style="position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 1.5px,transparent 1.5px);background-size:34px 34px"></div>
   <div style="position:absolute;left:${PX-14}px;top:${PY-14}px;width:${PW+28}px;height:${PH+28}px;border-radius:64px;box-shadow:0 40px 120px rgba(0,0,0,.55),0 0 0 2px rgba(201,140,75,.5)"></div></body>`,
  frame: `<body><svg width="1080" height="1920" style="position:absolute;inset:0"><defs><mask id="m"><rect width="1080" height="1920" fill="white"/><rect x="${PX}" y="${PY}" width="${PW}" height="${PH}" rx="50" fill="black"/></mask></defs>
   <rect x="${PX-14}" y="${PY-14}" width="${PW+28}" height="${PH+28}" rx="64" fill="#14171a" mask="url(#m)"/>
   <rect x="${PX-14}" y="${PY-14}" width="${PW+28}" height="${PH+28}" rx="64" fill="none" stroke="#c98c4b" stroke-opacity=".6" stroke-width="2"/></svg></body>`,
  intro: `<div class="cap"><div class="chip">للموظفين 👋</div><div class="t">إزاي تدخل <b>Servio</b> كموظف؟</div><div class="s">في أقل من دقيقة</div></div>`,
  c1: `<div class="cap"><div class="chip">1</div><div class="t">تسجيل الدخول ← <b>Google</b></div><div class="s">بالإيميل بتاعك — مش «حساب جديد»</div></div>`,
  c2: `<div class="cap"><div class="chip">2</div><div class="t">«أنا موظف» + <b>كود المطعم</b></div><div class="s">خده من المدير</div></div>`,
  c3: `<div class="cap"><div class="chip">3</div><div class="t">كودك واسمك <b>زي ما المدير كاتبهم</b></div><div class="s">+ رقم موبايلك + الشيفت ← ادخل</div></div>`,
  c4: `<div class="cap"><div class="chip">✓</div><div class="t">ملفك قدامك — <b>ابدأ التدريب</b></div><div class="s">من غير ما تستنى موافقة</div></div>`,
  c5: `<div class="cap"><div class="chip" style="background:#c9603f;color:#fff">⚠ تجنّب</div><div class="t">3 حاجات <b>متعملهاش</b></div></div>`,
};
const item = (n, txt, sub) => `<div style="display:flex;gap:22px;align-items:center;background:#fcf9f6;border-radius:28px;padding:26px 30px;margin-top:22px;box-shadow:0 20px 50px rgba(0,0,0,.35);border-inline-start:12px solid #9b2c24">
  <div style="flex:none;width:74px;height:74px;border-radius:50%;background:#f6deda;color:#9b2c24;font-size:44px;font-weight:900;display:grid;place-items:center">✕</div>
  <div><div style="font-size:42px;font-weight:900;color:#1d1f1c">${txt}</div><div style="font-size:28px;color:#6b625a;font-weight:700">${sub}</div></div></div>`;
const items = [['متكتبش كود زميلك', 'الموقع بيكشفها ومش هيدخلك'], ['متغيّرش في اسمك', 'اكتبه زي ما هو في كشف المطعم'], ['ادخل دايمًا بنفس الإيميل', 'عشان ملفك وتدريبك يفضلوا معاك']];
for (let k = 1; k <= 3; k++) pages['a' + k] = `<div style="position:absolute;left:90px;right:90px;top:1080px">${items.slice(0, k).map((i, j) => item(j + 1, ...i)).join('')}</div>`;
pages.outro = `<body style="background:linear-gradient(160deg,#0b4720,#083518 60%,#06280f);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center">
  <img src="servio-logo-white.png" style="width:520px">
  <div style="font-size:58px;font-weight:900;margin-top:40px">ادخل وابدأ تدريبك النهارده</div>
  <div style="margin-top:36px;font-size:46px;font-weight:800;background:#c98c4b;color:#1d1f1c;padding:14px 44px;border-radius:999px" dir="ltr">servioapp.web.app</div></body>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  for (const [k, html] of Object.entries(pages)) {
    fs.writeFileSync(O + '/' + k + '.html', '<!doctype html><html><head>' + head + '</head>' + (html.startsWith('<body') ? html : '<body>' + html + '</body>') + '</html>');
    await p.goto('file://' + O + '/' + k + '.html'); await p.waitForLoadState('networkidle'); await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: O + '/' + k + '.png', omitBackground: !['bg', 'outro'].includes(k) });
  }
  await b.close(); console.log('ok');
})();
