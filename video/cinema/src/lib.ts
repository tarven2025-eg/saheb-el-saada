import gsap from 'gsap';

// GSAP easing curves, sampled deterministically per frame (no wall-clock tweens).
const EASES = {
  out: gsap.parseEase('power3.out'),
  out4: gsap.parseEase('power4.out'),
  inOut: gsap.parseEase('power2.inOut'),
  in: gsap.parseEase('power2.in'),
  expo: gsap.parseEase('expo.out'),
  back: gsap.parseEase('back.out(1.7)'),
  elastic: gsap.parseEase('elastic.out(1,0.55)'),
  sine: gsap.parseEase('sine.inOut'),
  lin: (x: number) => x,
};
export type Ease = keyof typeof EASES;

export const clamp = gsap.utils.clamp(0, 1) as (v: number) => number;
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** eased progress of a tween that starts at `a` and lasts `d` seconds */
export const p = (t: number, a: number, d: number, ease: Ease = 'out') => EASES[ease](clamp((t - a) / d));

/** visibility window: fades in at a, out at b */
export const win = (t: number, a: number, b: number, fi = 0.35, fo = 0.35) =>
  Math.min(p(t, a, fi, 'out'), 1 - p(t, b - fo, fo, 'in'));

/** deterministic pseudo random */
export const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Builds a paused GSAP timeline over a plain object and seeks it to `t`.
 * Lets complex multi-property choreography be authored as a real GSAP timeline
 * while staying frame-accurate inside Remotion.
 */
export function seekTimeline<T extends Record<string, number>>(
  init: T,
  build: (tl: gsap.core.Timeline, s: T) => void,
  t: number,
): T {
  const s = { ...init };
  const tl = gsap.timeline({ paused: true });
  build(tl, s);
  tl.seek(Math.max(0, t), false);
  const out = { ...s };
  tl.kill();
  return out;
}

export const C = {
  bg: '#05080a',
  ink: '#f4eee8',
  dim: 'rgba(244,238,232,.62)',
  gold: '#e9c27a',
  gold2: '#c9913f',
  green: '#2fbf71',
  brand: '#1f6b46',
  red: '#ff5a4e',
  blue: '#7fb4ff',
};
