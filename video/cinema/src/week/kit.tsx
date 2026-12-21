import React from 'react';
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, staticFile } from 'remotion';
import { lerp, p } from '../lib';
import { font } from '../components';
import { SERIES_CAPTAIN, SERIES_GM, Toon, armsAt, blinkAt, type Arm } from '../Toon';
import { AMBER, CREAM, OUTL, RED, Studio, TEAL, TXT, mouthFromEnv } from '../series/kit';

/* Shared pieces for the weekly IVRA episodes (Sat/Tue/Wed/Thu/Fri). Same look as Mon1: the series manager and
   captain Mohamed, bouncing word captions, real screens, a tip card, the fixed ending «جرّب 14 يوم ببلاش،
   ivra.web.app» and a comment question. Each episode passes its own timing data (built by week_build.py). */

export const FPS = 30;
export const V = 0.15;
export type Wd = { text: string; start: number; end: number };
export type Line = { id: number; who: 'M' | 'C'; start: number; dur: number; words: Wd[] };
export type EpData = { lines: Line[]; envM: number[]; envC: number[]; end: number };

export const timing = (raw: unknown) => {
  const D = raw as EpData;
  const LN = (i: number) => D.lines.find((l) => l.id === i)!;
  const A = (i: number) => LN(i).start;
  const W = (i: number, k: number) => LN(i).start + (LN(i).words[k]?.start ?? 0);
  const last = D.lines[D.lines.length - 1].id;
  const Q = D.end + 0.15;
  const END = Q + 3.1;
  return { D, LN, A, W, last, Q, END, DURATION: Math.ceil((V + END) * FPS) };
};

type Keys = { at: number; L: string; R: string }[];
type FaceP = { brow?: 'neutral' | 'up' | 'concern' | 'angry'; smile?: number; lookX?: number; sweat?: number };
type CharP = { D: EpData; t: number; f: number; x: number; y: number; w: number; keys?: Keys; arms?: { L: Arm; R: Arm }; tilt?: number } & FaceP;

export const Mgr: React.FC<CharP> = ({ D, t, f, x, y, w, keys = [{ at: -1, L: 'rest', R: 'rest' }], arms, tilt, brow = 'neutral', smile = 0.2, lookX, sweat }) => {
  const a = arms ?? armsAt(t, keys);
  const m = mouthFromEnv(D.envM, t, f);
  return <div style={{ position: 'absolute', left: x, top: y }}><Toon look={SERIES_GM} w={w} face={{ mouth: m, blink: blinkAt(t, 6), brow, smile, lookX, sweat }} L={a.L} R={a.R} tilt={tilt ?? Math.sin(t * 1.1) * 1.2 + m * 1.4} bob={Math.sin(t * 1.6) * 3} /></div>;
};
export const Cap: React.FC<CharP> = ({ D, t, f, x, y, w, keys = [{ at: -1, L: 'rest', R: 'rest' }], arms, tilt, brow = 'up', smile = 0.5, lookX, sweat }) => {
  const a = arms ?? armsAt(t, keys);
  const m = mouthFromEnv(D.envC, t, f);
  return <div style={{ position: 'absolute', left: x, top: y }}><Toon look={SERIES_CAPTAIN} w={w} face={{ mouth: m, blink: blinkAt(t, 2), brow, smile, lookX, sweat }} L={a.L} R={a.R} tilt={tilt ?? Math.sin(t * 1.4) * 1.6 + m * 2} bob={Math.sin(t * 2) * 4} /></div>;
};

export const Captions: React.FC<{ D: EpData; t: number; top: number }> = ({ D, t, top }) => {
  const line = D.lines.find((l) => t >= l.start - 0.05 && t < l.start + l.dur + 0.12);
  if (!line) return null;
  const ws = line.words.map((w) => ({ ...w, start: w.start + line.start, end: w.end + line.start }));
  const chunks: Wd[][] = [];
  let cur: Wd[] = [];
  ws.forEach((w, i) => { cur.push(w); const n = ws[i + 1]; if (/[….،؟!:]$/.test(w.text) || cur.length >= 3 || !n) { chunks.push(cur); cur = []; } });
  const c = chunks.find((ch, i) => t >= ch[0].start - 0.05 && (i === chunks.length - 1 || t < chunks[i + 1][0].start - 0.05));
  if (!c) return null;
  const boss = line.who === 'M';
  const col = boss ? '#9fd8ff' : AMBER;
  return (
    <div style={{ position: 'absolute', left: 30, right: 30, top, display: 'flex', justifyContent: 'center', zIndex: 45 }}>
      <div style={{ direction: 'rtl', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '0 16px', padding: '10px 26px', borderRadius: 26, background: 'rgba(6,14,16,.8)', border: `4px solid ${col}` }}>
        <span style={{ fontFamily: font, fontWeight: 900, fontSize: 32, color: col }}>{boss ? 'المدير:' : 'الكابتن محمد:'}</span>
        {c.map((w, i) => {
          const on = t >= w.start - 0.03;
          const now = on && t < w.end + 0.05;
          const k = p(t, w.start - 0.03, 0.18, 'back');
          return <span key={i} style={{ fontFamily: font, fontWeight: 900, fontSize: 64, lineHeight: 1.25, color: now ? col : '#fff', opacity: on ? 1 : 0.4, display: 'inline-block', transform: `translateY(${on ? (1 - k) * 18 : 0}px) scale(${on ? 0.86 + 0.14 * k : 0.9})`, textShadow: '0 4px 0 rgba(0,0,0,.6)' }}>{w.text}</span>;
        })}
      </div>
    </div>
  );
};

export const Clip: React.FC<{ from: number; src: string; s0?: number; s1?: number; t: number; a: number; b: number; rate?: number }> = ({ from, src, s0 = 1, s1 = 1.08, t, a, b, rate = 1 }) => (
  <AbsoluteFill style={{ overflow: 'hidden' }}>
    <Sequence from={Math.round((from + V) * FPS)} layout="none">
      <OffthreadVideo src={staticFile(src)} muted playbackRate={rate} style={{ width: 1080, height: 1920, objectFit: 'cover', transform: `scale(${lerp(s0, s1, p(t, a, b - a, 'sine'))})` }} />
    </Sequence>
  </AbsoluteFill>
);

/* a still with a slow push and a small shake on impact */
export const Pic: React.FC<{ t: number; a: number; b: number; src: string; s0?: number; s1?: number; x0?: number; x1?: number; y0?: number; y1?: number; hit?: number }> = ({ t, a, b, src, s0 = 1.04, s1 = 1.18, x0 = 0, x1 = 0, y0 = 0, y1 = -40, hit }) => {
  const k = p(t, a, b - a, 'sine');
  const sh = hit != null && t >= hit && t < hit + 0.3 ? (1 - (t - hit) / 0.3) * 14 : 0;
  return <AbsoluteFill style={{ overflow: 'hidden' }}><Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `translate(${lerp(x0, x1, k) + Math.sin(t * 90) * sh}px, ${lerp(y0, y1, k) + Math.cos(t * 77) * sh}px) scale(${lerp(s0, s1, k)})` }} /></AbsoluteFill>;
};

export const Big: React.FC<{ t: number; at: number; top: number; size?: number; color?: string; children: React.ReactNode }> = ({ t, at, top, size = 96, color = '#fff', children }) => (
  t < at ? null : <div style={{ position: 'absolute', left: 30, right: 30, top, textAlign: 'center', zIndex: 31, fontFamily: font, fontWeight: 900, fontSize: size, lineHeight: 1.2, color, direction: 'rtl', textShadow: '0 7px 0 rgba(0,0,0,.65)', transform: `scale(${lerp(2.2, 1, p(t, at, 0.3, 'out4'))})` }}>{children}</div>
);

export const Sticker: React.FC<{ t: number; at: number; text: string; x: number; y: number; color: string; rot?: number; size?: number }> = ({ t, at, text, x, y, color, rot = -4, size = 66 }) => {
  if (t < at) return null;
  const k = p(t, at, 0.35, 'back');
  return <div style={{ position: 'absolute', left: x, top: y, zIndex: 30, transform: `scale(${0.3 + 0.7 * k}) rotate(${rot}deg)`, padding: '14px 32px', borderRadius: 24, background: 'rgba(8,12,12,.88)', border: `6px solid ${color}`, color: '#fff', fontFamily: font, fontWeight: 900, fontSize: size, direction: 'rtl', boxShadow: '8px 10px 0 rgba(0,0,0,.4)', whiteSpace: 'nowrap' }}>{text}</div>;
};

/* the loss counter: a big red number that counts up */
export const Counter: React.FC<{ t: number; at: number; dur: number; to: number; top: number; label: string; prefix?: string; color?: string }> = ({ t, at, dur, to, top, label, prefix = '', color = RED }) => {
  if (t < at) return null;
  const v = Math.round(to * p(t, at, dur, 'out'));
  const k = p(t, at, 0.3, 'back');
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top, zIndex: 32, textAlign: 'center', direction: 'rtl', fontFamily: font, transform: `scale(${0.4 + 0.6 * k})` }}>
      <div style={{ fontSize: 170, fontWeight: 900, color, lineHeight: 1, textShadow: '0 8px 0 rgba(0,0,0,.6)' }}>{prefix}{v.toLocaleString('en-US')}</div>
      <div style={{ fontSize: 54, fontWeight: 900, color: '#fff', marginTop: 8, textShadow: '0 5px 0 rgba(0,0,0,.6)' }}>{label}</div>
    </div>
  );
};

export const TipCard: React.FC<{ t: number; at: number; title?: string; rows: [number, string, string][]; top?: number }> = ({ t, at, title = '💡 نصيحة الحلقة', rows, top = 230 }) => {
  const k = p(t, at + 0.02, 0.45, 'back');
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top, transform: `translateY(${(1 - k) * -900}px) rotate(${(1 - k) * -8}deg)`, zIndex: 30, background: '#fffaf0', borderRadius: 40, border: `7px solid ${OUTL}`, boxShadow: '14px 18px 0 rgba(0,0,0,.35)', padding: '30px 36px', direction: 'rtl', fontFamily: font }}>
      <div style={{ display: 'inline-block', padding: '8px 26px', borderRadius: 999, background: AMBER, color: '#1a1206', fontSize: 40, fontWeight: 900, border: `4px solid ${OUTL}` }}>{title}</div>
      {rows.map(([a, ic, s], i) => {
        const kk = p(t, a - 0.05, 0.35, 'back');
        return <div key={i} style={{ marginTop: 22, display: 'flex', alignItems: 'center', gap: 20, fontSize: 58, fontWeight: 900, color: TXT, opacity: t >= a - 0.05 ? 1 : 0, transform: `translateX(${(1 - kk) * -120}px)` }}><span>{ic}</span><span>{s}</span></div>;
      })}
    </div>
  );
};

/* split «before / after» frame */
export const Split: React.FC<{ t: number; at: number; left: React.ReactNode; right: React.ReactNode; lt: string; rt: string }> = ({ t, at, left, right, lt, rt }) => {
  const k = p(t, at, 0.5, 'out4');
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 540, height: 1920, overflow: 'hidden', transform: `translateX(${(1 - k) * 540}px)` }}>{right}</div>
      <div style={{ position: 'absolute', left: 540, top: 0, width: 540, height: 1920, overflow: 'hidden', transform: `translateX(${(1 - k) * -540}px)` }}>{left}</div>
      <div style={{ position: 'absolute', left: 534, top: 0, width: 12, height: 1920, background: '#fff', boxShadow: '0 0 30px rgba(0,0,0,.6)', opacity: k }} />
      {[[lt, 560, RED], [rt, 20, TEAL]].map(([s, x, c]) => (
        <div key={String(s)} style={{ position: 'absolute', left: Number(x), width: 500, top: 210, textAlign: 'center', zIndex: 32, opacity: k }}>
          <span style={{ display: 'inline-block', padding: '10px 30px', borderRadius: 999, background: String(c), color: '#fff', border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 52, direction: 'rtl' }}>{s}</span>
        </div>
      ))}
    </AbsoluteFill>
  );
};

export const EndCard: React.FC<{ D: EpData; t: number; f: number; at: number; w0: number; w4: number }> = ({ D, t, f, at, w0, w4 }) => (
  <AbsoluteFill>
    <Studio t={t} warm />
    <div style={{ position: 'absolute', left: 0, right: 0, top: 230, display: 'flex', justifyContent: 'center', transform: `scale(${p(t, at, 0.4, 'back')})` }}>
      <Img src={staticFile('ivra-logo-white.png')} style={{ height: 150 }} />
    </div>
    <div style={{ position: 'absolute', left: 40, right: 40, top: 430, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 104, lineHeight: 1.2, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)', opacity: p(t, w0, 0.2), transform: `scale(${lerp(1.6, 1, p(t, w0, 0.3, 'out4'))})` }}>جرّب <span style={{ color: AMBER }}>14 يوم</span> ببلاش</div>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 600, display: 'flex', justifyContent: 'center', opacity: p(t, w4, 0.2) }}>
      <div style={{ padding: '16px 44px', borderRadius: 999, background: CREAM, border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 68, color: TEAL, letterSpacing: 1, transform: `scale(${0.6 + 0.4 * p(t, w4, 0.35, 'back')})` }}>ivra.web.app</div>
    </div>
    <Mgr D={D} t={t} f={f} x={40} y={900} w={1000} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: at + 0.4, L: 'rest', R: 'point' }]} smile={0.8} lookX={0} />
  </AbsoluteFill>
);

export const Question: React.FC<{ D: EpData; t: number; f: number; at: number; q1: string; q2: string; opts: string[] }> = ({ D, t, f, at, q1, q2, opts }) => (
  <AbsoluteFill>
    <Studio t={t} warm />
    <div style={{ position: 'absolute', left: 40, right: 40, top: 200, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 80, lineHeight: 1.25, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)', transform: `scale(${lerp(1.8, 1, p(t, at, 0.3, 'out4'))})` }}>{q1}<br /><span style={{ color: AMBER }}>{q2}</span></div>
    <div style={{ position: 'absolute', left: 60, right: 60, top: 470, display: 'flex', flexDirection: 'column', gap: 20, direction: 'rtl' }}>
      {opts.map((x, i) => {
        const k = p(t, at + 0.3 + i * 0.15, 0.35, 'back');
        return <div key={x} style={{ padding: '22px 34px', borderRadius: 30, background: i === 0 ? TEAL : i === 1 ? AMBER : RED, color: i === 1 ? '#1a1206' : '#fff', border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 58, transform: `scale(${0.3 + 0.7 * k})`, boxShadow: '8px 10px 0 rgba(0,0,0,.35)' }}>{x}</div>;
      })}
    </div>
    <div style={{ position: 'absolute', left: 0, right: 0, top: opts.length ? 1000 : 560, display: 'flex', justifyContent: 'center', opacity: p(t, at + 0.9, 0.25) }}>
      <div style={{ padding: '14px 40px', borderRadius: 999, background: '#fff', border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 54, color: TXT, direction: 'rtl', transform: `translateY(${Math.sin(t * 6) * 6}px)` }}>قولنا في الكومنت 👇</div>
    </div>
    <Mgr D={D} t={t} f={f} x={-40} y={1180} w={540} smile={0.5} lookX={0.7} />
    <Cap D={D} t={t} f={f} x={540} y={1160} w={540} keys={[{ at: -1, L: 'rest', R: 'wave' }]} smile={1} lookX={-0.4} />
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 50, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, zIndex: 40 }}>
      <Img src={staticFile('ivra-logo-white.png')} style={{ height: 54 }} />
      <span style={{ fontFamily: font, fontWeight: 800, fontSize: 36, color: CREAM, letterSpacing: 1 }}>ivra.web.app</span>
    </div>
  </AbsoluteFill>
);

export const Flashes: React.FC<{ t: number; cuts: number[] }> = ({ t, cuts }) => <>{cuts.map((c) => <AbsoluteFill key={c} style={{ background: '#fff', opacity: Math.max(0, 1 - Math.abs(t - c) / 0.05) * 0.18, pointerEvents: 'none' }} />)}</>;

export const Sound: React.FC<{ voice: string; musicFrom: number; end: number; sfx: [string, number, number][]; vol?: number }> = ({ voice, musicFrom, end, sfx, vol = 0.1 }) => (
  <>
    <Sequence from={Math.round(V * FPS)}><Audio src={staticFile(voice)} /></Sequence>
    <Sequence from={Math.round((musicFrom + V) * FPS)}>
      <Audio src={staticFile('music.mp3')} trimBefore={84 * FPS} volume={(fr) => { const tt = fr / FPS + musicFrom; return vol * Math.min(1, fr / 20) * (1 - Math.max(0, (tt - (end - 0.9)) / 0.8)); }} />
    </Sequence>
    {sfx.map(([n, at, v], i) => (
      <Sequence key={`${n}${i}`} from={Math.max(0, Math.round((at + V) * FPS))} durationInFrames={90}>
        <Audio src={staticFile(`sfx/${n}`)} volume={v} />
      </Sequence>
    ))}
  </>
);
