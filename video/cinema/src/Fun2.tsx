import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p } from './lib';
import { font } from './components';
import { GM, ME_TIE, POSES, Toon, armsAt, blinkAt, type Arm } from './Toon';
import { Cam, Label, Sparkles } from './Fun';
import WORDS from './data/fun2_words.json';
import ENV_E from './data/fun2_envE.json';
import ENV_M from './data/fun2_envM.json';
import { AMBER, Bubble, CREAM, Grain, OK, OUTL, RED, RestoBg, Studio, TEAL, TXT, Vig, mouthFromEnv } from './series/kit';

/* «فاصل خفيف» #2 — a dialogue sketch. The employee jokes about getting a new uniform once every two years,
   the general manager (suit and tie) answers «احمد ربنا», the employee mutters an insult, the manager gives
   him a 3-day penalty and chases him; the employee shouts «سجّلها على إيفرا بالسبب!», the manager records it
   with the reason, and the real IVRA notification lands on the employee's phone. Ends with a comment question. */

export const FUN2_FPS = 30;
const V = 0.3;
type Wd = { text: string; start: number; end: number; who: 'E' | 'M'; line: string };
const ws = WORDS as Wd[];
const envE = ENV_E as number[];
const envM = ENV_M as number[];
const NOTIF = 24.8;
const CTA = 27.6;
const END = 31.6;
export const FUN2_DURATION = Math.ceil((V + END) * FUN2_FPS);

/* shots (voice seconds) */
const S = { ask: 1.6, gm: 5.0, gag: 7.3, mutter: 10.6, heard: 12.3, boom: 13.6, cut: 16.1, chase: 17.25, phone: 21.2, notif: NOTIF, cta: CTA };
const CUTS = [S.ask, S.gm, S.gag, S.mutter, S.heard, S.boom, S.cut, S.chase, S.phone, S.notif, S.cta];
const WHIPS = new Set([S.gm, S.chase, S.notif, S.cta]);

const mouthE = (t: number, f: number) => mouthFromEnv(envE, t, f);
const mouthM = (t: number, f: number) => mouthFromEnv(envM, t, f);

const Emp: React.FC<{ t: number; f: number; x: number; y: number; w: number; keys?: { at: number; L: string; R: string }[]; brow?: 'neutral' | 'up' | 'concern' | 'angry'; smile?: number; lookX?: number; sweat?: number; arms?: { L: Arm; R: Arm }; bob?: number; tilt?: number; shock?: number }> = ({ t, f, x, y, w, keys = [{ at: -1, L: 'rest', R: 'rest' }], brow = 'up', smile = 0.6, lookX, sweat, arms, bob, tilt, shock = 0 }) => {
  const a = arms ?? armsAt(t, keys);
  const m = Math.max(mouthE(t, f), shock * 0.75);
  return (
    <div style={{ position: 'absolute', left: x, top: y }}>
      <Toon look={ME_TIE} w={w} face={{ mouth: m, blink: shock ? 0 : blinkAt(t, 1), brow, smile, lookX, sweat }} L={a.L} R={a.R} tilt={tilt ?? Math.sin(t * 1.4) * 1.8 + m * 2.4} bob={bob ?? Math.sin(t * 2) * 4} />
    </div>
  );
};

const Boss: React.FC<{ t: number; f: number; x: number; y: number; w: number; keys?: { at: number; L: string; R: string }[]; brow?: 'neutral' | 'up' | 'concern' | 'angry'; smile?: number; lookX?: number; sweat?: number; arms?: { L: Arm; R: Arm }; bob?: number; tilt?: number; propR?: React.ReactNode }> = ({ t, f, x, y, w, keys = [{ at: -1, L: 'rest', R: 'rest' }], brow = 'neutral', smile = 0.1, lookX, sweat, arms, bob, tilt, propR }) => {
  const a = arms ?? armsAt(t, keys);
  const m = mouthM(t, f);
  return (
    <div style={{ position: 'absolute', left: x, top: y }}>
      <Toon look={GM} w={w} face={{ mouth: m, blink: blinkAt(t, 6), brow, smile, lookX, sweat }} L={a.L} R={a.R} tilt={tilt ?? Math.sin(t * 1.1) * 1.2 + m * 1.6} bob={bob ?? Math.sin(t * 1.7) * 3} propR={propR} />
    </div>
  );
};

/* running arms: pumping alternately */
const runArms = (t: number, sp = 13): { L: Arm; R: Arm } => {
  const s = Math.sin(t * sp);
  return { L: { a1: 30 + s * 40, a2: -100, a3: 0, hand: 'fist' }, R: { a1: 30 - s * 40, a2: -100, a3: 0, hand: 'fist' } };
};

/* captions coloured by speaker */
const Captions: React.FC<{ t: number; top: number }> = ({ t, top }) => {
  const chunks: { words: Wd[]; a: number; b: number }[] = [];
  let cur: Wd[] = [];
  ws.forEach((w, i) => {
    cur.push(w);
    const n = ws[i + 1];
    if (/[….،؟!:»]$/.test(w.text) || cur.length >= 3 || !n || n.line !== w.line || n.start - w.end > 0.3) {
      chunks.push({ words: cur, a: cur[0].start, b: n ? Math.min(n.start, w.end + 0.6) : w.end + 0.6 });
      cur = [];
    }
  });
  const c = chunks.find((x) => t >= x.a - 0.04 && t < x.b);
  if (!c) return null;
  const boss = c.words[0].who === 'M';
  return (
    <div style={{ position: 'absolute', left: 30, right: 30, top, display: 'flex', justifyContent: 'center', zIndex: 45 }}>
      <div style={{ direction: 'rtl', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '0 18px', padding: '10px 28px', borderRadius: 26, background: boss ? 'rgba(20,28,48,.82)' : 'rgba(5,10,10,.72)', border: `4px solid ${boss ? '#9fb4e6' : AMBER}` }}>
        <span style={{ fontFamily: font, fontWeight: 900, fontSize: 34, color: boss ? '#9fb4e6' : AMBER }}>{boss ? 'المدير:' : 'الموظف:'}</span>
        {c.words.map((w, i) => {
          const on = t >= w.start - 0.03;
          const now = on && t < w.end + 0.05;
          const k = p(t, w.start - 0.03, 0.18, 'back');
          return <span key={i} style={{ fontFamily: font, fontWeight: 900, fontSize: 68, lineHeight: 1.25, color: now ? (boss ? '#bcd0ff' : AMBER) : '#fff', opacity: on ? 1 : 0.4, display: 'inline-block', transform: `translateY(${on ? (1 - k) * 20 : 0}px) scale(${on ? 0.86 + 0.14 * k : 0.9})`, textShadow: '0 4px 0 rgba(0,0,0,.6)' }}>{w.text}</span>;
        })}
      </div>
    </div>
  );
};

const Office: React.FC<{ t: number; mood?: number }> = ({ t, mood = 0 }) => (
  <>
    <RestoBg t={t} mood={mood} />
  </>
);

/* the gag: one ancient uniform, patched, hanging forever */
const OldUniform: React.FC<{ t: number; at: number }> = ({ t, at }) => {
  const k = p(t, at, 0.45, 'back');
  const sw = Math.sin((t - at) * 3) * 4;
  return (
    <div style={{ position: 'absolute', left: 190, top: 470, width: 700, height: 800, transform: `scale(${0.4 + 0.6 * k}) rotate(${sw}deg)`, transformOrigin: '50% 0%' }}>
      <svg viewBox="0 0 700 800" width={700} height={800} style={{ overflow: 'visible' }}>
        <path d="M350,0 L350,60 M290,90 Q350,40 410,90" fill="none" stroke="#3a3a3a" strokeWidth={10} strokeLinecap="round" />
        <path d="M120,160 L280,100 Q350,150 420,100 L580,160 L660,360 L560,400 L540,300 L540,760 L160,760 L160,300 L140,400 L40,360 Z" fill="#cfc3a2" stroke={OUTL} strokeWidth={9} strokeLinejoin="round" />
        <path d="M280,100 L350,230 L420,100" fill="none" stroke={OUTL} strokeWidth={8} />
        <path d="M350,230 L350,760" stroke="#a89c7c" strokeWidth={6} />
        {[300, 380, 460, 540, 620].map((y) => <circle key={y} cx={350} cy={y} r={9} fill="#8d8163" stroke={OUTL} strokeWidth={3} />)}
        {/* patches, a stain, a hole */}
        <rect x={190} y={420} width={110} height={90} rx={8} fill="#7d8f9e" stroke={OUTL} strokeWidth={5} transform="rotate(-8 245 465)" />
        <path d="M200,430 l90,0 M200,450 l90,0 M200,470 l90,0" stroke="#5e6f7d" strokeWidth={3} transform="rotate(-8 245 465)" strokeDasharray="8 8" />
        <rect x={410} y={560} width={90} height={80} rx={8} fill="#b0716b" stroke={OUTL} strokeWidth={5} transform="rotate(10 455 600)" />
        <ellipse cx={440} cy={330} rx={50} ry={34} fill="#9c8a5c" opacity={0.6} />
        <ellipse cx={250} cy={650} rx={30} ry={20} fill="#2a2418" stroke={OUTL} strokeWidth={4} />
        {/* cobweb */}
        <path d="M540,300 L660,360 M560,320 Q600,320 620,345 M555,340 Q590,345 600,365" fill="none" stroke="#e9e9e9" strokeWidth={3} opacity={0.8} />
        {/* tag */}
        <g transform="translate(470 200) rotate(12)">
          <rect x={0} y={0} width={190} height={84} rx={10} fill="#fff7e3" stroke={OUTL} strokeWidth={5} />
          <text x={95} y={56} textAnchor="middle" fontFamily={font} fontWeight={900} fontSize={40} fill={RED}>من 2009</text>
        </g>
      </svg>
      {/* flies */}
      {[0, 1].map((i) => <div key={i} style={{ position: 'absolute', left: 120 + i * 420 + Math.sin(t * 7 + i) * 40, top: 120 + Math.cos(t * 9 + i * 2) * 40, fontSize: 52 }}>🪰</div>)}
    </div>
  );
};

/* the IVRA penalty form on the manager's phone */
const PenaltyPhone: React.FC<{ t: number }> = ({ t }) => {
  const reason = 'جتك وكسة';
  const typed = t < 23.5 ? 0 : Math.min(reason.length, Math.floor((t - 23.5) / 0.09));
  const pressed = t >= 24.45;
  const k = p(t, S.phone, 0.4, 'back');
  const Row: React.FC<{ l: string; v: React.ReactNode; on?: boolean }> = ({ l, v, on }) => (
    <div style={{ background: '#fff', borderRadius: 22, padding: '14px 20px', border: `3px solid ${on ? AMBER : '#dfe6e4'}` }}>
      <div style={{ fontSize: 26, color: '#6b7d7a', fontWeight: 700 }}>{l}</div>
      <div style={{ fontSize: 40, color: TXT, fontWeight: 900, minHeight: 50 }}>{v}</div>
    </div>
  );
  return (
    <div style={{ position: 'absolute', left: 230, top: 330, width: 620, height: 1150, borderRadius: 80, padding: 18, background: 'linear-gradient(150deg,#3a3d42,#0e0f11)', boxShadow: '0 50px 100px rgba(0,0,0,.6)', transform: `translateY(${(1 - k) * 1200}px) rotate(-3deg)`, zIndex: 32 }}>
      <div style={{ width: '100%', height: '100%', borderRadius: 64, background: CREAM, overflow: 'hidden', fontFamily: font, direction: 'rtl' }}>
        <div style={{ background: TEAL, padding: '40px 30px 26px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ color: '#fff', fontWeight: 900, fontSize: 40 }}>جزاء جديد ⚠️</div>
          <Img src={staticFile('ivra-logo-white.png')} style={{ height: 46 }} />
        </div>
        <div style={{ padding: 26, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <Row l="الموظف" v="كريم — كابتن" />
          <Row l="عدد الأيام" v={<span style={{ color: RED }}>3 أيام</span>} />
          <Row l="السبب (لازم يتكتب)" on={t >= 23.4 && !pressed} v={<>{reason.slice(0, typed)}<span style={{ opacity: !pressed && Math.floor(t * 4) % 2 ? 1 : 0, color: TEAL }}>|</span></>} />
          <Row l="سجّله" v="المدير" />
          <div style={{ marginTop: 10, padding: '24px 0', textAlign: 'center', borderRadius: 30, background: pressed ? OK : RED, color: '#fff', fontWeight: 900, fontSize: 46, transform: `scale(${pressed ? 1 - 0.06 * (1 - p(t, 24.45, 0.25, 'out')) : 1})`, border: `5px solid ${OUTL}` }}>{pressed ? 'اتسجّل ✔' : 'سجّل الجزاء'}</div>
        </div>
      </div>
    </div>
  );
};

/* the real IVRA notification on the employee's phone (same text the app sends) */
const Notification: React.FC<{ t: number }> = ({ t }) => {
  const k = p(t, S.notif + 0.15, 0.45, 'back');
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top: 250, transform: `translateY(${(1 - k) * -700}px)`, zIndex: 40 }}>
      <div style={{ background: 'rgba(250,250,248,.97)', borderRadius: 44, padding: '26px 30px', boxShadow: '0 30px 70px rgba(0,0,0,.5)', border: `5px solid ${OUTL}`, fontFamily: font, direction: 'rtl' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 10 }}>
          <div style={{ width: 64, height: 64, borderRadius: 18, background: TEAL, display: 'grid', placeItems: 'center' }}><Img src={staticFile('ivra-logo-white.png')} style={{ width: 50 }} /></div>
          <div style={{ fontSize: 32, fontWeight: 800, color: '#6b7d7a' }}>إيفرا · دلوقتي</div>
        </div>
        <div style={{ fontSize: 52, fontWeight: 900, color: TXT }}>نازل عليك جزاء 3 أيام ⚠️</div>
        <div style={{ fontSize: 40, fontWeight: 800, color: '#3b4a48', marginTop: 8, lineHeight: 1.35 }}>اتخصم 600 جنيه من مرتبك — السبب: <span style={{ color: RED }}>جتك وكسة</span></div>
      </div>
    </div>
  );
};

/* speed lines for the chase */
const Speed: React.FC<{ t: number }> = ({ t }) => (
  <>
    {Array.from({ length: 14 }).map((_, i) => {
      const y = 200 + ((i * 137) % 1500);
      const x = ((t * 2600 + i * 311) % 1800) - 400;
      return <div key={i} style={{ position: 'absolute', left: x, top: y, width: 260 + (i % 3) * 120, height: 8, borderRadius: 8, background: 'rgba(255,255,255,.55)', zIndex: 25 }} />;
    })}
  </>
);

export const Fun2: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FUN2_FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  let whip = 0;
  WHIPS.forEach((w) => { if (Math.abs(t - w) < 0.1) whip = (t - w) * -10000; });

  /* chase: background scroll + both running across */
  const chaseK = p(t, S.chase, S.phone - S.chase, 'lin');
  const scroll = (t - S.chase) * 1400;

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `translateX(${whip}px)`, filter: whip ? 'blur(18px)' : undefined }}>
        {/* 0 · «what do you think of the new look?» */}
        {t < S.ask && (
          <Cam t={t} a={-V} b={S.ask} s0={1.15} s1={1.0} x={540} y={900}>
            <Studio t={t} warm />
            <div style={{ position: 'absolute', left: 0, right: 0, top: 220, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 118, color: '#fff', direction: 'rtl', textShadow: '0 8px 0 rgba(0,0,0,.55)', transform: `scale(${lerp(2.4, 1, p(t, -0.2, 0.3, 'out4'))})`, zIndex: 20 }}>
              اللوك <span style={{ color: AMBER }}>الجديد</span> ✨
            </div>
            <Emp t={t} f={f} x={60} y={600} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: 0.2, L: 'talk', R: 'thumb' }]} smile={1} />
            <Sparkles t={t} at={0.1} cx={540} cy={1000} r={420} n={9} />
          </Cam>
        )}
        {/* 1 · «a uniform once every two years!» */}
        {seg(S.ask, S.gm) && (
          <Cam t={t} a={S.ask} b={S.gm} s0={1.3} s1={1.45} x={540} y={860}>
            <Studio t={t} />
            <Emp t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'talk2' }, { at: 3.4, L: 'shrug', R: 'shrug' }]} brow="concern" smile={0.3} lookX={-0.6} />
          </Cam>
        )}
        {seg(3.4, S.gm) && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: 260, display: 'flex', justifyContent: 'center', zIndex: 30 }}>
            <div style={{ transform: `rotate(-5deg) scale(${lerp(2.2, 1, p(t, 3.45, 0.3, 'out4'))})`, opacity: p(t, 3.45, 0.1), padding: '14px 40px', border: `8px solid ${RED}`, borderRadius: 24, background: 'rgba(10,10,10,.75)', color: '#fff', fontFamily: font, fontWeight: 900, fontSize: 84, direction: 'rtl' }}>📅 كل <span style={{ color: RED }}>سنتين</span>!</div>
          </div>
        )}
        {/* 2 · the general manager */}
        {seg(S.gm, S.gag) && (
          <Cam t={t} a={S.gm} b={S.gag} s0={1.35} s1={1.5} x={540} y={840}>
            <Office t={t} />
            <Boss t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: 5.2, L: 'rest', R: 'pointUp' }, { at: 6.1, L: 'rest', R: 'point' }]} brow="angry" lookX={0.3} />
          </Cam>
        )}
        {seg(S.gm, S.gag) && (
          <div style={{ position: 'absolute', top: 300, left: 60, zIndex: 31, transform: `translateX(${(1 - p(t, S.gm + 0.15, 0.35, 'back')) * -700}px)`, padding: '12px 30px', borderRadius: 20, background: '#1f2a44', border: `5px solid #9fb4e6`, color: '#fff', fontFamily: font, fontWeight: 900, fontSize: 56, direction: 'rtl', boxShadow: '8px 10px 0 rgba(0,0,0,.35)' }}>👔 المدير العام</div>
        )}
        {/* 3 · the gag: one uniform that never changes */}
        {seg(S.gag, S.mutter) && (
          <Cam t={t} a={S.gag} b={S.mutter} s0={1.0} s1={1.08} x={540} y={900}>
            <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 40%,#5b5140,#191510 80%)' }} />
            <OldUniform t={t} at={S.gag + 0.05} />
            <div style={{ position: 'absolute', left: 0, right: 0, top: 230, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 80, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.6)', opacity: p(t, 8.3, 0.2), transform: `scale(${lerp(1.8, 1, p(t, 8.3, 0.3, 'out4'))})` }}>يونيفورم واحد… <span style={{ color: AMBER }}>للأبد ♾️</span></div>
          </Cam>
        )}
        {/* 4 · the employee mutters */}
        {seg(S.mutter, S.heard) && (
          <Cam t={t} a={S.mutter} b={S.heard} s0={1.7} s1={2.0} x={560} y={760}>
            <Studio t={t} />
            <AbsoluteFill style={{ background: 'rgba(0,0,0,.35)' }} />
            <Emp t={t} f={f} x={60} y={520} w={960} brow="angry" smile={0} lookX={-1} tilt={-6} />
          </Cam>
        )}
        {seg(S.mutter, S.heard) && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: 300, textAlign: 'center', fontFamily: font, fontWeight: 800, fontSize: 52, color: '#d9d9d9', fontStyle: 'italic', direction: 'rtl', opacity: p(t, S.mutter + 0.2, 0.3) }}>(بصوت واطي… 🤫)</div>
        )}
        {/* 5 · he heard it */}
        {seg(S.heard, S.boom) && (
          <Cam t={t} a={S.heard} b={S.boom} s0={1.02} s1={1.1} x={540} y={960} hit={S.heard}>
            <Office t={t} />
            <Boss t={t} f={f} x={-60} y={560} w={600} brow="up" smile={0} lookX={0.9} sweat={p(t, 12.8, 0.4)} />
            <Emp t={t} f={f} x={520} y={520} w={600} brow="concern" smile={0} lookX={-0.9} sweat={p(t, 12.9, 0.4)} />
            <div style={{ position: 'absolute', left: 300, top: 470, fontSize: 130, transform: `scale(${p(t, 12.75, 0.3, 'back')})` }}>‼️</div>
          </Cam>
        )}
        {/* 6 · the manager explodes */}
        {seg(S.boom, S.chase) && (
          <Cam t={t} a={S.boom} b={S.chase} s0={1.7} s1={1.95} x={540} y={760} hit={t < S.cut ? S.boom : S.cut}>
            <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, ${0.5 + 0.5 * Math.sin(t * 16) > 0.5 ? '#b3261e' : '#8a1812'}, #2a0503 80%)` }} />
            <Boss t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: 13.9, L: 'talk', R: 'point' }, { at: 16.1, L: 'rest', R: 'pointUp' }, { at: 17.0, L: 'rest', R: 'point' }]} brow="angry" smile={0} lookX={0.2} tilt={Math.sin(t * 30) * 2} />
            <div style={{ position: 'absolute', left: 640, top: 380, fontSize: 90, opacity: 0.85, transform: `translateY(${-((t * 300) % 200)}px)` }}>💨</div>
          </Cam>
        )}
        {seg(S.boom, S.cut) && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: 230, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 118, color: '#5fb0ff', direction: 'rtl', textShadow: '0 8px 0 #0b1a33, 0 0 30px rgba(0,0,0,.6)', transform: `scale(${lerp(2.6, 1, p(t, S.boom + 0.05, 0.3, 'out4'))}) rotate(-4deg)`, zIndex: 31 }}>نهارك أزرق! 🔵</div>
        )}
        {seg(S.cut, S.chase) && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: 250, display: 'flex', justifyContent: 'center', zIndex: 31 }}>
            <div style={{ transform: `rotate(-7deg) scale(${lerp(2.6, 1, p(t, S.cut + 0.35, 0.25, 'out4'))})`, opacity: p(t, S.cut + 0.35, 0.08), padding: '16px 46px', border: `10px solid ${RED}`, borderRadius: 26, background: 'rgba(255,255,255,.92)', color: RED, fontFamily: font, fontWeight: 900, fontSize: 104, direction: 'rtl' }}>خصم 3 أيام ❌</div>
          </div>
        )}
        {/* 7 · the chase */}
        {seg(S.chase, S.phone) && (
          <AbsoluteFill>
            <RestoBg t={t} />
            <AbsoluteFill style={{ background: 'rgba(0,0,0,.15)' }} />
            {/* passing tables and plants for parallax */}
            {Array.from({ length: 4 }).map((_, i) => {
              const x = 1300 - ((scroll * 1.6 + i * 520) % 2000);
              return <div key={i} style={{ position: 'absolute', left: x, top: 1450, width: 300, height: 260, borderRadius: 30, background: '#5a3a22', border: `6px solid ${OUTL}`, zIndex: 28 }}><div style={{ position: 'absolute', left: 60, top: -70, fontSize: 90 }}>{['🪴', '🍽️', '🧾', '☕'][i]}</div></div>;
            })}
            <Speed t={t} />
            <Emp t={t} f={f} x={lerp(380, 520, chaseK) + Math.sin(t * 5) * 30} y={560} w={560} arms={runArms(t)} bob={-Math.abs(Math.sin(t * 13)) * 40} tilt={-8} brow="concern" smile={0} lookX={1} sweat={1} />
            <Boss t={t} f={f} x={lerp(-160, 20, chaseK)} y={600} w={560} arms={runArms(t + 0.2, 12)} bob={-Math.abs(Math.sin(t * 12 + 1)) * 40} tilt={-6} brow="angry" smile={0} lookX={1} />
            {[0, 1, 2].map((i) => <div key={i} style={{ position: 'absolute', left: lerp(-160, 20, chaseK) - 60 - i * 70, top: 1220 + Math.sin(t * 10 + i) * 20, fontSize: 80 - i * 14, opacity: 0.8 - i * 0.2, zIndex: 27 }}>💨</div>)}
          </AbsoluteFill>
        )}
        {seg(S.chase, 18.6) && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: 240, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 86, color: AMBER, direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.6)', transform: `scale(${lerp(2, 1, p(t, S.chase, 0.3, 'out4'))})`, zIndex: 31 }}>وشوف مين هيقبّضك! 🏃‍♂️💨</div>
        )}
        {seg(18.65, S.phone) && <Bubble t={t} at={18.7} until={S.phone} x={300} y={240} w={720} text="طب سجّلها على إيفرا… بالسبب! 📱" tail="right" size={58} tone="ok" />}
        {/* 8 · the manager records it on IVRA, with the reason */}
        {seg(S.phone, S.notif) && (
          <AbsoluteFill>
            <Office t={t} />
            <AbsoluteFill style={{ background: 'rgba(0,0,0,.4)' }} />
            <Boss t={t} f={f} x={-140} y={1180} w={560} keys={[{ at: -1, L: 'rest', R: 'note' }]} brow="neutral" smile={0.7} lookX={0.6} />
            <PenaltyPhone t={t} />
          </AbsoluteFill>
        )}
        {/* 9 · the notification lands */}
        {seg(S.notif, S.cta) && (
          <Cam t={t} a={S.notif} b={S.cta} s0={1.25} s1={1.4} x={540} y={900} hit={S.notif + 0.2}>
            <Studio t={t} />
            <Emp t={t} f={f} x={60} y={560} w={960} keys={[{ at: -1, L: 'rest', R: 'note' }]} brow="concern" smile={0} sweat={1} shock={1} />
          </Cam>
        )}
        {seg(S.notif, S.cta) && <Notification t={t} />}
        {seg(26.0, S.cta) && <Label t={t} at={26.05} text="اتسجّل بالسبب… ووصله فوراً 📲" x={150} y={1630} tone="gold" />}
        {/* 10 · comment question */}
        {t >= S.cta && (
          <AbsoluteFill>
            <Studio t={t} warm />
            <div style={{ position: 'absolute', left: 40, right: 40, top: 180, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 84, lineHeight: 1.25, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)', transform: `scale(${lerp(1.8, 1, p(t, S.cta, 0.3, 'out4'))})` }}>اليونيفورم عندكم<br />بيتغيّر <span style={{ color: AMBER }}>كل قد إيه؟</span></div>
            <div style={{ position: 'absolute', left: 60, right: 60, top: 430, display: 'flex', flexDirection: 'column', gap: 20, direction: 'rtl' }}>
              {['كل سنة 👌', 'كل سنتين 😐', 'مبيتغيّرش أصلاً 😂'].map((x, i) => {
                const k = p(t, CTA + 0.3 + i * 0.15, 0.35, 'back');
                return <div key={x} style={{ padding: '22px 34px', borderRadius: 30, background: i === 2 ? AMBER : i === 1 ? TEAL : OK, color: i === 2 ? '#1a1206' : '#fff', border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 58, transform: `scale(${0.3 + 0.7 * k})`, boxShadow: '8px 10px 0 rgba(0,0,0,.35)' }}>{x}</div>;
              })}
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 960, display: 'flex', justifyContent: 'center', opacity: p(t, CTA + 0.9, 0.25) }}>
              <div style={{ padding: '14px 40px', borderRadius: 999, background: '#fff', border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 54, color: TXT, direction: 'rtl', transform: `translateY(${Math.sin(t * 6) * 6}px)` }}>قولنا في الكومنت 👇</div>
            </div>
            <Boss t={t} f={f} x={-40} y={1100} w={560} keys={[{ at: -1, L: 'rest', R: 'rest' }]} brow="neutral" smile={0.5} lookX={0.7} />
            <Emp t={t} f={f} x={520} y={1080} w={560} keys={[{ at: -1, L: 'rest', R: 'wave' }]} smile={1} lookX={-0.4} />
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 60, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, zIndex: 40, opacity: p(t, CTA + 1.2, 0.4) }}>
              <Img src={staticFile('ivra-logo-white.png')} style={{ height: 58 }} />
              <span style={{ fontFamily: font, fontWeight: 800, fontSize: 36, color: CREAM, letterSpacing: 1 }}>ivra.web.app</span>
            </div>
          </AbsoluteFill>
        )}
      </AbsoluteFill>

      {CUTS.filter((c) => !WHIPS.has(c)).map((c) => (
        <AbsoluteFill key={c} style={{ background: '#fff', opacity: Math.max(0, 1 - Math.abs(t - c) / 0.05) * 0.2, pointerEvents: 'none' }} />
      ))}
      <Vig s={0.45} />
      <div style={{ position: 'absolute', top: 80, right: 40, opacity: t < S.cta ? 1 : 0, zIndex: 50, padding: '8px 24px', borderRadius: 999, background: AMBER, color: '#1a1206', fontFamily: font, fontWeight: 900, fontSize: 34, border: `4px solid ${OUTL}`, direction: 'rtl' }}>فاصل خفيف 😄</div>
      {t < S.notif && !seg(18.65, S.phone) && <Captions t={t} top={t >= S.phone ? 1560 : 1540} />}
      <Grain f={f} o={0.1} />

      <Sequence from={Math.round(V * FUN2_FPS)}><Audio src={staticFile('fun2/voice.mp3')} /></Sequence>
      <Audio src={staticFile('music.mp3')} trimBefore={84 * FUN2_FPS} volume={(fr) => { const tt = fr / FUN2_FPS - V; const duck = tt > 12.2 && tt < 13.6 ? 0.15 : 1; return 0.12 * duck * Math.min(1, fr / 6) * (1 - Math.max(0, (tt - (END - 0.9)) / 0.8)); }} />
      {[
        ['shimmer.wav', -0.1, 0.4], ['hit.wav', 3.45, 0.4], ['whoosh.wav', S.gm - 0.1, 0.35], ['pop.wav', S.gm + 0.15, 0.3],
        ['papers.mp3', S.gag, 0.35], ['pop.wav', 8.3, 0.35], ['whoosh.wav', S.mutter - 0.05, 0.25], ['glitch.wav', S.heard, 0.45],
        ['pop.wav', 12.75, 0.35], ['boom.wav', S.boom, 0.5], ['hit.wav', S.cut + 0.35, 0.5], ['whoosh.wav', S.chase - 0.1, 0.4],
        ['whoosh.wav', 18.2, 0.3], ['whoosh.wav', 19.6, 0.3], ['whoosh.wav', S.phone - 0.1, 0.35], ['tick.wav', 23.5, 0.3], ['tick.wav', 23.8, 0.3], ['tick.wav', 24.1, 0.3],
        ['pop.wav', 24.45, 0.4], ['whoosh.wav', S.notif - 0.1, 0.35], ['ding.wav', S.notif + 0.2, 0.55], ['boom.wav', S.notif + 0.25, 0.3],
        ['shimmer.wav', 26.05, 0.3], ['whoosh.wav', S.cta - 0.1, 0.35], ['pop.wav', CTA + 0.3, 0.3], ['pop.wav', CTA + 0.45, 0.3], ['pop.wav', CTA + 0.6, 0.3],
      ].map(([n, at, v], i) => (
        <Sequence key={`${n}${at}${i}`} from={Math.max(0, Math.round(((at as number) + V) * FUN2_FPS))} durationInFrames={90}>
          <Audio src={staticFile(`sfx/${n}`)} volume={v as number} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
