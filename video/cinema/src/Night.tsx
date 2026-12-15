import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, rnd, win } from './lib';
import { Phone, font } from './components';

/* "2 AM" ad, vertical, 25 s.
   Hook: 2 o'clock at night, the restaurant closed hours ago, the manager still doing payroll by hand.
   One mistake → a good employee leaves → tomorrow the same night again. Then Brigenza does it alone.
   Photos are free-licence stock (public/2am/*.jpg). Times follow voice_2am.mp3 placed at V. */
export const NT_FPS = 30;
export const NT_DURATION = 25 * NT_FPS;
const V = 0.5;
const TEAL = '#0d5a55';
const TEAL2 = '#13857d';
const ORANGE = '#f3a52b';
const INK = '#f6f1ea';
const RED = '#ff4b3e';

/** A still photo with a slow camera move, covering the whole frame. */
const Photo: React.FC<{ t: number; src: string; a: number; d: number; zoom?: [number, number]; pan?: [number, number]; filter?: string; o?: number; pos?: string }> = ({
  t, src, a, d, zoom = [1.04, 1.14], pan = [0, 0], filter, o = 1, pos = 'center',
}) => {
  const k = Math.max(0, Math.min(1, (t - a) / d));
  return (
    <AbsoluteFill style={{ opacity: o, overflow: 'hidden' }}>
      <Img src={staticFile(`2am/${src}.jpg`)} style={{ width: 1080, height: 1920, objectFit: 'cover', objectPosition: pos, transform: `scale(${lerp(zoom[0], zoom[1], k)}) translateX(${lerp(pan[0], pan[1], k)}px)`, filter }} />
    </AbsoluteFill>
  );
};

const Grain: React.FC<{ f: number; o?: number }> = ({ f, o = 0.25 }) => (
  <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, mixBlendMode: 'overlay', opacity: o, pointerEvents: 'none' }}>
    <filter id={`ng${f % 5}`}><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed={f % 5 + 40} /></filter>
    <rect width="1080" height="1920" filter={`url(#ng${f % 5})`} />
  </svg>
);

const Shade: React.FC<{ top?: number; bottom?: number }> = ({ top = 0.6, bottom = 0.85 }) => (
  <AbsoluteFill style={{ background: `linear-gradient(to bottom, rgba(0,0,0,${top}), rgba(0,0,0,.05) 35%, rgba(0,0,0,.1) 55%, rgba(0,0,0,${bottom}))` }} />
);

const Vignette: React.FC = () => <AbsoluteFill style={{ background: 'radial-gradient(75% 60% at 50% 50%, transparent 45%, rgba(0,0,0,.85) 100%)' }} />;

/** Words rising out of blur one by one. */
const Rise: React.FC<{ t: number; at: number; text: string; size: number; color?: string; glow?: string; stagger?: number; weight?: number }> = ({
  t, at, text, size, color = INK, glow, stagger = 0.07, weight = 900,
}) => (
  <div style={{ direction: 'rtl', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: `0 ${size * 0.25}px`, fontFamily: font, fontWeight: weight, fontSize: size, lineHeight: 1.2, color }}>
    {text.split(' ').map((w, i) => {
      const k = p(t, at + i * stagger, 0.5, 'out4');
      return (
        <span key={i} style={{ display: 'inline-block', opacity: k, transform: `translateY(${(1 - k) * size * 0.45}px)`, filter: `blur(${(1 - k) * 12}px)`, textShadow: `0 6px 40px rgba(0,0,0,.85)${glow ? `, 0 0 ${size * 0.5}px ${glow}` : ''}` }}>{w}</span>
      );
    })}
  </div>
);

const Box: React.FC<{ top: number; o: number; children: React.ReactNode }> = ({ top, o, children }) => (
  <div style={{ position: 'absolute', left: 50, right: 50, top, opacity: o, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>{children}</div>
);

/** Digital bedside-style clock. */
const Clock: React.FC<{ txt: string; size: number; glow: number; color?: string }> = ({ txt, size, glow, color = '#ff5a4e' }) => (
  <div style={{ fontFamily: font, fontWeight: 900, fontSize: size, lineHeight: 1, direction: 'ltr', color, letterSpacing: size * 0.02, textShadow: `0 0 ${30 + glow * 50}px rgba(255,70,55,${0.5 + glow * 0.4}), 0 0 8px rgba(255,120,100,.8)` }}>{txt}</div>
);

/* ───────── 1 · the hook: 2 AM ───────── */
const Hook: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const flip = t >= 1.3;
  const pulse = flip ? Math.max(0, 1 - (t - 1.3) / 0.4) : 0;
  const blink = Math.floor(t * 2) % 2 === 0 ? 1 : 0.35;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Photo t={t} src="desk" a={0} d={2.8} zoom={[1.5, 1.38]} pos="20% 40%" filter="brightness(.35) saturate(.7) contrast(1.15) blur(6px)" />
      <Vignette />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 640, display: 'flex', justifyContent: 'center', transform: `scale(${1 + pulse * 0.08})`, opacity: p(t, 0.05, 0.25) }}>
        <Clock txt={flip ? '02:00' : `01:59`} size={250} glow={flip ? 0.6 + pulse * 0.4 : 0.3 * blink} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 920, display: 'flex', justifyContent: 'center', fontFamily: font, fontWeight: 800, fontSize: 56, color: 'rgba(255,120,105,.85)', letterSpacing: 8, opacity: p(t, 1.3, 0.3) }}>AM</div>
      <Box top={1180} o={win(t, 0.6, 2.7, 0.3, 0.2)}>
        <Rise t={t} at={0.6} text="الساعة 2 الصبح…" size={96} />
      </Box>
      <AbsoluteFill style={{ background: `rgba(255,60,40,${pulse * 0.18})`, mixBlendMode: 'screen' }} />
      <Grain f={f} o={0.3} />
    </AbsoluteFill>
  );
};

/* ───────── 2 · closed, but he's still there ───────── */
const Still: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const toDesk = p(t, 4.45, 0.35, 'inOut');
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Photo t={t} src="closed" a={2.6} d={2.2} zoom={[1.06, 1.16]} pan={[20, -20]} filter="brightness(.6) saturate(.7) contrast(1.15)" o={1 - toDesk} />
      {toDesk > 0 && <Photo t={t} src="desk" a={4.45} d={1.8} zoom={[1.2, 1.08]} filter="brightness(.75) contrast(1.12) saturate(.9)" o={toDesk} />}
      <Shade />
      <Box top={260} o={win(t, 2.75, 4.5, 0.25, 0.2)}>
        <Rise t={t} at={2.75} text="المطعم قافل" size={110} />
        <Rise t={t} at={3.35} text="من ساعتين" size={70} weight={700} color="rgba(246,241,234,.8)" />
      </Box>
      <Box top={1400} o={win(t, 4.55, 6.15, 0.2, 0.2)}>
        <Rise t={t} at={4.55} text="بس هو" size={74} weight={700} color="rgba(246,241,234,.85)" />
        <Rise t={t} at={4.95} text="لسه قاعد" size={130} />
      </Box>
      <Grain f={f} o={0.28} />
    </AbsoluteFill>
  );
};

/* ───────── 3 · payroll by hand + the mistake ───────── */
const ROWS = [
  { n: 'أحمد', v: '4,200' },
  { n: 'محمود', v: '3,850' },
  { n: 'كريم', v: '5,100' },
  { n: 'يوسف', v: '3,600' },
  { n: 'مصطفى', v: '4,450' },
];
const Paper: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const bad = p(t, 8.7, 0.25, 'back'); // the wrong line lights up
  const shake = t > 8.7 && t < 9.2 ? Math.sin(f * 7) * 10 * (1 - p(t, 8.7, 0.5)) : 0;
  const outO = 1 - p(t, 10.3, 0.3, 'inOut');
  return (
    <AbsoluteFill style={{ background: '#000', transform: `translateX(${shake}px)` }}>
      <Photo t={t} src="calc" a={6.0} d={4.6} zoom={[1.08, 1.22]} filter={`brightness(${lerp(0.62, 0.45, p(t, 8.6, 0.5))}) contrast(1.15) saturate(.85)`} />
      <Shade top={0.7} bottom={0.6} />
      {/* the hand-written sheet */}
      <div style={{ position: 'absolute', left: 110, right: 110, top: 760, padding: '40px 50px', borderRadius: 18, background: 'rgba(250,246,236,.94)', boxShadow: '0 30px 80px rgba(0,0,0,.6)', transform: `rotate(-2.5deg) scale(${lerp(0.9, 1, p(t, 6.0, 0.5, 'out4'))})`, opacity: p(t, 6.0, 0.35) * outO }}>
        <div style={{ fontFamily: font, fontWeight: 800, fontSize: 40, color: '#5a4a35', direction: 'rtl', borderBottom: '3px solid #c9bba3', paddingBottom: 10, marginBottom: 16 }}>مرتبات الشهر</div>
        {ROWS.map((r, i) => {
          const k = p(t, 6.3 + i * 0.32, 0.3, 'out');
          const isBad = i === 1;
          return (
            <div key={i} style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', direction: 'rtl', fontFamily: font, fontWeight: 700, fontSize: 50, color: '#2b2418', padding: '6px 0', opacity: k, clipPath: `inset(0 0 0 ${(1 - k) * 100}%)` }}>
              <span>{r.n}</span>
              <span style={{ direction: 'ltr', color: isBad ? lerp(0, 1, bad) > 0.5 ? RED : '#2b2418' : '#2b2418' }}>{r.v}</span>
              {isBad && bad > 0 && (
                <div style={{ position: 'absolute', left: -40, top: -6, width: 250, height: 86, border: `6px solid ${RED}`, borderRadius: '50%', transform: `rotate(-6deg) scale(${lerp(1.6, 1, bad)})`, opacity: Math.min(1, bad) }} />
              )}
            </div>
          );
        })}
      </div>
      <Box top={250} o={win(t, 6.05, 8.65, 0.2, 0.15)}>
        <Rise t={t} at={6.05} text="بيحسب المرتبات" size={92} />
        <Rise t={t} at={7.25} text="بالإيد" size={150} color={ORANGE} glow="rgba(243,165,43,.45)" />
      </Box>
      <Box top={250} o={win(t, 8.7, 10.45, 0.1, 0.2)}>
        <Rise t={t} at={8.72} text="غلطة واحدة" size={140} color={RED} glow="rgba(255,75,62,.5)" />
      </Box>
      {t > 8.7 && t < 8.95 && <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(255,0,60,.25), transparent, rgba(0,255,220,.2))', mixBlendMode: 'screen', transform: `translateX(${(rnd(f) - 0.5) * 60}px)` }} />}
      <Grain f={f} o={0.28} />
    </AbsoluteFill>
  );
};

/* ───────── 4 · a good employee leaves ───────── */
const Leave: React.FC<{ t: number; f: number }> = ({ t, f }) => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Photo t={t} src="leave" a={10.3} d={2.8} zoom={[1.04, 1.12]} pan={[0, -30]} filter="grayscale(.75) brightness(.7) contrast(1.15)" />
    <Shade top={0.4} bottom={0.9} />
    <Box top={1300} o={win(t, 10.38, 12.95, 0.25, 0.2)}>
      <Rise t={t} at={10.38} text="وموظف كويس" size={84} weight={800} />
      <Rise t={t} at={11.2} text="يزعل…" size={84} weight={800} color="rgba(246,241,234,.8)" />
      <Rise t={t} at={11.98} text="ويمشي" size={150} color={RED} glow="rgba(255,75,62,.4)" />
    </Box>
    <Grain f={f} o={0.3} />
  </AbsoluteFill>
);

/* ───────── 5 · and tomorrow? the same night ───────── */
const Loop: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const spin = p(t, 13.3, 1.2, 'inOut');
  const mins = Math.round(lerp(24 * 60 + 120, 120, spin)) % (24 * 60); // rewind a full day back to 02:00
  const clock = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Photo t={t} src="desk" a={12.9} d={3.4} zoom={[1.1, 1.2]} filter="brightness(.4) contrast(1.15) saturate(.6) blur(3px)" />
      <Vignette />
      <Box top={330} o={win(t, 12.94, 16.25, 0.15, 0.2)}>
        <Rise t={t} at={12.94} text="وبكرة؟" size={190} />
      </Box>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 820, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, opacity: win(t, 13.2, 16.25, 0.2, 0.2) }}>
        <div style={{ fontSize: 120, color: 'rgba(255,120,105,.9)', transform: `rotate(${-spin * 720}deg)`, fontFamily: font, fontWeight: 900, lineHeight: 1 }}>↻</div>
        <Clock txt={clock} size={180} glow={spin >= 1 ? 0.8 : 0.3} />
      </div>
      <Box top={1330} o={win(t, 14.55, 16.25, 0.2, 0.2)}>
        <Rise t={t} at={14.55} text="نفس الليلة" size={110} />
        <Rise t={t} at={15.2} text="من الأول" size={84} weight={800} color="rgba(255,120,105,.95)" />
      </Box>
      <Grain f={f} o={0.3} />
    </AbsoluteFill>
  );
};

/* ───────── 6 · Brigenza does it alone ───────── */
const Wordmark: React.FC<{ w: number; style?: React.CSSProperties }> = ({ w, style }) => (
  <Img src={staticFile('brigenza-logo-white.png')} style={{ width: w, height: (w * 295) / 1266, ...style }} />
);

const Fix: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const boom = Math.max(0, 1 - Math.abs(t - 16.3) / 0.25);
  const ph = p(t, 16.6, 0.9, 'out4');
  const chips = [
    { at: 17.4, txt: '✓ الحضور' },
    { at: 17.85, txt: '✓ المرتبات' },
    { at: 18.55, txt: 'لوحدهم' },
  ];
  const sleep = p(t, 19.1, 0.5, 'out4');
  return (
    <AbsoluteFill style={{ background: `radial-gradient(90% 60% at 50% 45%, ${TEAL2} 0%, ${TEAL} 45%, #031d1b 100%)` }}>
      <div style={{ position: 'absolute', left: (1080 - 1920) / 2, top: (1920 - 1080) / 2 + 120, width: 1920, height: 1080, opacity: ph, transform: `translateY(${(1 - ph) * 300}px) scale(${lerp(1.0, 1.12, p(t, 16.6, 4, 'inOut'))})` }}>
        <Phone t={t} screens={[{ src: 'bz_p_pay', at: 16.4 }, { src: 'bz_p_home', at: 18.9 }]} ry={Math.sin(t * 0.8) * 6} rx={4} scale={1.3} glow="rgba(243,165,43,.3)" />
      </div>
      <AbsoluteFill style={{ background: '#fff', opacity: boom * 0.85 }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
        <Wordmark w={520} style={{ opacity: p(t, 16.3, 0.4), transform: `scale(${lerp(1.25, 1, p(t, 16.3, 0.7, 'out4'))})`, filter: 'drop-shadow(0 10px 40px rgba(0,0,0,.6))' }} />
        <div style={{ opacity: 1 - sleep }}>
          <Rise t={t} at={17.0} text="بيحسب الحضور والمرتبات" size={60} weight={800} />
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 120, display: 'flex', justifyContent: 'center', gap: 16, direction: 'rtl', opacity: 1 - sleep }}>
        {chips.map((c, i) => {
          const k = p(t, c.at, 0.4, 'back');
          const last = i === chips.length - 1;
          return (
            <div key={i} style={{ opacity: k, transform: `translateY(${(1 - k) * 50}px) scale(${lerp(0.7, 1, k)})${last ? ' rotate(-3deg)' : ''}`, padding: '14px 30px', borderRadius: last ? 22 : 999, background: last ? ORANGE : 'rgba(3,29,27,.88)', border: last ? 'none' : `2px solid ${ORANGE}`, fontFamily: font, fontWeight: 900, fontSize: 46, color: last ? '#14110b' : '#fff', boxShadow: '0 16px 40px rgba(0,0,0,.45)' }}>{c.txt}</div>
          );
        })}
      </div>
      {/* and you go home to sleep */}
      {sleep > 0 && (
        <div style={{ position: 'absolute', left: 40, right: 40, bottom: 110, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, opacity: win(t, 19.1, 20.75, 0.3, 0.2) }}>
          <Rise t={t} at={19.1} text="وإنت؟" size={70} weight={800} color="rgba(255,255,255,.85)" />
          <Rise t={t} at={19.6} text="تروّح تنام" size={130} color={ORANGE} glow="rgba(243,165,43,.4)" />
        </div>
      )}
      <Grain f={f} o={0.16} />
    </AbsoluteFill>
  );
};

/* ───────── 7 · end card ───────── */
const End: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const a = 20.6;
  const k = p(t, a, 0.8, 'back');
  const glow = 0.5 + 0.5 * Math.sin(t * 3);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(80% 55% at 50% 42%, ${TEAL2} 0%, ${TEAL} 50%, #021715 100%)`, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 40, marginTop: -120 }}>
        <Img src={staticFile('brigenza-512.png')} style={{ width: 280, height: 280, borderRadius: 60, boxShadow: `0 30px 90px rgba(0,0,0,.55), 0 0 ${60 + glow * 40}px rgba(243,165,43,.35)`, transform: `scale(${lerp(0.4, 1, k)}) rotate(${(1 - k) * -12}deg)`, opacity: Math.min(1, k * 1.4) }} />
        <Wordmark w={540} style={{ opacity: p(t, a + 0.25, 0.5), transform: `translateY(${(1 - p(t, a + 0.25, 0.6)) * 40}px)` }} />
        <div style={{ opacity: p(t, a + 0.5, 0.4), transform: `scale(${lerp(0.8, 1, p(t, a + 0.5, 0.5, 'back'))})`, padding: '22px 54px', borderRadius: 999, background: ORANGE, fontFamily: font, fontWeight: 900, fontSize: 66, color: '#14110b', direction: 'rtl', boxShadow: '0 20px 50px rgba(243,165,43,.35)' }}>جربه 14 يوم ببلاش</div>
        <div style={{ opacity: p(t, a + 1.0, 0.4), fontFamily: font, fontWeight: 700, fontSize: 40, color: 'rgba(255,255,255,.8)', direction: 'rtl' }}>من غير فيزا · جهّز مطعمك في دقايق</div>
      </div>
      <div style={{ position: 'absolute', bottom: 170, opacity: p(t, a + 1.4, 0.5), fontFamily: font, fontWeight: 800, fontSize: 50, color: '#fff', letterSpacing: 1 }}>brigenza.web.app</div>
      <Grain f={f} o={0.14} />
    </AbsoluteFill>
  );
};

/* ───────── assembly ───────── */
const S = (t: number) => Math.round(t * NT_FPS);
const sfx = (name: string, at: number, vol: number, dur = 3) => (
  <Sequence from={S(at)} durationInFrames={S(dur)} key={name + at}>
    <Audio src={staticFile(`sfx/${name}`)} volume={vol} />
  </Sequence>
);
const MUSIC_SKIP = 3.3; // music_bz2 drops at 19.6 s → lands on the Brigenza reveal (16.3 s)

export const Night: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / NT_FPS;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {t < 2.75 && <Hook t={t} f={f} />}
      {t >= 2.6 && t < 6.05 && <AbsoluteFill style={{ opacity: p(t, 2.6, 0.2) }}><Still t={t} f={f} /></AbsoluteFill>}
      {t >= 6.0 && t < 10.45 && <Paper t={t} f={f} />}
      {t >= 10.3 && t < 13.0 && <AbsoluteFill style={{ opacity: p(t, 10.3, 0.2) }}><Leave t={t} f={f} /></AbsoluteFill>}
      {t >= 12.9 && t < 16.35 && <AbsoluteFill style={{ opacity: p(t, 12.9, 0.15) }}><Loop t={t} f={f} /></AbsoluteFill>}
      {t >= 16.25 && t < 20.8 && <Fix t={t} f={f} />}
      {t >= 20.55 && <AbsoluteFill style={{ opacity: p(t, 20.55, 0.3) }}><End t={t} f={f} /></AbsoluteFill>}

      <Sequence from={S(V)}><Audio src={staticFile('voice_2am.mp3')} volume={1} /></Sequence>
      <Audio
        src={staticFile('music_bz2.mp3')}
        trimBefore={S(MUSIC_SKIP)}
        volume={(fr) => { const tt = fr / NT_FPS; return tt < 16.2 ? 0.22 * Math.min(1, fr / 20) : tt < 20.6 ? 0.34 : 0.5 * (1 - Math.max(0, (tt - 24.0) / 1.0)); }}
      />
      {[0.1, 1.1].map((a) => sfx('tick.wav', a, 0.8, 0.3))}
      {sfx('hit.wav', 1.3, 0.6)}
      {sfx('whoosh.wav', 2.55, 0.3)}
      {sfx('whoosh.wav', 4.4, 0.3)}
      <Sequence from={S(6.0)} durationInFrames={S(2.7)}><Audio src={staticFile('sfx/papers.mp3')} volume={(fr) => 0.25 * Math.min(1, fr / 10) * (1 - Math.max(0, (fr / 30 - 2.2) / 0.5))} /></Sequence>
      {ROWS.map((_, i) => sfx('tick.wav', 6.3 + i * 0.32, 0.45, 0.3))}
      {sfx('glitch.wav', 8.7, 0.7)}
      {sfx('boom.wav', 8.72, 0.45)}
      {sfx('whoosh.wav', 10.25, 0.3)}
      {sfx('hit.wav', 12.0, 0.5)}
      {sfx('riser.wav', 13.3, 0.3, 3.0)}
      {sfx('boom.wav', 16.25, 0.7)}
      {[17.4, 17.85, 18.55].map((a) => sfx('pop.wav', a, 0.45, 0.5))}
      {sfx('ding.wav', 19.6, 0.4)}
      {sfx('shimmer.wav', 20.6, 0.45)}
    </AbsoluteFill>
  );
};
