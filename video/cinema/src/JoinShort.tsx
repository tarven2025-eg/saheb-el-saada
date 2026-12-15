import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, lerp, p, win } from './lib';
import { Backdrop, Particles, Vignette, font } from './components';
import { AccountPick, BX, Browser, GREEN, HomeScreen, PAD, PX, Ring, SH, SW, Screen, Shot, StatusBar, TEAL, type Box } from './JoinTutorial';

/* Short staff signup video (~27 s). Staff get the link in the restaurant's group chat, so it starts from tapping it. */
export const JS_FPS = 30;
const SEGS: [number, number, number][] = [
  [0, 1.85, 0.6],
  [1.85, 9.1, 3.0],
  [9.1, 11.52, 11.3],
  [11.52, 18.76, 14.3],
  [18.76, 22.13, 22.3],
];
export const JS_DURATION = Math.round(27.6 * JS_FPS);
const vt = (x: number) => {
  const s = [...SEGS].reverse().find(([a]) => x >= a) ?? SEGS[0];
  return s[2] + (x - s[0]);
};
const PY2 = 560;
const LINK: Box = { x: 70, y: 262, width: 300, height: 26 };

/** A generic group chat with the manager's message and the link (not any app's exact look). */
const Chat: React.FC = () => (
  <div style={{ position: 'absolute', inset: 0, background: '#ece5dd', fontFamily: font, direction: 'rtl' }}>
    <StatusBar />
    <div style={{ height: 58, background: GREEN, color: '#fff', display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px' }}>
      <div style={{ width: 38, height: 38, borderRadius: 99, background: 'rgba(255,255,255,.25)', display: 'grid', placeItems: 'center', fontSize: 18 }}>👥</div>
      <div><div style={{ fontSize: 16, fontWeight: 800 }}>فريق صاحب السعادة</div><div style={{ fontSize: 11, opacity: 0.8 }}>المدير، أحمد، سارة، محمد…</div></div>
    </div>
    <div style={{ position: 'absolute', right: 12, top: 110, width: 250, borderRadius: 12, background: '#fff', padding: '8px 12px', fontSize: 14, color: '#222', boxShadow: '0 1px 1px rgba(0,0,0,.1)' }}>
      <div style={{ fontSize: 12, fontWeight: 800, color: TEAL }}>المدير</div>
      صباح الخير يا شباب 👋 كله يسجّل النهارده
    </div>
    <div style={{ position: 'absolute', left: 30, right: 12, top: 186, borderRadius: 12, background: '#fff', padding: '8px 12px', fontSize: 14, color: '#222', boxShadow: '0 1px 1px rgba(0,0,0,.1)' }}>
      <div style={{ fontSize: 12, fontWeight: 800, color: TEAL }}>المدير</div>
      ادخلوا من اللينك ده وسجّلوا بكودكم 👇
      <div style={{ marginTop: 8, color: '#1a73e8', textDecoration: 'underline', direction: 'ltr', textAlign: 'left', fontSize: 15 }}>https://saheb-el-saada.web.app</div>
      <div style={{ fontSize: 10, color: '#999', textAlign: 'left', marginTop: 2 }}>10:31</div>
    </div>
  </div>
);

const Screens: React.FC<{ t: number }> = ({ t }) => {
  const seq: [string, number][] = [
    ['chat', 0], ['browser', 2.5], ['home1', 10.3], ['signin', 12.25], ['who', 14.3], ['code-empty', 15.75], ['code-filled', 16.3],
    ['step2-filled', 17.2], ['step2-bottom', 20.15], ['after', 21.35], ['home2', 23.2], ['home', 24.45],
  ];
  const o = (name: string) => {
    const i = seq.findIndex(([n]) => n === name);
    const a = seq[i][1], b = seq[i + 1]?.[1];
    return Math.min(i === 0 ? 1 : p(t, a, 0.3, 'inOut'), b != null ? 1 - p(t, b, 0.3, 'inOut') : 1);
  };
  const L = (name: string, el: React.ReactNode) => (o(name) > 0 ? <div style={{ position: 'absolute', inset: 0, opacity: o(name) }}>{el}</div> : null);
  return (
    <Screen>
      {L('chat', <Chat />)}
      {L('browser', <Browser t={t} typeAt={-10} menuAt={vt(4.7)} dialogAt={9.1} />)}
      {L('home1', <HomeScreen t={t} popAt={10.55} />)}
      <Shot src="signin" o={o('signin')} />
      <Shot src="who" o={o('who')} />
      <Shot src="code-empty" o={o('code-empty')} />
      <Shot src="code-filled" o={o('code-filled')} />
      <Shot src="step2-filled" o={o('step2-filled')} />
      <Shot src="step2-bottom" o={o('step2-bottom')} />
      <Shot src="after" o={o('after')} />
      {L('home2', <HomeScreen t={t} popAt={-10} />)}
      <Shot src="home" o={o('home')} />
      {L('signin', <AccountPick t={t} at={13.45} />)}

      <Ring t={t} b={LINK} at={0.7} until={2.45} tap={1.85} r={8} />
      <Ring t={t} b={BX.dots} at={vt(4.0)} until={vt(4.8)} tap={vt(4.55)} r={20} />
      <Ring t={t} b={BX.addHome} at={vt(5.3)} until={8.95} tap={8.6} r={8} />
      <Ring t={t} b={BX.install} at={9.3} until={10.2} tap={9.8} r={24} />
      <Ring t={t} b={BX.icon} at={11.3} until={12.2} tap={11.85} r={18} />
      <Ring t={t} b={BX.google} at={12.45} until={13.4} tap={13.05} />
      <Ring t={t} b={BX.pickAcc} at={13.6} until={14.25} tap={13.95} />
      <Ring t={t} b={BX.staff} at={14.4} until={15.7} tap={15.35} r={14} />
      <Ring t={t} b={BX.next} at={16.4} until={17.15} tap={16.9} />
      <Ring t={t} b={BX.ecode} at={vt(14.88)} until={vt(15.43)} r={10} />
      <Ring t={t} b={BX.name} at={vt(15.44)} until={vt(16.07)} r={10} />
      <Ring t={t} b={BX.phone} at={vt(16.08)} until={vt(16.87)} r={10} />
      <Ring t={t} b={BX.shift} at={vt(16.88)} until={20.1} tap={19.75} r={12} />
      <Ring t={t} b={BX.enter} at={20.35} until={21.3} tap={20.95} />
      <Ring t={t} b={BX.icon} at={23.5} until={24.4} tap={24.0} r={18} />
    </Screen>
  );
};

const PhoneFrame: React.FC<{ t: number }> = ({ t }) => {
  const k = p(t, 0, 0.6, 'out4');
  return (
    <div style={{ position: 'absolute', left: PX, top: PY2, width: SW + PAD * 2, height: SH + PAD * 2, borderRadius: 64, padding: PAD, background: 'linear-gradient(150deg,#3a3d42,#0e0f11 40%,#1d1f22)', boxShadow: '0 50px 120px rgba(0,0,0,.7), inset 0 0 0 2px rgba(255,255,255,.08)', opacity: k, transform: `translateY(${(1 - k) * 120}px)` }}>
      <div style={{ position: 'absolute', inset: -160, background: 'radial-gradient(closest-side, rgba(47,168,154,.28), transparent)', zIndex: -1 }} />
      <div style={{ position: 'relative', width: SW, height: SH, borderRadius: 50, overflow: 'hidden', background: '#fff' }}>
        <Screens t={t} />
      </div>
    </div>
  );
};

type Cap = { n?: number; title: string; sub?: string; big?: string; from: number; star?: boolean };
const CAPS: Cap[] = [
  { n: 1, title: 'افتح اللينك من جروب المطعم', from: 0.3 },
  { n: 2, title: 'ثبّت الموقع على موبايلك', sub: 'دوس ⋮ ← «تثبيت التطبيق»\nأو «إضافة إلى الشاشة الرئيسية»', from: 3.0, star: true },
  { n: 3, title: 'افتح الأيقونة', sub: 'وادخل بحساب Google', from: 11.1 },
  { n: 4, title: 'اختار «أنا موظف في مطعم»', from: 14.25 },
  { n: 5, title: 'اكتب كود المطعم', big: 'SAADA2026', from: 15.75 },
  { n: 6, title: 'كودك • اسمك • رقمك • الشيفت', sub: 'ودوس «ادخل»', from: 17.15 },
  { title: 'خلاص! إنت جوه حسابك ✓', from: 21.35 },
  { title: 'ده أول مرة بس ✓', sub: 'بعد كده افتح الأيقونة\nهتدخل على حسابك علطول', from: 22.2 },
];

const Caption: React.FC<{ t: number; c: Cap; end: number }> = ({ t, c, end }) => {
  const o = win(t, c.from - 0.1, end, 0.25, 0.25);
  if (o <= 0) return null;
  const k = p(t, c.from - 0.1, 0.45, 'out4');
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top: 40, height: 500, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, direction: 'rtl', fontFamily: font, opacity: o, transform: `translateY(${(1 - k) * 26}px)` }}>
      {c.n != null && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 70, height: 70, borderRadius: 99, background: c.star ? '#f5a623' : TEAL, color: '#fff', fontSize: 42, fontWeight: 900, display: 'grid', placeItems: 'center', boxShadow: `0 0 30px ${c.star ? 'rgba(245,166,35,.6)' : 'rgba(47,168,154,.6)'}` }}>{c.n}</div>
          {c.star && <div style={{ padding: '6px 20px', borderRadius: 99, background: 'rgba(245,166,35,.16)', border: '2px solid #f5a62399', color: '#f5c46a', fontSize: 32, fontWeight: 900 }}>أهم خطوة ⭐</div>}
        </div>
      )}
      <div style={{ fontSize: c.title.length > 22 ? 62 : 72, fontWeight: 900, color: C.ink, textAlign: 'center', lineHeight: 1.2 }}>{c.title}</div>
      {c.sub && <div style={{ fontSize: 42, fontWeight: 800, color: C.gold, textAlign: 'center', lineHeight: 1.4, whiteSpace: 'pre-line' }}>{c.sub}</div>}
      {c.big && <div style={{ padding: '12px 44px', borderRadius: 26, background: '#fff', color: GREEN, fontSize: 80, fontWeight: 900, direction: 'ltr', letterSpacing: 6, boxShadow: '0 0 40px rgba(233,194,122,.5)', transform: `scale(${lerp(0.85, 1, p(t, c.from + 0.15, 0.45, 'back'))})` }}>{c.big}</div>}
    </div>
  );
};

const SFX: [number, string, number][] = [
  [1.85, 'pop', 0.7], [vt(4.55), 'pop', 0.7], [8.6, 'pop', 0.7], [9.8, 'pop', 0.7], [10.55, 'ding', 0.6], [11.85, 'pop', 0.7], [13.05, 'pop', 0.7],
  [13.95, 'pop', 0.7], [15.35, 'pop', 0.7], [16.9, 'pop', 0.7], [19.75, 'pop', 0.7], [20.95, 'pop', 0.7], [21.4, 'ding', 0.8], [24.0, 'pop', 0.7],
];

export const JoinShort: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const music = (f: number) => 0.07 * interpolate(f, [0, 20], [0, 1], { extrapolateRight: 'clamp' }) * interpolate(f, [JS_DURATION - 45, JS_DURATION - 1], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Backdrop t={t} tint="rgba(15,107,99,.6)" tint2="rgba(233,194,122,.3)" energy={0.5} />
      <Particles t={t} color={C.gold} opacity={0.35} />
      <PhoneFrame t={t} />
      {CAPS.map((c, i) => <Caption key={i} t={t} c={c} end={CAPS[i + 1]?.from ?? 99} />)}
      <Vignette strength={0.7} />
      {SEGS.map(([a, b, at], i) => (
        <Sequence key={i} from={Math.round(at * fps)} durationInFrames={Math.round((b - a) * fps) + 2}>
          <Audio src={staticFile('voice_join_short.mp3')} startFrom={Math.round(a * fps)} endAt={Math.round(b * fps)} />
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

