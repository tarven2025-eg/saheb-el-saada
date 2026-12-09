import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, clamp, lerp, p, rnd, seekTimeline, win } from './lib';
import { Backdrop, Glass, Label, LightSweep, Logo, Particles, Phone, Vignette, Words, font } from './components';

/* Staff film. Every timestamp is the voiceover's word timing (ElevenLabs alignment of voice_staff.mp3). */
const V = 0.6;
export const STAFF_FPS = 30;
export const STAFF_DURATION = Math.round((70.0 + V + 2.4) * STAFF_FPS);

/* 0 ─ 7.7  hook: the daily grind nobody sees */
const Grind: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, -0.6, 7.75, 0.5, 0.3);
  const hrs = Math.min(9, Math.floor(clamp((t - 1.4) / 2.6) * 9));
  const path = p(t, 2.9, 1.8, 'inOut');
  const tables = [[300, 640], [620, 820], [980, 660], [1320, 840], [1620, 650]];
  const pts = tables.map(([x, y]) => `${x},${y}`).join(' ');
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 140, top: 110, fontFamily: font, color: C.ink, opacity: p(t, 0.1, 0.4), direction: 'ltr' }}>
        <div style={{ fontSize: 120, fontWeight: 900, fontVariantNumeric: 'tabular-nums' }}>6:00<span style={{ fontSize: 50, color: C.gold, marginLeft: 10 }}>AM</span></div>
      </div>
      <div style={{ position: 'absolute', right: 140, top: 120, fontFamily: font, textAlign: 'right', opacity: p(t, 1.48, 0.4) }}>
        <div style={{ fontSize: 30, color: C.dim, fontWeight: 700 }}>⏱ على رجلك</div>
        <div style={{ fontSize: 110, fontWeight: 900, color: C.red, fontVariantNumeric: 'tabular-nums' }}>{hrs} ساعات</div>
      </div>
      <svg width="1920" height="1080" style={{ position: 'absolute', inset: 0 }}>
        <polyline points={pts} fill="none" stroke={C.gold} strokeWidth="5" strokeDasharray="2400" strokeDashoffset={2400 * (1 - path)} strokeLinecap="round" />
        {tables.map(([x, y], i) => (
          <g key={i} opacity={p(t, 2.9 + i * 0.3, 0.3)}>
            <rect x={x - 46} y={y - 46} width="92" height="92" rx="18" fill="rgba(255,255,255,.06)" stroke="rgba(255,255,255,.3)" strokeWidth="2" />
          </g>
        ))}
        {path > 0 && path < 1 && (() => {
          const k = path * (tables.length - 1), i = Math.min(tables.length - 2, Math.floor(k)), f = k - i;
          const x = lerp(tables[i][0], tables[i + 1][0], f), y = lerp(tables[i][1], tables[i + 1][1], f);
          return <circle cx={x} cy={y} r="16" fill={C.gold} style={{ filter: 'drop-shadow(0 0 14px #e9c27a)' }} />;
        })()}
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 360 }}>
        <div style={{ opacity: 1 - p(t, 5.0, 0.3) }}>
        <Words t={t} at={0.24} text="بتصحى بدري…" size={64} color={C.dim} weight={700} />
          <Words t={t} at={2.88} text="من ترابيزة لترابيزة." size={72} color={C.ink} />
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 380, opacity: p(t, 5.1, 0.3) }}>
        <Words t={t} at={6.4} text="حد شايف تعبك ده؟" size={130} glow="rgba(255,90,78,.55)" stagger={0.14} />
      </div>
    </AbsoluteFill>
  );
};

/* 7.7 ─ 13.9  nobody taught you */
const Untaught: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 7.65, 13.95, 0.3, 0.3);
  const bubble = (at: number, who: string, text: string, style: React.CSSProperties, edge: string) => (
    <Glass edge={edge} style={{ padding: '28px 44px', opacity: p(t, at, 0.3), transform: `translateY(${(1 - p(t, at, 0.5, 'back')) * 50}px)`, ...style }}>
      <div style={{ fontSize: 26, color: C.dim, fontWeight: 700 }}>{who}</div>
      <div style={{ fontSize: 60, fontWeight: 900 }}>{text}</div>
    </Glass>
  );
  return (
    <AbsoluteFill style={{ opacity: o }}>
      {bubble(7.9, '👤 ضيف', '«الصنف ده فيه إيه؟»', { right: 220, top: 170, borderRadius: '40px 40px 8px 40px' }, 'rgba(255,255,255,.2)')}
      <div style={{ position: 'absolute', right: 320, top: 360, fontFamily: font, fontSize: 70, fontWeight: 900, color: C.dim, opacity: p(t, 9.0, 0.3) }}>🤔 مش متأكد…</div>
      {bubble(10.4, '👔 المدير', '«ده مش الستاندرد!»', { left: 220, top: 470, borderRadius: '40px 40px 40px 8px' }, 'rgba(255,90,78,.6)')}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 120 }}>
        <Words t={t} at={12.24} text="ومحدش علّمهولك أصلاً." size={100} color={C.red} glow="rgba(255,90,78,.5)" />
      </div>
    </AbsoluteFill>
  );
};

/* 13.9 ─ 19.7  stuck: same pay, same place, flat line */
const Stuck: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 13.85, 19.75, 0.3, 0.3);
  const draw = p(t, 17.1, 2.2, 'inOut');
  const year = Math.min(3, 1 + Math.floor(clamp((t - 17.1) / 1.6) * 3));
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 120, display: 'flex', justifyContent: 'center', gap: 90, direction: 'rtl' }}>
        <Words t={t} at={14.92} text="نفس المرتب." size={96} color={C.ink} />
        <Words t={t} at={16.12} text="نفس المكان." size={96} color={C.ink} />
      </div>
      <div style={{ position: 'absolute', left: 260, top: 380, width: 1400, height: 380 }}>
        <svg width="1400" height="380">
          <line x1="0" y1="360" x2="1400" y2="360" stroke="rgba(255,255,255,.25)" strokeWidth="2" />
          <line x1="0" y1="0" x2="0" y2="360" stroke="rgba(255,255,255,.25)" strokeWidth="2" />
          <polyline points="0,250 350,252 700,249 1050,251 1400,250" fill="none" stroke={C.red} strokeWidth="8" strokeDasharray="1500" strokeDashoffset={1500 * (1 - draw)} strokeLinecap="round" />
        </svg>
        <div style={{ position: 'absolute', right: -10, top: 196, fontFamily: font, fontSize: 30, fontWeight: 800, color: C.red, opacity: draw }}>مستواك</div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 380, display: 'flex', justifyContent: 'space-around', fontFamily: font, fontSize: 32, color: C.dim, fontWeight: 700, direction: 'rtl', opacity: p(t, 17.1, 0.4) }}>
          {[1, 2, 3].map((y) => <span key={y} style={{ opacity: y <= year ? 1 : 0.2 }}>سنة {y}</span>)}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 90 }}>
        <Words t={t} at={18.24} text="من غير ما تتقدم خطوة." size={84} color={C.red} />
      </div>
    </AbsoluteFill>
  );
};

/* 19.7 ─ 25.7  the cost is YOUR future */
const Cost: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 19.7, 25.75, 0.3, 0.3);
  const days = Math.floor(clamp((t - 19.8) / 2.6) * 365);
  const hit = p(t, 22.52, 0.4, 'expo');
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 130, textAlign: 'center', fontFamily: font, color: C.ink }}>
        <div style={{ fontSize: 34, color: C.dim, fontWeight: 700, opacity: p(t, 19.8, 0.3) }}>يوم من غير ما تتعلم</div>
        <div style={{ fontSize: 200, fontWeight: 900, fontVariantNumeric: 'tabular-nums', lineHeight: 1.1, opacity: p(t, 19.8, 0.3), color: hit > 0 ? C.red : C.ink }}>{days}</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 560, transform: `scale(${lerp(1.25, 1, hit)})`, opacity: hit }}>
        <Words t={t} at={22.52} text="= يوم ضايع من مستقبلك إنت." size={92} color={C.ink} glow="rgba(255,90,78,.6)" stagger={0.1} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 760 }}>
        <Words t={t} at={24.48} text="مش من مستقبل المطعم." size={60} color={C.dim} weight={700} />
      </div>
    </AbsoluteFill>
  );
};

/* 25.7 ─ 32.5  whisper: three promises converge */
const Whisper: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 25.7, 32.6, 0.5, 0.15);
  const conv = p(t, 26.0, 6.4, 'in');
  const items: [number, string][] = [[28.48, 'تتعلم ببلاش'], [29.76, 'تعبك يتحسب'], [31.08, 'وتتكافئ عليه']];
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <AbsoluteFill style={{ background: '#000', opacity: 0.6 }} />
      {Array.from({ length: 28 }).map((_, i) => (
        <div key={i} style={{
          position: 'absolute', left: 960, top: 540, width: lerp(260, 40, conv), height: 2, transformOrigin: '0 50%',
          transform: `rotate(${(i / 28) * Math.PI * 2}rad) translateX(${lerp(1100, 40, conv)}px)`,
          background: `linear-gradient(90deg, transparent, ${i % 3 ? C.gold : C.green})`, opacity: 0.2 + conv * 0.8,
        }} />
      ))}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 200 }}>
        <Words t={t} at={26.62} text="طب لو قلتلك…" size={72} color={C.dim} weight={700} dur={1} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 620, display: 'flex', justifyContent: 'center', gap: 50, direction: 'rtl' }}>
        {items.map(([at, l], i) => {
          const k = p(t, at, 0.8, 'out4');
          return (
            <div key={i} style={{
              fontFamily: font, fontWeight: 900, fontSize: 64, color: i === 2 ? C.gold : C.ink, opacity: k, filter: `blur(${(1 - k) * 12}px)`,
              transform: `translateY(${(1 - k) * 40}px)`, textShadow: `0 0 30px rgba(233,194,122,${0.5 * k})`,
            }}>{l}{i < 2 ? '،' : '؟'}</div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Reveal: React.FC<{ t: number; at: number }> = ({ t, at }) => {
  const s = seekTimeline(
    { flash: 0, ring: 0, logo: 0, blur: 30, y: 40 },
    (tl, o) => {
      tl.to(o, { flash: 1, duration: 0.08, ease: 'power2.out' }, 0)
        .to(o, { flash: 0, duration: 0.7, ease: 'power2.in' }, 0.08)
        .to(o, { ring: 1, duration: 1.2, ease: 'expo.out' }, 0)
        .to(o, { logo: 1, blur: 0, y: 0, duration: 0.8, ease: 'power4.out' }, 0.05);
    },
    t - at,
  );
  const o = win(t, at, at + 1.05, 0.01, 0.3);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 50%, rgba(255,240,210,${s.flash}), rgba(233,194,122,${s.flash * 0.5}) 40%, transparent 70%)` }} />
      <div style={{ position: 'absolute', left: 960 - s.ring * 1100, top: 540 - s.ring * 1100, width: s.ring * 2200, height: s.ring * 2200, borderRadius: '50%', border: '3px solid rgba(233,194,122,.8)', opacity: 1 - s.ring }} />
      <AbsoluteFill style={{ display: 'grid', placeItems: 'center' }}>
        <div style={{ opacity: s.logo, filter: `blur(${s.blur}px)`, transform: `translateY(${s.y}px) scale(${lerp(0.9, 1, s.logo)})` }}>
          <Logo w={760} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* 33.3 ─ 41.6  one minute a day */
const Daily: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 33.2, 41.7, 0.45, 0.35);
  const enter = p(t, 33.2, 1.1, 'out4');
  const steps: [number, string, string][] = [
    [33.32, '١', 'دقيقة في اليوم من موبايلك'],
    [35.12, '٢', 'أسئلة على قد شغلك'],
    [36.48, '٣', 'غلطت؟ الدرس قدامك في ساعتها'],
    [38.72, '٤', 'مهمة كل أسبوع = الستاندرد صح'],
  ];
  const cur = steps.filter(([at]) => t >= at - 0.05).length - 1;
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Phone t={t} x={-420} y={lerp(300, 10, enter)} ry={lerp(-35, 16, enter) + Math.sin(t * 0.7) * 3} rx={lerp(20, 4, enter)} rz={lerp(-8, -2, enter)} scale={lerp(0.8, 1.02, enter)}
        screens={[{ src: 'ph_daily_q', at: 33.2 }, { src: 'ph_daily_wrong', at: 36.5 }, { src: 'ph_mission', at: 38.7, scroll: 120 }]} />
      <div style={{ position: 'absolute', right: 150, top: 250, width: 900, display: 'flex', flexDirection: 'column', gap: 28 }}>
        {steps.map(([at, tag, text], i) => {
          const k = p(t, at, 0.6, 'out4');
          const active = i === cur;
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 26, direction: 'rtl', fontFamily: font, opacity: k * (active ? 1 : 0.38), transform: `translateX(${(1 - k) * -80}px)` }}>
              <div style={{ width: 78, height: 78, borderRadius: 24, display: 'grid', placeItems: 'center', fontSize: 40, fontWeight: 900, flex: 'none', color: active ? '#06110b' : C.ink, background: active ? C.green : 'rgba(255,255,255,.08)', boxShadow: active ? `0 0 40px ${C.green}` : undefined }}>{tag}</div>
              <div style={{ fontSize: 50, fontWeight: 900, color: C.ink, whiteSpace: 'nowrap' }}>{text}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* 41.6 ─ 48.7  every day counts toward your bonus */
const Bonus: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 41.55, 48.75, 0.4, 0.3);
  const enter = p(t, 41.55, 1.1, 'out4');
  const count = Math.round(6600 * p(t, 44.3, 1.3, 'out'));
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Phone t={t} x={430} y={lerp(260, 20, enter)} ry={lerp(30, -14, enter) + Math.sin(t * 0.7) * 2.5} rx={4} rz={2} scale={lerp(0.85, 1, enter)} glow="rgba(233,194,122,.45)" screens={[{ src: 'ph_pay2', at: 41.5 }]} />
      <div style={{ position: 'absolute', left: 120, width: 760, top: 150 }}>
        <Words t={t} at={41.74} text="كل يوم بتتدرب فيه… بيتحسب في حافزك!" size={64} color={C.gold} style={{ justifyContent: 'flex-start' }} glow="rgba(233,194,122,.4)" />
      </div>
      <Glass edge="rgba(233,194,122,.55)" style={{ left: 160, top: 400, width: 640, padding: '26px 40px', opacity: p(t, 44.3, 0.4), background: 'linear-gradient(145deg, rgba(233,194,122,.22), rgba(201,145,63,.06))' }}>
        <div style={{ fontSize: 30, color: C.dim, fontWeight: 700 }}>💰 فلوسي — المتوقع لحد دلوقتي</div>
        <div style={{ fontSize: 112, fontWeight: 900, color: C.gold, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}>{count.toLocaleString('en-US')} <span style={{ fontSize: 50 }}>جنيه</span></div>
      </Glass>
      <Glass edge="rgba(47,191,113,.6)" style={{ left: 160, top: 680, width: 640, padding: '24px 40px', opacity: p(t, 46.2, 0.4), transform: `scale(${lerp(0.9, 1, p(t, 46.2, 0.5, 'back'))})`, background: 'linear-gradient(145deg, rgba(47,191,113,.2), rgba(47,191,113,.05))' }}>
        <div style={{ fontSize: 42, fontWeight: 900, color: '#9ff0c4' }}>📈 لو وصلت 70% (جيد)</div>
        <div style={{ fontSize: 42, fontWeight: 900, color: C.ink }}>هتاخد +375 ج زيادة</div>
      </Glass>
      <LightSweep t={t} at={44.3} color="rgba(233,194,122,.25)" />
    </AbsoluteFill>
  );
};

/* 48.7 ─ 53.95  promotion exam */
const Promotion: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 48.65, 54.0, 0.35, 0.3);
  const enter = p(t, 48.65, 1.0, 'out4');
  const badge = p(t, 49.8, 0.7, 'back');
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Phone t={t} x={-430} y={lerp(260, 20, enter)} ry={lerp(-30, 14, enter)} rx={4} rz={-2} scale={lerp(0.85, 1, enter)} glow="rgba(47,191,113,.4)" screens={[{ src: 'ph_promo', at: 48.6 }]} />
      <div style={{ position: 'absolute', right: 160, top: 200, width: 900, textAlign: 'center', fontFamily: font }}>
        <div style={{ fontSize: 170, opacity: badge, transform: `scale(${lerp(0.4, 1, badge)})` }}>🏆</div>
        <Words t={t} at={49.8} text="امتحان ترقية" size={110} color={C.gold} glow="rgba(233,194,122,.5)" />
        <div style={{ marginTop: 30 }}>
          <Words t={t} at={51.44} text="تعدّيه… والإدارة بتتبلّغ إنك جاهز للخطوة الجاية" size={52} color={C.ink} weight={800} stagger={0.07} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* 53.95 ─ 62.8  it's yours: skills you carry anywhere, and you climb */
const Yours: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 53.9, 62.85, 0.35, 0.3);
  const skills = ['الجوب ديسكريبشن', 'الستاندرد', 'المنيو والمكونات', 'الخدمة الأمريكية', 'التعامل مع الشكاوى'];
  const pack = p(t, 57.3, 1.2, 'inOut');
  const climb = p(t, 59.3, 3.2, 'inOut');
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 80 }}>
        <Words t={t} at={54.72} text="كل اللي بتتعلمه… بتاعك إنت." size={88} color={C.ink} glow="rgba(233,194,122,.35)" />
      </div>
      {/* skill chips gather into a bag you carry */}
      {skills.map((s, i) => {
        const k = p(t, 55.2 + i * 0.25, 0.6, 'back');
        const x0 = 260 + i * 290, y0 = 300 + (i % 2) * 90;
        const x = lerp(x0, 420, pack), y = lerp(y0, 700, pack);
        return (
          <div key={i} style={{
            position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${lerp(0.6, 1, k) * lerp(1, 0.35, pack)})`, opacity: k * (1 - pack * 0.9),
            fontFamily: font, fontWeight: 800, fontSize: 36, color: '#06110b', background: C.gold, padding: '12px 28px', borderRadius: 999, whiteSpace: 'nowrap',
          }}>{s}</div>
        );
      })}
      <div style={{ position: 'absolute', left: 420 - 90, top: 610, fontSize: 170, opacity: p(t, 56.9, 0.4), transform: `translateX(${pack * 20}px)` }}>💼</div>
      <div style={{ position: 'absolute', left: 230, top: 830, width: 400, textAlign: 'center', fontFamily: font, fontWeight: 800, fontSize: 40, color: C.gold, opacity: p(t, 57.7, 0.4) }}>معاك في أي مكان</div>
      {/* staircase */}
      <div style={{ position: 'absolute', left: 900, top: 380, width: 820, height: 520 }}>
        {[0, 1, 2, 3].map((i) => {
          const k = p(t, 59.3 + i * 0.45, 0.5, 'out4');
          return (
            <div key={i} style={{
              position: 'absolute', left: i * 200, bottom: 0, width: 190, height: 110 + i * 120, borderRadius: '18px 18px 0 0',
              background: `linear-gradient(180deg, rgba(47,191,113,${0.35 + i * 0.15}), rgba(47,191,113,.08))`, border: '1px solid rgba(47,191,113,.6)',
              transformOrigin: 'bottom', transform: `scaleY(${k})`, display: 'grid', placeItems: 'start center', paddingTop: 14,
              fontFamily: font, fontWeight: 900, fontSize: 32, color: C.ink,
            }}>مستوى {i + 1}</div>
          );
        })}
        <div style={{ position: 'absolute', left: lerp(40, 650, climb), bottom: lerp(130, 490, climb), fontSize: 70, opacity: p(t, 59.3, 0.3) }}>🧑‍🍳</div>
      </div>
      <div style={{ position: 'absolute', left: 760, width: 1100, top: 250, textAlign: 'center' }}>
        <Words t={t} at={60.6} text="هو اللي بيتطلب… وهو اللي بيكبر." size={54} color={C.green} />
      </div>
    </AbsoluteFill>
  );
};

/* 62.8 ─ 66.35  chant */
const Chant: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 62.8, 66.4, 0.2, 0.3);
  const items: [number, string, string][] = [[62.94, 'اتعلم', 'ببلاش'], [64.0, 'اتكافئ', 'على تعبك'], [65.28, 'اكبر', 'بسرعة']];
  return (
    <AbsoluteFill style={{ opacity: o, display: 'flex', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 56 }}>
      {items.map(([at, a, b], i) => {
        const k = p(t, at, 0.5, 'out4');
        return (
          <Glass key={i} edge="rgba(233,194,122,.55)" style={{ position: 'relative', width: 480, height: 360, display: 'grid', placeItems: 'center', textAlign: 'center', opacity: k, transform: `translateY(${(1 - k) * 120}px) scale(${lerp(1.3, 1, k)})` }}>
            <div>
              <div style={{ fontSize: 110, fontWeight: 900, color: C.gold, lineHeight: 1.15 }}>{a}</div>
              <div style={{ fontSize: 64, fontWeight: 800, color: C.ink }}>{b}</div>
            </div>
          </Glass>
        );
      })}
    </AbsoluteFill>
  );
};

/* 66.35 ─ end  CTA */
const End: React.FC<{ t: number }> = ({ t }) => {
  const o = p(t, 66.3, 0.5);
  const lg = p(t, 66.4, 0.9, 'out4');
  return (
    <AbsoluteFill style={{ opacity: o, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 30 }}>
      <div style={{ opacity: lg, transform: `scale(${lerp(1.15, 1, lg)})`, filter: `blur(${(1 - lg) * 16}px)` }}>
        <Logo w={600} />
      </div>
      <Words t={t} at={66.46} text="افتح سيرفيو النهارده…" size={84} color={C.ink} />
      <Words t={t} at={67.64} text="دقيقة واحدة بس." size={60} color={C.dim} weight={700} />
      <div style={{ marginTop: 10, transform: `scale(${lerp(1.4, 1, p(t, 69.0, 0.5, 'out4'))})`, opacity: p(t, 69.0, 0.3) }}>
        <Words t={t} at={69.0} text="علشانك إنت." size={120} color={C.gold} glow="rgba(233,194,122,.6)" stagger={0.15} />
      </div>
    </AbsoluteFill>
  );
};

const SFX: [number, string, number][] = [
  [0.1, 'tick', 0.5], [1.4, 'pop', 0.4], [2.9, 'whoosh', 0.35], [6.4, 'hit', 0.6],
  [7.9, 'pop', 0.5], [10.4, 'glitch', 0.45], [10.4, 'hit', 0.5], [12.24, 'boom', 0.7],
  [14.92, 'hit', 0.45], [16.12, 'hit', 0.45], [18.24, 'boom', 0.6],
  [19.8, 'whoosh', 0.4], [22.52, 'boom', 0.9],
  [26.3, 'riser', 0.9], [28.48, 'shimmer', 0.35], [29.76, 'shimmer', 0.35], [31.08, 'shimmer', 0.45],
  [32.55, 'boom', 1], [32.55, 'shimmer', 0.8],
  [33.3, 'whoosh', 0.5], [35.12, 'pop', 0.45], [36.48, 'pop', 0.45], [38.72, 'pop', 0.45],
  [41.6, 'whoosh', 0.5], [44.3, 'ding', 0.6], [46.2, 'ding', 0.45],
  [48.7, 'whoosh', 0.5], [49.8, 'hit', 0.6], [49.8, 'shimmer', 0.5],
  [54.0, 'whoosh', 0.45], [57.3, 'whoosh', 0.4], [59.3, 'pop', 0.35], [59.75, 'pop', 0.35], [60.2, 'pop', 0.35], [60.65, 'pop', 0.4],
  [62.94, 'hit', 0.6], [64.0, 'hit', 0.6], [65.28, 'boom', 0.7],
  [66.35, 'whoosh', 0.5], [66.4, 'shimmer', 0.7], [69.0, 'boom', 0.8],
];

export const StaffFilm: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps - V;
  const problem = t < 25.7, whisper = t >= 25.7 && t < 32.55;
  const tint = problem ? 'rgba(255,70,60,.42)' : whisper ? 'rgba(20,20,20,.2)' : 'rgba(47,191,113,.55)';
  const tint2 = problem ? 'rgba(60,90,160,.45)' : whisper ? 'rgba(10,10,10,.2)' : t > 41.5 && t < 48.8 ? 'rgba(233,194,122,.55)' : 'rgba(233,194,122,.35)';
  const musicVolume = (f: number) => {
    const s = f / fps - V;
    const base = s < 25.7 ? 0.1 : s < 32.55 ? interpolate(s, [25.7, 26.5], [0.1, 0.02], { extrapolateRight: 'clamp' }) : 0.15;
    return base * interpolate(f, [0, 30], [0, 1], { extrapolateRight: 'clamp' }) * interpolate(f, [STAFF_DURATION - 60, STAFF_DURATION - 1], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  };
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Backdrop t={t} tint={tint} tint2={tint2} energy={whisper ? 0.2 : 1} />
      <Particles t={t} color={problem ? '#ffb3a7' : C.gold} opacity={whisper ? 0.3 : 0.8} />
      {t < 7.9 && <Grind t={t} />}
      {t > 7.5 && t < 14.1 && <Untaught t={t} />}
      {t > 13.7 && t < 19.9 && <Stuck t={t} />}
      {t > 19.6 && t < 25.9 && <Cost t={t} />}
      {t > 25.6 && t < 32.7 && <Whisper t={t} />}
      {t > 32.5 && t < 33.7 && <Reveal t={t} at={32.55} />}
      {t > 33.1 && t < 41.9 && <Daily t={t} />}
      {t > 41.4 && t < 48.9 && <Bonus t={t} />}
      {t > 48.5 && t < 54.1 && <Promotion t={t} />}
      {t > 53.8 && t < 63.0 && <Yours t={t} />}
      {t > 62.7 && t < 66.6 && <Chant t={t} />}
      {t > 66.2 && <End t={t} />}
      <LightSweep t={t} at={32.5} dur={1.2} color="rgba(255,230,180,.35)" />
      <LightSweep t={t} at={66.3} dur={1.6} />
      <Vignette strength={whisper ? 0.95 : 0.8} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: lerp(90, 0, p(t, 32.5, 0.8, 'out4')), background: '#000' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: lerp(90, 0, p(t, 32.5, 0.8, 'out4')), background: '#000' }} />
      <Sequence from={Math.round(V * fps)}>
        <Audio src={staticFile('voice_staff.mp3')} volume={0.85} />
      </Sequence>
      <Audio src={staticFile('music.mp3')} volume={musicVolume} />
      {SFX.map(([at, name, vol], i) => (
        <Sequence key={i} from={Math.max(0, Math.round((at + V) * fps))} durationInFrames={Math.round(5 * fps)}>
          <Audio src={staticFile(`sfx/${name}.wav`)} volume={vol * 0.5} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
