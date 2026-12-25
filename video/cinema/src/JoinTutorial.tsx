import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, clamp, lerp, p, win } from './lib';
import { Backdrop, Particles, Vignette, Words, font } from './components';

/* Staff signup tutorial for صاحب السعادة (vertical 9:16, ~68 s).
   The voiceover (voice_join.mp3) is cut into sentences and each one is placed with a little breathing room,
   so the screen can finish each action. `vt(x)` maps a time in the voice file to the video timeline. */
export const JT_FPS = 30;
const SEGS: [number, number, number][] = [
  // [voice from, voice to, video start]
  [0, 5.65, 0.5],
  [5.65, 9.96, 6.6],
  [9.96, 20.82, 11.5],
  [20.82, 24.2, 23.0],
  [24.2, 28.92, 27.0],
  [28.92, 32.42, 32.4],
  [32.42, 37.66, 36.5],
  [37.66, 45.52, 42.5],
  [45.52, 47.56, 51.2],
  [47.56, 55.64, 54.0],
  [55.64, 58.7, 62.8],
];
export const JT_DURATION = Math.round(68.6 * JT_FPS);
const vt = (x: number) => {
  const s = [...SEGS].reverse().find(([a]) => x >= a) ?? SEGS[0];
  return s[2] + (x - s[0]);
};

/* ── phone geometry: screenshots are a 412×839 CSS viewport ── */
export const VW = 412, VH = 839;
export const SW = 560, K = SW / VW, SH = VH * K;
export const PAD = 14;
export const PX = (1080 - SW) / 2 - PAD, PY = 610;
export type Box = { x: number; y: number; width: number; height: number };
export const BX: Record<string, Box> = {
  google: { x: 37, y: 353.5, width: 338, height: 48 },
  staff: { x: 33, y: 423.5, width: 346, height: 102 },
  rcode: { x: 33, y: 434.5, width: 346, height: 40 },
  next: { x: 33, y: 506.5, width: 346, height: 40 },
  rest: { x: 33, y: 294, width: 346, height: 76 },
  ecode: { x: 33, y: 403, width: 346, height: 40 },
  name: { x: 33, y: 499, width: 346, height: 40 },
  phone: { x: 33, y: 595, width: 346, height: 40 },
  shift: { x: 210, y: 671, width: 169, height: 54 },
  enter: { x: 33, y: 618, width: 346, height: 40 },
  dots: { x: 373, y: 32, width: 34, height: 40 },
  addHome: { x: 156, y: 304, width: 250, height: 46 },
  install: { x: 210, y: 476, width: 140, height: 44 },
  icon: { x: 118, y: 432, width: 82, height: 92 },
  pickAcc: { x: 40, y: 366, width: 332, height: 66 },
};

export const TEAL = '#2fa89a';
export const GREEN = '#1d7a52';

/** Everything inside the phone is authored in screenshot CSS pixels (412 wide) and scaled up. */
export const Screen: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ position: 'absolute', left: 0, top: 0, width: VW, height: VH, transform: `scale(${K})`, transformOrigin: '0 0' }}>{children}</div>
);

export const Shot: React.FC<{ src: string; o: number }> = ({ src, o }) =>
  o <= 0 ? null : <Img src={staticFile(`shots/join_${src}.png`)} style={{ position: 'absolute', left: 0, top: 0, width: VW, height: VH, opacity: o }} />;

/** A pulsing ring around a box, then a tap ripple. */
export const Ring: React.FC<{ t: number; b: Box; at: number; until: number; tap?: number; r?: number }> = ({ t, b, at, until, tap, r = 12 }) => {
  const o = win(t, at, until, 0.25, 0.3);
  if (o <= 0) return null;
  const pulse = 0.5 + 0.5 * Math.sin((t - at) * 7);
  const tp = tap != null ? clamp((t - tap) / 0.55) : 0;
  return (
    <>
      <div style={{ position: 'absolute', left: b.x - 4, top: b.y - 4, width: b.width + 8, height: b.height + 8, borderRadius: r, border: `3px solid #f5a623`, boxShadow: `0 0 ${8 + pulse * 14}px rgba(245,166,35,${0.55 + pulse * 0.35})`, opacity: o * p(t, at, 0.35), transform: `scale(${lerp(1.15, 1, p(t, at, 0.35))})` }} />
      {tap != null && t > tap && tp < 1 && (
        <div style={{ position: 'absolute', left: b.x + b.width / 2 - 30, top: b.y + b.height / 2 - 30, width: 60, height: 60, borderRadius: 99, background: 'rgba(245,166,35,.45)', transform: `scale(${lerp(0.3, 2.2, tp)})`, opacity: 1 - tp }} />
      )}
      {tap != null && (
        <div style={{ position: 'absolute', left: b.x + b.width / 2 - 4, top: b.y + b.height / 2 + 2, fontSize: 40, opacity: o * win(t, tap - 0.6, tap + 0.5, 0.25, 0.3), transform: `translateY(${lerp(30, 0, p(t, tap - 0.6, 0.5))}px) scale(${t > tap && t < tap + 0.18 ? 0.88 : 1})` }}>👆</div>
      )}
    </>
  );
};

/* ── drawn screens (generic, not any company's exact UI) ── */
export const StatusBar: React.FC<{ dark?: boolean }> = ({ dark }) => (
  <div style={{ height: 26, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 18px', fontFamily: font, fontSize: 12, fontWeight: 700, color: dark ? '#fff' : '#222', direction: 'ltr' }}>
    <span>10:35</span><span>▂▄▆ 82%</span>
  </div>
);

type AppLook = { url?: string; shot?: string; app?: string; icon?: string };
export const Browser: React.FC<{ t: number; typeAt: number; menuAt: number; dialogAt: number } & AppLook> = ({ t, typeAt, menuAt, dialogAt, url = 'saheb-el-saada.web.app', shot = 'shots/join_signin.png', app = 'Brigenza', icon = 'brigenza-512.png' }) => {
  const n = Math.floor(clamp((t - typeAt) / 1.6) * url.length);
  const loaded = p(t, typeAt + 1.9, 0.5);
  const menu = p(t, menuAt, 0.3);
  const dlg = p(t, dialogAt, 0.35);
  const items = ['علامة تبويب جديدة', 'السجلّ', 'التنزيلات', 'الإشارات المرجعية', 'علامات التبويب الأخيرة', 'إضافة إلى الشاشة الرئيسية', 'الإعدادات'];
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#fff' }}>
      <StatusBar />
      <div style={{ height: 52, display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px', direction: 'ltr', borderBottom: '1px solid #e5e5e5' }}>
        <div style={{ width: 30, textAlign: 'center', fontSize: 20, color: '#444' }}>⌂</div>
        <div style={{ flex: 1, height: 38, borderRadius: 20, background: '#f1f3f4', display: 'flex', alignItems: 'center', padding: '0 14px', fontFamily: font, fontSize: 15, color: '#202124' }}>
          {n > 0 ? <>{url.slice(0, n)}<span style={{ opacity: t < typeAt + 1.8 && Math.floor(t * 3) % 2 ? 1 : 0 }}>|</span></> : <span style={{ color: '#888' }}>ابحث أو اكتب عنوان ويب</span>}
        </div>
        <div style={{ width: 24, height: 24, border: '2px solid #444', borderRadius: 5, fontSize: 12, fontWeight: 700, display: 'grid', placeItems: 'center', fontFamily: font }}>1</div>
        <div style={{ width: 30, textAlign: 'center', fontSize: 24, fontWeight: 900, color: '#444', lineHeight: 1 }}>⋮</div>
      </div>
      <div style={{ position: 'absolute', left: 0, top: 78, width: VW, height: VH - 78, overflow: 'hidden', opacity: loaded }}>
        <Img src={staticFile(shot)} style={{ width: VW, height: VH, marginTop: -20 }} />
      </div>
      {menu > 0 && (
        <div style={{ position: 'absolute', right: 6, top: 66, width: 250, borderRadius: 10, background: '#fff', boxShadow: '0 10px 40px rgba(0,0,0,.28)', padding: '8px 0', direction: 'rtl', fontFamily: font, opacity: menu, transform: `scale(${lerp(0.9, 1, menu)})`, transformOrigin: 'top right' }}>
          {items.map((it) => (
            <div key={it} style={{ height: 46, display: 'flex', alignItems: 'center', padding: '0 18px', fontSize: 15, fontWeight: it.startsWith('إضافة') ? 800 : 500, color: '#202124', background: it.startsWith('إضافة') ? 'rgba(245,166,35,.12)' : undefined }}>{it}</div>
          ))}
        </div>
      )}
      {dlg > 0 && (
        <div style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${0.45 * dlg})` }}>
          <div style={{ position: 'absolute', left: 40, top: 330, width: 332, borderRadius: 24, background: '#fff', padding: 22, direction: 'rtl', fontFamily: font, opacity: dlg, transform: `translateY(${(1 - dlg) * 30}px)` }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#202124' }}>تثبيت التطبيق</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 16 }}>
              <Img src={staticFile(icon)} style={{ width: 52, height: 52, borderRadius: 12 }} />
              <div><div style={{ fontSize: 16, fontWeight: 700 }}>{app}</div><div style={{ fontSize: 13, color: '#666', direction: 'ltr', textAlign: 'right' }}>{url}</div></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-start', gap: 14, marginTop: 26 }}>
              <div style={{ width: 140, height: 44, borderRadius: 22, background: '#1a73e8', color: '#fff', fontWeight: 800, fontSize: 16, display: 'grid', placeItems: 'center' }}>تثبيت</div>
              <div style={{ width: 100, height: 44, display: 'grid', placeItems: 'center', fontSize: 16, fontWeight: 700, color: '#1a73e8' }}>إلغاء</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const APPS: [string, string][] = [
  ['الساعة', '#5b6b7a'], ['الكاميرا', '#3d4b57'], ['الصور', '#e8a33d'], ['الرسائل', '#3b8ad8'],
  ['الآلة الحاسبة', '#6d5bd0'], ['التقويم', '#d9534f'], ['الإعدادات', '#7a8691'], ['الملفات', '#2e9e8f'],
  ['الطقس', '#4aa3df'], ['الملاحظات', '#e0b43a'],
];
export const HomeScreen: React.FC<{ t: number; popAt: number } & Pick<AppLook, 'app' | 'icon'>> = ({ t, popAt, app = 'Brigenza', icon = 'brigenza-512.png' }) => {
  const pop = p(t, popAt, 0.6, 'back');
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(160deg,#1c3b4a,#0f2230 55%,#2b1d3a)' }}>
      <StatusBar dark />
      <div style={{ textAlign: 'center', marginTop: 40, color: '#fff', fontFamily: font, fontSize: 64, fontWeight: 300, direction: 'ltr' }}>10:35</div>
      <div style={{ position: 'absolute', left: 20, right: 20, top: 220, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', rowGap: 26, direction: 'rtl' }}>
        {APPS.map(([n, c]) => (
          <div key={n} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 60, height: 60, borderRadius: 18, background: c, opacity: 0.9 }} />
            <div style={{ fontFamily: font, fontSize: 11, color: '#fff', opacity: 0.85 }}>{n}</div>
          </div>
        ))}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, opacity: pop > 0 ? 1 : 0, transform: `scale(${pop})` }}>
          <Img src={staticFile(icon)} style={{ width: 60, height: 60, borderRadius: 18, boxShadow: '0 0 24px rgba(245,166,35,.7)' }} />
          <div style={{ fontFamily: font, fontSize: 12, color: '#fff', fontWeight: 800 }}>{app}</div>
        </div>
      </div>
    </div>
  );
};

export const AccountPick: React.FC<{ t: number; at: number }> = ({ t, at }) => {
  const k = p(t, at, 0.35);
  if (k <= 0) return null;
  return (
    <div style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${0.45 * k})` }}>
      <div style={{ position: 'absolute', left: 30, top: 300, width: 352, borderRadius: 22, background: '#fff', padding: '20px 14px', direction: 'rtl', fontFamily: font, opacity: k, transform: `translateY(${(1 - k) * 30}px)` }}>
        <div style={{ fontSize: 19, fontWeight: 800, textAlign: 'center', color: '#202124' }}>اختار حساب</div>
        <div style={{ height: 64, marginTop: 18, borderRadius: 12, display: 'flex', alignItems: 'center', gap: 12, padding: '0 12px' }}>
          <div style={{ width: 40, height: 40, borderRadius: 99, background: TEAL, color: '#fff', fontWeight: 800, display: 'grid', placeItems: 'center' }}>م</div>
          <div><div style={{ fontSize: 15, fontWeight: 700 }}>محمد أحمد علي</div><div style={{ fontSize: 13, color: '#666', direction: 'ltr', textAlign: 'right' }}>m.ahmed.ali@example.com</div></div>
        </div>
        <div style={{ height: 46, marginTop: 6, display: 'flex', alignItems: 'center', padding: '0 12px', fontSize: 14, color: '#555' }}>＋ إضافة حساب تاني</div>
      </div>
    </div>
  );
};

/* ── the phone and its timeline ── */
const PhoneScreens: React.FC<{ t: number }> = ({ t }) => {
  const seq: [string, number][] = [
    ['browser', 0], ['home1', vt(20.82)], ['signin', vt(25.5)], ['who', vt(29.0)], ['code-empty', vt(32.42)], ['code-filled', vt(33.9)],
    ['step2', vt(35.62)], ['step2-filled', vt(38.4)], ['step2-bottom', vt(44.3)], ['after', vt(45.52) - 0.1], ['home2', vt(50.2)], ['home', vt(51.8)],
  ];
  const o = (i: number) => {
    const a = seq[i][1], b = seq[i + 1]?.[1];
    return Math.min(i === 0 ? 1 : p(t, a, 0.35, 'inOut'), b != null ? 1 - p(t, b, 0.35, 'inOut') : 1);
  };
  const get = (name: string) => o(seq.findIndex(([n]) => n === name));
  return (
    <Screen>
      {get('browser') > 0 && <div style={{ position: 'absolute', inset: 0, opacity: get('browser') }}><Browser t={t} typeAt={vt(7.9)} menuAt={vt(14.5)} dialogAt={vt(19.7)} /></div>}
      {get('home1') > 0 && <div style={{ position: 'absolute', inset: 0, opacity: get('home1') }}><HomeScreen t={t} popAt={vt(21.4)} /></div>}
      <Shot src="signin" o={get('signin')} />
      <Shot src="who" o={get('who')} />
      <Shot src="code-empty" o={get('code-empty')} />
      <Shot src="code-filled" o={get('code-filled')} />
      <Shot src="step2" o={get('step2')} />
      <Shot src="step2-filled" o={get('step2-filled')} />
      <Shot src="step2-bottom" o={get('step2-bottom')} />
      <Shot src="after" o={get('after')} />
      {get('home2') > 0 && <div style={{ position: 'absolute', inset: 0, opacity: get('home2') }}><HomeScreen t={t} popAt={-10} /></div>}
      <Shot src="home" o={get('home')} />
      {get('signin') > 0 && <div style={{ position: 'absolute', inset: 0, opacity: get('signin') }}><AccountPick t={t} at={vt(27.5)} /></div>}

      {/* rings & taps */}
      <Ring t={t} b={BX.dots} at={vt(13.2)} until={vt(14.6)} tap={vt(14.2)} r={20} />
      <Ring t={t} b={BX.addHome} at={vt(15.4)} until={vt(19.5)} tap={vt(18.9)} r={8} />
      <Ring t={t} b={BX.install} at={vt(19.95)} until={vt(20.8)} tap={vt(20.45)} r={24} />
      <Ring t={t} b={BX.icon} at={vt(24.24)} until={vt(25.45)} tap={vt(25.0)} r={18} />
      <Ring t={t} b={BX.google} at={vt(25.8)} until={vt(27.4)} tap={vt(27.0)} />
      <Ring t={t} b={BX.pickAcc} at={vt(27.9)} until={vt(28.95)} tap={vt(28.5)} />
      <Ring t={t} b={BX.staff} at={vt(30.3)} until={vt(32.3)} tap={vt(31.9)} r={14} />
      <Ring t={t} b={BX.rcode} at={vt(32.6)} until={vt(34.4)} r={10} />
      <Ring t={t} b={BX.next} at={vt(34.5)} until={vt(35.55)} tap={vt(35.1)} />
      <Ring t={t} b={BX.rest} at={vt(35.9)} until={vt(37.6)} r={14} />
      <Ring t={t} b={BX.ecode} at={vt(38.5)} until={vt(40.4)} r={10} />
      <Ring t={t} b={BX.name} at={vt(40.45)} until={vt(41.65)} r={10} />
      <Ring t={t} b={BX.phone} at={vt(41.7)} until={vt(42.7)} r={10} />
      <Ring t={t} b={BX.shift} at={vt(42.75)} until={vt(44.2)} tap={vt(43.6)} r={12} />
      <Ring t={t} b={BX.enter} at={vt(44.45)} until={vt(45.5)} tap={vt(45.1)} />
      <Ring t={t} b={BX.icon} at={vt(50.6)} until={vt(51.85)} tap={vt(51.3)} r={18} />
    </Screen>
  );
};

const PhoneFrame: React.FC<{ t: number }> = ({ t }) => {
  const k = p(t, 5.9, 0.8, 'out4');
  const out = p(t, 62.4, 0.7, 'inOut');
  return (
    <div style={{ position: 'absolute', left: PX, top: PY, width: SW + PAD * 2, height: SH + PAD * 2, borderRadius: 64, padding: PAD, background: 'linear-gradient(150deg,#3a3d42,#0e0f11 40%,#1d1f22)', boxShadow: '0 50px 120px rgba(0,0,0,.7), inset 0 0 0 2px rgba(255,255,255,.08)', opacity: k * (1 - out), transform: `translateY(${(1 - k) * 160 + out * 120}px) scale(${lerp(0.94, 1, k)})` }}>
      <div style={{ position: 'absolute', inset: -160, background: 'radial-gradient(closest-side, rgba(47,168,154,.28), transparent)', zIndex: -1 }} />
      <div style={{ position: 'relative', width: SW, height: SH, borderRadius: 50, overflow: 'hidden', background: '#fff' }}>
        <PhoneScreens t={t} />
      </div>
    </div>
  );
};

/* ── captions on top ── */
type Step = { n?: number; title: string; sub?: string; from: number; to: number; big?: string; star?: boolean };
const STEPS: Step[] = [
  { n: 1, title: 'افتح Google Chrome', sub: 'واكتب عنوان الموقع:', big: 'saheb-el-saada.web.app', from: vt(5.7), to: vt(9.96) },
  { n: 2, title: 'ثبّت الموقع على موبايلك', sub: 'دوس ⋮ اللي فوق\n«إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق»\nوبعدين «تثبيت»', from: vt(9.96), to: vt(20.82), star: true },
  { n: 2, title: 'بقى عندك أيقونة على الموبايل', sub: 'زي أي أبلكيشن ✓', from: vt(20.82), to: vt(24.2), star: true },
  { n: 3, title: 'افتح الأيقونة وادخل بحساب Google', sub: 'واختار الجيميل بتاعك', from: vt(24.2), to: vt(28.92) },
  { n: 4, title: 'اختار «أنا موظف في مطعم»', from: vt(28.92), to: vt(32.42) },
  { n: 5, title: 'اكتب كود المطعم', sub: 'ودوس «التالي»', big: 'SAADA2026', from: vt(32.42), to: vt(37.66) },
  { n: 6, title: 'اكتب بياناتك', sub: 'كودك من كشف الموظفين • اسمك بالكامل\nرقم موبايلك • الشيفت ← «ادخل»', from: vt(37.66), to: vt(45.52) },
  { title: 'خلاص كده! ✓', sub: 'إنت جوه حسابك', from: vt(45.52), to: vt(47.56) },
  { title: 'التسجيل ده أول مرة بس', sub: 'بعد كده: افتح الأيقونة ← هتدخل على حسابك علطول', from: vt(47.56), to: vt(55.64) },
];

const Caption: React.FC<{ t: number; s: Step; next?: Step }> = ({ t, s, next }) => {
  const end = next ? next.from : s.to + 0.7;
  const o = win(t, s.from - 0.15, end, 0.3, 0.3);
  if (o <= 0) return null;
  const k = p(t, s.from - 0.15, 0.5, 'out4');
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top: 70, height: 500, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, direction: 'rtl', fontFamily: font, opacity: o, transform: `translateY(${(1 - k) * 30}px)` }}>
      {s.n != null && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ fontSize: 32, fontWeight: 800, color: C.dim }}>خطوة</div>
          <div style={{ width: 66, height: 66, borderRadius: 99, background: s.star ? '#f5a623' : TEAL, color: '#fff', fontSize: 40, fontWeight: 900, display: 'grid', placeItems: 'center', boxShadow: `0 0 30px ${s.star ? 'rgba(245,166,35,.6)' : 'rgba(47,168,154,.6)'}` }}>{s.n}</div>
          <div style={{ fontSize: 32, fontWeight: 800, color: C.dim }}>من 6</div>
          {s.star && <div style={{ marginInlineStart: 8, padding: '6px 18px', borderRadius: 99, background: 'rgba(245,166,35,.16)', border: '2px solid #f5a62399', color: '#f5c46a', fontSize: 28, fontWeight: 900 }}>أهم خطوة ⭐</div>}
        </div>
      )}
      <div style={{ fontSize: s.title.length > 24 ? 58 : 66, fontWeight: 900, color: C.ink, textAlign: 'center', lineHeight: 1.25 }}>{s.title}</div>
      {s.sub && <div style={{ fontSize: s.sub.length > 40 ? 36 : 40, fontWeight: 700, color: C.gold, textAlign: 'center', lineHeight: 1.45, whiteSpace: 'pre-line' }}>{s.sub}</div>}
      {s.big && (
        <div style={{ marginTop: 6, padding: '14px 40px', borderRadius: 26, background: '#fff', color: GREEN, fontSize: s.big.length > 12 ? 50 : 72, fontWeight: 900, direction: 'ltr', letterSpacing: s.big.length > 12 ? 0 : 6, boxShadow: '0 0 40px rgba(233,194,122,.5)', transform: `scale(${lerp(0.85, 1, p(t, s.from + 0.3, 0.5, 'back'))})` }}>{s.big}</div>
      )}
    </div>
  );
};

const Intro: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 0, 6.3, 0.3, 0.45);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 46, opacity: o }}>
      <Img src={staticFile('saada-logo.png')} style={{ width: 640, height: (640 * 250) / 700, opacity: p(t, 0.2, 0.6), transform: `scale(${lerp(0.9, 1, p(t, 0.2, 0.8, 'out4'))})` }} />
      <Words t={t} at={1.6} text="التسجيل على الموقع" size={96} color={C.ink} />
      <div style={{ display: 'flex', gap: 22, direction: 'rtl' }}>
        {['⏱ دقيقة واحدة', '✓ مرة واحدة بس'].map((x, i) => (
          <div key={x} style={{ fontFamily: font, fontSize: 46, fontWeight: 900, color: C.gold, padding: '14px 34px', borderRadius: 99, border: `2px solid ${C.gold}77`, background: 'rgba(233,194,122,.1)', opacity: p(t, 3.3 + i * 1.1, 0.4), transform: `scale(${lerp(0.8, 1, p(t, 3.3 + i * 1.1, 0.5, 'back'))})` }}>{x}</div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const Outro: React.FC<{ t: number }> = ({ t }) => {
  const a = vt(55.64) - 0.1;
  const o = p(t, a, 0.6);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 50, opacity: o, direction: 'rtl' }}>
      <Words t={t} at={a + 0.2} text="لو وقفت في أي خطوة…" size={82} color={C.ink} />
      <Words t={t} at={a + 1.5} text="كلّم المشرف بتاعك 🙌" size={82} color={C.gold} />
      <Img src={staticFile('saada-logo.png')} style={{ marginTop: 50, width: 520, height: (520 * 250) / 700, opacity: p(t, a + 2.6, 0.6) }} />
    </AbsoluteFill>
  );
};

const SFX: [number, string, number][] = [
  [0.3, 'shimmer', 0.8],
  [vt(14.2), 'pop', 0.7], [vt(18.9), 'pop', 0.7], [vt(20.45), 'pop', 0.7], [vt(21.4), 'ding', 0.6],
  [vt(25.0), 'pop', 0.7], [vt(27.0), 'pop', 0.7], [vt(28.5), 'pop', 0.7], [vt(31.9), 'pop', 0.7], [vt(35.1), 'pop', 0.7],
  [vt(43.6), 'pop', 0.7], [vt(45.1), 'pop', 0.7], [vt(45.6), 'ding', 0.8], [vt(51.3), 'pop', 0.7],
];

export const JoinTutorial: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const music = (f: number) => 0.07 * interpolate(f, [0, 30], [0, 1], { extrapolateRight: 'clamp' }) * interpolate(f, [JT_DURATION - 60, JT_DURATION - 1], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Backdrop t={t} tint="rgba(15,107,99,.6)" tint2="rgba(233,194,122,.3)" energy={0.5} />
      <Particles t={t} color={C.gold} opacity={0.35} />
      <Intro t={t} />
      {t > 5.5 && t < 63.5 && <PhoneFrame t={t} />}
      {STEPS.map((s, i) => <Caption key={i} t={t} s={s} next={STEPS[i + 1]} />)}
      <Outro t={t} />
      <Vignette strength={0.7} />
      {SEGS.map(([a, b, at], i) => (
        <Sequence key={i} from={Math.round(at * fps)} durationInFrames={Math.round((b - a) * fps) + 2}>
          <Audio src={staticFile('voice_join.mp3')} startFrom={Math.round(a * fps)} endAt={Math.round(b * fps)} volume={1} />
        </Sequence>
      ))}
      <Audio src={staticFile('music.mp3')} volume={music} />
      {SFX.map(([at, name, vol], i) => (
        <Sequence key={`s${i}`} from={Math.max(0, Math.round(at * fps))} durationInFrames={Math.round(3 * fps)}>
          <Audio src={staticFile(`sfx/${name}.wav`)} volume={vol * 0.4} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
