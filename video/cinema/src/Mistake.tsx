import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, win } from './lib';
import { font } from './components';
import { ME, POSES, Toon, WAITER, armsAt, blinkAt, type Look } from './Toon';
import { AMBER, CREAM, Grain, Halftone, Kinetic, OK, OUTL, RED, RestoBg, Studio, Subs, TEAL, TEAL2, TXT, Table, Vig, makeChunks, mouthFromEnv, type W } from './series/kit';

/* «غلطة مدير» — a ~25 s daily tip. The host names one common management habit, shows on a drawn scene why it
   fails, gives the concrete fix, sums it up in three chips, and closes softly (follow + IVRA, no hard sell).
   Data-driven (src/data/mistakeN.ts): the cut points come from the voice's word timestamps. */

export type MistakeData = {
  n: number;
  quote: string; // the habit, as said: «شد حيلك»
  hook: string; // kinetic line over the host
  bossLine: string; // what the manager says in the scene
  thought: string; // what the employee is left thinking
  result: string; // the outcome line
  bad: string;
  good: string;
  chips: [string, string, string];
  marks: { fix: string; chips: string; cta: string }; // first words that start each part
  voice: string;
  words: W[];
  env: number[];
};

export const MS_FPS = 30;
const V = 0.3;
const BOSS: Look = { skin: '#d29a74', skinShade: '#b07a56', hair: 'short', hairColor: '#3b3532', top: '#26324a', topShade: '#1a2335', inner: '#f2efe9', zip: true };

const find = (ws: W[], start: string, after = -1) => ws.find((w) => w.start > after && w.text.startsWith(start))?.start ?? 0;
export const msMarks = (d: MistakeData) => {
  const ws = d.words;
  const scene = ws[ws.findIndex((w) => /\.$/.test(w.text)) + 1].start;
  const fix = find(ws, d.marks.fix);
  const chips = find(ws, d.marks.chips, fix + 1.5);
  const cta = find(ws, d.marks.cta, chips);
  return { scene, fix, chips, cta, end: ws[ws.length - 1].end };
};
export const msDuration = (d: MistakeData) => Math.ceil((V + msMarks(d).end + 2.0) * MS_FPS);

const Tag: React.FC<{ d: MistakeData; o: number }> = ({ d, o }) => (
  <div style={{ position: 'absolute', top: 92, right: 44, opacity: o, display: 'flex', gap: 12, alignItems: 'center', direction: 'rtl', zIndex: 40 }}>
    <div style={{ padding: '10px 26px', borderRadius: 999, background: RED, color: '#fff', fontFamily: font, fontWeight: 900, fontSize: 36, border: `4px solid ${OUTL}` }}>غلطة مدير #{d.n}</div>
    <div style={{ padding: '10px 22px', borderRadius: 999, background: 'rgba(0,0,0,.55)', color: '#fff', fontFamily: font, fontWeight: 800, fontSize: 30, border: '3px solid rgba(255,255,255,.35)' }}>{d.quote}</div>
  </div>
);

const SpeechBubble: React.FC<{ vt: number; at: number; x: number; y: number; w: number; text: string; tail: 'left' | 'right'; think?: boolean; size?: number }> = ({ vt, at, x, y, w, text, tail, think, size = 58 }) => {
  const k = p(vt, at, 0.4, 'back');
  if (vt < at) return null;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, transform: `scale(${0.4 + 0.6 * k})`, transformOrigin: tail === 'left' ? '20% 100%' : '80% 100%', zIndex: 20 }}>
      <div style={{ background: think ? '#eef6f5' : '#fff', border: `6px ${think ? 'dashed' : 'solid'} ${OUTL}`, borderRadius: think ? 70 : 44, padding: '24px 32px', fontFamily: font, fontWeight: 900, fontSize: size, color: TXT, textAlign: 'center', direction: 'rtl', boxShadow: '10px 12px 0 rgba(0,0,0,.35)' }}>{text}</div>
      {think ? (
        <div style={{ position: 'absolute', bottom: -70, [tail === 'left' ? 'left' : 'right']: 80, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
          <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#eef6f5', border: `5px solid ${OUTL}` }} />
          <div style={{ width: 20, height: 20, borderRadius: '50%', background: '#eef6f5', border: `4px solid ${OUTL}` }} />
        </div>
      ) : (
        <svg width="70" height="60" style={{ position: 'absolute', bottom: -52, [tail === 'left' ? 'left' : 'right']: 70 }}>
          <path d={tail === 'left' ? 'M14,0 L4,56 L50,0' : 'M20,0 L66,56 L56,0'} fill="#fff" stroke={OUTL} strokeWidth={6} strokeLinejoin="round" />
          <rect x={8} y={-8} width={54} height={10} fill="#fff" />
        </svg>
      )}
    </div>
  );
};

const Host: React.FC<{ vt: number; f: number; env: number[]; keys: { at: number; L: string; R: string }[]; top: number; w: number; left: number; brow?: 'neutral' | 'up' | 'concern' | 'angry'; smile?: number; wave?: boolean }> = ({ vt, f, env, keys, top, w, left, brow = 'neutral', smile = 0.3, wave }) => {
  const arms = armsAt(vt, keys);
  const R = wave ? { ...arms.R, a2: arms.R.a2 + Math.sin(vt * 9) * 16 } : arms.R;
  const m = mouthFromEnv(env, vt, f);
  return (
    <div style={{ position: 'absolute', left, top }}>
      <Toon look={ME} w={w} face={{ mouth: m, blink: blinkAt(vt, 1), brow, smile }} L={arms.L} R={R} tilt={Math.sin(vt * 1.4) * 1.8 + m * 2.4} bob={Math.sin(vt * 2) * 4} />
    </div>
  );
};

const sfxAt = (name: string, t: number, vol: number, dur = 3) => (
  <Sequence from={Math.max(0, Math.round((t + V) * MS_FPS))} durationInFrames={Math.round(dur * MS_FPS)} key={name + t}>
    <Audio src={staticFile(`sfx/${name}`)} volume={vol} />
  </Sequence>
);

export const Mistake: React.FC<{ d: MistakeData }> = ({ d }) => {
  const f = useCurrentFrame();
  const vt = f / MS_FPS - V;
  const M = msMarks(d);
  const chunks = makeChunks(d.words);
  const env = d.words.length ? d.env : [];
  const loop = M.scene + (M.fix - M.scene) * 0.55;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1 · hook: the host names the habit */}
      {vt < M.scene && (
        <AbsoluteFill>
          <Studio t={vt} />
          <Kinetic t={vt} at={0} until={M.scene} text={d.hook} top={290} size={78} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 430, display: 'flex', justifyContent: 'center', zIndex: 26, opacity: p(vt, M.scene - 1.3, 0.2) }}>
            <div style={{ transform: `rotate(-5deg) scale(${2 - p(vt, M.scene - 1.3, 0.35, 'back')})`, padding: '14px 44px', border: `9px solid ${RED}`, borderRadius: 24, color: RED, background: 'rgba(10,10,10,.6)', fontFamily: font, fontWeight: 900, fontSize: 96 }}>❌ {d.quote}</div>
          </div>
          <Host vt={vt} f={f} env={env} top={720} w={980} left={50} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: 0.1, L: 'pointIn', R: 'rest' }, { at: M.scene - 1.4, L: 'shrug', R: 'shrug' }]} brow="concern" />
          <Vig s={0.6} />
        </AbsoluteFill>
      )}
      {/* 2 · the scene: the manager says it, the employee is left guessing, nothing changes */}
      {vt >= M.scene && vt < M.fix && (
        <AbsoluteFill style={{ overflow: 'hidden' }}>
          <AbsoluteFill style={{ transform: `scale(${lerp(1.02, 1.1, p(vt, M.scene, M.fix - M.scene, 'sine'))})`, transformOrigin: '540px 800px' }}>
            <RestoBg t={vt} mood={vt > loop ? 0.4 : 0} />
            <div style={{ position: 'absolute', left: -40, top: 520 }}>
              <Toon look={BOSS} w={600} face={{ mouth: vt < M.scene + 1.2 ? 0.5 + 0.3 * Math.sin(f * 1.7) : 0, blink: blinkAt(vt, 8), brow: 'angry', lookX: 0.8 }} L={POSES.rest} R={POSES.point} tilt={3} />
            </div>
            <div style={{ position: 'absolute', left: 560, top: 560 }}>
              <Toon look={WAITER} w={560} face={{ mouth: 0, blink: blinkAt(vt, 3), brow: 'concern', lookX: Math.sin(vt * 2.5) * 0.8, sweat: p(vt, M.scene + 1, 0.5) }} L={POSES.shrug} R={POSES.shrug} tilt={Math.sin(vt * 2) * 3} />
            </div>
            <Table top={1250} t={vt} />
          </AbsoluteFill>
          <SpeechBubble vt={vt} at={M.scene - 0.05} x={40} y={300} w={520} text={d.bossLine} tail="left" size={64} />
          <SpeechBubble vt={vt} at={M.scene + 1.1} x={520} y={380} w={520} text={d.thought} tail="right" think size={50} />
          {vt > loop && (
            <div style={{ position: 'absolute', left: 0, right: 0, top: 1000, display: 'flex', justifyContent: 'center', zIndex: 25 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 34px', borderRadius: 999, background: 'rgba(120,10,10,.85)', border: `5px solid ${RED}`, fontFamily: font, fontWeight: 900, fontSize: 52, color: '#fff', direction: 'rtl', transform: `scale(${0.6 + 0.4 * p(vt, loop, 0.4, 'back')})` }}>
                <span style={{ display: 'inline-block', transform: `rotate(${(vt - loop) * 360}deg)` }}>🔁</span>
                {d.result}
              </div>
            </div>
          )}
          <Halftone o={0.05} />
          <Vig s={0.6} />
        </AbsoluteFill>
      )}
      {/* 3 · the fix: before / after, then three chips */}
      {vt >= M.fix && vt < M.cta && (
        <AbsoluteFill>
          <Studio t={vt} warm />
          <div style={{ position: 'absolute', left: 50, right: 50, top: 250, display: 'flex', flexDirection: 'column', gap: 26, direction: 'rtl', fontFamily: font, zIndex: 20 }}>
            <div style={{ padding: '20px 28px', borderRadius: 30, background: 'rgba(255,255,255,.55)', border: `5px solid ${RED}`, opacity: p(vt, M.fix, 0.3), display: 'flex', alignItems: 'center', gap: 18 }}>
              <span style={{ fontSize: 60 }}>❌</span>
              <span style={{ fontSize: 56, fontWeight: 900, color: '#5a1a14', textDecoration: 'line-through', textDecorationColor: RED, textDecorationThickness: 6 }}>{d.bad}</span>
            </div>
            <div style={{ padding: '24px 28px', borderRadius: 32, background: CREAM, border: `6px solid ${OK}`, boxShadow: '10px 12px 0 rgba(0,0,0,.4)', opacity: p(vt, M.fix + 0.9, 0.3), transform: `scale(${0.7 + 0.3 * p(vt, M.fix + 0.9, 0.45, 'back')})`, display: 'flex', alignItems: 'center', gap: 18 }}>
              <span style={{ fontSize: 60 }}>✅</span>
              <span style={{ fontSize: 50, fontWeight: 900, color: TXT, lineHeight: 1.35 }}>{d.good}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 10 }}>
              {d.chips.map((c, i) => {
                const at = M.chips + i * ((M.cta - M.chips) / 3.2);
                const k = p(vt, at, 0.4, 'back');
                return <div key={i} style={{ padding: '14px 26px', borderRadius: 999, background: TEAL, border: `5px solid ${AMBER}`, color: '#fff', fontSize: 42, fontWeight: 900, opacity: Math.min(1, k * 2), transform: `scale(${0.5 + 0.5 * k})` }}>{c}</div>;
              })}
            </div>
          </div>
          <Host vt={vt} f={f} env={env} top={1000} w={820} left={-150} keys={[{ at: -1, L: 'rest', R: 'pointUp' }, { at: M.chips, L: 'talk', R: 'talk2' }]} brow="up" smile={0.6} />
          <Vig s={0.5} />
        </AbsoluteFill>
      )}
      {/* 4 · soft close */}
      {vt >= M.cta && (
        <AbsoluteFill>
          <Studio t={vt} warm />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 280, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, direction: 'rtl', fontFamily: font, zIndex: 20 }}>
            <div style={{ fontSize: 76, fontWeight: 900, color: '#fff', opacity: p(vt, M.cta, 0.3), transform: `scale(${0.7 + 0.3 * p(vt, M.cta, 0.4, 'back')})`, textShadow: '0 6px 0 rgba(0,0,0,.5)' }}>كل يوم غلطة… وحلها 🔔</div>
            <div style={{ padding: '12px 34px', borderRadius: 999, background: AMBER, border: `5px solid ${OUTL}`, fontSize: 50, fontWeight: 900, color: '#1a1206', opacity: p(vt, M.cta + 0.8, 0.3) }}>تابعني عشان غلطة بكرة</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 24, opacity: p(vt, M.cta + 2.2, 0.35) }}>
              <Img src={staticFile('ivra-logo-white.png')} style={{ height: 70 }} />
              <span style={{ fontSize: 42, fontWeight: 800, color: CREAM }}>· فريقك يتعلم كل يوم</span>
            </div>
            <div style={{ fontSize: 40, fontWeight: 800, color: '#fff', letterSpacing: 2, opacity: p(vt, M.cta + 2.6, 0.35) }}>ivra.web.app</div>
          </div>
          <Host vt={vt} f={f} env={env} top={940} w={820} left={-150} keys={[{ at: -1, L: 'rest', R: 'wave' }]} wave brow="up" smile={1} />
          <Vig s={0.5} />
        </AbsoluteFill>
      )}
      {[M.scene, M.fix, M.cta].map((c) => (
        <AbsoluteFill key={c} style={{ background: '#fff', opacity: Math.max(0, 1 - Math.abs(vt - c) / 0.06) * 0.45, pointerEvents: 'none' }} />
      ))}
      <Tag d={d} o={Math.min(1, (vt + V) * 4)} />
      {vt >= M.scene && vt < M.fix && (
        <div style={{ position: 'absolute', left: 40, top: 200, width: 190, height: 190, borderRadius: '50%', overflow: 'hidden', border: `7px solid ${AMBER}`, background: `radial-gradient(circle at 50% 35%, ${TEAL2}, ${TEAL} 70%)`, zIndex: 35, opacity: win(vt, M.scene, M.fix, 0.3, 0.2) }}>
          <div style={{ position: 'absolute', left: -30, top: -6 }}>
            <Toon look={ME} w={250} face={{ mouth: mouthFromEnv(env, vt, f), blink: blinkAt(vt, 2), brow: 'concern' }} L={POSES.rest} R={POSES.rest} />
          </div>
        </div>
      )}
      {vt < M.fix && <Subs vt={vt} chunks={chunks} until={M.fix} />}
      {vt >= M.cta && <Subs vt={vt} chunks={chunks} until={99} />}
      <Grain f={f} o={0.12} />

      <Sequence from={Math.round(V * MS_FPS)}><Audio src={staticFile(d.voice)} /></Sequence>
      <Sequence durationInFrames={Math.round((M.fix + V + 0.2) * MS_FPS)}>
        <Audio src={staticFile('music_bz2.mp3')} volume={(fr) => { const tt = fr / MS_FPS - V; return 0.11 * Math.min(1, fr / 10) * (1 - Math.max(0, (tt - (M.fix - 0.3)) / 0.4)); }} />
      </Sequence>
      <Sequence from={Math.round((M.fix + V) * MS_FPS)}>
        <Audio src={staticFile('music.mp3')} trimBefore={84 * MS_FPS} volume={(fr) => { const tt = fr / MS_FPS + M.fix; return (tt < M.cta ? 0.11 : 0.22) * Math.min(1, fr / 6) * (1 - Math.max(0, (tt - (M.end + 1.3)) / 0.7)); }} />
      </Sequence>
      {sfxAt('hit.wav', -0.25, 0.55)}
      {sfxAt('boom.wav', M.scene - 1.3, 0.4)}
      {sfxAt('whoosh.wav', M.scene - 0.1, 0.3)}
      {sfxAt('pop.wav', M.scene + 1.1, 0.35, 0.5)}
      {sfxAt('glitch.wav', loop, 0.25)}
      {sfxAt('shimmer.wav', M.fix, 0.3)}
      {sfxAt('ding.wav', M.fix + 0.9, 0.35)}
      {[0, 1, 2].map((i) => sfxAt('pop.wav', M.chips + i * ((M.cta - M.chips) / 3.2), 0.32, 0.5))}
      {sfxAt('whoosh.wav', M.cta - 0.1, 0.3)}
    </AbsoluteFill>
  );
};
