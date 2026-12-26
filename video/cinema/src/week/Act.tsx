import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, rnd } from '../lib';
import { font } from '../components';
import { Chip, Screen } from '../Sun1';
import { AMBER, Grain, OUTL, RestoBg, Studio } from '../series/kit';
import { Captions, EndCard, FPS, Question, V, timing } from './kit';
import { Actor as Base, Bars, Shot, Tone, type Act } from './Thief';

/* The stage for the acted stories (#7 on): one film shell, one IVRA part, and close-ups whose light follows the feeling.
   A story file gives its own timing data, its scenes and its props. */

export type Mood = 'hot' | 'dark' | 'cold' | 'day' | 'warm';
export type Stage = ReturnType<typeof timing> & { Z: (i: number) => number };
export const stage = (raw: unknown): Stage => { const T = timing(raw); return { ...T, Z: (i) => T.A(i) + T.LN(i).dur }; };
export const useT = () => { const f = useCurrentFrame(); return { f, t: f / FPS - V }; };
export const lengthOf = (T: Stage) => Math.ceil((V + T.END) * FPS);

export const Rays: React.FC<{ t: number; c?: string }> = ({ t, c = '#ff3b2f' }) => <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>{Array.from({ length: 34 }).map((_, i) => { const n = Math.floor(t * 14), a = (i / 34) * Math.PI * 2 + n * 0.31, r = 330 + rnd(i + n) * 90; return <path key={i} d={`M${540 + Math.cos(a) * r},${830 + Math.sin(a) * r} L${540 + Math.cos(a - 0.03) * 1500},${830 + Math.sin(a - 0.03) * 1500} L${540 + Math.cos(a + 0.03) * 1500},${830 + Math.sin(a + 0.03) * 1500} Z`} fill={c} opacity={0.35} />; })}</svg>;
export const Light: React.FC<{ m: Mood; t: number; rays?: boolean }> = ({ m, t, rays }) => (
  <>
    <RestoBg t={m === 'cold' ? t * 0.4 : t} mood={m === 'hot' ? 1 : m === 'dark' ? 0.4 : 0} />
    {m === 'hot' && <Tone c="#7a0010" o={0.5} />}{m === 'dark' && <Tone c="#060309" o={0.6} />}
    {m === 'cold' && <><Tone c="#04142c" o={0.62} /><Tone c="#2f63b8" o={0.3} m="multiply" /></>}{m === 'warm' && <Tone c="#ff9a3c" o={0.28} m="overlay" />}
    {(rays ?? m === 'hot') && <Rays t={t} />}
  </>
);

type CloseP = Omit<Act, 'x' | 'y' | 'w'> & { T: Stage; a: number; b: number; mood: Mood; s0?: number; s1?: number; fy?: number; r0?: number; r1?: number; kick?: number; kicks?: number; hand?: number; x?: number; y?: number; w?: number; behind?: React.ReactNode; front?: React.ReactNode; rays?: boolean; bg?: React.ReactNode };
/** One character, one feeling. */
export const Close: React.FC<CloseP> = ({ T, a, b, mood, s0 = 1.2, s1 = 1.4, fy = 860, r0 = 0, r1 = 0, kick, kicks, hand = 1, x = 60, y = 560, w = 960, behind, front, rays, bg, ...act }) => act.t < a || act.t >= b ? null : (
  <Shot t={act.t} a={a} b={b} s0={s0} s1={s1} x={540} y={fy} r0={r0} r1={r1} kick={kick} kicks={kicks} hand={hand}>
    {bg ?? <Light m={mood} t={act.t} rays={rays} />}{behind}<Base {...act} D={T.D} x={x} y={y} w={w} />{front}
  </Shot>
);
/** The shout: the face fills the frame. */
export const Rage: React.FC<Omit<CloseP, 'mood'> & { mood?: Mood }> = (q) => <Close s0={1.8} s1={2.15} fy={740} y={510} r0={-3} r1={-6} hand={2} brow="angry" smile={-0.5} rage still {...q} mood={q.mood ?? 'hot'} />;

export type Real = { at: number; src: string; iw: number; ih: number; fh: number; top?: number; title: React.ReactNode; keys?: { at: number; x: number; y: number; s: number }[]; boxes?: { at: number; until: number; x: number; y: number; w: number; h: number }[]; chips?: [number, string][] };
/** The product, briefly: real screens with what is being said marked on them. */
export const Ivra: React.FC<{ t: number; from: number; until: number; logo?: number; shots: Real[] }> = ({ t, from, until, logo, shots }) => {
  if (t < from || t >= until) return null;
  const s = [...shots].reverse().find((x) => t >= x.at);
  return (
    <AbsoluteFill>
      <Studio t={t} warm />
      {!s && logo != null && <div style={{ position: 'absolute', left: 0, right: 0, top: 700, display: 'flex', justifyContent: 'center', transform: `scale(${p(t, logo, 0.45, 'back')})` }}><Img src={staticFile('ivra-logo-white.png')} style={{ height: 210 }} /></div>}
      {s && <><Screen t={t} src={s.src} iw={s.iw} ih={s.ih} fw={960} fh={s.fh} top={s.top ?? 470} enter={s.at} keys={s.keys ?? [{ at: 0, x: s.iw / 2, y: s.ih / 2, s: 1 }]} boxes={(s.boxes ?? []).map((b) => ({ ...b, color: AMBER }))} />
        {(s.chips ?? []).map(([at, x], i, all) => t >= at && <div key={x} style={{ position: 'absolute', right: 60 + i * (960 / all.length), top: (s.top ?? 470) + s.fh + 70, width: 960 / all.length - 24, textAlign: 'center', padding: '20px 0', borderRadius: 34, background: AMBER, border: `7px solid ${OUTL}`, color: '#1a1206', fontFamily: font, fontWeight: 900, fontSize: all.length > 2 ? 54 : 76, direction: 'rtl', boxShadow: '10px 12px 0 rgba(0,0,0,.35)', transform: `scale(${p(t, at, 0.3, 'back')}) rotate(${(i % 2 ? 1 : -1) * 1.6}deg)` }}>{x}</div>)}
        <div style={{ position: 'absolute', left: 0, right: 0, top: (s.top ?? 470) - 210, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 80, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)' }}>{s.title}</div>
        <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} /></>}
    </AbsoluteFill>
  );
};
/** A living room at night, lamp on: for the scenes at home. */
export const HomeBg: React.FC = () => <><AbsoluteFill style={{ background: 'radial-gradient(60% 45% at 78% 38%, #ffd58a, #c98246 60%, #7c4526)' }} /><svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}><path d="M0,1380 H1080 V1920 H0 Z" fill="#6b3a22" stroke={OUTL} strokeWidth={9} />{[[90, 420, 190, 240], [120, 720, 150, 180]].map(([x, y, w, h]) => <g key={y}><rect x={x} y={y} width={w} height={h} fill="#fff6e0" stroke={OUTL} strokeWidth={12} /><path d={`M${x + 20},${y + h - 24} l${w / 3},${-h / 2} l${w / 4},${h / 4} l${w / 5},${-h / 5}`} fill="none" stroke="#c98246" strokeWidth={8} /></g>)}<path d="M930,1380 V640" stroke={OUTL} strokeWidth={16} /><path d="M830,660 L880,470 H980 L1030,660 Z" fill="#fff1c4" stroke={OUTL} strokeWidth={10} strokeLinejoin="round" /></svg></>;
export const Hi: React.FC<{ children: React.ReactNode }> = ({ children }) => <span style={{ color: AMBER }}>{children}</span>;

/** The film around the scenes: end line, question, captions, cuts and sound. */
export const Film: React.FC<{ T: Stage; t: number; f: number; id: string; turn: number; end: number; cta: number; ask: [string, string, string[]]; capFrom: number; capTop?: number; flashes?: number[]; fades?: number[]; bars?: [number, number][]; hush?: [number, number][]; sfx?: [string, number, number][]; children: React.ReactNode }> = ({ T, t, f, id, turn, end, cta, ask, capFrom, capTop = 1600, flashes = [], fades = [], bars = [], hush = [], sfx = [], children }) => (
  <AbsoluteFill style={{ background: '#000' }}>
    {children}
    {t >= end && t < T.Q && <EndCard D={T.D} t={t} f={f} at={end} w0={T.W(cta, 0)} w4={T.W(cta, 4)} />}
    {t >= T.Q && <Question D={T.D} t={t} f={f} at={T.Q} q1={ask[0]} q2={ask[1]} opts={ask[2]} />}
    {flashes.map((c) => <Tone key={c} c="#fff" o={Math.max(0, 1 - Math.abs(t - c) / 0.06) * 0.5} />)}
    {fades.map((c) => t >= c && t < c + 0.45 && <Tone key={c} c="#000" o={1 - p(t, c, 0.45)} />)}
    <Bars h={bars.some(([a, b]) => t >= a && t < b) ? 96 : 0} />
    <AbsoluteFill style={{ boxShadow: `inset 0 0 ${t < turn ? 320 : 200}px rgba(0,0,0,${t < turn ? 0.8 : 0.45})`, pointerEvents: 'none', zIndex: 28 }} />
    {t >= capFrom && t < end && !hush.some(([a, b]) => t >= a && t < b) && <Captions D={T.D} t={t} top={capTop} />}
    <Grain f={f} o={0.08} />
    <Sequence from={Math.round(V * FPS)}><Audio src={staticFile(`ten/${id}/mix.mp3`)} /></Sequence>
    {([...sfx, ['hit.wav', end, 0.3], ['whoosh.wav', T.Q - 0.1, 0.3], ['pop.wav', T.Q + 0.3, 0.25], ['pop.wav', T.Q + 0.45, 0.25], ['pop.wav', T.Q + 0.6, 0.25]] as [string, number, number][]).map(([n, at, v], i) => <Sequence key={i} from={Math.max(0, Math.round((at + V) * FPS))} durationInFrames={45}><Audio src={staticFile(`sfx/${n}`)} volume={v} /></Sequence>)}
  </AbsoluteFill>
);
export const seg = (t: number, a: number, b: number) => t >= a && t < b;
export { lerp };
