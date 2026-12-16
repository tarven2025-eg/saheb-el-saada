import React from 'react';
import { AbsoluteFill } from 'remotion';
import { p, win } from '../lib';
import { font } from '../components';

/* Shared building blocks of the IVRA story series (episodes in src/Ep*.tsx). Everything is drawn in code. */

export const TEAL = '#00524F';
export const TEAL2 = '#0b7a74';
export const AMBER = '#F5A623';
export const RED = '#ff4b3e';
export const CREAM = '#f4eee8';
export const TXT = '#14302e';
export const MUTED = '#6b7d7a';
export const OK = '#1d8a55';
export const OUTL = '#120c0a';

export type W = { text: string; start: number; end: number };

/* chunks of ≤4 words, broken after punctuation */
export type Chunk = { words: W[]; a: number; b: number };
export const makeChunks = (WORDS: W[]): Chunk[] => {
  const out: { words: W[]; a: number; b: number }[] = [];
  let cur: W[] = [];
  WORDS.forEach((w, i) => {
    cur.push(w);
    const next = WORDS[i + 1];
    const brk = /[….،؟!:]$/.test(w.text) || cur.length >= 4 || !next || next.start - w.end > 0.35;
    if (brk) {
      out.push({ words: cur, a: cur[0].start, b: next ? next.start : w.end + 0.6 });
      cur = [];
    }
  });
  return out;
};

/* ── shared bits ── */
export const Grain: React.FC<{ f: number; o?: number }> = ({ f, o = 0.16 }) => (
  <AbsoluteFill style={{ opacity: o, mixBlendMode: 'overlay', pointerEvents: 'none' }}>
    <svg width="100%" height="100%">
      <filter id={`g${f % 3}`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={f % 7} />
      </filter>
      <rect width="100%" height="100%" filter={`url(#g${f % 3})`} />
    </svg>
  </AbsoluteFill>
);
export const Halftone: React.FC<{ o?: number; c?: string }> = ({ o = 0.1, c = '#000' }) => (
  <AbsoluteFill style={{ opacity: o, backgroundImage: `radial-gradient(${c} 1.6px, transparent 1.8px)`, backgroundSize: '11px 11px', pointerEvents: 'none' }} />
);
export const Vig: React.FC<{ s?: number; c?: string }> = ({ s = 0.75, c = '0,0,0' }) => (
  <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, transparent 45%, rgba(${c},${s}) 100%)`, pointerEvents: 'none' }} />
);

export const Bubble: React.FC<{ t: number; at: number; until: number; x: number; y: number; w: number; text: string; tail: 'left' | 'right' | 'down'; tone?: 'white' | 'red' | 'ok'; size?: number }> = ({ t, at, until, x, y, w, text, tail, tone = 'white', size = 50 }) => {
  const k = p(t, at, 0.42, 'back');
  const o = win(t, at, until, 0.12, 0.2);
  if (o <= 0) return null;
  const bg = tone === 'red' ? '#fff1ef' : tone === 'ok' ? '#effaf3' : '#fff';
  const tx = tail === 'left' ? w * 0.22 : tail === 'right' ? w * 0.78 : w * 0.5;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, opacity: o, transform: `scale(${0.4 + 0.6 * k})`, transformOrigin: `${tx}px 100%`, zIndex: 20 }}>
      <div style={{ position: 'relative', background: bg, border: `6px solid ${OUTL}`, borderRadius: 46, padding: '26px 34px', fontFamily: font, fontWeight: 900, fontSize: size, color: TXT, lineHeight: 1.3, textAlign: 'center', direction: 'rtl', boxShadow: '10px 12px 0 rgba(0,0,0,.35)' }}>
        {text}
        <svg width="70" height="60" style={{ position: 'absolute', bottom: -52, left: tx - 35 }}>
          <path d={tail === 'left' ? 'M14,0 L4,56 L50,0' : tail === 'right' ? 'M20,0 L66,56 L56,0' : 'M16,0 L35,56 L54,0'} fill={bg} stroke={OUTL} strokeWidth={6} strokeLinejoin="round" />
          <rect x={8} y={-8} width={54} height={10} fill={bg} />
        </svg>
      </div>
    </div>
  );
};

export const Stamp: React.FC<{ t: number; at: number; until: number; text: string; color: string; top: number; rot?: number; size?: number }> = ({ t, at, until, text, color, top, rot = -6, size = 96 }) => {
  const o = win(t, at, until, 0.08, 0.25);
  if (o <= 0) return null;
  const k = p(t, at, 0.35, 'back');
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center', opacity: o, zIndex: 30 }}>
      <div style={{ transform: `rotate(${rot}deg) scale(${2.2 - 1.2 * k})`, padding: '14px 46px', border: `9px solid ${color}`, borderRadius: 24, color, fontFamily: font, fontWeight: 900, fontSize: size, background: 'rgba(10,10,10,.55)', textShadow: '0 4px 0 rgba(0,0,0,.4)' }}>{text}</div>
    </div>
  );
};

/* ── restaurant set (1080×1920, drawn in code) ── */
export const Lamp: React.FC<{ x: number; len: number; t: number; i: number }> = ({ x, len, t, i }) => {
  const sway = Math.sin(t * 0.9 + i) * 1.4;
  return (
    <g transform={`rotate(${sway} ${x} 0)`}>
      <line x1={x} y1={0} x2={x} y2={len} stroke="#0a0a0a" strokeWidth={4} />
      <path d={`M${x - 70},${len + 70} L${x - 380},1300 L${x + 380},1300 L${x + 70},${len + 70} Z`} fill="url(#cone)" opacity={0.5} />
      <path d={`M${x - 70},${len + 70} Q${x},${len - 30} ${x + 70},${len + 70} Z`} fill="#1b1b1b" stroke={OUTL} strokeWidth={5} />
      <ellipse cx={x} cy={len + 70} rx={70} ry={12} fill="#ffd27a" />
      <circle cx={x} cy={len + 74} r={60} fill="url(#bulb)" />
    </g>
  );
};

export const RestoBg: React.FC<{ t: number; mood?: number }> = ({ t, mood = 0 }) => (
  <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
    <defs>
      <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0d3b38" />
        <stop offset="1" stopColor="#06201e" />
      </linearGradient>
      <radialGradient id="bulb">
        <stop offset="0" stopColor="#ffe3a3" stopOpacity="0.95" />
        <stop offset="1" stopColor="#ffb340" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffcf7a" stopOpacity="0.55" />
        <stop offset="1" stopColor="#ffcf7a" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="win" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0a1430" />
        <stop offset="1" stopColor="#1d1840" />
      </linearGradient>
    </defs>
    <rect width={1080} height={1920} fill="url(#wall)" />
    {/* vertical wall panels */}
    {Array.from({ length: 9 }).map((_, i) => (
      <rect key={i} x={i * 124 - 10} y={0} width={4} height={1300} fill="#082a28" />
    ))}
    {/* arched window with city lights */}
    <path d="M60,1120 L60,520 Q60,330 250,330 Q440,330 440,520 L440,1120 Z" fill="url(#win)" stroke={OUTL} strokeWidth={10} />
    {Array.from({ length: 26 }).map((_, i) => {
      const x = 90 + ((i * 97) % 330);
      const y = 560 + ((i * 173) % 520);
      const r = 6 + ((i * 7) % 14);
      const c = i % 3 === 0 ? '#ff6fa0' : i % 3 === 1 ? AMBER : '#5fd3c8';
      return <circle key={i} cx={x} cy={y} r={r} fill={c} opacity={0.18 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2 + i))} />;
    })}
    <path d="M250,330 L250,1120 M60,760 L440,760" stroke={OUTL} strokeWidth={8} />
    {/* neon sign: plate, fork & knife */}
    <g transform="translate(780 560)" style={{ filter: 'drop-shadow(0 0 14px #ff5c8a) drop-shadow(0 0 34px #ff5c8a)' }} opacity={0.88 + 0.12 * Math.sin(t * 7)}>
      <circle r={92} fill="none" stroke="#ffc2d4" strokeWidth={9} />
      <circle r={58} fill="none" stroke="#ffc2d4" strokeWidth={5} />
      <path d="M-140,-80 L-140,90 M-156,-80 L-156,-20 Q-140,0 -124,-20 L-124,-80" fill="none" stroke="#ffc2d4" strokeWidth={8} strokeLinecap="round" />
      <path d="M140,90 L140,-80 Q170,-40 150,10 L140,10" fill="none" stroke="#ffc2d4" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
    </g>
    {/* wainscot */}
    <rect x={0} y={1120} width={1080} height={200} fill="#2a1a12" stroke={OUTL} strokeWidth={6} />
    {Array.from({ length: 10 }).map((_, i) => (
      <rect key={i} x={i * 112 + 14} y={1140} width={88} height={160} rx={6} fill="none" stroke="#3b261a" strokeWidth={5} />
    ))}
    {/* plant */}
    <g transform="translate(1010 1120)">
      {[-50, -25, 0, 25, 50, 70].map((a, i) => (
        <path key={i} d={`M0,0 Q${a * 1.2},-120 ${a * 2.2},-${200 + (i % 3) * 40}`} fill="none" stroke="#1f5b3a" strokeWidth={26} strokeLinecap="round" />
      ))}
      <path d="M-50,0 L50,0 L36,90 L-36,90 Z" fill="#6b3e24" stroke={OUTL} strokeWidth={6} />
    </g>
    {[200, 560, 900].map((x, i) => (
      <Lamp key={i} x={x} len={150 + (i % 2) * 70} t={t} i={i} />
    ))}
    <rect width={1080} height={1920} fill="#2a0008" opacity={mood * 0.35} />
  </svg>
);

/* foreground table seen from the diner's side */
export const Table: React.FC<{ top: number; dish?: 'full' | 'left' | 'none'; t: number }> = ({ top, dish = 'none', t }) => (
  <svg width={1080} height={1920 - top} style={{ position: 'absolute', left: 0, top }}>
    <path d={`M-20,0 L1100,0 L1100,${1920 - top} L-20,${1920 - top} Z`} fill="#f1ebe1" stroke={OUTL} strokeWidth={8} />
    {Array.from({ length: 12 }).map((_, i) => (
      <path key={i} d={`M${i * 100 - 40},0 L${i * 140 - 300},${1920 - top}`} stroke={TEAL} strokeWidth={10} opacity={0.12} />
    ))}
    <rect x={-20} y={0} width={1120} height={26} fill="#d9d0c2" />
    {/* glasses */}
    <g transform="translate(140 120)">
      <path d="M-40,-90 L40,-90 L30,40 L-30,40 Z" fill="rgba(190,230,235,.55)" stroke={OUTL} strokeWidth={6} />
      <path d="M-36,-40 L36,-40 L30,40 L-30,40 Z" fill="rgba(120,190,200,.45)" />
    </g>
    <g transform="translate(930 150)">
      <path d="M-40,-90 L40,-90 L30,40 L-30,40 Z" fill="rgba(190,230,235,.55)" stroke={OUTL} strokeWidth={6} />
      <path d="M-36,-30 L36,-30 L30,40 L-30,40 Z" fill="rgba(255,170,60,.5)" />
    </g>
    {dish !== 'none' && (
      <g transform={`translate(520 ${dish === 'full' ? 230 : 210})`}>
        <ellipse rx={250} ry={96} fill="#fff" stroke={OUTL} strokeWidth={7} />
        <ellipse rx={180} ry={64} fill="#f7f2ea" stroke="#d8cfc1" strokeWidth={4} />
        {dish === 'full' ? (
          <g>
            <ellipse rx={140} ry={44} cy={-6} fill="#7cc46a" stroke={OUTL} strokeWidth={4} />
            {[-90, -40, 10, 60, 100].map((x, i) => (
              <ellipse key={i} cx={x} cy={-12 + (i % 2) * 14} rx={30} ry={14} fill="#e0a060" stroke={OUTL} strokeWidth={3} />
            ))}
            {Array.from({ length: 12 }).map((_, i) => (
              <ellipse key={i} cx={-110 + i * 20} cy={-26 + ((i * 7) % 4) * 9} rx={7} ry={5} fill="#e8c48a" stroke="#7a5326" strokeWidth={2} />
            ))}
          </g>
        ) : (
          <g>
            <ellipse rx={70} ry={22} cx={-40} cy={0} fill="#7cc46a" stroke={OUTL} strokeWidth={4} />
            <path d="M40,-30 L180,40" stroke="#888" strokeWidth={10} strokeLinecap="round" />
            <path d="M-210,60 q40,-40 90,-10 q30,20 70,-6" fill="#fff" stroke={OUTL} strokeWidth={5} />
          </g>
        )}
      </g>
    )}
    <rect width={1080} height={1920 - top} fill="#000" opacity={0.08 + 0.04 * Math.sin(t)} />
  </svg>
);

/* ── subtitles ── */
export const Subs: React.FC<{ vt: number; chunks: Chunk[]; until: number }> = ({ vt, chunks, until }) => {
  const c = chunks.find((x) => vt >= x.a - 0.05 && vt < x.b);
  if (!c || vt > until) return null;
  const k = p(vt, c.a - 0.05, 0.16, 'out');
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top: 1440, display: 'flex', justifyContent: 'center', zIndex: 45 }}>
      <div style={{ direction: 'rtl', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '4px 18px', padding: '14px 30px', borderRadius: 26, background: 'rgba(5,10,10,.72)', transform: `translateY(${(1 - k) * 14}px)`, opacity: k }}>
        {c.words.map((w, i) => {
          const on = vt >= w.start - 0.03;
          return (
            <span key={i} style={{ fontFamily: font, fontWeight: 900, fontSize: 64, lineHeight: 1.25, color: on ? (vt < w.end + 0.08 ? AMBER : '#fff') : 'rgba(255,255,255,.45)', textShadow: '0 4px 0 rgba(0,0,0,.6)' }}>
              {w.text.replace(/[«»]/g, '')}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/* ── scenes ── */
export const Studio: React.FC<{ t: number; warm?: boolean }> = ({ t, warm }) => (
  <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 38%, ${warm ? '#13645f' : '#0e4a47'} 0%, #062624 55%, #020e0d 100%)` }}>
    <div style={{ position: 'absolute', left: 140, top: 520, width: 800, height: 800, borderRadius: '50%', background: `radial-gradient(circle, rgba(245,166,35,${0.22 + 0.04 * Math.sin(t * 2)}) 0%, transparent 62%)` }} />
    {Array.from({ length: 3 }).map((_, i) => (
      <div key={i} style={{ position: 'absolute', left: -200 + i * 420 + Math.sin(t * 0.4 + i) * 30, top: -100, width: 180, height: 2400, transform: 'rotate(18deg)', background: 'linear-gradient(rgba(255,255,255,.06), transparent 70%)' }} />
    ))}
    <Halftone o={0.07} c="#fff" />
  </AbsoluteFill>
);

export const Kinetic: React.FC<{ t: number; at: number; until: number; text: string; color?: string; top: number; size?: number }> = ({ t, at, until, text, color = '#fff', top, size = 96 }) => {
  const o = win(t, at, until, 0.15, 0.2);
  if (o <= 0) return null;
  const k = p(t, at, 0.4, 'back');
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top, textAlign: 'center', direction: 'rtl', fontFamily: font, fontWeight: 900, fontSize: size, lineHeight: 1.15, color, opacity: o, transform: `translateY(${(1 - k) * 40}px) scale(${0.85 + 0.15 * k})`, textShadow: '0 6px 0 rgba(0,0,0,.55), 0 0 40px rgba(0,0,0,.4)', zIndex: 25 }}>
      {text}
    </div>
  );
};

/* phone UI card (IVRA look) */
export const Card: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ background: 'rgba(255,255,255,.92)', borderRadius: 26, padding: '18px 20px', border: '2px solid rgba(0,82,79,.12)', boxShadow: '0 6px 18px rgba(0,60,55,.08)', ...style }}>{children}</div>
);

/** lip-sync value from a per-frame loudness envelope (30 fps) */
export const mouthFromEnv = (env: number[], vt: number, f: number) => {
  const i = Math.round(vt * 30);
  const e = i < 0 || i >= env.length ? 0 : env[i];
  const m = Math.max(0, Math.min(1, (e - 0.1) * 1.35));
  return m * (0.78 + 0.22 * Math.sin(f * 1.9));
};
