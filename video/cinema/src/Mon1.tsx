import React from 'react';
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, win } from './lib';
import { font } from './components';
import { SERIES_CAPTAIN, SERIES_GM, Toon, armsAt, blinkAt, type Arm } from './Toon';
import { Cam, Label } from './Fun';
import { Chip, Desk, Screen, Still } from './Sun1';
import DATA from './data/mon1.json';
import { AMBER, CREAM, Grain, OK, OUTL, RED, RestoBg, Studio, TEAL, TXT, Vig, mouthFromEnv } from './series/kit';

/* IVRA Monday series #1 — payroll and advances. Cold open with no music: a captain opens his pay envelope and
   600 is missing; the handwritten advances notebook says 600, he took 300. The cost (the same fight every month,
   good people leave, «I don't know where my money is»), then the real IVRA screens: the control desk photographs
   the advances sheet on the 15th, the site reads names and amounts and stops on a name it can't match, the pay is
   computed on its own, the payslip is ready for the envelope, and the captain sees his own advance on his phone.
   A practical tip, the fixed ending «جرّب 14 يوم ببلاش، ivra.web.app» and a comment question.
   Script: video/series/monday-01-payroll.md */

export const MON1_FPS = 30;
const V = 0.15;
type Wd = { text: string; start: number; end: number };
type Line = { id: number; who: 'M' | 'C'; start: number; dur: number; words: Wd[]; missing: boolean };
const D = DATA as unknown as { lines: Line[]; envM: number[]; envC: number[]; end: number };
const LN = (i: number) => D.lines.find((l) => l.id === i)!;
const A = (i: number) => LN(i).start;
const W = (i: number, k: number) => LN(i).start + (LN(i).words[k]?.start ?? 0);
const Q = D.end + 0.15; // comment question
const END = Q + 2.9;
export const MON1_DURATION = Math.ceil((V + END) * MON1_FPS);

type Keys = { at: number; L: string; R: string }[];
type FaceP = { brow?: 'neutral' | 'up' | 'concern' | 'angry'; smile?: number; lookX?: number; sweat?: number };
const Mgr: React.FC<{ t: number; f: number; x: number; y: number; w: number; keys?: Keys; arms?: { L: Arm; R: Arm }; tilt?: number } & FaceP> = ({ t, f, x, y, w, keys = [{ at: -1, L: 'rest', R: 'rest' }], arms, tilt, brow = 'neutral', smile = 0.2, lookX, sweat }) => {
  const a = arms ?? armsAt(t, keys);
  const m = mouthFromEnv(D.envM, t, f);
  return <div style={{ position: 'absolute', left: x, top: y }}><Toon look={SERIES_GM} w={w} face={{ mouth: m, blink: blinkAt(t, 6), brow, smile, lookX, sweat }} L={a.L} R={a.R} tilt={tilt ?? Math.sin(t * 1.1) * 1.2 + m * 1.4} bob={Math.sin(t * 1.6) * 3} /></div>;
};
const Cap: React.FC<{ t: number; f: number; x: number; y: number; w: number; keys?: Keys; tilt?: number } & FaceP> = ({ t, f, x, y, w, keys = [{ at: -1, L: 'rest', R: 'rest' }], tilt, brow = 'up', smile = 0.5, lookX, sweat }) => {
  const a = armsAt(t, keys);
  const m = mouthFromEnv(D.envC, t, f);
  return <div style={{ position: 'absolute', left: x, top: y }}><Toon look={SERIES_CAPTAIN} w={w} face={{ mouth: m, blink: blinkAt(t, 2), brow, smile, lookX, sweat }} L={a.L} R={a.R} tilt={tilt ?? Math.sin(t * 1.4) * 1.6 + m * 2} bob={Math.sin(t * 2) * 4} /></div>;
};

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

/* a Higgsfield clip, full frame */
const Clip: React.FC<{ from: number; src: string; s0?: number; s1?: number; t: number; a: number; b: number }> = ({ from, src, s0 = 1, s1 = 1.08, t, a, b }) => (
  <AbsoluteFill style={{ overflow: 'hidden' }}>
    <Sequence from={Math.round((from + V) * MON1_FPS)} layout="none">
      <OffthreadVideo src={staticFile(src)} muted style={{ width: 1080, height: 1920, objectFit: 'cover', transform: `scale(${lerp(s0, s1, p(t, a, b - a, 'sine'))})` }} />
    </Sequence>
  </AbsoluteFill>
);

/* big punch text */
const Big: React.FC<{ t: number; at: number; top: number; size?: number; color?: string; children: React.ReactNode }> = ({ t, at, top, size = 96, color = '#fff', children }) => (
  t < at ? null : <div style={{ position: 'absolute', left: 30, right: 30, top, textAlign: 'center', zIndex: 31, fontFamily: font, fontWeight: 900, fontSize: size, lineHeight: 1.2, color, direction: 'rtl', textShadow: '0 7px 0 rgba(0,0,0,.65)', transform: `scale(${lerp(2.2, 1, p(t, at, 0.3, 'out4'))})` }}>{children}</div>
);

/* sticker on the notebook */
const Sticker: React.FC<{ t: number; at: number; text: string; x: number; y: number; color: string; rot?: number }> = ({ t, at, text, x, y, color, rot = -4 }) => {
  if (t < at) return null;
  const k = p(t, at, 0.35, 'back');
  return <div style={{ position: 'absolute', left: x, top: y, zIndex: 30, transform: `scale(${0.3 + 0.7 * k}) rotate(${rot}deg)`, padding: '14px 32px', borderRadius: 24, background: 'rgba(8,12,12,.88)', border: `6px solid ${color}`, color: '#fff', fontFamily: font, fontWeight: 900, fontSize: 66, direction: 'rtl', boxShadow: '8px 10px 0 rgba(0,0,0,.4)' }}>{text}</div>;
};

/* the tip card */
const Tip: React.FC<{ t: number }> = ({ t }) => {
  const a = A(10);
  const k = p(t, a + 0.02, 0.45, 'back');
  const rows: [number, string, string][] = [[a + 0.15, '📅', 'يوم ثابت للسلف'], [W(10, 1), '✅', 'تتراجع قبل القبض'], [W(10, 4), '👀', 'والموظف يشوف خصمه']];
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

export const Mon1: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / MON1_FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  const S = {
    s1: -V, s2: A(2) - 0.05, book: A(3) - 0.05, desk: A(4) - 0.05, cu5: A(5) - 0.05, turn: A(6) - 0.05, up: W(6, 3) - 0.1, read: W(6, 9) - 0.1,
    stop: A(7) - 0.05, pay: A(8) - 0.05, slip: W(8, 7) - 0.1, me: A(9) - 0.05, tip: A(10) - 0.05, end: A(11) - 0.05, q: Q,
  };
  const CUTS = [S.s2, S.book, S.desk, S.cu5, S.turn, S.up, S.read, S.pay, S.slip, S.me, S.tip, S.end, S.q];
  const capTop = seg(S.up, S.me) ? 1580 : 1500;
  const fixed = t >= W(7, 6);

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1 · cold open: the envelope (no music) */}
      {seg(S.s1, S.s2) && <Clip t={t} a={S.s1} b={S.s2} from={S.s1} src="mon1/env.mp4" s0={1.04} s1={1.16} />}
      {seg(S.s1, S.s2) && <AbsoluteFill style={{ background: 'linear-gradient(rgba(0,0,0,.55), rgba(0,0,0,0) 40%)' }} />}
      {seg(S.s1, S.s2) && <Big t={t} at={-0.1} top={230} size={112}>💸 يوم القبض</Big>}
      {seg(W(1, 3) - 0.05, S.s2) && <Big t={t} at={W(1, 3) - 0.05} top={400} size={100} color={RED}>ناقص 600 جنيه!</Big>}

      {/* 2 · the manager has no answer */}
      {seg(S.s2, S.book) && (
        <Cam t={t} a={S.s2} b={S.book} s0={1.05} s1={1.14} x={540} y={980}>
          <RestoBg t={t} mood={1} />
          <AbsoluteFill style={{ background: 'rgba(0,0,0,.25)' }} />
          <Mgr t={t} f={f} x={140} y={420} w={800} keys={[{ at: -1, L: 'shrug', R: 'shrug' }, { at: W(2, 2), L: 'rest', R: 'note' }]} brow="concern" smile={0} sweat={p(t, A(2) + 0.6, 0.5)} lookX={0.3} />
          <Desk t={t} a={A(2)} />
        </Cam>
      )}

      {/* 3 · the handwritten notebook: took 300, written 600 */}
      {seg(S.book, S.desk) && <Still t={t} a={S.book} b={S.desk} src="mon1/book.jpg" s0={1.08} s1={1.32} y0={40} y1={-60} />}
      {seg(S.book, S.desk) && <AbsoluteFill style={{ background: 'rgba(0,0,0,.15)' }} />}
      {seg(S.book, S.desk) && <Sticker t={t} at={W(3, 2) - 0.05} text="واخد: 300 ✋" x={90} y={300} color={AMBER} />}
      {seg(S.book, S.desk) && <Sticker t={t} at={W(3, 6) - 0.05} text="مكتوب: 600 ❓" x={420} y={470} color={RED} rot={3} />}

      {/* 4 · the night desk: the same fight every month */}
      {seg(S.desk, S.cu5) && <Clip t={t} a={S.desk} b={S.cu5} from={S.desk} src="mon1/desk.mp4" s0={1.02} s1={1.1} />}
      {seg(S.desk, S.cu5) && <AbsoluteFill style={{ background: 'rgba(0,0,0,.2)' }} />}
      {seg(W(4, 3) - 0.05, S.cu5) && <Label t={t} at={W(4, 3) - 0.05} text="❌ خناقة كل شهر" x={120} y={300} tone="gold" />}
      {seg(W(4, 6) - 0.05, S.cu5) && <Label t={t} at={W(4, 6) - 0.05} text="❌ والكويس بيزهق ويمشي" x={160} y={430} tone="gold" />}

      {/* 5 · the captain: it's not the money */}
      {seg(S.cu5, S.turn) && (
        <Cam t={t} a={S.cu5} b={S.turn} s0={1.5} s1={1.7} x={540} y={760}>
          <Studio t={t} />
          <Cap t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: W(5, 6), L: 'rest', R: 'pointIn' }]} brow="concern" smile={0} lookX={-0.2} />
        </Cam>
      )}
      {seg(W(5, 10) - 0.05, S.turn) && <Big t={t} at={W(5, 10) - 0.05} top={270} size={100} color={AMBER}>«حقي فين؟»</Big>}

      {/* 6 · the turn: the manager decides */}
      {seg(S.turn, S.up) && (
        <Cam t={t} a={S.turn} b={S.up} s0={1.45} s1={1.6} x={540} y={760}>
          <Studio t={t} warm />
          <Mgr t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} brow="up" smile={0.5} lookX={0} />
        </Cam>
      )}
      {/* 6 · real screen: photograph the advances sheet → the site reads it */}
      {seg(S.up, S.pay) && (
        <AbsoluteFill>
          <Studio t={t} />
          <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />
          {t < S.read ? (
            <Screen t={t} src="mon1/adv_upload.png" iw={1780} ih={668} fh={470} top={400} enter={S.up} keys={[{ at: 0, x: 890, y: 334, s: 1 }, { at: W(6, 4) + 0.2, x: 1315, y: 270, s: 1.7 }]} boxes={[{ at: W(6, 4), until: 99, x: 905, y: 55, w: 820, h: 430 }]} />
          ) : (
            <Screen t={t} src={fixed ? 'mon1/adv_review_fixed.png' : 'mon1/adv_review.png'} iw={1780} ih={fixed ? 1153 : 1413} fh={1100} top={230} enter={S.read} keys={fixed
              ? [{ at: 0, x: 890, y: 760, s: 1 }]
              : [{ at: 0, x: 890, y: 760, s: 1 }, { at: W(7, 3), x: 890, y: 560, s: 1.05 }, { at: W(7, 5) + 0.1, x: 890, y: 900, s: 1.05 }]} boxes={fixed
              ? [{ at: W(7, 6), until: 99, x: 1310, y: 995, w: 420, h: 110, color: OK }]
              : [
                { at: W(6, 11), until: S.stop, x: 30, y: 490, w: 1720, h: 115 },
                { at: W(6, 12), until: S.stop, x: 30, y: 495, w: 310, h: 100, color: OK },
                { at: W(7, 4) - 0.1, until: W(7, 5), x: 50, y: 205, w: 1680, h: 240, color: RED },
                { at: W(7, 5), until: 99, x: 50, y: 1075, w: 1680, h: 160, color: RED },
              ]} />
          )}
          {seg(W(7, 4) - 0.1, W(7, 6)) && <Label t={t} at={W(7, 4) - 0.05} text="⛔ وقف: اسم مش متسجل" x={150} y={1410} tone="gold" />}
          {seg(W(7, 6), S.pay) && <Label t={t} at={W(7, 6)} text="✅ اتراجع… وبعدين اتسجل" x={150} y={1410} />}
        </AbsoluteFill>
      )}

      {/* 8 · the pay is computed on its own → the payslip for the envelope */}
      {seg(S.pay, S.me) && (
        <AbsoluteFill>
          <Studio t={t} />
          <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />
          {t < S.slip ? (
            <Screen t={t} src="mon1/pay_table.png" iw={1780} ih={1000} fh={1000} top={260} enter={S.pay} keys={[{ at: 0, x: 1120, y: 420, s: 1.35 }]} boxes={[
              { at: W(8, 3) - 0.05, until: W(8, 4) - 0.05, x: 1350, y: 0, w: 200, h: 690 },
              { at: W(8, 4) - 0.05, until: W(8, 5) - 0.05, x: 945, y: 0, w: 190, h: 690 },
              { at: W(8, 5) - 0.05, until: W(8, 7) - 0.15, x: 780, y: 0, w: 170, h: 690, color: RED },
              { at: W(8, 6) - 0.05, until: 99, x: 0, y: 285, w: 1780, h: 110, color: OK },
            ]} />
          ) : (
            <Screen t={t} src="mon1/slip.png" iw={1820} ih={2280} fh={1100} top={230} enter={S.slip} keys={[{ at: 0, x: 910, y: 1200, s: 1 }]} boxes={[
              { at: S.slip + 0.35, until: 99, x: 25, y: 1358, w: 1770, h: 126, color: RED },
              { at: W(8, 9), until: 99, x: 25, y: 1592, w: 1770, h: 182, color: OK },
            ]} />
          )}
          {seg(S.slip + 0.3, S.me) && <Label t={t} at={S.slip + 0.3} text="🧾 ورقة القبض جاهزة" x={170} y={1410} />}
        </AbsoluteFill>
      )}

      {/* 9 · the captain's own «فلوسي» */}
      {seg(S.me, S.tip) && (
        <AbsoluteFill>
          <RestoBg t={t} />
          <AbsoluteFill style={{ background: 'rgba(0,0,0,.3)' }} />
          <Cap t={t} f={f} x={-150} y={820} w={760} keys={[{ at: -1, L: 'rest', R: 'pointIn' }, { at: W(9, 8), L: 'rest', R: 'thumb' }]} smile={0.9} lookX={0.6} />
          {t < W(9, 6) - 0.1 ? (
            <Screen t={t} src="mon1/cap_hero.png" iw={1120} ih={1180} fw={600} fh={630} top={330} enter={S.me} keys={[{ at: 0, x: 560, y: 590, s: 1 }]} boxes={[{ at: W(9, 2), until: 99, x: 30, y: 60, w: 1060, h: 250, color: AMBER }]} />
          ) : (
            <Screen t={t} src="mon1/cap_details.png" iw={1098} ih={867} fw={600} fh={600} top={330} enter={W(9, 6) - 0.1} keys={[{ at: 0, x: 549, y: 520, s: 1.15 }]} boxes={[{ at: W(9, 7), until: 99, x: 30, y: 455, w: 1040, h: 165, color: RED }]} />
          )}
          {seg(W(9, 8), S.tip) && <Label t={t} at={W(9, 8)} text="مكتوبة باسمه… ومين سجّلها ✅" x={200} y={1060} />}
        </AbsoluteFill>
      )}

      {/* 10 · the tip */}
      {seg(S.tip, S.end) && (
        <AbsoluteFill>
          <Studio t={t} warm />
          <Mgr t={t} f={f} x={220} y={980} w={640} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} smile={0.6} lookX={0} />
          <Tip t={t} />
        </AbsoluteFill>
      )}

      {/* 11 · fixed ending */}
      {seg(S.end, S.q) && (
        <AbsoluteFill>
          <Studio t={t} warm />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 230, display: 'flex', justifyContent: 'center', transform: `scale(${p(t, S.end, 0.4, 'back')})` }}>
            <Img src={staticFile('ivra-logo-white.png')} style={{ height: 150 }} />
          </div>
          <div style={{ position: 'absolute', left: 40, right: 40, top: 430, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 104, lineHeight: 1.2, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)', opacity: p(t, W(11, 0), 0.2), transform: `scale(${lerp(1.6, 1, p(t, W(11, 0), 0.3, 'out4'))})` }}>جرّب <span style={{ color: AMBER }}>14 يوم</span> ببلاش</div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 600, display: 'flex', justifyContent: 'center', opacity: p(t, W(11, 4), 0.2) }}>
            <div style={{ padding: '16px 44px', borderRadius: 999, background: CREAM, border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 68, color: TEAL, letterSpacing: 1, transform: `scale(${0.6 + 0.4 * p(t, W(11, 4), 0.35, 'back')})` }}>ivra.web.app</div>
          </div>
          <Mgr t={t} f={f} x={40} y={900} w={1000} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: S.end + 0.4, L: 'rest', R: 'point' }]} smile={0.8} lookX={0} />
        </AbsoluteFill>
      )}

      {/* comment question */}
      {t >= S.q && (
        <AbsoluteFill>
          <Studio t={t} warm />
          <div style={{ position: 'absolute', left: 40, right: 40, top: 200, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 80, lineHeight: 1.25, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)', transform: `scale(${lerp(1.8, 1, p(t, S.q, 0.3, 'out4'))})` }}>بتسجّلوا السلف<br /><span style={{ color: AMBER }}>إزاي عندكم؟</span></div>
          <div style={{ position: 'absolute', left: 60, right: 60, top: 470, display: 'flex', flexDirection: 'column', gap: 20, direction: 'rtl' }}>
            {['في دفتر 📒', 'على الواتساب 📱', 'مفيش تسجيل 😅'].map((x, i) => {
              const k = p(t, S.q + 0.3 + i * 0.15, 0.35, 'back');
              return <div key={x} style={{ padding: '22px 34px', borderRadius: 30, background: i === 0 ? TEAL : i === 1 ? AMBER : RED, color: i === 1 ? '#1a1206' : '#fff', border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 58, transform: `scale(${0.3 + 0.7 * k})`, boxShadow: '8px 10px 0 rgba(0,0,0,.35)' }}>{x}</div>;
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
      <Chip text="حلقة الاتنين 💰 المرتبات والسلف" o={seg(S.s2, S.up) ? win(t, S.s2 + 0.2, S.up, 0.3, 0.2) : 0} />
      {t < S.end && <Captions t={t} top={capTop} />}
      <Grain f={f} o={0.08} />

      <Sequence from={Math.round(V * MON1_FPS)}><Audio src={staticFile('mon1/voice.mp3')} /></Sequence>
      {/* music only from the turn (the solution), never on the cold open */}
      <Sequence from={Math.round((S.turn + V) * MON1_FPS)}>
        <Audio src={staticFile('music.mp3')} trimBefore={84 * MON1_FPS} volume={(fr) => { const tt = fr / MON1_FPS + S.turn; return 0.1 * Math.min(1, fr / 20) * (1 - Math.max(0, (tt - (END - 0.9)) / 0.8)); }} />
      </Sequence>
      {([
        ['papers.mp3', -0.1, 0.55], ['hit.wav', W(1, 3) - 0.05, 0.4], ['papers.mp3', S.s2 + 0.3, 0.35], ['tick.wav', S.book, 0.4], ['pop.wav', W(3, 2) - 0.05, 0.3],
        ['glitch.wav', W(3, 6) - 0.05, 0.3], ['whoosh.wav', S.desk - 0.1, 0.3], ['pop.wav', W(4, 3) - 0.05, 0.3], ['pop.wav', W(4, 6) - 0.05, 0.3], ['boom.wav', W(5, 10) - 0.05, 0.3],
        ['shimmer.wav', S.turn, 0.35], ['whoosh.wav', S.up - 0.1, 0.35], ['pop.wav', W(6, 4), 0.3], ['whoosh.wav', S.read - 0.1, 0.3], ['tick.wav', W(6, 12), 0.3],
        ['glitch.wav', W(7, 4) - 0.1, 0.3], ['ding.wav', W(7, 6), 0.35], ['whoosh.wav', S.pay - 0.1, 0.35], ['pop.wav', W(8, 3) - 0.05, 0.25], ['pop.wav', W(8, 4) - 0.05, 0.25],
        ['pop.wav', W(8, 5) - 0.05, 0.25], ['ding.wav', W(8, 6), 0.3], ['whoosh.wav', S.slip - 0.1, 0.3], ['ding.wav', W(8, 9), 0.3], ['whoosh.wav', S.me - 0.1, 0.35],
        ['pop.wav', W(9, 7), 0.3], ['shimmer.wav', S.tip, 0.35], ['pop.wav', W(10, 1), 0.3], ['pop.wav', W(10, 4), 0.3],
        ['riser.wav', S.end - 0.8, 0.25], ['hit.wav', S.end, 0.35], ['whoosh.wav', S.q - 0.1, 0.35], ['pop.wav', S.q + 0.3, 0.3], ['pop.wav', S.q + 0.45, 0.3], ['pop.wav', S.q + 0.6, 0.3],
      ] as [string, number, number][]).map(([n, at, v], i) => (
        <Sequence key={`${n}${i}`} from={Math.max(0, Math.round((at + V) * MON1_FPS))} durationInFrames={90}>
          <Audio src={staticFile(`sfx/${n}`)} volume={v} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
