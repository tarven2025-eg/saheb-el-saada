import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, win } from './lib';
import { font } from './components';
import { ME, POSES, Toon, WAITER, armsAt, blinkAt, type Look } from './Toon';
import { AMBER, Card, CREAM, Grain, Halftone, Kinetic, MUTED, OK, OUTL, RED, RestoBg, Studio, Subs, TEAL, TEAL2, TXT, Table, Vig, makeChunks, mouthFromEnv, type W } from './series/kit';

/* «تعمل إيه لو…؟» — a two-part daily format.
   Part 1 (question, ~29 s): hook → the situation drawn in code → four options read out → "write the letter, answer tomorrow".
   Part 2 (answer, ~27 s): the reveal → why (the reason from IVRA's scenario bank) → the same question inside the
   IVRA daily drill with the lesson after a wrong answer → CTA.
   Everything is driven by a data file (src/data/whatifN.ts): timings come from the voice's word timestamps. */

export type WhatIfData = {
  n: number;
  title: string;
  hook: [string, string];
  situation: string;
  badge: { from: number; to: number; unit: string };
  options: [string, string, string, string];
  correct: number;
  why: { icon: string; text: string }[];
  drill: { q: string; picked: number; lesson: string };
  q: { voice: string; words: W[]; env: number[] };
  a: { voice: string; words: W[]; env: number[] };
};

export const WI_FPS = 30;
const V = 0.3;
const LETTERS = ['أ', 'ب', 'ج', 'د'];
const GUEST: Look = { skin: '#c99470', skinShade: '#a8744f', hair: 'short', hairColor: '#201815', top: '#6d4a86', topShade: '#523767', inner: '#6d4a86' };

const find = (ws: W[], test: (w: string) => boolean, after = -1) => ws.find((w) => w.start > after && test(w.text))?.start ?? 0;
const lastEnd = (ws: W[]) => ws[ws.length - 1].end;

export const qMarks = (d: WhatIfData) => {
  const ws = d.q.words;
  const scene = ws[ws.findIndex((w) => /\.$/.test(w.text)) + 1].start;
  const opts = LETTERS.map((l) => find(ws, (t) => t === `${l}:`));
  const ask = find(ws, (t) => /؟$/.test(t), scene);
  const cta = find(ws, (t) => t.startsWith('اكتب'));
  return { scene, opts, ask, cta, end: lastEnd(ws) };
};
export const aMarks = (d: WhatIfData) => {
  const ws = d.a.words;
  const reveal = find(ws, (t) => t.startsWith(LETTERS[d.correct]));
  const why = find(ws, (t) => t.startsWith('ليه'));
  const drill = find(ws, (t) => t.startsWith('السؤال'), why);
  const ivra = [...ws].reverse().find((w) => w.text.startsWith('إيفرا'))!.start;
  return { reveal, why, drill, end: ivra, last: lastEnd(ws) };
};
export const qDuration = (d: WhatIfData) => Math.ceil((V + qMarks(d).end + 2.2) * WI_FPS);
export const aDuration = (d: WhatIfData) => Math.ceil((V + aMarks(d).last + 2.6) * WI_FPS);

/* ── shared pieces ── */
const SeriesTag: React.FC<{ n: number; part: 'السؤال' | 'الإجابة'; o: number }> = ({ n, part, o }) => (
  <div style={{ position: 'absolute', top: 92, right: 44, opacity: o, display: 'flex', gap: 12, alignItems: 'center', direction: 'rtl', zIndex: 40 }}>
    <div style={{ padding: '10px 26px', borderRadius: 999, background: AMBER, color: '#1a1206', fontFamily: font, fontWeight: 900, fontSize: 36, border: `4px solid ${OUTL}` }}>تعمل إيه لو…؟ #{n}</div>
    <div style={{ padding: '10px 22px', borderRadius: 999, background: part === 'السؤال' ? 'rgba(0,0,0,.55)' : OK, color: '#fff', fontFamily: font, fontWeight: 800, fontSize: 30, border: '3px solid rgba(255,255,255,.35)' }}>{part}</div>
  </div>
);

const OptionCard: React.FC<{ i: number; text: string; k: number; hot: number; state?: 'right' | 'wrong' | 'dim' }> = ({ i, text, k, hot, state }) => {
  const right = state === 'right';
  const wrong = state === 'wrong' || state === 'dim';
  const bg = right ? '#e3f4ea' : wrong ? 'rgba(255,255,255,.55)' : '#fff';
  const bd = right ? OK : hot > 0 ? AMBER : OUTL;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '20px 26px', borderRadius: 30, background: bg, border: `6px solid ${bd}`, boxShadow: `${right ? '0 0 0 10px rgba(29,138,85,.25),' : ''} 8px 10px 0 rgba(0,0,0,.35)`, direction: 'rtl', opacity: k * (wrong ? 0.55 : 1), transform: `translateX(${(1 - k) * (i % 2 ? -260 : 260)}px) scale(${1 + hot * 0.04 + (right ? 0.04 : 0)})`, fontFamily: font }}>
      <div style={{ width: 84, height: 84, flexShrink: 0, borderRadius: '50%', background: right ? OK : hot > 0 ? AMBER : TEAL, color: right || !(hot > 0) ? '#fff' : '#1a1206', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 50, fontWeight: 900, border: `4px solid ${OUTL}` }}>{right ? '✓' : LETTERS[i]}</div>
      <div style={{ fontSize: 44, fontWeight: 900, color: TXT, lineHeight: 1.25, textDecoration: state === 'wrong' ? 'line-through' : 'none', textDecorationColor: RED, textDecorationThickness: 5 }}>{text}</div>
    </div>
  );
};

/* the situation, drawn in code: a guest checking his watch, the waiter hiding behind the pillar */
const Situation: React.FC<{ vt: number; f: number; d: WhatIfData; a: number; b: number }> = ({ vt, f, d, a, b }) => {
  const k = p(vt, a, b - a, 'lin');
  const mins = Math.round(lerp(d.badge.from, d.badge.to, Math.min(1, k * 1.6)));
  const tap = Math.sin(vt * 6) > 0.6;
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <RestoBg t={vt} mood={0.3 * k} />
      <div style={{ position: 'absolute', left: 120, top: 560 }}>
        <Toon look={GUEST} w={620} face={{ mouth: 0, blink: blinkAt(vt, 6), brow: 'angry', lookX: tap ? -0.2 : 0.7 }} L={tap ? POSES.talk : POSES.talk2} R={POSES.rest} tilt={-3} />
      </div>
      <div style={{ position: 'absolute', left: 760, top: 640 }}>
        <Toon look={WAITER} w={520} face={{ mouth: 0, blink: blinkAt(vt, 3), brow: 'concern', lookX: -0.9, sweat: p(vt, a + 1, 0.5) }} L={POSES.rest} R={POSES.rest} tilt={6} />
      </div>
      <svg width={260} height={1300} style={{ position: 'absolute', left: 740, top: 0 }}>
        <rect x={20} y={0} width={180} height={1300} fill="#2a1a12" stroke={OUTL} strokeWidth={8} />
        <rect x={50} y={0} width={30} height={1300} fill="#3b261a" />
      </svg>
      <Table top={1250} t={vt} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 470, display: 'flex', justifyContent: 'center', zIndex: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 34px', borderRadius: 999, background: mins >= d.badge.to ? 'rgba(150,15,15,.9)' : 'rgba(0,0,0,.7)', border: `5px solid ${mins >= d.badge.to ? RED : 'rgba(255,255,255,.5)'}`, fontFamily: font, fontWeight: 900, fontSize: 64, color: '#fff', direction: 'rtl', transform: `scale(${1 + (mins >= d.badge.to ? 0.04 * Math.sin(f * 0.6) : 0)})` }}>
          <span>⏱</span>
          <span>{mins} {d.badge.unit}</span>
        </div>
      </div>
      <Halftone o={0.05} />
      <Vig s={0.6} c={k > 0.6 ? '50,0,0' : '0,0,0'} />
    </AbsoluteFill>
  );
};

const HostBig: React.FC<{ vt: number; f: number; env: number[]; keys: { at: number; L: string; R: string }[]; top?: number; w?: number; left?: number; brow?: 'neutral' | 'up' | 'concern'; smile?: number; wave?: boolean }> = ({ vt, f, env, keys, top = 720, w = 980, left = 50, brow = 'neutral', smile = 0.3, wave }) => {
  const arms = armsAt(vt, keys);
  const R = wave ? { ...arms.R, a2: arms.R.a2 + Math.sin(vt * 9) * 16 } : arms.R;
  const m = mouthFromEnv(env, vt, f);
  return (
    <div style={{ position: 'absolute', left, top }}>
      <Toon look={ME} w={w} face={{ mouth: m, blink: blinkAt(vt, 1), brow, smile }} L={arms.L} R={R} tilt={Math.sin(vt * 1.4) * 1.8 + m * 2.4} bob={Math.sin(vt * 2) * 4} />
    </div>
  );
};

const HostPip: React.FC<{ vt: number; f: number; env: number[]; o: number }> = ({ vt, f, env, o }) => {
  if (o <= 0) return null;
  const m = mouthFromEnv(env, vt, f);
  return (
    <div style={{ position: 'absolute', left: 40, top: 92, width: 210, height: 210, borderRadius: '50%', overflow: 'hidden', border: `7px solid ${AMBER}`, background: `radial-gradient(circle at 50% 35%, ${TEAL2}, ${TEAL} 70%)`, opacity: o, transform: `scale(${0.6 + 0.4 * o})`, boxShadow: '0 10px 30px rgba(0,0,0,.5)', zIndex: 35 }}>
      <div style={{ position: 'absolute', left: -34, top: -8 }}>
        <Toon look={ME} w={278} face={{ mouth: m, blink: blinkAt(vt, 2), brow: 'neutral' }} L={POSES.rest} R={POSES.rest} tilt={Math.sin(vt * 1.4) * 2 + m * 2} />
      </div>
    </div>
  );
};

const sfxAt = (name: string, t: number, vol: number, dur = 3) => (
  <Sequence from={Math.max(0, Math.round((t + V) * WI_FPS))} durationInFrames={Math.round(dur * WI_FPS)} key={name + t}>
    <Audio src={staticFile(`sfx/${name}`)} volume={vol} />
  </Sequence>
);

/* ───────────── Part 1: the question ───────────── */
export const WhatIfQ: React.FC<{ d: WhatIfData }> = ({ d }) => {
  const f = useCurrentFrame();
  const vt = f / WI_FPS - V;
  const M = qMarks(d);
  const chunks = makeChunks(d.q.words);
  const env = d.q.env;
  const inOpts = vt >= M.opts[0] - 0.1;
  const inCta = vt >= M.cta - 0.05;
  const shrink = p(vt, M.opts[0] - 0.25, 0.5, 'inOut');
  const hotIdx = M.opts.findIndex((o, i) => vt >= o && vt < (M.opts[i + 1] ?? M.cta));
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {vt < M.scene && (
        <AbsoluteFill>
          <Studio t={vt} />
          <Kinetic t={vt} at={0} until={M.scene} text={d.hook[0]} top={300} size={100} />
          <Kinetic t={vt} at={1.3} until={M.scene} text={d.hook[1]} top={430} size={66} color={AMBER} />
          <HostBig vt={vt} f={f} env={env} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: 0.1, L: 'pointUp', R: 'rest' }, { at: 1.4, L: 'talk', R: 'talk2' }]} brow="up" />
          <Vig s={0.6} />
        </AbsoluteFill>
      )}
      {vt >= M.scene && !inCta && (
        <AbsoluteFill>
          {inOpts && <Studio t={vt} />}
          {/* full scene, then it settles into a framed panel above the options */}
          <div style={{ position: 'absolute', left: lerp(0, 40, shrink), top: lerp(0, 330, shrink), width: lerp(1080, 1000, shrink), height: lerp(1920, 560, shrink), borderRadius: shrink * 44, overflow: 'hidden', border: shrink > 0.02 ? `${6 * shrink}px solid ${OUTL}` : 'none', boxShadow: shrink > 0.02 ? '10px 12px 0 rgba(0,0,0,.4)' : 'none' }}>
            <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transform: `translate(${lerp(0, -40, shrink)}px, ${lerp(0, -300, shrink)}px) scale(${lerp(1, 0.78, shrink)})`, transformOrigin: '540px 300px' }}>
              <Situation vt={vt} f={f} d={d} a={M.scene} b={M.opts[0]} />
            </div>
          </div>
          {!inOpts && <Kinetic t={vt} at={M.ask} until={M.opts[0]} text="الويتر يعمل إيه؟" top={820} size={100} />}
          {inOpts && (
            <AbsoluteFill>
              <div style={{ position: 'absolute', left: 50, right: 50, top: 930, display: 'flex', flexDirection: 'column', gap: 24 }}>
                {d.options.map((o, i) => (
                  <OptionCard key={i} i={i} text={o} k={p(vt, M.opts[i] - 0.1, 0.45, 'out4')} hot={i === hotIdx ? 1 : 0} />
                ))}
              </div>
            </AbsoluteFill>
          )}
        </AbsoluteFill>
      )}
      {inCta && (
        <AbsoluteFill style={{ opacity: p(vt, M.cta - 0.05, 0.25) }}>
          <Studio t={vt} warm />
          <div style={{ position: 'absolute', left: 50, right: 50, top: 250, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, direction: 'rtl', fontFamily: font, zIndex: 20 }}>
            <div style={{ fontSize: 72, fontWeight: 900, color: '#fff', whiteSpace: 'nowrap', textShadow: '0 6px 0 rgba(0,0,0,.5)', transform: `scale(${0.7 + 0.3 * p(vt, M.cta, 0.4, 'back')})` }}>اكتب الحرف في الكومنت 👇</div>
            <div style={{ display: 'flex', gap: 22, marginTop: 6 }}>
              {LETTERS.map((l, i) => (
                <div key={l} style={{ width: 130, height: 130, borderRadius: 34, background: '#fff', border: `6px solid ${OUTL}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 80, fontWeight: 900, color: TEAL, boxShadow: '8px 10px 0 rgba(0,0,0,.35)', transform: `translateY(${Math.sin(vt * 5 + i * 0.9) * 10}px) scale(${p(vt, M.cta + 0.1 + i * 0.1, 0.35, 'back')})` }}>{l}</div>
              ))}
            </div>
            <div style={{ marginTop: 14, padding: '12px 34px', borderRadius: 999, background: AMBER, border: `5px solid ${OUTL}`, fontSize: 52, fontWeight: 900, color: '#1a1206', opacity: p(vt, M.cta + 1.4, 0.3) }}>الإجابة بكرة ⏳</div>
            <div style={{ fontSize: 48, fontWeight: 800, color: CREAM, opacity: p(vt, M.cta + 3.4, 0.35), textAlign: 'center' }}>واسأل الويتر بتاعك نفس السؤال 😉</div>
          </div>
          <HostBig vt={vt} f={f} env={env} top={940} w={820} left={-150} keys={[{ at: -1, L: 'rest', R: 'point' }, { at: M.cta + 2.6, L: 'talk', R: 'rest' }]} smile={0.8} />
          <Vig s={0.5} />
        </AbsoluteFill>
      )}
      <SeriesTag n={d.n} part="السؤال" o={Math.min(1, (vt + V) * 4)} />
      <HostPip vt={vt} f={f} env={env} o={vt >= M.scene && !inCta ? win(vt, M.scene, M.cta, 0.3, 0.2) : 0} />
      {!inOpts && <Subs vt={vt} chunks={chunks} until={M.opts[0] - 0.15} />}
      {vt >= M.cta && <Subs vt={vt} chunks={chunks} until={99} />}
      <Grain f={f} o={0.12} />

      <Sequence from={Math.round(V * WI_FPS)}><Audio src={staticFile(d.q.voice)} /></Sequence>
      <Audio src={staticFile('music_bz2.mp3')} volume={(fr) => { const tt = fr / WI_FPS - V; return 0.12 * Math.min(1, fr / 10) * (1 - Math.max(0, (tt - (M.end + 1.2)) / 0.9)); }} />
      {sfxAt('hit.wav', -0.25, 0.55)}
      {sfxAt('whoosh.wav', M.scene - 0.1, 0.3)}
      {sfxAt('tick.wav', M.scene + 0.3, 0.3, 3)}
      {M.opts.map((o) => sfxAt('pop.wav', o - 0.05, 0.38, 0.5))}
      {sfxAt('shimmer.wav', M.cta, 0.35)}
    </AbsoluteFill>
  );
};

/* ───────────── Part 2: the answer ───────────── */
const PW = 560;
const PH = 1060;
const Drill: React.FC<{ vt: number; d: WhatIfData; a: number; b: number }> = ({ vt, d, a, b }) => {
  const left = Math.max(0, 20 - Math.floor((vt - a) * 3.5));
  const pickAt = a + (b - a) * 0.55;
  const picked = vt > pickAt;
  const reveal = vt > pickAt + 0.3;
  const lesson = p(vt, pickAt + 0.6, 0.5, 'out4');
  return (
    <>
      <div style={{ fontSize: 22, fontWeight: 800, color: TEAL }}>تدريب النهارده · ويتر</div>
      <div style={{ fontSize: 34, fontWeight: 900, color: TXT, marginBottom: 4 }}>سؤال 3 من 5</div>
      <Card style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ position: 'relative', width: 88, height: 88, flexShrink: 0 }}>
          <svg width="88" height="88"><circle cx="44" cy="44" r="36" stroke="#e3ebe9" strokeWidth="10" fill="none" /><circle cx="44" cy="44" r="36" stroke={left < 8 ? RED : AMBER} strokeWidth="10" fill="none" strokeDasharray={226} strokeDashoffset={226 * (1 - left / 20)} transform="rotate(-90 44 44)" strokeLinecap="round" /></svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, fontWeight: 900, color: TXT }}>{left}</div>
        </div>
        <div style={{ fontSize: 27, fontWeight: 900, color: TXT, lineHeight: 1.35 }}>{d.drill.q}</div>
      </Card>
      {d.options.map((o, i) => {
        const wrong = i === d.drill.picked;
        const right = i === d.correct;
        const bg = reveal && right ? '#e3f4ea' : picked && wrong ? '#ffe3e0' : 'rgba(255,255,255,.9)';
        const bd = reveal && right ? OK : picked && wrong ? RED : 'rgba(0,82,79,.12)';
        return (
          <Card key={i} style={{ padding: '14px 18px', background: bg, border: `2.5px solid ${bd}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 24, fontWeight: 800, color: TXT }}>{o}</span>
            {reveal && right && <span style={{ fontSize: 30, fontWeight: 900, color: OK }}>✓</span>}
            {picked && wrong && <span style={{ fontSize: 30, fontWeight: 900, color: RED }}>✗</span>}
          </Card>
        );
      })}
      <div style={{ position: 'absolute', left: 14, right: 14, bottom: 18, padding: '22px 24px', borderRadius: 28, background: '#fff', boxShadow: '0 -10px 40px rgba(0,0,0,.18)', borderTop: `8px solid ${TEAL}`, transform: `translateY(${(1 - lesson) * 420}px)` }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: TEAL }}>الدرس · في ساعتها</div>
        <div style={{ fontSize: 27, fontWeight: 900, color: TXT, marginTop: 4, lineHeight: 1.35 }}>{d.drill.lesson}</div>
        <div style={{ marginTop: 12, display: 'inline-block', padding: '10px 26px', borderRadius: 999, background: TEAL, color: '#fff', fontSize: 24, fontWeight: 900 }}>ذاكر دقيقة</div>
      </div>
    </>
  );
};

export const WhatIfA: React.FC<{ d: WhatIfData }> = ({ d }) => {
  const f = useCurrentFrame();
  const vt = f / WI_FPS - V;
  const M = aMarks(d);
  const chunks = makeChunks(d.a.words);
  const env = d.a.env;
  const revealed = vt >= M.reveal;
  const flash = Math.max(0, 1 - Math.abs(vt - M.reveal) / 0.12);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {vt < M.why && (
        <AbsoluteFill>
          <Studio t={vt} warm={revealed} />
          <div style={{ position: 'absolute', left: 50, right: 50, top: 250, display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div style={{ textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 60, color: '#fff', direction: 'rtl', marginBottom: 6 }}>{d.title} 👇</div>
            {d.options.map((o, i) => (
              <OptionCard key={i} i={i} text={o} k={1} hot={0} state={!revealed ? undefined : i === d.correct ? 'right' : i === d.drill.picked ? 'wrong' : 'dim'} />
            ))}
          </div>
          {revealed && (
            <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              {Array.from({ length: 40 }).map((_, i) => {
                const k = p(vt, M.reveal, 1.4, 'out');
                const a = (i / 40) * Math.PI * 2;
                const r = 120 + k * (380 + (i % 5) * 60);
                return <rect key={i} x={540 + Math.cos(a) * r} y={760 + Math.sin(a) * r + k * k * 300} width={18} height={10} fill={[AMBER, '#5fe08f', '#fff', TEAL2][i % 4]} transform={`rotate(${i * 37 + k * 360} ${540 + Math.cos(a) * r} ${760 + Math.sin(a) * r})`} opacity={1 - k} />;
              })}
            </svg>
          )}
          <AbsoluteFill style={{ background: '#fff', opacity: flash * 0.5 }} />
          <Vig s={0.55} />
        </AbsoluteFill>
      )}
      {vt >= M.why && vt < M.drill && (
        <AbsoluteFill>
          <Studio t={vt} />
          <Kinetic t={vt} at={M.why} until={M.drill} text="ليه؟" top={260} size={130} color={AMBER} />
          <div style={{ position: 'absolute', left: 50, right: 50, top: 450, display: 'flex', flexDirection: 'column', gap: 26, direction: 'rtl', fontFamily: font, zIndex: 20 }}>
            {d.why.map((w, i) => {
              const at = i === 0 ? M.why + 0.6 : M.why + (M.drill - M.why) * 0.45;
              const k = p(vt, at, 0.45, 'back');
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '24px 28px', borderRadius: 32, background: CREAM, border: `6px solid ${OUTL}`, boxShadow: '10px 12px 0 rgba(0,0,0,.4)', opacity: Math.min(1, k * 2), transform: `scale(${0.6 + 0.4 * k}) rotate(${i ? 1.5 : -1.5}deg)` }}>
                  <span style={{ fontSize: 76 }}>{w.icon}</span>
                  <span style={{ fontSize: 50, fontWeight: 900, color: TXT, lineHeight: 1.3 }}>{w.text}</span>
                </div>
              );
            })}
          </div>
          <HostBig vt={vt} f={f} env={env} top={1000} w={820} left={-150} keys={[{ at: -1, L: 'rest', R: 'pointUp' }, { at: M.why + 2.5, L: 'talk', R: 'rest' }]} />
          <Vig s={0.5} />
        </AbsoluteFill>
      )}
      {vt >= M.drill && vt < M.end && (
        <AbsoluteFill>
          <Studio t={vt} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 205, display: 'flex', justifyContent: 'center', zIndex: 30, opacity: p(vt, M.drill, 0.3) }}>
            <div style={{ padding: '10px 30px', borderRadius: 999, background: TEAL, border: `4px solid ${AMBER}`, color: '#fff', fontFamily: font, fontWeight: 900, fontSize: 38, direction: 'rtl', display: 'flex', alignItems: 'center', gap: 14 }}>
              <Img src={staticFile('ivra-logo-white.png')} style={{ height: 42 }} />
              نفس السؤال… في التدريب اليومي
            </div>
          </div>
          <div style={{ position: 'absolute', left: 470, top: 310, width: PW, height: PH, borderRadius: 70, background: '#0b0f0f', border: `6px solid ${OUTL}`, padding: 16, transform: `translateX(${(1 - p(vt, M.drill, 0.55, 'out4')) * 700}px)`, boxShadow: '0 30px 80px rgba(0,0,0,.6)' }}>
            <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 56, overflow: 'hidden', background: 'linear-gradient(180deg, #f4eee8, #e9f1ef)', direction: 'rtl', fontFamily: font }}>
              <div style={{ height: 70, background: TEAL, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 26px', color: '#fff', fontWeight: 800, fontSize: 22 }}>
                <span>IVRA</span>
                <span>9:41</span>
              </div>
              <div style={{ position: 'absolute', top: 90, left: 18, right: 18, bottom: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <Drill vt={vt} d={d} a={M.drill} b={M.end} />
              </div>
            </div>
          </div>
          <HostBig vt={vt} f={f} env={env} top={940} w={820} left={-170} keys={[{ at: -1, L: 'rest', R: 'point' }]} />
          <Vig s={0.5} />
        </AbsoluteFill>
      )}
      {vt >= M.end && (
        <AbsoluteFill>
          <Studio t={vt} warm />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 260, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, zIndex: 20 }}>
            <Img src={staticFile('ivra-logo-white.png')} style={{ width: 440, opacity: p(vt, M.end, 0.4), transform: `scale(${0.7 + 0.3 * p(vt, M.end, 0.6, 'back')})` }} />
            <div style={{ fontFamily: font, fontWeight: 900, fontSize: 78, color: '#fff', direction: 'rtl', opacity: p(vt, M.end + 0.8, 0.35) }}>
              جرّب <span style={{ color: AMBER }}>14 يوم</span> ببلاش
            </div>
            <div style={{ fontFamily: font, fontWeight: 800, fontSize: 52, color: '#fff', letterSpacing: 2, opacity: p(vt, M.end + 1.5, 0.35), padding: '6px 30px', borderRadius: 999, border: '3px solid rgba(255,255,255,.4)' }}>ivra.web.app</div>
            <div style={{ fontFamily: font, fontWeight: 800, fontSize: 40, color: AMBER, direction: 'rtl', opacity: p(vt, M.end + 2.2, 0.35), marginTop: 8 }}>سؤال جديد بكرة 👀</div>
          </div>
          <HostBig vt={vt} f={f} env={env} top={940} w={820} left={-150} keys={[{ at: -1, L: 'rest', R: 'wave' }]} wave brow="up" smile={1} />
          <Vig s={0.5} />
        </AbsoluteFill>
      )}
      <SeriesTag n={d.n} part="الإجابة" o={Math.min(1, (vt + V) * 4) * (vt < M.end ? 1 : 1 - p(vt, M.end, 0.3))} />
      {vt >= M.why && <Subs vt={vt} chunks={chunks} until={M.end} />}
      <Grain f={f} o={0.12} />

      <Sequence from={Math.round(V * WI_FPS)}><Audio src={staticFile(d.a.voice)} /></Sequence>
      <Sequence from={Math.round((M.reveal + V) * WI_FPS)}>
        <Audio src={staticFile('music.mp3')} trimBefore={84 * WI_FPS} volume={(fr) => { const tt = fr / WI_FPS + M.reveal; return (tt < M.end ? 0.12 : 0.24) * Math.min(1, fr / 6) * (1 - Math.max(0, (tt - (M.last + 1.6)) / 0.9)); }} />
      </Sequence>
      {sfxAt('riser.wav', -0.25, 0.25, 1.6)}
      {sfxAt('boom.wav', M.reveal, 0.55)}
      {sfxAt('ding.wav', M.reveal + 0.05, 0.4)}
      {sfxAt('whoosh.wav', M.why - 0.1, 0.3)}
      {sfxAt('pop.wav', M.why + 0.6, 0.35, 0.5)}
      {sfxAt('pop.wav', M.why + (M.drill - M.why) * 0.45, 0.35, 0.5)}
      {sfxAt('whoosh.wav', M.drill - 0.1, 0.3)}
      {sfxAt('shimmer.wav', M.end, 0.45)}
    </AbsoluteFill>
  );
};
