scene('s01', 'none', (r, d) => {
  const items = [background(r, 1, 'radial-gradient(1100px 800px at 50% 40%, #0b4a45 0%, #032321 55%, #010c0b 100%)')];
  const fl = h('div', 'flare', 'width:900px;height:900px;left:510px;top:-120px'); r.appendChild(fl);
  items.push({ update(lt) { fl.style.opacity = 0.35 + 0.25 * Math.sin(lt * 2); fl.style.transform = `translateX(${-300 + lt * 120}px) scale(${0.8 + lt * 0.05})`; } });
  items.push(kin(r, 'عندك فريق مطعم كامل…', 'k1', 'top:300px;width:100%;text-align:center', 0.1, { stagger: 0.07, out: 'f0.62' }));
  items.push(kin(r, 'مين فيهم *شاطر بجد؟*', 'k1', 'top:440px;width:100%;text-align:center;font-size:120px', 0.62 * d - 1.0 > 1.2 ? 2.4 : 1.4, { out: 'f0.62', impact: 0.8 }));
  const logo = h('img', 'logo', 'height:150px;left:885px;top:330px'); logo.src = 'logo.png'; r.appendChild(logo);
  const sys = h('div', 'sys', 'left:0;right:0;top:540px;justify-content:center', MARK + '<span>نظام تدريب وإدارة أداء فريق المطعم</span>'); r.appendChild(sys);
  const streak = h('div', 'streak', 'width:1400px;left:260px;top:405px'); r.appendChild(streak);
  items.push({ update(lt, d) { const a = d * 0.7; const p = easeOut5((lt - a) / 0.7);
    logo.style.opacity = clamp((lt - a) / 0.25); logo.style.transform = `scale(${1.35 - 0.35 * p})`; logo.style.filter = `blur(${(1 - clamp((lt - a) / 0.4)) * 12}px)`;
    sys.style.opacity = clamp((lt - a - 0.25) / 0.3); sys.style.transform = `translateY(${(1 - easeOut5((lt - a - 0.25) / 0.6)) * 30}px)`;
    const s = clamp((lt - a) / 0.6); streak.style.opacity = Math.sin(Math.PI * s) * 0.9; streak.style.transform = `scaleX(${0.2 + s})`; } });
  ev.later.push((T0, dd) => ev(T0 + dd * 0.7, 'impact', 0.9));
  return items;
});

scene('s02', 'wipe', (r, d) => {
  const items = [background(r, 2, 'radial-gradient(1200px 800px at 30% 60%, #2a2321 0%, #141110 55%, #070605 100%)')];
  const back = h('div', 'abs', 'inset:-80px;filter:grayscale(1) blur(9px) brightness(.35);'); r.appendChild(back);
  const bimgs = ['emps', 'kpi', 'eval'].map((c, i) => { const im = h('img', 'abs', `width:1300px;left:${[-200, 700, 200][i]}px;top:${[-100, 200, 600][i]}px;opacity:.8;border-radius:20px`); back.appendChild(im); return { im, c }; });
  items.push({ update(lt) { bimgs.forEach(({ im, c }, i) => { setSrc(im, frameSrc(c, 1 + i)); im.style.transform = `translate(${Math.sin(lt * .4 + i) * 60 - lt * 25}px, ${Math.cos(lt * .3 + i) * 40}px) rotate(${(i - 1) * 4}deg)`; }); } });
  // synced to the voice: [text, start fraction]
  const P = [['ترقية بالأقدمية', 0], ['تقييم على المزاج', 0.16], ['تدريب كلام على الورق', 0.33], ['خدمة مش ثابتة', 0.6], ['غلطات بتتكرر كل يوم', 0.78]];
  const n = P.length;
  P.forEach(([txt, a], i) => {
    const b = i + 1 < n ? P[i + 1][1] : 1;
    const wrap = h('div', 'abs', 'inset:0;display:grid;place-items:center'); r.appendChild(wrap);
    const inner = h('div', '', 'text-align:center'); wrap.appendChild(inner);
    const x = h('div', 'xmark', 'margin:0 auto 26px', '✕'); inner.appendChild(x);
    const t = h('div', '', 'font-weight:900;font-size:100px;line-height:1.3;max-width:1700px'); t.textContent = txt; inner.appendChild(t);
    const num = h('div', '', 'position:absolute;top:120px;left:150px;font-weight:900;font-size:40px;color:rgba(255,255,255,.35);direction:ltr', `0${i + 1} / 0${n}`); wrap.appendChild(num);
    items.push({ update(lt, dd) { const A = a * dd, B = b * dd; if (lt < A - 0.01 || lt > B + 0.25) { wrap.style.visibility = 'hidden'; return; } wrap.style.visibility = 'visible';
      const p = easeOut5((lt - A) / 0.45), q = i + 1 < n ? clamp((lt - B + 0.12) / 0.3) : 0;
      wrap.style.clipPath = `inset(0 0 0 ${(1 - p) * 100}%)`; wrap.style.opacity = 1 - q;
      inner.style.transform = `scale(${1.18 - 0.18 * p + q * 0.25}) translateX(${(1 - p) * -120}px)`; inner.style.filter = (1 - p) + q > 0.03 ? `blur(${(1 - p) * 10 + q * 14}px)` : 'none';
      x.style.transform = `rotate(${(1 - easeBack((lt - A - 0.1) / 0.5)) * -90}deg) scale(${easeBack((lt - A - 0.1) / 0.5)})`; } });
    ev.later.push((T0, dd) => ev(T0 + a * dd, 'swish', 0.6));
  });
  return items;
});

scene('s03', 'circle', (r, d) => {
  const items = [background(r, 3)];
  items.push(panel(r, 'dash', { x: 260, y: 330, w: 1400, seg: [0.2, 1.6], path: '/manager', rx: 38, ry: 0, dy: 260, dz: -900, inAt: 0.15, labels: {} }));
  items.push(kin(r, 'سيستم واحد…', 'k1', 'top:60px;width:100%;text-align:center', 0.3, {}));
  items.push(kin(r, 'يدرّب. يقيس. *ويدّي كل واحد حقه*', 'k2', 'top:190px;width:100%;text-align:center', 'f0.38', { impact: 0.6, stagger: 0.1 }));
  return items;
});

scene('s04', 'push', (r, d) => {
  const items = [background(r, 4)];
  items.push(phone(r, 'daily', { x: 1380, y: 110, seg: [2.0, 14.0], s: 1, dx: 300, ry: -18, rz: 6, clicks: [4.2, 6.9, 9.8, 12.5] }));
  items.push(phone(r, 'scen', { x: 900, y: 170, seg: [0.5, 5.6], s: 0.86, origin: '50% 0%', dy: 300, dx: 0, ry: 0, rz: 0, inAt: 'f0.42', win: ['f0.4', 'f1.05'], clicks: [3.4] }));
  items.push(kin(r, 'تدريب يومي', 'k1', 'top:150px;right:1000px;font-size:96px', 0.2));
  items.push(kin(r, '*في دقايق*', 'k1', 'top:270px;right:1000px;font-size:96px', 0.45));
  const ks = [['📱', 'على موبايله'], ['❓', 'أسئلة من شغله هو'], ['🎭', 'مواقف حقيقية: صالة · بار · مطبخ']];
  ks.forEach(([ic, t], i) => { const c = h('div', 'card', `left:120px;top:${500 + i * 130}px;width:720px;display:flex;gap:18px;align-items:center;font-weight:800;font-size:36px;padding:20px 30px`, `<span style="font-size:38px">${ic}</span><span>${t}</span>`); items.push(anim(r, c, `f${[0.2, 0.47, 0.66][i]}`, 'left')); });
  return items;
});

scene('s05', 'zoom', (r, d) => {
  const items = [background(r, 5)];
  items.push(phone(r, 'listen', { x: 1330, y: 108, seg: [0.3, 7.6], s: 1, dx: 300, ry: -18, rz: 6, win: [0, 'f0.7'], push: ['f0.4', 'f0.65', 1.1], origin: '50% 70%', clicks: [3.0, 5.59] }));
  items.push(phone(r, 'menu', { x: 1330, y: 108, seg: [2.6, 8.0], s: 1, dx: 300, ry: -18, rz: 6, win: ['f0.7', 'f1.05'], inAt: 'f0.7', clicks: [5.2] }));
  items.push(kin(r, '«اسمع الطلب» 🎧', 'k1', 'top:120px;right:640px', 0.2, { out: 'f0.68' }));
  items.push(kin(r, 'أوردر بصوت حقيقي… *واختار الصح*', 'k3', 'top:250px;right:640px', 0.6, { stagger: 0.05, out: 'f0.68' }));
  items.push(kin(r, 'كروت المنيو 🃏', 'k1', 'top:120px;right:640px', 'f0.72', {}));
  items.push(kin(r, 'يحفظ المنيو… *قبل ما يقف قدام الزبون*', 'k3', 'top:250px;right:640px', 'f0.76', { stagger: 0.05 }));
  items.push(waveEl(r, 'top:390px;left:250px;width:900px;justify-content:center', window.ENV));
  const q = h('div', 'card', 'top:690px;left:130px;width:1120px;font-size:36px;font-weight:800;text-align:center;white-space:nowrap', '🗣️ «لو سمحت عاوز اتنين شيش طاووق، وواحد ورق عنب»');
  items.push(anim(r, q, 0.35, 'up', '', 'f0.68'));
  return items;
});

scene('s06', 'wipe', (r, d) => {
  const items = [background(r, 6)];
  items.push(kin(r, 'امتحانات *بتتصحح لوحدها*', 'k1', 'top:60px;right:110px;font-size:84px', 0.15));
  items.push(kin(r, 'وتقييم عملي بمعيار واحد للكل', 'k3', 'top:180px;right:110px', 'f0.38', { stagger: 0.05 }));
  items.push(panel(r, 'eval', { x: 500, y: 290, w: 1180, seg: [3.6, 10.6], path: '/evaluate', ry: 10, dx: -200, labels: { criteria: 'معيار موحد من 1 لـ 5 لكل مهارة' }, lblPos: { x: 520, y: 930 }, maxZoom: 1.8 }));
  [['✅', 'تصحيح أوتوماتيك', 0.1], ['📏', 'معيار واحد للكل', 0.42], ['🚫', 'من غير مجاملة', 0.8]].forEach(([ic, t, f], i) => { const c = h('div', 'card', `top:${330 + i * 140}px;left:40px;width:420px;display:flex;gap:16px;align-items:center;font-weight:800;font-size:32px;padding:18px 26px;white-space:nowrap`, `<span>${ic}</span><span>${t}</span>`); items.push(anim(r, c, `f${f}`, 'left')); });
  return items;
});

scene('s07', 'circle', (r, d) => {
  const items = [background(r, 7, 'radial-gradient(1300px 900px at 60% 30%, #12655d 0%, #06302d 45%, #021614 100%)')];
  items.push(kin(r, 'امتحان الترقية 🎯', 'k1', 'top:40px;right:520px;font-size:100px', 0.15, { impact: 0.4 }));
  items.push(kin(r, 'لا أقدمية… *ولا واسطة*', 'k2', 'top:170px;right:520px', 'f0.12', { stagger: 0.09 }));
  items.push(panel(r, 'promo', { x: 70, y: 290, w: 1000, seg: [0.6, 11.5], path: '/employees/demo_bar', ry: 10, dx: -200, labels: { card: 'المدير يفتح الامتحان لموظف معيّن' }, lblPos: { x: 90, y: 880 }, maxZoom: 1.7 }));
  items.push(phone(r, 'promoph', { x: 1420, y: 110, seg: [1.0, 10.0], s: 0.96, origin: '50% 0%', dx: 300, ry: -18, rz: 6, inAt: 'f0.3', clicks: [5.17, 7.8] }));
  const chips = [['20', 'سؤال من شغل الوظيفة'], ['80%', 'نسبة النجاح'], ['15', 'دقيقة'], ['2', 'محاولة في الشهر']];
  chips.forEach(([n, t], i) => { const c = h('div', 'card', `top:935px;left:${70 + i * 255}px;width:240px;padding:12px 10px;text-align:center`, `<div style="font-weight:900;font-size:46px;color:var(--gold);line-height:1.1;direction:ltr">${n}</div><div style="font-weight:700;font-size:21px;color:#cfe9e5;white-space:nowrap">${t}</div>`); items.push(anim(r, c, `f${0.56 + i * 0.05}`, 'pop')); ev.later.push((T0, dd) => ev(T0 + (0.56 + i * 0.05) * dd, 'tick', 0.5)); });
  const fin = h('div', 'abs', 'left:0;right:0;top:0;bottom:0;display:grid;place-items:center;background:radial-gradient(ellipse at center, rgba(2,22,20,.92) 0%, rgba(2,22,20,.75) 60%, rgba(2,22,20,0) 100%)'); r.appendChild(fin);
  const ft = h('div', 'kin k1', 'position:relative;font-size:130px;text-align:center', ''); fin.appendChild(ft);
  const fk = kin(fin, 'اللي يستاهل… *بيبان*', 'k1', 'position:relative;font-size:130px', 'f0.88', { stagger: 0.12, impact: 0.9 }); items.push(fk);
  items.push({ update(lt, d) { fin.style.opacity = clamp((lt - 0.88 * d + 0.15) / 0.3); } });
  return items;
});

scene('s08', 'push', (r, d) => {
  const items = [background(r, 8)];
  items.push(panel(r, 'kpi', { x: 960, y: 230, w: 900, seg: [0.2, 3.9], path: '/kpi', ry: -12, dx: 200, win: [0, 'f0.6'], tail: 0.4, labels: {}, maxAspect: 0.72 }));
  items.push(panel(r, 'cup', { x: 960, y: 230, w: 900, seg: [0.3, 6.0], path: '/leaderboard', ry: -12, dx: 300, win: ['f0.6', 'f1.05'], inAt: 'f0.6', labels: { cup: 'كاس الأقسام: صالة · بار · مطبخ' }, lblPos: { x: 990, y: 880 }, maxZoom: 1.9, maxAspect: 0.72 }));
  items.push(kin(r, 'KPI شهري *لكل موظف*', 'k2', 'top:110px;right:1010px', 0.2, { out: 'f0.6' }));
  items.push(kin(r, '🏆 كاس الأقسام *كل أسبوع*', 'k2', 'top:110px;right:1010px', 'f0.63'));
  const mix = h('div', 'card', 'top:250px;left:90px;width:820px;padding:24px 34px'); 
  mix.innerHTML = '<div style="font-weight:800;font-size:30px;color:#9fc9c4;margin-bottom:12px">الـ KPI بيتحسب من</div>' + [['📲', 'التدريب اليومي'], ['📝', 'الامتحانات'], ['🧑‍🍳', 'التقييم العملي']].map(([i, t]) => `<div style="display:flex;gap:16px;align-items:center;font-weight:900;font-size:40px;margin:14px 0"><span>${i}</span><span>${t}</span></div>`).join('');
  items.push(anim(r, mix, 'f0.28', 'left', '', 'f0.58'));
  const board = h('div', 'card', 'top:250px;left:90px;width:820px;padding:26px 40px'); r.appendChild(board);
  board.innerHTML = '<div style="font-weight:800;font-size:30px;color:#9fc9c4;margin-bottom:6px">لوحة الأبطال — نقاط التدريب (XP)</div>';
  const data = [['🥇 سارة', 520], ['🥈 ياسر', 520], ['🥉 منى', 410], ['4 · نور', 410], ['5 · أحمد', 380]];
  const rows = data.map(([n, v], i) => { const row = h('div', 'row', '', `<div class="nm">${n}</div><div class="tr"><div class="fl"></div></div><div class="vl"></div>`); board.appendChild(row); return { row, v, i }; });
  items.push(anim(r, board, 'f0.62', 'left'));
  rows.forEach(({ row, v, i }) => { const a = () => 0.64 * d + 0.3 + i * 0.12; const c = counter(row.querySelector('.vl'), v, a(), 1.1, ' XP'); items.push(c); items.push({ update(lt) { row.querySelector('.fl').style.transform = `scaleX(${(v / 560) * easeOut((lt - a()) / 1.2)})`; row.style.opacity = clamp((lt - a() + 0.1) / 0.3); } }); ev.later.push((T0) => ev(T0 + a(), 'tick', 0.5)); });
  return items;
});

scene('s09', 'circle', (r, d) => {
  const items = [background(r, 9)];
  items.push(kin(r, 'والمطعم *بيكسب إيه؟*', 'k1', 'top:60px;right:110px;font-size:90px', 0.1));
  items.push(panel(r, 'dash', { x: 860, y: 250, w: 1000, seg: [0.4, 13.2], path: '/manager', ry: -8, dy: 200, dz: -700, labels: { stats: 'الفريق كله في نظرة واحدة', dist: 'توزيع تقديرات KPI', dept: 'مقارنة الأقسام' }, lblPos: { x: 900, y: 880 }, maxZoom: 1.9, inAt: 'f0.78' }));
  const B = [['⭐', 'خدمة ثابتة', 0.12], ['✅', 'غلطات أقل', 0.23], ['🚀', 'الجديد بيتعلم أسرع', 0.37], ['💪', 'فريق عارف إن تعبه محسوب', 0.58]];
  B.forEach(([ic, t, f], i) => { const c = h('div', 'card', `top:${250 + i * 150}px;right:${1110}px;width:700px;display:flex;gap:18px;align-items:center;font-weight:900;font-size:42px;padding:20px 30px;white-space:nowrap`, `<span>${ic}</span><span>${t}</span>`); items.push(anim(r, c, `f${f}`, 'right')); ev.later.push((T0, dd) => ev(T0 + f * dd, 'tick', 0.55)); });
  return items;
});

scene('s10', 'zoom', (r, d) => {
  const items = [background(r, 10, 'radial-gradient(1100px 800px at 50% 45%, #0e5650 0%, #04211f 55%, #010c0b 100%)')];
  const fl = h('div', 'flare', 'width:1100px;height:1100px;left:410px;top:-300px'); r.appendChild(fl);
  const logo = h('img', 'logo', 'height:190px;left:0;right:0;margin:auto;top:110px'); logo.src = 'logo.png'; r.appendChild(logo);
  items.push({ update(lt) { const p = easeOut5((lt - 0.1) / 1.0); logo.style.opacity = clamp(lt / 0.3); logo.style.transform = `scale(${1.25 - 0.25 * p})`; logo.style.filter = `blur(${(1 - clamp(lt / 0.5)) * 14}px)`; fl.style.opacity = 0.5 * Math.sin(Math.PI * clamp(lt / 2.4)); fl.style.transform = `translateX(${-400 + lt * 260}px)`; } });
  items.push(kin(r, 'كل واحد *ياخد حقه*', 'k1', 'top:370px;width:100%;text-align:center;font-size:110px', 1.1, { stagger: 0.12, dur: 0.6, impact: 0.8 }));
  items.push(kin(r, 'ومطعمك ياخد *أحسن فريق*', 'k2', 'top:530px;width:100%;text-align:center;font-size:76px', 'f0.38', { stagger: 0.1 }));
  const sys = h('div', 'sys', 'left:0;right:0;top:700px;justify-content:center;font-size:34px;color:#9fc9c4', MARK + '<span>صاحب السعادة · نظام تدريب وإدارة أداء فريق المطعم</span>');
  items.push(anim(r, sys, 'f0.6', 'up'));
  ev.later.push((T0) => ev(T0 + 0.1, 'impact', 1));
  return items;
});
