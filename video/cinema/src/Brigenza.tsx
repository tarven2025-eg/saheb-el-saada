import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, clamp, lerp, p, win } from './lib';
import { Backdrop, Glass, Label, Laptop, LightSweep, Particles, Phone, Vignette, Words, font } from './components';

/* Brigenza launch ad for restaurant owners (~38 s). One component renders both 9:16 and 16:9.
   Timestamps follow the voiceover's word timing (voice_brigenza.mp3, 35.5 s). */
const V = 0.4;
export const BZ_FPS = 30;
export const BZ_DURATION = Math.round((35.6 + V + 3.0) * BZ_FPS);
const TEAL = '#2fa89a';

const useLayout = () => {
  const { width, height } = useVideoConfig();
  return { W: width, H: height, vert: height > width };
};

/** Devices are authored on a 1920×1080 stage; this centres that stage in any frame size. */
const Stage: React.FC<{ children: React.ReactNode; dy?: number; scale?: number }> = ({ children, dy = 0, scale = 1 }) => {
  const { W, H } = useLayout();
  return (
    <div style={{ position: 'absolute', left: (W - 1920) / 2, top: (H - 1080) / 2 + dy, width: 1920, height: 1080, transform: `scale(${scale})` }}>
      {children}
    </div>
  );
};

const Wordmark: React.FC<{ w: number; style?: React.CSSProperties }> = ({ w, style }) => (
  <Img src={staticFile('brigenza-logo-white.png')} style={{ width: w, height: (w * 295) / 1266, ...style }} />
);
const Icon: React.FC<{ w: number; style?: React.CSSProperties }> = ({ w, style }) => (
  <Img src={staticFile('brigenza-512.png')} style={{ width: w, height: w, boxShadow: '0 30px 90px rgba(0,0,0,.6)', borderRadius: w * 0.2, ...style }} />
);

const Center: React.FC<{ children: React.ReactNode; style?: React.CSSProperties; gap?: number }> = ({ children, style, gap = 30 }) => (
  <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap, padding: '0 70px', ...style }}>{children}</AbsoluteFill>
);

/* 0 ─ 4.1  every leaver walks out with what they learned */
const Hook: React.FC<{ t: number }> = ({ t }) => {
  const { vert } = useLayout();
  const o = win(t, -0.5, 4.15, 0.3, 0.3);
  const fly = p(t, 2.0, 1.6, 'inOut');
  const tags = ['المنيو', 'الخدمة', 'الزباين', 'التجربة'];
  return (
    <Center style={{ opacity: o }} gap={vert ? 50 : 30}>
      <Words t={t} at={0.1} text="كل موظف بيسيب مطعمك…" size={vert ? 96 : 104} color={C.ink} />
      <div style={{ position: 'relative', height: vert ? 380 : 260, width: '100%' }}>
        <div style={{ position: 'absolute', left: '50%', top: '50%', fontSize: vert ? 220 : 170, transform: `translate(-50%,-50%) translateX(${fly * (vert ? 0 : 520)}px) translateY(${fly * (vert ? 160 : 0)}px)`, opacity: lerp(1, 0.25, fly), filter: `grayscale(${fly})` }}>🚶</div>
        {tags.map((tg, i) => {
          const k = p(t, 2.1 + i * 0.12, 1.4, 'inOut');
          const ang = (i / tags.length) * Math.PI * 2 + 0.6;
          const r = vert ? 300 : 360;
          return (
            <div key={tg} style={{ position: 'absolute', left: '50%', top: '50%', fontFamily: font, fontWeight: 900, fontSize: vert ? 44 : 40, color: C.gold, padding: '10px 26px', borderRadius: 999, border: `2px solid ${C.gold}66`, background: 'rgba(233,194,122,.1)', direction: 'rtl', opacity: p(t, 1.0 + i * 0.1, 0.4) * (1 - k * 0.85), transform: `translate(-50%,-50%) translate(${Math.cos(ang) * r * (1 - k)}px, ${Math.sin(ang) * r * 0.55 * (1 - k)}px) translateX(${k * (vert ? 0 : 520)}px) translateY(${k * (vert ? 160 : 0)}px) scale(${lerp(1, 0.4, k)})` }}>{tg}</div>
          );
        })}
      </div>
      <Words t={t} at={2.0} text="بياخد معاه كل اللي اتعلّمه." size={vert ? 84 : 84} color={C.red} glow="rgba(255,90,78,.45)" />
    </Center>
  );
};

/* 4.1 ─ 6.9  the new hire learns on your guests */
const NewHire: React.FC<{ t: number }> = ({ t }) => {
  const { vert } = useLayout();
  const o = win(t, 4.1, 6.95, 0.3, 0.3);
  return (
    <Center style={{ opacity: o }} gap={40}>
      <div style={{ fontSize: vert ? 200 : 160, transform: `scale(${lerp(0.6, 1, p(t, 4.2, 0.5, 'back'))})`, opacity: p(t, 4.2, 0.3) }}>🧑‍🍳</div>
      <Words t={t} at={4.15} text="والجديد؟" size={vert ? 110 : 110} color={C.ink} />
      <Words t={t} at={5.0} text="بيتعلّم على حساب ضيوفك." size={vert ? 92 : 96} color={C.red} glow="rgba(255,90,78,.45)" />
    </Center>
  );
};

/* 6.9 ─ 9.4  a guest asks, the waiter can't answer */
const Ask: React.FC<{ t: number }> = ({ t }) => {
  const { vert } = useLayout();
  const o = win(t, 6.9, 9.45, 0.3, 0.3);
  const bubble = (at: number, who: string, txt: string, edge: string, dim: boolean, pos: React.CSSProperties) => (
    <Glass edge={edge} style={{ padding: '26px 44px', opacity: p(t, at, 0.3), transform: `translateY(${(1 - p(t, at, 0.5, 'back')) * 50}px)`, ...pos }}>
      <div style={{ fontSize: 30, color: C.dim, fontWeight: 700 }}>{who}</div>
      <div style={{ fontSize: vert ? 66 : 68, fontWeight: 900, color: dim ? C.dim : C.ink, whiteSpace: 'nowrap' }}>{txt}</div>
    </Glass>
  );
  return (
    <AbsoluteFill style={{ opacity: o }}>
      {bubble(6.95, '👤 ضيف', '«الطبق ده فيه إيه؟»', 'rgba(255,255,255,.25)', false, vert ? { right: 70, top: 520, borderRadius: '44px 44px 8px 44px' } : { right: 260, top: 230, borderRadius: '44px 44px 8px 44px' })}
      {bubble(7.85, '🙋 الويتر', '«ثانية… هسأل المطبخ»', 'rgba(255,90,78,.5)', true, vert ? { left: 70, top: 820, borderRadius: '44px 44px 44px 8px' } : { left: 260, top: 470, borderRadius: '44px 44px 44px 8px' })}
      <div style={{ position: 'absolute', left: 0, right: 0, top: vert ? 1180 : 780 }}>
        <Words t={t} at={8.25} text="مش عارف يرد." size={vert ? 120 : 110} color={C.red} glow="rgba(255,90,78,.5)" />
      </div>
    </AbsoluteFill>
  );
};

/* 9.4 ─ 14.4  month end by hand */
const Month: React.FC<{ t: number }> = ({ t }) => {
  const { vert } = useLayout();
  const o = win(t, 9.4, 14.45, 0.3, 0.3);
  const cols = vert ? 10 : 14, rows = vert ? 9 : 7;
  const painted = Math.floor(clamp((t - 10.6) / 3.0) * cols * rows);
  const colors = ['#2fbf71', '#e9c27a', '#ff5a4e', '#111'];
  const sum = Math.floor(clamp((t - 11.5) / 2.4) * 184500);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: vert ? 230 : 80 }}>
        <Words t={t} at={9.45} text="وآخر الشهر؟" size={vert ? 110 : 96} color={C.ink} />
      </div>
      <div style={{ position: 'absolute', ...(vert ? { left: 90, top: 470, width: 900 } : { right: 170, top: 270, width: 880 }), display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 6, padding: 22, borderRadius: 18, background: '#f4efe6', boxShadow: '0 40px 90px rgba(0,0,0,.6)', transform: `rotate(-2deg) translateY(${(1 - p(t, 10.4, 0.6)) * 60}px)`, opacity: p(t, 10.4, 0.4) }}>
        {Array.from({ length: cols * rows }, (_, i) => (
          <div key={i} style={{ height: 44, borderRadius: 4, border: '1px solid #d8cfbf', background: i < painted ? colors[(i * 7 + (i % 5)) % 4] : '#fbf8f2', opacity: i < painted ? 0.85 : 1 }} />
        ))}
      </div>
      <Glass style={{ ...(vert ? { left: 250, top: 1130, width: 580 } : { left: 190, top: 300, width: 470 }), padding: 34, opacity: p(t, 11.4, 0.4), transform: `translateY(${(1 - p(t, 11.4, 0.5, 'back')) * 60}px)` }}>
        <div style={{ fontSize: 30, color: C.dim, fontWeight: 700 }}>🧮 المرتبات</div>
        <div style={{ fontSize: 88, fontWeight: 900, direction: 'ltr', textAlign: 'left', fontVariantNumeric: 'tabular-nums' }}>{sum.toLocaleString('en-US')}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginTop: 14 }}>
          {Array.from({ length: 12 }, (_, i) => <div key={i} style={{ height: 46, borderRadius: 10, background: 'rgba(255,255,255,.1)' }} />)}
        </div>
      </Glass>
      <div style={{ position: 'absolute', left: 0, right: 0, top: vert ? 1640 : 900 }}>
        <Words t={t} at={13.1} text="كله بالإيد." size={vert ? 100 : 86} color={C.red} glow="rgba(255,90,78,.45)" />
      </div>
    </AbsoluteFill>
  );
};

/* 14.4 ─ 18.3  what it costs every day */
const Cost: React.FC<{ t: number }> = ({ t }) => {
  const { vert } = useLayout();
  const o = win(t, 14.4, 18.35, 0.3, 0.3);
  const items: [number, string, string][] = [[15.95, '😞', 'ضيوف'], [16.7, '💸', 'فلوس'], [17.55, '⏳', 'وقت']];
  return (
    <Center style={{ opacity: o }} gap={vert ? 60 : 40}>
      <Words t={t} at={14.45} text="كل يوم كده… بتخسر" size={vert ? 100 : 96} color={C.ink} />
      <div style={{ display: 'flex', flexDirection: vert ? 'column' : 'row', gap: vert ? 34 : 60, direction: 'rtl' }}>
        {items.map(([at, e, txt]) => (
          <div key={txt} style={{ display: 'flex', alignItems: 'center', gap: 22, fontFamily: font, fontWeight: 900, fontSize: vert ? 104 : 96, color: C.red, opacity: p(t, at, 0.3), transform: `scale(${lerp(1.4, 1, p(t, at, 0.5, 'back'))})`, textShadow: '0 0 50px rgba(255,90,78,.45)' }}>
            <span style={{ fontSize: vert ? 96 : 84 }}>{e}</span>{txt}
          </div>
        ))}
      </div>
    </Center>
  );
};

/* 18.3 ─ 19.6  reveal */
const Reveal: React.FC<{ t: number }> = ({ t }) => {
  const { vert } = useLayout();
  const o = win(t, 18.3, 19.65, 0.2, 0.3);
  const k = p(t, 18.55, 0.9, 'back');
  return (
    <Center style={{ opacity: o }} gap={50}>
      <Words t={t} at={18.4} text="قابل" size={vert ? 80 : 72} color={C.dim} weight={800} />
      <Wordmark w={vert ? 900 : 1000} style={{ opacity: p(t, 18.55, 0.4), transform: `scale(${lerp(0.8, 1, k)})`, filter: `drop-shadow(0 0 60px rgba(47,168,154,.55))` }} />
    </Center>
  );
};

const Caption: React.FC<{ t: number; at: number; label: string; text: string; sub?: string }> = ({ t, at, label, text, sub }) => {
  const { vert } = useLayout();
  return (
    <div style={{ position: 'absolute', direction: 'rtl', fontFamily: font, opacity: p(t, at, 0.4), transform: `translateY(${(1 - p(t, at, 0.6)) * 40}px)`, ...(vert ? { left: 70, right: 70, top: 170, textAlign: 'center' } : { right: 120, top: 330, width: 640 }) }}>
      <Label color={TEAL}>{label}</Label>
      <div style={{ fontSize: vert ? 82 : 78, fontWeight: 900, color: C.ink, lineHeight: 1.25, marginTop: 20 }}>{text}</div>
      {sub && <div style={{ fontSize: vert ? 44 : 40, fontWeight: 800, color: C.gold, marginTop: 14, opacity: p(t, at + 1.4, 0.4) }}>{sub}</div>}
    </div>
  );
};

/* 19.6 ─ 24.1  daily training on the phone */
const Train: React.FC<{ t: number }> = ({ t }) => {
  const { vert } = useLayout();
  const o = win(t, 19.55, 24.15, 0.3, 0.3);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Stage dy={vert ? 330 : 0}>
        <Phone t={t} x={vert ? 0 : -380} ry={vert ? 0 : 14} scale={vert ? 1.12 : 1} screens={[{ src: 'bz_p_home', at: 19.5 }, { src: 'bz_p_daily', at: 21.6 }]} glow="rgba(47,168,154,.4)" />
      </Stage>
      <Caption t={t} at={19.7} label="تدريب يومي" text="دقيقة كل يوم، على منيو مطعمك إنت" sub="من موبايل كل موظف" />
    </AbsoluteFill>
  );
};

/* 24.1 ─ 26.4  attendance */
const Attend: React.FC<{ t: number }> = ({ t }) => {
  const { vert } = useLayout();
  const o = win(t, 24.05, 26.45, 0.3, 0.3);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Stage dy={vert ? 300 : 60}>
        <Laptop t={t} x={vert ? 0 : -260} scale={vert ? 0.8 : 0.78} ry={vert ? 0 : -8} screens={[{ src: 'bz_d_att', at: 24.0, zoom: [80, 25, 1.3] }]} />
      </Stage>
      <Caption t={t} at={24.15} label="الحضور" text="بيتحسب لوحده من شيت البصمة" />
    </AbsoluteFill>
  );
};

/* 26.4 ─ 30.75  payroll */
const Pay: React.FC<{ t: number }> = ({ t }) => {
  const { vert } = useLayout();
  const o = win(t, 26.35, 30.8, 0.3, 0.3);
  const chips: [number, string, string][] = [[27.2, 'الحافز', C.green], [27.76, 'الجزاءات', C.red], [28.32, 'السلف', C.gold]];
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Stage dy={vert ? 420 : 60}>
        <Laptop t={t} x={vert ? 0 : -260} scale={vert ? 0.8 : 0.78} ry={vert ? 0 : -8} screens={[{ src: 'bz_d_pay', at: 26.3, zoom: [65, 45, 1.25] }]} />
      </Stage>
      <div style={{ position: 'absolute', direction: 'rtl', fontFamily: font, ...(vert ? { left: 70, right: 70, top: 160, textAlign: 'center' } : { right: 120, top: 250, width: 620 }) }}>
        <div style={{ opacity: p(t, 26.4, 0.4) }}><Label color={TEAL}>المرتب</Label></div>
        <div style={{ display: 'flex', flexDirection: vert ? 'row' : 'column', justifyContent: 'center', gap: vert ? 34 : 18, marginTop: 26 }}>
          {chips.map(([at, txt, col]) => (
            <div key={txt} style={{ fontSize: vert ? 62 : 66, fontWeight: 900, color: col, opacity: p(t, at, 0.3), transform: `translateY(${(1 - p(t, at, 0.5, 'back')) * 40}px)` }}>✓ {txt}</div>
          ))}
        </div>
        <div style={{ fontSize: vert ? 70 : 50, fontWeight: 900, color: C.ink, marginTop: 30, whiteSpace: 'nowrap', opacity: p(t, 29.05, 0.35) }}>جاهز… من غير آلة حاسبة</div>
      </div>
    </AbsoluteFill>
  );
};

/* 30.75 ─ 33.3  promise */
const Promise_: React.FC<{ t: number }> = ({ t }) => {
  const { vert } = useLayout();
  const o = win(t, 30.75, 33.35, 0.3, 0.3);
  return (
    <Center style={{ opacity: o }} gap={50}>
      <Icon w={vert ? 300 : 240} style={{ opacity: p(t, 30.8, 0.4), transform: `scale(${lerp(0.7, 1, p(t, 30.8, 0.7, 'back'))})` }} />
      <Words t={t} at={30.8} text="Brigenza" size={vert ? 120 : 110} color={C.ink} style={{ direction: 'ltr' }} />
      <Words t={t} at={31.65} text="فريقك… مدرَّب كل يوم." size={vert ? 100 : 100} color={C.gold} glow="rgba(233,194,122,.5)" />
    </Center>
  );
};

/* 33.3 ─ end  call to action */
const CTA: React.FC<{ t: number }> = ({ t }) => {
  const { vert } = useLayout();
  const pulse = 1 + Math.sin(Math.max(0, t - 34.6) * 5) * 0.025 * p(t, 34.6, 0.5);
  return (
    <Center style={{ opacity: p(t, 33.3, 0.4) }} gap={vert ? 70 : 46}>
      <Wordmark w={vert ? 800 : 760} style={{ opacity: p(t, 33.35, 0.5) }} />
      <Words t={t} at={33.4} text="ابدأ تجربة 14 يوم مجانًا" size={vert ? 92 : 90} color={C.ink} />
      <div style={{ fontFamily: font, fontWeight: 900, fontSize: vert ? 64 : 58, color: '#06302c', background: `linear-gradient(135deg, ${C.gold}, #f5c56a)`, padding: vert ? '26px 64px' : '20px 56px', borderRadius: 999, direction: 'ltr', boxShadow: '0 20px 60px rgba(233,194,122,.45)', opacity: p(t, 34.6, 0.4), transform: `scale(${lerp(0.85, 1, p(t, 34.6, 0.5, 'back')) * pulse})` }}>brigenza.web.app</div>
      <div style={{ fontFamily: font, fontWeight: 700, fontSize: vert ? 40 : 34, color: C.dim, direction: 'rtl', opacity: p(t, 35.4, 0.5) }}>من غير فيزا · تلغي في أي وقت</div>
    </Center>
  );
};

const SFX: [number, string, number][] = [
  [0.1, 'tick', 0.4], [2.0, 'whoosh', 0.5], [4.15, 'pop', 0.45], [5.0, 'hit', 0.6],
  [6.95, 'pop', 0.5], [7.85, 'pop', 0.4], [8.25, 'hit', 0.7],
  [9.45, 'whoosh', 0.4], [10.6, 'tick', 0.3], [11.4, 'pop', 0.45], [13.1, 'glitch', 0.5],
  [14.45, 'whoosh', 0.4], [15.95, 'boom', 0.55], [16.7, 'boom', 0.55], [17.55, 'boom', 0.7],
  [18.0, 'riser', 0.8], [18.55, 'boom', 1], [18.55, 'shimmer', 0.8],
  [19.6, 'whoosh', 0.5], [21.6, 'pop', 0.4], [24.05, 'whoosh', 0.5],
  [26.35, 'whoosh', 0.5], [27.2, 'ding', 0.45], [27.76, 'ding', 0.45], [28.32, 'ding', 0.5],
  [30.8, 'shimmer', 0.6], [33.3, 'whoosh', 0.5], [34.6, 'boom', 0.9], [34.6, 'shimmer', 0.7],
];

export const BrigenzaAd: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, height, width } = useVideoConfig();
  const t = frame / fps - V;
  const pain = t < 18.3;
  const tint = pain ? 'rgba(255,70,60,.40)' : 'rgba(15,107,99,.7)';
  const tint2 = pain ? 'rgba(60,90,160,.40)' : 'rgba(233,194,122,.38)';
  const musicVolume = (f: number) => {
    const s = f / fps - V;
    const base = s < 18.3 ? 0.08 : 0.14;
    return base * interpolate(f, [0, 30], [0, 1], { extrapolateRight: 'clamp' }) * interpolate(f, [BZ_DURATION - 60, BZ_DURATION - 1], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  };
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Backdrop t={t} tint={tint} tint2={tint2} />
      <Particles t={t} color={pain ? '#ffb3a7' : C.gold} opacity={0.6} />
      {height > width && <div style={{ position: 'absolute', left: 0, top: 960, width: 1920, height: 1080 }}><Particles t={t + 7} color={pain ? '#ffb3a7' : C.gold} opacity={0.6} /></div>}
      {t < 4.3 && <Hook t={t} />}
      {t > 3.9 && t < 7.1 && <NewHire t={t} />}
      {t > 6.7 && t < 9.6 && <Ask t={t} />}
      {t > 9.2 && t < 14.6 && <Month t={t} />}
      {t > 14.2 && t < 18.5 && <Cost t={t} />}
      {t > 18.1 && t < 19.8 && <Reveal t={t} />}
      {t > 19.4 && t < 24.3 && <Train t={t} />}
      {t > 23.9 && t < 26.6 && <Attend t={t} />}
      {t > 26.2 && t < 31.0 && <Pay t={t} />}
      {t > 30.6 && t < 33.5 && <Promise_ t={t} />}
      {t > 33.1 && <CTA t={t} />}
      <LightSweep t={t} at={18.5} dur={1.1} color="rgba(120,230,210,.35)" />
      <LightSweep t={t} at={34.6} dur={1.3} />
      <Vignette strength={0.8} />
      <Sequence from={Math.round(V * fps)}>
        <Audio src={staticFile('voice_brigenza.mp3')} volume={0.95} />
      </Sequence>
      <Audio src={staticFile('music.mp3')} volume={musicVolume} />
      {SFX.map(([at, name, vol], i) => (
        <Sequence key={i} from={Math.max(0, Math.round((at + V) * fps))} durationInFrames={Math.round(5 * fps)}>
          <Audio src={staticFile(`sfx/${name}.wav`)} volume={vol * 0.45} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
