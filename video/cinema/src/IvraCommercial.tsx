import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, win } from './lib';
import { font } from './components';

/* IVRA premium 3D commercial (45 s, 1080×1920). 3D plates are rendered in Blender (video/blender/ivra3d.py) on a
   transparent background and composited here on a clean white studio. Real IVRA screens only (public/ivra3d_scr).
   Beats: 0–4 logo assembles from falling beads · 4–11 miniature restaurant · 11–19 attendance / shifts / hours ·
   19–29 the IVRA screens (phone + desktop) · 29–37 the calm restaurant + result cards · 37–45 logo + CTA. */

export const IC_FPS = 30;
export const IC_DURATION = 45 * IC_FPS;
const TEAL = '#00524F', ORANGE = '#F5A623', INK = '#0E2422', BG = '#F4F4F6';
const W = 1080, H = 1920;

/* ---------- 3D plate (image sequence) ---------- */
const Plate: React.FC<{ shot: string; from: number; count: number; t: number; hold?: boolean; style?: React.CSSProperties }> = ({ shot, from, count, t, hold = true, style }) => {
  const f = Math.floor((t - from) * IC_FPS) + 1;
  if (f < 1 || (!hold && f > count)) return null;
  const n = Math.min(count, f);
  return <Img src={staticFile(`ivra3d/${shot}/${String(n).padStart(4, '0')}.png`)} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, ...style }} />;
};

/* ---------- type ---------- */
const Title: React.FC<{ t: number; at: number; out: number; text: string; y: number; size?: number; color?: string; dot?: boolean }> = ({ t, at, out, text, y, size = 96, color = INK, dot = true }) => {
  const words = text.split(' ');
  const o = 1 - p(t, out - 0.3, 0.3, 'in');
  if (t < at - 0.01 || o <= 0) return null;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: y, textAlign: 'center', direction: 'rtl', fontFamily: font, fontWeight: 800, fontSize: size, color, letterSpacing: -1, opacity: o, lineHeight: 1.2 }}>
      {words.map((w, i) => {
        const k = p(t, at + i * 0.09, 0.55, 'expo');
        return (
          <span key={i} style={{ display: 'inline-block', margin: '0 0.14em', opacity: k, transform: `translateY(${(1 - k) * 40}px)`, filter: `blur(${(1 - k) * 10}px)` }}>
            {w.replace(/\.$/, '')}{dot && w.endsWith('.') ? <span style={{ color: ORANGE }}>.</span> : null}
          </span>
        );
      })}
    </div>
  );
};

/* ---------- devices ---------- */
const Phone: React.FC<{ src: string; w?: number; scroll?: number; style?: React.CSSProperties }> = ({ src, w = 470, scroll = 0, style }) => {
  const h = w * 2.06;
  return (
    <div style={{ position: 'absolute', width: w, height: h, borderRadius: w * 0.14, background: '#0d0f10', padding: w * 0.03, boxShadow: '0 60px 120px rgba(10,30,28,.28), 0 20px 40px rgba(10,30,28,.18), inset 0 0 0 2px #3a3f42', ...style }}>
      <div style={{ width: '100%', height: '100%', borderRadius: w * 0.115, overflow: 'hidden', background: '#f6f1e7', position: 'relative' }}>
        <Img src={staticFile(src)} style={{ width: '100%', position: 'absolute', top: -scroll }} />
        <div style={{ position: 'absolute', top: w * 0.025, left: '50%', width: w * 0.28, height: w * 0.07, marginLeft: -w * 0.14, borderRadius: 99, background: '#0d0f10' }} />
      </div>
    </div>
  );
};
const Desk: React.FC<{ src: string; w?: number; scroll?: number; zoom?: number; style?: React.CSSProperties }> = ({ src, w = 960, scroll = 0, zoom = 1, style }) => {
  const h = w * 0.64;
  return (
    <div style={{ position: 'absolute', width: w, height: h + 70, ...style }}>
      <div style={{ width: w, height: h, borderRadius: 26, background: '#111416', padding: 16, boxShadow: '0 70px 140px rgba(10,30,28,.25), 0 20px 40px rgba(10,30,28,.15)' }}>
        <div style={{ width: '100%', height: '100%', borderRadius: 12, overflow: 'hidden', background: '#fbf8f2', position: 'relative' }}>
          <div style={{ height: 38, background: TEAL, display: 'flex', alignItems: 'center', padding: '0 18px', gap: 8 }}>
            {[0, 1, 2].map((i) => <div key={i} style={{ width: 11, height: 11, borderRadius: 9, background: 'rgba(255,255,255,.35)' }} />)}
            <div style={{ marginLeft: 'auto', fontFamily: font, fontWeight: 800, color: '#fff', fontSize: 18, letterSpacing: 3 }}>IVRA</div>
          </div>
          <Img src={staticFile(src)} style={{ width: `${zoom * 100}%`, position: 'absolute', right: 0, top: 38 - scroll }} />
        </div>
      </div>
      <div style={{ width: w * 0.22, height: 50, margin: '0 auto', background: 'linear-gradient(#c9ccd0,#e4e6e9)', clipPath: 'polygon(18% 0,82% 0,100% 100%,0 100%)' }} />
    </div>
  );
};

/* ---------- floating chip / card ---------- */
const Chip: React.FC<{ t: number; at: number; out: number; x: number; y: number; children: React.ReactNode; accent?: string }> = ({ t, at, out, x, y, children, accent = TEAL }) => {
  const k = p(t, at, 0.6, 'back'); const o = win(t, at, out, 0.25, 0.3);
  if (o <= 0) return null;
  const fl = Math.sin((t - at) * 2.2) * 8;
  return (
    <div style={{ position: 'absolute', left: x, top: y + fl, transform: `translate(-50%,-50%) scale(${0.6 + 0.4 * k}) perspective(900px) rotateX(${(1 - k) * 30}deg)`, opacity: o, direction: 'rtl',
      background: 'rgba(255,255,255,.92)', borderRadius: 30, padding: '22px 34px', boxShadow: '0 30px 60px rgba(10,30,28,.16), 0 6px 14px rgba(10,30,28,.08)', border: '1px solid rgba(255,255,255,.9)',
      fontFamily: font, fontWeight: 700, fontSize: 38, color: INK, display: 'flex', alignItems: 'center', gap: 16, whiteSpace: 'nowrap' }}>
      <div style={{ width: 16, height: 16, borderRadius: 9, background: accent, boxShadow: `0 0 0 6px ${accent}22` }} />
      {children}
    </div>
  );
};

/* ---------- solution: each feature is its own camera move ---------- */
type Feat = { at: number; label: string; kind: 'phone' | 'desk' | 'paper'; src: string; scroll: [number, number]; zoom?: number };
const FEATS: Feat[] = [
  { at: 19.15, label: 'الموظفين', kind: 'desk', src: 'ivra3d_scr/emps2.png', scroll: [0, 60], zoom: 1.35 },
  { at: 20.9, label: 'الحضور والانصراف', kind: 'phone', src: 'ivra3d_scr/att_phone.png', scroll: [0, 260] },
  { at: 22.4, label: 'الإجازات والتأخير', kind: 'desk', src: 'ivra3d_scr/late.png', scroll: [0, 160], zoom: 1.5 },
  { at: 23.95, label: 'المرتبات', kind: 'desk', src: 'ivra3d_scr/pay.png', scroll: [0, 120], zoom: 1.45 },
  { at: 25.1, label: 'الإضافي والخصومات', kind: 'paper', src: 'ivra3d_scr/slip.png', scroll: [260, 520] },
  { at: 26.65, label: 'التقارير', kind: 'phone', src: 'ivra3d_scr/kpi.png', scroll: [0, 120] },
];
const SOL_END = 27.9;

const FeatureShot: React.FC<{ t: number; f: Feat; next: number; i: number }> = ({ t, f, next, i }) => {
  if (t < f.at - 0.05 || t > next + 0.45) return null;
  const kin = p(t, f.at, 0.65, 'expo'); const kout = p(t, next, 0.45, 'in');
  const side = i % 2 ? -1 : 1;
  const ry = lerp(side * 38, side * -6, kin) + kout * side * -50;
  const tz = lerp(-500, 0, kin) + kout * 300;
  const tx = kout * side * -700;
  const loc = p(t, f.at, next - f.at + 0.4, 'sine');
  const scroll = lerp(f.scroll[0], f.scroll[1], loc);
  const o = Math.min(kin * 1.4, 1 - kout);
  const dev = f.kind === 'phone'
    ? <Phone src={f.src} w={500} scroll={scroll} style={{ left: (W - 500) / 2, top: 470 }} />
    : f.kind === 'paper'
      ? <div style={{ position: 'absolute', left: 110, top: 480, width: 860, height: 1080, borderRadius: 28, overflow: 'hidden', background: '#fff', boxShadow: '0 70px 140px rgba(10,30,28,.25), 0 20px 40px rgba(10,30,28,.15)' }}><Img src={staticFile(f.src)} style={{ width: '100%', position: 'absolute', top: -scroll * 0.4 }} /></div>
      : <Desk src={f.src} w={960} zoom={f.zoom} scroll={scroll} style={{ left: 60, top: 660 }} />;
  return (
    <AbsoluteFill style={{ perspective: 1600, opacity: o }}>
      <AbsoluteFill style={{ transform: `translateX(${tx}px) translateZ(${tz}px) rotateY(${ry}deg) rotateX(${(1 - kin) * 8}deg)`, transformStyle: 'preserve-3d' }}>{dev}</AbsoluteFill>
      <div style={{ position: 'absolute', top: 300, left: 0, right: 0, textAlign: 'center' }}>
        <span style={{ display: 'inline-block', direction: 'rtl', fontFamily: font, fontWeight: 800, fontSize: 64, color: INK, opacity: p(t, f.at + 0.1, 0.4) * (1 - p(t, next, 0.12)), transform: `translateY(${(1 - p(t, f.at + 0.1, 0.5, 'expo')) * 30}px)` }}>
          <span style={{ display: 'inline-block', width: 18, height: 18, borderRadius: 10, background: ORANGE, marginLeft: 18, verticalAlign: 'middle' }} />{f.label}
        </span>
      </div>
    </AbsoluteFill>
  );
};

/* the finale of the solution: all screens float together */
const Wall: React.FC<{ t: number }> = ({ t }) => {
  const a = SOL_END; const k = p(t, a, 1.0, 'expo'); const o = win(t, a, 30.6, 0.3, 0.4);
  if (o <= 0) return null;
  const items: [string, 'phone' | 'desk', number, number, number, number][] = [
    ['ivra3d_scr/pay.png', 'desk', 60, 560, 0.62, -14], ['ivra3d_scr/late.png', 'desk', 430, 980, 0.62, 12],
    ['ivra3d_scr/att_phone.png', 'phone', 640, 380, 0.62, -10], ['ivra3d_scr/dash_phone.png', 'phone', 150, 1010, 0.58, 14],
  ];
  return (
    <AbsoluteFill style={{ perspective: 1800, opacity: o }}>
      {items.map(([src, kind, x, y, s, r], i) => {
        const ki = p(t, a + i * 0.1, 0.9, 'expo'); const fl = Math.sin(t * 1.4 + i) * 10;
        const el = kind === 'phone' ? <Phone src={src} w={470} /> : <Desk src={src} w={900} />;
        return <div key={i} style={{ position: 'absolute', left: x, top: y + fl + (1 - ki) * 300, transform: `scale(${s * (0.8 + 0.2 * ki)}) rotateY(${r * (1 - k * 0.4)}deg)`, transformOrigin: '0 0', opacity: ki }}>{el}</div>;
      })}
    </AbsoluteFill>
  );
};

/* ---------- main ---------- */
export const IvraCommercial: React.FC = () => {
  const frame = useCurrentFrame(); const t = frame / IC_FPS;
  // camera-like transitions between sections: scale + blur on the outgoing plate
  const sec = (a: number, b: number, sIn = 1.06, sOut = 0.94) => {
    const i = p(t, a, 0.6, 'expo'); const o = p(t, b - 0.35, 0.35, 'in');
    return { opacity: Math.min(i, 1 - o), transform: `scale(${lerp(sIn, 1, i) * lerp(1, sOut, o)})`, filter: `blur(${(1 - i) * 14 + o * 16}px)` };
  };
  const finalUp = p(t, 38.1, 1.0, 'inOut');
  const musicVol = (f: number) => { const s = f / IC_FPS; const W = [[4.4, 9.75], [11.5, 17.8], [19.0, 30.85], [31.0, 34.7], [37.4, 44.8]]; const d = Math.max(...W.map(([a, b]) => Math.min(Math.min(1, Math.max(0, (s - (a - 0.45)) / 0.35)), Math.min(1, Math.max(0, ((b + 0.45) - s) / 0.35))))); return (0.62 - 0.30 * d) * Math.min(1, s / 0.5 + 0.4); };
  return (
    <AbsoluteFill style={{ background: BG, overflow: 'hidden' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(70% 45% at 50% 42%, #ffffff 0%, rgba(255,255,255,0) 70%), linear-gradient(#f7f7f9, #eceef1)' }} />

      {/* 0–4 logo */}
      {t < 4.4 && <AbsoluteFill style={sec(-1, 4.35, 1, 1.25)}><Plate shot="L" from={0} count={120} t={t} style={{ top: -60 }} /></AbsoluteFill>}

      {/* 4–11 restaurant */}
      {t > 3.9 && t < 11.4 && (
        <AbsoluteFill style={sec(4.0, 11.35)}>
          <Plate shot="R" from={4.0} count={210} t={t} style={{ top: 120 }} />
          <Title t={t} at={5.0} out={11.35} text="شغّل مطعمك بذكاء." y={250} />
          <div style={{ position: 'absolute', left: 640, top: 1180, opacity: p(t, 7.4, 0.6), transform: `translateY(${(1 - p(t, 7.4, 0.9, 'expo')) * 220 + Math.sin(t * 1.6) * 12}px) perspective(1200px) rotateY(-22deg) rotateX(6deg) scale(.62)`, transformOrigin: '0 0' }}>
            <Phone src="ivra3d_scr/dash_phone.png" w={470} />
          </div>
        </AbsoluteFill>
      )}

      {/* 11–19 the work: attendance, shifts, hours */}
      {[['P1', 11.0, 'الحضور.'], ['P2', 13.67, 'الشيفتات.'], ['P3', 16.33, 'ساعات الشغل.']].map(([s, a, txt], i) => {
        const at = a as number; const end = at + 2.67;
        if (t < at - 0.1 || t > end + 0.1) return null;
        return (
          <AbsoluteFill key={s as string} style={sec(at, end, 1.12, 0.9)}>
            <Plate shot={s as string} from={at} count={80} t={t} style={{ top: 60 }} />
            <Title t={t} at={at + 0.5} out={end} text={txt as string} y={1430} size={120} />
          </AbsoluteFill>
        );
      })}
      <Chip t={t} at={11.9} out={13.6} x={300} y={420}>متأخر ٢٥ دقيقة</Chip>
      <Chip t={t} at={14.5} out={16.3} x={760} y={330} accent={ORANGE}>تبديل شيفت</Chip>
      <Chip t={t} at={17.1} out={19.0} x={330} y={360}>٨ ساعات + إضافي</Chip>

      {/* 19–29 IVRA */}
      {t > 18.9 && t < 30.75 && (
        <AbsoluteFill style={sec(19.0, 30.65, 1.0, 0.92)}>
          <div style={{ position: 'absolute', top: 150, left: 0, right: 0, textAlign: 'center', opacity: p(t, 19.0, 0.5) * (1 - p(t, SOL_END - 0.2, 0.3)) }}>
            <Img src={staticFile('ivra-logo-full.png')} style={{ height: 92 }} />
          </div>
          {FEATS.map((f, i) => <FeatureShot key={i} t={t} f={f} i={i} next={i < FEATS.length - 1 ? FEATS[i + 1].at : SOL_END} />)}
          <Wall t={t} />
          <Title t={t} at={28.0} out={30.65} text="كل حاجة متنظمة." y={170} size={92} />
          <Title t={t} at={29.3} out={30.65} text="وكل حاجة تحت إيدك." y={1700} size={92} color={TEAL} />
        </AbsoluteFill>
      )}

      {/* 29–37 results */}
      {t > 30.35 && t < 37.4 && (
        <AbsoluteFill style={sec(30.5, 37.35)}>
          <Plate shot="R2" from={30.5} count={240} t={t} style={{ top: 140 }} />
          <div style={{ position: 'absolute', left: 120, top: 1250, opacity: p(t, 34.2, 0.6), transform: `translateY(${(1 - p(t, 34.2, 0.9, 'expo')) * 200 + Math.sin(t * 1.5) * 10}px) perspective(1200px) rotateY(18deg) scale(.6)`, transformOrigin: '0 0' }}>
            <Phone src="ivra3d_scr/dash_phone.png" w={470} />
          </div>
        </AbsoluteFill>
      )}
      <Chip t={t} at={31.0} out={37.2} x={540} y={250}>ورق أقل</Chip>
      <Chip t={t} at={32.1} out={37.2} x={540} y={390} accent={ORANGE}>تنظيم أحسن</Chip>
      <Chip t={t} at={33.3} out={37.2} x={540} y={530}>قرارات أذكى</Chip>

      {/* 37–45 brand */}
      {t > 36.9 && (
        <AbsoluteFill style={{ opacity: p(t, 37.0, 0.6) }}>
          <AbsoluteFill style={{ transform: `translateY(${-finalUp * 300}px) scale(${1 - finalUp * 0.12})` }}>
            <Plate shot="L2" from={37.0} count={150} t={t} />
            {/* light sweep */}
            <AbsoluteFill style={{ background: `linear-gradient(105deg, transparent ${lerp(-30, 130, p(t, 42.6, 1.2, 'inOut')) - 12}%, rgba(255,255,255,.55) ${lerp(-30, 130, p(t, 42.6, 1.2, 'inOut'))}%, transparent ${lerp(-30, 130, p(t, 42.6, 1.2, 'inOut')) + 12}%)`, mixBlendMode: 'screen' }} />
          </AbsoluteFill>
          <Title t={t} at={38.3} out={99} text="أدِر بذكاء. اشتغل أحسن." y={1060} size={84} />
          <div style={{ position: 'absolute', top: 1290, left: 0, right: 0, textAlign: 'center', opacity: p(t, 40.0, 0.5), transform: `scale(${0.8 + 0.2 * p(t, 40.0, 0.7, 'back')})` }}>
            <span style={{ display: 'inline-block', direction: 'rtl', fontFamily: font, fontWeight: 800, fontSize: 64, color: '#fff', background: TEAL, borderRadius: 999, padding: '22px 64px', boxShadow: '0 24px 50px rgba(0,82,79,.3)' }}>
              جرّب ١٤ يوم ببلاش
            </span>
          </div>
          <div style={{ position: 'absolute', top: 1470, left: 0, right: 0, textAlign: 'center', fontFamily: font, fontWeight: 700, fontSize: 58, color: INK, letterSpacing: 1, opacity: p(t, 41.0, 0.5), transform: `translateY(${(1 - p(t, 41.0, 0.6, 'expo')) * 30}px)` }}>
            ivra<span style={{ color: ORANGE }}>.</span>web<span style={{ color: ORANGE }}>.</span>app
          </div>
        </AbsoluteFill>
      )}

      {/* sound */}
      <Audio src={staticFile('ivra3d_audio/music.wav')} volume={musicVol} />
      <Audio src={staticFile('ivra3d_audio/vo.wav')} volume={1.0} />
      {SFX.map(([f, at, v], i) => <Sequence key={i} from={Math.round(at * IC_FPS)}><Audio src={staticFile(`sfx/${f}.wav`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};

const SFX: [string, number, number][] = [
  ['tick', 0.25, 0.35], ['tick', 0.55, 0.3], ['tick', 0.8, 0.3], ['tick', 1.05, 0.25], ['tick', 1.3, 0.25],
  ['pop', 1.45, 0.35], ['pop', 1.6, 0.35], ['pop', 1.8, 0.35], ['pop', 2.0, 0.35],
  ['hit', 2.78, 0.6], ['shimmer', 2.85, 0.45],
  ['whoosh', 3.95, 0.5], ['pop', 7.4, 0.35],
  ['whoosh', 10.95, 0.5], ['pop', 11.9, 0.3], ['whoosh', 13.6, 0.45], ['pop', 14.5, 0.3], ['whoosh', 16.25, 0.45], ['pop', 17.1, 0.3],
  ['riser', 17.6, 0.35], ['whoosh', 18.95, 0.6],
  ['whoosh', 20.85, 0.35], ['whoosh', 22.35, 0.35], ['whoosh', 23.9, 0.35], ['whoosh', 25.05, 0.35], ['whoosh', 26.6, 0.35], ['shimmer', 27.85, 0.4],
  ['whoosh', 30.4, 0.5], ['pop', 31.0, 0.35], ['pop', 32.1, 0.35], ['pop', 33.3, 0.35], ['pop', 34.2, 0.3],
  ['riser', 35.6, 0.35], ['whoosh', 36.95, 0.55], ['shimmer', 37.6, 0.45], ['ding', 40.0, 0.4], ['shimmer', 42.6, 0.35],
];
