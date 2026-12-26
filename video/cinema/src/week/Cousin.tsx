import React from 'react';
import { AbsoluteFill } from 'remotion';
import { lerp, p } from '../lib';
import { font } from '../components';
import { OUTL, RED, TEAL } from '../series/kit';
import { Badge, Shot, Tone, Words } from './Thief';
import { Close, Film, Hi, Ivra, Rage, lengthOf, seg, stage, useT } from './Act';
import RAW from '../data/cousin.json';

/* Story #9 «رقّيت ابن خالتك؟!»: asked for one number to back the promotion, the manager opens an empty drawer. */
const T = stage(RAW);
const { A, W, Z } = T;
export const COUSIN_DURATION = lengthOf(T);
const S = { m1: A(2) - 0.05, c2: A(3) - 0.1, still: Z(3) + 0.12, drawer: A(4) - 1.0, tired: A(5) - 0.5, gone: Z(5) + 0.25, two: A(6) - 0.55, turn: A(7) - 0.4, bell: W(7, 2) - 0.1, exam: W(7, 5) - 0.15, end: A(8) - 0.15 };

const Drawer: React.FC<{ t: number }> = ({ t }) => {
  const o = p(t, S.drawer + 0.05, 0.6, 'inOut'), h = lerp(60, 760, o), spider = lerp(-40, 250, p(t, W(4, 3), 2, 'sine')) + Math.sin(t * 2.4) * 10;
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <rect width={1080} height={1920} fill="#5b3420" />{[300, 520].map((y) => <path key={y} d={`M0,${y} q270,20 540,0 t540,0`} stroke="#4a2816" strokeWidth={9} fill="none" />)}
      <rect x={110} y={560} width={860} height={h} fill="#24140b" stroke={OUTL} strokeWidth={14} /><path d={`M110,560 H970 L900,640 H180 Z`} fill="#170c06" />
      {o > 0.6 && <g opacity={p(t, S.drawer + 0.5, 0.3)}>
        <path d="M130,575 L330,575 M130,575 L130,780 M130,575 L290,720 M190,575 Q200,640 130,640 M250,575 Q260,690 130,705" stroke="#cfc6b8" strokeWidth={4} fill="none" opacity={0.6} />
        <path d={`M700,575 V${600 + spider}`} stroke="#cfc6b8" strokeWidth={3} /><g transform={`translate(700 ${620 + spider})`}><ellipse rx={22} ry={26} fill="#0c0806" stroke="#8d846e" strokeWidth={4} />{[-1, 1].map((d) => [-14, 0, 14].map((y) => <path key={`${d}${y}`} d={`M${d * 18},${y} q${d * 22},-14 ${d * 38},${8 + y * 0.3}`} stroke="#8d846e" strokeWidth={5} fill="none" />))}<circle cx={-7} cy={8} r={5} fill="#fff" /><circle cx={7} cy={8} r={5} fill="#fff" /></g>
        <path d="M360,1090 q-40,0 -40,-34 v-90 q0,-24 26,-24 q26,0 26,24 v76 q0,14 -14,14 q-14,0 -14,-14 v-60" fill="none" stroke="#9aa3a8" strokeWidth={10} strokeLinecap="round" />
        <g transform="rotate(-14 780 1130)"><rect x={700} y={1115} width={170} height={26} rx={6} fill="#f0a52a" stroke={OUTL} strokeWidth={6} /><path d="M870,1115 l34,13 l-34,13 Z" fill="#f3d9b0" stroke={OUTL} strokeWidth={5} /></g>
      </g>}
      <rect x={70} y={560 + h} width={940} height={250} rx={18} fill="#7a4a2c" stroke={OUTL} strokeWidth={14} /><rect x={450} y={640 + h} width={180} height={54} rx={27} fill="#c9a24a" stroke={OUTL} strokeWidth={10} />
    </svg>
  );
};
export const Tag: React.FC<{ x: number; y: number; r: number; off: boolean; name: string }> = ({ x, y, r, off, name }) => <g transform={`translate(${x} ${y}) rotate(${r}) scale(2.5)`} opacity={off ? 0.55 : 1}><rect x={-92} y={-50} width={184} height={96} rx={14} fill="#f4eee8" stroke={OUTL} strokeWidth={5} /><rect x={-92} y={-50} width={22} height={96} rx={8} fill={TEAL} stroke={OUTL} strokeWidth={4} /><text x={12} y={8} textAnchor="middle" fontFamily={font} fontWeight={900} fontSize={name.length > 6 ? 30 : 42} fill="#14302e">{name}</text>{off && <path d="M-80,38 L82,-42" stroke={RED} strokeWidth={10} strokeLinecap="round" />}</g>;

export const Cousin: React.FC = () => {
  const { t, f } = useT();
  return (
    <Film T={T} t={t} f={f} id="cousin" turn={S.turn} end={S.end} cta={8} ask={['الترقية عندك', 'بتمشي إزاي؟', ['بالأقدمية', 'بالإحساس', 'بالقرايب 🤫']]} capFrom={S.c2} capTop={seg(t, S.bell, S.end) ? 1500 : 1620}
      flashes={[S.m1, S.c2]} fades={[S.drawer, S.tired, S.two, S.turn]} bars={[[S.drawer, S.turn]]}
      sfx={[['whoosh.wav', S.turn, 0.15], ['whoosh.wav', S.bell - 0.1, 0.2], ['whoosh.wav', S.exam - 0.1, 0.2], ['ding.wav', W(7, 7), 0.3]]}>
      <Rage T={T} t={t} f={f} who="C" a={-1} b={S.m1} kick={W(1, 2)} kicks={1.5} r0={3} r1={6} hurt={0.3} />
      {t < W(1, 2) - 0.05 && <Words t={t} at={-0.15} top={190} size={200}>ابن خالتك؟!</Words>}
      {seg(t, W(1, 2) - 0.05, S.m1) && <Words t={t} at={W(1, 2) - 0.05} top={170} size={190}>رقّيت<div style={{ height: 10 }} /><span style={{ color: '#ff4136' }}>ابن خالتك؟!</span></Words>}
      <Rage T={T} t={t} f={f} who="M" a={S.m1} b={S.c2} kick={W(2, 1)} />
      {seg(t, S.m1, S.c2) && <Words t={t} at={S.m1} top={200} size={185} color="#ff4136" rot={-3}>أحسن منك!</Words>}
      <Rage T={T} t={t} f={f} who="C" a={S.c2} b={S.still} s0={1.45} s1={1.75} fy={820} r0={2} r1={0} kick={W(3, 4)} kicks={1} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: W(3, 3), L: 'rest', R: 'point' }]} />
      {seg(t, W(3, 3) - 0.05, S.still) && <Words t={t} at={W(3, 3) - 0.05} top={190} size={175}>هاتلي <span style={{ color: '#ff4136' }}>رقم واحد!</span></Words>}
      <Close T={T} t={t} f={f} who="M" a={S.still} b={S.drawer} mood="dark" s0={1.5} s1={1.6} fy={800} brow="up" smile={-0.35} lookX={0.5} still hand={0.2} sweat={1} />
      {seg(t, S.drawer, S.tired) && <Shot t={t} a={S.drawer} b={S.tired} s0={1.02} s1={1.16} y={950}><Drawer t={t} /><Tone c="#04142c" o={0.22} /></Shot>}
      {seg(t, W(4, 6) - 0.05, S.tired) && <Words t={t} at={W(4, 6) - 0.05} top={220} size={220}>مفيش</Words>}
      <Close T={T} t={t} f={f} who="C" a={S.tired} b={S.gone} mood="dark" s0={1.2} s1={1.4} fy={820} brow="concern" smile={-0.4} lookX={lerp(0.1, -0.5, p(t, W(5, 4), 0.6))} tears={0.7 * p(t, W(5, 2), 1)} hurt={0.4} tilt={-3} />
      {seg(t, W(5, 0) - 0.05, W(5, 4) - 0.1) && <Words t={t} at={W(5, 0) - 0.05} top={220} size={190}>3 سنين</Words>}
      {seg(t, S.gone, S.two) && <Tone c="#000" o={1} />}
      {seg(t, S.two, S.turn) && (
        <Shot t={t} a={S.two} b={S.turn} s0={1.0} s1={1.12} y={1000}>
          <AbsoluteFill style={{ background: 'radial-gradient(60% 40% at 50% 50%, #5c3520, #2a170d 70%, #120904)' }} />
          <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>{[420, 700, 1260, 1520].map((y) => <path key={y} d={`M-20,${y} q300,26 560,0 t560,0`} stroke="#3a2012" strokeWidth={10} fill="none" />)}
            <Badge x={540} y={760} s={2.5} r={-6} />{t > W(6, 7) && <path d="M330,850 L760,660" stroke={RED} strokeWidth={26} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p(t, W(6, 7), 0.25)} />}
            <Tag x={540} y={1160} r={5} off={t > W(6, 4)} name="ابن خالتي" /></svg>
          <Tone c="#04142c" o={0.35} />
        </Shot>
      )}
      <Ivra t={t} from={S.turn} until={S.end} logo={S.turn + 0.15} shots={[
        { at: S.bell, src: 'ten/promobell.png', iw: 924, ih: 488, fh: 507, top: 520, title: <>الترقية <Hi>بامتحان</Hi></>, boxes: [{ at: W(7, 2) + 0.3, until: 999, x: 346, y: 230, w: 548, h: 60 }] },
        { at: S.exam, src: 'ten/promo.png', iw: 1036, ih: 770, fh: 713, top: 500, title: <>اللي ينجح <Hi>يستحقها</Hi></>, boxes: [{ at: W(7, 6), until: W(7, 8) - 0.1, x: 40, y: 30, w: 960, h: 250 }, { at: W(7, 8), until: 999, x: 642, y: 602, w: 348, h: 114 }] }]} />
    </Film>
  );
};
