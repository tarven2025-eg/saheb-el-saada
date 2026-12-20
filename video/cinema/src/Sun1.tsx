import React from 'react';
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, win } from './lib';
import { font } from './components';
import { SERIES_CAPTAIN, SERIES_GM, Toon, armsAt, blinkAt, type Arm } from './Toon';
import { Cam, Label } from './Fun';
import DATA from './data/sun1.json';
import { AMBER, CREAM, Grain, OK, OUTL, RED, RestoBg, Studio, TEAL, TXT, Vig, mouthFromEnv } from './series/kit';

/* IVRA Sunday series #1 — attendance. The manager (المدير) and the captain (الكابتن محمد) talk through the
   daily attendance mess; a practical tip first (a written grace period, the same for everyone), then the real
   IVRA screens (upload → review → records with permissions and penalties → the employee's own day-by-day view),
   then the fixed ending «جرّب 14 يوم ببلاش، ivra.web.app» and a comment question. Script: video/series/sunday-01-attendance.md */

export const SUN1_FPS = 30;
const V = 0.2;
type Wd = { text: string; start: number; end: number };
type Line = { id: number; who: 'M' | 'C'; start: number; dur: number; words: Wd[]; missing: boolean };
const D = DATA as unknown as { lines: Line[]; envM: number[]; envC: number[]; end: number };
const LN = (i: number) => D.lines.find((l) => l.id === i)!;
const A = (i: number) => LN(i).start;
const B = (i: number) => LN(i).start + LN(i).dur;
const W = (i: number, k: number) => LN(i).start + (LN(i).words[k]?.start ?? 0);
const Q = D.end + 0.15; // comment question
const END = Q + 2.9;
export const SUN1_DURATION = Math.ceil((V + END) * SUN1_FPS);

const mouthM = (t: number, f: number) => mouthFromEnv(D.envM, t, f);
const mouthC = (t: number, f: number) => mouthFromEnv(D.envC, t, f);

type Keys = { at: number; L: string; R: string }[];
type FaceP = { brow?: 'neutral' | 'up' | 'concern' | 'angry'; smile?: number; lookX?: number; sweat?: number };
const Mgr: React.FC<{ t: number; f: number; x: number; y: number; w: number; keys?: Keys; arms?: { L: Arm; R: Arm }; tilt?: number; bob?: number } & FaceP> = ({ t, f, x, y, w, keys = [{ at: -1, L: 'rest', R: 'rest' }], arms, tilt, bob, brow = 'neutral', smile = 0.2, lookX, sweat }) => {
  const a = arms ?? armsAt(t, keys);
  const m = mouthM(t, f);
  return (
    <div style={{ position: 'absolute', left: x, top: y }}>
      <Toon look={SERIES_GM} w={w} face={{ mouth: m, blink: blinkAt(t, 6), brow, smile, lookX, sweat }} L={a.L} R={a.R} tilt={tilt ?? Math.sin(t * 1.1) * 1.2 + m * 1.4} bob={bob ?? Math.sin(t * 1.6) * 3} />
    </div>
  );
};
const Cap: React.FC<{ t: number; f: number; x: number; y: number; w: number; keys?: Keys; tilt?: number; bob?: number } & FaceP> = ({ t, f, x, y, w, keys = [{ at: -1, L: 'rest', R: 'rest' }], tilt, bob, brow = 'up', smile = 0.5, lookX, sweat }) => {
  const a = armsAt(t, keys);
  const m = mouthC(t, f);
  return (
    <div style={{ position: 'absolute', left: x, top: y }}>
      <Toon look={SERIES_CAPTAIN} w={w} face={{ mouth: m, blink: blinkAt(t, 2), brow, smile, lookX, sweat }} L={a.L} R={a.R} tilt={tilt ?? Math.sin(t * 1.4) * 1.6 + m * 2} bob={bob ?? Math.sin(t * 2) * 4} />
    </div>
  );
};

/* ── captions, coloured by speaker ── */
const Captions: React.FC<{ t: number; top: number }> = ({ t, top }) => {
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

/* ── a real IVRA screen inside a device frame, with a moving camera and highlight boxes (image pixels) ── */
type SK = { at: number; x: number; y: number; s: number };
export type Box = { at: number; until: number; x: number; y: number; w: number; h: number; color?: string };
export const Screen: React.FC<{ t: number; src: string; iw: number; ih: number; keys: SK[]; boxes?: Box[]; fw?: number; fh?: number; top?: number; enter?: number; children?: React.ReactNode }> = ({ t, src, iw, ih, keys, boxes = [], fw = 980, fh = 1060, top = 250, enter = 0, children }) => {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1].at <= t) i++;
  const a = keys[i], b = keys[Math.min(keys.length - 1, i + 1)];
  const k = b === a ? 0 : p(t, b.at - 0.6, 0.6, 'sine');
  const cur = t < (b.at - 0.6) ? a : { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), s: lerp(a.s, b.s, k) };
  const base = fw / iw;
  const sc = base * cur.s;
  const left = Math.min(0, Math.max(fw - iw * sc, fw / 2 - cur.x * sc));
  const topI = Math.min(0, Math.max(Math.min(0, fh - ih * sc), fh / 2 - cur.y * sc));
  const ek = p(t, enter, 0.45, 'back');
  return (
    <div style={{ position: 'absolute', left: (1080 - fw) / 2 - 14, top, width: fw + 28, height: fh + 28, borderRadius: 46, background: '#0d1514', border: `6px solid ${OUTL}`, boxShadow: '0 40px 90px rgba(0,0,0,.55)', transform: `translateY(${(1 - ek) * 900}px) rotate(${(1 - ek) * 6}deg)`, zIndex: 20 }}>
      <div style={{ position: 'absolute', left: 14, top: 14, width: fw, height: fh, borderRadius: 34, overflow: 'hidden', background: '#f6f1e9' }}>
        <div style={{ position: 'absolute', left, top: topI, width: iw * sc, height: ih * sc }}>
          <Img src={staticFile(src)} style={{ width: '100%', height: '100%' }} />
          {boxes.map((bx, j) => {
            const o = win(t, bx.at, bx.until, 0.15, 0.2);
            if (o <= 0) return null;
            const kk = p(t, bx.at, 0.35, 'back');
            return <div key={j} style={{ position: 'absolute', left: bx.x * sc - 8, top: bx.y * sc - 8, width: bx.w * sc + 16, height: bx.h * sc + 16, borderRadius: 18, border: `6px solid ${bx.color ?? AMBER}`, boxShadow: `0 0 0 9999px rgba(0,0,0,${0.32 * o})`, opacity: o, transform: `scale(${1.25 - 0.25 * kk})` }} />;
          })}
        </div>
        {children}
      </div>
    </div>
  );
};

/* the penalty menu as the app shows it (the three real options) */
const PenaltyMenu: React.FC<{ t: number; at: number; pick: number; x: number; y: number }> = ({ t, at, pick, x, y }) => {
  const o = win(t, at, 1e9, 0.2, 0.2);
  if (t < at) return null;
  const k = p(t, at, 0.35, 'back');
  const sel = t > pick ? 2 : 0;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: 330, opacity: o, transform: `scale(${0.6 + 0.4 * k})`, transformOrigin: '50% 0', zIndex: 30, background: '#fff', borderRadius: 22, border: `4px solid ${OUTL}`, boxShadow: '10px 14px 0 rgba(0,0,0,.3)', overflow: 'hidden', direction: 'rtl', fontFamily: font }}>
      {['جزاء 3 أيام', 'جزاء يوم', 'شيل الجزاء'].map((s, i) => (
        <div key={s} style={{ padding: '16px 24px', fontSize: 40, fontWeight: 900, color: i === sel ? '#fff' : TXT, background: i === sel ? (i === 2 ? OK : RED) : 'transparent', borderTop: i ? '2px solid #e6e0d6' : undefined }}>{s}{i === sel && i === 2 ? ' ✓' : ''}</div>
      ))}
    </div>
  );
};

/* B-roll still with a slow push (Higgsfield art) */
export const Still: React.FC<{ t: number; a: number; b: number; src: string; s0?: number; s1?: number; y0?: number; y1?: number }> = ({ t, a, b, src, s0 = 1.04, s1 = 1.16, y0 = 0, y1 = -40 }) => {
  const k = p(t, a, b - a, 'sine');
  return <AbsoluteFill style={{ overflow: 'hidden' }}><Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `translateY(${lerp(y0, y1, k)}px) scale(${lerp(s0, s1, k)})` }} /></AbsoluteFill>;
};

const NameTag: React.FC<{ t: number; at: number; name: string; note: string; color?: string; top?: number }> = ({ t, at, name, note, color = RED, top = 300 }) => {
  if (t < at) return null;
  const k = p(t, at, 0.35, 'back');
  return (
    <div style={{ position: 'absolute', right: 50, top, transform: `translateX(${(1 - k) * 700}px) rotate(-3deg)`, zIndex: 30, direction: 'rtl', display: 'flex', alignItems: 'center', gap: 16, padding: '14px 30px', borderRadius: 24, background: 'rgba(8,12,12,.85)', border: `5px solid ${color}`, fontFamily: font, boxShadow: '8px 10px 0 rgba(0,0,0,.35)' }}>
      <span style={{ fontSize: 60, fontWeight: 900, color: '#fff' }}>{name}</span>
      <span style={{ fontSize: 46, fontWeight: 900, color }}>{note}</span>
    </div>
  );
};

/* manager's desk with a paper pile and a calculator; papers keep falling */
export const Desk: React.FC<{ t: number; a: number }> = ({ t, a }) => (
  <>
    {Array.from({ length: 9 }).map((_, i) => {
      const s = a + 0.4 + i * 0.45;
      if (t < s) return null;
      const k = (t - s) / 1.6;
      return <div key={i} style={{ position: 'absolute', left: i % 2 ? 30 + ((i * 97) % 180) : 780 + ((i * 61) % 160), top: -200 + k * 1700, width: 150, height: 190, background: '#fffdf6', border: `4px solid ${OUTL}`, borderRadius: 6, transform: `rotate(${Math.sin(t * 3 + i) * 35 + i * 20}deg)`, zIndex: 26, backgroundImage: 'repeating-linear-gradient(#fffdf6 0 22px, #c9c2b0 22px 25px)' }} />;
    })}
    <div style={{ position: 'absolute', left: -40, right: -40, top: 1330, height: 700, background: 'linear-gradient(#7a4b2b,#5a361e)', borderTop: `8px solid ${OUTL}`, zIndex: 24 }} />
    {[0, 1, 2].map((j) => (
      <div key={j} style={{ position: 'absolute', left: 90 + j * 34, top: 1120 - j * 0, width: 300, height: 230, zIndex: 25 }}>
        {Array.from({ length: 9 }).map((_, i) => <div key={i} style={{ position: 'absolute', left: (i % 3) * 6 - j * 4, top: 200 - i * 22, width: 280, height: 40, background: i % 2 ? '#f6f0e1' : '#fffdf6', border: `4px solid ${OUTL}`, borderRadius: 4, transform: `rotate(${((i * 7 + j * 3) % 9) - 4}deg)` }} />)}
      </div>
    ))}
    <div style={{ position: 'absolute', left: 700, top: 1180, width: 230, height: 300, borderRadius: 26, background: '#2b2f33', border: `6px solid ${OUTL}`, zIndex: 25, transform: 'rotate(8deg)', padding: 18 }}>
      <div style={{ height: 70, borderRadius: 10, background: '#a9c99a', fontFamily: 'monospace', fontSize: 44, fontWeight: 900, color: '#1d2a18', textAlign: 'left', padding: '6px 12px' }}>{(Math.floor(t * 7) % 2 ? '1,345' : 'E 0')}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginTop: 16 }}>{Array.from({ length: 12 }).map((_, i) => <div key={i} style={{ height: 34, borderRadius: 8, background: i % 4 === 3 ? AMBER : '#5c6369' }} />)}</div>
    </div>
  </>
);

/* the tip card */
const Tip: React.FC<{ t: number }> = ({ t }) => {
  const a = A(6);
  const k = p(t, a + 0.05, 0.45, 'back');
  const rows: [number, string, string][] = [[W(6, 4), '📝', 'سماح مكتوب'], [W(6, 6), '⏱️', '10 دقايق بس'], [W(6, 8), '👥', 'على الكل… من غير استثناء']];
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: 230, transform: `translateY(${(1 - k) * -900}px) rotate(${(1 - k) * -8}deg)`, zIndex: 30, background: '#fffaf0', borderRadius: 40, border: `7px solid ${OUTL}`, boxShadow: '14px 18px 0 rgba(0,0,0,.35)', padding: '30px 36px', direction: 'rtl', fontFamily: font }}>
      <div style={{ display: 'inline-block', padding: '8px 26px', borderRadius: 999, background: AMBER, color: '#1a1206', fontSize: 40, fontWeight: 900, border: `4px solid ${OUTL}` }}>💡 نصيحة الحلقة</div>
      {rows.map(([at, ic, s], i) => {
        const kk = p(t, at - 0.05, 0.35, 'back');
        return <div key={i} style={{ marginTop: 22, display: 'flex', alignItems: 'center', gap: 20, fontSize: 64, fontWeight: 900, color: TXT, opacity: t >= at - 0.05 ? 1 : 0, transform: `translateX(${(1 - kk) * -120}px)` }}><span>{ic}</span><span>{s}</span></div>;
      })}
    </div>
  );
};

export const Chip: React.FC<{ text: string; o: number }> = ({ text, o }) => (
  <div style={{ position: 'absolute', top: 70, right: 40, opacity: o, zIndex: 50, padding: '8px 24px', borderRadius: 999, background: TEAL, color: '#fff', fontFamily: font, fontWeight: 900, fontSize: 32, border: `4px solid ${OUTL}`, direction: 'rtl' }}>{text}</div>
);

export const Sun1: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / SUN1_FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  /* shot boundaries (voice seconds) */
  const S = {
    s1: -V, s2: A(2) - 0.05, clock: A(3) - 0.05, rush: W(3, 4) - 0.1, exit: W(3, 10) - 0.1, desk: A(4) - 0.05, two: A(5) - 0.05, cu5: W(5, 8) - 0.1,
    tip: A(6) - 0.05, scr: A(7) - 0.05, q8: A(8) - 0.05, rec: A(9) - 0.05, me: A(10) - 0.05, relief: A(11) - 0.05, yes: A(12) - 0.05, end: A(13) - 0.05, q: Q,
  };
  const CUTS = [S.s2, S.clock, S.rush, S.exit, S.desk, S.two, S.cu5, S.tip, S.scr, S.q8, S.rec, S.me, S.relief, S.yes, S.end, S.q];
  const capTop = seg(S.scr, S.relief) ? 1560 : 1500;

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1 · the manager asks — hook */}
      {seg(S.s1, S.s2) && (
        <Cam t={t} a={S.s1} b={S.s2} s0={1.5} s1={1.68} x={540} y={760}>
          <RestoBg t={t} />
          <Mgr t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: 0.9, L: 'rest', R: 'note' }]} brow="concern" smile={0} lookX={0.4} />
        </Cam>
      )}
      {seg(S.s1, S.s2) && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 250, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 104, color: '#fff', direction: 'rtl', textShadow: '0 8px 0 rgba(0,0,0,.6)', transform: `scale(${lerp(2.2, 1, p(t, -0.15, 0.3, 'out4'))})`, zIndex: 31 }}>⏰ الشيفت بدأ…<br /><span style={{ color: AMBER }}>والناس فين؟</span></div>
      )}
      {/* 2 · the captain's dry answer */}
      {seg(S.s2, S.clock) && (
        <Cam t={t} a={S.s2} b={S.clock} s0={1.45} s1={1.58} x={540} y={760}>
          <RestoBg t={t} />
          <Cap t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: A(2) + 1.2, L: 'rest', R: 'shrug' }]} smile={0.8} lookX={-0.5} />
        </Cam>
      )}
      {/* 3 · b-roll: who came when */}
      {seg(S.clock, S.rush) && <Still t={t} a={S.clock} b={S.rush} src="sun1/clock.jpg" s0={1.12} s1={1.3} y0={60} y1={-20} />}
      {seg(S.clock + 0.1, S.rush) && <NameTag t={t} at={S.clock + 0.15} name="حسن" note="9:20 😬" />}
      {seg(S.rush, S.exit) && (
        <AbsoluteFill><Sequence from={Math.round((S.rush + V) * SUN1_FPS)} layout="none"><OffthreadVideo src={staticFile('sun1/rush1080.mp4')} muted style={{ width: 1080, height: 1920, objectFit: 'cover' }} /></Sequence></AbsoluteFill>
      )}
      {seg(S.rush + 0.1, S.exit) && <NameTag t={t} at={S.rush + 0.15} name="عمرو" note="للمرة التالتة 🚗" />}
      {seg(S.exit, S.desk) && <Still t={t} a={S.exit} b={S.desk} src="sun1/exit.jpg" s0={1.25} s1={1.06} y0={-30} y1={30} />}
      {seg(S.exit + 0.1, S.desk) && <NameTag t={t} at={S.exit + 0.15} name="شادي" note="مشي بدري 🚪" />}
      {/* 4 · the manager drowning in paper */}
      {seg(S.desk, S.two) && (
        <Cam t={t} a={S.desk} b={S.two} s0={1.0} s1={1.1} x={540} y={980} hit={W(4, 10)}>
          <RestoBg t={t} mood={1} />
          <AbsoluteFill style={{ background: 'rgba(0,0,0,.25)' }} />
          <Mgr t={t} f={f} x={140} y={420} w={800} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: W(4, 9), L: 'shrug', R: 'shrug' }]} brow="angry" smile={0} sweat={p(t, A(4) + 1, 0.5)} lookX={0.1} />
          <Desk t={t} a={A(4)} />
        </Cam>
      )}
      {seg(W(4, 9), S.two) && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 250, display: 'flex', justifyContent: 'center', zIndex: 31 }}>
          <div style={{ transform: `rotate(-4deg) scale(${lerp(2, 1, p(t, W(4, 9), 0.3, 'out4'))})`, padding: '14px 36px', borderRadius: 26, background: '#fff', border: `6px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 70, color: TXT, direction: 'rtl', boxShadow: '10px 12px 0 rgba(0,0,0,.35)' }}>«أنا جيت بدري!» 🙄</div>
        </div>
      )}
      {/* 5 · the cost of getting it wrong */}
      {seg(S.two, S.cu5) && (
        <Cam t={t} a={S.two} b={S.cu5} s0={1.0} s1={1.06} x={540} y={980}>
          <RestoBg t={t} />
          <Mgr t={t} f={f} x={-80} y={560} w={620} brow="concern" smile={0} lookX={0.8} />
          <Cap t={t} f={f} x={520} y={540} w={620} keys={[{ at: -1, L: 'rest', R: 'talk' }]} brow="concern" smile={0} lookX={-0.8} />
        </Cam>
      )}
      {seg(S.cu5, S.tip) && (
        <Cam t={t} a={S.cu5} b={S.tip} s0={1.55} s1={1.72} x={540} y={760}>
          <Studio t={t} />
          <Cap t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'pointIn' }]} brow="concern" smile={0} lookX={-0.2} />
        </Cam>
      )}
      {seg(W(5, 5), S.cu5) && <Label t={t} at={W(5, 5)} text="❌ هتخسر واحد كويس" x={190} y={300} tone="gold" />}
      {seg(W(5, 10), S.tip) && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 270, textAlign: 'center', zIndex: 31, fontFamily: font, fontWeight: 900, fontSize: 92, color: RED, direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.6)', transform: `scale(${lerp(2.2, 1, p(t, W(5, 10), 0.3, 'out4'))})` }}>والكل هيتأخر ⛔</div>
      )}
      {/* 6 · the tip */}
      {seg(S.tip, S.scr) && (
        <AbsoluteFill>
          <Studio t={t} warm />
          <Cap t={t} f={f} x={240} y={1000} w={620} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} smile={0.6} lookX={0} />
          <Tip t={t} />
        </AbsoluteFill>
      )}
      {/* 7 · real screens: upload → review */}
      {seg(S.scr, S.q8) && (
        <AbsoluteFill>
          <Studio t={t} />
          <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />
          {t < W(7, 6) - 0.1 ? (
            <Screen t={t} src="sun1/upload.png" iw={1780} ih={593} fh={420} top={420} enter={S.scr} keys={[{ at: 0, x: 890, y: 296, s: 1.3 }, { at: W(7, 3), x: 800, y: 310, s: 1.75 }]} boxes={[{ at: W(7, 3), until: 99, x: 385, y: 258, w: 820, h: 115 }]} />
          ) : (
            <Screen t={t} src="sun1/review.png" iw={1780} ih={1200} fh={1060} top={250} enter={W(7, 6) - 0.1} keys={[{ at: 0, x: 890, y: 600, s: 1 }, { at: W(7, 8) + 0.2, x: 760, y: 660, s: 1.45 }, { at: W(7, 11) + 0.4, x: 600, y: 420, s: 1.2 }]} boxes={[
              { at: W(7, 8), until: W(7, 9), x: 440, y: 558, w: 540, h: 74, color: RED },
              { at: W(7, 9), until: W(7, 11) - 0.1, x: 410, y: 726, w: 570, h: 76 },
              { at: W(7, 11) - 0.1, until: 99, x: 46, y: 50, w: 324, h: 104, color: OK },
            ]} />
          )}
          <Cap t={t} f={f} x={640} y={1380} w={420} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} smile={0.7} lookX={-0.6} />
        </AbsoluteFill>
      )}
      {/* 8 · «and the ones with permission?» over the month sheet */}
      {seg(S.q8, S.rec) && (
        <AbsoluteFill>
          <Studio t={t} />
          <Screen t={t} src="sun1/sheet.png" iw={1784} ih={1660} fh={900} top={230} keys={[{ at: 0, x: 1000, y: 700, s: 1.4 }]} boxes={[{ at: S.q8 + 0.4, until: 99, x: 470, y: 372, w: 140, h: 790 }]} />
          <Mgr t={t} f={f} x={-40} y={1180} w={520} brow="up" smile={0.1} lookX={0.7} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} />
          <Cap t={t} f={f} x={600} y={1200} w={500} smile={0.6} lookX={-0.7} />
        </AbsoluteFill>
      )}
      {/* 9 · permission = no deduction; any penalty can be edited or removed */}
      {seg(S.rec, S.me) && (
        <AbsoluteFill>
          <Studio t={t} />
          <Screen t={t} src="sun1/rec.png" iw={1784} ih={1620} fh={1100} top={240} keys={[{ at: 0, x: 1100, y: 1040, s: 1.45 }, { at: W(9, 5), x: 900, y: 540, s: 1.45 }]} boxes={[
            { at: S.rec + 0.3, until: W(9, 5) - 0.2, x: 870, y: 1005, w: 660, h: 80, color: OK },
            { at: W(9, 5), until: 99, x: 610, y: 496, w: 470, h: 96 },
          ]}>
            {t > W(9, 7) && <PenaltyMenu t={t} at={W(9, 7)} pick={W(9, 10) - 0.1} x={250} y={480} />}
          </Screen>
          {seg(S.rec + 0.3, W(9, 5)) && <Label t={t} at={S.rec + 0.35} text="متأخر بإذن = من غير خصم ✅" x={110} y={1400} />}
        </AbsoluteFill>
      )}
      {/* 10 · the captain's own view */}
      {seg(S.me, S.relief) && (
        <AbsoluteFill>
          <RestoBg t={t} />
          <AbsoluteFill style={{ background: 'rgba(0,0,0,.3)' }} />
          <Cap t={t} f={f} x={-120} y={760} w={760} keys={[{ at: -1, L: 'rest', R: 'pointIn' }]} smile={0.9} lookX={0.6} />
          <Screen t={t} src="sun1/me.png" iw={1098} ih={2300} fw={520} fh={1040} top={300} enter={S.me} keys={[{ at: 0, x: 549, y: 500, s: 1 }, { at: W(10, 6), x: 549, y: 900, s: 1.15 }]} boxes={[{ at: W(10, 7), until: 99, x: 40, y: 760, w: 1010, h: 140, color: RED }]} />
        </AbsoluteFill>
      )}
      {/* 11–12 · relief */}
      {seg(S.relief, S.end) && (
        <Cam t={t} a={S.relief} b={S.end} s0={1.0} s1={1.08} x={540} y={980}>
          <RestoBg t={t} />
          <Mgr t={t} f={f} x={-80} y={560} w={620} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: S.yes, L: 'rest', R: 'thumb' }]} brow="neutral" smile={0.9} lookX={0.8} tilt={-4} />
          <Cap t={t} f={f} x={520} y={540} w={620} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: S.yes, L: 'rest', R: 'thumb' }]} smile={1} lookX={-0.8} />
        </Cam>
      )}
      {seg(W(11, 3) - 0.05, S.end) && <Label t={t} at={W(11, 3)} text="📄 الكشف جاهز" x={120} y={290} />}
      {seg(W(11, 5) - 0.05, S.end) && <Label t={t} at={W(11, 5)} text="💰 والمرتب محسوب" x={460} y={400} tone="gold" />}
      {/* 13 · fixed ending */}
      {seg(S.end, S.q) && (
        <AbsoluteFill>
          <Studio t={t} warm />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 230, display: 'flex', justifyContent: 'center', transform: `scale(${p(t, S.end, 0.4, 'back')})` }}>
            <Img src={staticFile('ivra-logo-white.png')} style={{ height: 150 }} />
          </div>
          <div style={{ position: 'absolute', left: 40, right: 40, top: 430, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 104, lineHeight: 1.2, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)', opacity: p(t, W(13, 0), 0.2), transform: `scale(${lerp(1.6, 1, p(t, W(13, 0), 0.3, 'out4'))})` }}>جرّب <span style={{ color: AMBER }}>14 يوم</span> ببلاش</div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 600, display: 'flex', justifyContent: 'center', opacity: p(t, W(13, 4), 0.2) }}>
            <div style={{ padding: '16px 44px', borderRadius: 999, background: CREAM, border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 68, color: TEAL, letterSpacing: 1, transform: `scale(${0.6 + 0.4 * p(t, W(13, 4), 0.35, 'back')})` }}>ivra.web.app</div>
          </div>
          <Mgr t={t} f={f} x={40} y={900} w={1000} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: S.end + 0.4, L: 'rest', R: 'point' }]} smile={0.8} lookX={0} />
        </AbsoluteFill>
      )}
      {/* comment question */}
      {t >= S.q && (
        <AbsoluteFill>
          <Studio t={t} warm />
          <div style={{ position: 'absolute', left: 40, right: 40, top: 200, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 80, lineHeight: 1.25, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)', transform: `scale(${lerp(1.8, 1, p(t, S.q, 0.3, 'out4'))})` }}>عندك فترة سماح<br />للتأخير <span style={{ color: AMBER }}>في مطعمك؟</span></div>
          <div style={{ position: 'absolute', left: 60, right: 60, top: 470, display: 'flex', flexDirection: 'column', gap: 20, direction: 'rtl' }}>
            {['أيوه، ومكتوبة ✅', 'على حسب الشخص 😅', 'مفيش سماح خالص ⛔'].map((x, i) => {
              const k = p(t, S.q + 0.3 + i * 0.15, 0.35, 'back');
              return <div key={x} style={{ padding: '22px 34px', borderRadius: 30, background: i === 0 ? OK : i === 1 ? AMBER : TEAL, color: i === 1 ? '#1a1206' : '#fff', border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 58, transform: `scale(${0.3 + 0.7 * k})`, boxShadow: '8px 10px 0 rgba(0,0,0,.35)' }}>{x}</div>;
            })}
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 1000, display: 'flex', justifyContent: 'center', opacity: p(t, S.q + 0.9, 0.25) }}>
            <div style={{ padding: '14px 40px', borderRadius: 999, background: '#fff', border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 54, color: TXT, direction: 'rtl', transform: `translateY(${Math.sin(t * 6) * 6}px)` }}>قولنا في الكومنت 👇</div>
          </div>
          <Mgr t={t} f={f} x={-40} y={1180} w={540} smile={0.5} lookX={0.7} />
          <Cap t={t} f={f} x={540} y={1160} w={540} keys={[{ at: -1, L: 'rest', R: 'wave' }]} smile={1} lookX={-0.4} />
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 50, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, zIndex: 40 }}>
            <Img src={staticFile('ivra-logo-white.png')} style={{ height: 54 }} />
            <span style={{ fontFamily: font, fontWeight: 800, fontSize: 36, color: CREAM, letterSpacing: 1 }}>ivra.web.app</span>
          </div>
        </AbsoluteFill>
      )}

      {CUTS.map((c) => <AbsoluteFill key={c} style={{ background: '#fff', opacity: Math.max(0, 1 - Math.abs(t - c) / 0.05) * 0.18, pointerEvents: 'none' }} />)}
      <Vig s={0.42} />
      <Chip text="حلقة الحد 📅 الحضور والانصراف" o={t < S.scr ? win(t, 0.4, S.scr, 0.3, 0.2) : 0} />
      {t < S.end && <Captions t={t} top={capTop} />}
      <Grain f={f} o={0.08} />

      <Sequence from={Math.round(V * SUN1_FPS)}><Audio src={staticFile('sun1/voice.mp3')} /></Sequence>
      <Audio src={staticFile('music.mp3')} trimBefore={84 * SUN1_FPS} volume={(fr) => { const tt = fr / SUN1_FPS - V; return 0.1 * Math.min(1, fr / 6) * (1 - Math.max(0, (tt - (END - 0.9)) / 0.8)); }} />
      {([
        ['tick.wav', S.clock + 0.1, 0.45], ['glitch.wav', S.clock + 0.2, 0.25], ['whoosh.wav', S.rush - 0.1, 0.35], ['whoosh.wav', S.exit - 0.1, 0.3],
        ['papers.mp3', S.desk + 0.3, 0.4], ['hit.wav', W(4, 10), 0.35], ['boom.wav', W(5, 10), 0.3], ['shimmer.wav', S.tip, 0.35],
        ['pop.wav', W(6, 4), 0.3], ['pop.wav', W(6, 6), 0.3], ['pop.wav', W(6, 8), 0.3], ['whoosh.wav', S.scr - 0.1, 0.35], ['pop.wav', W(7, 3), 0.3],
        ['whoosh.wav', W(7, 6) - 0.2, 0.3], ['ding.wav', W(7, 11), 0.35], ['pop.wav', S.q8 + 0.4, 0.3], ['pop.wav', S.rec + 0.35, 0.3], ['tick.wav', W(9, 7), 0.35],
        ['ding.wav', W(9, 10) - 0.1, 0.35], ['whoosh.wav', S.me - 0.1, 0.35], ['pop.wav', W(10, 7), 0.3], ['shimmer.wav', W(11, 3), 0.3], ['pop.wav', W(11, 5), 0.3],
        ['riser.wav', S.end - 0.8, 0.25], ['hit.wav', S.end, 0.35], ['whoosh.wav', S.q - 0.1, 0.35], ['pop.wav', S.q + 0.3, 0.3], ['pop.wav', S.q + 0.45, 0.3], ['pop.wav', S.q + 0.6, 0.3],
      ] as [string, number, number][]).map(([n, at, v], i) => (
        <Sequence key={`${n}${i}`} from={Math.max(0, Math.round((at + V) * SUN1_FPS))} durationInFrames={90}>
          <Audio src={staticFile(`sfx/${n}`)} volume={v} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
