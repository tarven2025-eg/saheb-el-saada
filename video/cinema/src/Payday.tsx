import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, rnd, win } from './lib';
import { font } from './components';

/* "خناقة آخر الشهر" — IVRA story ad, vertical, 29.5 s.
   Hook: payday. A waiter shouts "who docked me two days? I came that day!".
   The manager has paper and memory, no proof. Every month the same fight, a good employee leaves.
   Then IVRA: attendance from the fingerprint, every deduction shows who did it and why,
   the employee sees his pay on his phone before he asks. Times follow payday/voice.mp3 placed at V. */
export const PD_FPS = 30;
export const PD_DURATION = Math.round(29.5 * PD_FPS);
const V = 0.4;
const TEAL = '#00524F';
const TEAL2 = '#0b7a74';
const AMBER = '#F5A623';
const INK = '#f6f1ea';
const RED = '#ff4b3e';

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
    <filter id={`pg${f % 5}`}><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed={f % 5 + 70} /></filter>
    <rect width="1080" height="1920" filter={`url(#pg${f % 5})`} />
  </svg>
);
const Shade: React.FC<{ top?: number; bottom?: number }> = ({ top = 0.6, bottom = 0.85 }) => (
  <AbsoluteFill style={{ background: `linear-gradient(to bottom, rgba(0,0,0,${top}), rgba(0,0,0,.05) 35%, rgba(0,0,0,.1) 55%, rgba(0,0,0,${bottom}))` }} />
);
const Vignette: React.FC = () => <AbsoluteFill style={{ background: 'radial-gradient(75% 60% at 50% 50%, transparent 45%, rgba(0,0,0,.85) 100%)' }} />;

const Rise: React.FC<{ t: number; at: number; text: string; size: number; color?: string; glow?: string; stagger?: number; weight?: number }> = ({
  t, at, text, size, color = INK, glow, stagger = 0.07, weight = 900,
}) => (
  <div style={{ direction: 'rtl', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: `0 ${size * 0.25}px`, fontFamily: font, fontWeight: weight, fontSize: size, lineHeight: 1.2, color }}>
    {text.split(' ').map((w, i) => {
      const k = p(t, at + i * stagger, 0.45, 'out4');
      return (
        <span key={i} style={{ display: 'inline-block', opacity: k, transform: `translateY(${(1 - k) * size * 0.45}px)`, filter: `blur(${(1 - k) * 12}px)`, textShadow: `0 6px 40px rgba(0,0,0,.85)${glow ? `, 0 0 ${size * 0.5}px ${glow}` : ''}` }}>{w}</span>
      );
    })}
  </div>
);
const Box: React.FC<{ top: number; o: number; children: React.ReactNode }> = ({ top, o, children }) => (
  <div style={{ position: 'absolute', left: 50, right: 50, top, opacity: o, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>{children}</div>
);
const Wordmark: React.FC<{ w: number; style?: React.CSSProperties }> = ({ w, style }) => (
  <Img src={staticFile('ivra-logo-white.png')} style={{ width: w, height: (w * 506) / 1529, ...style }} />
);

/* ───────── 1 · hook: end of the month, payday ───────── */
const Hook: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const flip = p(t, 1.75, 0.35, 'inOut');
  const pulse = Math.max(0, 1 - Math.abs(t - 1.95) / 0.35);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Photo t={t} src="calc" a={0} d={3} zoom={[1.35, 1.2]} pos="40% 40%" filter="brightness(.38) saturate(.75) contrast(1.15) blur(4px)" />
      <Vignette />
      {/* calendar page 29 → 30 */}
      <div style={{ position: 'absolute', left: 340, top: 470, width: 400, height: 440, borderRadius: 28, overflow: 'hidden', background: '#f7f2e8', boxShadow: '0 40px 100px rgba(0,0,0,.7)', transform: `scale(${lerp(0.85, 1, p(t, 0, 0.5, 'out4')) + pulse * 0.06}) rotate(-3deg)`, opacity: p(t, 0, 0.25) }}>
        <div style={{ height: 110, background: RED, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font, fontWeight: 900, fontSize: 56, color: '#fff' }}>ديسمبر</div>
        <div style={{ position: 'relative', height: 330 }}>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font, fontWeight: 900, fontSize: 230, color: '#1b1712', lineHeight: 1 }}>30</div>
          <div style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', fontFamily: font, fontWeight: 900, fontSize: 230, color: '#1b1712', lineHeight: 1, background: '#f7f2e8', transformOrigin: 'top', transform: `perspective(900px) rotateX(${flip * 95}deg)`, opacity: 1 - flip * 0.6, display: flip >= 1 ? 'none' : 'flex' }}>29</div>
        </div>
      </div>
      <Box top={1060} o={win(t, 0.45, 2.85, 0.25, 0.2)}>
        <Rise t={t} at={0.45} text="آخر الشهر…" size={100} />
        <Rise t={t} at={1.8} text="يوم القبض" size={150} color={AMBER} glow="rgba(245,166,35,.45)" />
      </Box>
      <AbsoluteFill style={{ background: `rgba(255,60,40,${pulse * 0.16})`, mixBlendMode: 'screen' }} />
      <Grain f={f} o={0.3} />
    </AbsoluteFill>
  );
};

/* ───────── 2 · the whole restaurant is on fire ───────── */
const BUBBLES = [
  { at: 3.05, x: 70, y: 380, txt: 'فين باقي فلوسي؟', r: -4 },
  { at: 3.4, x: 470, y: 600, txt: 'ناقص 400!', r: 3 },
  { at: 3.75, x: 120, y: 1240, txt: 'مين خصم؟', r: 2 },
  { at: 4.1, x: 440, y: 1450, txt: 'أنا مغبتش!', r: -3 },
];
const Fire: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const shake = Math.sin(f * 5.3) * 6 * p(t, 2.9, 0.4);
  const flick = 0.5 + 0.5 * Math.sin(f * 1.7);
  return (
    <AbsoluteFill style={{ background: '#000', transform: `translate(${shake}px, ${shake * 0.5}px)` }}>
      <Photo t={t} src="desk" a={2.85} d={2} zoom={[1.22, 1.32]} filter="brightness(.55) contrast(1.2) saturate(.8)" />
      <AbsoluteFill style={{ background: `rgba(180,20,10,${0.18 + flick * 0.08})`, mixBlendMode: 'multiply' }} />
      <Shade top={0.55} bottom={0.75} />
      {BUBBLES.map((b, i) => {
        const k = p(t, b.at, 0.35, 'back');
        return (
          <div key={i} style={{ position: 'absolute', left: b.x, top: b.y, opacity: Math.min(1, k * 1.5), transform: `scale(${lerp(0.4, 1, k)}) rotate(${b.r}deg)`, padding: '18px 34px', borderRadius: 30, background: 'rgba(255,255,255,.95)', fontFamily: font, fontWeight: 900, fontSize: 54, color: '#1b1712', direction: 'rtl', boxShadow: '0 20px 50px rgba(0,0,0,.5)' }}>{b.txt}</div>
        );
      })}
      <Box top={830} o={win(t, 2.95, 4.75, 0.2, 0.15)}>
        <Rise t={t} at={2.95} text="والمطعم كله" size={96} />
        <Rise t={t} at={3.65} text="ولّع" size={190} color={RED} glow="rgba(255,75,62,.55)" />
      </Box>
      <Grain f={f} o={0.3} />
    </AbsoluteFill>
  );
};

/* ───────── 3 · "who docked me two days?!" ───────── */
const Shout: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const hit = Math.max(0, 1 - (t - 4.85) / 0.4);
  const shake = t < 5.6 ? Math.sin(f * 8) * 16 * hit : 0;
  const slip = p(t, 4.7, 0.45, 'out4');
  const circle = p(t, 5.5, 0.35, 'back');
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(80% 60% at 50% 55%, #3a0b08 0%, #120302 70%, #000 100%)', transform: `translate(${shake}px, ${-shake * 0.4}px)` }}>
      {/* the payslip slammed on the desk */}
      <div style={{ position: 'absolute', left: 150, right: 150, top: 900, padding: '36px 46px', borderRadius: 14, background: '#f3eee2', boxShadow: '0 40px 100px rgba(0,0,0,.75)', transform: `translateY(${(1 - slip) * 700}px) rotate(${lerp(14, -4, slip)}deg)` }}>
        <div style={{ fontFamily: font, fontWeight: 800, fontSize: 38, color: '#6b5a44', direction: 'rtl', borderBottom: '3px dashed #c9bba3', paddingBottom: 8, marginBottom: 12 }}>قبض شهر ديسمبر</div>
        {[['المرتب', '6,000'], ['خصم غياب يومين', '−400'], ['الصافي', '5,600']].map(([k, v], i) => (
          <div key={i} style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', direction: 'rtl', fontFamily: font, fontWeight: 800, fontSize: 46, color: i === 1 ? RED : '#2b2418', padding: '6px 0' }}>
            <span>{k}</span>
            <span style={{ direction: 'ltr' }}>{v}</span>
            {i === 1 && circle > 0 && <div style={{ position: 'absolute', left: -36, right: -36, top: -10, bottom: -10, border: `6px solid ${RED}`, borderRadius: '50%', transform: `rotate(-3deg) scale(${lerp(1.4, 1, circle)})`, opacity: Math.min(1, circle) }} />}
          </div>
        ))}
      </div>
      <Box top={250} o={win(t, 4.85, 7.05, 0.08, 0.15)}>
        <Rise t={t} at={4.85} text="«مين خصملي" size={120} stagger={0.05} />
        <Rise t={t} at={5.05} text="يومين؟!»" size={170} color={RED} glow="rgba(255,75,62,.6)" />
      </Box>
      <Box top={1500} o={win(t, 5.5, 7.05, 0.15, 0.15)}>
        <Rise t={t} at={5.5} text="«أنا جيت اليوم ده!»" size={84} weight={800} color="#ffd9d4" />
      </Box>
      <AbsoluteFill style={{ background: '#ff3b2e', opacity: hit * 0.35, mixBlendMode: 'screen' }} />
      {t > 4.85 && t < 5.05 && <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(255,0,60,.25), transparent, rgba(0,255,220,.2))', mixBlendMode: 'screen', transform: `translateX(${(rnd(f) - 0.5) * 60}px)` }} />}
      <Grain f={f} o={0.3} />
    </AbsoluteFill>
  );
};

/* ───────── 4 · the manager: paper, memory, no proof ───────── */
const Manager: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const stamp = p(t, 9.85, 0.3, 'back');
  const shake = t > 9.85 && t < 10.3 ? Math.sin(f * 7) * 10 * (1 - p(t, 9.85, 0.45)) : 0;
  const chips = [
    { at: 8.2, txt: 'ورق' },
    { at: 8.95, txt: 'وذاكرة' },
  ];
  return (
    <AbsoluteFill style={{ background: '#000', transform: `translateX(${shake}px)` }}>
      <Photo t={t} src="desk" a={7.0} d={4.3} zoom={[1.08, 1.2]} pan={[0, 20]} filter={`brightness(${lerp(0.72, 0.5, p(t, 9.8, 0.4))}) contrast(1.12) saturate(.85)`} />
      <Shade top={0.75} bottom={0.8} />
      <Box top={230} o={win(t, 7.15, 11.3, 0.2, 0.2)}>
        <Rise t={t} at={7.15} text="والمدير؟" size={130} />
      </Box>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1330, display: 'flex', justifyContent: 'center', gap: 26, direction: 'rtl', opacity: win(t, 8.2, 11.3, 0.1, 0.2) }}>
        {chips.map((c, i) => {
          const k = p(t, c.at, 0.35, 'back');
          return <div key={i} style={{ opacity: Math.min(1, k * 1.4), transform: `translateY(${(1 - k) * 60}px) scale(${lerp(0.6, 1, k)})`, padding: '16px 44px', borderRadius: 999, background: 'rgba(10,10,10,.82)', border: '2px solid rgba(255,255,255,.35)', fontFamily: font, fontWeight: 900, fontSize: 64, color: INK }}>{c.txt}</div>;
        })}
      </div>
      {stamp > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1520, display: 'flex', justifyContent: 'center', opacity: Math.min(1, stamp * 1.5) * win(t, 9.85, 11.3, 0.05, 0.2) }}>
          <div style={{ transform: `rotate(-7deg) scale(${lerp(2.2, 1, stamp)})`, padding: '10px 46px', border: `8px solid ${RED}`, borderRadius: 18, fontFamily: font, fontWeight: 900, fontSize: 110, color: RED, background: 'rgba(0,0,0,.35)', textShadow: '0 0 30px rgba(255,75,62,.5)' }}>مفيش دليل</div>
        </div>
      )}
      <Grain f={f} o={0.28} />
    </AbsoluteFill>
  );
};

/* ───────── 5 · every month the same fight, and a good one leaves ───────── */
const Leave: React.FC<{ t: number; f: number }> = ({ t, f }) => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Photo t={t} src="leave" a={11.25} d={4.3} zoom={[1.04, 1.14]} pan={[0, -30]} filter="grayscale(.75) brightness(.68) contrast(1.15)" />
    <Shade top={0.75} bottom={0.9} />
    <Box top={230} o={win(t, 11.4, 15.4, 0.25, 0.2)}>
      <Rise t={t} at={11.45} text="كل شهر…" size={90} weight={800} color="rgba(246,241,234,.85)" />
      <Rise t={t} at={11.95} text="نفس الخناقة" size={124} />
    </Box>
    <Box top={1330} o={win(t, 13.2, 15.4, 0.25, 0.2)}>
      <Rise t={t} at={13.2} text="وموظف كويس" size={86} weight={800} />
      <Rise t={t} at={13.85} text="بيمشي زعلان" size={140} color={RED} glow="rgba(255,75,62,.4)" />
    </Box>
    <Grain f={f} o={0.3} />
  </AbsoluteFill>
);

/* ───────── 6 · IVRA: the payslip on the employee's phone ───────── */
const DAYS = 30;
const ABSENT = 12;
const Screen: React.FC<{ t: number }> = ({ t }) => {
  const showDed = p(t, 18.3, 0.5, 'out4');
  const who = p(t, 19.3, 0.4, 'out');
  const notif = p(t, 20.95, 0.45, 'back');
  const net = p(t, 21.2, 0.9, 'out');
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#f4f6f5', direction: 'rtl', fontFamily: font, overflow: 'hidden' }}>
      <div style={{ background: TEAL, padding: '64px 34px 30px', color: '#fff' }}>
        <div style={{ fontSize: 26, opacity: 0.8, fontWeight: 700 }}>قبضي · ديسمبر</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 6 }}>
          <span style={{ fontSize: 66, fontWeight: 900, direction: 'ltr' }}>{net > 0 ? Math.round(lerp(0, 5600, net)).toLocaleString('en-US') : '—'}</span>
          <span style={{ fontSize: 28, fontWeight: 700, opacity: 0.85 }}>ج.م صافي</span>
        </div>
      </div>
      {/* attendance from the fingerprint */}
      <div style={{ margin: '24px 26px 0', background: '#fff', borderRadius: 26, padding: '20px 22px', boxShadow: '0 6px 20px rgba(0,0,0,.06)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 26, fontWeight: 800, color: '#14302e', marginBottom: 14 }}>
          <span>الحضور</span>
          <span style={{ fontSize: 20, fontWeight: 800, color: TEAL, background: '#e2f1ef', padding: '4px 14px', borderRadius: 999 }}>من البصمة</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
          {Array.from({ length: DAYS }, (_, i) => {
            const d = i + 1;
            const k = p(t, 16.4 + i * 0.05, 0.2, 'out');
            const bad = d === ABSENT;
            const hl = bad ? p(t, 18.0, 0.3, 'back') : 0;
            return (
              <div key={i} style={{ height: 44, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 800, background: bad ? (hl > 0 ? '#ffe3e0' : '#e6f4ea') : '#e6f4ea', color: bad && hl > 0 ? '#d23a2f' : '#1d7a45', opacity: k, transform: `scale(${lerp(0.5, 1, k) + hl * 0.12 * (1 - Math.min(1, (t - 18.0) / 0.6))})`, boxShadow: bad && hl > 0 ? '0 0 0 3px #ff6b5e' : 'none' }}>{d}</div>
            );
          })}
        </div>
      </div>
      {/* the deduction, with who and why */}
      <div style={{ margin: '20px 26px 0', background: '#fff', borderRadius: 26, padding: '22px 24px', boxShadow: '0 6px 20px rgba(0,0,0,.08)', borderRight: '8px solid #e2574c', opacity: showDed, transform: `translateY(${(1 - showDed) * 80}px)` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 28, fontWeight: 900, color: '#14302e' }}>
          <span>خصم يومين</span><span style={{ color: '#d23a2f', direction: 'ltr' }}>−400</span>
        </div>
        <div style={{ fontSize: 22, fontWeight: 700, color: '#51625f', marginTop: 8 }}>غياب 12 ديسمبر · مفيش بصمة دخول ولا خروج</div>
        <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 10, opacity: who, transform: `translateX(${(1 - who) * -30}px)` }}>
          <span style={{ fontSize: 22, fontWeight: 900, color: '#14110b', background: AMBER, padding: '6px 16px', borderRadius: 12 }}>سجّله: مدير الصالة</span>
          <span style={{ fontSize: 20, fontWeight: 700, color: '#7a8a87' }}>13 ديسمبر</span>
        </div>
      </div>
      {/* notification */}
      <div style={{ position: 'absolute', left: 18, right: 18, top: 18, padding: '16px 20px', borderRadius: 24, background: 'rgba(255,255,255,.97)', boxShadow: '0 16px 40px rgba(0,0,0,.25)', display: 'flex', alignItems: 'center', gap: 14, opacity: Math.min(1, notif * 1.4), transform: `translateY(${(1 - notif) * -140}px)` }}>
        <Img src={staticFile('ivra-512.png')} style={{ width: 54, height: 54, borderRadius: 14 }} />
        <div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#14302e' }}>IVRA · قبضك جاهز ✓</div>
          <div style={{ fontSize: 19, fontWeight: 700, color: '#51625f' }}>شوف كل سطر قبل ما تستلم</div>
        </div>
      </div>
    </div>
  );
};

const PW = 640;
const PH = 1300;
const Fix: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const boom = Math.max(0, 1 - Math.abs(t - 15.5) / 0.25);
  const ph = p(t, 15.8, 0.8, 'out4');
  const zoom = lerp(1, 1.08, p(t, 16, 8, 'inOut'));
  const caps = [
    { a: 16.3, b: 18.25, txt: 'الحضور من البصمة' },
    { a: 18.3, b: 20.9, txt: 'كل خصم: مين عمله وليه' },
    { a: 20.95, b: 23.95, txt: 'القبض على موبايله' },
  ];
  return (
    <AbsoluteFill style={{ background: `radial-gradient(90% 60% at 50% 55%, ${TEAL2} 0%, ${TEAL} 45%, #012624 100%)` }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 120, display: 'flex', justifyContent: 'center' }}>
        <Wordmark w={360} style={{ opacity: p(t, 15.5, 0.35), transform: `scale(${lerp(1.3, 1, p(t, 15.5, 0.7, 'out4'))})`, filter: 'drop-shadow(0 10px 40px rgba(0,0,0,.5))' }} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 290, height: 120, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        {caps.map((c, i) => (
          <div key={i} style={{ position: 'absolute', opacity: win(t, c.a, c.b, 0.2, 0.15) }}>
            <Rise t={t} at={c.a} text={c.txt} size={66} weight={900} color={i === 1 ? AMBER : '#fff'} />
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: (1080 - PW) / 2, top: 440, width: PW, height: PH, opacity: ph, transform: `translateY(${(1 - ph) * 400}px) scale(${zoom}) perspective(2000px) rotateY(${Math.sin(t * 0.8) * 4}deg)` }}>
        <div style={{ position: 'absolute', inset: -200, background: 'radial-gradient(closest-side, rgba(245,166,35,.28), transparent)' }} />
        <div style={{ position: 'absolute', inset: 0, borderRadius: 80, padding: 16, background: 'linear-gradient(150deg,#3a3d42,#0e0f11 40%,#1d1f22)', boxShadow: '0 60px 120px rgba(0,0,0,.6), inset 0 0 0 2px rgba(255,255,255,.08), inset 0 0 0 10px #050506' }}>
          <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 64, overflow: 'hidden' }}>
            <Screen t={t} />
          </div>
        </div>
      </div>
      <AbsoluteFill style={{ background: '#fff', opacity: boom * 0.85 }} />
      <Grain f={f} o={0.14} />
    </AbsoluteFill>
  );
};

/* ───────── 7 · payday passes quietly ───────── */
const Calm: React.FC<{ t: number; f: number }> = ({ t, f }) => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Photo t={t} src="closed" a={23.8} d={2.4} zoom={[1.06, 1.14]} filter="brightness(.75) saturate(1.05) sepia(.2) contrast(1.05)" />
    <Shade top={0.35} bottom={0.85} />
    <Box top={1250} o={win(t, 23.95, 26.0, 0.25, 0.2)}>
      <Rise t={t} at={23.95} text="يوم القبض…" size={100} />
      <Rise t={t} at={24.55} text="يعدّي في هدوء" size={130} color={AMBER} glow="rgba(245,166,35,.4)" />
    </Box>
    <Grain f={f} o={0.24} />
  </AbsoluteFill>
);

/* ───────── 8 · end card ───────── */
const End: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const a = 25.95;
  const k = p(t, a, 0.8, 'back');
  const glow = 0.5 + 0.5 * Math.sin(t * 3);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(80% 55% at 50% 42%, ${TEAL2} 0%, ${TEAL} 50%, #011a18 100%)`, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 44, marginTop: -120 }}>
        <Wordmark w={680} style={{ opacity: Math.min(1, k * 1.4), transform: `scale(${lerp(0.6, 1, k)})`, filter: `drop-shadow(0 0 ${30 + glow * 30}px rgba(245,166,35,.3))` }} />
        <div style={{ opacity: p(t, a + 0.5, 0.4), transform: `scale(${lerp(0.8, 1, p(t, a + 0.5, 0.5, 'back'))})`, padding: '22px 56px', borderRadius: 999, background: AMBER, fontFamily: font, fontWeight: 900, fontSize: 66, color: '#14110b', direction: 'rtl', boxShadow: '0 20px 50px rgba(245,166,35,.35)' }}>جرّب 14 يوم ببلاش</div>
        <div style={{ opacity: p(t, a + 1.0, 0.4), fontFamily: font, fontWeight: 700, fontSize: 40, color: 'rgba(255,255,255,.82)', direction: 'rtl' }}>من غير فيزا · جهّز مطعمك في دقايق</div>
      </div>
      <div style={{ position: 'absolute', bottom: 170, opacity: p(t, a + 1.3, 0.5), fontFamily: font, fontWeight: 800, fontSize: 52, color: '#fff', letterSpacing: 2 }}>ivra.web.app</div>
      <Grain f={f} o={0.12} />
    </AbsoluteFill>
  );
};

/* ───────── assembly ───────── */
const S = (t: number) => Math.round(t * PD_FPS);
const sfx = (name: string, at: number, vol: number, dur = 3) => (
  <Sequence from={S(at)} durationInFrames={S(dur)} key={name + at}>
    <Audio src={staticFile(`sfx/${name}`)} volume={vol} />
  </Sequence>
);
const MUSIC_SKIP = 4.1; // music_bz2 drops at 19.6 s → lands on the IVRA reveal (15.5 s)

export const Payday: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / PD_FPS;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {t < 2.95 && <Hook t={t} f={f} />}
      {t >= 2.85 && t < 4.8 && <AbsoluteFill style={{ opacity: p(t, 2.85, 0.12) }}><Fire t={t} f={f} /></AbsoluteFill>}
      {t >= 4.7 && t < 7.1 && <Shout t={t} f={f} />}
      {t >= 7.0 && t < 11.35 && <AbsoluteFill style={{ opacity: p(t, 7.0, 0.15) }}><Manager t={t} f={f} /></AbsoluteFill>}
      {t >= 11.2 && t < 15.5 && <AbsoluteFill style={{ opacity: p(t, 11.2, 0.25) }}><Leave t={t} f={f} /></AbsoluteFill>}
      {t >= 15.4 && t < 24.0 && <Fix t={t} f={f} />}
      {t >= 23.8 && t < 26.1 && <AbsoluteFill style={{ opacity: p(t, 23.8, 0.25) }}><Calm t={t} f={f} /></AbsoluteFill>}
      {t >= 25.85 && <AbsoluteFill style={{ opacity: p(t, 25.85, 0.3) }}><End t={t} f={f} /></AbsoluteFill>}

      <Sequence from={S(V)}><Audio src={staticFile('payday/voice.mp3')} volume={1} /></Sequence>
      <Audio
        src={staticFile('music_bz2.mp3')}
        trimBefore={S(MUSIC_SKIP)}
        volume={(fr) => { const tt = fr / PD_FPS; return tt < 15.4 ? 0.2 * Math.min(1, fr / 20) : tt < 25.8 ? 0.3 : 0.42 * (1 - Math.max(0, (tt - 27.0) / 0.9)); }}
      />
      {sfx('tick.wav', 0.1, 0.7, 0.3)}
      {sfx('hit.wav', 1.8, 0.55)}
      {sfx('whoosh.wav', 2.8, 0.3)}
      {BUBBLES.map((b) => sfx('pop.wav', b.at, 0.45, 0.5))}
      {sfx('whoosh.wav', 4.65, 0.35)}
      {sfx('hit.wav', 4.85, 0.75)}
      {sfx('glitch.wav', 4.86, 0.5)}
      {sfx('hit.wav', 5.5, 0.4)}
      <Sequence from={S(8.2)} durationInFrames={S(1.6)}><Audio src={staticFile('sfx/papers.mp3')} volume={(fr) => 0.25 * Math.min(1, fr / 8) * (1 - Math.max(0, (fr / 30 - 1.1) / 0.5))} /></Sequence>
      {sfx('boom.wav', 9.85, 0.55)}
      {sfx('whoosh.wav', 11.15, 0.3)}
      {sfx('hit.wav', 13.85, 0.45)}
      {sfx('riser.wav', 13.6, 0.3, 2.0)}
      {sfx('boom.wav', 15.5, 0.65)}
      {sfx('pop.wav', 18.0, 0.45, 0.5)}
      {sfx('whoosh.wav', 18.3, 0.25)}
      {sfx('ding.wav', 20.95, 0.4)}
      {sfx('whoosh.wav', 23.75, 0.25)}
      {sfx('shimmer.wav', 25.9, 0.45)}
    </AbsoluteFill>
  );
};
