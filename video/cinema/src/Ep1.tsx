import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, win } from './lib';
import { font } from './components';
import { KID, ME, MOM, POSES, Toon, WAITER, armsAt, blinkAt } from './Toon';
import ENV from './ep1_env.json';
import { AMBER, Bubble, Card, CREAM, Grain, Halftone, Kinetic, MUTED, OK, OUTL, RED, RestoBg, Stamp, Studio, Subs, TEAL, TEAL2, TXT, Table, Vig, makeChunks, type W } from './series/kit';

/* IVRA story series · Episode 1 · "الضيف اللي مرجعش" (54 s, vertical).
   Host = the owner as a code-drawn cartoon, voiced by Anas (ep1/voice.mp3, 50.1 s, starts at V).
   Hook (open loop + loss) → story (allergy question, the waiter guesses) → cost (family gone, 1-star, rating drops)
   → reframe ("the waiter isn't bad, nobody taught him") → IVRA: menu reference with verified allergens
   + daily drill with the lesson right after a wrong answer → payoff a week later → CTA + comment question.
   The story is a dramatisation and is labelled as such on screen. */

export const EP_FPS = 30;
export const EP_DURATION = 54 * EP_FPS;
const V = 0.35;


/* ── voice timing ── */
const WORDS: W[] = [
  ['ويتر', 0.08, 0.48], ['قال', 0.56, 0.72], ['كلمة', 0.8, 1.2], ['واحدة…', 1.28, 2.08], ['والمطعم', 2.16, 2.72], ['خسر', 3.04, 3.36], ['عيلة', 3.4, 3.68], ['كاملة.', 3.76, 4.16],
  ['ست', 4.64, 4.88], ['قاعدة', 4.96, 5.2], ['مع', 5.28, 5.36], ['ابنها…', 5.44, 6.16], ['سألت:', 6.32, 6.72], ['الطبق', 6.96, 7.36], ['ده', 7.48, 7.6], ['فيه', 7.76, 7.893], ['مكسرات؟', 7.947, 8.56], ['ابني', 8.8, 9.04], ['عنده', 9.12, 9.24], ['حساسية.', 9.28, 9.84],
  ['الويتر', 10.24, 10.64], ['مكانش', 10.8, 11.04], ['عارف…', 11.16, 11.76], ['وبدل', 11.8, 12.08], ['ما', 12.12, 12.16], ['يسأل،', 12.28, 12.64], ['قال:', 12.88, 13.2], ['لأ', 13.52, 13.72], ['يا', 13.76, 13.84], ['فندم…', 13.88, 14.4], ['مظنش.', 14.44, 15.04],
  ['الطبق', 15.36, 15.68], ['نزل…', 15.76, 16.4], ['وفيه', 16.48, 16.64], ['سوداني.', 16.76, 17.32],
  ['الولد', 17.52, 17.84], ['اتلحق', 17.92, 18.24], ['على', 18.32, 18.4], ['خير…', 18.48, 19.12], ['بس', 19.2, 19.28], ['العيلة', 19.36, 19.68], ['قامت،', 19.72, 20.32], ['ومش', 20.4, 20.56], ['راجعة', 20.64, 20.88], ['تاني.', 20.92, 21.52], ['وكتبت', 21.6, 22], ['ريفيو:', 22.08, 22.8], ['نجمة', 22.88, 23.16], ['واحدة.', 23.2, 23.64],
  ['وبصراحة؟', 23.893, 24.4], ['الويتر', 24.64, 24.96], ['مش', 25.04, 25.2], ['وحش!', 25.32, 25.6], ['محدش', 25.84, 26.16], ['علّمه', 26.24, 26.48], ['المنيو…', 26.56, 27.04], ['ولا', 27.16, 27.28], ['حد', 27.4, 27.52], ['قاله:', 27.6, 28], ['لو', 28.08, 28.16], ['مش', 28.24, 28.32], ['متأكد،', 28.36, 29.04], ['ارجع', 29.12, 29.36], ['للمطبخ.', 29.4, 30.04],
  ['علشان', 30.16, 30.48], ['كده', 30.56, 30.72], ['في', 30.8, 30.88], ['إيفرا:', 30.92, 31.36], ['كل', 31.48, 31.6], ['طبق', 31.68, 31.92], ['بمكوناته', 32, 32.64], ['والحساسية…', 32.72, 33.44], ['في', 33.48, 33.52], ['موبايل', 33.6, 33.92], ['كل', 34.08, 34.32], ['ويتر.', 34.4, 34.88],
  ['وتدريب', 34.92, 35.36], ['كل', 35.44, 35.68], ['يوم:', 35.76, 36.16], ['خمس', 36.28, 36.4], ['أسئلة،', 36.48, 37.04], ['عشرين', 37.16, 37.44], ['ثانية…', 37.52, 38], ['ولو', 38.08, 38.24], ['غلط،', 38.36, 38.72], ['الدرس', 38.8, 39.12], ['يظهرله', 39.2, 39.56], ['في', 39.6, 39.64], ['ساعتها.', 39.68, 40.24],
  ['بعد', 40.36, 40.48], ['أسبوع…', 40.52, 41.2], ['نفس', 41.32, 41.44], ['الويتر:', 41.52, 42.08], ['أيوه', 42.107, 42.347], ['يا', 42.373, 42.4], ['فندم،', 42.48, 42.88], ['فيه', 42.92, 43], ['سوداني…', 43.04, 43.6], ['أرشّحلك', 43.68, 44.08], ['ده', 44.16, 44.24], ['بداله.', 44.32, 44.88],
  ['إيفرا.', 44.933, 45.44], ['جرّب', 45.52, 45.76], ['أربعتاشر', 45.8, 46.32], ['يوم', 46.4, 46.56], ['ببلاش…', 46.6, 47.2], ['وقولّي', 47.28, 47.52], ['في', 47.56, 47.6], ['الكومنت:', 47.68, 48.24], ['إنت', 48.28, 48.48], ['كنت', 48.52, 48.72], ['هتعمل', 48.76, 49.12], ['إيه', 49.16, 49.28], ['مع', 49.32, 49.36], ['الويتر', 49.44, 49.76], ['ده؟', 49.84, 50.16],
].map(([text, start, end]) => ({ text: text as string, start: start as number, end: end as number }));

const CHUNKS = makeChunks(WORDS);

/* character quote windows (voice time): these mouths move instead of the host's */
const MOM_Q: [number, number] = [6.9, 9.9];
const WAITER_Q: [number, number] = [13.48, 15.1];
const WAITER_Q2: [number, number] = [42.05, 44.92];
const inW = (vt: number, w: [number, number]) => vt >= w[0] && vt <= w[1];

const envAt = (vt: number) => {
  const i = Math.round(vt * EP_FPS);
  if (i < 0 || i >= ENV.length) return 0;
  return (ENV as number[])[i];
};
const mouthFrom = (vt: number, f: number) => {
  const e = envAt(vt);
  const m = Math.max(0, Math.min(1, (e - 0.1) * 1.35));
  return m * (0.78 + 0.22 * Math.sin(f * 1.9));
};

/* ── HUD ── */
const Hud: React.FC<{ t: number; vt: number; f: number }> = ({ t, vt, f }) => {
  const storyOn = vt >= 4.35 && vt < 30.1;
  const dropped = vt >= 23.15;
  const k = p(vt, 23.15, 0.6, 'out');
  const val = dropped ? lerp(4.6, 4.1, k) : 4.6;
  const shake = dropped && vt < 23.7 ? Math.sin(f * 2.3) * 10 * (1 - k) : 0;
  const o = win(vt, 4.35, 30.1, 0.3, 0.3);
  const epO = Math.min(1, t * 4) * (vt < 44.9 ? 1 : 1 - p(vt, 44.9, 0.3));
  return (
    <>
      <div style={{ position: 'absolute', top: 92, right: 44, opacity: epO, display: 'flex', gap: 12, alignItems: 'center', direction: 'rtl', zIndex: 40 }}>
        <div style={{ padding: '10px 26px', borderRadius: 999, background: AMBER, color: '#1a1206', fontFamily: font, fontWeight: 900, fontSize: 36, border: `4px solid ${OUTL}` }}>الحلقة 1</div>
        <div style={{ padding: '10px 22px', borderRadius: 999, background: 'rgba(0,0,0,.55)', color: '#fff', fontFamily: font, fontWeight: 800, fontSize: 28, border: '3px solid rgba(255,255,255,.35)' }}>الضيف اللي مرجعش</div>
      </div>
      {storyOn && (
        <div style={{ position: 'absolute', top: 186, right: 44, opacity: o * 0.85, fontFamily: font, fontWeight: 700, fontSize: 24, color: '#fff', background: 'rgba(0,0,0,.45)', padding: '4px 16px', borderRadius: 10, zIndex: 40 }}>قصة تمثيلية</div>
      )}
      {o > 0 && (
        <div style={{ position: 'absolute', top: 92, left: 44, opacity: o, transform: `translateX(${shake}px)`, zIndex: 40, display: 'flex', alignItems: 'center', gap: 14, padding: '10px 24px', borderRadius: 22, background: dropped ? 'rgba(120,10,10,.8)' : 'rgba(0,0,0,.6)', border: `4px solid ${dropped ? RED : 'rgba(255,255,255,.4)'}` }}>
          <span style={{ fontSize: 44 }}>⭐</span>
          <div style={{ direction: 'rtl' }}>
            <div style={{ fontFamily: font, fontWeight: 900, fontSize: 52, color: dropped ? '#ffd0cc' : '#fff', lineHeight: 1 }}>{val.toFixed(1)}</div>
            <div style={{ fontFamily: font, fontWeight: 700, fontSize: 22, color: 'rgba(255,255,255,.75)' }}>تقييم المطعم</div>
          </div>
          {dropped && <span style={{ fontFamily: font, fontWeight: 900, fontSize: 40, color: RED, opacity: k }}>▼</span>}
        </div>
      )}
    </>
  );
};

/* host inside a circle (narrator) during the story */
const Pip: React.FC<{ vt: number; f: number; on: [number, number][] }> = ({ vt, f, on }) => {
  const o = Math.max(...on.map(([a, b]) => win(vt, a, b, 0.3, 0.25)));
  if (o <= 0) return null;
  const narr = !inW(vt, MOM_Q) && !inW(vt, WAITER_Q) && !inW(vt, WAITER_Q2);
  const m = narr ? mouthFrom(vt, f) : 0;
  return (
    <div style={{ position: 'absolute', left: 40, top: 200, width: 210, height: 210, borderRadius: '50%', overflow: 'hidden', border: `7px solid ${AMBER}`, background: `radial-gradient(circle at 50% 35%, ${TEAL2}, ${TEAL} 70%)`, opacity: o, transform: `scale(${0.6 + 0.4 * o})`, boxShadow: '0 10px 30px rgba(0,0,0,.5)', zIndex: 35 }}>
      <div style={{ position: 'absolute', left: -34, top: -8 }}>
        <Toon look={ME} w={278} face={{ mouth: m, blink: blinkAt(vt, 2), brow: vt > 15 && vt < 23.7 ? 'concern' : 'neutral', lookX: narr ? 0 : 0.6 }} L={POSES.rest} R={POSES.rest} tilt={Math.sin(vt * 1.4) * 2 + m * 2} />
      </div>
    </div>
  );
};

const HOST_POSES_HOOK = [
  { at: 0, L: 'rest', R: 'rest' },
  { at: 0.4, L: 'talk', R: 'rest' },
  { at: 2.1, L: 'talk2', R: 'shrug' },
  { at: 3.3, L: 'pointIn', R: 'rest' },
];

const Hook: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const arms = armsAt(vt, HOST_POSES_HOOK);
  const m = mouthFrom(vt, f);
  const push = lerp(1, 1.06, p(vt, -0.35, 4.7, 'sine'));
  return (
    <AbsoluteFill>
      <Studio t={vt} />
      <Kinetic t={vt} at={0.05} until={4.5} text="ويتر قال كلمة واحدة…" top={300} size={92} />
      <Kinetic t={vt} at={2.1} until={4.5} text="والمطعم خسر عيلة كاملة" top={420} size={80} color={RED} />
      <div style={{ position: 'absolute', left: 50, top: 700, transform: `scale(${push})`, transformOrigin: '50% 30%' }}>
        <Toon look={ME} w={980} face={{ mouth: m, blink: blinkAt(vt), brow: vt > 2.1 ? 'concern' : 'neutral' }} L={arms.L} R={arms.R} tilt={Math.sin(vt * 1.3) * 1.6 + m * 2.5} bob={Math.sin(vt * 2) * 4} />
      </div>
      <Vig s={0.6} />
    </AbsoluteFill>
  );
};

/* the restaurant with camera moves; used for the ask, the guess and the payoff */
const Restaurant: React.FC<{ vt: number; f: number; phase: 'ask' | 'week' }> = ({ vt, f, phase }) => {
  const ask = phase === 'ask';
  // camera: wide → push on the waiter at 10.15
  const push = ask ? p(vt, 10.05, 0.7, 'inOut') : p(vt, 41.9, 0.8, 'inOut') * 0.45;
  const s = lerp(ask ? 1.02 : 1.06, ask ? 1.85 : 1.5, push) + (ask ? (vt - 4.35) * 0.004 : 0);
  const cx = lerp(540, ask ? 800 : 720, push);
  const cy = lerp(960, ask ? 760 : 840, push);
  const momTalk = inW(vt, MOM_Q);
  const wTalk = inW(vt, ask ? WAITER_Q : WAITER_Q2);
  const nervous = ask && vt > 10.2 && vt < 15.4;
  const lookAway = nervous && vt < 13.4 ? Math.sin(vt * 5) * 0.9 : 0;
  const waiterArms = ask
    ? armsAt(vt, [
        { at: 0, L: 'note', R: 'rest' },
        { at: 13.4, L: 'note', R: 'talk2' },
      ])
    : armsAt(vt, [
        { at: 0, L: 'note', R: 'rest' },
        { at: 42.0, L: 'note', R: 'talk' },
        { at: 43.6, L: 'note', R: 'talk2' },
      ]);
  const momArms = ask ? armsAt(vt, [{ at: 0, L: 'rest', R: 'rest' }, { at: 6.95, L: 'talk', R: 'rest' }, { at: 8.7, L: 'shrug', R: 'rest' }]) : armsAt(vt, [{ at: 0, L: 'rest', R: 'rest' }, { at: 44.0, L: 'thumb', R: 'rest' }]);
  const notepad = (
    <g transform="translate(20 -10) rotate(-10)">
      <rect x={-40} y={-70} width={80} height={100} rx={6} fill="#fff" stroke={OUTL} strokeWidth={4} />
      <path d="M-28,-48 H28 M-28,-30 H20 M-28,-12 H26" stroke="#9aa" strokeWidth={4} />
    </g>
  );
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${540 - cx}px, ${960 - cy}px) scale(${s})`, transformOrigin: `${cx}px ${cy}px` }}>
        <RestoBg t={vt} mood={ask ? p(vt, 10.3, 2, 'sine') * 0.6 : 0} />
        <div style={{ position: 'absolute', left: -30, top: 600 }}>
          <Toon look={MOM} w={520} face={{ mouth: momTalk ? mouthFrom(vt, f) : 0, blink: blinkAt(vt, 5), brow: ask ? (vt > 6.9 ? 'concern' : 'neutral') : 'neutral', lookX: 0.8, smile: ask ? 0 : p(vt, 43.2, 0.5) }} L={momArms.L} R={momArms.R} tilt={-2 + (momTalk ? mouthFrom(vt, f) * 2 : 0)} />
        </div>
        <div style={{ position: 'absolute', left: 360, top: 830 }}>
          <Toon look={KID} w={330} face={{ mouth: 0, blink: blinkAt(vt, 9), brow: 'neutral', lookX: 0.9, smile: ask ? 0.6 : 1 }} L={POSES.rest} R={POSES.rest} tilt={Math.sin(vt * 2.2) * 3} />
        </div>
        <div style={{ position: 'absolute', left: 580, top: 470 }}>
          <Toon
            look={WAITER}
            w={600}
            face={{ mouth: wTalk ? mouthFrom(vt, f) : 0, blink: blinkAt(vt, 7), brow: ask ? (nervous ? 'concern' : 'neutral') : 'up', lookX: ask ? (nervous ? lookAway : -0.9) : -0.8, sweat: nervous ? p(vt, 11, 0.6) : 0, smile: ask ? 0 : 1 }}
            L={waiterArms.L}
            R={waiterArms.R}
            propL={notepad}
            tilt={nervous ? Math.sin(vt * 9) * 1.2 : 0}
          />
        </div>
        <Table top={1250} dish={ask && vt > 15.2 ? 'full' : 'none'} t={vt} />
      </AbsoluteFill>
      {ask && (
        <>
          <Bubble t={vt} at={6.9} until={10.2} x={60} y={450} w={720} text="الطبق ده فيه مكسرات؟ ابني عنده حساسية" tail="left" size={52} />
          <Bubble t={vt} at={13.45} until={15.35} x={120} y={470} w={640} text="لأ يا فندم… مظنش 😅" tail="right" size={60} />
          <Kinetic t={vt} at={10.25} until={13.3} text="مكانش عارف…" top={450} size={84} color={AMBER} />
        </>
      )}
      {!ask && (
        <>
          <Bubble t={vt} at={42.05} until={45.0} x={70} y={450} w={760} text="أيوه يا فندم، فيه سوداني… أرشّحلك ده بداله 👌" tail="right" size={50} tone="ok" />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 1210, display: 'flex', justifyContent: 'center', opacity: win(vt, 43.9, 45.0, 0.25, 0.2), zIndex: 30 }}>
            <div style={{ transform: `scale(${0.6 + 0.4 * p(vt, 43.9, 0.4, 'back')})`, padding: '14px 34px', borderRadius: 999, background: OK, color: '#fff', fontFamily: font, fontWeight: 900, fontSize: 46, border: `5px solid ${OUTL}` }}>الضيف اطمّن ✓</div>
          </div>
        </>
      )}
      <Halftone o={0.06} />
      <Vig s={ask && vt > 10.2 ? 0.85 : 0.6} c={ask && vt > 12 ? '60,0,0' : '0,0,0'} />
    </AbsoluteFill>
  );
};

/* top-down plate: the nuts were there */
const Plate: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const z = lerp(1.25, 1, p(vt, 15.25, 0.9, 'out4'));
  const alarm = vt > 16.75;
  const pulse = alarm ? 0.5 + 0.5 * Math.sin((vt - 16.75) * 14) : 0;
  return (
    <AbsoluteFill style={{ background: '#e9e2d6', overflow: 'hidden' }}>
      <AbsoluteFill style={{ backgroundImage: `linear-gradient(90deg, rgba(0,82,79,.16) 50%, transparent 50%), linear-gradient(rgba(0,82,79,.16) 50%, transparent 50%)`, backgroundSize: '120px 120px' }} />
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, transform: `scale(${z}) rotate(${(1 - z) * 20}deg)`, transformOrigin: '540px 960px' }}>
        <circle cx={540} cy={960} r={420} fill="#fff" stroke={OUTL} strokeWidth={10} />
        <circle cx={540} cy={960} r={320} fill="#f6f1e8" stroke="#ddd3c4" strokeWidth={6} />
        {Array.from({ length: 18 }).map((_, i) => {
          const a = (i / 18) * Math.PI * 2;
          const r = 120 + (i % 3) * 60;
          return <ellipse key={i} cx={540 + Math.cos(a) * r} cy={960 + Math.sin(a) * r} rx={70} ry={34} transform={`rotate(${(a * 180) / Math.PI + 30} ${540 + Math.cos(a) * r} ${960 + Math.sin(a) * r})`} fill={i % 2 ? '#6fbf5a' : '#8fd06f'} stroke={OUTL} strokeWidth={4} />;
        })}
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2 + 0.4;
          return <ellipse key={i} cx={540 + Math.cos(a) * 150} cy={960 + Math.sin(a) * 150} rx={54} ry={30} fill="#d9944f" stroke={OUTL} strokeWidth={4} transform={`rotate(${i * 50} ${540 + Math.cos(a) * 150} ${960 + Math.sin(a) * 150})`} />;
        })}
        {Array.from({ length: 22 }).map((_, i) => {
          const a = i * 2.39;
          const r = 30 + ((i * 37) % 230);
          const k = p(vt, 16.45 + i * 0.018, 0.25, 'back');
          const x = 540 + Math.cos(a) * r;
          const y = 960 + Math.sin(a) * r;
          return (
            <g key={i} transform={`translate(${x} ${y}) scale(${k}) rotate(${i * 40})`}>
              <ellipse rx={22} ry={15} fill="#f0d29a" stroke="#6d4a22" strokeWidth={4} />
              <path d="M-14,0 H14" stroke="#c89c58" strokeWidth={3} />
            </g>
          );
        })}
        {alarm && <circle cx={540} cy={960} r={330 + pulse * 40} fill="none" stroke={RED} strokeWidth={18} opacity={0.85} />}
      </svg>
      <AbsoluteFill style={{ background: RED, opacity: alarm ? 0.16 + pulse * 0.14 : 0, mixBlendMode: 'multiply' }} />
      <Kinetic t={vt} at={15.3} until={16.7} text="الطبق نزل…" top={450} size={96} color={TXT} />
      <Stamp t={vt} at={16.75} until={17.6} text="سوداني!" color={RED} top={360} size={130} />
      <Vig s={0.5} />
    </AbsoluteFill>
  );
};

/* the empty table + the review */
const After: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const card = p(vt, 21.55, 0.6, 'out4');
  const zoom = lerp(1.0, 1.08, p(vt, 17.45, 6.3, 'sine'));
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, filter: `saturate(${0.55}) brightness(.8)` }}>
        <RestoBg t={vt} mood={0.6} />
        {/* empty chairs */}
        {[120, 470].map((x, i) => (
          <svg key={i} width={340} height={520} style={{ position: 'absolute', left: x, top: 760 + i * 30, transform: `rotate(${i ? 8 : -12}deg)` }}>
            <rect x={40} y={20} width={260} height={420} rx={30} fill="#4a2b1b" stroke={OUTL} strokeWidth={8} />
            <rect x={70} y={60} width={200} height={300} rx={18} fill="#5c3622" />
          </svg>
        ))}
        <div style={{ position: 'absolute', left: 640, top: 520, opacity: 0.95 }}>
          <Toon look={WAITER} w={560} face={{ mouth: 0, blink: blinkAt(vt, 4), brow: 'concern', lookX: -1 }} L={POSES.rest} R={POSES.rest} tilt={-4} />
        </div>
        <Table top={1250} dish="left" t={vt} />
      </AbsoluteFill>
      <Kinetic t={vt} at={19.3} until={21.6} text="ومش راجعين تاني" top={450} size={92} color="#fff" />
      {/* review card */}
      <div style={{ position: 'absolute', left: 70, right: 70, top: 560, transform: `translateY(${(1 - card) * 900}px) rotate(${(1 - card) * -6 - 1.5}deg)`, opacity: card, zIndex: 25 }}>
        <div style={{ background: '#fff', borderRadius: 34, border: `6px solid ${OUTL}`, padding: '30px 34px', direction: 'rtl', fontFamily: font, boxShadow: '14px 16px 0 rgba(0,0,0,.4)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <div style={{ width: 82, height: 82, borderRadius: '50%', background: '#8a3f55', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 900 }}>أ</div>
            <div>
              <div style={{ fontSize: 38, fontWeight: 900, color: TXT }}>أم يوسف</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: MUTED }}>ريفيو · من ساعة</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, margin: '18px 0 10px' }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} style={{ fontSize: 64, color: i === 0 ? AMBER : '#d8d8d8', transform: `scale(${i === 0 ? 0.6 + 0.4 * p(vt, 22.85, 0.35, 'back') : 1})`, display: 'inline-block' }}>★</span>
            ))}
          </div>
          <div style={{ fontSize: 38, fontWeight: 800, color: TXT, lineHeight: 1.45 }}>سألت عن المكسرات وابني عنده حساسية… الويتر قال لأ. مش هنرجع تاني.</div>
        </div>
      </div>
      <Vig s={0.7} />
    </AbsoluteFill>
  );
};

const TURN_POSES = [
  { at: 23.75, L: 'rest', R: 'rest' },
  { at: 23.9, L: 'shrug', R: 'shrug' },
  { at: 24.6, L: 'pointIn', R: 'rest' },
  { at: 25.8, L: 'talk', R: 'talk2' },
  { at: 27.1, L: 'talk2', R: 'rest' },
  { at: 28.05, L: 'rest', R: 'pointUp' },
];

const Turn: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const arms = armsAt(vt, TURN_POSES);
  const m = mouthFrom(vt, f);
  const card = p(vt, 28.05, 0.5, 'back');
  return (
    <AbsoluteFill>
      <Studio t={vt} warm />
      <Kinetic t={vt} at={24.6} until={25.85} text="الويتر مش وحش!" top={300} size={110} />
      <Kinetic t={vt} at={25.8} until={28.05} text="محدش علّمه المنيو" top={300} size={110} color={AMBER} />
      <div style={{ position: 'absolute', left: 60, right: 60, top: 270, opacity: win(vt, 28.05, 30.2, 0.1, 0.2), transform: `scale(${0.5 + 0.5 * card}) rotate(-2deg)`, zIndex: 26 }}>
        <div style={{ background: CREAM, border: `7px solid ${OUTL}`, borderRadius: 36, padding: '26px 30px', direction: 'rtl', fontFamily: font, textAlign: 'center', boxShadow: '12px 14px 0 rgba(0,0,0,.45)' }}>
          <div style={{ fontSize: 40, fontWeight: 800, color: MUTED }}>القاعدة الذهبية</div>
          <div style={{ fontSize: 84, fontWeight: 900, color: TXT, lineHeight: 1.15 }}>
            لو مش متأكد… <span style={{ color: TEAL }}>ارجع للمطبخ</span>
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 50, top: 720 }}>
        <Toon look={ME} w={980} face={{ mouth: m, blink: blinkAt(vt), brow: vt < 25.7 ? 'up' : 'neutral', smile: 0.3 }} L={arms.L} R={arms.R} tilt={Math.sin(vt * 1.5) * 2 + m * 2.5} bob={Math.sin(vt * 2) * 4} />
      </div>
      <Vig s={0.55} />
    </AbsoluteFill>
  );
};

/* phone UI (IVRA look) */
const PW = 560;
const PH = 1060;
const ScrMenu: React.FC<{ vt: number }> = ({ vt }) => (
  <>
    <div style={{ fontSize: 22, fontWeight: 800, color: TEAL }}>المنيو المرجعي</div>
    <div style={{ fontSize: 38, fontWeight: 900, color: TXT, marginBottom: 6 }}>سلطة تاي بالفراخ</div>
    <Card style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
      <svg width="110" height="110">
        <circle cx="55" cy="55" r="50" fill="#fff" stroke="#d8cfc1" strokeWidth="4" />
        <circle cx="55" cy="55" r="34" fill="#7cc46a" />
        {[0, 1, 2, 3].map((i) => <ellipse key={i} cx={40 + (i % 2) * 28} cy={44 + Math.floor(i / 2) * 22} rx="12" ry="7" fill="#d9944f" />)}
        {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={34 + i * 10} cy={60 + (i % 2) * 8} r="4" fill="#f0d29a" />)}
      </svg>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: MUTED }}>المكونات</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          {['خس', 'فراخ', 'جزر', 'صوص سوداني', 'سمسم'].map((x, i) => (
            <span key={i} style={{ padding: '4px 12px', borderRadius: 999, background: i >= 3 ? '#fff1d6' : '#e6f1ef', color: i >= 3 ? '#8a5a00' : TEAL, fontSize: 21, fontWeight: 800, opacity: p(vt, 31.9 + i * 0.12, 0.3) }}>{x}</span>
          ))}
        </div>
      </div>
    </Card>
    <Card style={{ background: '#fff4f2', border: `3px solid ${RED}`, transform: `scale(${0.9 + 0.1 * p(vt, 32.75, 0.4, 'back')})`, opacity: p(vt, 32.7, 0.3) }}>
      <div style={{ fontSize: 26, fontWeight: 900, color: RED }}>⚠️ مسببات الحساسية</div>
      <div style={{ fontSize: 36, fontWeight: 900, color: TXT, marginTop: 4 }}>فول سوداني · سمسم</div>
      <div style={{ display: 'inline-block', marginTop: 10, padding: '6px 16px', borderRadius: 999, background: '#e3f4ea', color: OK, fontSize: 22, fontWeight: 900 }}>✓ متحقق من الشيف</div>
    </Card>
    <Card style={{ background: '#fff8e6', border: '2px solid rgba(245,166,35,.6)', opacity: p(vt, 33.6, 0.3) }}>
      <div style={{ fontSize: 25, fontWeight: 800, color: '#8a5a00', lineHeight: 1.45 }}>مش متأكد؟ متأكدش للضيف — ارجع للمطبخ.</div>
    </Card>
  </>
);
const OPTS = ['مفيش أي حاجة', 'فول سوداني وسمسم', 'جلوتين بس', 'لبن'];
const ScrDrill: React.FC<{ vt: number }> = ({ vt }) => {
  const left = Math.max(0, 20 - Math.floor((vt - 35.0) * 3));
  const picked = vt > 38.3;
  const reveal = vt > 38.6;
  const lesson = p(vt, 38.85, 0.5, 'out4');
  return (
    <>
      <div style={{ fontSize: 22, fontWeight: 800, color: TEAL }}>تدريب النهارده · ويتر</div>
      <div style={{ fontSize: 34, fontWeight: 900, color: TXT, marginBottom: 4 }}>سؤال 2 من 5</div>
      <Card style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ position: 'relative', width: 88, height: 88, flexShrink: 0 }}>
          <svg width="88" height="88"><circle cx="44" cy="44" r="36" stroke="#e3ebe9" strokeWidth="10" fill="none" /><circle cx="44" cy="44" r="36" stroke={left < 8 ? RED : AMBER} strokeWidth="10" fill="none" strokeDasharray={226} strokeDashoffset={226 * (1 - left / 20)} transform="rotate(-90 44 44)" strokeLinecap="round" /></svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, fontWeight: 900, color: TXT }}>{left}</div>
        </div>
        <div style={{ fontSize: 29, fontWeight: 900, color: TXT, lineHeight: 1.35 }}>«سلطة التاي» فيها إيه من مسببات الحساسية؟</div>
      </Card>
      {OPTS.map((o, i) => {
        const wrong = i === 0;
        const right = i === 1;
        const bg = reveal && right ? '#e3f4ea' : picked && wrong ? '#ffe3e0' : 'rgba(255,255,255,.9)';
        const bd = reveal && right ? OK : picked && wrong ? RED : 'rgba(0,82,79,.12)';
        return (
          <Card key={i} style={{ padding: '16px 20px', background: bg, border: `2.5px solid ${bd}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 27, fontWeight: 800, color: TXT }}>{o}</span>
            {reveal && right && <span style={{ fontSize: 30, fontWeight: 900, color: OK }}>✓</span>}
            {picked && wrong && <span style={{ fontSize: 30, fontWeight: 900, color: RED }}>✗</span>}
          </Card>
        );
      })}
      <div style={{ position: 'absolute', left: 14, right: 14, bottom: 18, padding: '22px 24px', borderRadius: 28, background: '#fff', boxShadow: '0 -10px 40px rgba(0,0,0,.18)', borderTop: `8px solid ${TEAL}`, transform: `translateY(${(1 - lesson) * 420}px)` }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: TEAL }}>الدرس · في ساعتها</div>
        <div style={{ fontSize: 30, fontWeight: 900, color: TXT, marginTop: 4, lineHeight: 1.3 }}>مسببات الحساسية في المنيو… وإزاي ترد على الضيف</div>
        <div style={{ marginTop: 12, display: 'inline-block', padding: '10px 26px', borderRadius: 999, background: TEAL, color: '#fff', fontSize: 24, fontWeight: 900 }}>ذاكر دقيقة</div>
      </div>
    </>
  );
};

const SOL_POSES = [
  { at: 30.1, L: 'rest', R: 'point' },
  { at: 34.9, L: 'talk', R: 'point' },
  { at: 38.3, L: 'rest', R: 'point' },
];
const Solution: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const arms = armsAt(vt, SOL_POSES);
  const m = mouthFrom(vt, f);
  const inK = p(vt, 30.1, 0.55, 'out4');
  const swap = vt >= 34.9;
  const sw = p(vt, 34.9, 0.4, 'out4');
  return (
    <AbsoluteFill>
      <Studio t={vt} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 205, display: 'flex', justifyContent: 'center', zIndex: 30, opacity: p(vt, 30.25, 0.3) }}>
        <div style={{ padding: '10px 30px', borderRadius: 999, background: TEAL, border: `4px solid ${AMBER}`, color: '#fff', fontFamily: font, fontWeight: 900, fontSize: 40, direction: 'rtl', display: 'flex', alignItems: 'center', gap: 14 }}>
          <Img src={staticFile('ivra-logo-white.png')} style={{ height: 44 }} />
          {swap ? 'تدريب يومي · 5 أسئلة × 20 ثانية' : 'كل طبق بمكوناته والحساسية'}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 470, top: 310, width: PW, height: PH, borderRadius: 70, background: '#0b0f0f', border: `6px solid ${OUTL}`, padding: 16, transform: `translateX(${(1 - inK) * 700}px) rotate(${3 - 3 * inK}deg)`, boxShadow: '0 30px 80px rgba(0,0,0,.6), 0 0 0 3px rgba(255,255,255,.08) inset' }}>
        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 56, overflow: 'hidden', background: `linear-gradient(180deg, #f4eee8, #e9f1ef)`, direction: 'rtl', fontFamily: font }}>
          <div style={{ height: 70, background: TEAL, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 26px', color: '#fff', fontWeight: 800, fontSize: 22 }}>
            <span>IVRA</span>
            <span>9:41</span>
          </div>
          <div style={{ position: 'absolute', top: 90, left: 18, right: 18, bottom: 0, display: 'flex', flexDirection: 'column', gap: 14, transform: `translateX(${swap ? (1 - sw) * -600 : 0}px)` }}>
            {swap ? <ScrDrill vt={vt} /> : <ScrMenu vt={vt} />}
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: -170, top: 940 }}>
        <Toon look={ME} w={820} face={{ mouth: m, blink: blinkAt(vt, 1), brow: 'neutral', lookX: 0.7, smile: 0.4 }} L={arms.L} R={arms.R} tilt={Math.sin(vt * 1.4) * 1.5 + m * 2} bob={Math.sin(vt * 2) * 4} />
      </div>
      <Vig s={0.5} />
    </AbsoluteFill>
  );
};

const END_POSES = [
  { at: 44.9, L: 'rest', R: 'wave' },
  { at: 47.25, L: 'rest', R: 'point' },
  { at: 50.4, L: 'thumb', R: 'wave' },
];
const End: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const raw = armsAt(vt, END_POSES);
  const waving = vt < 47.2 || vt > 50.4;
  const R = waving ? { ...raw.R, a2: raw.R.a2 + Math.sin(vt * 9) * 16 } : raw.R;
  const m = mouthFrom(vt, f);
  return (
    <AbsoluteFill>
      <Studio t={vt} warm />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 210, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, zIndex: 20 }}>
        <Img src={staticFile('ivra-logo-white.png')} style={{ width: 420, opacity: p(vt, 44.95, 0.4), transform: `scale(${0.7 + 0.3 * p(vt, 44.95, 0.6, 'back')})` }} />
        <div style={{ fontFamily: font, fontWeight: 900, fontSize: 76, color: '#fff', direction: 'rtl', opacity: p(vt, 45.5, 0.35), transform: `translateY(${(1 - p(vt, 45.5, 0.4)) * 30}px)` }}>
          جرّب <span style={{ color: AMBER }}>14 يوم</span> ببلاش
        </div>
        <div style={{ fontFamily: font, fontWeight: 800, fontSize: 50, color: '#fff', letterSpacing: 2, opacity: p(vt, 46.3, 0.35), padding: '6px 30px', borderRadius: 999, border: '3px solid rgba(255,255,255,.4)' }}>ivra.web.app</div>
      </div>
      <Bubble t={vt} at={47.3} until={60} x={400} y={700} w={640} text="إنت كنت هتعمل إيه مع الويتر ده؟ 💬" tail="left" size={50} />
      <div style={{ position: 'absolute', left: 420, right: 30, top: 990, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 44, color: AMBER, direction: 'rtl', opacity: p(vt, 48.4, 0.4) }}>اكتبها في الكومنت 👇</div>
      <div style={{ position: 'absolute', left: -150, top: 900 }}>
        <Toon look={ME} w={820} face={{ mouth: m, blink: blinkAt(vt, 3), brow: 'up', smile: 1, lookX: vt > 47.2 && vt < 50.4 ? 0.8 : 0 }} L={raw.L} R={R} tilt={Math.sin(vt * 1.6) * 2 + m * 2} bob={Math.sin(vt * 2.2) * 5} />
      </div>
      <Vig s={0.5} />
    </AbsoluteFill>
  );
};

const WeekStamp: React.FC<{ vt: number }> = ({ vt }) => {
  const o = win(vt, 40.3, 41.7, 0.1, 0.3);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{ background: `rgba(0,82,79,${0.85 * o})`, alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
      <div style={{ fontFamily: font, fontWeight: 900, fontSize: 150, color: '#fff', direction: 'rtl', opacity: o, transform: `scale(${1.3 - 0.3 * p(vt, 40.3, 0.4, 'out4')})`, textShadow: '0 8px 0 rgba(0,0,0,.35)' }}>
        بعد أسبوع…
      </div>
    </AbsoluteFill>
  );
};

/* ── assembly ── */
const S = (t: number) => Math.round(t * EP_FPS);
const at = (vt: number) => vt + V;
const sfx = (name: string, vt: number, vol: number, dur = 3) => (
  <Sequence from={S(at(vt))} durationInFrames={S(dur)} key={name + vt}>
    <Audio src={staticFile(`sfx/${name}`)} volume={vol} />
  </Sequence>
);
const TURN = 23.75;

export const Ep1: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / EP_FPS;
  const vt = t - V;
  const cut = (a: number, b: number) => vt >= a && vt < b;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {cut(-1, 4.35) && <Hook vt={vt} f={f} />}
      {cut(4.35, 15.3) && <Restaurant vt={vt} f={f} phase="ask" />}
      {cut(15.3, 17.45) && <Plate vt={vt} f={f} />}
      {cut(17.45, TURN) && <After vt={vt} f={f} />}
      {cut(TURN, 30.1) && <Turn vt={vt} f={f} />}
      {cut(30.1, 40.3) && <Solution vt={vt} f={f} />}
      {cut(40.3, 44.9) && <Restaurant vt={vt} f={f} phase="week" />}
      {vt >= 44.9 && <End vt={vt} f={f} />}
      <WeekStamp vt={vt} />
      {/* quick white flash on hard cuts */}
      {[4.35, 15.3, 17.45, TURN, 30.1, 44.9].map((c) => (
        <AbsoluteFill key={c} style={{ background: '#fff', opacity: Math.max(0, 1 - Math.abs(vt - c) / 0.06) * 0.5, pointerEvents: 'none' }} />
      ))}
      <Pip vt={vt} f={f} on={[[4.35, 23.75], [41.7, 44.9]]} />
      <Hud t={t} vt={vt} f={f} />
      <Subs vt={vt} chunks={CHUNKS} until={44.9} />
      <Grain f={f} o={0.12} />

      <Sequence from={S(V)}><Audio src={staticFile('ep1/voice.mp3')} volume={1} /></Sequence>
      <Sequence durationInFrames={S(at(TURN) + 0.2)}>
        <Audio src={staticFile('music_bz2.mp3')} volume={(fr) => { const tt = fr / EP_FPS; return 0.14 * Math.min(1, fr / 10) * (1 - Math.max(0, (tt - (at(TURN) - 0.3)) / 0.4)); }} />
      </Sequence>
      <Sequence from={S(at(TURN))}>
        <Audio src={staticFile('music.mp3')} trimBefore={S(84)} volume={(fr) => { const tt = fr / EP_FPS + at(TURN); return (tt < at(44.9) ? 0.12 : 0.24) * Math.min(1, fr / 8) * (1 - Math.max(0, (tt - 53.0) / 0.95)); }} />
      </Sequence>
      {sfx('hit.wav', -0.3, 0.6)}
      {sfx('whoosh.wav', 4.25, 0.3)}
      {sfx('pop.wav', 6.9, 0.4, 0.5)}
      {sfx('whoosh.wav', 10.0, 0.25)}
      {sfx('tick.wav', 11.0, 0.3, 2.2)}
      {sfx('pop.wav', 13.45, 0.4, 0.5)}
      {sfx('whoosh.wav', 15.2, 0.3)}
      {sfx('boom.wav', 16.75, 0.55)}
      {sfx('glitch.wav', 16.8, 0.35)}
      {sfx('whoosh.wav', 21.5, 0.3)}
      {sfx('hit.wav', 23.15, 0.5)}
      {sfx('glitch.wav', 23.2, 0.25)}
      {sfx('whoosh.wav', TURN - 0.05, 0.3)}
      {sfx('pop.wav', 24.6, 0.35, 0.5)}
      {sfx('pop.wav', 25.8, 0.35, 0.5)}
      {sfx('hit.wav', 28.05, 0.4)}
      {sfx('shimmer.wav', 30.1, 0.35)}
      {sfx('ding.wav', 32.75, 0.3)}
      {sfx('whoosh.wav', 34.85, 0.25)}
      {sfx('pop.wav', 38.3, 0.35, 0.5)}
      {sfx('ding.wav', 38.6, 0.3)}
      {sfx('whoosh.wav', 40.25, 0.35)}
      {sfx('pop.wav', 42.05, 0.35, 0.5)}
      {sfx('ding.wav', 43.9, 0.35)}
      {sfx('shimmer.wav', 44.95, 0.45)}
      {sfx('pop.wav', 47.3, 0.4, 0.5)}
    </AbsoluteFill>
  );
};
