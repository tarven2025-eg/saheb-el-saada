import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { win } from '../lib';
import { Cam, Label } from '../Fun';
import { Chip, Screen } from '../Sun1';
import { Grain, RestoBg, Studio, Vig } from '../series/kit';
import { Big, Cap, Captions, EndCard, FPS, Flashes, Mgr, Pic, Question, Sound, Sticker, V, timing } from './kit';

/* A data-driven weekly episode in the Mon1 look: a cinematic still for the cold open, the series manager and
   captain Mohamed in close-ups, real IVRA screens with highlight boxes, punch text, stickers and labels, the fixed
   ending «جرّب 14 يوم ببلاش، ivra.web.app» and a comment question. Each episode file only lists its beats. */

type Arms = { at: number; L: string; R: string }[];
type Face = { brow?: 'neutral' | 'up' | 'concern' | 'angry'; smile?: number; lookX?: number; sweat?: number };
export type Shot = {
  src: string; iw: number; ih: number; fw?: number; fh?: number; top?: number;
  keys?: { at: number; x: number; y: number; s: number }[];
  boxes?: { at: number; until?: number; x: number; y: number; w: number; h: number; color?: string }[];
};
export type Beat = {
  at: number;
  pic?: { src: string; s0?: number; s1?: number; y1?: number; dark?: number; hit?: number };
  bg?: 'studio' | 'warm' | 'resto';
  who?: 'M' | 'C';
  arms?: Arms; face?: Face; hit?: number;
  screens?: (Shot & { from: number })[];
  side?: { who: 'M' | 'C'; arms?: Arms; face?: Face; x?: number };
  big?: { at: number; text: React.ReactNode; color?: string; top?: number; size?: number }[];
  stickers?: { at: number; text: string; x: number; y: number; color: string; rot?: number; size?: number }[];
  labels?: { at: number; text: string; x: number; y: number; tone?: 'ok' | 'gold' }[];
};
export type EpSpec = { raw: unknown; ep: string; chip: string; beats: Beat[]; q: { q1: string; q2: string; opts: string[] }; musicBeat: number };

export const epDuration = (raw: unknown) => timing(raw).DURATION;

export const makeEp = (spec: EpSpec): React.FC => {
  const T = timing(spec.raw);
  const { D, A, W, Q, END, last } = T;
  const endAt = A(last) - 0.05;
  const beats = spec.beats;
  const cuts = [...beats.slice(1).map((b) => b.at), endAt, Q];
  const sfx: [string, number, number][] = [];
  beats.forEach((b, i) => {
    if (i === 0) sfx.push([b.pic ? 'hit.wav' : 'boom.wav', -0.1, 0.4]);
    else sfx.push([b.screens ? 'whoosh.wav' : 'whoosh.wav', b.at - 0.1, 0.3]);
    if (i === spec.musicBeat) sfx.push(['shimmer.wav', b.at, 0.35]);
    (b.big ?? []).forEach((x) => sfx.push(['hit.wav', x.at, 0.3]));
    (b.stickers ?? []).forEach((x) => sfx.push(['pop.wav', x.at, 0.3]));
    (b.labels ?? []).forEach((x) => sfx.push([x.tone === 'gold' ? 'pop.wav' : 'ding.wav', x.at, 0.3]));
    (b.screens ?? []).forEach((s, j) => { if (j > 0) sfx.push(['whoosh.wav', s.from - 0.1, 0.3]); (s.boxes ?? []).forEach((x) => sfx.push(['pop.wav', x.at, 0.22])); });
  });
  sfx.push(['riser.wav', endAt - 0.8, 0.25], ['hit.wav', endAt, 0.35], ['whoosh.wav', Q - 0.1, 0.35], ['pop.wav', Q + 0.3, 0.3], ['pop.wav', Q + 0.45, 0.3], ['pop.wav', Q + 0.6, 0.3]);

  const Comp: React.FC = () => {
    const f = useCurrentFrame();
    const t = f / FPS - V;
    const bi = beats.reduce((k, b, i) => (t >= b.at - (i === 0 ? 99 : 0) ? i : k), 0);
    const b = beats[bi];
    const next = bi + 1 < beats.length ? beats[bi + 1].at : endAt;
    const hasScreen = !!b.screens?.length;
    const sc = b.screens ? [...b.screens].reverse().find((s) => t >= s.from) ?? b.screens[0] : null;
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        {t < endAt && (
          <AbsoluteFill>
            {b.pic && <Pic t={t} a={b.at} b={next} src={b.pic.src} s0={b.pic.s0 ?? 1.04} s1={b.pic.s1 ?? 1.2} y1={b.pic.y1 ?? -40} hit={b.pic.hit} />}
            {b.pic && <AbsoluteFill style={{ background: `linear-gradient(rgba(0,0,0,${b.pic.dark ?? 0.55}), rgba(0,0,0,.05) 45%, rgba(0,0,0,.45))` }} />}
            {!b.pic && b.who && (
              <Cam t={t} a={b.at} b={next} s0={1.5} s1={1.66} x={540} y={760} hit={b.hit}>
                {b.bg === 'resto' ? <RestoBg t={t} mood={1} /> : <Studio t={t} warm={b.bg === 'warm'} />}
                {b.bg === 'resto' && <AbsoluteFill style={{ background: 'rgba(0,0,0,.25)' }} />}
                {b.who === 'M'
                  ? <Mgr D={D} t={t} f={f} x={60} y={520} w={960} keys={b.arms} {...b.face} />
                  : <Cap D={D} t={t} f={f} x={60} y={520} w={960} keys={b.arms} {...b.face} />}
              </Cam>
            )}
            {!b.pic && !b.who && (b.bg === 'resto' ? <><RestoBg t={t} /><AbsoluteFill style={{ background: 'rgba(0,0,0,.3)' }} /></> : <Studio t={t} warm={b.bg === 'warm'} />)}
            {hasScreen && <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />}
            {sc && (() => {
              const fw = sc.fw ?? 760;
              const fh = sc.fh ?? Math.min(1100, Math.round((sc.ih * fw) / sc.iw));
              return <Screen key={sc.src} t={t} src={sc.src} iw={sc.iw} ih={sc.ih} fw={fw} fh={fh} top={sc.top ?? 250} enter={sc.from} keys={(sc.keys ?? [{ at: 0, x: sc.iw / 2, y: sc.ih / 2, s: 1 }]).map((k) => ({ ...k, at: k.at || 0 }))} boxes={(sc.boxes ?? []).map((x) => ({ ...x, until: x.until ?? 99 }))} />;
            })()}
            {b.side && (b.side.who === 'M'
              ? <Mgr D={D} t={t} f={f} x={b.side.x ?? 620} y={1250} w={460} keys={b.side.arms} {...b.side.face} />
              : <Cap D={D} t={t} f={f} x={b.side.x ?? 620} y={1250} w={460} keys={b.side.arms} {...b.side.face} />)}
            {(b.big ?? []).map((x, i) => {
              const until = b.big![i + 1]?.at ?? next;
              return t < until ? <Big key={i} t={t} at={x.at} top={x.top ?? 220} size={x.size ?? 96} color={x.color}>{x.text}</Big> : null;
            })}
            {(b.stickers ?? []).map((x, i) => <Sticker key={i} {...x} t={t} />)}
            {(b.labels ?? []).map((x, i) => <Label key={i} {...x} t={t} />)}
          </AbsoluteFill>
        )}
        {t >= endAt && t < Q && <EndCard D={D} t={t} f={f} at={endAt} w0={W(last, 0)} w4={W(last, 4)} />}
        {t >= Q && <Question D={D} t={t} f={f} at={Q} {...spec.q} />}

        <Flashes t={t} cuts={cuts} />
        <Vig s={0.42} />
        <Chip text={spec.chip} o={!hasScreen && bi > 0 && t < endAt ? win(t, b.at + 0.1, next, 0.25, 0.15) : 0} />
        {t < endAt && <Captions D={D} t={t} top={hasScreen ? 1580 : 1500} />}
        <Grain f={f} o={0.08} />
        <Sound voice={`${spec.ep}/voice.mp3`} musicFrom={beats[spec.musicBeat].at} end={END} sfx={sfx} />
      </AbsoluteFill>
    );
  };
  return Comp;
};
