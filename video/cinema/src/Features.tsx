import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, rnd, win } from './lib';
import { font } from './components';

/* "أفضل مميزات IVRA" — 60 s vertical, Anas voice (features/voice_raw.mp3, 57.6 s).
   Pain (the 10 PM rush, paper attendance, payday fights) → cost (guest gone, good employee gone, back to zero)
   → whisper turn ("what if all this was on your phone?") → IVRA reveal → 7 features on IVRA-styled screens
   (AI menu setup, daily drill + lesson, leaderboard, attendance file upload, payroll with who & why,
   monthly KPI + promotion exam, all branches) → outcome → CTA. All visuals are designed in code, no stock photos. */
export const FT_FPS = 30;
export const FT_DURATION = 60 * FT_FPS;
const V = 0.15;
const TEAL = '#00524F';
const TEAL2 = '#0b7a74';
const DEEP = '#011a18';
const AMBER = '#F5A623';
const INK = '#f6f1ea';
const RED = '#ff4b3e';
const CREAM = '#f4eee8';
const TXT = '#14302e';
const MUTED = '#6b7d7a';
const OK = '#1d8a55';

const Grain: React.FC<{ f: number; o?: number }> = ({ f, o = 0.2 }) => (
  <svg width="1080" height="1920" style={{ position: 'absolute', inset: 0, mixBlendMode: 'overlay', opacity: o, pointerEvents: 'none' }}>
    <filter id={`fg${f % 5}`}><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed={f % 5 + 30} /></filter>
    <rect width="1080" height="1920" filter={`url(#fg${f % 5})`} />
  </svg>
);

const Rise: React.FC<{ t: number; at: number; text: string; size: number; color?: string; glow?: string; stagger?: number; weight?: number }> = ({
  t, at, text, size, color = INK, glow, stagger = 0.06, weight = 900,
}) => (
  <div style={{ direction: 'rtl', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: `0 ${size * 0.25}px`, fontFamily: font, fontWeight: weight, fontSize: size, lineHeight: 1.22, color }}>
    {text.split(' ').map((w, i) => {
      const k = p(t, at + i * stagger, 0.4, 'out4');
      return (
        <span key={i} style={{ display: 'inline-block', opacity: k, transform: `translateY(${(1 - k) * size * 0.4}px)`, filter: k < 1 ? `blur(${(1 - k) * 10}px)` : undefined, textShadow: `0 6px 34px rgba(0,0,0,.55)${glow ? `, 0 0 ${size * 0.45}px ${glow}` : ''}` }}>{w}</span>
      );
    })}
  </div>
);
const Box: React.FC<{ top: number; o?: number; children: React.ReactNode; gap?: number }> = ({ top, o = 1, children, gap = 10 }) => (
  <div style={{ position: 'absolute', left: 50, right: 50, top, opacity: o, display: 'flex', flexDirection: 'column', alignItems: 'center', gap }}>{children}</div>
);
const Wordmark: React.FC<{ w: number; style?: React.CSSProperties }> = ({ w, style }) => (
  <Img src={staticFile('ivra-logo-white.png')} style={{ width: w, height: (w * 506) / 1529, ...style }} />
);
/* the IVRA dot-grid mark, drawn (3×3 teal grid, top-right empty, amber dot breaking out) */
const DotMark: React.FC<{ s: number; t: number; at: number; light?: boolean }> = ({ s, t, at, light }) => {
  const g = s / 3;
  return (
    <div style={{ position: 'relative', width: s * 1.25, height: s * 1.25 }}>
      {Array.from({ length: 9 }, (_, i) => {
        const r = Math.floor(i / 3);
        const c = i % 3;
        if (r === 0 && c === 2) return null;
        const k = p(t, at + i * 0.035, 0.35, 'back');
        return <div key={i} style={{ position: 'absolute', left: c * g + g * 0.14, top: s * 0.25 + r * g + g * 0.14, width: g * 0.72, height: g * 0.72, borderRadius: '50%', background: light ? '#fff' : TEAL, ...(k < 1 ? { opacity: k, transform: `scale(${k})` } : {}) }} />;
      })}
      {(() => {
        const k = p(t, at + 0.4, 0.5, 'back');
        return <div style={{ position: 'absolute', left: 2 * g + g * 0.3, top: lerp(s * 0.25 + g * 0.14, g * 0.05, k), width: g * 0.72, height: g * 0.72, borderRadius: '50%', background: AMBER, opacity: Math.min(1, k * 2), boxShadow: `0 0 ${g * 0.6}px rgba(245,166,35,.7)` }} />;
      })()}
    </div>
  );
};

/* ───────── shared bits for the dark pain scenes ───────── */
const DarkBg: React.FC<{ t: number; tint?: string }> = ({ t, tint = 'rgba(255,75,62,.18)' }) => (
  <AbsoluteFill style={{ background: `radial-gradient(90% 60% at 50% ${40 + Math.sin(t * 0.7) * 6}%, ${tint} 0%, transparent 70%), linear-gradient(#0a0d0d, #000)` }} />
);
const Toast: React.FC<{ k: number; title: string; body: string; color: string; time: string; y: number; tilt: number }> = ({ k, title, body, color, time, y, tilt }) => (
  <div style={{ position: 'absolute', left: 90, right: 90, top: y, opacity: Math.min(1, k * 1.6), transform: `translateY(${(1 - k) * -120}px) rotate(${tilt}deg) scale(${lerp(0.9, 1, k)})`, padding: '22px 26px', borderRadius: 30, background: 'rgba(255,255,255,.93)', boxShadow: '0 24px 60px rgba(0,0,0,.55)', direction: 'rtl', fontFamily: font, display: 'flex', gap: 18, alignItems: 'center' }}>
    <div style={{ width: 64, height: 64, borderRadius: 18, background: color, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 38, fontWeight: 900 }}>!</div>
    <div style={{ flex: 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 30, fontWeight: 900, color: '#1b1712' }}><span>{title}</span><span style={{ fontSize: 22, color: '#8a817a', fontWeight: 700 }}>{time}</span></div>
      <div style={{ fontSize: 27, fontWeight: 700, color: '#4d4640', marginTop: 2 }}>{body}</div>
    </div>
  </div>
);

/* ───────── 1 · hook: 10 PM, the rush, you are putting out fires ───────── */
const TOASTS = [
  { at: 1.75, title: 'ترابيزة 7', body: 'مستنيين الطلب من 25 دقيقة', color: RED, time: 'دلوقتي' },
  { at: 2.1, title: 'الصالة', body: 'كريم مجاش النهارده', color: '#e8892b', time: 'دلوقتي' },
  { at: 2.45, title: 'الكاشير', body: 'الحساب مش مظبوط', color: RED, time: 'دلوقتي' },
  { at: 2.8, title: 'ضيف', body: 'عاوز يكلم المدير حالًا', color: '#c0392b', time: 'دلوقتي' },
];
const Hook: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const hit = Math.max(0, 1 - t / 0.4);
  const shake = t > 3.6 && t < 4.3 ? Math.sin(f * 7) * 7 : 0;
  const pulse = 0.5 + 0.5 * Math.sin(t * 9);
  return (
    <AbsoluteFill style={{ transform: `translate(${shake}px, ${-shake * 0.5}px)` }}>
      <DarkBg t={t} tint={`rgba(255,75,62,${0.12 + (t > 1.7 ? pulse * 0.12 : 0)})`} />
      <Box top={150} o={win(t, 0, 4.3, 0.01, 0.15)} gap={0}>
        <div style={{ fontFamily: font, fontWeight: 900, fontSize: 230, color: INK, direction: 'ltr', letterSpacing: 4, transform: `scale(${lerp(1.25, 1, p(t, 0, 0.5, 'out4'))})`, textShadow: '0 0 60px rgba(255,75,62,.45)' }}>
          10:00<span style={{ fontSize: 90, color: RED, marginLeft: 14 }}>PM</span>
        </div>
        <Rise t={t} at={1.75} text="الصالة مليانة…" size={74} weight={800} color="rgba(246,241,234,.85)" />
      </Box>
      {TOASTS.map((x, i) => (
        <Toast key={i} k={p(t, x.at, 0.4, 'back')} title={x.title} body={x.body} color={x.color} time={x.time} y={700 + i * 190} tilt={(rnd(i + 3) - 0.5) * 4} />
      ))}
      <Box top={1540} o={win(t, 2.95, 4.35, 0.12, 0.12)}>
        <Rise t={t} at={2.98} text="وإنت بتطفّي" size={92} />
        <Rise t={t} at={3.65} text="حرايق!" size={170} color={AMBER} glow="rgba(255,90,40,.75)" />
      </Box>
      <AbsoluteFill style={{ background: '#fff', opacity: hit * 0.5 }} />
      <Grain f={f} o={0.22} />
    </AbsoluteFill>
  );
};

/* ───────── 2 · the daily pain: menu, paper attendance, payday fights ───────── */
const Pain: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const a1 = t < 6.0;
  const a2 = t >= 5.95 && t < 7.05;
  const a3 = t >= 7.0;
  return (
    <AbsoluteFill>
      <DarkBg t={t} tint="rgba(245,166,35,.12)" />
      {a1 && (
        <AbsoluteFill style={{ opacity: win(t, 4.35, 6.05, 0.1, 0.1) }}>
          <Box top={260}><Rise t={t} at={4.6} text="ويتر مش عارف المنيو…" size={86} /></Box>
          <div style={{ position: 'absolute', right: 110, top: 760, maxWidth: 760, padding: '30px 44px', borderRadius: '44px 44px 8px 44px', background: '#fff', fontFamily: font, fontWeight: 900, fontSize: 62, color: '#1b1712', direction: 'rtl', boxShadow: '0 30px 70px rgba(0,0,0,.5)', opacity: p(t, 4.5, 0.3), transform: `scale(${lerp(0.6, 1, p(t, 4.5, 0.4, 'back'))})` }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#8a817a' }}>الضيف</div>
            «الطبق ده فيه إيه؟»
          </div>
          <div style={{ position: 'absolute', left: 110, top: 1110, padding: '30px 44px', borderRadius: '44px 44px 44px 8px', background: '#2b2f31', fontFamily: font, fontWeight: 900, fontSize: 62, color: INK, direction: 'rtl', boxShadow: '0 30px 70px rgba(0,0,0,.5)', opacity: p(t, 5.0, 0.3), transform: `scale(${lerp(0.6, 1, p(t, 5.0, 0.4, 'back'))})` }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#9aa3a1' }}>الويتر</div>
            «ثانية… أسأل»
          </div>
        </AbsoluteFill>
      )}
      {a2 && (
        <AbsoluteFill style={{ opacity: win(t, 5.95, 7.08, 0.08, 0.08) }}>
          <Box top={230}><Rise t={t} at={6.0} text="حضور على ورق…" size={96} /></Box>
          <div style={{ position: 'absolute', left: 150, right: 150, top: 560, height: 1000, background: '#efe7d6', borderRadius: 8, boxShadow: '0 40px 90px rgba(0,0,0,.6)', transform: `rotate(${lerp(-8, -3, p(t, 5.95, 0.5, 'out4'))}deg) translateY(${(1 - p(t, 5.95, 0.45, 'out4')) * 500}px)`, padding: '40px 44px', direction: 'rtl', fontFamily: "'Amiri', serif", overflow: 'hidden' }}>
            <div style={{ fontSize: 44, fontWeight: 700, color: '#3b3226', borderBottom: '3px solid #b9ab92', paddingBottom: 10 }}>كشف حضور — شهر 12</div>
            {['أحمد', 'كريم', 'منة', 'يوسف', 'سارة', 'محمود', 'هدى', 'عمر'].map((n, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', height: 104, borderBottom: '2px solid #d3c7b0', fontSize: 40, color: '#3b3226' }}>
                <span style={{ width: 150 }}>{n}</span>
                {Array.from({ length: 9 }, (_, j) => (
                  <span key={j} style={{ width: 52, textAlign: 'center', fontSize: 38, color: (i * 9 + j) % 7 === 3 ? '#b22' : '#3b3226', transform: `rotate(${(rnd(i * 9 + j) - 0.5) * 30}deg)`, display: 'inline-block' }}>{(i * 9 + j) % 7 === 3 ? '✗' : (i * 9 + j) % 11 === 5 ? '؟' : '✓'}</span>
                ))}
              </div>
            ))}
            <div style={{ position: 'absolute', left: 120, top: 480, width: 210, height: 210, borderRadius: '50%', border: '14px solid rgba(120,72,30,.22)' }} />
          </div>
        </AbsoluteFill>
      )}
      {a3 && (
        <AbsoluteFill style={{ opacity: win(t, 7.0, 9.3, 0.08, 0.1), transform: t > 7.8 && t < 8.4 ? `translateX(${Math.sin(f * 6) * 6}px)` : undefined }}>
          <Box top={200}>
            <Rise t={t} at={7.1} text="وآخر الشهر" size={86} weight={800} color="rgba(246,241,234,.85)" />
            <Rise t={t} at={7.8} text="خناقة على كل خصم" size={104} color={RED} glow="rgba(255,75,62,.5)" />
          </Box>
          <div style={{ position: 'absolute', left: 170, right: 170, top: 760, padding: '36px 44px', borderRadius: 16, background: '#f3eee2', boxShadow: '0 40px 100px rgba(0,0,0,.7)', direction: 'rtl', fontFamily: font, transform: `rotate(-3deg) translateY(${(1 - p(t, 7.05, 0.4, 'out4')) * 700}px)` }}>
            <div style={{ fontWeight: 800, fontSize: 38, color: '#6b5a44', borderBottom: '3px dashed #c9bba3', paddingBottom: 8, marginBottom: 12 }}>قبض شهر ديسمبر</div>
            {[['المرتب', '6,000'], ['خصم', '−600'], ['الصافي', '5,400']].map(([k, v], i) => (
              <div key={i} style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 48, color: i === 1 ? RED : '#2b2418', padding: '8px 0' }}>
                <span>{k}{i === 1 ? ' … ليه؟' : ''}</span><span style={{ direction: 'ltr' }}>{v}</span>
                {i === 1 && t > 8.6 && <div style={{ position: 'absolute', left: -30, right: -30, top: -8, bottom: -8, border: `6px solid ${RED}`, borderRadius: '50%', transform: `rotate(-2deg) scale(${lerp(1.3, 1, p(t, 8.6, 0.3, 'back'))})` }} />}
              </div>
            ))}
          </div>
          {[{ at: 7.9, x: 80, y: 1330, s: '«مين خصملي؟!»', r: -5 }, { at: 8.25, x: 470, y: 1480, s: '«أنا جيت اليوم ده!»', r: 4 }, { at: 8.6, x: 140, y: 1640, s: '«مفيش ورق يثبت»', r: -2 }].map((b, i) => {
            const k = p(t, b.at, 0.3, 'back');
            return <div key={i} style={{ position: 'absolute', left: b.x, top: b.y, opacity: Math.min(1, k * 1.5), transform: `scale(${lerp(0.4, 1, k)}) rotate(${b.r}deg)`, padding: '16px 30px', borderRadius: 30, background: i === 2 ? '#2b2f31' : '#fff', color: i === 2 ? INK : '#1b1712', fontFamily: font, fontWeight: 900, fontSize: 48, direction: 'rtl', boxShadow: '0 20px 50px rgba(0,0,0,.5)' }}>{b.s}</div>;
          })}
        </AbsoluteFill>
      )}
      <Grain f={f} o={0.22} />
    </AbsoluteFill>
  );
};

/* ───────── 3 · the cost you pay ───────── */
const LOSSES = [
  { at: 11.05, txt: 'ضيف مش راجع', sub: 'الضيف مش بيشتكي… بيمشي ومش بيرجع' },
  { at: 12.15, txt: 'موظف كويس بيمشي', sub: 'ومعاه كل اللي اتعلمه عندك' },
  { at: 13.8, txt: 'واحد جديد… من الصفر', sub: 'وتعيد التدريب من الأول' },
];
const Cost: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const reset = p(t, 15.2, 0.6, 'inOut');
  return (
    <AbsoluteFill>
      <DarkBg t={t} tint="rgba(255,75,62,.16)" />
      <Box top={200} o={win(t, 9.3, 16.45, 0.12, 0.15)}>
        <Rise t={t} at={9.33} text="والتمن" size={100} weight={800} color="rgba(246,241,234,.85)" />
        <Rise t={t} at={9.9} text="بتدفعه إنت" size={140} color={RED} glow="rgba(255,75,62,.5)" />
      </Box>
      {LOSSES.map((l, i) => {
        const k = p(t, l.at, 0.45, 'out4');
        return (
          <div key={i} style={{ position: 'absolute', left: 80, right: 80, top: 640 + i * 270, opacity: k, transform: `translateX(${(1 - k) * -160}px)`, padding: '28px 34px', borderRadius: 30, background: 'rgba(255,255,255,.06)', border: '2px solid rgba(255,75,62,.35)', boxShadow: '0 20px 50px rgba(0,0,0,.45)', direction: 'rtl', fontFamily: font, display: 'flex', alignItems: 'center', gap: 26 }}>
            <div style={{ width: 92, height: 92, borderRadius: 24, background: 'rgba(255,75,62,.16)', color: RED, fontSize: 70, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>−</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 58, fontWeight: 900, color: INK }}>{l.txt}</div>
              <div style={{ fontSize: 30, fontWeight: 700, color: 'rgba(246,241,234,.6)' }}>{l.sub}</div>
              {i === 2 && (
                <div style={{ marginTop: 14, height: 18, borderRadius: 999, background: 'rgba(255,255,255,.1)', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${lerp(100, 3, reset)}%`, background: reset > 0.5 ? RED : TEAL2, borderRadius: 999 }} />
                </div>
              )}
            </div>
          </div>
        );
      })}
      <Box top={1560} o={win(t, 15.3, 16.45, 0.15, 0.12)}>
        <div style={{ fontFamily: font, fontWeight: 900, fontSize: 64, color: RED, direction: 'rtl' }}>وتبدأ من الأول… تاني</div>
      </Box>
      <Grain f={f} o={0.22} />
    </AbsoluteFill>
  );
};

/* ───────── 4 · the whisper: what if all of this was on your phone? ───────── */
const Whisper: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const ph = p(t, 17.0, 1.6, 'inOut');
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <div style={{ position: 'absolute', left: 340, top: 640, width: 400, height: 760, borderRadius: 64, border: `4px solid rgba(11,122,116,${0.2 + ph * 0.7})`, boxShadow: `0 0 ${40 + ph * 120}px rgba(11,122,116,${ph * 0.55}), inset 0 0 ${ph * 90}px rgba(11,122,116,${ph * 0.35})`, transform: `scale(${lerp(0.85, 1.02, ph)})` }} />
      <Box top={260} o={win(t, 16.45, 18.85, 0.2, 0.12)}>
        <Rise t={t} at={16.5} text="طب لو كل ده…" size={96} weight={800} color="rgba(246,241,234,.85)" stagger={0.12} />
      </Box>
      <Box top={1500} o={win(t, 17.75, 18.85, 0.15, 0.1)}>
        <Rise t={t} at={17.8} text="في موبايلك؟" size={130} color="#7fe0d6" glow="rgba(11,122,116,.8)" />
      </Box>
      <Grain f={f} o={0.18} />
    </AbsoluteFill>
  );
};

/* ───────── 5 · features on the phone (site style: cream canvas, glass cards, teal & amber) ───────── */
const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ margin: '18px 22px 0', background: 'rgba(255,255,255,.85)', border: '1.5px solid rgba(255,255,255,.9)', borderRadius: 26, padding: '20px 22px', boxShadow: '0 10px 30px -14px rgba(0,82,79,.35), inset 0 1px 0 rgba(255,255,255,.7)', ...style }}>{children}</div>
);
const Header: React.FC<{ title: string; sub: string }> = ({ title, sub }) => (
  <div style={{ background: `linear-gradient(135deg, ${TEAL}, ${TEAL2})`, padding: '64px 30px 26px', color: '#fff', borderRadius: '0 0 34px 34px' }}>
    <div style={{ fontSize: 24, fontWeight: 700, opacity: 0.8 }}>{sub}</div>
    <div style={{ fontSize: 40, fontWeight: 900, marginTop: 2 }}>{title}</div>
  </div>
);
const Chip: React.FC<{ c: string; bg: string; children: React.ReactNode }> = ({ c, bg, children }) => (
  <span style={{ color: c, background: bg, padding: '5px 14px', borderRadius: 999, fontSize: 21, fontWeight: 800 }}>{children}</span>
);

/* F1 · AI builds the training from the menu */
const ScrAI: React.FC<{ t: number }> = ({ t }) => {
  const up = p(t, 19.8, 0.9, 'inOut');
  const scan = t > 20.7 && t < 21.6;
  const rows = [
    { at: 21.6, k: 'أصناف المنيو', v: 142 },
    { at: 21.95, k: 'أسئلة تدريب', v: 380 },
    { at: 22.3, k: 'قواعد الشغل', v: 24 },
  ];
  return (
    <>
      <Header title="جهّز مطعمك" sub="الذكاء الاصطناعي" />
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 74, height: 90, borderRadius: 12, background: '#c0392b', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 900 }}>PDF</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 30, fontWeight: 900, color: TXT }}>منيو المطعم</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: MUTED }}>{up < 1 ? `بيترفع… ${Math.round(up * 100)}%` : scan ? 'بيقرا الأصناف والأسعار…' : '✓ اتقرا'}</div>
          </div>
        </div>
        <div style={{ marginTop: 18, height: 14, borderRadius: 999, background: '#e3ebe9', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${up * 100}%`, background: scan ? `linear-gradient(90deg, ${TEAL2}, ${AMBER}, ${TEAL2})` : TEAL2, backgroundSize: '200% 100%', backgroundPosition: `${(t * 200) % 200}% 0` }} />
        </div>
      </Card>
      {rows.map((r, i) => {
        const k = p(t, r.at, 0.4, 'out4');
        const n = Math.round(lerp(0, r.v, p(t, r.at, 0.8, 'out')));
        return (
          <Card key={i} style={{ opacity: k, transform: k < 1 ? `translateY(${(1 - k) * 60}px)` : undefined, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 30, fontWeight: 800, color: TXT }}>{r.k}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 44, fontWeight: 900, color: TEAL, direction: 'ltr' }}>{n}</span>
              <Chip c={OK} bg="#e3f4ea">جاهز ✓</Chip>
            </span>
          </Card>
        );
      })}
      <Card style={{ opacity: p(t, 22.7, 0.4), background: '#fff6e6', border: `1.5px solid ${AMBER}` }}>
        <div style={{ fontSize: 26, fontWeight: 900, color: '#8a5a00' }}>التدريب متفصّل على مطعمك إنت</div>
        <div style={{ fontSize: 22, fontWeight: 700, color: '#9a7a40' }}>مش كلام عام من النت</div>
      </Card>
    </>
  );
};

/* F2 · the daily drill, and the lesson right after a wrong answer */
const OPTS = ['أرز وكريمة ومشروم وبارميزان', 'مكرونة وصوص طماطم', 'أرز بسمتي وخضار', 'بطاطس وجبنة شيدر'];
const ScrDrill: React.FC<{ t: number }> = ({ t }) => {
  const left = Math.max(0, 20 - Math.floor((t - 23.6) * 2.2));
  const picked = t > 27.6;
  const reveal = t > 27.9;
  const lesson = p(t, 28.15, 0.5, 'out4');
  return (
    <>
      <Header title="تدريب النهارده" sub="سؤال 3 من 5 · ويتر" />
      <Card style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <div style={{ position: 'relative', width: 96, height: 96, flexShrink: 0 }}>
          <svg width="96" height="96"><circle cx="48" cy="48" r="40" stroke="#e3ebe9" strokeWidth="10" fill="none" /><circle cx="48" cy="48" r="40" stroke={left < 8 ? RED : AMBER} strokeWidth="10" fill="none" strokeDasharray={251} strokeDashoffset={251 * (1 - left / 20)} transform="rotate(-90 48 48)" strokeLinecap="round" /></svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, fontWeight: 900, color: TXT }}>{left}</div>
        </div>
        <div style={{ fontSize: 31, fontWeight: 900, color: TXT, lineHeight: 1.35 }}>«الريزوتو بالمشروم» فيه إيه؟</div>
      </Card>
      {OPTS.map((o, i) => {
        const wrong = i === 2;
        const right = i === 0;
        const bg = reveal && right ? '#e3f4ea' : picked && wrong ? '#ffe3e0' : 'rgba(255,255,255,.85)';
        const bd = reveal && right ? OK : picked && wrong ? RED : 'rgba(0,82,79,.12)';
        return (
          <Card key={i} style={{ padding: '18px 22px', background: bg, border: `2.5px solid ${bd}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 27, fontWeight: 800, color: TXT }}>{o}</span>
            {reveal && right && <span style={{ fontSize: 30, fontWeight: 900, color: OK }}>✓</span>}
            {picked && wrong && <span style={{ fontSize: 30, fontWeight: 900, color: RED }}>✗</span>}
          </Card>
        );
      })}
      <div style={{ position: 'absolute', left: 16, right: 16, bottom: 22, padding: '24px 26px', borderRadius: 30, background: '#fff', boxShadow: '0 -10px 40px rgba(0,0,0,.18)', borderTop: `8px solid ${TEAL}`, transform: `translateY(${(1 - lesson) * 420}px)` }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: TEAL }}>الدرس · في ساعتها</div>
        <div style={{ fontSize: 31, fontWeight: 900, color: TXT, marginTop: 4 }}>مكونات الريزوتو وإزاي تشرحها للضيف</div>
        <div style={{ marginTop: 14, display: 'inline-block', padding: '10px 26px', borderRadius: 999, background: TEAL, color: '#fff', fontSize: 24, fontWeight: 900 }}>ذاكر دقيقة</div>
      </div>
    </>
  );
};

/* F3 · points & leaderboard */
const BOARD = [
  { n: 'منة', pos: 'كابتن', s: 1240 },
  { n: 'أحمد', pos: 'ويتر', s: 1180 },
  { n: 'سارة', pos: 'كاشير', s: 1105 },
  { n: 'يوسف', pos: 'ويتر', s: 990 },
  { n: 'كريم', pos: 'باريستا', s: 940 },
];
const ScrBoard: React.FC<{ t: number }> = ({ t }) => {
  const climb = p(t, 30.9, 0.9, 'inOut');
  const ahmed = 1180 + Math.round(120 * p(t, 30.6, 1.2, 'out'));
  const ROW = 116;
  return (
    <>
      <Header title="لوحة الأبطال" sub="ديسمبر · كل الفريق" />
      <div style={{ position: 'relative', height: 5 * ROW + 20, margin: '10px 0 0' }}>
        {BOARD.map((b, i) => {
          let y = i * ROW;
          if (i === 0) y = lerp(0, ROW, climb);
          if (i === 1) y = lerp(ROW, 0, climb);
          const isA = i === 1;
          const rank = i === 0 ? (climb > 0.5 ? 2 : 1) : i === 1 ? (climb > 0.5 ? 1 : 2) : i + 1;
          return (
            <div key={i} style={{ position: 'absolute', left: 22, right: 22, top: y + 18, height: ROW - 16, borderRadius: 24, background: isA ? '#fff6e6' : 'rgba(255,255,255,.88)', border: `2px solid ${isA ? AMBER : 'rgba(0,82,79,.1)'}`, boxShadow: isA ? '0 14px 30px rgba(245,166,35,.25)' : '0 8px 20px -12px rgba(0,82,79,.3)', display: 'flex', alignItems: 'center', gap: 16, padding: '0 20px', zIndex: isA ? 2 : 1 }}>
              <div style={{ width: 54, height: 54, borderRadius: '50%', background: rank === 1 ? AMBER : '#e3ebe9', color: rank === 1 ? '#14110b' : TXT, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, fontWeight: 900 }}>{rank}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 30, fontWeight: 900, color: TXT }}>{b.n}</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: MUTED }}>{b.pos}</div>
              </div>
              <div style={{ fontSize: 32, fontWeight: 900, color: TEAL, direction: 'ltr' }}>{(isA ? ahmed : b.s).toLocaleString('en-US')}</div>
            </div>
          );
        })}
      </div>
      <Card style={{ display: 'flex', gap: 12, flexWrap: 'wrap', opacity: p(t, 31.9, 0.4) }}>
        <Chip c="#8a5a00" bg="#fff1d6">7 أيام ورا بعض</Chip>
        <Chip c={TEAL} bg="#dff0ee">خبير المنيو</Chip>
        <Chip c={OK} bg="#e3f4ea">+120 نقطة النهارده</Chip>
      </Card>
    </>
  );
};

/* F4 · supervisor uploads the attendance file, the rest is computed */
const ScrAtt: React.FC<{ t: number }> = ({ t }) => {
  const up = p(t, 34.0, 1.1, 'inOut');
  const cal = t >= 35.25;
  return (
    <>
      <Header title="حضور ديسمبر" sub="المشرف · قسم الصالة" />
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 70, height: 84, borderRadius: 12, background: '#1d7a45', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 900 }}>XLS</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 29, fontWeight: 900, color: TXT }}>ملف الحضور</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: up < 1 ? MUTED : OK }}>{up < 1 ? `بيترفع… ${Math.round(up * 100)}%` : '✓ اترفع · رفعه: المشرف'}</div>
          </div>
        </div>
        <div style={{ marginTop: 16, height: 12, borderRadius: 999, background: '#e3ebe9', overflow: 'hidden' }}><div style={{ height: '100%', width: `${up * 100}%`, background: TEAL2 }} /></div>
      </Card>
      {cal && (
        <Card>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 7 }}>
            {Array.from({ length: 28 }, (_, i) => {
              const d = i + 1;
              const k = p(t, 35.3 + i * 0.04, 0.2, 'out');
              const off = [6, 13, 20, 27].includes(d);
              const ex = d === 16;
              return <div key={i} style={{ height: 50, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 21, fontWeight: 800, background: ex ? '#e8eefc' : off ? '#fff1d6' : '#e6f4ea', color: ex ? '#3156b8' : off ? '#a36a00' : OK, ...(k < 1 ? { opacity: k, transform: `scale(${lerp(0.5, 1, k)})` } : {}) }}>{d}</div>;
            })}
          </div>
        </Card>
      )}
      {[
        { at: 35.5, k: 'الإجازات', v: '4 من 4', c: '#a36a00', bg: '#fff1d6' },
        { at: 36.05, k: 'غياب بإذن', v: 'يوم 16', c: '#3156b8', bg: '#e8eefc' },
        { at: 36.6, k: 'الخصم', v: 'يوم واحد', c: RED, bg: '#ffe3e0' },
      ].map((r, i) => {
        const k = p(t, r.at, 0.35, 'out4');
        return (
          <Card key={i} style={{ padding: '16px 22px', opacity: k, transform: k < 1 ? `translateX(${(1 - k) * -80}px)` : undefined, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 28, fontWeight: 800, color: TXT }}>{r.k}</span>
            <Chip c={r.c} bg={r.bg}>{r.v}</Chip>
          </Card>
        );
      })}
      <div style={{ textAlign: 'center', marginTop: 16, fontSize: 25, fontWeight: 900, color: TEAL, opacity: p(t, 37.2, 0.3) }}>✓ اتحسب لوحده</div>
    </>
  );
};

/* F5 · the payslip, every deduction with who & why */
const ScrPay: React.FC<{ t: number }> = ({ t }) => {
  const net = p(t, 40.4, 0.9, 'out');
  const open = p(t, 41.1, 0.45, 'out4');
  const lines = [
    { at: 38.32, k: 'المرتب', v: '6,000', c: TXT },
    { at: 39.3, k: 'حافز التدريب', v: '+500', c: OK },
    { at: 39.75, k: 'سلفة', v: '−1,000', c: RED },
    { at: 40.2, k: 'خصم غياب بإذن', v: '−200', c: RED },
  ];
  return (
    <>
      <div style={{ background: `linear-gradient(135deg, ${TEAL}, ${TEAL2})`, padding: '64px 30px 26px', color: '#fff', borderRadius: '0 0 34px 34px' }}>
        <div style={{ fontSize: 24, fontWeight: 700, opacity: 0.8 }}>قبض ديسمبر · صافي</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{ fontSize: 76, fontWeight: 900, direction: 'ltr' }}>{net > 0 ? Math.round(lerp(0, 5300, net)).toLocaleString('en-US') : '—'}</span>
          <span style={{ fontSize: 28, fontWeight: 700, opacity: 0.85 }}>ج.م</span>
        </div>
      </div>
      <Card style={{ padding: '10px 22px' }}>
        {lines.map((l, i) => {
          const k = p(t, l.at, 0.3, 'out');
          return (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '14px 0', borderBottom: i < 3 ? '1.5px solid #e6ecea' : 'none', fontSize: 30, fontWeight: 800, color: TXT, opacity: k }}>
              <span>{l.k}</span><span style={{ color: l.c, direction: 'ltr', fontWeight: 900 }}>{l.v}</span>
            </div>
          );
        })}
      </Card>
      <Card style={{ borderRight: `8px solid ${RED}`, opacity: open, transform: open < 1 ? `translateY(${(1 - open) * 60}px)` : undefined }}>
        <div style={{ fontSize: 28, fontWeight: 900, color: TXT }}>خصم غياب بإذن · يوم 16</div>
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', opacity: p(t, 41.7, 0.3) }}>
            <span style={{ fontSize: 22, fontWeight: 700, color: MUTED, width: 70 }}>مين:</span>
            <span style={{ fontSize: 23, fontWeight: 900, color: '#14110b', background: AMBER, padding: '5px 14px', borderRadius: 12 }}>مدير الصالة</span>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', opacity: p(t, 42.6, 0.3) }}>
            <span style={{ fontSize: 22, fontWeight: 700, color: MUTED, width: 70 }}>ليه:</span>
            <span style={{ fontSize: 23, fontWeight: 800, color: TXT }}>إذن امتحان · من ملف الحضور</span>
          </div>
        </div>
      </Card>
    </>
  );
};

/* F6 · monthly KPI and the promotion exam */
const ScrKpi: React.FC<{ t: number }> = ({ t }) => {
  const score = p(t, 43.8, 1.2, 'out');
  const bars = [
    { k: 'التدريب اليومي', v: 92 },
    { k: 'الحضور', v: 95 },
    { k: 'تقييم المشرف', v: 80 },
  ];
  const pass = p(t, 45.6, 0.5, 'back');
  return (
    <>
      <Header title="تقييم ديسمبر" sub="أحمد · ويتر" />
      <Card style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
        <div style={{ position: 'relative', width: 150, height: 150, flexShrink: 0 }}>
          <svg width="150" height="150"><circle cx="75" cy="75" r="62" stroke="#e3ebe9" strokeWidth="16" fill="none" /><circle cx="75" cy="75" r="62" stroke={TEAL2} strokeWidth="16" fill="none" strokeDasharray={390} strokeDashoffset={390 * (1 - 0.88 * score)} transform="rotate(-90 75 75)" strokeLinecap="round" /></svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 50, fontWeight: 900, color: TXT, direction: 'ltr' }}>{Math.round(88 * score)}</div>
        </div>
        <div>
          <div style={{ fontSize: 30, fontWeight: 900, color: TXT }}>الـKPI الشهري</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: MUTED }}>بيتحسب لوحده من أرقام الشهر</div>
        </div>
      </Card>
      <Card>
        {bars.map((b, i) => {
          const k = p(t, 44.2 + i * 0.2, 0.8, 'out');
          return (
            <div key={i} style={{ marginBottom: i < 2 ? 14 : 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 24, fontWeight: 800, color: TXT }}><span>{b.k}</span><span style={{ direction: 'ltr' }}>{Math.round(b.v * k)}%</span></div>
              <div style={{ marginTop: 6, height: 14, borderRadius: 999, background: '#e3ebe9', overflow: 'hidden' }}><div style={{ height: '100%', width: `${b.v * k}%`, background: i === 2 ? AMBER : TEAL2, borderRadius: 999 }} /></div>
            </div>
          );
        })}
      </Card>
      <Card style={{ background: '#e8f5ee', border: `2px solid ${OK}`, opacity: Math.min(1, pass * 1.5), transform: pass < 1 ? `scale(${lerp(0.7, 1, pass)})` : undefined }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: OK }}>امتحان الترقية</div>
        <div style={{ fontSize: 32, fontWeight: 900, color: TXT }}>ناجح ✓ · جاهز لكابتن</div>
      </Card>
    </>
  );
};

const PHONE_SCREENS: { a: number; b: number; C: React.FC<{ t: number }> }[] = [
  { a: 19.6, b: 23.5, C: ScrAI },
  { a: 23.5, b: 29.1, C: ScrDrill },
  { a: 29.1, b: 33.75, C: ScrBoard },
  { a: 33.75, b: 38.25, C: ScrAtt },
  { a: 38.25, b: 43.6, C: ScrPay },
  { a: 43.6, b: 47.7, C: ScrKpi },
];
const CAPS = [
  { a: 19.72, b: 23.5, l1: 'ارفع المنيو', l2: 'والـAI يجهّز التدريب' },
  { a: 23.55, b: 29.1, l1: 'كل يوم من موبايله', l2: 'ولو غلط… الدرس قدامه' },
  { a: 29.15, b: 33.75, l1: 'نقاط ولوحة أبطال', l2: 'بيتدرّب لأنه عايز' },
  { a: 33.8, b: 38.25, l1: 'المشرف يرفع ملف الحضور', l2: 'والباقي بيتحسب لوحده' },
  { a: 38.3, b: 43.6, l1: 'القبض جاهز', l2: 'كل خصم: مين عمله وليه' },
  { a: 43.65, b: 47.7, l1: 'تقييم شهري بالأرقام', l2: 'تعرف مين يستاهل يكبر' },
  { a: 47.72, b: 50.3, l1: 'كل فروعك', l2: 'في لوحة واحدة' },
];
const PW = 600;
const PH = 1110;

/* F7 · all branches on one board (desktop panel) */
const BRANCHES = [
  { n: 'فرع المعادي', s: 91, st: 46 },
  { n: 'فرع مدينة نصر', s: 84, st: 38 },
  { n: 'فرع الشيخ زايد', s: 77, st: 29 },
];
const Branches: React.FC<{ t: number }> = ({ t }) => {
  const k = p(t, 47.7, 0.6, 'out4');
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: 560, height: 1060, borderRadius: 36, overflow: 'hidden', background: CREAM, boxShadow: '0 60px 120px rgba(0,0,0,.55)', opacity: k, transform: `translateY(${(1 - k) * 300}px) scale(${lerp(0.9, 1, k)})`, direction: 'rtl', fontFamily: font }}>
      <div style={{ display: 'flex', height: '100%' }}>
        <div style={{ width: 210, background: 'linear-gradient(#0b3d3a, #082826)', padding: '40px 20px', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <DotMark s={70} t={t} at={47.8} light />
          {['الرئيسية', 'الفروع', 'الفريق', 'المرتبات', 'التقارير'].map((x, i) => (
            <div key={i} style={{ fontSize: 24, fontWeight: 800, color: i === 1 ? '#14110b' : 'rgba(255,255,255,.75)', background: i === 1 ? AMBER : 'transparent', padding: '10px 14px', borderRadius: 14 }}>{x}</div>
          ))}
        </div>
        <div style={{ flex: 1, padding: '40px 30px' }}>
          <div style={{ fontSize: 40, fontWeight: 900, color: TXT }}>كل الفروع</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: MUTED, marginBottom: 20 }}>ديسمبر · 113 موظف</div>
          {BRANCHES.map((b, i) => {
            const kk = p(t, 48.1 + i * 0.3, 0.4, 'out4');
            return (
              <div key={i} style={{ marginBottom: 20, padding: '22px 24px', borderRadius: 26, background: 'rgba(255,255,255,.85)', border: '1.5px solid #fff', boxShadow: '0 10px 30px -14px rgba(0,82,79,.35)', opacity: kk, transform: kk < 1 ? `translateX(${(1 - kk) * -60}px)` : undefined }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 30, fontWeight: 900, color: TXT }}>{b.n}</span>
                  <span style={{ fontSize: 40, fontWeight: 900, color: TEAL, direction: 'ltr' }}>{Math.round(b.s * p(t, 48.2 + i * 0.3, 0.8))}%</span>
                </div>
                <div style={{ fontSize: 21, fontWeight: 700, color: MUTED }}>{b.st} موظف · KPI الفرع</div>
                <div style={{ marginTop: 10, height: 12, borderRadius: 999, background: '#e3ebe9', overflow: 'hidden' }}><div style={{ height: '100%', width: `${b.s * p(t, 48.2 + i * 0.3, 0.8)}%`, background: i === 0 ? TEAL2 : i === 1 ? '#2a9d8f' : AMBER }} /></div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const Feat: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const boom = Math.max(0, 1 - Math.abs(t - 18.9) / 0.25);
  const reveal = t < 19.75;
  const ph = p(t, 19.5, 0.6, 'out4');
  const phoneOut = p(t, 47.55, 0.4, 'in');
  const scr = PHONE_SCREENS.find((s) => t >= s.a && t < s.b) ?? PHONE_SCREENS[PHONE_SCREENS.length - 1];
  const swap = Math.min(p(t, scr.a, 0.18), 1);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(90% 60% at 50% 58%, ${TEAL2} 0%, ${TEAL} 45%, #012624 100%)` }}>
      {/* soft dot grid like the logo */}
      <AbsoluteFill style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,.07) 3px, transparent 3.5px)', backgroundSize: '60px 60px', backgroundPosition: `0 ${(t * 12) % 60}px` }} />
      {reveal ? (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 40 }}>
          <Wordmark w={720} style={{ opacity: p(t, 18.88, 0.2), transform: `scale(${lerp(1.5, 1, p(t, 18.88, 0.55, 'out4'))})`, filter: 'drop-shadow(0 0 40px rgba(245,166,35,.35))' }} />
          <div style={{ fontFamily: font, fontWeight: 900, fontSize: 64, color: '#fff', direction: 'rtl', opacity: p(t, 19.1, 0.25) }}>ده إيفرا!</div>
        </AbsoluteFill>
      ) : (
        <>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 90, display: 'flex', justifyContent: 'center' }}>
            <Wordmark w={260} style={{ opacity: 0.95 }} />
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 250, height: 260 }}>
            {CAPS.map((c, i) => t >= c.a - 0.05 && t < c.b + 0.05 && (
              <div key={i} style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, opacity: win(t, c.a, c.b, 0.12, 0.12) }}>
                <Rise t={t} at={c.a} text={c.l1} size={70} weight={900} />
                <Rise t={t} at={c.a + 0.35} text={c.l2} size={74} weight={900} color={AMBER} glow="rgba(245,166,35,.35)" />
              </div>
            ))}
          </div>
          {phoneOut < 1 && (
            <div style={{ position: 'absolute', left: (1080 - PW) / 2, top: 560, width: PW, height: PH, opacity: ph * (1 - phoneOut), transform: `translateY(${(1 - ph) * 400 + phoneOut * 200}px) rotate(${Math.sin(t * 0.8) * 0.7}deg)` }}>
              <div style={{ position: 'absolute', inset: -180, background: 'radial-gradient(closest-side, rgba(245,166,35,.25), transparent)' }} />
              <div style={{ position: 'absolute', inset: 0, borderRadius: 78, padding: 15, background: 'linear-gradient(150deg,#3a3d42,#0e0f11 40%,#1d1f22)', boxShadow: '0 60px 120px rgba(0,0,0,.6), inset 0 0 0 2px rgba(255,255,255,.08), inset 0 0 0 10px #050506' }}>
                <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 63, overflow: 'hidden', background: `linear-gradient(${CREAM}, #ece4da)`, direction: 'rtl', fontFamily: font }}>
                  <div style={{ position: 'absolute', inset: 0, opacity: swap, transform: swap < 1 ? `translateX(${(1 - swap) * -60}px)` : undefined }}>
                    <scr.C t={t} />
                  </div>
                  <div style={{ position: 'absolute', top: 16, left: '50%', marginLeft: -70, width: 140, height: 38, borderRadius: 999, background: '#050506' }} />
                </div>
              </div>
            </div>
          )}
          {t >= 47.6 && <Branches t={t} />}
        </>
      )}
      <AbsoluteFill style={{ background: '#fff', opacity: boom * 0.85 }} />
      <Grain f={f} o={0.12} />
    </AbsoluteFill>
  );
};

/* ───────── 6 · outcome, in the site's light style ───────── */
const OUT = [
  { at: 50.4, txt: 'فريق فاهم شغله' },
  { at: 51.45, txt: 'قبض من غير خناقات' },
  { at: 52.95, txt: 'وإنت أخيرًا تركّز في مطعمك', hi: true },
];
const Outcome: React.FC<{ t: number; f: number }> = ({ t, f }) => (
  <AbsoluteFill style={{ background: `radial-gradient(80% 50% at 50% 30%, #ffffff 0%, ${CREAM} 60%, #e6dccf 100%)` }}>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 240, display: 'flex', justifyContent: 'center' }}><DotMark s={150} t={t} at={50.3} /></div>
    {OUT.map((o, i) => {
      const k = p(t, o.at, 0.45, 'out4');
      const ck = p(t, o.at + 0.25, 0.35, 'back');
      return (
        <div key={i} style={{ position: 'absolute', left: 80, right: 80, top: 640 + i * 250, padding: '34px 36px', borderRadius: 34, background: o.hi ? TEAL : 'rgba(255,255,255,.72)', border: `2px solid ${o.hi ? TEAL : '#fff'}`, boxShadow: o.hi ? '0 30px 70px -20px rgba(0,82,79,.6)' : '0 20px 50px -24px rgba(0,82,79,.45), inset 0 1px 0 #fff', display: 'flex', alignItems: 'center', gap: 26, direction: 'rtl', fontFamily: font, opacity: k, transform: k < 1 ? `translateY(${(1 - k) * 90}px)` : undefined }}>
          <div style={{ width: 84, height: 84, borderRadius: '50%', background: o.hi ? AMBER : TEAL, color: o.hi ? '#14110b' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 50, fontWeight: 900, flexShrink: 0, transform: `scale(${ck})` }}>✓</div>
          <div style={{ fontSize: o.hi ? 58 : 62, fontWeight: 900, color: o.hi ? '#fff' : TXT, lineHeight: 1.25 }}>{o.txt}</div>
        </div>
      );
    })}
    <Grain f={f} o={0.08} />
  </AbsoluteFill>
);

/* ───────── 7 · end card ───────── */
const End: React.FC<{ t: number; f: number }> = ({ t, f }) => {
  const a = 55.3;
  const k = p(t, a, 0.7, 'back');
  const glow = 0.5 + 0.5 * Math.sin(t * 3);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(80% 55% at 50% 42%, ${TEAL2} 0%, ${TEAL} 50%, ${DEEP} 100%)`, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 44, marginTop: -120 }}>
        <Wordmark w={680} style={{ opacity: Math.min(1, k * 1.4), transform: `scale(${lerp(0.6, 1, k)})`, filter: `drop-shadow(0 0 ${30 + glow * 30}px rgba(245,166,35,.3))` }} />
        <div style={{ fontFamily: font, fontWeight: 800, fontSize: 46, color: 'rgba(255,255,255,.85)', direction: 'rtl', opacity: p(t, a + 0.3, 0.4) }}>إدارة فريق المطعم… في موبايلك</div>
        <div style={{ opacity: p(t, a + 0.6, 0.35), transform: `scale(${lerp(0.8, 1, p(t, a + 0.6, 0.45, 'back'))})`, padding: '22px 56px', borderRadius: 999, background: AMBER, fontFamily: font, fontWeight: 900, fontSize: 66, color: '#14110b', direction: 'rtl', boxShadow: '0 20px 50px rgba(245,166,35,.35)' }}>جرّب 14 يوم ببلاش</div>
        <div style={{ opacity: p(t, a + 1.0, 0.4), fontFamily: font, fontWeight: 700, fontSize: 40, color: 'rgba(255,255,255,.82)', direction: 'rtl' }}>من غير فيزا · جهّز مطعمك في دقايق</div>
      </div>
      <div style={{ position: 'absolute', bottom: 170, opacity: p(t, a + 1.2, 0.5), fontFamily: font, fontWeight: 800, fontSize: 52, color: '#fff', letterSpacing: 2 }}>ivra.web.app</div>
      <Grain f={f} o={0.12} />
    </AbsoluteFill>
  );
};

/* ───────── assembly ───────── */
const S = (t: number) => Math.round(t * FT_FPS);
const sfx = (name: string, at: number, vol: number, dur = 3) => (
  <Sequence from={S(at)} durationInFrames={S(dur)} key={name + at}>
    <Audio src={staticFile(`sfx/${name}`)} volume={vol} />
  </Sequence>
);
const REVEAL = 18.88;

export const Features: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FT_FPS;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {t < 4.4 && <Hook t={t} f={f} />}
      {t >= 4.3 && t < 9.35 && <AbsoluteFill style={{ opacity: p(t, 4.3, 0.1) }}><Pain t={t} f={f} /></AbsoluteFill>}
      {t >= 9.25 && t < 16.5 && <AbsoluteFill style={{ opacity: p(t, 9.25, 0.12) }}><Cost t={t} f={f} /></AbsoluteFill>}
      {t >= 16.4 && t < REVEAL && <AbsoluteFill style={{ opacity: p(t, 16.4, 0.2) }}><Whisper t={t} f={f} /></AbsoluteFill>}
      {t >= REVEAL && t < 50.4 && <Feat t={t} f={f} />}
      {t >= 50.2 && t < 55.4 && <AbsoluteFill style={{ opacity: p(t, 50.2, 0.25) }}><Outcome t={t} f={f} /></AbsoluteFill>}
      {t >= 55.15 && <AbsoluteFill style={{ opacity: p(t, 55.15, 0.25) }}><End t={t} f={f} /></AbsoluteFill>}

      <Sequence from={S(V)}><Audio src={staticFile('features/voice_raw.mp3')} volume={1} /></Sequence>
      {/* tense bed until the reveal, then the energetic bed */}
      <Sequence durationInFrames={S(REVEAL + 0.1)}>
        <Audio src={staticFile('music_bz2.mp3')} volume={(fr) => { const tt = fr / FT_FPS; return 0.2 * Math.min(1, fr / 8) * (1 - Math.max(0, (tt - (REVEAL - 0.25)) / 0.3)); }} />
      </Sequence>
      <Sequence from={S(REVEAL)}>
        <Audio src={staticFile('music.mp3')} trimBefore={S(84)} volume={(fr) => { const tt = fr / FT_FPS + REVEAL; return (tt < 55.2 ? 0.16 : 0.3) * Math.min(1, fr / 6) * (1 - Math.max(0, (tt - 59.0) / 0.95)); }} />
      </Sequence>
      {sfx('hit.wav', 0.0, 0.7)}
      {sfx('tick.wav', 0.3, 0.4, 1.2)}
      {TOASTS.map((x) => sfx('pop.wav', x.at, 0.35, 0.5))}
      {sfx('whoosh.wav', 4.25, 0.3)}
      {sfx('pop.wav', 4.5, 0.35, 0.5)}
      {sfx('pop.wav', 5.0, 0.35, 0.5)}
      <Sequence from={S(5.95)} durationInFrames={S(1.1)}><Audio src={staticFile('sfx/papers.mp3')} volume={(fr) => 0.25 * Math.min(1, fr / 6) * (1 - Math.max(0, (fr / 30 - 0.7) / 0.4))} /></Sequence>
      {sfx('hit.wav', 7.05, 0.45)}
      {sfx('pop.wav', 7.9, 0.35, 0.5)}
      {sfx('pop.wav', 8.25, 0.35, 0.5)}
      {sfx('boom.wav', 9.3, 0.45)}
      {sfx('hit.wav', 11.05, 0.35)}
      {sfx('hit.wav', 12.15, 0.35)}
      {sfx('hit.wav', 13.8, 0.35)}
      {sfx('glitch.wav', 15.3, 0.3)}
      {sfx('riser.wav', 16.8, 0.3, 2.1)}
      {sfx('boom.wav', REVEAL, 0.65)}
      {sfx('shimmer.wav', REVEAL + 0.05, 0.35)}
      {[23.5, 29.1, 33.75, 38.25, 43.6, 47.65].map((a) => sfx('whoosh.wav', a - 0.1, 0.22))}
      {sfx('ding.wav', 21.6, 0.25)}
      {sfx('pop.wav', 27.6, 0.35, 0.5)}
      {sfx('ding.wav', 27.9, 0.3)}
      {sfx('ding.wav', 31.4, 0.3)}
      {sfx('ding.wav', 37.2, 0.3)}
      {sfx('pop.wav', 41.7, 0.35, 0.5)}
      {sfx('ding.wav', 45.6, 0.35)}
      {sfx('whoosh.wav', 50.15, 0.25)}
      {OUT.map((o) => sfx('pop.wav', o.at + 0.25, 0.35, 0.5))}
      {sfx('shimmer.wav', 55.25, 0.45)}
    </AbsoluteFill>
  );
};
