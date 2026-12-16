import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, win } from './lib';
import { font } from './components';
import { AMBER, Card, MUTED, OK, OUTL, RED, TEAL, TXT, makeChunks, type W } from './series/kit';
import WORDS_JSON from './data/paint1_words.json';

/* Painted-story format (pilot): AI-painted stills (Canva) with slow camera moves, quick cross-cuts,
   word-highlighted captions and an Egyptian voice with directed emotions (ElevenLabs v4 tags).
   Pilot story: "الكابتن اللي خمّن" — the captain guesses about nuts, the family never comes back;
   IVRA's menu reference (ingredients + allergens) and daily drill fix it. The story is a dramatisation. */

export const PT_FPS = 30;
const V = 0.3;
const WORDS = WORDS_JSON as W[];
const CHUNKS = makeChunks(WORDS);
export const PT_DURATION = Math.ceil((V + 42.1 + 2.6) * PT_FPS);

type Shot = { img: string; a: number; b: number; from: [number, number, number]; to: [number, number, number]; grade?: string };
// from/to = [scale, x%, y%] of the camera (x/y shift in % of frame)
const SHOTS: Shot[] = [
  { img: 'paint1/s02.png', a: -1, b: 3.15, from: [1.18, 0, 4], to: [1.06, 0, -2] },
  { img: 'paint1/s01.png', a: 3.15, b: 9.1, from: [1.05, 0, 0], to: [1.2, -6, 4] },
  { img: 'paint1/s03.png', a: 9.1, b: 14.8, from: [1.08, 0, 2], to: [1.26, 0, -3], grade: 'saturate(.9)' },
  { img: 'paint1/s04.png', a: 14.8, b: 17.25, from: [1.3, 0, 0], to: [1.08, 0, 0] },
  { img: 'paint1/s05.png', a: 17.25, b: 21.4, from: [1.06, 4, 0], to: [1.16, -4, -2], grade: 'saturate(.75) brightness(.92)' },
  { img: 'paint1/s06.png', a: 21.4, b: 24.25, from: [1.04, 0, 0], to: [1.22, 0, 4] },
  { img: 'paint1/s07.png', a: 24.25, b: 27.45, from: [1.05, 3, 0], to: [1.18, -3, 2] },
];
const SOL_A = 27.45;
const DRILL_A = 31.45;
const WEEK_A = 35.0;
const END_A = 39.62;

const Photo: React.FC<{ s: Shot; vt: number }> = ({ s, vt }) => {
  const k = p(vt, s.a, s.b - s.a + 0.4, 'sine');
  const sc = lerp(s.from[0], s.to[0], k);
  const x = lerp(s.from[1], s.to[1], k);
  const y = lerp(s.from[2], s.to[2], k);
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Img src={staticFile(s.img)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `translate(${x}%, ${y}%) scale(${sc})`, filter: s.grade }} />
    </AbsoluteFill>
  );
};

/* captions like the reference: big white words with a dark outline, the spoken word turns amber */
const Caption: React.FC<{ vt: number; until: number }> = ({ vt, until }) => {
  const c = CHUNKS.find((x) => vt >= x.a - 0.05 && vt < x.b);
  if (!c || vt > until) return null;
  const k = p(vt, c.a - 0.05, 0.14, 'out');
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top: 1330, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 18px', direction: 'rtl', opacity: k, transform: `scale(${0.92 + 0.08 * k})`, zIndex: 40 }}>
      {c.words.map((w, i) => {
        const on = vt >= w.start - 0.03;
        const now = on && vt < w.end + 0.08;
        return (
          <span key={i} style={{ fontFamily: font, fontWeight: 900, fontSize: 74, lineHeight: 1.25, color: now ? AMBER : on ? '#fff' : 'rgba(255,255,255,.55)', WebkitTextStroke: '3px #000', paintOrder: 'stroke fill', textShadow: '0 5px 14px rgba(0,0,0,.85)' }}>{w.text.replace(/[«»]/g, '')}</span>
        );
      })}
    </div>
  );
};

/* IVRA screens on a phone over the blurred painting */
const ScrMenu: React.FC<{ vt: number }> = ({ vt }) => (
  <>
    <div style={{ fontSize: 22, fontWeight: 800, color: TEAL }}>المنيو المرجعي</div>
    <div style={{ fontSize: 38, fontWeight: 900, color: TXT }}>سلطة تاي بالفراخ</div>
    <Card>
      <div style={{ fontSize: 22, fontWeight: 800, color: MUTED }}>المكونات</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        {['خس', 'فراخ', 'جزر', 'صوص سوداني', 'سمسم'].map((x, i) => (
          <span key={i} style={{ padding: '5px 14px', borderRadius: 999, background: i >= 3 ? '#fff1d6' : '#e6f1ef', color: i >= 3 ? '#8a5a00' : TEAL, fontSize: 23, fontWeight: 800, opacity: p(vt, SOL_A + 1.2 + i * 0.12, 0.3) }}>{x}</span>
        ))}
      </div>
    </Card>
    <Card style={{ background: '#fff4f2', border: `3px solid ${RED}`, opacity: p(vt, SOL_A + 2.0, 0.3), transform: `scale(${0.9 + 0.1 * p(vt, SOL_A + 2.0, 0.4, 'back')})` }}>
      <div style={{ fontSize: 26, fontWeight: 900, color: RED }}>⚠️ مسببات الحساسية</div>
      <div style={{ fontSize: 36, fontWeight: 900, color: TXT, marginTop: 4 }}>فول سوداني · سمسم</div>
      <div style={{ display: 'inline-block', marginTop: 10, padding: '6px 16px', borderRadius: 999, background: '#e3f4ea', color: OK, fontSize: 22, fontWeight: 900 }}>✓ متحقق من الشيف</div>
    </Card>
    <Card style={{ background: '#fff8e6', border: '2px solid rgba(245,166,35,.6)', opacity: p(vt, SOL_A + 2.9, 0.3) }}>
      <div style={{ fontSize: 24, fontWeight: 800, color: '#8a5a00', lineHeight: 1.45 }}>مش متأكد؟ متأكدش للضيف — ارجع للمطبخ.</div>
    </Card>
  </>
);
const OPTS = ['مفيش أي حاجة', 'فول سوداني وسمسم', 'جلوتين بس', 'لبن'];
const ScrDrill: React.FC<{ vt: number }> = ({ vt }) => {
  const left = Math.max(0, 20 - Math.floor((vt - DRILL_A) * 4));
  const picked = vt > DRILL_A + 1.55;
  const reveal = vt > DRILL_A + 1.85;
  const lesson = p(vt, DRILL_A + 2.1, 0.5, 'out4');
  return (
    <>
      <div style={{ fontSize: 22, fontWeight: 800, color: TEAL }}>تدريب النهارده · كابتن</div>
      <div style={{ fontSize: 34, fontWeight: 900, color: TXT }}>سؤال 2 من 5</div>
      <Card style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ position: 'relative', width: 84, height: 84, flexShrink: 0 }}>
          <svg width="84" height="84"><circle cx="42" cy="42" r="34" stroke="#e3ebe9" strokeWidth="10" fill="none" /><circle cx="42" cy="42" r="34" stroke={left < 8 ? RED : AMBER} strokeWidth="10" fill="none" strokeDasharray={214} strokeDashoffset={214 * (1 - left / 20)} transform="rotate(-90 42 42)" strokeLinecap="round" /></svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, fontWeight: 900, color: TXT }}>{left}</div>
        </div>
        <div style={{ fontSize: 27, fontWeight: 900, color: TXT, lineHeight: 1.35 }}>«سلطة التاي» فيها إيه من مسببات الحساسية؟</div>
      </Card>
      {OPTS.map((o, i) => {
        const wrong = i === 0;
        const right = i === 1;
        return (
          <Card key={i} style={{ padding: '14px 18px', background: reveal && right ? '#e3f4ea' : picked && wrong ? '#ffe3e0' : 'rgba(255,255,255,.9)', border: `2.5px solid ${reveal && right ? OK : picked && wrong ? RED : 'rgba(0,82,79,.12)'}`, display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 26, fontWeight: 800, color: TXT }}>{o}</span>
            {reveal && right && <span style={{ fontSize: 28, fontWeight: 900, color: OK }}>✓</span>}
            {picked && wrong && <span style={{ fontSize: 28, fontWeight: 900, color: RED }}>✗</span>}
          </Card>
        );
      })}
      <div style={{ position: 'absolute', left: 14, right: 14, bottom: 18, padding: '20px 22px', borderRadius: 28, background: '#fff', boxShadow: '0 -10px 40px rgba(0,0,0,.18)', borderTop: `8px solid ${TEAL}`, transform: `translateY(${(1 - lesson) * 420}px)` }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: TEAL }}>الدرس · في ساعتها</div>
        <div style={{ fontSize: 28, fontWeight: 900, color: TXT, marginTop: 4, lineHeight: 1.3 }}>مسببات الحساسية في المنيو… وإزاي ترد على الضيف</div>
      </div>
    </>
  );
};

const Solution: React.FC<{ vt: number }> = ({ vt }) => {
  const inK = p(vt, SOL_A, 0.6, 'out4');
  const drill = vt >= DRILL_A;
  const sw = p(vt, DRILL_A, 0.4, 'out4');
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ overflow: 'hidden' }}>
        <Img src={staticFile('paint1/s07.png')} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${lerp(1.2, 1.3, p(vt, SOL_A, 8, 'sine'))})`, filter: 'blur(14px) brightness(.55)' }} />
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 120, display: 'flex', justifyContent: 'center', opacity: p(vt, SOL_A + 0.1, 0.3) }}>
        <div style={{ padding: '10px 30px', borderRadius: 999, background: TEAL, border: `4px solid ${AMBER}`, color: '#fff', fontFamily: font, fontWeight: 900, fontSize: 38, direction: 'rtl', display: 'flex', alignItems: 'center', gap: 14 }}>
          <Img src={staticFile('ivra-logo-white.png')} style={{ height: 42 }} />
          {drill ? 'تدريب كل يوم · والدرس في ساعتها' : 'كل طبق بمكوناته والحساسية'}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 260, top: 230, width: 560, height: 1060, borderRadius: 70, background: '#0b0f0f', border: `6px solid ${OUTL}`, padding: 16, transform: `translateY(${(1 - inK) * 900}px) rotate(${(1 - inK) * -6}deg)`, boxShadow: '0 40px 100px rgba(0,0,0,.7)' }}>
        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 56, overflow: 'hidden', background: 'linear-gradient(180deg, #f4eee8, #e9f1ef)', direction: 'rtl', fontFamily: font }}>
          <div style={{ height: 70, background: TEAL, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 26px', color: '#fff', fontWeight: 800, fontSize: 22 }}>
            <span>IVRA</span>
            <span>9:41</span>
          </div>
          <div style={{ position: 'absolute', top: 90, left: 18, right: 18, bottom: 0, display: 'flex', flexDirection: 'column', gap: 14, transform: `translateX(${drill ? (1 - sw) * -600 : 0}px)` }}>
            {drill ? <ScrDrill vt={vt} /> : <ScrMenu vt={vt} />}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Week: React.FC<{ vt: number }> = ({ vt }) => {
  const k = p(vt, WEEK_A, END_A - WEEK_A + 0.4, 'sine');
  const title = win(vt, WEEK_A, WEEK_A + 1.4, 0.15, 0.3);
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Img src={staticFile('paint1/s01.png')} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `translate(-12%, ${lerp(10, 7, k)}%) scale(${lerp(1.6, 1.7, k)})`, transformOrigin: '78% 30%', filter: 'brightness(1.08) saturate(1.1) sepia(.12)' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(circle at 60% 35%, rgba(255,200,120,.25), transparent 60%)' }} />
      {vt >= 36.85 && (
        <div style={{ position: 'absolute', left: 50, right: 50, top: 250, opacity: p(vt, 36.85, 0.25), transform: `scale(${0.6 + 0.4 * p(vt, 36.85, 0.4, 'back')})`, transformOrigin: '80% 100%' }}>
          <div style={{ background: '#effaf3', border: `6px solid ${OUTL}`, borderRadius: 44, padding: '24px 30px', fontFamily: font, fontWeight: 900, fontSize: 50, color: TXT, textAlign: 'center', direction: 'rtl', boxShadow: '10px 12px 0 rgba(0,0,0,.4)' }}>أيوه يا فندم، فيه سوداني… أرشّحلك ده بداله 👌</div>
        </div>
      )}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1180, display: 'flex', justifyContent: 'center', opacity: p(vt, 38.4, 0.3) }}>
        <div style={{ padding: '14px 34px', borderRadius: 999, background: OK, color: '#fff', fontFamily: font, fontWeight: 900, fontSize: 50, border: `5px solid ${OUTL}`, transform: `scale(${0.6 + 0.4 * p(vt, 38.4, 0.4, 'back')})` }}>الضيف اطمّن ✓</div>
      </div>
      {title > 0 && (
        <AbsoluteFill style={{ background: `rgba(0,0,0,${0.55 * title})`, alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ fontFamily: font, fontWeight: 900, fontSize: 140, color: '#fff', direction: 'rtl', opacity: title, WebkitTextStroke: '4px #000', paintOrder: 'stroke fill', transform: `scale(${1.25 - 0.25 * p(vt, WEEK_A, 0.5, 'out4')})` }}>بعد أسبوع…</div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

const End: React.FC<{ vt: number }> = ({ vt }) => (
  <AbsoluteFill style={{ overflow: 'hidden' }}>
    <Img src={staticFile('paint1/s02.png')} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${lerp(1.1, 1.2, p(vt, END_A, 5, 'sine'))})`, filter: 'blur(6px) brightness(.45)' }} />
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,40,38,.55), rgba(0,0,0,.6))' }} />
    <div style={{ position: 'absolute', left: 0, right: 0, top: 640, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26 }}>
      <Img src={staticFile('ivra-logo-white.png')} style={{ width: 480, opacity: p(vt, END_A, 0.4), transform: `scale(${0.7 + 0.3 * p(vt, END_A, 0.6, 'back')})` }} />
      <div style={{ fontFamily: font, fontWeight: 900, fontSize: 80, color: '#fff', direction: 'rtl', opacity: p(vt, END_A + 0.6, 0.35) }}>
        جرّب <span style={{ color: AMBER }}>14 يوم</span> ببلاش
      </div>
      <div style={{ fontFamily: font, fontWeight: 800, fontSize: 52, color: '#fff', letterSpacing: 2, padding: '6px 30px', borderRadius: 999, border: '3px solid rgba(255,255,255,.4)', opacity: p(vt, END_A + 1.3, 0.35) }}>ivra.web.app</div>
    </div>
  </AbsoluteFill>
);

const Grain: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ opacity: 0.1, mixBlendMode: 'overlay', pointerEvents: 'none' }}>
    <svg width="100%" height="100%">
      <filter id={`pg${f % 3}`}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={f % 7} /></filter>
      <rect width="100%" height="100%" filter={`url(#pg${f % 3})`} />
    </svg>
  </AbsoluteFill>
);

const sfx = (name: string, t: number, vol: number, dur = 3) => (
  <Sequence from={Math.max(0, Math.round((t + V) * PT_FPS))} durationInFrames={Math.round(dur * PT_FPS)} key={name + t}>
    <Audio src={staticFile(`sfx/${name}`)} volume={vol} />
  </Sequence>
);

export const Painted: React.FC = () => {
  const f = useCurrentFrame();
  const vt = f / PT_FPS - V;
  const cur = SHOTS.findIndex((s) => vt >= s.a && vt < s.b);
  const peanut = vt >= 16.44 && vt < 17.25;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {SHOTS.map((s, i) => {
        // each shot fades in over the previous one for 0.25 s
        if (i !== cur && !(i === cur - 1 && vt < s.b + 0.25)) return null;
        const o = i === cur ? p(vt, s.a, 0.25) : 1;
        return (
          <AbsoluteFill key={i} style={{ opacity: i === cur ? (i === 0 ? 1 : o) : 1, zIndex: i === cur ? 2 : 1 }}>
            <Photo s={s} vt={vt} />
          </AbsoluteFill>
        );
      })}
      {vt >= SOL_A && vt < WEEK_A && <AbsoluteFill style={{ opacity: p(vt, SOL_A, 0.3), zIndex: 5 }}><Solution vt={vt} /></AbsoluteFill>}
      {vt >= WEEK_A && vt < END_A && <AbsoluteFill style={{ zIndex: 5 }}><Week vt={vt} /></AbsoluteFill>}
      {vt >= END_A && <AbsoluteFill style={{ opacity: p(vt, END_A, 0.3), zIndex: 6 }}><End vt={vt} /></AbsoluteFill>}
      {/* the nuts moment: red pulse + stamp */}
      {peanut && (
        <AbsoluteFill style={{ zIndex: 7 }}>
          <AbsoluteFill style={{ background: RED, opacity: 0.18 + 0.12 * Math.sin((vt - 16.44) * 16), mixBlendMode: 'multiply' }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 420, display: 'flex', justifyContent: 'center' }}>
            <div style={{ transform: `rotate(-6deg) scale(${2 - p(vt, 16.44, 0.3, 'back')})`, padding: '12px 44px', border: `9px solid ${RED}`, borderRadius: 24, color: RED, background: 'rgba(10,10,10,.6)', fontFamily: font, fontWeight: 900, fontSize: 120 }}>سوداني!</div>
          </div>
        </AbsoluteFill>
      )}
      {/* the one-star review */}
      {vt >= 22.4 && vt < 24.25 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1120, display: 'flex', justifyContent: 'center', zIndex: 7 }}>
          <div style={{ display: 'flex', gap: 10, padding: '16px 30px', borderRadius: 26, background: 'rgba(0,0,0,.65)', border: '3px solid rgba(255,255,255,.3)', transform: `scale(${0.6 + 0.4 * p(vt, 22.4, 0.35, 'back')})` }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} style={{ fontSize: 86, color: i === 0 ? AMBER : 'rgba(255,255,255,.25)', transform: `scale(${i === 0 ? 0.6 + 0.4 * p(vt, 23.1, 0.3, 'back') : 1})`, display: 'inline-block' }}>★</span>
            ))}
          </div>
        </div>
      )}
      {/* vignette, grain, cut flashes */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 50%, rgba(0,0,0,.65) 100%)', zIndex: 8, pointerEvents: 'none' }} />
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, transparent 58%, rgba(0,0,0,.55) 82%)', zIndex: 8, pointerEvents: 'none', opacity: vt < END_A ? 1 : 0 }} />
      {vt < SOL_A && (
        <div style={{ position: 'absolute', top: 90, right: 44, zIndex: 9, fontFamily: font, fontWeight: 700, fontSize: 26, color: '#fff', background: 'rgba(0,0,0,.45)', padding: '4px 16px', borderRadius: 10, opacity: 0.85 }}>قصة تمثيلية</div>
      )}
      <div style={{ zIndex: 10, position: 'absolute', inset: 0 }}>
        <Caption vt={vt} until={END_A - 0.05} />
      </div>
      <Grain f={f} />

      <Sequence from={Math.round(V * PT_FPS)}><Audio src={staticFile('paint1/voice.mp3')} /></Sequence>
      <Sequence durationInFrames={Math.round((SOL_A + V + 0.3) * PT_FPS)}>
        <Audio src={staticFile('music_bz2.mp3')} volume={(fr) => { const tt = fr / PT_FPS - V; return 0.13 * Math.min(1, fr / 12) * (1 - Math.max(0, (tt - (SOL_A - 0.3)) / 0.5)); }} />
      </Sequence>
      <Sequence from={Math.round((SOL_A + V) * PT_FPS)}>
        <Audio src={staticFile('music.mp3')} trimBefore={84 * PT_FPS} volume={(fr) => { const tt = fr / PT_FPS + SOL_A; return (tt < END_A ? 0.12 : 0.24) * Math.min(1, fr / 8) * (1 - Math.max(0, (tt - 43.4) / 0.9)); }} />
      </Sequence>
      {SHOTS.slice(1).map((s) => sfx('whoosh.wav', s.a - 0.12, 0.22))}
      {sfx('boom.wav', 16.44, 0.5)}
      {sfx('glitch.wav', 16.5, 0.25)}
      {sfx('hit.wav', 23.1, 0.4)}
      {sfx('shimmer.wav', SOL_A, 0.35)}
      {sfx('ding.wav', SOL_A + 2.0, 0.3)}
      {sfx('pop.wav', DRILL_A + 1.55, 0.3, 0.5)}
      {sfx('ding.wav', DRILL_A + 1.85, 0.3)}
      {sfx('whoosh.wav', WEEK_A - 0.1, 0.3)}
      {sfx('pop.wav', 36.85, 0.35, 0.5)}
      {sfx('ding.wav', 38.4, 0.35)}
      {sfx('shimmer.wav', END_A, 0.45)}
    </AbsoluteFill>
  );
};
