import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, win } from './lib';
import { font } from './components';
import { ME, POSES, Toon, armsAt, blinkAt, type Look } from './Toon';
import ENV from './ep2_env.json';
import WORDS_JSON from './ep2_words.json';
import { AMBER, Bubble, Card, CREAM, Grain, Halftone, Kinetic, MUTED, OK, OUTL, RED, RestoBg, Stamp, Studio, Subs, TEAL, TEAL2, TXT, Table, Vig, makeChunks, mouthFromEnv, type W } from './series/kit';

/* IVRA story series · Episode 2 · "الإذن اللي اتنسى" (59 s, vertical).
   Feature: إذن غياب لفترة (leave permit). A section manager records a leave ahead (e.g. exams); absences in it
   use the monthly days off first, then count as absence with permission (one day each) instead of the 3-day penalty.
   Numbers follow the product rules: 10 absent days, 4 covered by the monthly days off, 6 left →
   without a permit 6×3 = 18 penalty days (6,000 × 18 / 30 = 3,600), with a permit 6 days (1,200).
   Hook → story (verbal OK, nobody wrote it) → cost (18 days, he quits, goes next door) → reframe
   ("the permit was in his head, not in the system") → IVRA screens → payoff → CTA + comment question. */

export const EP2_FPS = 30;
export const EP2_DURATION = 59 * EP2_FPS;
const V = 0.35;

const WORDS = WORDS_JSON as W[];
const CHUNKS = makeChunks(WORDS);
const KARIM_Q: [number, number] = [7.45, 9.2];
const BOSS_Q: [number, number] = [10.18, 12.05];
const inW = (vt: number, w: [number, number]) => vt >= w[0] && vt <= w[1];
const mouth = (vt: number, f: number) => mouthFromEnv(ENV as number[], vt, f);

const KARIM: Look = { skin: '#dcaa84', skinShade: '#bd8a64', hair: 'kid', hairColor: '#2e1c12', top: '#f2efe9', topShade: '#d6d0c6', inner: '#f2efe9', apron: '#0f3e3b', bow: '#14302e' };
const BOSS: Look = { skin: '#d29a74', skinShade: '#b07a56', hair: 'short', hairColor: '#3b3532', top: '#26324a', topShade: '#1a2335', inner: '#f2efe9', zip: true };

/* ── HUD ── */
const Hud: React.FC<{ t: number; vt: number; f: number }> = ({ t, vt, f }) => {
  const story = (vt >= 4.05 && vt < 25.2) || (vt >= 44.2 && vt < 49.85);
  const salaryOn = Math.max(win(vt, 14.15, 25.2, 0.3, 0.3), win(vt, 45.4, 49.85, 0.3, 0.3));
  const drop = vt >= 18.7 && vt < 25.2;
  const k = p(vt, 18.7, 0.7, 'out');
  const paid = vt >= 45.4;
  const val = paid ? lerp(6000, 4800, p(vt, 45.5, 0.6)) : drop ? lerp(6000, 2400, k) : 6000;
  const shake = drop && vt < 19.4 ? Math.sin(f * 2.3) * 10 * (1 - k) : 0;
  const epO = Math.min(1, t * 4) * (vt < 49.85 ? 1 : 1 - p(vt, 49.85, 0.3));
  const bad = drop;
  return (
    <>
      <div style={{ position: 'absolute', top: 92, right: 44, opacity: epO, display: 'flex', gap: 12, alignItems: 'center', direction: 'rtl', zIndex: 40 }}>
        <div style={{ padding: '10px 26px', borderRadius: 999, background: AMBER, color: '#1a1206', fontFamily: font, fontWeight: 900, fontSize: 36, border: `4px solid ${OUTL}` }}>الحلقة 2</div>
        <div style={{ padding: '10px 22px', borderRadius: 999, background: 'rgba(0,0,0,.55)', color: '#fff', fontFamily: font, fontWeight: 800, fontSize: 28, border: '3px solid rgba(255,255,255,.35)' }}>الإذن اللي اتنسى</div>
      </div>
      {story && <div style={{ position: 'absolute', top: 186, right: 44, opacity: 0.85, fontFamily: font, fontWeight: 700, fontSize: 24, color: '#fff', background: 'rgba(0,0,0,.45)', padding: '4px 16px', borderRadius: 10, zIndex: 40 }}>قصة تمثيلية</div>}
      {salaryOn > 0 && (
        <div style={{ position: 'absolute', top: 92, left: 44, opacity: salaryOn, transform: `translateX(${shake}px)`, zIndex: 40, display: 'flex', alignItems: 'center', gap: 12, padding: '10px 22px', borderRadius: 22, background: bad ? 'rgba(120,10,10,.82)' : paid ? 'rgba(10,80,45,.85)' : 'rgba(0,0,0,.6)', border: `4px solid ${bad ? RED : paid ? '#5fe08f' : 'rgba(255,255,255,.4)'}`, direction: 'rtl' }}>
          <span style={{ fontSize: 40 }}>💰</span>
          <div>
            <div style={{ fontFamily: font, fontWeight: 900, fontSize: 48, color: bad ? '#ffd0cc' : '#fff', lineHeight: 1 }}>{Math.round(val).toLocaleString('en-US')}</div>
            <div style={{ fontFamily: font, fontWeight: 700, fontSize: 22, color: 'rgba(255,255,255,.8)' }}>مرتب كريم</div>
          </div>
          {bad && <span style={{ fontFamily: font, fontWeight: 900, fontSize: 38, color: RED, opacity: k }}>▼</span>}
          {paid && <span style={{ fontFamily: font, fontWeight: 900, fontSize: 36, color: '#5fe08f' }}>✓</span>}
        </div>
      )}
    </>
  );
};

const Pip: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const o = Math.max(win(vt, 4.05, 25.2, 0.3, 0.25), win(vt, 45.2, 49.85, 0.3, 0.25));
  if (o <= 0) return null;
  const narr = !inW(vt, KARIM_Q) && !inW(vt, BOSS_Q);
  const m = narr ? mouth(vt, f) : 0;
  return (
    <div style={{ position: 'absolute', left: 40, top: 200, width: 210, height: 210, borderRadius: '50%', overflow: 'hidden', border: `7px solid ${AMBER}`, background: `radial-gradient(circle at 50% 35%, ${TEAL2}, ${TEAL} 70%)`, opacity: o, transform: `scale(${0.6 + 0.4 * o})`, boxShadow: '0 10px 30px rgba(0,0,0,.5)', zIndex: 35 }}>
      <div style={{ position: 'absolute', left: -34, top: -8 }}>
        <Toon look={ME} w={278} face={{ mouth: m, blink: blinkAt(vt, 2), brow: vt > 14 && vt < 25.2 ? 'concern' : 'neutral', lookX: narr ? 0 : 0.6, smile: vt > 44 ? 0.8 : 0 }} L={POSES.rest} R={POSES.rest} tilt={Math.sin(vt * 1.4) * 2 + m * 2} />
      </div>
    </div>
  );
};

/* ── scenes ── */
const HOOK_POSES = [
  { at: 0, L: 'rest', R: 'rest' },
  { at: 0.3, L: 'talk', R: 'rest' },
  { at: 1.84, L: 'shrug', R: 'shrug' },
  { at: 3.0, L: 'pointIn', R: 'rest' },
];
const Hook: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const arms = armsAt(vt, HOOK_POSES);
  const m = mouth(vt, f);
  return (
    <AbsoluteFill>
      <Studio t={vt} />
      <Kinetic t={vt} at={0.05} until={4.3} text="عشر أيام امتحانات…" top={300} size={96} />
      <Kinetic t={vt} at={1.84} until={4.3} text="كلّفت المطعم أحسن ويتر" top={430} size={82} color={RED} />
      <div style={{ position: 'absolute', left: 50, top: 700, transform: `scale(${lerp(1, 1.06, p(vt, -0.35, 4.4, 'sine'))})`, transformOrigin: '50% 30%' }}>
        <Toon look={ME} w={980} face={{ mouth: m, blink: blinkAt(vt), brow: vt > 1.8 ? 'concern' : 'neutral' }} L={arms.L} R={arms.R} tilt={Math.sin(vt * 1.3) * 1.6 + m * 2.5} bob={Math.sin(vt * 2) * 4} />
      </div>
      <Vig s={0.6} />
    </AbsoluteFill>
  );
};

/* Karim asks his manager; the "OK" evaporates */
const Ask: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const push = p(vt, 12.1, 1.4, 'inOut');
  const s = lerp(1.04, 1.22, push) + (vt - 4.05) * 0.003;
  const fade = p(vt, 12.1, 1.6, 'sine');
  const karimArms = armsAt(vt, [{ at: 0, L: 'rest', R: 'rest' }, { at: 7.45, L: 'talk', R: 'rest' }, { at: 9.3, L: 'rest', R: 'rest' }]);
  const bossArms = armsAt(vt, [{ at: 0, L: 'rest', R: 'rest' }, { at: 10.18, L: 'rest', R: 'thumb' }, { at: 12.2, L: 'rest', R: 'rest' }]);
  const evap = p(vt, 12.15, 1.3, 'in');
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${s})`, transformOrigin: '540px 900px', filter: `saturate(${1 - fade * 0.6}) brightness(${1 - fade * 0.25})` }}>
        <RestoBg t={vt} />
        <div style={{ position: 'absolute', left: -40, top: 560 }}>
          <Toon look={KARIM} w={580} face={{ mouth: inW(vt, KARIM_Q) ? mouth(vt, f) : 0, blink: blinkAt(vt, 4), brow: 'neutral', lookX: 0.8, smile: vt < 7.4 ? 0.7 : 0.2 }} L={karimArms.L} R={karimArms.R} tilt={2} />
        </div>
        <div style={{ position: 'absolute', left: 500, top: 480 }}>
          <Toon look={BOSS} w={620} face={{ mouth: inW(vt, BOSS_Q) ? mouth(vt, f) : 0, blink: blinkAt(vt, 8), brow: 'neutral', lookX: -0.8, smile: 0.6 }} L={bossArms.L} R={bossArms.R} tilt={-2} />
        </div>
        <Table top={1250} t={vt} />
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 60, top: 470, opacity: win(vt, 4.3, 7.3, 0.3, 0.3), zIndex: 30 }}>
        <div style={{ padding: '10px 26px', borderRadius: 999, background: AMBER, border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 44, color: '#1a1206', direction: 'rtl', transform: `scale(${0.6 + 0.4 * p(vt, 4.3, 0.4, 'back')})` }}>كريم · أشطر واحد في الوردية ⭐</div>
      </div>
      <Bubble t={vt} at={7.45} until={10.1} x={40} y={450} w={640} text="عندي امتحانات عشر أيام 📚" tail="left" size={54} />
      {vt >= 10.15 && vt < 14.2 && (
        <div style={{ position: 'absolute', inset: 0, opacity: 1 - evap, filter: `blur(${evap * 18}px)`, transform: `translateY(${-evap * 160}px) scale(${1 + evap * 0.25})`, letterSpacing: evap * 30 }}>
          <Bubble t={vt} at={10.18} until={20} x={360} y={450} w={660} text="ماشي يا كريم، روح ذاكر 👍" tail="right" size={54} />
        </div>
      )}
      <Kinetic t={vt} at={12.12} until={14.2} text="كلمة…" top={760} size={110} color="#fff" />
      <Kinetic t={vt} at={12.84} until={14.2} text="ومحدش كتبها" top={900} size={100} color={AMBER} />
      <Halftone o={0.06} />
      <Vig s={0.6 + fade * 0.25} />
    </AbsoluteFill>
  );
};

/* end-of-month sheet: 10 absent days → 4 off + 6 unexcused × 3 = 18 penalty days */
const Sheet: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const inK = p(vt, 14.15, 0.6, 'out4');
  const reveal = (d: number) => p(vt, 16.0 + (d - 10) * 0.09, 0.25, 'back');
  return (
    <AbsoluteFill style={{ background: '#1b1512', overflow: 'hidden' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 40%, rgba(255,210,140,.18), transparent 60%)' }} />
      <div style={{ position: 'absolute', left: 60, right: 60, top: 300, transform: `translateY(${(1 - inK) * 300}px) rotate(${-2 + (1 - inK) * 6}deg)`, opacity: inK }}>
        <div style={{ background: '#f6f0e4', border: `6px solid ${OUTL}`, borderRadius: 18, padding: '30px 30px 34px', direction: 'rtl', fontFamily: font, boxShadow: '16px 18px 0 rgba(0,0,0,.5)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <div style={{ fontSize: 44, fontWeight: 900, color: TXT }}>كشف الحضور · كريم</div>
            <div style={{ fontSize: 28, fontWeight: 700, color: MUTED }}>ديسمبر</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 10, marginTop: 22 }}>
            {Array.from({ length: 30 }).map((_, i) => {
              const d = i + 1;
              const absent = d >= 10 && d <= 19;
              const off = absent && d <= 13;
              const k = absent ? reveal(d) : 1;
              const bg = !absent ? '#e8f2ef' : off ? '#d9d6cf' : '#ffd9d4';
              const bd = !absent ? 'rgba(0,82,79,.2)' : off ? '#9a958c' : RED;
              return (
                <div key={i} style={{ height: 92, borderRadius: 14, background: absent && vt >= 16.0 ? bg : '#e8f2ef', border: `3px solid ${absent && vt >= 16.0 ? bd : 'rgba(0,82,79,.2)'}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', transform: `scale(${absent && vt >= 16.0 ? 0.8 + 0.2 * k : 1})` }}>
                  <span style={{ fontSize: 26, fontWeight: 800, color: MUTED }}>{d}</span>
                  <span style={{ fontSize: 26, fontWeight: 900, color: !absent || vt < 16.0 ? OK : off ? '#6d6860' : RED }}>{!absent || vt < 16.0 ? '✓' : off ? 'أجازة' : '×3'}</span>
                </div>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: 14, marginTop: 20, flexWrap: 'wrap', opacity: p(vt, 16.6, 0.3) }}>
            <span style={{ padding: '6px 16px', borderRadius: 999, background: '#d9d6cf', fontSize: 25, fontWeight: 800, color: '#4d4943' }}>4 أيام من رصيد الأجازات</span>
            <span style={{ padding: '6px 16px', borderRadius: 999, background: '#ffd9d4', fontSize: 25, fontWeight: 800, color: RED }}>6 غياب بدون إذن × 3</span>
          </div>
        </div>
      </div>
      <Stamp t={vt} at={17.2} until={21.2} text="18 يوم جزا" color={RED} top={1085} size={110} rot={-5} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1285, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 92, color: '#ffb4ab', direction: 'rtl', opacity: p(vt, 18.72, 0.3), transform: `scale(${0.7 + 0.3 * p(vt, 18.72, 0.4, 'back')})`, textShadow: '0 6px 0 rgba(0,0,0,.5)' }}>−3,600 جنيه</div>
      <AbsoluteFill style={{ background: RED, opacity: vt > 17.2 ? 0.1 + 0.06 * Math.sin((vt - 17.2) * 10) : 0, mixBlendMode: 'multiply' }} />
      <Grain f={f} o={0.1} />
      <Vig s={0.7} />
    </AbsoluteFill>
  );
};

/* he quits, and walks into the restaurant next door */
const Street: React.FC<{ vt: number }> = ({ vt }) => (
  <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
    <defs>
      <linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0a1430" />
        <stop offset="1" stopColor="#1d1d3e" />
      </linearGradient>
    </defs>
    <rect width={1080} height={1920} fill="url(#sky2)" />
    {Array.from({ length: 30 }).map((_, i) => (
      <circle key={i} cx={(i * 137) % 1080} cy={(i * 59) % 300 + 20} r={2 + (i % 3)} fill="#fff" opacity={0.3 + 0.3 * Math.sin(vt * 2 + i)} />
    ))}
    {/* your restaurant: dark, closed-looking */}
    <rect x={-20} y={360} width={560} height={1000} fill="#14211f" stroke={OUTL} strokeWidth={8} />
    <path d="M-20,360 L540,360 L520,470 L0,470 Z" fill={TEAL} stroke={OUTL} strokeWidth={6} />
    {Array.from({ length: 6 }).map((_, i) => <path key={i} d={`M${i * 90},470 q45,40 90,0`} fill={i % 2 ? '#0b3d3a' : TEAL} stroke={OUTL} strokeWidth={4} />)}
    <rect x={60} y={560} width={400} height={360} fill="#0c1413" stroke={OUTL} strokeWidth={6} />
    <text x={330} y={430} textAnchor="middle" fontFamily="Cairo" fontWeight={900} fontSize={54} fill="#cfe9e5">مطعمك</text>
    {/* the one next door: warm and lit */}
    <rect x={540} y={300} width={560} height={1060} fill="#3a1f14" stroke={OUTL} strokeWidth={8} />
    <path d="M540,300 L1100,300 L1100,420 L540,420 Z" fill="#b3412e" stroke={OUTL} strokeWidth={6} />
    {Array.from({ length: 7 }).map((_, i) => <path key={i} d={`M${540 + i * 80},420 q40,40 80,0`} fill={i % 2 ? '#f5a623' : '#fff3e0'} stroke={OUTL} strokeWidth={4} />)}
    <rect x={600} y={520} width={440} height={420} fill="#ffcf7a" opacity={0.85} stroke={OUTL} strokeWidth={6} />
    <rect x={600} y={520} width={440} height={420} fill="url(#sky2)" opacity={0.12} />
    <text x={820} y={385} textAnchor="middle" fontFamily="Cairo" fontWeight={900} fontSize={50} fill="#fff">المطعم اللي جنبك</text>
    <g transform="translate(820 600)" style={{ filter: 'drop-shadow(0 0 12px #ff5c8a)' }}>
      <rect x={-150} y={-44} width={300} height={88} rx={16} fill="#2a0d14" stroke="#ffc2d4" strokeWidth={6} />
      <text y={16} textAnchor="middle" fontFamily="Cairo" fontWeight={900} fontSize={46} fill="#ffc2d4">مطلوب ويتر</text>
    </g>
    <rect x={0} y={1360} width={1080} height={560} fill="#2b2b33" stroke={OUTL} strokeWidth={6} />
    {Array.from({ length: 8 }).map((_, i) => <rect key={i} x={i * 140} y={1360} width={6} height={560} fill="#1f1f26" />)}
  </svg>
);

const Quit: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const outside = vt >= 23.6;
  const paperProp = (
    <g transform="translate(10 -40) rotate(-14)">
      <rect x={-50} y={-80} width={100} height={130} rx={6} fill="#f6f0e4" stroke={OUTL} strokeWidth={4} />
      <path d="M-34,-52 H34 M-34,-30 H22 M-34,-8 H30" stroke="#c99" strokeWidth={5} />
      <text x={0} y={34} textAnchor="middle" fontFamily="Cairo" fontWeight={900} fontSize={22} fill={RED}>−3,600</text>
    </g>
  );
  if (!outside)
    return (
      <AbsoluteFill style={{ overflow: 'hidden' }}>
        <AbsoluteFill style={{ filter: 'saturate(.6) brightness(.8)', transform: `scale(${lerp(1.3, 1.4, p(vt, 21.1, 2.5, 'sine'))})`, transformOrigin: '400px 700px' }}>
          <RestoBg t={vt} mood={0.5} />
          <div style={{ position: 'absolute', left: 80, top: 520 }}>
            <Toon look={KARIM} w={640} face={{ mouth: 0, blink: blinkAt(vt, 4), brow: vt > 22.4 ? 'angry' : 'concern', lookX: vt > 22.4 ? 0 : -0.6 }} L={POSES.note} R={POSES.rest} propL={paperProp} tilt={-3} />
          </div>
          <Table top={1250} t={vt} />
        </AbsoluteFill>
        <Stamp t={vt} at={22.5} until={23.7} text="استقالة" color={CREAM} top={1060} size={120} rot={6} />
        <Vig s={0.75} c="40,0,0" />
      </AbsoluteFill>
    );
  const walk = p(vt, 23.6, 1.4, 'out');
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Street vt={vt} />
      <div style={{ position: 'absolute', left: lerp(60, 330, walk), top: 930 }}>
        <Toon look={KARIM} w={760} face={{ mouth: 0, blink: blinkAt(vt, 4), brow: 'neutral', lookX: 1, smile: 0.5 }} L={POSES.rest} R={POSES.rest} tilt={Math.sin(vt * 7) * 2} bob={Math.abs(Math.sin(vt * 7)) * -12} />
      </div>
      <Kinetic t={vt} at={23.65} until={25.3} text="وراح للمطعم اللي جنبك" top={720} size={76} color="#fff" />
      <Vig s={0.6} />
    </AbsoluteFill>
  );
};

const TURN_POSES = [
  { at: 25.2, L: 'shrug', R: 'shrug' },
  { at: 26.84, L: 'pointUp', R: 'rest' },
  { at: 28.24, L: 'rest', R: 'point' },
];
const Turn: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const arms = armsAt(vt, TURN_POSES);
  const m = mouth(vt, f);
  const card = p(vt, 26.84, 0.5, 'back');
  return (
    <AbsoluteFill>
      <Studio t={vt} warm />
      <Kinetic t={vt} at={25.25} until={26.85} text="والمدير مكانش ظالم!" top={300} size={100} />
      <div style={{ position: 'absolute', left: 60, right: 60, top: 260, opacity: win(vt, 26.84, 29.5, 0.1, 0.2), transform: `scale(${0.5 + 0.5 * card}) rotate(-2deg)`, zIndex: 26 }}>
        <div style={{ background: CREAM, border: `7px solid ${OUTL}`, borderRadius: 36, padding: '24px 30px', direction: 'rtl', fontFamily: font, textAlign: 'center', boxShadow: '12px 14px 0 rgba(0,0,0,.45)' }}>
          <div style={{ fontSize: 70, fontWeight: 900, color: TXT, lineHeight: 1.2 }}>
            🧠 الإذن كان في دماغه…
          </div>
          <div style={{ fontSize: 70, fontWeight: 900, color: RED, lineHeight: 1.2, opacity: p(vt, 28.2, 0.3) }}>📱 مش في السيستم</div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 50, top: 720 }}>
        <Toon look={ME} w={980} face={{ mouth: m, blink: blinkAt(vt), brow: vt < 26.8 ? 'up' : 'neutral', smile: 0.3 }} L={arms.L} R={arms.R} tilt={Math.sin(vt * 1.5) * 2 + m * 2.5} bob={Math.sin(vt * 2) * 4} />
      </div>
      <Vig s={0.55} />
    </AbsoluteFill>
  );
};

/* ── phone screens (IVRA look, same wording as the app) ── */
const PW = 560;
const PH = 1060;
const Field: React.FC<{ label: string; value: string; hot?: number }> = ({ label, value, hot = 0 }) => (
  <div style={{ flex: 1 }}>
    <div style={{ fontSize: 21, fontWeight: 800, color: MUTED, marginBottom: 4 }}>{label}</div>
    <div style={{ padding: '12px 16px', borderRadius: 16, background: '#fff', border: `3px solid ${hot > 0 ? AMBER : 'rgba(0,82,79,.15)'}`, fontSize: 27, fontWeight: 900, color: TXT, boxShadow: hot > 0 ? `0 0 0 ${6 * hot}px rgba(245,166,35,.25)` : 'none' }}>{value}</div>
  </div>
);
const ScrGrant: React.FC<{ vt: number }> = ({ vt }) => {
  const pressed = vt > 35.0;
  return (
    <>
      <div style={{ fontSize: 22, fontWeight: 800, color: TEAL }}>قسمي · الصالة</div>
      <div style={{ fontSize: 36, fontWeight: 900, color: TXT }}>إذن غياب لفترة</div>
      <Card style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="الموظف" value="كريم · W-14" hot={win(vt, 30.4, 32.3, 0.2, 0.2)} />
        <div style={{ display: 'flex', gap: 12 }}>
          <Field label="من" value="10 ديسمبر" hot={win(vt, 32.4, 33.0, 0.15, 0.2)} />
          <Field label="لحد" value="19 ديسمبر" hot={win(vt, 33.04, 33.9, 0.15, 0.2)} />
        </div>
        <div>
          <div style={{ fontSize: 21, fontWeight: 800, color: MUTED, marginBottom: 6 }}>السبب</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {['📚 امتحانات', '🤒 مرضي', '🏠 ظرف عائلي', '📝 سبب تاني'].map((x, i) => {
              const on = i === 0 && vt > 34.6;
              return <span key={i} style={{ padding: '8px 16px', borderRadius: 999, background: on ? TEAL : '#eef3f2', color: on ? '#fff' : TXT, fontSize: 23, fontWeight: 800, transform: `scale(${on ? 1 + 0.08 * (1 - p(vt, 34.6, 0.3)) : 1})` }}>{x}</span>;
            })}
          </div>
        </div>
        <div style={{ padding: '16px', borderRadius: 18, background: pressed ? OK : TEAL, color: '#fff', textAlign: 'center', fontSize: 28, fontWeight: 900, transform: `scale(${vt > 34.9 && vt < 35.1 ? 0.95 : 1})` }}>{pressed ? '✓ اتسجل الإذن (10 يوم)' : 'سجّل الإذن (10 يوم)'}</div>
      </Card>
      <Card style={{ background: '#fff8e6', border: '2px solid rgba(245,166,35,.6)' }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: '#8a5a00', lineHeight: 1.5 }}>أيام الغياب في الفترة دي بتاخد من رصيد أجازاته الشهرية الأول، والباقي «غياب بإذن» (خصم يوم) — مش جزاء 3 أيام.</div>
      </Card>
    </>
  );
};
const Row: React.FC<{ a: string; b: string; c: string; bg: string; k: number }> = ({ a, b, c, bg, k }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderRadius: 20, background: bg, opacity: k, transform: `translateY(${(1 - k) * 20}px)` }}>
    <span style={{ fontSize: 27, fontWeight: 900, color: c }}>{a}</span>
    <span style={{ fontSize: 30, fontWeight: 900, color: c }}>{b}</span>
  </div>
);
const ScrCalc: React.FC<{ vt: number }> = ({ vt }) => (
  <>
    <div style={{ fontSize: 22, fontWeight: 800, color: TEAL }}>كريم · ديسمبر</div>
    <div style={{ fontSize: 36, fontWeight: 900, color: TXT }}>10 أيام غياب بإذن 📚</div>
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Row a="من رصيد الأجازات" b="4 أيام" c={TEAL} bg="#e6f1ef" k={p(vt, 36.48, 0.35)} />
      <Row a="غياب بإذن (يوم بيوم)" b="6 أيام" c="#8a5a00" bg="#fff1d6" k={p(vt, 38.3, 0.35)} />
    </Card>
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 10, opacity: p(vt, 40.2, 0.35) }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, fontWeight: 800, color: MUTED }}>
        <span>من غير إذن</span>
        <span style={{ position: 'relative', color: RED }}>
          18 يوم جزا · −3,600
          <span style={{ position: 'absolute', left: -6, right: -6, top: '50%', height: 5, background: RED, transform: `scaleX(${p(vt, 40.8, 0.35)})`, transformOrigin: 'right' }} />
        </span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 18px', borderRadius: 18, background: '#e3f4ea', border: `3px solid ${OK}`, opacity: p(vt, 40.95, 0.3) }}>
        <span style={{ fontSize: 28, fontWeight: 900, color: OK }}>بالإذن</span>
        <span style={{ fontSize: 34, fontWeight: 900, color: OK }}>6 أيام · −1,200</span>
      </div>
    </Card>
  </>
);
const ScrLog: React.FC<{ vt: number }> = ({ vt }) => (
  <>
    <div style={{ fontSize: 22, fontWeight: 800, color: TEAL }}>قسمي · الصالة</div>
    <div style={{ fontSize: 36, fontWeight: 900, color: TXT }}>الأذونات</div>
    <Card style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 32, fontWeight: 900, color: TXT }}>كريم</span>
        <span style={{ padding: '4px 14px', borderRadius: 999, background: '#e6f1ef', color: TEAL, fontSize: 22, fontWeight: 900 }}>شغال</span>
      </div>
      <div style={{ fontSize: 25, fontWeight: 800, color: MUTED, padding: '4px 10px', borderRadius: 10, background: `rgba(245,166,35,${0.35 * win(vt, 43.48, 44.3, 0.15, 0.2)})` }}>10 → 19 ديسمبر (10 يوم)</div>
      <div style={{ fontSize: 25, fontWeight: 800, color: MUTED, padding: '4px 10px', borderRadius: 10, background: `rgba(245,166,35,${0.35 * win(vt, 42.64, 43.45, 0.15, 0.2)})` }}>📚 امتحانات · سجّله أ. سامح (مدير الصالة)</div>
    </Card>
    {[
      ['منة', '3 → 4 ديسمبر (2 يوم)', '🤒 مرضي · سجّله أ. سامح'],
      ['أحمد', '22 ديسمبر (1 يوم)', '🏠 ظرف عائلي · سجّلته الإدارة'],
    ].map(([n, d, r], i) => (
      <Card key={i} style={{ opacity: 0.7 }}>
        <div style={{ fontSize: 28, fontWeight: 900, color: TXT }}>{n}</div>
        <div style={{ fontSize: 22, fontWeight: 700, color: MUTED }}>{d}</div>
        <div style={{ fontSize: 22, fontWeight: 700, color: MUTED }}>{r}</div>
      </Card>
    ))}
  </>
);

const SOL_POSES = [
  { at: 29.4, L: 'rest', R: 'point' },
  { at: 35.6, L: 'talk', R: 'point' },
  { at: 38.3, L: 'talk2', R: 'point' },
  { at: 41.84, L: 'rest', R: 'point' },
];
const CHIPS = [
  { a: 29.4, b: 35.6, t: 'إذن غياب لفترة' },
  { a: 35.6, b: 41.84, t: 'رصيد الأجازات الأول… والباقي بإذن' },
  { a: 41.84, b: 44.3, t: 'مين سجّله… ولإمتى' },
];
const Solution: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const arms = armsAt(vt, SOL_POSES);
  const m = mouth(vt, f);
  const inK = p(vt, 29.4, 0.55, 'out4');
  const scr = vt < 35.6 ? 0 : vt < 41.84 ? 1 : 2;
  const at = [29.4, 35.6, 41.84][scr];
  const sw = scr === 0 ? 1 : p(vt, at, 0.4, 'out4');
  const chip = CHIPS[scr];
  return (
    <AbsoluteFill>
      <Studio t={vt} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 205, display: 'flex', justifyContent: 'center', zIndex: 30, opacity: p(vt, 29.5, 0.3) }}>
        <div style={{ padding: '10px 30px', borderRadius: 999, background: TEAL, border: `4px solid ${AMBER}`, color: '#fff', fontFamily: font, fontWeight: 900, fontSize: 38, direction: 'rtl', display: 'flex', alignItems: 'center', gap: 14, transform: `scale(${0.9 + 0.1 * p(vt, chip.a, 0.3, 'back')})` }}>
          <Img src={staticFile('ivra-logo-white.png')} style={{ height: 42 }} />
          {chip.t}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 470, top: 310, width: PW, height: PH, borderRadius: 70, background: '#0b0f0f', border: `6px solid ${OUTL}`, padding: 16, transform: `translateX(${(1 - inK) * 700}px) rotate(${3 - 3 * inK}deg)`, boxShadow: '0 30px 80px rgba(0,0,0,.6)' }}>
        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 56, overflow: 'hidden', background: 'linear-gradient(180deg, #f4eee8, #e9f1ef)', direction: 'rtl', fontFamily: font }}>
          <div style={{ height: 70, background: TEAL, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 26px', color: '#fff', fontWeight: 800, fontSize: 22 }}>
            <span>IVRA</span>
            <span>9:41</span>
          </div>
          <div style={{ position: 'absolute', top: 90, left: 18, right: 18, bottom: 0, display: 'flex', flexDirection: 'column', gap: 14, transform: `translateX(${(1 - sw) * -600}px)` }}>
            {scr === 0 ? <ScrGrant vt={vt} /> : scr === 1 ? <ScrCalc vt={vt} /> : <ScrLog vt={vt} />}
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

/* payoff: paid, and first in on the first day back */
const Payoff: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const stamp = win(vt, 44.2, 45.3, 0.1, 0.3);
  const morning = vt >= 46.1;
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill style={{ filter: morning ? 'brightness(1.12) saturate(1.1)' : 'none' }}>
        <RestoBg t={vt} />
        {morning && <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(255,214,150,.28), transparent 60%)' }} />}
        <div style={{ position: 'absolute', left: 180, top: 500 }}>
          <Toon look={KARIM} w={720} face={{ mouth: 0, blink: blinkAt(vt, 4), brow: 'up', smile: 1, lookX: 0 }} L={vt > 48.2 ? POSES.thumb : POSES.rest} R={vt > 45.5 && vt < 48.2 ? POSES.wave : POSES.rest} tilt={Math.sin(vt * 2) * 2} bob={Math.sin(vt * 2.4) * 5} />
        </div>
        <Table top={1300} t={vt} />
      </AbsoluteFill>
      {morning && (
        <div style={{ position: 'absolute', right: 50, top: 460, padding: '10px 24px', borderRadius: 20, background: 'rgba(0,0,0,.55)', border: '3px solid rgba(255,255,255,.4)', fontFamily: font, fontWeight: 900, fontSize: 40, color: '#fff', direction: 'rtl', opacity: p(vt, 46.2, 0.3) }}>
          ☀️ 7:52 ص · أول حضور
        </div>
      )}
      <Kinetic t={vt} at={46.16} until={48.15} text="أول يوم بعد الامتحانات…" top={1190} size={72} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1190, display: 'flex', justifyContent: 'center', opacity: win(vt, 48.2, 50.1, 0.2, 0.2), zIndex: 30 }}>
        <div style={{ transform: `scale(${0.6 + 0.4 * p(vt, 48.2, 0.4, 'back')})`, padding: '14px 34px', borderRadius: 999, background: OK, color: '#fff', fontFamily: font, fontWeight: 900, fontSize: 52, border: `5px solid ${OUTL}` }}>أول واحد في الوردية ⭐</div>
      </div>
      {stamp > 0 && (
        <AbsoluteFill style={{ background: `rgba(0,82,79,${0.85 * stamp})`, alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
          <div style={{ fontFamily: font, fontWeight: 900, fontSize: 150, color: '#fff', direction: 'rtl', opacity: stamp, transform: `scale(${1.3 - 0.3 * p(vt, 44.2, 0.4, 'out4')})` }}>آخر الشهر…</div>
        </AbsoluteFill>
      )}
      <Halftone o={0.05} />
      <Vig s={0.5} />
    </AbsoluteFill>
  );
};

const END_POSES = [
  { at: 49.85, L: 'rest', R: 'wave' },
  { at: 52.7, L: 'rest', R: 'point' },
  { at: 56.4, L: 'thumb', R: 'wave' },
];
const End: React.FC<{ vt: number; f: number }> = ({ vt, f }) => {
  const raw = armsAt(vt, END_POSES);
  const waving = vt < 52.7 || vt > 56.4;
  const R = waving ? { ...raw.R, a2: raw.R.a2 + Math.sin(vt * 9) * 16 } : raw.R;
  const m = mouth(vt, f);
  return (
    <AbsoluteFill>
      <Studio t={vt} warm />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 210, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, zIndex: 20 }}>
        <Img src={staticFile('ivra-logo-white.png')} style={{ width: 420, opacity: p(vt, 49.9, 0.4), transform: `scale(${0.7 + 0.3 * p(vt, 49.9, 0.6, 'back')})` }} />
        <div style={{ fontFamily: font, fontWeight: 900, fontSize: 76, color: '#fff', direction: 'rtl', opacity: p(vt, 50.56, 0.35), transform: `translateY(${(1 - p(vt, 50.56, 0.4)) * 30}px)` }}>
          جرّب <span style={{ color: AMBER }}>14 يوم</span> ببلاش
        </div>
        <div style={{ fontFamily: font, fontWeight: 800, fontSize: 50, color: '#fff', letterSpacing: 2, opacity: p(vt, 51.4, 0.35), padding: '6px 30px', borderRadius: 999, border: '3px solid rgba(255,255,255,.4)' }}>ivra.web.app</div>
      </div>
      <Bubble t={vt} at={52.76} until={70} x={400} y={700} w={640} text="خسرت قبل كده موظف بسبب كلمة متكتبتش؟ 💬" tail="left" size={48} />
      <div style={{ position: 'absolute', left: 420, right: 30, top: 1010, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 44, color: AMBER, direction: 'rtl', opacity: p(vt, 54.4, 0.4) }}>احكيلي في الكومنت 👇</div>
      <div style={{ position: 'absolute', left: -150, top: 900 }}>
        <Toon look={ME} w={820} face={{ mouth: m, blink: blinkAt(vt, 3), brow: 'up', smile: 1, lookX: vt > 52.7 && vt < 56.4 ? 0.8 : 0 }} L={raw.L} R={R} tilt={Math.sin(vt * 1.6) * 2 + m * 2} bob={Math.sin(vt * 2.2) * 5} />
      </div>
      <Vig s={0.5} />
    </AbsoluteFill>
  );
};

/* ── assembly ── */
const S = (t: number) => Math.round(t * EP2_FPS);
const at = (vt: number) => vt + V;
const sfx = (name: string, vt: number, vol: number, dur = 3) => (
  <Sequence from={S(at(vt))} durationInFrames={S(dur)} key={name + vt}>
    <Audio src={staticFile(`sfx/${name}`)} volume={vol} />
  </Sequence>
);
const TURN = 25.2;

export const Ep2: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / EP2_FPS;
  const vt = t - V;
  const cut = (a: number, b: number) => vt >= a && vt < b;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {cut(-1, 4.05) && <Hook vt={vt} f={f} />}
      {cut(4.05, 14.15) && <Ask vt={vt} f={f} />}
      {cut(14.15, 21.1) && <Sheet vt={vt} f={f} />}
      {cut(21.1, TURN) && <Quit vt={vt} f={f} />}
      {cut(TURN, 29.4) && <Turn vt={vt} f={f} />}
      {cut(29.4, 44.2) && <Solution vt={vt} f={f} />}
      {cut(44.2, 49.85) && <Payoff vt={vt} f={f} />}
      {vt >= 49.85 && <End vt={vt} f={f} />}
      {[4.05, 14.15, 21.1, 23.6, TURN, 29.4, 49.85].map((c) => (
        <AbsoluteFill key={c} style={{ background: '#fff', opacity: Math.max(0, 1 - Math.abs(vt - c) / 0.06) * 0.5, pointerEvents: 'none' }} />
      ))}
      <Pip vt={vt} f={f} />
      <Hud t={t} vt={vt} f={f} />
      <Subs vt={vt} chunks={CHUNKS} until={49.85} />
      <Grain f={f} o={0.12} />

      <Sequence from={S(V)}><Audio src={staticFile('ep2/voice.mp3')} volume={1} /></Sequence>
      <Sequence durationInFrames={S(at(TURN) + 0.2)}>
        <Audio src={staticFile('music_bz2.mp3')} volume={(fr) => { const tt = fr / EP2_FPS; return 0.14 * Math.min(1, fr / 10) * (1 - Math.max(0, (tt - (at(TURN) - 0.3)) / 0.4)); }} />
      </Sequence>
      <Sequence from={S(at(TURN))}>
        <Audio src={staticFile('music.mp3')} trimBefore={S(84)} volume={(fr) => { const tt = fr / EP2_FPS + at(TURN); return (tt < at(49.85) ? 0.12 : 0.24) * Math.min(1, fr / 8) * (1 - Math.max(0, (tt - 58.0) / 0.95)); }} />
      </Sequence>
      {sfx('hit.wav', -0.3, 0.6)}
      {sfx('whoosh.wav', 3.95, 0.3)}
      {sfx('pop.wav', 4.3, 0.35, 0.5)}
      {sfx('pop.wav', 7.45, 0.4, 0.5)}
      {sfx('pop.wav', 10.18, 0.4, 0.5)}
      {sfx('whoosh.wav', 12.15, 0.3)}
      {sfx('papers.mp3', 14.1, 0.3, 1.2)}
      {sfx('tick.wav', 16.0, 0.3, 1.0)}
      {sfx('boom.wav', 17.2, 0.5)}
      {sfx('hit.wav', 18.72, 0.5)}
      {sfx('glitch.wav', 18.75, 0.25)}
      {sfx('hit.wav', 22.5, 0.45)}
      {sfx('whoosh.wav', 23.5, 0.3)}
      {sfx('whoosh.wav', TURN - 0.05, 0.3)}
      {sfx('hit.wav', 26.84, 0.35)}
      {sfx('shimmer.wav', 29.4, 0.35)}
      {sfx('pop.wav', 34.6, 0.35, 0.5)}
      {sfx('ding.wav', 35.0, 0.3)}
      {sfx('whoosh.wav', 35.5, 0.25)}
      {sfx('pop.wav', 36.48, 0.3, 0.5)}
      {sfx('pop.wav', 38.3, 0.3, 0.5)}
      {sfx('ding.wav', 40.95, 0.35)}
      {sfx('whoosh.wav', 41.75, 0.25)}
      {sfx('whoosh.wav', 44.15, 0.35)}
      {sfx('ding.wav', 45.5, 0.35)}
      {sfx('ding.wav', 48.2, 0.3)}
      {sfx('shimmer.wav', 49.9, 0.45)}
      {sfx('pop.wav', 52.76, 0.4, 0.5)}
    </AbsoluteFill>
  );
};
