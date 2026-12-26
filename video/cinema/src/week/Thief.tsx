import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, rnd, win } from '../lib';
import { font } from '../components';
import { Chip, Screen } from '../Sun1';
import { AMBER, CREAM, Grain, OUTL, RED, RestoBg, Studio, TEAL, TXT, mouthFromEnv } from '../series/kit';
import { SERIES_CAPTAIN, SERIES_GM, Toon, armsAt, blinkAt, type Arm } from '../Toon';
import { Captions, EndCard, FPS, Question, V, timing, type EpData } from './kit';
import RAW from '../data/thief.json';

/* «إنت حرامي!» — an invented story, acted: the manager throws the captain out over 600 pounds, then finds in his own
   pocket the note he wrote himself. The sound (thief_mix.py) was approved first and the picture is cut to it: hot red
   while he shouts, cold blue once he is alone, black when he understands, and warm only when IVRA comes in.
   Script: video/series/story-05-thief.md */

const T = timing(RAW);
const { D, A, W, Q, END } = T;
export const THIEF_DURATION = Math.ceil((V + END) * FPS);
const S = { beg: 1.84, worth: 4.80, door: 7.72, alone: 9.35, night: 14.75, pocket: W(5, 4) - 0.3, paper: 19.72, sign: 24.2, black: 25.25, call: 26.6, split: 33.75, hung: 37.5, loss: 39.2, turn: A(11) - 0.15, ivra: W(11, 9) - 0.15, seen: W(11, 13) - 0.15, end: A(12) - 0.15 };
const HAND = "'Amiri', serif";

/* ── acting: the two characters with tears and a phone ── */
export type Act = { t: number; f: number; who: 'M' | 'C'; x: number; y: number; w: number; brow?: 'neutral' | 'up' | 'concern' | 'angry'; smile?: number; lookX?: number; sweat?: number; tears?: number; phone?: boolean; arms?: { L: Arm; R: Arm }; keys?: { at: number; L: string; R: string }[]; tilt?: number; still?: boolean; hurt?: number; rage?: boolean; D?: EpData };
const EAR: Arm = { a1: 144, a2: 84, a3: -42, hand: 'fist' };
const Phone: React.FC = () => <g transform="translate(0 26)"><rect x={-27} y={-62} width={54} height={112} rx={12} fill="#0b0f14" stroke={OUTL} strokeWidth={5} /><rect x={-20} y={-52} width={40} height={88} rx={6} fill="#9fd8ff" opacity={0.85} /></g>;
export const Actor: React.FC<Act> = ({ t, f, who, x, y, w, brow = 'neutral', smile = 0, lookX = 0, sweat, tears = 0, phone, arms, keys, tilt = 0, still, hurt = 0, rage, D: data = D }) => {
  const m = mouthFromEnv(who === 'M' ? data.envM : data.envC, t, f);
  const a = arms ?? armsAt(t, keys ?? [{ at: -1, L: 'rest', R: 'rest' }]);
  const trem = hurt ? Math.sin(t * 38) * 1.6 * hurt : 0;
  const drop = (cx: number, d: number) => { const u = ((t * 0.75 + d) % 1); return <g key={`${cx}${d}`} transform={`translate(${cx + Math.sin(u * 4) * 3} ${lerp(272, 362, u)})`} opacity={tears * Math.min(1, u * 6) * (1 - Math.max(0, u - 0.8) * 5)}><path d="M0,-14 C8,-2 9,8 0,12 C-9,8 -8,-2 0,-14 Z" fill="#bfe9ff" stroke={OUTL} strokeWidth={3} /></g>; };
  return (
    <div style={{ position: 'absolute', left: x + trem, top: y, width: w }}>
      <Toon look={who === 'M' ? SERIES_GM : SERIES_CAPTAIN} w={w} face={{ mouth: m, blink: Math.max(blinkAt(t, who === 'M' ? 6 : 2), hurt * 0.28), brow, smile, lookX, sweat }} L={a.L} R={phone ? EAR : a.R} propR={phone ? <Phone /> : undefined} tilt={tilt + (still ? 0 : Math.sin(t * 1.2) * 0.8 + m * 1.2)} bob={still ? 0 : Math.sin(t * 1.7) * 2.5} />
      {rage && <svg viewBox="0 0 600 800" width={w} height={(w * 800) / 600} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
        <defs><radialGradient id="flush"><stop offset="0" stopColor="#ff2a1a" stopOpacity="0.42" /><stop offset="1" stopColor="#ff2a1a" stopOpacity="0" /></radialGradient></defs>
        <ellipse cx={300} cy={212} rx={92} ry={84} fill="url(#flush)" />
        {/* brows driven down into the glasses, creases, a vein, and a mouth wide open */}
        {[1, -1].map((d) => <g key={d} transform={`translate(300 0) scale(${d} 1)`}><path d="M-86,194 Q-50,200 -10,234 L-20,250 Q-54,228 -88,220 Z" fill={who === 'M' ? '#6f6b66' : '#1a0f0b'} stroke={OUTL} strokeWidth={5} strokeLinejoin="round" /><path d="M-8,196 Q-13,208 -8,222" fill="none" stroke="#8f5a3a" strokeWidth={5} strokeLinecap="round" /><path d="M-44,300 Q-62,318 -60,344" fill="none" stroke="#8f5a3a" strokeWidth={5} strokeLinecap="round" /></g>)}
        <path d="M352,160 l10,12 l-8,10 l12,12 M362,172 l14,-4" fill="none" stroke="#a8322a" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
        <g transform="translate(300 346)"><path d={`M-44,${-14 - 4 * m} Q0,${-24 - 4 * m} 44,${-14 - 4 * m} Q${52 + 4 * m},${14 + 24 * m} 0,${10 + 44 * m} Q${-52 - 4 * m},${14 + 24 * m} -44,${-14 - 4 * m} Z`} fill="#4a0d0d" stroke={OUTL} strokeWidth={6} strokeLinejoin="round" /><path d={`M-36,${-13 - 4 * m} Q0,${-21 - 4 * m} 36,${-13 - 4 * m} L31,${-3 - 2 * m} Q0,${-9 - 2 * m} -31,${-3 - 2 * m} Z`} fill="#fff" /><ellipse cx={0} cy={2 + 32 * m} rx={24} ry={3 + 8 * m} fill="#e0605a" /></g>
        {who === 'M' && <path d="M232,340 Q246,308 278,308 Q292,308 300,316 Q308,308 322,308 Q354,308 368,340 Q340,328 300,330 Q260,328 232,340 Z" fill="#6f6b66" stroke={OUTL} strokeWidth={5} strokeLinejoin="round" />}
      </svg>}
      {tears > 0 && <svg viewBox="0 0 600 800" width={w} height={(w * 800) / 600} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
        {[256, 344].map((cx) => <path key={cx} d={`M${cx - 15},266 Q${cx},279 ${cx + 15},266`} fill="none" stroke="#d6f1ff" strokeWidth={7} strokeLinecap="round" opacity={tears * 0.9} />)}
        {[256, 344].map((cx) => <path key={`s${cx}`} d={`M${cx},276 C${cx - 4},306 ${cx + 3},330 ${cx - 2},358`} fill="none" stroke="#d6f1ff" strokeWidth={6} strokeLinecap="round" opacity={tears * 0.55} />)}
        {drop(256, 0)}{drop(344, 0.45)}
      </svg>}
    </div>
  );
};

/* a hand-held camera: a push, a lean and a kick */
export const Shot: React.FC<{ t: number; a: number; b: number; s0: number; s1: number; x?: number; y?: number; r0?: number; r1?: number; kick?: number; kicks?: number; hand?: number; children: React.ReactNode }> = ({ t, a, b, s0, s1, x = 540, y = 960, r0 = 0, r1 = 0, kick, kicks = 1, hand = 1, children }) => {
  const k = p(t, a, b - a, 'sine'), q = kick != null && t >= kick ? Math.max(0, 1 - (t - kick) / 0.45) * 26 * kicks : 0;
  const hx = (Math.sin(t * 2.1) + Math.sin(t * 3.7 + 1)) * 3 * hand + Math.sin(t * 91) * q, hy = (Math.cos(t * 1.7) + Math.sin(t * 2.9)) * 3 * hand + Math.cos(t * 77) * q;
  return <AbsoluteFill style={{ overflow: 'hidden' }}><AbsoluteFill style={{ transform: `translate(${540 - x + hx}px, ${960 - y + hy}px) scale(${lerp(s0, s1, k)}) rotate(${lerp(r0, r1, k)}deg)`, transformOrigin: `${x}px ${y}px` }}>{children}</AbsoluteFill></AbsoluteFill>;
};
export const Tone: React.FC<{ c: string; o: number; m?: React.CSSProperties['mixBlendMode'] }> = ({ c, o, m }) => <AbsoluteFill style={{ background: c, opacity: o, mixBlendMode: m }} />;
export const Bars: React.FC<{ h: number }> = ({ h }) => <><div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: h, background: '#000', zIndex: 30 }} /><div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h, background: '#000', zIndex: 30 }} /></>;
export const Words: React.FC<{ t: number; at: number; top: number; size: number; color?: string; children: React.ReactNode; left?: number; right?: number; rot?: number }> = ({ t, at, top, size, color = '#fff', children, left = 0, right = 0, rot = 0 }) => t < at ? null : <div style={{ position: 'absolute', left, right, top, zIndex: 35, textAlign: 'center', direction: 'rtl', fontFamily: font, fontWeight: 900, fontSize: size, lineHeight: 1.1, color, textShadow: '0 12px 0 rgba(0,0,0,.65)', transform: `scale(${lerp(2.1, 1, p(t, at, 0.2, 'out4'))}) rotate(${rot}deg)` }}>{children}</div>;

export const Clock: React.FC<{ t: number; x: number; y: number; r: number }> = ({ t, x, y, r }) => { const s = Math.floor(t - 0.4) + p(t - 0.4 - Math.floor(t - 0.4), 0, 0.12, 'back'); return <g transform={`translate(${x} ${y})`}><circle r={r} fill="#f4eee8" stroke={OUTL} strokeWidth={9} />{Array.from({ length: 12 }).map((_, i) => <path key={i} d={`M0,${-r + 12} V${-r + 26}`} stroke={OUTL} strokeWidth={6} transform={`rotate(${i * 30})`} />)}<path d={`M0,8 V${-r * 0.5}`} stroke={OUTL} strokeWidth={10} strokeLinecap="round" transform="rotate(352)" /><path d={`M0,8 V${-r * 0.72}`} stroke={OUTL} strokeWidth={7} strokeLinecap="round" transform="rotate(285)" /><path d={`M0,14 V${-r * 0.78}`} stroke={RED} strokeWidth={4} transform={`rotate(${s * 6})`} /><circle r={8} fill={RED} /></g>; };
export const Badge: React.FC<{ x: number; y: number; s: number; r: number }> = ({ x, y, s, r }) => <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><rect x={-88} y={-44} width={184} height={96} rx={14} fill="#000" opacity={0.35} /><rect x={-92} y={-50} width={184} height={96} rx={14} fill="#f4eee8" stroke={OUTL} strokeWidth={6} /><rect x={-92} y={-50} width={22} height={96} rx={8} fill={TEAL} stroke={OUTL} strokeWidth={5} /><text x={12} y={0} textAnchor="middle" fontFamily={font} fontWeight={900} fontSize={42} fill={TXT}>محمد</text><text x={12} y={34} textAnchor="middle" fontFamily={font} fontWeight={800} fontSize={27} fill={TEAL}>كابتن</text></g>;
export const Counter: React.FC<{ top: number }> = ({ top }) => <svg width={1080} height={1920 - top} style={{ position: 'absolute', left: 0, top }}><path d={`M-20,0 H1100 V${1920 - top} H-20 Z`} fill="#4a2a18" stroke={OUTL} strokeWidth={10} /><path d="M-20,46 H1100" stroke="#6b3e24" strokeWidth={10} />{[150, 330, 560].map((y) => <path key={y} d={`M-20,${y} q300,18 560,0 t560,0`} stroke="#3a2012" strokeWidth={6} fill="none" />)}</svg>;

/* ── the note in his handwriting ── */
const Note: React.FC<{ t: number; circle?: number }> = ({ t, circle }) => {
  const ink = '#1d2f6f', at = (k: number) => p(t, W(6, k) - 0.12, 0.2);
  return (
    <svg viewBox="0 0 800 760" width="100%" height="100%" style={{ overflow: 'visible' }}>
      <path d="M14,22 L786,4 L796,742 L4,756 Z" fill="#000" opacity={0.35} transform="translate(16 22)" /><path d="M14,22 L786,4 L796,742 L4,756 Z" fill="#fdf6e3" stroke={OUTL} strokeWidth={9} strokeLinejoin="round" />
      <path d="M10,268 L790,258 M8,512 L792,504 M402,12 L398,750" stroke="#dccfae" strokeWidth={7} /><path d="M10,274 L790,264 M8,518 L792,510" stroke="#fff" strokeWidth={4} />
      <g fontFamily={HAND} fontWeight={700} fill={ink} textAnchor="middle" style={{ direction: 'rtl' }}>
        <text x={400} y={205} fontSize={150} opacity={at(1)}>سلفة</text><text x={400} y={432} fontSize={176} opacity={at(2)}>600 جنيه</text><text x={540} y={632} fontSize={120} opacity={at(4)}>لـ كريم</text>
        <g transform="translate(196 652) rotate(-7)"><text fontSize={70} opacity={at(0)}>المدير</text><path d="M-104,22 C-50,2 -20,40 30,14 S 96,26 112,2" fill="none" stroke={ink} strokeWidth={7} strokeLinecap="round" opacity={at(0)} /></g>
      </g>
      {circle != null && t >= circle && <ellipse cx={196} cy={636} rx={170} ry={92} fill="none" stroke={RED} strokeWidth={14} strokeLinecap="round" transform="rotate(-8 196 636)" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p(t, circle, 0.35, 'inOut')} />}
    </svg>
  );
};

/* ── the hand goes into the pocket ── */
const Pocket: React.FC<{ t: number }> = ({ t }) => {
  const k = p(t, W(5, 5) - 0.25, 0.6, 'inOut'), out = p(t, 19.45, 0.35, 'in'), y = lerp(-520, 60, k) - 60 * out;
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
      <rect x={-400} y={-300} width={1900} height={2500} fill="#1f2a44" /><path d="M-400,0 H330 L250,1920 H-400 Z" fill="#141c30" /><path d="M330,0 L250,1920" stroke={OUTL} strokeWidth={12} /><path d="M360,0 L280,1920" stroke="#33426a" strokeWidth={6} />
      {[420, 1000, 1580].map((yy) => <g key={yy}><circle cx={215} cy={yy} r={42} fill="#0c0d10" stroke={OUTL} strokeWidth={9} /><circle cx={204} cy={yy - 10} r={9} fill="#3a4157" /></g>)}
      {[[760, 200, 940, 700], [900, 1500, 700, 1900]].map(([a, b, c, d], i) => <path key={i} d={`M${a},${b} Q${a + 60},${(b + d) / 2} ${c},${d}`} stroke="#141c30" strokeWidth={14} fill="none" />)}
      {/* the inside of the pocket, the hand, then the welt in front of it */}
      <path d="M450,960 L960,930 L962,1010 L452,1040 Z" fill="#0a0f1c" />
      <g transform={`translate(700 ${930 + y}) rotate(4)`}>
        <rect x={-150} y={-900} width={300} height={560} rx={40} fill="#1f2a44" stroke={OUTL} strokeWidth={12} /><rect x={-138} y={-372} width={276} height={70} rx={18} fill="#fff" stroke={OUTL} strokeWidth={10} />
        <path d="M-118,-306 H118 L128,-60 Q128,10 90,20 L-90,20 Q-132,10 -128,-60 Z" fill="#d9a47d" stroke={OUTL} strokeWidth={11} strokeLinejoin="round" />
        {[-84, -28, 28, 84].map((x, i) => <rect key={x} x={x - 27} y={-20} width={54} height={i === 0 || i === 3 ? 130 : 160} rx={27} fill="#d9a47d" stroke={OUTL} strokeWidth={10} />)}
      </g>
      <path d="M440,1000 L970,968 L1010,1700 Q720,1800 470,1720 Z" fill="#1f2a44" /><path d="M440,1000 L970,968 L974,1070 L444,1102 Z" fill="#26335a" stroke={OUTL} strokeWidth={11} strokeLinejoin="round" /><path d="M452,1110 Q440,1500 480,1716 M968,1078 Q1000,1400 1002,1690" stroke="#141c30" strokeWidth={10} fill="none" strokeDasharray="26 18" />
    </svg>
  );
};

/* ── the door ── */
const Door: React.FC<{ t: number }> = ({ t }) => {
  const shut = p(t, 7.86, 0.3, 'in'), open = 1 - shut;
  return (
    <AbsoluteFill style={{ background: '#081416' }}>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <rect width={1080} height={1920} fill="#0d2a2a" /><path d="M0,1500 H1080 V1920 H0 Z" fill="#2a1a12" stroke={OUTL} strokeWidth={9} /><path d={`M250,1500 L830,1500 L${830 + 200},1920 L50,1920 Z`} fill="#ffd58a" opacity={0.28 * open} />
        <rect x={236} y={330} width={608} height={1180} fill="#ffd58a" /><rect x={236} y={330} width={608} height={1180} fill="#ff9d4a" opacity={0.35} />
      </svg>
      <div style={{ position: 'absolute', left: 330, top: 610, width: 420, height: 880, filter: 'brightness(0)', opacity: 0.92, transform: `scale(${lerp(1, 0.9, p(t, S.door, 0.5, 'lin'))})`, transformOrigin: '50% 100%' }}><div style={{ position: 'absolute', left: 92, top: 540, width: 106, height: 345, background: '#000' }} /><div style={{ position: 'absolute', left: 222, top: 540, width: 106, height: 345, background: '#000' }} /><Toon look={SERIES_CAPTAIN} w={420} face={{ mouth: 0, blink: 0, brow: 'concern' }} L={{ a1: 5, a2: 4, a3: 0, hand: 'fist' }} R={{ a1: 5, a2: 4, a3: 0, hand: 'fist' }} tilt={5} /></div>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <rect x={0} y={1510} width={1080} height={410} fill="none" />
        <g transform={`translate(236 0) scale(${lerp(0.12, 1, shut)} 1)`}><rect x={0} y={330} width={608} height={1180} fill="#5b3420" stroke={OUTL} strokeWidth={12} /><rect x={64} y={410} width={480} height={430} rx={12} fill="#6e4128" stroke={OUTL} strokeWidth={9} /><rect x={64} y={920} width={480} height={500} rx={12} fill="#6e4128" stroke={OUTL} strokeWidth={9} /><circle cx={540} cy={885} r={26} fill={AMBER} stroke={OUTL} strokeWidth={8} /></g>
        <path d="M200,1510 V294 H880 V1510" fill="none" stroke={OUTL} strokeWidth={52} /><path d="M200,1510 V294 H880 V1510" fill="none" stroke="#7a4a2c" strokeWidth={32} />
      </svg>
      <Tone c="#000" o={0.62 * shut + 0.38 * p(t, 8.7, 0.6)} />
      {t > 8.12 && t < 8.7 && Array.from({ length: 16 }).map((_, i) => { const u = (t - 8.12) / 0.58; return <div key={i} style={{ position: 'absolute', left: 200 + rnd(i) * 680, top: 1500 - rnd(i * 3) * 60 - u * 120 * rnd(i * 5), width: 34 + rnd(i * 7) * 60, height: 34 + rnd(i * 7) * 60, borderRadius: 99, background: '#cbb79a', opacity: (1 - u) * 0.4 }} />; })}
    </AbsoluteFill>
  );
};

export const Thief: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  const ringing = seg(26.7, 27.95);
  const calm = (x: number) => 0.55 * (1 - p(t, x, 0.5));
  const capTop = seg(S.paper, S.black) ? 1640 : seg(S.split, S.loss) ? 1650 : seg(S.ivra, S.end) ? 1500 : 1600;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1 · the shout */}
      {t < S.beg && (
        <Shot t={t} a={-V} b={S.beg} s0={1.9} s1={2.25} x={540} y={720} r0={-4} r1={-7} kick={W(1, 2) - 0.02} kicks={1.6} hand={2}>
          <RestoBg t={t} mood={1} /><Tone c="#7a0010" o={0.5} />
          <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>{Array.from({ length: 34 }).map((_, i) => { const a = (i / 34) * Math.PI * 2 + Math.floor(t * 14) * 0.31, r = 330 + rnd(i + Math.floor(t * 14)) * 90; return <path key={i} d={`M${540 + Math.cos(a) * r},${830 + Math.sin(a) * r} L${540 + Math.cos(a - 0.03) * 1500},${830 + Math.sin(a - 0.03) * 1500} L${540 + Math.cos(a + 0.03) * 1500},${830 + Math.sin(a + 0.03) * 1500} Z`} fill="#ff3b2f" opacity={0.35} />; })}</svg>
          <Actor t={t} f={f} who="M" x={60} y={510} w={960} brow="angry" smile={-0.5} lookX={0} rage still keys={[{ at: -1, L: 'rest', R: 'point' }]} />
        </Shot>
      )}
      {t < W(1, 2) - 0.02 && <Words t={t} at={-V} top={215} size={210}>اطلع بره!</Words>}
      {seg(W(1, 2) - 0.02, S.beg) && <Words t={t} at={W(1, 2) - 0.02} top={150} size={230} color="#ff4136" rot={-3}>إنت<div style={{ height: 34 }} />حرامي!</Words>}
      {/* 2 · he begs */}
      {seg(S.beg, S.worth) && (
        <Shot t={t} a={S.beg} b={S.worth} s0={1.62} s1={1.86} x={540} y={800} r0={2} r1={0} hand={1.6}>
          <RestoBg t={t} mood={0.8} /><Tone c="#1a0006" o={0.45} />
          <Actor t={t} f={f} who="C" x={60} y={540} w={960} brow="concern" smile={-0.6} lookX={0.25} tears={p(t, S.beg, 0.5)} hurt={0.8} keys={[{ at: -1, L: 'shrug', R: 'shrug' }]} />
        </Shot>
      )}
      {/* 3 · five years against six hundred pounds */}
      {seg(S.worth, S.door) && (
        <Shot t={t} a={S.worth} b={S.door} s0={1.12} s1={1.24} x={540} y={1100} kick={W(3, 4)} kicks={1}>
          <RestoBg t={t} mood={0.6} /><Tone c="#0a0306" o={0.6} />
          <Actor t={t} f={f} who="C" x={150} y={780} w={780} brow="concern" smile={-0.6} lookX={0} tears={1} hurt={1} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: W(3, 0), L: 'rest', R: 'talk' }]} />
        </Shot>
      )}
      {seg(W(3, 2) - 0.1, S.door) && <Words t={t} at={W(3, 2) - 0.1} top={215} size={150} color={CREAM}>خمس سنين</Words>}
      {seg(W(3, 4) - 0.05, S.door) && <Words t={t} at={W(3, 4) - 0.05} top={400} size={190} color="#ff4136">600 جنيه؟!</Words>}
      {/* 4 · the door */}
      {seg(S.door, S.alone) && <Shot t={t} a={S.door} b={S.alone} s0={1.04} s1={1.1} kick={8.15} kicks={2.2}><Door t={t} /></Shot>}
      {/* 5 · alone with the clock */}
      {seg(S.alone, S.night) && (t < W(4, 4) - 0.15 ? (
        <Shot t={t} a={S.alone} b={W(4, 4)} s0={1} s1={1.1} y={1100}>
          <RestoBg t={t * 0.4} mood={0} /><Tone c="#04142c" o={0.62} /><Tone c="#2f63b8" o={0.35} m="multiply" />
          <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}><Clock t={t} x={760} y={560} r={112} /></svg>
          <Actor t={t} f={f} who="M" x={230} y={840} w={560} brow="concern" smile={-0.45} lookX={-0.5} tilt={4} hurt={0.4} />
          <Counter top={1450} /><svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}><Badge x={810} y={1590} s={1.05} r={-8} /></svg><Tone c="#04142c" o={0.25} />
        </Shot>
      ) : (
        <Shot t={t} a={W(4, 4) - 0.15} b={S.night} s0={1.0} s1={1.18} y={1000}>
          <AbsoluteFill style={{ background: 'radial-gradient(60% 40% at 50% 50%, #5c3520, #2a170d 70%, #120904)' }} />
          <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>{[500, 760, 1240, 1480].map((y) => <path key={y} d={`M-20,${y} q300,26 560,0 t560,0`} stroke="#3a2012" strokeWidth={10} fill="none" />)}<Badge x={540} y={990} s={3.7} r={-7} /></svg>
          <Tone c="#0a2350" o={0.35} m="multiply" /><Tone c="#04142c" o={0.25} />
        </Shot>
      ))}
      {/* 6 · closing up */}
      {seg(S.night, S.pocket) && (
        <Shot t={t} a={S.night} b={S.pocket} s0={1.22} s1={1.36} y={900}>
          <RestoBg t={t} mood={0} /><Tone c="#04142c" o={0.45 + 0.15 * (t > W(5, 1) ? 1 : 0) + 0.12 * (t > W(5, 2) + 0.25 ? 1 : 0) + 0.12 * (t > W(5, 3) + 0.4 ? 1 : 0)} /><Tone c="#2f63b8" o={0.3} m="multiply" />
          <Actor t={t} f={f} who="M" x={120} y={620} w={840} brow="concern" smile={-0.4} lookX={lerp(0.5, -0.2, p(t, S.night, 2))} hurt={0.6} />
        </Shot>
      )}
      {seg(S.pocket, S.paper) && <Shot t={t} a={S.pocket} b={S.paper} s0={1.05} s1={1.2} x={590} y={990}><Pocket t={t} /><Tone c="#06183a" o={0.38} /></Shot>}
      {/* 7 · the paper */}
      {seg(S.paper, S.sign) && (
        <AbsoluteFill style={{ background: '#050d1c' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 120, height: 470, overflow: 'hidden', borderTop: `10px solid ${OUTL}`, borderBottom: `10px solid ${OUTL}` }}><div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(#0e2347, #081630)' }} /><Actor t={t} f={f} who="M" x={-300} y={-560} w={1680} brow={t > W(6, 2) ? 'up' : 'concern'} smile={-0.4} lookX={0.05} tears={p(t, W(6, 3), 0.6)} hurt={1} still /><Tone c="#0a2350" o={0.3} m="multiply" /></div>
          <div style={{ position: 'absolute', left: 110 + Math.sin(t * 34) * 3.2, top: 680 + Math.cos(t * 29) * 2.6, width: 860, height: 860, transform: `perspective(1600px) rotateX(${(1 - p(t, S.paper + 0.1, 0.55, 'back')) * 78}deg) rotate(${-2 + Math.sin(t * 31) * 0.4}deg) scale(${lerp(0.86, 1.04, p(t, S.paper, 4.4, 'sine'))})` }}><Note t={t} /></div>
        </AbsoluteFill>
      )}
      {seg(S.sign, S.black) && <Shot t={t} a={S.sign} b={S.black} s0={2.5} s1={2.8} x={320} y={1320} hand={0.6}><AbsoluteFill style={{ background: '#050d1c' }} /><div style={{ position: 'absolute', left: 110 + Math.sin(t * 34) * 2, top: 680, width: 860, height: 860 }}><Note t={t} circle={S.sign + 0.2} /></div></Shot>}
      {/* 8 · the call */}
      {seg(S.call, S.split) && (
        <Shot t={t} a={S.call} b={S.split} s0={1.3} s1={1.5} y={820} hand={1.4}>
          <RestoBg t={t * 0.4} mood={0} /><Tone c="#04142c" o={0.72} /><Tone c="#2f63b8" o={0.3} m="multiply" />
          <AbsoluteFill style={{ background: 'radial-gradient(34% 22% at 70% 50%, rgba(140,205,255,.35), transparent)' }} />
          <Actor t={t} f={f} who="M" x={60} y={540} w={960} phone brow="concern" smile={-0.5} lookX={0.3} tears={p(t, W(8, 2) - 0.3, 0.6)} hurt={0.9} />
        </Shot>
      )}
      {ringing && <div style={{ position: 'absolute', left: 0, right: 0, top: 220, display: 'flex', justifyContent: 'center', zIndex: 34 }}><div style={{ padding: '18px 46px', borderRadius: 999, background: 'rgba(5,14,26,.9)', border: `6px solid #9fd8ff`, color: '#fff', fontFamily: font, fontWeight: 900, fontSize: 62, direction: 'rtl', transform: `rotate(${Math.sin(t * 60) * 1.4}deg)` }}>بيرن على محمد…</div></div>}
      {seg(S.split, S.loss) && (
        <AbsoluteFill>
          <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 952, overflow: 'hidden', background: '#1a0f08' }}>
            <div style={{ position: 'absolute', left: 0, top: -240, width: 1080, height: 1920, filter: t > S.hung ? 'grayscale(1) brightness(.25)' : undefined }}><RestoBg t={t} mood={0} /><Tone c="#ff9a3c" o={0.28} m="overlay" /><Actor t={t} f={f} who="C" x={130} y={470} w={820} phone brow="neutral" smile={-0.15} lookX={-0.35} still /></div>
            {t > S.hung && <div style={{ position: 'absolute', left: 0, right: 0, top: 400, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 92, color: '#fff', direction: 'rtl', opacity: p(t, S.hung, 0.15) }}>المكالمة انتهت</div>}
          </div>
          <div style={{ position: 'absolute', left: 0, top: 968, width: 1080, height: 952, overflow: 'hidden', background: '#04101f' }}><div style={{ position: 'absolute', left: 0, top: -260, width: 1080, height: 1920 }}><RestoBg t={0} mood={0} /><Tone c="#04142c" o={0.74} /><Tone c="#2f63b8" o={0.3} m="multiply" /><Actor t={t} f={f} who="M" x={130} y={470} w={820} phone brow="concern" smile={-0.6} lookX={0.2} tears={1} hurt={0.8 + 0.4 * p(t, S.hung, 0.4)} still /></div></div>
          <div style={{ position: 'absolute', left: 0, top: 948, width: 1080, height: 24, background: '#fff' }} />
          <div style={{ position: 'absolute', right: 40, top: 60, zIndex: 20, padding: '8px 28px', borderRadius: 999, background: 'rgba(20,10,4,.8)', border: `4px solid ${AMBER}`, color: AMBER, fontFamily: font, fontWeight: 900, fontSize: 40, direction: 'rtl', opacity: win(t, S.split + 0.1, S.hung, 0.2, 0.1) }}>مطعم تاني</div>
        </AbsoluteFill>
      )}
      {/* 9 · what it cost */}
      {seg(S.loss, S.turn) && (
        <Shot t={t} a={S.loss} b={S.turn} s0={1.0} s1={1.12} y={1050}>
          <RestoBg t={t * 0.4} mood={0} /><Tone c="#04142c" o={0.58} /><Tone c="#2f63b8" o={0.3} m="multiply" />
          <div style={{ opacity: 0.75 * (1 - p(t, W(10, 2), 1.6, 'lin')) }}><Actor t={t} f={f} who="C" x={500} y={740} w={600} brow="neutral" smile={0.5} lookX={-0.6} still /></div>
          <Actor t={t} f={f} who="M" x={-40} y={740} w={640} brow="concern" smile={-0.55} lookX={0.75} hurt={0.5} />
          <Counter top={1420} />
          <div style={{ position: 'absolute', left: 640, top: 1470, width: 250, height: 236, transform: 'perspective(900px) rotateX(48deg) rotate(7deg)', opacity: p(t, W(10, 4) - 0.1, 0.4) }}><Note t={t} /></div>
          <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}><Badge x={300} y={1580} s={1} r={-10} /></svg><Tone c="#04142c" o={0.18} />
        </Shot>
      )}
      {/* 10 · from that day on */}
      {seg(S.turn, S.ivra) && (() => {
        const tear = p(t, W(11, 2) - 0.1, 0.45, 'in');
        return <AbsoluteFill><Studio t={t} warm /><Tone c="#04142c" o={0.5 * (1 - p(t, S.turn, 1.2))} />
          {[0, 1].map((i) => <div key={i} style={{ position: 'absolute', left: 190, top: 480, width: 700, height: 700, clipPath: i ? 'polygon(52% 0, 100% 0, 100% 100%, 46% 100%, 54% 66%, 45% 34%)' : 'polygon(0 0, 52% 0, 45% 34%, 54% 66%, 46% 100%, 0 100%)', transform: `translate(${(i ? 1 : -1) * tear * 460}px, ${tear * tear * 900}px) rotate(${(i ? 1 : -1) * tear * 38}deg)` }}><Note t={t} /></div>)}
          {t >= W(11, 2) - 0.1 && <Words t={t} at={W(11, 2) - 0.1} top={250} size={150} color="#ff6b5f">مفيش ورق</Words>}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 690, display: 'flex', justifyContent: 'center', transform: `scale(${p(t, W(11, 5), 0.5, 'back')})` }}><Img src={staticFile('ivra-logo-white.png')} style={{ height: 210 }} /></div>
        </AbsoluteFill>;
      })()}
      {seg(S.ivra, S.end) && (
        <AbsoluteFill>
          <Studio t={t} warm />
          {t < S.seen ? (
            <>
              <Screen t={t} src="thief/bell.png" iw={914} ih={430} fw={960} fh={452} top={470} enter={S.ivra} keys={[{ at: 0, x: 457, y: 215, s: 1 }]} boxes={[{ at: W(11, 10) - 0.05, until: W(11, 11) - 0.05, x: 196, y: 288, w: 180, h: 58, color: AMBER }, { at: W(11, 11) - 0.05, until: W(11, 12) - 0.05, x: 722, y: 288, w: 162, h: 58, color: AMBER }, { at: W(11, 12) - 0.05, until: 99, x: 610, y: 354, w: 274, h: 58, color: AMBER }]} />
              {(['مين', 'كام', 'إمتى'] as const).map((x, i) => t >= W(11, 10 + i) - 0.05 && <div key={x} style={{ position: 'absolute', right: 70 + i * 325, top: 1080, width: 290, textAlign: 'center', padding: '20px 0', borderRadius: 34, background: AMBER, border: `7px solid ${OUTL}`, color: '#1a1206', fontFamily: font, fontWeight: 900, fontSize: 86, boxShadow: '10px 12px 0 rgba(0,0,0,.35)', transform: `scale(${p(t, W(11, 10 + i) - 0.05, 0.3, 'back')}) rotate(${(i - 1) * 2}deg)` }}>{x}</div>)}
            </>
          ) : <Screen t={t} src="thief/pay.png" iw={1036} ih={341} fw={960} fh={316} top={560} enter={S.seen} keys={[{ at: 0, x: 518, y: 170, s: 1 }]} boxes={[{ at: W(11, 14), until: 99, x: 20, y: 14, w: 996, h: 140, color: AMBER }]} />}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 260, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 80, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)' }}>{t < S.seen ? <>كل سلفة <span style={{ color: AMBER }}>متسجّلة</span></> : <>والموظف <span style={{ color: AMBER }}>شايف بنفسه</span></>}</div>
          <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />
        </AbsoluteFill>
      )}
      {seg(S.end, Q) && <EndCard D={D} t={t} f={f} at={S.end} w0={W(12, 0)} w4={W(12, 4)} />}
      {t >= Q && <Question D={D} t={t} f={f} at={Q} q1="السلف عندك" q2="متسجّلة فين؟" opts={['ورقة في جيبي', 'دفتر', 'في دماغي']} />}

      {/* cuts: a white blink while it is hot, nothing once it is cold */}
      {[S.beg, S.worth].map((c) => <Tone key={c} c="#fff" o={Math.max(0, 1 - Math.abs(t - c) / 0.06) * 0.5} />)}
      {seg(8.1, 8.3) && <Tone c="#fff" o={Math.max(0, 1 - Math.abs(t - 8.17) / 0.07) * 0.6} />}
      {seg(S.sign, S.black) && <Tone c="#000" o={p(t, S.black - 0.12, 0.12)} />}
      {seg(S.alone, S.alone + 0.6) && <Tone c="#000" o={calm(S.alone) * 1.8} />}{seg(S.call, S.call + 0.5) && <Tone c="#000" o={calm(S.call) * 1.8} />}{seg(S.loss, S.loss + 0.5) && <Tone c="#000" o={calm(S.loss) * 1.8} />}
      {t < S.turn && !seg(S.split, S.loss) && <Bars h={seg(S.alone, S.black) || seg(S.call, S.turn) ? 96 : 0} />}
      <AbsoluteFill style={{ boxShadow: `inset 0 0 ${t < S.turn ? 340 : 200}px rgba(0,0,0,${t < S.turn ? 0.85 : 0.45})`, pointerEvents: 'none', zIndex: 28 }} />
      {t >= S.beg && t < S.end && !seg(S.black, S.call) && <Captions D={D} t={t} top={capTop} />}
      <Grain f={f} o={0.08} />
      <Sequence from={Math.round(V * FPS)}><Audio src={staticFile('thief/mix.mp3')} /></Sequence>
      {([['whoosh.wav', S.turn, 0.12], ['papers.mp3', W(11, 2) - 0.1, 0.25], ['shimmer.wav', W(11, 5), 0.25], ['whoosh.wav', S.ivra - 0.1, 0.2], ['pop.wav', W(11, 10) - 0.05, 0.3], ['pop.wav', W(11, 11) - 0.05, 0.3], ['pop.wav', W(11, 12) - 0.05, 0.3], ['ding.wav', W(11, 14), 0.3], ['hit.wav', S.end, 0.3], ['whoosh.wav', Q - 0.1, 0.3], ['pop.wav', Q + 0.3, 0.25], ['pop.wav', Q + 0.45, 0.25], ['pop.wav', Q + 0.6, 0.25]] as [string, number, number][]).map(([n, at, v], i) => <Sequence key={i} from={Math.round((at + V) * FPS)} durationInFrames={45}><Audio src={staticFile(`sfx/${n}`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
