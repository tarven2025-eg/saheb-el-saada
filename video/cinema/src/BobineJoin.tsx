import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, lerp, p, win } from './lib';
import { Backdrop, Particles, Vignette, font } from './components';
import { AccountPick, BX, Browser, GREEN, HomeScreen, PAD, PX, Ring, SH, SW, Screen, StatusBar, TEAL, VH, VW, type Box } from './JoinTutorial';

/* Staff signup video for the BOBINE branch (~32 s): the link carries the branch, nobody types a code, and the manager approves.
   The voice is cut from the two takes of the first signup videos (same speaker). */
export const BJ_FPS = 30;
export const BJ_DURATION = Math.round(32.8 * BJ_FPS);
const RED = '#a3262f', GOLD = '#e0b061', URL = 'ivra.web.app/join/SDFNEM';
const S = 'voice_join_short.mp3', L = 'voice_join.mp3';
/** [file, from, to, video start] */
const VO: [string, number, number, number][] = [
  [S, 0, 1.62, 0.5],         // افتح اللينك اللي في جروب المطعم
  [L, 25.8, 28.8, 3.0],      // ودوس «ادخل بحساب جوجل»، واختار الجيميل بتاعك
  [L, 40.35, 44.02, 8.3],    // واسمك بالكامل، ورقم موبايلك، واختار الشيفت بتاعك
  [L, 9.9, 11.0, 15.1],      // وأهم خطوة…
  [S, 2.8, 9.0, 16.25],      // ثبّت الموقع: دوس على التلات نقط…
  [L, 45.4, 47.45, 26.7],    // خلاص كده! إنت جوه حسابك
  [S, 18.68, 22.13, 28.9],   // ده أول مرة بس… بعد كده هتفتح على حسابك علطول
];
const iv = (x: number) => 16.25 + (x - 2.8);

const LINK: Box = { x: 40, y: 251, width: 330, height: 26 };
const B: Record<string, Box> = {
  google: { x: 41, y: 481.5, width: 330, height: 48 }, job: { x: 33, y: 330, width: 346, height: 44 }, name: { x: 33, y: 410, width: 346, height: 40 },
  phone: { x: 33, y: 506, width: 346, height: 40 }, shift: { x: 33, y: 582, width: 169, height: 54 }, send: { x: 33, y: 648, width: 346, height: 40 },
};

const Chat: React.FC = () => (
  <div style={{ position: 'absolute', inset: 0, background: '#ece5dd', fontFamily: font, direction: 'rtl' }}>
    <StatusBar />
    <div style={{ height: 58, background: GREEN, color: '#fff', display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px' }}>
      <Img src={staticFile('bobine/logo.png')} style={{ width: 40, height: 40, borderRadius: 99 }} />
      <div><div style={{ fontSize: 16, fontWeight: 800 }}>فريق BOBINE</div><div style={{ fontSize: 11, opacity: 0.8 }}>المدير، أحمد، سارة، محمد…</div></div>
    </div>
    <div style={{ position: 'absolute', right: 12, top: 110, width: 250, borderRadius: 12, background: '#fff', padding: '8px 12px', fontSize: 14, color: '#222', boxShadow: '0 1px 1px rgba(0,0,0,.1)' }}>
      <div style={{ fontSize: 12, fontWeight: 800, color: TEAL }}>المدير</div>
      مساء الخير 👋 كله يسجّل النهارده
    </div>
    <div style={{ position: 'absolute', left: 30, right: 12, top: 186, borderRadius: 12, background: '#fff', padding: '8px 12px', fontSize: 14, color: '#222', boxShadow: '0 1px 1px rgba(0,0,0,.1)' }}>
      <div style={{ fontSize: 12, fontWeight: 800, color: TEAL }}>المدير</div>
      ادخلوا من اللينك ده وسجّلوا، من غير أي كود 👇
      <div style={{ marginTop: 8, color: '#1a73e8', textDecoration: 'underline', direction: 'ltr', textAlign: 'left', fontSize: 15 }}>https://{URL}</div>
      <div style={{ fontSize: 10, color: '#999', textAlign: 'left', marginTop: 2 }}>10:31</div>
    </div>
  </div>
);

const Shot: React.FC<{ src: string; o: number }> = ({ src, o }) =>
  o <= 0 ? null : <Img src={staticFile(`bobine/${src}.png`)} style={{ position: 'absolute', left: 0, top: 0, width: VW, height: VH, opacity: o }} />;

const Screens: React.FC<{ t: number }> = ({ t }) => {
  const seq: [string, number][] = [
    ['chat', 0], ['landing', 2.45], ['form-empty', 6.1], ['form-job', 7.55], ['form-name', 8.35], ['form-phone', 9.75], ['form-shift', 11.35],
    ['pending', 12.55], ['browser', 15.0], ['home1', 23.7], ['home', 26.5],
  ];
  const o = (name: string) => {
    const i = seq.findIndex(([n]) => n === name), a = seq[i][1], b = seq[i + 1]?.[1];
    // the next screen fades in on top, so nothing dips between two alike
    return b != null && t > b + 0.3 ? 0 : i === 0 ? 1 : p(t, a, 0.25, 'inOut');
  };
  const at = (name: string, el: React.ReactNode) => (o(name) > 0 ? <div style={{ position: 'absolute', inset: 0, opacity: o(name) }}>{el}</div> : null);
  return (
    <Screen>
      {at('chat', <Chat />)}
      {['landing', 'form-empty', 'form-job', 'form-name', 'form-phone', 'form-shift', 'pending'].map((s) => <Shot key={s} src={s} o={o(s)} />)}
      {at('browser', <Browser t={t} typeAt={-10} menuAt={iv(4.75)} dialogAt={22.35} url="ivra.web.app" shot="bobine/pending.png" app="IVRA" icon="ivra-512.png" />)}
      {at('home1', <HomeScreen t={t} popAt={23.9} app="IVRA" icon="ivra-512.png" />)}
      <Shot src="home" o={o('home')} />
      {t < 6.4 && <div style={{ opacity: 1 - p(t, 6.1, 0.25) }}><AccountPick t={t} at={4.6} /></div>}

      <Ring t={t} b={LINK} at={0.7} until={2.4} tap={1.95} r={8} />
      <Ring t={t} b={B.google} at={3.0} until={4.5} tap={4.15} />
      <Ring t={t} b={BX.pickAcc} at={4.9} until={6.0} tap={5.6} />
      <Ring t={t} b={B.job} at={6.5} until={8.1} tap={7.3} r={12} />
      <Ring t={t} b={B.name} at={8.3} until={9.45} r={12} />
      <Ring t={t} b={B.phone} at={9.5} until={10.5} r={12} />
      <Ring t={t} b={B.shift} at={10.6} until={11.6} tap={11.25} r={14} />
      <Ring t={t} b={B.send} at={11.7} until={12.5} tap={12.3} />
      <Ring t={t} b={BX.dots} at={iv(4.0)} until={iv(4.8)} tap={iv(4.5)} r={20} />
      <Ring t={t} b={BX.addHome} at={iv(5.4)} until={22.25} tap={21.9} r={8} />
      <Ring t={t} b={BX.install} at={22.6} until={23.6} tap={23.2} r={24} />
      <Ring t={t} b={BX.icon} at={24.9} until={26.5} tap={26.1} r={18} />
    </Screen>
  );
};

type Cap = { n?: number; title: string; sub?: string; big?: string; from: number; star?: boolean };
const CAPS: Cap[] = [
  { n: 1, title: 'افتح اللينك من الجروب', from: 0.3 },
  { n: 2, title: 'ادخل بحساب Google', big: 'من غير أي كود', from: 2.7 },
  { n: 3, title: 'اختار وظيفتك', sub: 'واكتب اسمك بالكامل ورقمك\nواختار الشيفت', from: 6.2 },
  { n: 4, title: 'دوس «ابعت طلب الانضمام»', from: 11.7 },
  { title: 'طلبك وصل للمدير ✓', sub: 'أول ما يوافق، حسابك يفتح', from: 12.75 },
  { n: 5, title: 'ثبّت الموقع على موبايلك', sub: 'دوس ⋮ ← «تثبيت التطبيق»\nأو «إضافة إلى الشاشة الرئيسية»\nآيفون: زرار المشاركة ← نفس الاختيار', from: 15.1, star: true },
  { title: 'المدير وافق؟ افتح الأيقونة', from: 24.2 },
  { title: 'خلاص! إنت جوه حسابك ✓', from: 26.65 },
  { title: 'ده أول مرة بس ✓', sub: 'بعد كده افتح الأيقونة\nوابدأ تدريب النهارده علطول', from: 28.8 },
];

const Caption: React.FC<{ t: number; c: Cap; end: number }> = ({ t, c, end }) => {
  const o = win(t, c.from - 0.1, end - 0.12, 0.22, 0.2);
  if (o <= 0) return null;
  const k = p(t, c.from - 0.1, 0.45, 'out4');
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top: 30, height: 510, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, direction: 'rtl', fontFamily: font, opacity: o, transform: `translateY(${(1 - k) * 26}px)` }}>
      {c.n != null && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 70, height: 70, borderRadius: 99, background: c.star ? '#f5a623' : RED, color: '#fff', fontSize: 42, fontWeight: 900, display: 'grid', placeItems: 'center', boxShadow: `0 0 30px ${c.star ? 'rgba(245,166,35,.6)' : 'rgba(190,40,52,.7)'}` }}>{c.n}</div>
          {c.star && <div style={{ padding: '6px 20px', borderRadius: 99, background: 'rgba(245,166,35,.16)', border: '2px solid #f5a62399', color: '#f5c46a', fontSize: 32, fontWeight: 900 }}>أهم خطوة ⭐</div>}
        </div>
      )}
      <div style={{ fontSize: c.title.length > 20 ? 62 : 72, fontWeight: 900, color: C.ink, textAlign: 'center', lineHeight: 1.2 }}>{c.title}</div>
      {c.sub && <div style={{ fontSize: 40, fontWeight: 800, color: GOLD, textAlign: 'center', lineHeight: 1.4, whiteSpace: 'pre-line' }}>{c.sub}</div>}
      {c.big && <div style={{ padding: '10px 44px', borderRadius: 26, background: '#fff', color: RED, fontSize: 64, fontWeight: 900, boxShadow: '0 0 40px rgba(224,176,97,.5)', transform: `scale(${lerp(0.85, 1, p(t, c.from + 0.15, 0.45, 'back'))})` }}>{c.big}</div>}
    </div>
  );
};

const SFX: [number, string, number][] = [
  [1.95, 'pop', 0.7], [4.15, 'pop', 0.7], [5.6, 'pop', 0.7], [7.3, 'pop', 0.7], [11.25, 'pop', 0.7], [12.3, 'pop', 0.7], [12.7, 'ding', 0.6],
  [iv(4.5), 'pop', 0.7], [21.9, 'pop', 0.7], [23.2, 'pop', 0.7], [23.95, 'ding', 0.6], [26.1, 'pop', 0.7], [26.6, 'ding', 0.8],
];

export const BobineJoin: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps, k = p(t, 0, 0.6, 'out4');
  const talk = (x: number) => VO.some(([, a, b, at]) => x > at - 0.15 && x < at + (b - a) + 0.15);
  // a little louder while nobody speaks
  const music = (f: number) => { let n = 0; for (let i = -6; i <= 6; i++) n += talk((f + i) / BJ_FPS) ? 0.07 : 0.13; return (n / 13) * interpolate(f, [0, 20], [0, 1], { extrapolateRight: 'clamp' }) * interpolate(f, [BJ_DURATION - 45, BJ_DURATION - 1], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }); };
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Backdrop t={t} tint="rgba(128,20,32,.62)" tint2="rgba(224,176,97,.28)" energy={0.5} />
      <Particles t={t} color={GOLD} opacity={0.35} />
      <div style={{ position: 'absolute', left: PX, top: 560, width: SW + PAD * 2, height: SH + PAD * 2, borderRadius: 64, padding: PAD, background: 'linear-gradient(150deg,#3a3d42,#0e0f11 40%,#1d1f22)', boxShadow: '0 50px 120px rgba(0,0,0,.7), inset 0 0 0 2px rgba(255,255,255,.08)', opacity: k, transform: `translateY(${(1 - k) * 120}px)` }}>
        <div style={{ position: 'absolute', inset: -160, background: 'radial-gradient(closest-side, rgba(190,40,52,.32), transparent)', zIndex: -1 }} />
        <div style={{ position: 'relative', width: SW, height: SH, borderRadius: 50, overflow: 'hidden', background: '#fff' }}><Screens t={t} /></div>
      </div>
      {CAPS.map((c, i) => <Caption key={i} t={t} c={c} end={CAPS[i + 1]?.from ?? 99} />)}
      <Vignette strength={0.6} />
      <Img src={staticFile('bobine/logo.png')} style={{ position: 'absolute', left: 1080 / 2 - 68, top: 1756, width: 136, height: 136, borderRadius: 28, opacity: k, boxShadow: '0 10px 40px rgba(0,0,0,.6), 0 0 0 2px rgba(224,176,97,.45)' }} />
      {VO.map(([file, a, b, at], i) => (
        <Sequence key={i} from={Math.round(at * fps)} durationInFrames={Math.round((b - a) * fps)}>
          <Audio src={staticFile(file)} startFrom={Math.round(a * fps)} endAt={Math.round(b * fps)} volume={(f) => interpolate(f, [0, 2, Math.round((b - a) * fps) - 3, Math.round((b - a) * fps) - 1], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} />
        </Sequence>
      ))}
      <Audio src={staticFile('music.mp3')} volume={music} />
      {SFX.map(([at, name, vol], i) => (
        <Sequence key={`s${i}`} from={Math.round(at * fps)} durationInFrames={Math.round(3 * fps)}><Audio src={staticFile(`sfx/${name}.wav`)} volume={vol * 0.4} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
