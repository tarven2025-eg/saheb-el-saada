import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, clamp, lerp, p, win } from './lib';
import { Backdrop, Glass, Label, Laptop, LightSweep, Particles, Phone, Vignette, Words, font } from './components';

/* Owner pitch film for Saheb El Saada. Timestamps follow the voiceover's word timing (voice_owner.mp3, 44.7 s). */
const V = 0.5;
export const OWNER_FPS = 30;
export const OWNER_DURATION = Math.round((44.7 + V + 3.2) * OWNER_FPS);

const SaadaLogo: React.FC<{ w: number; style?: React.CSSProperties }> = ({ w, style }) => (
  <Img src={staticFile('saada-logo.png')} style={{ width: w, height: (w * 250) / 700, borderRadius: w * 0.04, boxShadow: '0 30px 80px rgba(0,0,0,.6)', ...style }} />
);

/* 0 ─ 7.0  a guest asks, the waiter can't answer */
const Table: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, -0.5, 7.05, 0.4, 0.35);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 120, opacity: 1 - p(t, 2.2, 0.4) }}>
        <Words t={t} at={0} text="كل يوم في صاحب السعادة…" size={84} color={C.dim} weight={800} />
      </div>
      <Glass edge="rgba(255,255,255,.25)" style={{ right: 260, top: 300, padding: '30px 48px', borderRadius: '44px 44px 8px 44px', opacity: p(t, 2.3, 0.3), transform: `translateY(${(1 - p(t, 2.3, 0.5, 'back')) * 50}px)` }}>
        <div style={{ fontSize: 28, color: C.dim, fontWeight: 700 }}>👤 ضيف</div>
        <div style={{ fontSize: 72, fontWeight: 900 }}>«الطبق ده فيه إيه؟»</div>
      </Glass>
      <Glass edge="rgba(255,90,78,.5)" style={{ left: 260, top: 560, padding: '30px 48px', borderRadius: '44px 44px 44px 8px', opacity: p(t, 5.0, 0.3), transform: `translateY(${(1 - p(t, 5.0, 0.5, 'back')) * 50}px)` }}>
        <div style={{ fontSize: 28, color: C.dim, fontWeight: 700 }}>🙋 الويتر</div>
        <div style={{ fontSize: 72, fontWeight: 900, color: C.dim }}>«ثانية… هسأل المطبخ»</div>
      </Glass>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 110 }}>
        <Words t={t} at={5.9} text="مش عارف يرد." size={110} color={C.red} glow="rgba(255,90,78,.5)" />
      </div>
    </AbsoluteFill>
  );
};

/* 7.0 ─ 13.1  month end: a hand-coloured sheet and a calculator */
const Paper: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 7.0, 13.15, 0.35, 0.35);
  const cols = 14, rows = 8;
  const painted = Math.floor(clamp((t - 8.3) / 3.6) * cols * rows);
  const colors = ['#2fbf71', '#e9c27a', '#ff5a4e', '#111'];
  const sum = Math.floor(clamp((t - 10.9) / 2.0) * 184500);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 90 }}>
        <Words t={t} at={7.1} text="وآخر الشهر؟" size={92} color={C.ink} />
      </div>
      <div style={{ position: 'absolute', right: 170, top: 300, width: 900, display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 6, padding: 22, borderRadius: 18, background: '#f4efe6', boxShadow: '0 40px 90px rgba(0,0,0,.6)', transform: `rotate(-2deg) translateY(${(1 - p(t, 7.6, 0.6)) * 60}px)`, opacity: p(t, 7.6, 0.4) }}>
        {Array.from({ length: cols * rows }, (_, i) => (
          <div key={i} style={{ height: 44, borderRadius: 4, border: '1px solid #d8cfbf', background: i < painted ? colors[(i * 7 + (i % 5)) % 4] : '#fbf8f2', opacity: i < painted ? 0.85 : 1 }} />
        ))}
      </div>
      <div style={{ position: 'absolute', right: 170, top: 760, fontFamily: font, fontSize: 40, fontWeight: 800, color: C.dim, opacity: p(t, 8.3, 0.4) }}>شيت حضور… بيتلوّن بالإيد</div>
      <Glass style={{ left: 190, top: 330, width: 460, padding: 34, opacity: p(t, 10.6, 0.4), transform: `translateY(${(1 - p(t, 10.6, 0.5, 'back')) * 60}px)` }}>
        <div style={{ fontSize: 28, color: C.dim, fontWeight: 700 }}>🧮 المرتبات</div>
        <div style={{ fontSize: 84, fontWeight: 900, direction: 'ltr', textAlign: 'left', fontVariantNumeric: 'tabular-nums' }}>{sum.toLocaleString('en-US')}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginTop: 14 }}>
          {Array.from({ length: 16 }, (_, i) => <div key={i} style={{ height: 50, borderRadius: 10, background: 'rgba(255,255,255,.1)' }} />)}
        </div>
      </Glass>
    </AbsoluteFill>
  );
};

/* 13.1 ─ 20.0  five left in one month; each replacement starts from zero */
const Leavers: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 13.1, 20.05, 0.35, 0.3);
  const gone = [14.95, 15.25, 15.55, 15.85, 16.15];
  const bar = t < 17.9 ? 0.78 : lerp(0.78, 0, p(t, 17.95, 0.7, 'inOut'));
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 90 }}>
        <Words t={t} at={13.2} text="في شهر واحد بس…" size={80} color={C.dim} weight={800} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 240, display: 'flex', justifyContent: 'center', gap: 60, direction: 'rtl' }}>
        {gone.map((at, i) => {
          const k = p(t, at, 0.5);
          return (
            <div key={i} style={{ fontSize: 150, opacity: lerp(1, 0.15, k), filter: `grayscale(${k})`, transform: `translateY(${k * 40}px)` }}>👤</div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 470 }}>
        <Words t={t} at={14.9} text="5 موظفين سابوا" size={110} color={C.red} glow="rgba(255,90,78,.45)" />
      </div>
      <div style={{ position: 'absolute', left: 460, right: 460, top: 720, opacity: p(t, 16.3, 0.4) }}>
        <div style={{ fontFamily: font, fontSize: 36, fontWeight: 800, color: C.dim, direction: 'rtl', marginBottom: 14 }}>المنيو والخدمة — الموظف الجديد</div>
        <div style={{ height: 34, borderRadius: 20, background: 'rgba(255,255,255,.1)', overflow: 'hidden', direction: 'rtl' }}>
          <div style={{ height: '100%', width: `${bar * 100}%`, background: t < 17.9 ? C.gold : C.red, borderRadius: 20 }} />
        </div>
        <div style={{ fontFamily: font, fontSize: 64, fontWeight: 900, color: C.red, direction: 'rtl', marginTop: 16, opacity: p(t, 18.0, 0.3) }}>من الصفر… على حساب الضيف</div>
      </div>
    </AbsoluteFill>
  );
};

/* 20.0 ─ 22.8  turn */
const Turn: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 20.0, 22.85, 0.3, 0.3);
  return (
    <AbsoluteFill style={{ opacity: o, alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 40 }}>
      <SaadaLogo w={520} style={{ opacity: p(t, 20.9, 0.5), transform: `scale(${lerp(0.85, 1, p(t, 20.9, 0.8, 'back'))})` }} />
      <Words t={t} at={20.1} text="طب تخيّل…" size={70} color={C.dim} weight={800} />
      <Words t={t} at={21.05} text="الفريق كله في إيدك." size={128} color={C.gold} glow="rgba(233,194,122,.5)" />
    </AbsoluteFill>
  );
};

const Caption: React.FC<{ t: number; at: number; label: string; text: string; side?: 'left' | 'right'; top?: number }> = ({ t, at, label, text, side = 'right', top = 360 }) => (
  <div style={{ position: 'absolute', [side]: 120, top, width: 620, direction: 'rtl', fontFamily: font, opacity: p(t, at, 0.4), transform: `translateY(${(1 - p(t, at, 0.6)) * 40}px)` }}>
    <Label>{label}</Label>
    <div style={{ fontSize: 76, fontWeight: 900, color: C.ink, lineHeight: 1.25, marginTop: 20 }}>{text}</div>
  </div>
);

/* 22.8 ─ 27.0  daily training on the phone */
const Train: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 22.75, 27.0, 0.35, 0.3);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Phone t={t} x={-380} ry={14} screens={[{ src: 'o_p-home', at: 22.7 }, { src: 'o_p-daily', at: 24.2 }]} glow="rgba(233,194,122,.35)" />
      <Caption t={t} at={23.1} label="كل موظف" text="بيتدرّب دقيقة كل يوم من موبايله" />
    </AbsoluteFill>
  );
};

/* 27.0 ─ 30.7  attendance from the fingerprint sheet */
const Attend: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 26.95, 30.75, 0.35, 0.3);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Laptop t={t} x={-260} y={60} scale={0.78} ry={-8} screens={[{ src: 'o_d-attendance', at: 26.9, zoom: [80, 20, 1.25] }]} />
      <Caption t={t} at={27.0} label="الحضور" text="ترفع شيت البصمة… والباقي لوحده" top={300} />
    </AbsoluteFill>
  );
};

/* 30.7 ─ 36.4  payroll with every piece */
const Pay: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 30.7, 36.45, 0.35, 0.3);
  const chips: [number, string, string][] = [[31.64, 'الحافز', C.green], [32.4, 'الجزاءات', C.red], [33.24, 'السلف', C.gold], [34.21, 'التصفية', C.ink]];
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Laptop t={t} x={-260} y={60} scale={0.78} ry={-8} screens={[{ src: 'o_d-payroll', at: 30.6, zoom: [70, 40, 1.2] }]} />
      <div style={{ position: 'absolute', right: 120, top: 220, width: 620, direction: 'rtl', fontFamily: font }}>
        <div style={{ opacity: p(t, 30.75, 0.4) }}><Label>المرتب</Label></div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 26 }}>
          {chips.map(([at, txt, col]) => (
            <div key={txt} style={{ fontSize: 64, fontWeight: 900, color: col, opacity: p(t, at, 0.3), transform: `translateX(${(1 - p(t, at, 0.5, 'back')) * -60}px)` }}>✓ {txt}</div>
          ))}
        </div>
        <div style={{ fontSize: 56, fontWeight: 900, color: C.gold, marginTop: 30, opacity: p(t, 35.0, 0.35) }}>جاهز بورقة القبض</div>
      </div>
    </AbsoluteFill>
  );
};

/* 36.4 ─ 42.2  it is live today: 98 staff */
const Live: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 36.4, 42.25, 0.35, 0.3);
  const n = Math.round(clamp((t - 39.9) / 1.2) ** 0.6 * 98);
  return (
    <AbsoluteFill style={{ opacity: o, alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 26 }}>
      <Words t={t} at={36.45} text="ده مش فكرة على ورق." size={80} color={C.dim} weight={800} />
      <div style={{ opacity: p(t, 38.6, 0.4) }}><SaadaLogo w={440} /></div>
      <div style={{ fontFamily: font, fontSize: 220, fontWeight: 900, color: C.gold, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums', opacity: p(t, 39.85, 0.3), textShadow: '0 0 80px rgba(233,194,122,.45)' }}>{n}</div>
      <div style={{ fontFamily: font, fontSize: 56, fontWeight: 800, color: C.ink, direction: 'rtl', opacity: p(t, 40.7, 0.4) }}>موظف شغالين عليه دلوقتي، بأكوادهم</div>
    </AbsoluteFill>
  );
};

/* 42.2 ─ end  the ask */
const Ask: React.FC<{ t: number }> = ({ t }) => (
  <AbsoluteFill style={{ opacity: p(t, 42.2, 0.4), alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 44 }}>
    <SaadaLogo w={600} style={{ opacity: p(t, 42.3, 0.6) }} />
    <Words t={t} at={42.28} text="الموقع جاهز…" size={96} color={C.ink} />
    <Words t={t} at={43.44} text="ناقص بس قرارك." size={140} color={C.gold} glow="rgba(233,194,122,.55)" />
  </AbsoluteFill>
);

const SFX: [number, string, number][] = [
  [0.05, 'tick', 0.4], [2.3, 'pop', 0.5], [5.0, 'pop', 0.4], [5.9, 'hit', 0.7],
  [7.1, 'whoosh', 0.4], [8.3, 'tick', 0.3], [10.6, 'pop', 0.45],
  [13.2, 'whoosh', 0.4], [14.9, 'boom', 0.8], [17.95, 'glitch', 0.5],
  [20.0, 'riser', 0.8], [21.05, 'boom', 1], [21.05, 'shimmer', 0.8],
  [22.75, 'whoosh', 0.5], [24.2, 'pop', 0.4], [26.95, 'whoosh', 0.5],
  [30.7, 'whoosh', 0.5], [31.64, 'ding', 0.45], [32.4, 'ding', 0.45], [33.24, 'ding', 0.45], [34.21, 'ding', 0.55],
  [36.4, 'whoosh', 0.45], [39.9, 'hit', 0.7], [41.1, 'shimmer', 0.6],
  [42.2, 'whoosh', 0.5], [43.44, 'boom', 0.9], [43.44, 'shimmer', 0.7],
];

export const OwnerFilm: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps - V;
  const pain = t < 20.0;
  const tint = pain ? 'rgba(255,70,60,.40)' : 'rgba(15,107,99,.65)';
  const tint2 = pain ? 'rgba(60,90,160,.40)' : 'rgba(233,194,122,.40)';
  const musicVolume = (f: number) => {
    const s = f / fps - V;
    const base = s < 20 ? 0.08 : 0.13;
    return base * interpolate(f, [0, 30], [0, 1], { extrapolateRight: 'clamp' }) * interpolate(f, [OWNER_DURATION - 60, OWNER_DURATION - 1], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  };
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Backdrop t={t} tint={tint} tint2={tint2} />
      <Particles t={t} color={pain ? '#ffb3a7' : C.gold} opacity={0.7} />
      {t < 7.2 && <Table t={t} />}
      {t > 6.8 && t < 13.3 && <Paper t={t} />}
      {t > 12.9 && t < 20.2 && <Leavers t={t} />}
      {t > 19.8 && t < 23.0 && <Turn t={t} />}
      {t > 22.6 && t < 27.2 && <Train t={t} />}
      {t > 26.8 && t < 30.9 && <Attend t={t} />}
      {t > 30.5 && t < 36.6 && <Pay t={t} />}
      {t > 36.2 && t < 42.4 && <Live t={t} />}
      {t > 42.0 && <Ask t={t} />}
      <LightSweep t={t} at={21.0} dur={1.2} color="rgba(255,230,180,.35)" />
      <LightSweep t={t} at={43.4} dur={1.4} />
      <Vignette strength={0.8} />
      <Sequence from={Math.round(V * fps)}>
        <Audio src={staticFile('voice_owner.mp3')} volume={0.95} />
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
