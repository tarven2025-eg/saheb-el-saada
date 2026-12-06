# Builds stage/vertical.html (1080x1920) from stage/index.html: re-lays out every scene for 9:16.
import os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'stage')
s = open(os.path.join(D, 'index.html')).read()
R = [  # (old, new, expected count)
("html, body { width: 1920px; height: 1080px;", "html, body { width: 1080px; height: 1920px;", 1),
("x: rnd(seed * 7 + i * 3) * 1920, y: rnd(seed * 13 + i * 5) * 1080", "x: rnd(seed * 7 + i * 3) * 1080, y: rnd(seed * 13 + i * 5) * 1920", 1),
("b.style.left = (200 + i * 600 +", "b.style.left = (40 + i * 380 +", 1),
("edge * 1920 : -100", "edge * 1080 : -100", 1),
# s01
("'flare', 'width:900px;height:900px;left:510px;top:-120px'", "'flare', 'width:900px;height:900px;left:90px;top:420px'", 1),
("'عندك فريق مطعم كامل…', 'k1', 'top:300px;width:100%;text-align:center'", "'عندك فريق مطعم كامل…', 'k1', 'top:700px;width:100%;text-align:center;font-size:72px'", 1),
("'مين فيهم *شاطر بجد؟*', 'k1', 'top:440px;width:100%;text-align:center;font-size:120px'", "'مين فيهم *شاطر بجد؟*', 'k1', 'top:830px;width:100%;text-align:center;font-size:96px'", 1),
("'logo', 'height:150px;left:885px;top:330px'", "'logo', 'height:170px;left:0;right:0;margin:auto;top:780px'", 1),
("'sys', 'left:0;right:0;top:540px;justify-content:center'", "'sys', 'left:0;right:0;top:1010px;justify-content:center;font-size:36px'", 1),
("'streak', 'width:1400px;left:260px;top:405px'", "'streak', 'width:1000px;left:40px;top:865px'", 1),
# s02
("`width:1300px;left:${[-200, 700, 200][i]}px;top:${[-100, 200, 600][i]}px", "`width:1300px;left:${[-300, 100, -200][i]}px;top:${[0, 700, 1350][i]}px", 1),
("'font-weight:900;font-size:100px;line-height:1.3;max-width:1700px'", "'font-weight:900;font-size:96px;line-height:1.3;width:960px'", 1),
("'position:absolute;top:120px;left:150px;font-weight:900", "'position:absolute;top:260px;left:80px;font-weight:900", 1),
# s03
("panel(r, 'dash', { x: 260, y: 330, w: 1400,", "panel(r, 'dash', { x: 40, y: 760, w: 1000,", 1),
("'سيستم واحد…', 'k1', 'top:60px;", "'سيستم واحد…', 'k1', 'top:420px;", 1),
("'k2', 'top:190px;width:100%;text-align:center', 'f0.38'", "'k2', 'top:560px;width:100%;text-align:center;font-size:58px', 'f0.38'", 1),
# s04
("phone(r, 'daily', { x: 1380, y: 110, seg: [2.0, 14.0], s: 1,", "phone(r, 'daily', { x: 600, y: 900, seg: [2.0, 14.0], s: 0.95,", 1),
("phone(r, 'scen', { x: 900, y: 170,", "phone(r, 'scen', { x: 60, y: 940,", 1),
("'تدريب يومي', 'k1', 'top:150px;right:1000px;font-size:96px'", "'تدريب يومي', 'k1', 'top:120px;width:100%;text-align:center;font-size:96px'", 1),
("'*في دقايق*', 'k1', 'top:270px;right:1000px;font-size:96px'", "'*في دقايق*', 'k1', 'top:240px;width:100%;text-align:center;font-size:96px'", 1),
("`left:120px;top:${500 + i * 130}px;width:720px;", "`left:90px;top:${430 + i * 125}px;width:900px;", 1),
# s05
("phone(r, 'listen', { x: 1330, y: 108,", "phone(r, 'listen', { x: 340, y: 930,", 1),
("phone(r, 'menu', { x: 1330, y: 108,", "phone(r, 'menu', { x: 340, y: 930,", 1),
("'k1', 'top:120px;right:640px'", "'k1', 'top:150px;width:100%;text-align:center'", 2),
("'k3', 'top:250px;right:640px'", "'k3', 'top:290px;width:100%;text-align:center;font-size:36px'", 2),
("waveEl(r, 'top:390px;left:250px;width:900px;", "waveEl(r, 'top:380px;left:90px;width:900px;", 1),
("'card', 'top:690px;left:130px;width:1120px;font-size:36px;font-weight:800;text-align:center;white-space:nowrap'", "'card', 'top:660px;left:60px;width:960px;font-size:34px;font-weight:800;text-align:center;line-height:1.5'", 1),
# s06
("'k1', 'top:60px;right:110px;font-size:84px', 0.15));\n  items.push(kin(r, 'وتقييم", "'k1', 'top:150px;width:100%;text-align:center;font-size:80px', 0.15));\n  items.push(kin(r, 'وتقييم", 1),
("'k3', 'top:180px;right:110px', 'f0.38'", "'k3', 'top:280px;width:100%;text-align:center', 'f0.38'", 1),
("panel(r, 'eval', { x: 500, y: 290, w: 1180,", "panel(r, 'eval', { x: 40, y: 420, w: 1000,", 1),
("lblPos: { x: 520, y: 930 }", "lblPos: { x: 60, y: 1040 }", 1),
("`top:${330 + i * 140}px;left:40px;width:420px;", "`top:${1190 + i * 140}px;left:290px;width:500px;", 1),
# s07
("'k1', 'top:40px;right:520px;font-size:100px'", "'k1', 'top:110px;width:100%;text-align:center;font-size:100px'", 1),
("'k2', 'top:170px;right:520px'", "'k2', 'top:245px;width:100%;text-align:center'", 1),
("panel(r, 'promo', { x: 90, y: 280, w: 920,", "panel(r, 'promo', { x: 40, y: 380, w: 1000,", 1),
("lblPos: { x: 110, y: 820 }", "lblPos: { x: 60, y: 990 }", 1),
("phone(r, 'promoph', { x: 1420, y: 110, seg: [1.0, 10.0], s: 0.96,", "phone(r, 'promoph', { x: 600, y: 1100, seg: [1.0, 10.0], s: 0.85,", 1),
("`top:920px;left:${90 + i * 232}px;width:220px;", "`top:${1110 + i * 180}px;left:60px;width:440px;", 1),
("'position:relative;font-size:130px', 'f0.84'", "'position:relative;font-size:86px', 'f0.84'", 1),
# s08
("panel(r, 'kpi', { x: 960, y: 230, w: 900,", "panel(r, 'kpi', { x: 90, y: 1080, w: 900,", 1),
("panel(r, 'cup', { x: 960, y: 230, w: 900,", "panel(r, 'cup', { x: 90, y: 1080, w: 900,", 1),
("lblPos: { x: 990, y: 880 }", "lblPos: { x: 110, y: 1600 }", 1),
("'k2', 'top:110px;right:1010px'", "'k2', 'top:150px;width:100%;text-align:center'", 2),
("'card', 'top:250px;left:90px;width:820px;", "'card', 'top:330px;left:90px;width:900px;", 2),
# s09
("'k1', 'top:60px;right:110px;font-size:90px'", "'k1', 'top:150px;width:100%;text-align:center;font-size:84px'", 1),
("panel(r, 'dash', { x: 860, y: 250, w: 1000,", "panel(r, 'dash', { x: 40, y: 1100, w: 1000,", 1),
("lblPos: { x: 900, y: 880 }", "lblPos: { x: 60, y: 1700 }", 1),
("`top:${250 + i * 150}px;right:${1110}px;width:700px;", "`top:${330 + i * 165}px;right:140px;width:800px;", 1),
# s10
("'flare', 'width:1100px;height:1100px;left:410px;top:-300px'", "'flare', 'width:1100px;height:1100px;left:-10px;top:300px'", 1),
("'height:190px;left:0;right:0;margin:auto;top:110px'", "'height:200px;left:0;right:0;margin:auto;top:520px'", 1),
("'top:370px;width:100%;text-align:center;font-size:110px'", "'top:820px;width:100%;text-align:center;font-size:104px'", 1),
("'top:530px;width:100%;text-align:center;font-size:76px'", "'top:990px;width:100%;text-align:center;font-size:70px'", 1),
("'sys', 'left:0;right:0;top:700px;justify-content:center;font-size:34px;", "'sys', 'left:0;right:0;top:1180px;justify-content:center;font-size:30px;", 1),
]
for a, b, n in R:
    assert s.count(a) == n, (s.count(a), a[:80])
    s = s.replace(a, b)
open(os.path.join(D, 'vertical.html'), 'w').write(s)
print('vertical.html written')
