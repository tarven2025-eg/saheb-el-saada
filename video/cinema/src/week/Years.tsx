import React from 'react';
import { AbsoluteFill } from 'remotion';
import { lerp, p, rnd } from '../lib';
import { font } from '../components';
import { AMBER, OUTL } from '../series/kit';
import { Shot, Words } from './Thief';
import { Close, Film, Hi, Ivra, Light, Rage, lengthOf, seg, stage, useT } from './Act';
import RAW from '../data/years.json';

/* Story #8 «وقّعت الصينية على العريس؟!»: ten years of experience… eating in restaurants. */
const T = stage(RAW);
const { A, W, Z } = T;
export const YEARS_DURATION = lengthOf(T);
const S = { c1: A(2) - 0.1, m2: A(3) - 0.12, c2: A(4) - 0.1, m3: A(5) - 0.45, c3: A(6) - 0.1, sad: A(7) - 0.4, cake: W(7, 6) - 0.2, turn: A(8) - 0.4, list: W(8, 4) - 0.15, res: W(8, 8) - 0.2, end: A(9) - 0.15 };

const Plate: React.FC<{ x: number; y: number; r: number; s: number }> = ({ x, y, r, s }) => <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><ellipse rx={92} ry={60} fill="#fbfaf7" stroke={OUTL} strokeWidth={9} /><ellipse rx={54} ry={33} fill="none" stroke="#cfd6d2" strokeWidth={7} /></g>;
/* everything on the tray, in the air */
const Crash: React.FC<{ t: number; at: number }> = ({ t, at }) => { const u = Math.max(0, t - at); return u > 0.95 ? null : <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>{Array.from({ length: 16 }).map((_, i) => { const a = rnd(i) * Math.PI * 2, v = 500 + rnd(i * 3) * 900, x = 540 + Math.cos(a) * v * u * 1.2, y = 1000 + Math.sin(a) * v * u - 500 * u + 900 * u * u; return i % 3 === 0 ? <Plate key={i} x={x} y={y} r={u * 500 * (rnd(i * 5) - 0.5)} s={0.7 + rnd(i * 7)} /> : i % 3 === 1 ? <circle key={i} cx={x} cy={y} r={18 + rnd(i) * 26} fill="#e2574c" stroke={OUTL} strokeWidth={7} /> : <path key={i} d={`M${x},${y} l30,46 l-52,10 Z`} fill="#8fbf4d" stroke={OUTL} strokeWidth={7} transform={`rotate(${u * 400} ${x} ${y})`} />; })}</svg>; };
const Sauce: React.FC = () => <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}><path d="M300,860 C330,800 420,820 430,880 C450,960 410,1000 415,1080 C418,1120 385,1120 382,1080 C378,1010 340,1010 330,950 C300,940 285,900 300,860 Z" fill="#e2574c" stroke={OUTL} strokeWidth={8} opacity={0.95} /><path d="M690,1290 q60,-40 110,10 q20,80 -50,90 q-90,0 -60,-100 Z" fill="#f0a52a" stroke={OUTL} strokeWidth={8} /></svg>;
/* what is left of the wedding */
const Cake: React.FC<{ t: number; at: number }> = ({ t, at }) => { const k = p(t, at + 0.5, 0.7, 'in'); return (
  <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
    <path d="M0,1330 H1080 V1920 H0 Z" fill="#f4eee8" stroke={OUTL} strokeWidth={10} />{[120, 330, 540, 750, 960].map((x) => <path key={x} d={`M${x},1340 q-24,240 0,580`} stroke="#d5cbbb" strokeWidth={9} fill="none" />)}
    <g transform={`rotate(${lerp(0, 15, k)} 760 1330)`}>{[[330, 1180, 420, 150], [385, 1040, 310, 142], [440, 910, 200, 132]].map(([x, y, w, h], i) => <g key={y}><rect x={x} y={y} width={w} height={h} rx={16} fill="#fffaf2" stroke={OUTL} strokeWidth={10} /><path d={Array.from({ length: Math.floor(w / 52) }).map((_, j) => `M${x + 14 + j * 52},${y + 8} q22,44 44,0`).join(' ')} fill="none" stroke={i === 1 ? '#e85fa2' : AMBER} strokeWidth={9} /></g>)}
      <path d="M540,900 C500,840 440,870 480,925 L540,985 L600,925 C640,870 580,840 540,900 Z" fill="#e2574c" stroke={OUTL} strokeWidth={9} transform={`translate(0 ${-60 + k * 20}) scale(1)`} /></g>
    <Plate x={210} y={1480} r={-18} s={1} /><Plate x={860} y={1560} r={30} s={1.2} />
    {Array.from({ length: 26 }).map((_, i) => <rect key={i} x={rnd(i) * 1060} y={1350 + rnd(i * 3) * 480} width={26} height={12} fill={['#e2574c', AMBER, '#2673c9', '#e85fa2'][i % 4]} transform={`rotate(${rnd(i * 7) * 180} ${rnd(i) * 1060} ${1350 + rnd(i * 3) * 480})`} />)}
  </svg>); };
const Tie: React.FC<{ t: number }> = ({ t }) => <div style={{ position: 'absolute', left: 60, top: 1210, padding: '12px 38px', borderRadius: 26, background: '#fffaf0', border: `7px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 52, color: '#14302e', direction: 'rtl', transform: `rotate(-5deg) scale(${p(t, S.c2 + 0.3, 0.35, 'back')})`, boxShadow: '10px 12px 0 rgba(0,0,0,.35)' }}>خبرة: <span style={{ color: '#d8332a' }}>10 سنين</span></div>;

export const Years: React.FC = () => {
  const { t, f } = useT();
  return (
    <Film T={T} t={t} f={f} id="years" turn={S.turn} end={S.end} cta={9} ask={['أغرب واحد', 'وظّفته عمل إيه؟', ['وقّع صينية', 'اختفى أول يوم', 'أكل أكتر ما اشتغل 😂']]} capFrom={S.c1} capTop={seg(t, S.list, S.end) ? 1420 : 1620}
      flashes={[S.c1, S.m2, S.c2, S.c3]} fades={[S.sad, S.turn]} bars={[[S.sad, S.turn]]}
      sfx={[['whoosh.wav', S.turn, 0.15], ['whoosh.wav', S.list - 0.1, 0.2], ['whoosh.wav', S.res - 0.1, 0.2], ['glitch.wav', W(8, 9), 0.2]]}>
      <Rage T={T} t={t} f={f} who="M" a={-1} b={S.c1} kick={0} kicks={1.8} front={<Crash t={t} at={-0.15} />} />
      {t < W(1, 2) - 0.05 && <Words t={t} at={-0.15} top={200} size={165}>وقّعت الصينية</Words>}
      {seg(t, W(1, 2) - 0.05, S.c1) && <Words t={t} at={W(1, 2) - 0.05} top={170} size={210} color="#ff4136" rot={-3}>على العريس؟!</Words>}

      <Close T={T} t={t} f={f} who="C" a={S.c1} b={S.m2} mood="day" s0={1.15} s1={1.25} y={620} brow="concern" smile={-0.3} lookX={-0.3} sweat={1} hurt={0.6} keys={[{ at: -1, L: 'shrug', R: 'shrug' }]} front={<Sauce />} />
      <Rage T={T} t={t} f={f} who="M" a={S.m2} b={S.c2} kick={W(3, 3)} r0={3} r1={6} />
      {seg(t, W(3, 3) - 0.05, S.c2) && <Words t={t} at={W(3, 3) - 0.05} top={190} size={170}>خبرة <span style={{ color: '#ff4136' }}>10 سنين؟!</span></Words>}

      <Close T={T} t={t} f={f} who="C" a={S.c2} b={S.m3} mood="day" rays={false} s0={1.1} s1={1.3} y={620} brow="up" smile={0.95} lookX={0} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: W(4, 3), L: 'rest', R: 'thumb' }]} front={<Tie t={t} />} />
      {seg(t, W(4, 5) - 0.05, S.m3) && <Words t={t} at={W(4, 5) - 0.05} top={210} size={170} color={AMBER}>باكل في مطاعم!</Words>}

      <Close T={T} t={t} f={f} who="M" a={S.m3} b={S.c3} mood="dark" s0={1.5} s1={1.62} fy={800} brow="up" smile={-0.2} lookX={0} still hand={0.2} />
      <Close T={T} t={t} f={f} who="C" a={S.c3} b={S.sad} mood="warm" s0={1.35} s1={1.7} fy={820} brow="up" smile={1} kick={W(6, 1)} kicks={0.5} keys={[{ at: -1, L: 'rest', R: 'thumb' }]} rays={false} />
      {seg(t, S.c3, S.sad) && <Words t={t} at={S.c3} top={190} size={230} color={AMBER} rot={3}>كل خميس!</Words>}

      <Close T={T} t={t} f={f} who="M" a={S.sad} b={S.cake} mood="cold" s0={1.15} s1={1.35} fy={820} brow="concern" smile={-0.5} lookX={-0.2} tilt={3} hurt={0.3} />
      {seg(t, S.cake, S.turn) && <Shot t={t} a={S.cake} b={S.turn} s0={1.02} s1={1.14} y={1080}><Light m="cold" t={t} /><Cake t={t} at={S.cake} /><AbsoluteFill style={{ background: '#04142c', opacity: 0.22 }} /></Shot>}

      <Ivra t={t} from={S.turn} until={S.end} logo={S.turn + 0.15} shots={[
        { at: S.list, src: 'ten/hirelist.png', iw: 1036, ih: 365, fh: 338, top: 620, title: <>بيمتحن <Hi>من موبايله</Hi></>, boxes: [{ at: W(8, 4), until: 999, x: 470, y: 208, w: 206, h: 56 }] },
        { at: S.res, src: 'ten/hire.png', iw: 1036, ih: 600, fh: 556, top: 560, title: <>والنتيجة <Hi>قدامك</Hi></>, boxes: [{ at: W(8, 9), until: 999, x: 610, y: 56, w: 380, h: 54 }] }]} />
    </Film>
  );
};
