import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig, interpolate } from 'remotion';
import { C, clamp, lerp, p, rnd, seekTimeline, win } from './lib';
import { Backdrop, Glass, Label, LightSweep, Laptop, Logo, Particles, Phone, Vignette, Words, font } from './components';

export const V = 0.6; // voice offset (s)
export const FPS = 30;
const VOICE_END = 53.68;
export const DURATION = Math.round((VOICE_END + V + 2.6) * FPS);

/* The scene choreography below is authored on a master timeline; MAP pins it to the
   word timings of the current voiceover (ElevenLabs alignment): [voiceTime, masterTime]. */
const MAP: [number, number][] = [[0,0],[2.0,1.84],[3.76,3.48],[4.77,4.72],[6.45,7.22],[7.44,8.12],[8.45,9.86],[9.92,11.25],[11.08,12.36],[12.05,13.7],[13.92,15.98],[15.52,17.81],[16.32,18.72],[17.28,20.08],[18.16,21.36],[19.2,22.87],[20.4,23.84],[21.36,25.16],[22.32,26.21],[23.6,27.84],[24.53,29.03],[26.48,31.12],[28.0,32.56],[28.3,33.3],[29.2,34.36],[30.64,35.97],[32.0,37.44],[34.19,40.03],[36.56,43.49],[38.24,45.16],[39.16,46.32],[41.04,48.88],[42.08,49.84],[42.22,50.68],[42.96,51.42],[43.6,52.3],[44.08,52.78],[44.72,53.57],[45.96,55.12],[47.68,56.8],[48.02,57.5],[48.76,58.4],[49.52,59.44],[50.48,60.56],[50.76,61.22],[51.2,61.82],[52.16,62.88],[53.68,64.4],[60,70.72]];
const pw = (x: number, a: 0 | 1, b: 0 | 1) => {
  if (x <= MAP[0][a]) return MAP[0][b] + (x - MAP[0][a]);
  for (let i = 1; i < MAP.length; i++) {
    const [p0, p1] = [MAP[i - 1], MAP[i]];
    if (x <= p1[a]) return p0[b] + ((x - p0[a]) / (p1[a] - p0[a])) * (p1[b] - p0[b]);
  }
  const L = MAP[MAP.length - 1];
  return L[b] + (x - L[a]);
};
const toMaster = (v: number) => pw(v, 0, 1);
const toVoice = (m: number) => pw(m, 1, 0);

/* every timestamp below is the voice's own word timing (ElevenLabs alignment) */

/* 0 ─ 3.4  "الساعة تسعة بالليل… والمطعم مليان" */
const SceneRush: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, -0.6, 3.5, 0.6, 0.45);
  const cam = p(t, -0.6, 4.2, 'sine');
  const tables = Array.from({ length: 36 });
  return (
    <AbsoluteFill style={{ opacity: o, transform: `scale(${lerp(1.08, 1, cam)})` }}>
      {/* floor plan: tables light up red as the place fills */}
      <div style={{ position: 'absolute', left: 300, top: 230, width: 1400, height: 760, transform: 'perspective(1400px) rotateX(55deg) rotateZ(-8deg)', transformOrigin: '50% 60%' }}>
        {tables.map((_, i) => {
          const c = i % 9, r = Math.floor(i / 9);
          const on = p(t, 1.6 + rnd(i) * 1.6, 0.3, 'back');
          return (
            <div key={i} style={{
              position: 'absolute', left: c * 150 + (r % 2) * 50, top: r * 180, width: 92, height: 92, borderRadius: 18,
              border: '2px solid rgba(255,255,255,.18)', background: `rgba(255,90,78,${0.55 * on})`,
              boxShadow: on > 0.1 ? `0 0 ${40 * on}px rgba(255,90,78,.7)` : undefined, transform: `scale(${lerp(0.8, 1, on)})`,
            }} />
          );
        })}
      </div>
      {/* clock */}
      <div style={{ position: 'absolute', top: 120, left: 0, right: 0, textAlign: 'center', fontFamily: font, color: C.ink }}>
        <div style={{ fontSize: 210, fontWeight: 900, letterSpacing: 6, fontVariantNumeric: 'tabular-nums', direction: 'ltr', textShadow: '0 0 60px rgba(255,255,255,.25)', opacity: p(t, 0.2, 0.6) }}>
          9:00<span style={{ fontSize: 90, color: C.red, marginLeft: 16 }}>PM</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 410 }}>
        <Words t={t} at={0.26} text="الساعة ٩ بالليل…" size={70} color={C.dim} weight={700} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 150 }}>
        <Words t={t} at={1.84} text="والمطعم مليان." size={120} glow="rgba(255,90,78,.6)" />
      </div>
    </AbsoluteFill>
  );
};

/* 3.4 ─ 9.4  guest asks… waiter silent */
const SceneSilence: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 3.3, 9.55, 0.4, 0.35);
  const silent = p(t, 8.1, 0.25, 'expo');
  const dots = t > 7.2 && t < 8.1;
  const shake = t > 8.1 && t < 8.5 ? Math.sin(t * 90) * 6 * (1 - (t - 8.1) / 0.4) : 0;
  return (
    <AbsoluteFill style={{ opacity: o, filter: `saturate(${1 - silent * 0.7})`, transform: `translateX(${shake}px)` }}>
      <div style={{ position: 'absolute', top: 120, left: 0, right: 0, textAlign: 'center' }}>
        <Label color={C.red}>ساعة الذروة</Label>
      </div>
      {/* guest bubble */}
      <Glass style={{
        right: 220, top: 280, width: 960, padding: '36px 48px', borderRadius: '40px 40px 8px 40px',
        opacity: p(t, 4.3, 0.35), transform: `translateY(${(1 - p(t, 4.3, 0.6, 'back')) * 60}px)`,
      }}>
        <div style={{ fontSize: 28, color: C.dim, fontWeight: 700 }}>👤 ضيف</div>
        <div style={{ fontSize: 74, fontWeight: 900 }}>
          <Words t={t} at={4.72} text="«اللاتيه ده فيه إيه؟»" size={74} stagger={0.12} style={{ justifyContent: 'flex-start' }} />
        </div>
      </Glass>
      {/* waiter bubble */}
      <Glass edge="rgba(255,90,78,.5)" style={{
        left: 300, top: 600, width: 520, padding: '30px 44px', borderRadius: '40px 40px 40px 8px',
        opacity: p(t, 6.9, 0.4), transform: `translateY(${(1 - p(t, 6.9, 0.6, 'back')) * 60}px)`,
      }}>
        <div style={{ fontSize: 28, color: C.dim, fontWeight: 700 }}>🧑‍🍳 الويتر</div>
        <div style={{ display: 'flex', gap: 18, height: 90, alignItems: 'center', direction: 'ltr' }}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{
              width: 26, height: 26, borderRadius: '50%', background: C.ink,
              opacity: dots ? 0.35 + 0.65 * Math.abs(Math.sin(t * 6 - i * 0.7)) : 0.25,
              transform: `translateY(${dots ? Math.sin(t * 6 - i * 0.7) * -10 : 0}px)`,
            }} />
          ))}
        </div>
      </Glass>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 100, opacity: silent }}>
        <div style={{
          textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 200, color: C.red,
          transform: `scale(${lerp(1.6, 1, silent)})`, letterSpacing: 4, textShadow: '0 0 80px rgba(255,90,78,.55)',
        }}>ساكت.</div>
      </div>
    </AbsoluteFill>
  );
};

/* 9.4 ─ 13.3  "الضيف ده مش هيشتكي. هو بس… مش هيرجع." — guest dissolves into particles */
const SceneGone: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 9.4, 13.75, 0.3, 0.3);
  const dis = p(t, 12.2, 1.1, 'out');
  const av = p(t, 9.5, 0.5, 'back');
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{
        position: 'absolute', left: 960 - 130, top: 250, width: 260, height: 260, borderRadius: '50%', display: 'grid', placeItems: 'center',
        fontSize: 150, background: 'rgba(255,255,255,.08)', border: '2px solid rgba(255,255,255,.25)',
        opacity: av * (1 - dis), transform: `scale(${lerp(0.7, 1, av) * lerp(1, 0.6, dis)})`, filter: `blur(${dis * 12}px)`,
      }}>👤</div>
      <div style={{ position: 'absolute', left: 960, top: 380 }}>
        {Array.from({ length: 160 }).map((_, i) => {
          const a = rnd(i) * Math.PI * 2, r = Math.sqrt(rnd(i * 9)) * (i < 60 ? 80 : 150);
          const bx = Math.cos(a) * r, by = i < 60 ? Math.sin(a) * r - 120 : Math.abs(Math.sin(a)) * r * 0.9 + 60;
          const fly = dis * (300 + rnd(i * 3) * 700);
          return (
            <div key={i} style={{
              position: 'absolute', width: 9, height: 9, borderRadius: 3, background: i % 5 ? C.ink : C.red,
              left: bx + fly * (rnd(i * 4) - 0.2) * 1.3, top: by - fly * (0.3 + rnd(i * 6) * 0.7),
              opacity: dis > 0 ? Math.sin(Math.PI * Math.min(1, dis * 1.1)) : 0,
            }} />
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 640 }}>
        <div style={{ opacity: 1 - p(t, 11.25, 0.4) * 0.65 }}>
          <Words t={t} at={9.86} text="الضيف ده مش هيشتكي." size={76} color={C.dim} weight={700} />
        </div>
        <Words t={t} at={11.6} text="هو بس… مش هيرجع." size={140} stagger={0.2} glow="rgba(255,90,78,.5)" style={{ marginTop: 14 }} />
      </div>
    </AbsoluteFill>
  );
};

/* 13.3 ─ 22.4  root cause cards: job description / standard / training forgotten */
const SceneCause: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 13.55, 22.45, 0.25, 0.4);
  const card = (i: number, at: number, title: string, body: React.ReactNode) => {
    const k = p(t, at, 0.9, 'out4');
    const xs = [440, 0, -440][i];
    return (
      <Glass key={i} edge="rgba(255,90,78,.35)" style={{
        left: 960 - 190 + xs, top: 360, width: 380, height: 430, padding: 36, textAlign: 'center',
        opacity: k, transform: `perspective(1600px) translateY(${(1 - k) * 160}px) rotateY(${(1 - k) * (i - 1) * -40 + (i - 1) * -8}deg) rotateX(${(1 - k) * 30}deg)`,
      }}>
        <div style={{ fontSize: 40, fontWeight: 800, marginBottom: 18 }}>{title}</div>
        {body}
      </Glass>
    );
  };
  const q = (at: number) => (
    <div style={{ fontSize: 200, fontWeight: 900, color: C.red, lineHeight: 1.1, opacity: p(t, at, 0.3), transform: `scale(${lerp(2, 1, p(t, at, 0.5, 'back'))})`, textShadow: '0 0 60px rgba(255,90,78,.6)' }}>؟</div>
  );
  // forgetting curve
  const draw = p(t, 20.1, 1.9, 'inOut');
  const pts = Array.from({ length: 40 }, (_, i) => {
    const x = (i / 39) * 300, y = 30 + 200 * (1 - Math.exp(-i / 8));
    return `${x},${y}`;
  }).join(' ');
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 130 }}>
        <Words t={t} at={13.7} text="والسبب؟" size={110} glow="rgba(255,255,255,.3)" />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 520, opacity: 1 - p(t, 15.4, 0.3) }}>
        <Words t={t} at={14.6} text="الموظف عمره ما عرف…" size={84} color={C.dim} weight={700} />
      </div>
      {card(0, 15.6, 'الجوب ديسكريبشن', q(16.4))}
      {card(1, 17.4, 'الستاندرد', q(18.1))}
      {card(2, 18.8, 'التدريب', (
        <div>
          <div style={{ fontSize: 46, fontWeight: 900, color: C.gold, opacity: p(t, 20.1, 0.3) }}>يوم واحد…</div>
          <svg width="300" height="240" style={{ marginTop: 6 }}>
            <polyline points={pts} fill="none" stroke={C.red} strokeWidth="7" strokeLinecap="round"
              strokeDasharray="700" strokeDashoffset={700 * (1 - draw)} style={{ filter: 'drop-shadow(0 0 10px rgba(255,90,78,.8))' }} />
          </svg>
        </div>
      ))}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 120 }}>
        <Words t={t} at={21.36} text="وبيتنسي." size={96} color={C.red} />
      </div>
    </AbsoluteFill>
  );
};

/* 22.4 ─ 28.3  the daily cost */
const SceneCost: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 22.4, 28.35, 0.3, 0.3);
  const row = (at: number, icon: string, text: string, i: number) => {
    const k = p(t, at, 0.7, 'out4');
    return (
      <div key={i} style={{
        display: 'flex', alignItems: 'center', gap: 30, direction: 'rtl', fontFamily: font, fontWeight: 900, fontSize: 92, color: C.ink,
        opacity: k, transform: `translateX(${(1 - k) * -200}px)`, filter: `blur(${(1 - k) * 10}px)`,
      }}>
        <span style={{ fontSize: 70, width: 110, height: 110, display: 'grid', placeItems: 'center', borderRadius: 28, background: 'rgba(255,90,78,.15)', border: '1px solid rgba(255,90,78,.5)' }}>{icon}</span>
        {text}
        <span style={{ fontSize: 60, color: C.red, marginRight: 10 }}>−</span>
      </div>
    );
  };
  const pay = p(t, 26.2, 0.5, 'expo');
  // calendar pages flipping: "every day"
  const day = Math.floor(clamp((t - 22.8) / 5) * 30) + 1;
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 170, top: 210, width: 300, height: 330, borderRadius: 34, overflow: 'hidden', background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.15)', opacity: p(t, 22.6, 0.4), fontFamily: font, textAlign: 'center', color: C.ink }}>
        <div style={{ background: C.red, fontSize: 34, fontWeight: 800, padding: 10 }}>كل يوم</div>
        <div style={{ fontSize: 170, fontWeight: 900, lineHeight: 1.4, fontVariantNumeric: 'tabular-nums' }}>{day}</div>
      </div>
      <div style={{ position: 'absolute', right: 220, top: 190, display: 'flex', flexDirection: 'column', gap: 40 }}>
        {row(23.84, '🚶', 'ضيف بيمشي', 0)}
        {row(25.16, '🧾', 'بيع بيضيع', 1)}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 150, opacity: pay, transform: `scale(${lerp(1.3, 1, pay)})` }}>
        <Words t={t} at={26.2} text="وإنت اللي بتدفع التمن." size={120} color={C.ink} glow="rgba(255,90,78,.7)" stagger={0.12} />
      </div>
    </AbsoluteFill>
  );
};

/* 28.3 ─ 33.3  suspense: dark, converging light, whisper */
const SceneWhisper: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 28.3, 33.45, 0.5, 0.15);
  const conv = p(t, 28.4, 5, 'in');
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <AbsoluteFill style={{ background: '#000', opacity: 0.6 }} />
      {Array.from({ length: 28 }).map((_, i) => {
        const a = (i / 28) * Math.PI * 2;
        const L = lerp(1100, 40, conv);
        return (
          <div key={i} style={{
            position: 'absolute', left: 960, top: 540, width: lerp(260, 40, conv), height: 2,
            transformOrigin: '0 50%', transform: `rotate(${a}rad) translateX(${L}px)`,
            background: `linear-gradient(90deg, transparent, ${i % 3 ? C.gold : C.green})`, opacity: 0.2 + conv * 0.8,
            boxShadow: `0 0 12px ${C.gold}`,
          }} />
        );
      })}
      <div style={{ position: 'absolute', left: 960 - 6, top: 540 - 6, width: 12, height: 12, borderRadius: '50%', background: '#fff', boxShadow: `0 0 ${40 + conv * 160}px ${20 + conv * 60}px rgba(233,194,122,.6)`, opacity: conv }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 250 }}>
        <Words t={t} at={29.1} text="طب لو كل موظف عندك…" size={84} color={C.dim} weight={700} stagger={0.16} dur={1} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 640 }}>
        <Words t={t} at={31.1} text="عارف شغله بالظبط؟" size={120} stagger={0.2} dur={1} glow="rgba(233,194,122,.6)" />
      </div>
    </AbsoluteFill>
  );
};

/* 33.3 ─ 34.4  REVEAL */
const SceneReveal: React.FC<{ t: number }> = ({ t }) => {
  const s = seekTimeline(
    { flash: 0, ring: 0, logo: 0, blur: 30, y: 40 },
    (tl, o) => {
      tl.to(o, { flash: 1, duration: 0.08, ease: 'power2.out' }, 0)
        .to(o, { flash: 0, duration: 0.7, ease: 'power2.in' }, 0.08)
        .to(o, { ring: 1, duration: 1.2, ease: 'expo.out' }, 0)
        .to(o, { logo: 1, blur: 0, y: 0, duration: 0.9, ease: 'power4.out' }, 0.05);
    },
    t - 33.3,
  );
  const o = win(t, 33.3, 34.55, 0.01, 0.3);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 50%, rgba(255,240,210,${s.flash}), rgba(233,194,122,${s.flash * 0.5}) 40%, transparent 70%)` }} />
      <div style={{ position: 'absolute', left: 960 - s.ring * 1100, top: 540 - s.ring * 1100, width: s.ring * 2200, height: s.ring * 2200, borderRadius: '50%', border: '3px solid rgba(233,194,122,.8)', boxShadow: '0 0 40px rgba(233,194,122,.5)', opacity: 1 - s.ring }} />
      <AbsoluteFill style={{ display: 'grid', placeItems: 'center' }}>
        <div style={{ opacity: s.logo, filter: `blur(${s.blur}px) drop-shadow(0 0 50px rgba(233,194,122,.6))`, transform: `translateY(${s.y}px) scale(${lerp(0.9, 1, s.logo)})` }}>
          <Logo w={760} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* 34.4 ─ 43.1  the staff side on the phone */
const SceneStaff: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 34.3, 43.2, 0.5, 0.4);
  const enter = p(t, 34.3, 1.1, 'out4');
  const sway = Math.sin(t * 0.7) * 3;
  const steps: { at: number; tag: string; text: string }[] = [
    { at: 34.36, tag: '١', text: 'دقيقة في اليوم من الموبايل' },
    { at: 35.97, tag: '٢', text: 'أسئلة على قد وظيفته' },
    { at: 37.44, tag: '٣', text: 'غلط؟ يذاكر الدرس في ساعتها' },
    { at: 40.03, tag: '٤', text: 'مهمة كل أسبوع تثبّت الستاندرد' },
  ];
  const cur = steps.filter((s) => t >= s.at - 0.05).length - 1;
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Phone
        t={t}
        x={-420}
        y={lerp(300, 10, enter)}
        ry={lerp(-35, 16, enter) + sway}
        rx={lerp(20, 4, enter)}
        rz={lerp(-8, -2, enter)}
        scale={lerp(0.8, 1.02, enter)}
        screens={[
          { src: 'ph_daily_q', at: 34.3 },
          { src: 'ph_daily_wrong', at: 37.5 },
          { src: 'ph_mission', at: 40.0, scroll: 120 },
        ]}
      />
      <div style={{ position: 'absolute', right: 150, top: 230, width: 900, display: 'flex', flexDirection: 'column', gap: 26 }}>
        {steps.map((s, i) => {
          const k = p(t, s.at, 0.6, 'out4');
          const active = i === cur;
          return (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 26, direction: 'rtl', fontFamily: font,
              opacity: k * (active ? 1 : 0.38), transform: `translateX(${(1 - k) * -80}px) scale(${active ? 1 : 0.94})`, transformOrigin: 'right center',
            }}>
              <div style={{
                width: 78, height: 78, borderRadius: 24, display: 'grid', placeItems: 'center', fontSize: 40, fontWeight: 900, flex: 'none',
                color: active ? '#06110b' : C.ink, background: active ? C.green : 'rgba(255,255,255,.08)', boxShadow: active ? `0 0 40px ${C.green}` : undefined,
              }}>{s.tag}</div>
              <div style={{ fontSize: 58, fontWeight: 900, color: C.ink }}>{s.text}</div>
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', right: 150, bottom: 140, opacity: p(t, 34.6, 0.5) }}>
        <Label color={C.green}>تدريب يومي · مهمة الأسبوع · من غير ورق</Label>
      </div>
    </AbsoluteFill>
  );
};

/* 43.1 ─ 50.1  incentive (gold) */
const ScenePay: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 43.0, 50.15, 0.4, 0.35);
  const enter = p(t, 43.0, 1.1, 'out4');
  const count = Math.round(6375 * p(t, 45.2, 1.4, 'out'));
  const warn = p(t, 46.3, 0.6, 'back');
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Phone
        t={t}
        x={430}
        y={lerp(260, 20, enter)}
        ry={lerp(30, -14, enter) + Math.sin(t * 0.7) * 2.5}
        rx={4}
        rz={2}
        scale={lerp(0.85, 1, enter)}
        glow="rgba(233,194,122,.45)"
        screens={[{ src: 'ph_home', at: 43.0 }]}
      />
      <div style={{ position: 'absolute', right: 960 + 60, left: 120, top: 170 }}>
        <Words t={t} at={43.49} text="التدريب مربوط بالحافز" size={78} color={C.gold} glow="rgba(233,194,122,.45)" style={{ justifyContent: 'flex-start' }} />
      </div>
      {/* floating callouts lifted from the real screen */}
      <Glass edge="rgba(233,194,122,.55)" style={{
        left: 160, top: 360, width: 620, padding: '28px 40px', opacity: p(t, 45.1, 0.4),
        transform: `perspective(1400px) translateY(${(1 - p(t, 45.1, 0.7, 'out4')) * 60}px) rotateY(10deg)`,
        background: 'linear-gradient(145deg, rgba(233,194,122,.22), rgba(201,145,63,.06))',
      }}>
        <div style={{ fontSize: 30, color: C.dim, fontWeight: 700 }}>💰 فلوسي — المتوقع الشهر ده</div>
        <div style={{ fontSize: 120, fontWeight: 900, color: C.gold, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}>
          {count.toLocaleString('en-US')} <span style={{ fontSize: 54 }}>جنيه</span>
        </div>
      </Glass>
      <Glass edge="rgba(255,90,78,.6)" style={{
        left: 160, top: 640, width: 720, padding: '26px 40px', opacity: warn,
        transform: `perspective(1400px) scale(${lerp(0.85, 1, warn)}) rotateY(10deg)`,
        background: 'linear-gradient(145deg, rgba(255,90,78,.2), rgba(255,90,78,.05))',
      }}>
        <div style={{ fontSize: 44, fontWeight: 900, color: '#ffb3a7' }}>⚠️ لسه 375 جنيه من حافزك</div>
        <div style={{ fontSize: 44, fontWeight: 900, color: C.ink }}>ممكن تخسرهم</div>
      </Glass>
      <div style={{ position: 'absolute', left: 160, width: 620, top: 880 }}>
        <Words t={t} at={48.88} text="فبيدخل لوحده." size={70} color={C.ink} style={{ justifyContent: 'flex-start' }} />
      </div>
      <LightSweep t={t} at={45.1} color="rgba(233,194,122,.25)" />
    </AbsoluteFill>
  );
};

/* 50.1 ─ 57.1  manager side on a laptop */
const SceneManager: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 50.1, 57.2, 0.4, 0.35);
  const cam = seekTimeline(
    { open: 0, rx: 40, ry: 0, scale: 0.7, y: 220 },
    (tl, s) => {
      tl.to(s, { open: 1, duration: 1.1, ease: 'power3.inOut' }, 0)
        .to(s, { rx: 5, scale: 0.96, y: 0, duration: 1.3, ease: 'power3.out' }, 0)
        .to(s, { ry: -8, rx: 3, scale: 0.99, duration: 3, ease: 'sine.inOut' }, 1.3)
        .to(s, { ry: 5, scale: 1.02, duration: 2.6, ease: 'sine.inOut' }, 4.3);
    },
    t - 50.1,
  );
  const chips: [number, string][] = [[51.42, 'KPI'], [52.3, 'الحضور'], [52.78, 'المرتبات'], [55.12, 'تقرير أسبوعي']];
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Laptop
        t={t}
        open={cam.open}
        rx={cam.rx}
        ry={cam.ry}
        scale={cam.scale}
        y={cam.y + 95}
        screens={[
          { src: 'dk_kpi', at: 50.1, zoom: [62, 30, 1.45] },
          { src: 'dk_att', at: 52.3, zoom: [65, 25, 1.4] },
          { src: 'dk_payroll', at: 52.78, zoom: [55, 30, 1.55] },
          { src: 'dk_weekly', at: 55.12, zoom: [60, 30, 1.45] },
        ]}
      />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 50, opacity: 1 - p(t, 53.3, 0.3) }}>
        <Words t={t} at={50.68} text="وحضرتك؟" size={80} color={C.gold} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 30, display: 'flex', justifyContent: 'center', gap: 22, direction: 'rtl' }}>
        {chips.map(([at, l], i) => {
          const k = p(t, at, 0.5, 'back');
          return (
            <div key={i} style={{
              fontFamily: font, fontWeight: 900, fontSize: 40, color: '#06110b', background: C.gold, padding: '10px 30px', borderRadius: 999,
              opacity: k, transform: `translateY(${(1 - k) * 40}px) scale(${lerp(0.6, 1, k)})`, boxShadow: '0 10px 40px rgba(233,194,122,.45)',
            }}>✓ {l}</div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 50 }}>
        <Words t={t} at={53.5} text="بتتحسب لوحدها ✓" size={80} color={C.gold} />
      </div>
    </AbsoluteFill>
  );
};

/* 57.1 ─ 60.9  outcomes */
const SceneResults: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 57.1, 60.95, 0.3, 0.35);
  const items: [number, string, string][] = [[57.5, 'خدمة', 'أسرع'], [58.4, 'بيع', 'أكتر'], [59.44, 'شكاوى', 'أقل']];
  return (
    <AbsoluteFill style={{ opacity: o, display: 'flex', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 60 }}>
      {items.map(([at, a, b], i) => {
        const k = p(t, at, 0.7, 'out4');
        return (
          <Glass key={i} edge="rgba(47,191,113,.5)" style={{
            position: 'relative', width: 460, height: 360, display: 'grid', placeItems: 'center', textAlign: 'center',
            opacity: k, transform: `perspective(1400px) translateY(${(1 - k) * 120}px) rotateX(${(1 - k) * 50}deg)`,
          }}>
            <div>
              <div style={{ fontSize: 70, fontWeight: 800, color: C.dim }}>{a}</div>
              <div style={{ fontSize: 130, fontWeight: 900, color: C.green, textShadow: `0 0 50px ${C.green}`, lineHeight: 1.2 }}>{b}</div>
            </div>
          </Glass>
        );
      })}
    </AbsoluteFill>
  );
};

/* 60.9 ─ end  CTA */
const SceneEnd: React.FC<{ t: number }> = ({ t }) => {
  const o = p(t, 60.85, 0.6);
  const lg = p(t, 61.0, 1, 'out4');
  return (
    <AbsoluteFill style={{ opacity: o, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 34 }}>
      <div style={{ opacity: lg, transform: `scale(${lerp(1.15, 1, lg)})`, filter: `blur(${(1 - lg) * 16}px) drop-shadow(0 0 40px rgba(233,194,122,.5))` }}>
        <Logo w={640} />
      </div>
      <Words t={t} at={61.82} text="ابدأ النهارده…" size={96} color={C.gold} glow="rgba(233,194,122,.5)" />
      <Words t={t} at={62.88} text="قبل ما ضيف تاني يمشي." size={62} color={C.ink} weight={700} stagger={0.12} />
      <div style={{
        marginTop: 20, fontFamily: font, fontWeight: 800, fontSize: 44, color: '#06110b', background: C.green, padding: '16px 54px', borderRadius: 999,
        opacity: p(t, 63.9, 0.5), transform: `translateY(${(1 - p(t, 63.9, 0.6, 'back')) * 30}px)`, boxShadow: `0 0 60px ${C.green}88`, direction: 'ltr',
      }}>servioapp.web.app</div>
    </AbsoluteFill>
  );
};

/* ───────── sound design ───────── */
const SFX: [number, string, number][] = [
  [0.1, 'tick', 0.5], [1.1, 'tick', 0.5], [2.1, 'tick', 0.5],
  [1.75, 'whoosh', 0.5], [1.84, 'hit', 0.6],
  [3.4, 'whoosh', 0.45], [3.55, 'pop', 0.6], [6.9, 'pop', 0.5], [8.1, 'boom', 0.9], [8.1, 'glitch', 0.5],
  [11.55, 'hit', 0.55], [12.2, 'whoosh', 0.4],
  [13.5, 'whoosh', 0.5], [15.6, 'whoosh', 0.35], [16.4, 'hit', 0.5], [17.4, 'whoosh', 0.35], [18.1, 'hit', 0.5], [18.8, 'whoosh', 0.35], [21.3, 'hit', 0.6],
  [23.8, 'pop', 0.5], [25.15, 'pop', 0.5], [26.2, 'boom', 1],
  [28.8, 'riser', 0.9],
  [33.3, 'boom', 1], [33.3, 'shimmer', 0.8],
  [34.3, 'whoosh', 0.5], [35.97, 'pop', 0.45], [37.44, 'pop', 0.45], [40.0, 'pop', 0.45],
  [43.0, 'whoosh', 0.5], [45.1, 'ding', 0.6], [46.3, 'glitch', 0.4],
  [50.1, 'whoosh', 0.5], [51.42, 'tick', 0.6], [52.3, 'tick', 0.6], [52.78, 'tick', 0.6], [55.12, 'ding', 0.45],
  [57.4, 'hit', 0.5], [58.3, 'hit', 0.5], [59.35, 'hit', 0.5],
  [60.9, 'whoosh', 0.5], [61.0, 'shimmer', 0.7], [61.0, 'boom', 0.7],
];

const musicVolume = (f: number) => {
  const s = toMaster(f / FPS - V);
  // ducked bed in the problem, near silence on the whisper, lifts at the reveal
  const base = s < 28.2 ? 0.1 : s < 33.3 ? interpolate(s, [28.2, 29], [0.1, 0.02], { extrapolateRight: 'clamp' }) : 0.15;
  const fadeIn = interpolate(f, [0, 30], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = interpolate(f, [DURATION - 60, DURATION - 1], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return base * fadeIn * fadeOut;
};

export const Promo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = toMaster(frame / fps - V);

  // colour script: cold/red in the problem → black on the whisper → green/gold for the solution
  const problem = t < 28.3, whisper = t >= 28.3 && t < 33.3;
  const tint = problem ? 'rgba(255,70,60,.45)' : whisper ? 'rgba(20,20,20,.2)' : 'rgba(47,191,113,.55)';
  const tint2 = problem ? 'rgba(60,90,160,.45)' : whisper ? 'rgba(10,10,10,.2)' : t > 43 && t < 50.2 ? 'rgba(233,194,122,.55)' : 'rgba(233,194,122,.35)';
  const energy = whisper ? 0.2 : 1;
  // global handheld camera drift for depth
  const camX = 0, camY = 0;

  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Backdrop t={t} tint={tint} tint2={tint2} energy={energy} />
      <Particles t={t} color={problem ? '#ffb3a7' : C.gold} opacity={whisper ? 0.3 : 0.8} />
      <AbsoluteFill style={{ transform: `translate(${camX}px, ${camY}px)` }}>
        {t < 3.6 && <SceneRush t={t} />}
        {t > 3.2 && t < 9.7 && <SceneSilence t={t} />}
        {t > 9.3 && t < 13.8 && <SceneGone t={t} />}
        {t > 13.2 && t < 22.6 && <SceneCause t={t} />}
        {t > 22.3 && t < 28.5 && <SceneCost t={t} />}
        {t > 28.2 && t < 33.6 && <SceneWhisper t={t} />}
        {t > 33.2 && t < 34.7 && <SceneReveal t={t} />}
        {t > 34.2 && t < 43.4 && <SceneStaff t={t} />}
        {t > 42.9 && t < 50.4 && <ScenePay t={t} />}
        {t > 50.0 && t < 57.4 && <SceneManager t={t} />}
        {t > 57.0 && t < 61.1 && <SceneResults t={t} />}
        {t > 60.7 && <SceneEnd t={t} />}
      </AbsoluteFill>
      <LightSweep t={t} at={33.2} dur={1.2} color="rgba(255,230,180,.35)" />
      <LightSweep t={t} at={60.9} dur={1.6} />
      <Vignette strength={whisper ? 0.95 : 0.8} />
      {/* letterbox bars for the cinematic open */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: lerp(90, 0, p(t, 33.2, 0.8, 'out4')), background: '#000' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: lerp(90, 0, p(t, 33.2, 0.8, 'out4')), background: '#000' }} />

      <Sequence from={Math.round(V * fps)}>
        <Audio src={staticFile('voice.mp3')} volume={0.85} />
      </Sequence>
      <Audio src={staticFile('music.mp3')} volume={musicVolume} />
      {SFX.map(([at, name, vol], i) => (
        <Sequence key={i} from={Math.max(0, Math.round((toVoice(at) + V) * fps))} durationInFrames={Math.round(5 * fps)}>
          <Audio src={staticFile(`sfx/${name}.wav`)} volume={vol * 0.5} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
