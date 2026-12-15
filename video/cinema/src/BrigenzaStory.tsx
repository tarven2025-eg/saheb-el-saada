import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, rnd, win } from './lib';
import { Phone, font } from './components';

/* Brigenza story ad, vertical, 32 s.
   Hook: a real, dated story (December 1948: two brothers closed their restaurant for three months and
   came back with one thing: a system). Then the viewer's own pain, then Brigenza as that system.
   3D shots are rendered in Blender (video/blender/shots.py) → public/bz3d/<shot>/NNNN.jpg.
   Times follow the voiceover (voice_bz2.mp3, sped ×1.07) placed at V. */
export const BS_FPS = 30;
export const BS_DURATION = 32 * BS_FPS;
const V = 0.3;
const TEAL = '#0d5a55';
const TEAL2 = '#13857d';
const ORANGE = '#f3a52b';
const INK = '#f6f1ea';
const RED = '#ff5a4e';
const amiri = "'Amiri', serif";

const FRAMES = { A: 135, B: 135, C: 120, D: 150, E: 150 } as const;
type ShotId = keyof typeof FRAMES;

/** One Blender shot, played from `start` at `rate`, scaled to cover 1080×1920. */
const Shot: React.FC<{ t: number; id: ShotId; start: number; rate?: number; filter?: string; zoom?: [number, number]; o?: number }> = ({
  t, id, start, rate = 1, filter, zoom = [1, 1.04], o = 1,
}) => {
  const n = FRAMES[id];
  const dur = n / 30 / rate;
  const i = Math.max(1, Math.min(n, Math.floor((t - start) * 30 * rate) + 1));
  const z = lerp(zoom[0], zoom[1], Math.max(0, Math.min(1, (t - start) / dur)));
  return (
    <AbsoluteFill style={{ opacity: o, overflow: 'hidden' }}>
      <Img src={staticFile(`bz3d/${id}/${String(i).padStart(4, '0')}.jpg`)} style={{ width: 1080, height: 1920, transform: `scale(${z})`, filter }} />
    </AbsoluteFill>
  );
};

/* ───────── film look for the 1948 part ───────── */
const OldFilm: React.FC<{ f: number; amount: number }> = ({ f, amount }) => {
  if (amount <= 0) return null;
  const scratches = [0, 1, 2].map((k) => ({ x: rnd(Math.floor(f / 3) * 7 + k) * 1080, on: rnd(f * 3 + k) > 0.55 }));
  const specks = [0, 1, 2, 3, 4, 5].map((k) => ({ x: rnd(f * 11 + k) * 1080, y: rnd(f * 13 + k) * 1920, r: 2 + rnd(f + k) * 5 }));
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', opacity: amount }}>
      <AbsoluteFill style={{ background: `rgba(30,18,6,${0.06 + rnd(f) * 0.08})` }} />
      {scratches.map((s, k) => s.on && <div key={k} style={{ position: 'absolute', left: s.x, top: 0, width: 2, height: 1920, background: 'rgba(255,240,210,.18)' }} />)}
      {specks.map((s, k) => <div key={k} style={{ position: 'absolute', left: s.x, top: s.y, width: s.r, height: s.r, borderRadius: 9, background: 'rgba(20,12,4,.7)' }} />)}
      <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, mixBlendMode: 'overlay', opacity: 0.55 }}>
        <filter id={`fg${f % 6}`}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={f % 6} /></filter>
        <rect width="1080" height="1920" filter={`url(#fg${f % 6})`} />
      </svg>
      <AbsoluteFill style={{ background: 'radial-gradient(70% 60% at 50% 50%, transparent 40%, rgba(10,6,2,.85) 100%)' }} />
    </AbsoluteFill>
  );
};

const Grain: React.FC<{ f: number; o?: number }> = ({ f, o = 0.25 }) => (
  <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, mixBlendMode: 'overlay', opacity: o, pointerEvents: 'none' }}>
    <filter id={`gr${f % 5}`}><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed={f % 5 + 20} /></filter>
    <rect width="1080" height="1920" filter={`url(#gr${f % 5})`} />
  </svg>
);

/* ───────── typography ───────── */
const T: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ fontFamily: font, fontWeight: 900, color: INK, direction: 'rtl', textAlign: 'center', textShadow: '0 6px 40px rgba(0,0,0,.75)', ...style }}>{children}</div>
);

/** Words rising out of blur one by one. */
const Rise: React.FC<{ t: number; at: number; text: string; size: number; color?: string; fam?: string; glow?: string; stagger?: number; weight?: number }> = ({
  t, at, text, size, color = INK, fam = font, glow, stagger = 0.08, weight = 900,
}) => (
  <div style={{ direction: 'rtl', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: `0 ${size * 0.25}px`, fontFamily: fam, fontWeight: weight, fontSize: size, lineHeight: 1.2, color }}>
    {text.split(' ').map((w, i) => {
      const k = p(t, at + i * stagger, 0.6, 'out4');
      return (
        <span key={i} style={{ display: 'inline-block', opacity: k, transform: `translateY(${(1 - k) * size * 0.5}px)`, filter: `blur(${(1 - k) * 12}px)`, textShadow: `0 6px 40px rgba(0,0,0,.8)${glow ? `, 0 0 ${size * 0.5}px ${glow}` : ''}` }}>{w}</span>
      );
    })}
  </div>
);

const Box: React.FC<{ top: number; o: number; children: React.ReactNode }> = ({ top, o, children }) => (
  <div style={{ position: 'absolute', left: 60, right: 60, top, opacity: o, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>{children}</div>
);

/* ───────── 1 · 1948 ───────── */
const Part1948: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const sepia = 'sepia(.9) saturate(.75) contrast(1.18) brightness(.95)';
  const weave = `translate(${Math.sin(f * 1.7) * 2}px, ${Math.cos(f * 2.3) * 3}px)`;
  const flick = 0.92 + rnd(f * 5) * 0.12;
  const digits = '1948';
  const dateO = win(t, 0.3, 4.1, 0.4, 0.5);
  const toBlack = 1 - p(t, 11.0, 0.9, 'in');
  return (
    <AbsoluteFill style={{ background: '#000', filter: `brightness(${flick})` }}>
      <AbsoluteFill style={{ transform: weave, opacity: toBlack }}>
        {t < 5.6 && <Shot t={t} id="A" start={0} rate={0.87} filter={sepia} zoom={[1.06, 1.0]} />}
        {t >= 4.9 && t < 12.3 && <Shot t={t} id="B" start={5.0} rate={0.72} filter={sepia} zoom={[1.0, 1.08]} o={p(t, 4.9, 0.7, 'inOut')} />}
      </AbsoluteFill>
      <OldFilm f={f} amount={1} />
      {/* date */}
      <Box top={300} o={dateO}>
        <Rise t={t} at={V + 0.05} text="ديسمبر" size={120} fam={amiri} weight={700} color="#f1dfbf" />
        <div style={{ display: 'flex', gap: 10, direction: 'ltr', fontFamily: amiri, fontWeight: 700, fontSize: 250, color: '#f7e7c8', textShadow: '0 8px 50px rgba(0,0,0,.9)', lineHeight: 1 }}>
          {digits.split('').map((d, i) => {
            const k = p(t, V + 1.0 + i * 0.5, 0.18, 'out');
            return <span key={i} style={{ opacity: k, transform: `translateY(${(1 - k) * -40}px) scale(${lerp(1.5, 1, k)})` }}>{d}</span>;
          })}
        </div>
        <div style={{ height: 4, width: 420 * p(t, 3.2, 0.6, 'inOut'), background: '#f1dfbf', opacity: 0.7 }} />
      </Box>
      {/* the closure */}
      <Box top={1250} o={win(t, 4.0, 9.3, 0.3, 0.4)}>
        <Rise t={t} at={4.1} text="أخوين قفلوا مطعمهم" size={82} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 26, direction: 'rtl', opacity: p(t, 6.0, 0.4) }}>
          <div style={{ position: 'relative', width: 170, height: 190, background: '#f1e6cf', borderRadius: 14, boxShadow: '0 20px 50px rgba(0,0,0,.6)', overflow: 'hidden' }}>
            <div style={{ height: 50, background: '#8c1d14' }} />
            {[1, 2, 3].map((m) => {
              const on = p(t, 6.0 + (m - 1) * 0.36, 0.2, 'out');
              return <div key={m} style={{ position: 'absolute', inset: '50px 0 0 0', display: 'grid', placeItems: 'center', fontFamily: amiri, fontWeight: 700, fontSize: 110, color: '#2a1a0c', opacity: m === 3 ? on : on * (1 - p(t, 6.0 + m * 0.36, 0.15)), transform: `rotateX(${(1 - on) * 80}deg)` }}>{m}</div>;
            })}
          </div>
          <T style={{ fontSize: 120, color: '#f7e7c8' }}>شهور</T>
        </div>
        <div style={{ opacity: p(t, 7.9, 0.4), fontFamily: font, fontWeight: 700, fontSize: 52, color: 'rgba(247,231,200,.8)', direction: 'rtl' }}>…والناس كلها استغربت</div>
      </Box>
      {/* the turn */}
      <Box top={820} o={win(t, 9.3, 12.35, 0.4, 0.25)}>
        <Rise t={t} at={9.35} text="ولما فتحوا تاني…" size={70} color="rgba(247,231,200,.85)" weight={700} />
        <Rise t={t} at={10.75} text="رجعوا بحاجة واحدة بس" size={90} />
      </Box>
    </AbsoluteFill>
  );
};

/* ───────── 2 · the system ───────── */
const PartSystem: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const grade = `sepia(${lerp(0.85, 0.35, p(t, 12.7, 2.5))}) saturate(${lerp(0.8, 1.05, p(t, 12.7, 2.5))}) contrast(1.12)`;
  const flash = Math.max(0, 1 - Math.abs(t - 12.62) / 0.18);
  const big = p(t, 12.5, 0.5, 'back');
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Shot t={t} id="C" start={12.2} rate={1} filter={grade} zoom={[1.0, 1.06]} />
      <OldFilm f={f} amount={lerp(1, 0.35, p(t, 12.7, 2))} />
      <AbsoluteFill style={{ background: 'linear-gradient(to bottom, rgba(10,6,2,.55), rgba(10,6,2,.1) 40%, rgba(10,6,2,.15) 60%, rgba(10,6,2,.7))' }} />
      <AbsoluteFill style={{ background: '#fff4dc', opacity: flash * 0.75, mixBlendMode: 'screen' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 560, display: 'flex', justifyContent: 'center', opacity: win(t, 12.5, 15.5, 0.05, 0.3) }}>
        <T style={{ fontSize: 300, lineHeight: 1, color: '#fff6e3', transform: `scale(${lerp(1.6, 1, big)})`, opacity: big, textShadow: `0 0 70px rgba(255,190,100,.8), 0 0 18px rgba(60,30,5,.9), 0 10px 60px rgba(0,0,0,.9)` }}>نظام</T>
      </div>
      <Box top={1300} o={win(t, 13.45, 15.55, 0.3, 0.25)}>
        <Rise t={t} at={13.5} text="النظام ده هو اللي بنى" size={68} weight={700} color="rgba(255,246,227,.9)" />
        <Rise t={t} at={14.7} text="ماكدونالدز" size={130} color="#fff6e3" />
      </Box>
    </AbsoluteFill>
  );
};

/* ───────── 3 · your restaurant today ───────── */
const Pain: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const g = t < 15.75 ? 1 : 0;
  const shake = t < 15.9 ? Math.sin(f * 9) * 14 * (1 - p(t, 15.5, 0.4)) : 0;
  const items = [
    { at: 17.8, txt: 'ويتر مش حافظ المنيو' },
    { at: 19.1, txt: 'حضور على ورق' },
    { at: 20.0, txt: 'مرتبات بتتحسب بالإيد' },
  ];
  return (
    <AbsoluteFill style={{ background: '#000', transform: `translateX(${shake}px)` }}>
      <Shot t={t} id="D" start={15.5} rate={0.79} filter="contrast(1.12) saturate(1.1)" zoom={[1.08, 1.0]} />
      <AbsoluteFill style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,.55), transparent 30%, transparent 55%, rgba(0,0,0,.8))' }} />
      {g > 0 && <AbsoluteFill style={{ background: `linear-gradient(90deg, rgba(255,0,60,.25), transparent, rgba(0,255,220,.2))`, mixBlendMode: 'screen', transform: `translateX(${(rnd(f) - 0.5) * 60}px)` }} />}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 640, display: 'flex', justifyContent: 'center', opacity: win(t, 15.6, 16.45, 0.08, 0.25) }}>
        <T style={{ fontSize: 260, color: '#fff', transform: `scale(${lerp(1.4, 1, p(t, 15.6, 0.35, 'out4'))})` }}>وإنت؟</T>
      </div>
      <Box top={250} o={win(t, 16.3, 21.6, 0.3, 0.3)}>
        <Rise t={t} at={16.3} text="مطعمك لسه ماشي" size={76} weight={800} />
        <Rise t={t} at={16.85} text="بالبركة؟" size={150} color={ORANGE} glow="rgba(243,165,43,.45)" />
      </Box>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 1220, display: 'flex', flexDirection: 'column', gap: 26, opacity: 1 - p(t, 21.4, 0.3) }}>
        {items.map((it, i) => {
          const k = p(t, it.at, 0.45, 'back');
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 26, direction: 'rtl', padding: '26px 36px', borderRadius: 30, background: 'rgba(12,12,14,.72)', border: '2px solid rgba(255,90,78,.45)', boxShadow: '0 20px 60px rgba(0,0,0,.5)', opacity: k, transform: `translateX(${(1 - k) * 160}px)` }}>
              <div style={{ width: 70, height: 70, flex: 'none', borderRadius: 99, background: RED, display: 'grid', placeItems: 'center', fontFamily: font, fontWeight: 900, fontSize: 46, color: '#fff' }}>✕</div>
              <div style={{ fontFamily: font, fontWeight: 800, fontSize: 60, color: INK }}>{it.txt}</div>
            </div>
          );
        })}
      </div>
      <Grain f={f} o={0.3} />
    </AbsoluteFill>
  );
};

/* ───────── 4 · Brigenza ───────── */
const Wordmark: React.FC<{ w: number; style?: React.CSSProperties }> = ({ w, style }) => (
  <Img src={staticFile('brigenza-logo-white.png')} style={{ width: w, height: (w * 295) / 1266, ...style }} />
);

const Solution: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const boom = Math.max(0, 1 - Math.abs(t - 21.8) / 0.25);
  const eOut = 1 - p(t, 24.75, 0.4, 'inOut');
  const montage = p(t, 24.7, 0.5, 'inOut');
  const chips = [
    { at: 24.25, txt: 'تدريب يومي' },
    { at: 24.9, txt: 'حضور' },
    { at: 25.36, txt: 'مرتبات' },
    { at: 26.06, txt: 'تقييم KPI' },
  ];
  const done = p(t, 27.44, 0.45, 'back');
  return (
    <AbsoluteFill style={{ background: `radial-gradient(90% 60% at 50% 45%, ${TEAL2} 0%, ${TEAL} 45%, #031d1b 100%)` }}>
      {/* the phone in 3D */}
      <AbsoluteFill style={{ opacity: eOut }}>
        <Shot t={t} id="E" start={21.75} rate={1.4} filter="contrast(1.06) saturate(1.1)" zoom={[1.0, 1.05]} />
      </AbsoluteFill>
      {/* the real screens */}
      {montage > 0 && (
        <AbsoluteFill style={{ opacity: montage }}>
          <div style={{ position: 'absolute', left: (1080 - 1920) / 2, top: (1920 - 1080) / 2 + 10, width: 1920, height: 1080, transform: `scale(${lerp(1.4, 1.12, p(t, 24.7, 1.2, 'out'))})` }}>
            <Phone
              t={t}
              screens={[{ src: 'bz_p_daily', at: 24.6 }, { src: 'bz_p_pay', at: 25.4 }, { src: 'bz_p_gm', at: 26.1 }, { src: 'bz_p_home', at: 27.0 }]}
              ry={Math.sin(t * 0.8) * 6}
              rx={4}
              glow="rgba(243,165,43,.28)"
            />
          </div>
        </AbsoluteFill>
      )}
      <AbsoluteFill style={{ background: '#fff', opacity: boom * 0.85 }} />
      {/* name + line */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 170, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, opacity: win(t, 21.85, 28.5, 0.4, 0.3) }}>
        <Wordmark w={lerp(560, 480, montage)} style={{ opacity: p(t, 21.85, 0.5), transform: `scale(${lerp(1.2, 1, p(t, 21.85, 0.8, 'out4'))})`, filter: 'drop-shadow(0 10px 40px rgba(0,0,0,.6))' }} />
        <Rise t={t} at={22.7} text="النظام اللي ناقص مطعمك" size={66} weight={800} />
      </div>
      {/* what it runs for you */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 90, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 14, padding: '0 30px', direction: 'rtl' }}>
        {chips.map((c, i) => {
          const k = p(t, c.at, 0.4, 'back');
          return (
            <div key={i} style={{ opacity: k * (1 - p(t, 28.3, 0.3)), transform: `translateY(${(1 - k) * 50}px) scale(${lerp(0.7, 1, k)})`, padding: '12px 26px', borderRadius: 999, background: 'rgba(3,29,27,.85)', border: `2px solid ${ORANGE}`, fontFamily: font, fontWeight: 800, fontSize: 40, color: '#fff', boxShadow: '0 16px 40px rgba(0,0,0,.45)' }}>{c.txt}</div>
          );
        })}
        <div style={{ flexBasis: '100%', height: 0 }} />
        <div style={{ opacity: done * (1 - p(t, 28.3, 0.3)), transform: `scale(${lerp(1.6, 1, done)}) rotate(-3deg)`, marginTop: 10, padding: '14px 40px', borderRadius: 22, background: ORANGE, fontFamily: font, fontWeight: 900, fontSize: 58, color: '#14110b', direction: 'rtl' }}>✓ بيتحسبوا لوحدهم</div>
      </div>
      <Grain f={f} o={0.16} />
    </AbsoluteFill>
  );
};

/* ───────── 5 · end card ───────── */
const End: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const k = p(t, 28.45, 0.8, 'back');
  const glow = 0.5 + 0.5 * Math.sin(t * 3);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(80% 55% at 50% 42%, ${TEAL2} 0%, ${TEAL} 50%, #021715 100%)`, alignItems: 'center', justifyContent: 'center' }}>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => {
        const a = (i / 12) * Math.PI * 2 + t * 0.3;
        const r = 380 + rnd(i) * 160;
        return <div key={i} style={{ position: 'absolute', left: 540 + Math.cos(a) * r, top: 800 + Math.sin(a) * r * 0.8, width: 10, height: 10, borderRadius: 9, background: i % 3 ? 'rgba(255,255,255,.35)' : ORANGE, opacity: p(t, 28.6, 0.8) }} />;
      })}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 40, marginTop: -120 }}>
        <Img src={staticFile('brigenza-512.png')} style={{ width: 300, height: 300, borderRadius: 64, boxShadow: `0 30px 90px rgba(0,0,0,.55), 0 0 ${60 + glow * 40}px rgba(243,165,43,.35)`, transform: `scale(${lerp(0.4, 1, k)}) rotate(${(1 - k) * -12}deg)`, opacity: Math.min(1, k * 1.4) }} />
        <Wordmark w={560} style={{ opacity: p(t, 28.8, 0.5), transform: `translateY(${(1 - p(t, 28.8, 0.6)) * 40}px)` }} />
        <div style={{ opacity: p(t, 29.2, 0.4), transform: `scale(${lerp(0.8, 1, p(t, 29.2, 0.5, 'back'))})`, padding: '22px 54px', borderRadius: 999, background: ORANGE, fontFamily: font, fontWeight: 900, fontSize: 66, color: '#14110b', direction: 'rtl', boxShadow: '0 20px 50px rgba(243,165,43,.35)' }}>جربه 14 يوم ببلاش</div>
        <div style={{ opacity: p(t, 29.7, 0.4), fontFamily: font, fontWeight: 700, fontSize: 40, color: 'rgba(255,255,255,.8)', direction: 'rtl' }}>من غير فيزا · جهّز مطعمك في دقايق</div>
      </div>
      <div style={{ position: 'absolute', bottom: 170, opacity: p(t, 30.0, 0.5), fontFamily: font, fontWeight: 800, fontSize: 50, color: '#fff', letterSpacing: 1 }}>brigenza.web.app</div>
      <Grain f={f} o={0.14} />
    </AbsoluteFill>
  );
};

/* ───────── assembly ───────── */
const S = (t: number) => Math.round(t * BS_FPS);
const sfx = (name: string, at: number, vol: number, dur = 3) => (
  <Sequence from={S(at)} durationInFrames={S(dur)} key={name + at}>
    <Audio src={staticFile(`sfx/${name}`)} volume={vol} />
  </Sequence>
);

export const BrigenzaStory: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / BS_FPS;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {t < 12.3 && <Part1948 t={t} f={f} />}
      {t >= 12.2 && t < 15.55 && <PartSystem t={t} f={f} />}
      {t >= 15.5 && t < 21.85 && <Pain t={t} f={f} />}
      {t >= 21.75 && t < 28.6 && <Solution t={t} f={f} />}
      {t >= 28.4 && (
        <AbsoluteFill style={{ opacity: p(t, 28.4, 0.35) }}>
          <End t={t} f={f} />
        </AbsoluteFill>
      )}

      <Sequence from={S(V)}><Audio src={staticFile('voice_bz2.mp3')} volume={1} /></Sequence>
      <Sequence from={S(2.15)}>
        <Audio src={staticFile('music_bz2.mp3')} volume={(fr) => { const tt = fr / BS_FPS + 2.15; return tt < 21.6 ? 0.26 * Math.min(1, fr / 30) : tt < 28.4 ? 0.34 : 0.5; }} />
      </Sequence>
      <Sequence from={0} durationInFrames={S(12.3)}><Audio src={staticFile('sfx/projector.mp3')} volume={(fr) => 0.22 * Math.min(1, fr / 20) * (1 - Math.max(0, (fr / 30 - 10.8) / 1.5))} /></Sequence>
      {sfx('boom.wav', 0.25, 0.55)}
      {[0, 1, 2, 3].map((i) => sfx('tick.wav', V + 1.0 + i * 0.5, 0.7, 0.3))}
      {sfx('whoosh.wav', 4.75, 0.35)}
      {[0, 1, 2].map((i) => sfx('tick.wav', 6.0 + i * 0.36, 0.8, 0.3))}
      {sfx('riser.wav', 8.1, 0.32, 4.5)}
      {sfx('hit.wav', 12.5, 0.8)}
      {sfx('glitch.wav', 15.45, 0.8)}
      {sfx('boom.wav', 15.5, 0.5)}
      <Sequence from={S(15.6)} durationInFrames={S(6.1)}><Audio src={staticFile('sfx/papers.mp3')} volume={(fr) => 0.32 * Math.min(1, fr / 10) * (1 - Math.max(0, (fr / 30 - 5.2) / 0.9))} /></Sequence>
      {[17.8, 19.1, 20.0].map((a) => sfx('pop.wav', a, 0.55, 0.5))}
      {sfx('riser.wav', 17.3, 0.3, 4.5)}
      {sfx('boom.wav', 21.75, 0.7)}
      {sfx('whoosh.wav', 24.6, 0.35)}
      {[24.25, 24.9, 25.36, 26.06].map((a) => sfx('pop.wav', a, 0.45, 0.5))}
      {sfx('ding.wav', 27.44, 0.5)}
      {sfx('shimmer.wav', 28.5, 0.45)}
    </AbsoluteFill>
  );
};
