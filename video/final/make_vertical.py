# Builds stage/vertical.html (1080x1920) from stage/index.html by re-laying out every scene for 9:16.
import os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'stage')
s = open(os.path.join(D, 'index.html')).read()
R = [
("html, body { width: 1920px; height: 1080px;", "html, body { width: 1080px; height: 1920px;"),
("x: rnd(seed * 7 + i * 3) * 1920, y: rnd(seed * 13 + i * 5) * 1080", "x: rnd(seed * 7 + i * 3) * 1080, y: rnd(seed * 13 + i * 5) * 1920"),
("b.style.left = (200 + i * 600 +", "b.style.left = (40 + i * 380 +"),
# s01
("""const fl = h('div', 'flare', 'width:900px;height:900px;left:510px;top:-120px');""", """const fl = h('div', 'flare', 'width:900px;height:900px;left:90px;top:420px');"""),
("""  items.push(kin(r, 'هل يمكن إدارة فريق مطعم كامل…', 'k1', 'top:300px;width:100%;text-align:center', 0.05, { stagger: 0.06, out: 'f0.5' }));
  items.push(kin(r, '*بذكاء ووضوح؟*', 'k1', 'top:440px;width:100%;text-align:center;font-size:120px', 0.7, { out: 'f0.5', impact: 0.7 }));
  const logo = h('img', 'logo', 'height:150px;left:885px;top:330px');""", """  items.push(kin(r, 'هل يمكن إدارة', 'k1', 'top:640px;width:100%;text-align:center', 0.05, { stagger: 0.06, out: 'f0.5' }));
  items.push(kin(r, 'فريق مطعم كامل…', 'k1', 'top:770px;width:100%;text-align:center', 0.3, { stagger: 0.06, out: 'f0.5' }));
  items.push(kin(r, '*بذكاء ووضوح؟*', 'k1', 'top:930px;width:100%;text-align:center;font-size:124px', 0.8, { out: 'f0.5', impact: 0.8 }));
  const logo = h('img', 'logo', 'height:170px;left:0;right:0;margin:auto;top:780px');"""),
("""'sys', 'left:0;right:0;top:540px;justify-content:center'""", """'sys', 'left:0;right:0;top:1010px;justify-content:center'"""),
("""const streak = h('div', 'streak', 'width:1400px;left:260px;top:405px');""", """const streak = h('div', 'streak', 'width:1000px;left:40px;top:865px');"""),
# s02
("""`width:1300px;left:${[-200, 700, 200][i]}px;top:${[-100, 200, 600][i]}px""", """`width:1300px;left:${[-300, 100, -200][i]}px;top:${[0, 700, 1350][i]}px"""),
("""const t = h('div', '', 'font-weight:900;font-size:100px;white-space:nowrap');""", """const t = h('div', '', 'font-weight:900;font-size:96px;line-height:1.3;width:960px;white-space:normal');"""),
("""'position:absolute;top:120px;left:150px;font-weight:900""", """'position:absolute;top:260px;left:80px;font-weight:900"""),
# s03
("""panel(r, 'dash', { x: 260, y: 300, w: 1400,""", """panel(r, 'dash', { x: 40, y: 760, w: 1000, maxAspect: 0.9,"""),
("""'k1', 'top:70px;width:100%;text-align:center', 0.35, {}));
  items.push(kin(r, 'لرؤية *أوضح* وإدارة *أذكى*', 'k2', 'top:190px;""", """'k1', 'top:420px;width:100%;text-align:center', 0.35, {}));
  items.push(kin(r, 'لرؤية *أوضح* وإدارة *أذكى*', 'k2', 'top:560px;"""),
# s04
("""panel(r, 'emps', { x: 80, y: 170, w: 1150, seg: [0.2, 5.4], path: '/employees', ry: 14, dx: -200, labels: { table: 'ملف لكل موظف: الكود · الوظيفة · المشرف · الحالة' }, lblPos: { x: 150, y: 900 }""", """panel(r, 'emps', { x: 40, y: 600, w: 1000, seg: [0.2, 5.4], path: '/employees', ry: 14, dx: -200, labels: { table: 'ملف لكل موظف: الكود · الوظيفة · المشرف' }, lblPos: { x: 60, y: 1250 }"""),
("""'k1', 'top:200px;right:100px;font-size:84px', 0.25));
  items.push(kin(r, '*في مكان واحد*', 'k1', 'top:310px;right:100px;font-size:84px', 0.55));""", """'k1', 'top:230px;width:100%;text-align:center;font-size:96px', 0.25));
  items.push(kin(r, '*في مكان واحد*', 'k1', 'top:360px;width:100%;text-align:center;font-size:96px', 0.55));"""),
("""`right:100px;top:${500 + i * 125}px;width:480px;""", """`right:290px;top:${1400 + i * 125}px;width:500px;"""),
# s05
("""phone(r, 'listen', { x: 1330, y: 108,""", """phone(r, 'listen', { x: 340, y: 930,"""),
("""'k1', 'top:120px;right:640px', 0.2));
  items.push(kin(r, 'أوردر بصوت حقيقي… والموظف يختار *التيكت الصح*', 'k3', 'top:250px;right:640px',""", """'k1', 'top:150px;width:100%;text-align:center', 0.2));
  items.push(kin(r, 'أوردر بصوت حقيقي… والموظف يختار *التيكت الصح*', 'k3', 'top:290px;width:100%;text-align:center;font-size:36px',"""),
("""waveEl(r, 'top:390px;left:250px;width:900px;""", """waveEl(r, 'top:380px;left:90px;width:900px;"""),
("""'card', 'top:690px;left:130px;width:1120px;font-size:36px;font-weight:800;text-align:center;white-space:nowrap'""", """'card', 'top:660px;left:60px;width:960px;font-size:34px;font-weight:800;text-align:center;line-height:1.5'"""),
# s06
("""'k2', 'top:44px;width:100%;text-align:center', 0.15));""", """'k2', 'top:120px;width:100%;text-align:center', 0.15));"""),
("""phone(r, 'check', { x: 1390, y: 130,""", """phone(r, 'check', { x: 590, y: 1030,"""),
("""phone(r, 'menu', { x: 900, y: 130,""", """phone(r, 'menu', { x: 90, y: 1030,"""),
("""panel(r, 'emps', { x: 70, y: 250, w: 800, seg: [5.4, 11.0], path: '/employees', ry: 10, dx: -200, inAt: 0.6, labels: { requests: 'طلبات انضمام للمراجعة' }, lblPos: { x: 110, y: 830 }, maxZoom: 1.5, maxAspect: 0.72 }));""", """panel(r, 'emps', { x: 40, y: 280, w: 1000, seg: [5.4, 11.0], path: '/employees', ry: 10, dx: -200, inAt: 0.6, labels: { requests: 'طلبات انضمام للمراجعة' }, lblPos: { x: 60, y: 820 }, maxZoom: 1.5, maxAspect: 0.6 }));"""),
("""[['شيك ليست الوردية', 'فتح وقفل', 1590], ['مكونات كل صنف', 'من المنيو الرسمي', 1100], ['الموافقات', 'طلبات الانضمام والاعتماد', 470]].forEach(([t, s, x], i) => {
    const e = h('div', 'split-h', `top:${i === 2 ? 880 : 860}px;left:${x - 250}px;width:500px`""", """[['شيك ليست الوردية', 'فتح وقفل', 790], ['مكونات كل صنف', 'من المنيو الرسمي', 290], ['الموافقات', 'طلبات الانضمام والاعتماد', 540]].forEach(([t, s, x], i) => {
    const e = h('div', 'split-h', `top:${i === 2 ? 935 : 1750}px;left:${x - 250}px;width:500px`"""),
# s07
("""panel(r, 'cup', { x: 960, y: 220, w: 880, seg: [0.3, 6.0], path: '/leaderboard', ry: -12, dx: 200, labels: { cup: 'كاس الأقسام: صالة · بار · مطبخ' }, lblPos: { x: 1000, y: 860 }, maxZoom: 1.9, maxAspect: 0.72 }));
  items.push(kin(r, '🏆 كاس الأقسام *كل أسبوع*', 'k2', 'top:120px;right:1010px', 0.2));
  items.push(kin(r, 'النتيجة = 70% دقة الإجابات + 30% الالتزام', 'k3', 'top:220px;right:1010px',""", """panel(r, 'cup', { x: 90, y: 1060, w: 900, seg: [0.3, 6.0], path: '/leaderboard', ry: -12, dx: 200, labels: { cup: 'كاس الأقسام: صالة · بار · مطبخ' }, lblPos: { x: 110, y: 1580 }, maxZoom: 1.9, maxAspect: 0.6 }));
  items.push(kin(r, '🏆 كاس الأقسام *كل أسبوع*', 'k2', 'top:150px;width:100%;text-align:center', 0.2));
  items.push(kin(r, 'النتيجة = 70% دقة الإجابات + 30% الالتزام', 'k3', 'top:260px;width:100%;text-align:center;font-size:36px',"""),
("""'card', 'top:330px;left:90px;width:820px;padding:26px 40px'""", """'card', 'top:380px;left:90px;width:900px;padding:26px 40px'"""),
# s08
("""'k1', 'top:60px;right:110px', 0.15));""", """'k1', 'top:180px;width:100%;text-align:center', 0.15));"""),
("""panel(r, 'eval', { x: 420, y: 230, w: 1220,""", """panel(r, 'eval', { x: 40, y: 480, w: 1000, maxAspect: 0.9,"""),
("""labels: { criteria: 'معيار موحد من 1 لـ 5 لكل مهارة' }, lblPos: { x: 400, y: 890 }""", """labels: { criteria: 'معيار موحد من 1 لـ 5 لكل مهارة' }, lblPos: { x: 60, y: 1120 }"""),
("""panel(r, 'dev', { x: 420, y: 230, w: 1220,""", """panel(r, 'dev', { x: 40, y: 480, w: 1000, maxAspect: 0.9,"""),
("""labels: { plan: 'نقطة ضعف ← خطة تحسين واضحة' }, lblPos: { x: 400, y: 890 }""", """labels: { plan: 'نقطة ضعف ← خطة تحسين واضحة' }, lblPos: { x: 60, y: 1120 }"""),
("""'card', 'top:300px;left:40px;width:340px;""", """'card', 'top:1320px;left:350px;width:380px;"""),
("""'card', 'top:430px;left:40px;width:340px;""", """'card', 'top:1460px;left:350px;width:380px;"""),
# s09
("""'k2', 'top:36px;width:100%;text-align:center', 0.15));""", """'k2', 'top:150px;width:100%;text-align:center;font-size:54px', 0.15));"""),
("""panel(r, 'dash', { x: 360, y: 150, w: 1500,""", """panel(r, 'dash', { x: 40, y: 320, w: 1000, maxAspect: 0.85,"""),
("""dept: 'مقارنة الأقسام' }, lblPos: { x: 430, y: 930 }""", """dept: 'مقارنة الأقسام' }, lblPos: { x: 60, y: 960 }"""),
("""panel(r, 'kpi', { x: 360, y: 150, w: 1500,""", """panel(r, 'kpi', { x: 40, y: 320, w: 1000, maxAspect: 0.85,"""),
("""labels: { report: 'تقارير جاهزة: CSV · PDF' }, lblPos: { x: 430, y: 930 }""", """labels: { report: 'تقارير جاهزة: CSV · PDF' }, lblPos: { x: 60, y: 960 }"""),
("""`left:40px;top:${180 + i * 200}px`""", """`left:${[620, 160][i % 2]}px;top:${[1140, 1420][i >> 1]}px`"""),
# s10
("""'flare', 'width:1100px;height:1100px;left:410px;top:-300px'""", """'flare', 'width:1100px;height:1100px;left:-10px;top:300px'"""),
("""'height:190px;left:0;right:0;margin:auto;top:120px'""", """'height:200px;left:0;right:0;margin:auto;top:470px'"""),
("""  items.push(kin(r, 'إدارة *أوضح*.  فريق *أقوى*.  أداء *أفضل*.', 'k1', 'top:390px;width:100%;text-align:center;font-size:88px', 0.5, { stagger: 0.12, dur: 0.6 }));
  items.push(kin(r, 'صاحب السعادة – نظام متكامل لمتابعة وتطوير فريق العمل', 'k3', 'top:560px;width:100%;text-align:center;font-size:44px;color:#e8f4f2', 'f0.5', { stagger: 0.05 }));
  const sys = h('div', 'sys', 'left:0;right:0;top:700px;""", """  ['إدارة *أوضح*.', 'فريق *أقوى*.', 'أداء *أفضل*.'].forEach((t, i) => items.push(kin(r, t, 'k1', `top:${760 + i * 145}px;width:100%;text-align:center;font-size:104px`, 0.5 + i * 0.36, { stagger: 0.12, dur: 0.6 })));
  items.push(kin(r, '*صاحب السعادة*', 'k2', 'top:1240px;width:100%;text-align:center', 'f0.5', { stagger: 0.05 }));
  items.push(kin(r, 'نظام متكامل لمتابعة وتطوير فريق العمل', 'k3', 'top:1340px;width:100%;text-align:center;font-size:44px;color:#e8f4f2', 'f0.55', { stagger: 0.05 }));
  const sys = h('div', 'sys', 'left:0;right:0;top:1490px;"""),
("edge * 1920 : -100", "edge * 1080 : -100"),
]
for a, b in R:
    assert s.count(a) == 1, (s.count(a), a[:80])
    s = s.replace(a, b)
open(os.path.join(D, 'vertical.html'), 'w').write(s)
print('vertical.html written')
