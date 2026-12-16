import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, rnd, win } from './lib';
import { font } from './components';

/* "خناقة آخر الشهر" — IVRA story ad, vertical, 31 s, energetic voice (payday/voice_anas.mp3, sped up 1.1x).
   Hook in the first second: the waiter's shout. Mirror ("if you own a restaurant, this happens every month"),
   loss (a good employee leaves, the team's trust drops), reframe (not the employee, not you: there is no record),
   then IVRA as it really works: the supervisor uploads the attendance file, the system computes absences,
   off days and deductions, every deduction shows who did it and why, the employee sees his pay on his phone. */
export const PD_FPS = 30;
export const PD_DURATION = Math.round(31 * PD_FPS);
const V = 0.15;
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

/* ───────── 1 · hook: the shout, from frame one ───────── */
const Shout: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const hit = Math.max(0, 1 - t / 0.45);
  const shake = t < 0.8 ? Math.sin(f * 8) * 18 * hit : Math.sin(f * 3.1) * 2;
  const slip = p(t, 1.3, 0.35, 'out4');
  const circle = p(t, 1.75, 0.3, 'back');
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(80% 60% at 50% 55%, #3a0b08 0%, #120302 70%, #000 100%)', transform: `translate(${shake}px, ${-shake * 0.4}px)` }}>
      <Photo t={t} src="fight" a={0} d={2.9} zoom={[1.18, 1.04]} pos="40% 40%" filter={`brightness(${lerp(0.85, 0.55, p(t, 1.3, 0.4))}) contrast(1.12) saturate(.95)`} />
      <Shade top={0.75} bottom={0.8} />
      <AbsoluteFill style={{ background: 'rgba(150,20,10,.22)', mixBlendMode: 'multiply' }} />
      <div style={{ position: 'absolute', left: 170, right: 170, top: 1130, padding: '30px 40px', borderRadius: 14, background: '#f3eee2', boxShadow: '0 40px 100px rgba(0,0,0,.75)', opacity: slip > 0 ? 1 : 0, transform: `translateY(${(1 - slip) * 900}px) rotate(${lerp(14, -4, slip)}deg)` }}>
        <div style={{ fontFamily: font, fontWeight: 800, fontSize: 38, color: '#6b5a44', direction: 'rtl', borderBottom: '3px dashed #c9bba3', paddingBottom: 8, marginBottom: 12 }}>قبض شهر ديسمبر</div>
        {[['المرتب', '6,000'], ['خصم غياب يومين', '−400'], ['الصافي', '5,600']].map(([k, v], i) => (
          <div key={i} style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', direction: 'rtl', fontFamily: font, fontWeight: 800, fontSize: 46, color: i === 1 ? RED : '#2b2418', padding: '6px 0' }}>
            <span>{k}</span>
            <span style={{ direction: 'ltr' }}>{v}</span>
            {i === 1 && circle > 0 && <div style={{ position: 'absolute', left: -36, right: -36, top: -10, bottom: -10, border: `6px solid ${RED}`, borderRadius: '50%', transform: `rotate(-3deg) scale(${lerp(1.4, 1, circle)})`, opacity: Math.min(1, circle) }} />}
          </div>
        ))}
      </div>
      <Box top={110} o={win(t, 0, 2.8, 0.01, 0.15)}>
        <Rise t={t} at={0.0} text="«مين خصملي" size={124} stagger={0.05} />
        <Rise t={t} at={0.55} text="يومين؟!»" size={180} color={RED} glow="rgba(255,75,62,.6)" />
      </Box>
      <Box top={1660} o={win(t, 1.4, 2.8, 0.15, 0.15)}>
        <Rise t={t} at={1.4} text="«أنا جيت اليوم ده!»" size={88} weight={800} color="#ffd9d4" />
      </Box>
      <AbsoluteFill style={{ background: '#ff3b2e', opacity: hit * 0.35, mixBlendMode: 'screen' }} />
      {t < 0.2 && <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(255,0,60,.25), transparent, rgba(0,255,220,.2))', mixBlendMode: 'screen', transform: `translateX(${(rnd(f) - 0.5) * 60}px)` }} />}
      <Grain f={f} o={0.3} />
    </AbsoluteFill>
  );
};

/* ───────── 2 · mirror: if you own a restaurant, this is every month ───────── */
const BUBBLES = [
  { at: 3.0, x: 60, y: 560, txt: 'فين باقي فلوسي؟', r: -4 },
  { at: 3.3, x: 520, y: 760, txt: 'ناقص 400!', r: 3 },
  { at: 3.6, x: 90, y: 1500, txt: 'مين خصم؟', r: 2 },
  { at: 3.9, x: 470, y: 1660, txt: 'أنا مغبتش!', r: -3 },
];
const Mirror: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const flip = p(t, 4.6, 0.35, 'inOut');
  const pulse = Math.max(0, 1 - Math.abs(t - 4.8) / 0.35);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Photo t={t} src="calc" a={2.7} d={3.3} zoom={[1.15, 1.28]} filter="brightness(.45) contrast(1.15) saturate(.8)" />
      <Shade top={0.75} bottom={0.75} />
      <Box top={200} o={win(t, 2.8, 5.95, 0.2, 0.15)}>
        <Rise t={t} at={2.82} text="لو عندك مطعم…" size={104} />
      </Box>
      {BUBBLES.map((b, i) => {
        const k = p(t, b.at, 0.35, 'back');
        return <div key={i} style={{ position: 'absolute', left: b.x, top: b.y, opacity: Math.min(1, k * 1.5), transform: `scale(${lerp(0.4, 1, k)}) rotate(${b.r}deg)`, padding: '16px 32px', borderRadius: 30, background: 'rgba(255,255,255,.95)', fontFamily: font, fontWeight: 900, fontSize: 50, color: '#1b1712', direction: 'rtl', boxShadow: '0 20px 50px rgba(0,0,0,.5)' }}>{b.txt}</div>;
      })}
      {/* calendar 29 → 30 */}
      <div style={{ position: 'absolute', left: 370, top: 880, width: 340, height: 380, borderRadius: 26, overflow: 'hidden', background: '#f7f2e8', boxShadow: '0 40px 100px rgba(0,0,0,.7)', transform: `scale(${lerp(0.6, 1, p(t, 3.7, 0.45, 'back')) + pulse * 0.06}) rotate(-3deg)`, opacity: p(t, 3.7, 0.2) }}>
        <div style={{ height: 96, background: RED, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font, fontWeight: 900, fontSize: 48, color: '#fff' }}>آخر الشهر</div>
        <div style={{ position: 'relative', height: 284 }}>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font, fontWeight: 900, fontSize: 200, color: '#1b1712', lineHeight: 1 }}>30</div>
          {flip < 1 && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font, fontWeight: 900, fontSize: 200, color: '#1b1712', lineHeight: 1, background: '#f7f2e8', transformOrigin: 'top', transform: `perspective(900px) rotateX(${flip * 95}deg)` }}>29</div>}
        </div>
      </div>
      <Box top={1320} o={win(t, 3.75, 5.95, 0.2, 0.15)}>
        <Rise t={t} at={4.5} text="كل شهر" size={120} color={AMBER} glow="rgba(245,166,35,.45)" />
      </Box>
      <AbsoluteFill style={{ background: `rgba(255,60,40,${pulse * 0.14})`, mixBlendMode: 'screen' }} />
      <Grain f={f} o={0.3} />
    </AbsoluteFill>
  );
};

/* ───────── 3 · and you? paper, memory, no proof ───────── */
const Manager: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const stamp = p(t, 8.2, 0.3, 'back');
  const shake = t > 8.2 && t < 8.65 ? Math.sin(f * 7) * 10 * (1 - p(t, 8.2, 0.45)) : 0;
  const chips = [{ at: 6.88, txt: 'ورق' }, { at: 7.28, txt: 'وذاكرة' }];
  return (
    <AbsoluteFill style={{ background: '#000', transform: `translateX(${shake}px)` }}>
      <Photo t={t} src="desk" a={5.85} d={3.3} zoom={[1.08, 1.2]} pan={[0, 20]} filter={`brightness(${lerp(0.72, 0.5, p(t, 8.1, 0.4))}) contrast(1.12) saturate(.85)`} />
      <Shade top={0.75} bottom={0.8} />
      <Box top={230} o={win(t, 5.9, 9.05, 0.15, 0.15)}>
        <Rise t={t} at={5.95} text="وإنت؟" size={150} />
      </Box>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1330, display: 'flex', justifyContent: 'center', gap: 26, direction: 'rtl', opacity: win(t, 6.88, 9.05, 0.1, 0.15) }}>
        {chips.map((c, i) => {
          const k = p(t, c.at, 0.3, 'back');
          return <div key={i} style={{ opacity: Math.min(1, k * 1.4), transform: `translateY(${(1 - k) * 60}px) scale(${lerp(0.6, 1, k)})`, padding: '16px 44px', borderRadius: 999, background: 'rgba(10,10,10,.82)', border: '2px solid rgba(255,255,255,.35)', fontFamily: font, fontWeight: 900, fontSize: 64, color: INK }}>{c.txt}</div>;
        })}
      </div>
      {stamp > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1520, display: 'flex', justifyContent: 'center', opacity: Math.min(1, stamp * 1.5) * win(t, 8.2, 9.05, 0.05, 0.15) }}>
          <div style={{ transform: `rotate(-7deg) scale(${lerp(2.2, 1, stamp)})`, padding: '10px 46px', border: `8px solid ${RED}`, borderRadius: 18, fontFamily: font, fontWeight: 900, fontSize: 110, color: RED, background: 'rgba(0,0,0,.35)', textShadow: '0 0 30px rgba(255,75,62,.5)' }}>مفيش دليل</div>
        </div>
      )}
      <Grain f={f} o={0.28} />
    </AbsoluteFill>
  );
};

/* ───────── 4 · the cost: a good employee leaves, trust drops ───────── */
const Loss: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const drain = p(t, 11.3, 1.2, 'inOut');
  const pct = Math.round(lerp(100, 35, drain));
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Photo t={t} src="leave" a={9.0} d={4.1} zoom={[1.04, 1.14]} pan={[0, -30]} filter="grayscale(.75) brightness(.62) contrast(1.15)" />
      <Shade top={0.8} bottom={0.9} />
      <Box top={210} o={win(t, 9.05, 13.05, 0.15, 0.15)}>
        <Rise t={t} at={9.08} text="والنتيجة؟" size={96} weight={800} color="rgba(246,241,234,.85)" />
        <Rise t={t} at={9.82} text="موظف كويس" size={110} />
        <Rise t={t} at={10.5} text="بيمشي" size={170} color={RED} glow="rgba(255,75,62,.45)" />
      </Box>
      <div style={{ position: 'absolute', left: 120, right: 120, top: 1420, opacity: win(t, 11.1, 13.05, 0.2, 0.15), direction: 'rtl', fontFamily: font }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: 56, color: INK, marginBottom: 16, textShadow: '0 4px 30px rgba(0,0,0,.8)' }}>
          <span>ثقة الفريق فيك</span><span style={{ direction: 'ltr', color: pct < 60 ? RED : INK }}>{pct}%</span>
        </div>
        <div style={{ height: 30, borderRadius: 999, background: 'rgba(255,255,255,.18)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${pct}%`, borderRadius: 999, background: pct < 60 ? RED : '#4cc38a', marginRight: 0 }} />
        </div>
      </div>
      <Grain f={f} o={0.3} />
    </AbsoluteFill>
  );
};

/* ───────── 5 · reframe: not the employee, not you — no record ───────── */
const Reframe: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const second = t >= 15.1;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Photo t={t} src="calc" a={13.0} d={4.3} zoom={[1.3, 1.4]} filter="brightness(.22) saturate(.5) blur(8px)" />
      <Vignette />
      {!second && (
        <Box top={700} o={win(t, 13.05, 15.15, 0.15, 0.12)}>
          <Rise t={t} at={13.07} text="المشكلة مش في الموظف…" size={86} weight={800} />
          <Rise t={t} at={14.45} text="ولا فيك." size={130} />
        </Box>
      )}
      {second && (
        <Box top={700} o={win(t, 15.1, 17.3, 0.12, 0.12)}>
          <Rise t={t} at={15.17} text="المشكلة إن" size={90} weight={800} color="rgba(246,241,234,.85)" />
          <Rise t={t} at={16.25} text="مفيش سِجل" size={180} color={AMBER} glow="rgba(245,166,35,.5)" />
        </Box>
      )}
      <Grain f={f} o={0.28} />
    </AbsoluteFill>
  );
};

/* ───────── 6 · IVRA: upload → computed → who & why → pay on the phone ───────── */
const DAYS = 30;
const ABSENT = 12;
const OFF = [6, 13, 20, 27];
const Screen: React.FC<{ t: number }> = ({ t }) => {
  const up = p(t, 17.9, 1.2, 'inOut');
  const uploaded = t >= 19.1;
  const cal = t >= 19.25;
  const showDed = p(t, 21.9, 0.5, 'out4');
  const who = p(t, 22.85, 0.4, 'out');
  const notif = p(t, 24.0, 0.45, 'back');
  const net = p(t, 24.4, 0.9, 'out');
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#f4f6f5', direction: 'rtl', fontFamily: font, overflow: 'hidden' }}>
      <div style={{ background: TEAL, padding: '70px 34px 30px', color: '#fff' }}>
        <div style={{ fontSize: 28, opacity: 0.85, fontWeight: 700 }}>{cal ? 'قبض ديسمبر' : 'رفع ملف الحضور'}</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 6 }}>
          <span style={{ fontSize: 70, fontWeight: 900, direction: 'ltr' }}>{net > 0 ? Math.round(lerp(0, 5600, net)).toLocaleString('en-US') : '—'}</span>
          <span style={{ fontSize: 30, fontWeight: 700, opacity: 0.85 }}>ج.م صافي</span>
        </div>
      </div>
      {!cal && (
        <div style={{ margin: '30px 26px 0', background: '#fff', borderRadius: 26, padding: '26px 26px', boxShadow: '0 6px 20px rgba(0,0,0,.07)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ width: 76, height: 90, borderRadius: 12, background: '#1d7a45', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, fontWeight: 900 }}>XLS</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 30, fontWeight: 900, color: '#14302e' }}>حضور ديسمبر</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#7a8a87' }}>رفعه: المشرف</div>
            </div>
          </div>
          <div style={{ marginTop: 22, height: 18, borderRadius: 999, background: '#e3ebe9', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${up * 100}%`, background: TEAL2 }} />
          </div>
          <div style={{ marginTop: 14, fontSize: 26, fontWeight: 900, color: uploaded ? '#1d7a45' : '#51625f' }}>{uploaded ? '✓ اترفع… بيتحسب' : `${Math.round(up * 100)}%`}</div>
        </div>
      )}
      {cal && (
        <div style={{ margin: '24px 26px 0', background: '#fff', borderRadius: 26, padding: '20px 22px', boxShadow: '0 6px 20px rgba(0,0,0,.06)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 28, fontWeight: 800, color: '#14302e', marginBottom: 14 }}>
            <span>الحضور</span>
            <span style={{ display: 'flex', gap: 8, fontSize: 19, fontWeight: 800 }}>
              <span style={{ color: '#1d7a45', background: '#e6f4ea', padding: '4px 10px', borderRadius: 999 }}>حضور</span>
              <span style={{ color: '#a36a00', background: '#fff1d6', padding: '4px 10px', borderRadius: 999 }}>إجازة</span>
              <span style={{ color: '#d23a2f', background: '#ffe3e0', padding: '4px 10px', borderRadius: 999 }}>غياب</span>
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
            {Array.from({ length: DAYS }, (_, i) => {
              const d = i + 1;
              const k = p(t, 19.3 + i * 0.045, 0.2, 'out');
              const bad = d === ABSENT;
              const off = OFF.includes(d);
              const pop = bad ? Math.max(0, 1 - Math.abs(t - 21.0) / 0.3) : 0;
              return (
                <div key={i} style={{ height: 50, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 800, background: bad ? '#ffe3e0' : off ? '#fff1d6' : '#e6f4ea', color: bad ? '#d23a2f' : off ? '#a36a00' : '#1d7a45', ...(k < 1 || pop > 0 ? { opacity: k, transform: `scale(${lerp(0.5, 1, k) + pop * 0.18})` } : {}), boxShadow: bad && t > 20.8 ? '0 0 0 3px #ff6b5e' : 'none' }}>{d}</div>
              );
            })}
          </div>
        </div>
      )}
      {cal && (
        <div style={{ margin: '20px 26px 0', background: '#fff', borderRadius: 26, padding: '22px 24px', boxShadow: '0 6px 20px rgba(0,0,0,.08)', borderRight: '8px solid #e2574c', opacity: showDed, transform: `translateY(${(1 - showDed) * 80}px)` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 30, fontWeight: 900, color: '#14302e' }}>
            <span>خصم يومين</span><span style={{ color: '#d23a2f', direction: 'ltr' }}>−400</span>
          </div>
          <div style={{ fontSize: 23, fontWeight: 700, color: '#51625f', marginTop: 8 }}>غياب 12 ديسمبر · من ملف الحضور</div>
          <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 10, opacity: who, transform: `translateX(${(1 - who) * -30}px)` }}>
            <span style={{ fontSize: 23, fontWeight: 900, color: '#14110b', background: AMBER, padding: '6px 16px', borderRadius: 12 }}>سجّله: مدير الصالة</span>
            <span style={{ fontSize: 21, fontWeight: 700, color: '#7a8a87' }}>13 ديسمبر</span>
          </div>
        </div>
      )}
      <div style={{ position: 'absolute', left: 18, right: 18, top: 18, padding: '16px 20px', borderRadius: 24, background: 'rgba(255,255,255,.97)', boxShadow: '0 16px 40px rgba(0,0,0,.25)', display: 'flex', alignItems: 'center', gap: 14, opacity: Math.min(1, notif * 1.4), transform: `translateY(${(1 - notif) * -140}px)` }}>
        <Img src={staticFile('ivra-512.png')} style={{ width: 58, height: 58, borderRadius: 14 }} />
        <div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#14302e' }}>IVRA · قبضك جاهز ✓</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: '#51625f' }}>شوف كل سطر قبل ما تقبض</div>
        </div>
      </div>
    </div>
  );
};

const PW = 640;
const PH = 1180;
const Fix: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const boom = Math.max(0, 1 - Math.abs(t - 17.25) / 0.25);
  const ph = p(t, 17.5, 0.7, 'out4');
  const zoom = lerp(1, 1.08, p(t, 17.6, 9, 'inOut'));
  const caps = [
    { a: 17.79, b: 19.25, txt: 'المشرف يرفع ملف الحضور', c: '#fff' },
    { a: 19.28, b: 21.9, txt: 'والسيستم يحسب لوحده', c: '#fff' },
    { a: 21.93, b: 24.0, txt: 'كل خصم: مين عمله وليه', c: AMBER },
    { a: 24.04, b: 26.5, txt: 'القبض على موبايله', c: '#fff' },
  ];
  return (
    <AbsoluteFill style={{ background: `radial-gradient(90% 60% at 50% 55%, ${TEAL2} 0%, ${TEAL} 45%, #012624 100%)` }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 110, display: 'flex', justifyContent: 'center' }}>
        <Wordmark w={340} style={{ opacity: p(t, 17.25, 0.3), transform: `scale(${lerp(1.3, 1, p(t, 17.25, 0.6, 'out4'))})`, filter: 'drop-shadow(0 10px 40px rgba(0,0,0,.5))' }} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 280, height: 120, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        {caps.map((c, i) => (
          <div key={i} style={{ position: 'absolute', opacity: win(t, c.a, c.b, 0.15, 0.12) }}>
            <Rise t={t} at={c.a} text={c.txt} size={64} weight={900} color={c.c} stagger={0.05} />
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: (1080 - PW) / 2, top: 480, width: PW, height: PH, opacity: ph, transform: `translateY(${(1 - ph) * 400}px) scale(${zoom}) rotate(${Math.sin(t * 0.8) * 0.8}deg)` }}>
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

/* ───────── 7 · payday back to a normal day ───────── */
const Calm: React.FC<{ t: number; f: number }> = ({ t, f }) => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Photo t={t} src="closed" a={26.3} d={2.2} zoom={[1.06, 1.14]} filter="brightness(.78) saturate(1.05) sepia(.2) contrast(1.05)" />
    <Shade top={0.35} bottom={0.85} />
    <Box top={1250} o={win(t, 26.45, 28.3, 0.2, 0.15)}>
      <Rise t={t} at={26.48} text="يوم القبض…" size={100} />
      <Rise t={t} at={27.3} text="يرجع يوم عادي" size={130} color={AMBER} glow="rgba(245,166,35,.4)" />
    </Box>
    <Grain f={f} o={0.24} />
  </AbsoluteFill>
);

/* ───────── 8 · end card ───────── */
const End: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const a = 28.2;
  const k = p(t, a, 0.7, 'back');
  const glow = 0.5 + 0.5 * Math.sin(t * 3);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(80% 55% at 50% 42%, ${TEAL2} 0%, ${TEAL} 50%, #011a18 100%)`, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 44, marginTop: -120 }}>
        <Wordmark w={680} style={{ opacity: Math.min(1, k * 1.4), transform: `scale(${lerp(0.6, 1, k)})`, filter: `drop-shadow(0 0 ${30 + glow * 30}px rgba(245,166,35,.3))` }} />
        <div style={{ opacity: p(t, a + 0.5, 0.35), transform: `scale(${lerp(0.8, 1, p(t, a + 0.5, 0.45, 'back'))})`, padding: '22px 56px', borderRadius: 999, background: AMBER, fontFamily: font, fontWeight: 900, fontSize: 66, color: '#14110b', direction: 'rtl', boxShadow: '0 20px 50px rgba(245,166,35,.35)' }}>جرّب 14 يوم ببلاش</div>
        <div style={{ opacity: p(t, a + 0.9, 0.4), fontFamily: font, fontWeight: 700, fontSize: 40, color: 'rgba(255,255,255,.82)', direction: 'rtl' }}>من غير فيزا · جهّز مطعمك في دقايق</div>
      </div>
      <div style={{ position: 'absolute', bottom: 170, opacity: p(t, a + 1.1, 0.5), fontFamily: font, fontWeight: 800, fontSize: 52, color: '#fff', letterSpacing: 2 }}>ivra.web.app</div>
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
const MUSIC_SKIP = 2.35; // music_bz2 drops at 19.6 s → lands on the IVRA reveal (17.25 s)

export const Payday: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / PD_FPS;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {t < 2.85 && <Shout t={t} f={f} />}
      {t >= 2.72 && t < 5.95 && <AbsoluteFill style={{ opacity: p(t, 2.72, 0.12) }}><Mirror t={t} f={f} /></AbsoluteFill>}
      {t >= 5.85 && t < 9.1 && <AbsoluteFill style={{ opacity: p(t, 5.85, 0.12) }}><Manager t={t} f={f} /></AbsoluteFill>}
      {t >= 8.98 && t < 13.1 && <AbsoluteFill style={{ opacity: p(t, 8.98, 0.15) }}><Loss t={t} f={f} /></AbsoluteFill>}
      {t >= 12.98 && t < 17.3 && <AbsoluteFill style={{ opacity: p(t, 12.98, 0.15) }}><Reframe t={t} f={f} /></AbsoluteFill>}
      {t >= 17.15 && t < 26.5 && <Fix t={t} f={f} />}
      {t >= 26.3 && t < 28.4 && <AbsoluteFill style={{ opacity: p(t, 26.3, 0.2) }}><Calm t={t} f={f} /></AbsoluteFill>}
      {t >= 28.1 && <AbsoluteFill style={{ opacity: p(t, 28.1, 0.25) }}><End t={t} f={f} /></AbsoluteFill>}

      <Sequence from={S(V)}><Audio src={staticFile('payday/voice_anas.mp3')} volume={1} /></Sequence>
      <Audio
        src={staticFile('music_bz2.mp3')}
        trimBefore={S(MUSIC_SKIP)}
        volume={(fr) => { const tt = fr / PD_FPS; return tt < 17.2 ? 0.18 * Math.min(1, fr / 10) : tt < 28.1 ? 0.26 : 0.38 * (1 - Math.max(0, (tt - 28.9) / 0.8)); }}
      />
      {sfx('hit.wav', 0.0, 0.8)}
      {sfx('glitch.wav', 0.02, 0.5)}
      {sfx('hit.wav', 1.0, 0.4)}
      {sfx('whoosh.wav', 2.65, 0.3)}
      {BUBBLES.map((b) => sfx('pop.wav', b.at, 0.4, 0.5))}
      {sfx('hit.wav', 4.75, 0.5)}
      {sfx('whoosh.wav', 5.8, 0.3)}
      <Sequence from={S(6.85)} durationInFrames={S(1.3)}><Audio src={staticFile('sfx/papers.mp3')} volume={(fr) => 0.25 * Math.min(1, fr / 8) * (1 - Math.max(0, (fr / 30 - 0.8) / 0.5))} /></Sequence>
      {sfx('boom.wav', 8.2, 0.55)}
      {sfx('whoosh.wav', 8.95, 0.3)}
      {sfx('hit.wav', 10.5, 0.45)}
      {sfx('riser.wav', 15.2, 0.3, 2.1)}
      {sfx('hit.wav', 16.25, 0.5)}
      {sfx('boom.wav', 17.25, 0.65)}
      {sfx('ding.wav', 19.1, 0.3)}
      {sfx('pop.wav', 21.0, 0.45, 0.5)}
      {sfx('whoosh.wav', 21.9, 0.25)}
      {sfx('ding.wav', 24.0, 0.4)}
      {sfx('whoosh.wav', 26.25, 0.25)}
      {sfx('shimmer.wav', 28.15, 0.45)}
    </AbsoluteFill>
  );
};
