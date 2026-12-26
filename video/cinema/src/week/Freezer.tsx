import React from 'react';
import { AbsoluteFill } from 'remotion';
import { lerp, p, rnd } from '../lib';
import { AMBER, OUTL, RED } from '../series/kit';
import { Shot, Tone, Words } from './Thief';
import { Close, Film, Hi, Ivra, Light, Rage, lengthOf, seg, stage, useT } from './Act';
import { Tag } from './Cousin';
import RAW from '../data/freezer.json';

/* Story #10 «افتح الفريزر!»: unplugged all night, because each of them thought the other one had closed up. */
const T = stage(RAW);
const { A, W, Z } = T;
export const FREEZER_DURATION = lengthOf(T);
const S = { open: Z(1) + 0.05, plug: W(2, 3) - 0.12, when: A(3) - 0.1, night: A(4) - 0.4, who: A(5) - 0.1, sorry: A(6) - 0.15, tags: W(6, 1) - 0.1, bin: A(7) - 0.5, turn: A(8) - 0.4, list: W(8, 4) - 0.2, end: A(9) - 0.15 };

const Fumes: React.FC<{ t: number; o?: number }> = ({ t, o = 1 }) => <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }} opacity={o}>
  {[120, 330, 760, 960].map((x, i) => { const u = (t * 0.55 + i * 0.27) % 1, y = 1750 - u * 1500; return <path key={x} d={`M${x},${y} q60,-70 0,-140 q-60,-70 0,-140 q60,-70 0,-140`} fill="none" stroke="#9ed04a" strokeWidth={34} strokeLinecap="round" opacity={0.75 * Math.sin(u * Math.PI)} />; })}
  {Array.from({ length: 7 }).map((_, i) => { const a = t * (5 + i) + i * 2, x = 540 + Math.cos(a * 0.7 + i) * (300 + i * 26), y = 900 + Math.sin(a) * (260 + i * 30); return <g key={i} transform={`translate(${x} ${y})`}><ellipse cx={-9} cy={-9} rx={14} ry={7 + Math.abs(Math.sin(t * 60)) * 6} fill="#dfe7ea" opacity={0.85} /><ellipse cx={9} cy={-9} rx={14} ry={7 + Math.abs(Math.sin(t * 60)) * 6} fill="#dfe7ea" opacity={0.85} /><ellipse rx={13} ry={9} fill="#15100c" /></g>; })}
</svg>;
const Steak: React.FC<{ x: number; y: number; s: number; r: number; sag: number }> = ({ x, y, s, r, sag }) => <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s} ${s * (1 - sag * 0.12)})`}><path d="M-110,-20 C-120,-90 -20,-110 50,-84 C130,-60 140,20 90,66 C40,104 -50,90 -84,56 C-108,34 -106,10 -110,-20 Z" fill="#8f4a44" stroke={OUTL} strokeWidth={11} /><path d="M-84,-14 C-88,-62 -14,-78 44,-58 C100,-40 106,16 70,46 C30,74 -40,64 -62,40 C-80,24 -82,8 -84,-14 Z" fill="#a8605a" /><path d="M-50,-20 Q0,-46 50,-10 M-30,24 Q20,6 54,28" stroke="#e8cfc0" strokeWidth={9} fill="none" strokeLinecap="round" /><circle cx={-34} cy={4} r={17} fill="#f3e8dc" stroke={OUTL} strokeWidth={6} /></g>;
/* the freezer from outside, door swung open */
const Inside: React.FC<{ t: number }> = ({ t }) => { const o = p(t, S.open + 0.05, 0.4, 'back'); return (
  <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
    <rect width={1080} height={1920} fill="#5d6f73" /><rect x={90} y={250} width={900} height={1400} rx={30} fill="#dfe7ea" stroke={OUTL} strokeWidth={14} /><rect x={150} y={310} width={780} height={1280} rx={16} fill="#1a2326" stroke={OUTL} strokeWidth={12} />
    {[720, 1130].map((y) => <rect key={y} x={156} y={y} width={768} height={22} fill="#8fa0a5" stroke={OUTL} strokeWidth={7} />)}
    <Steak x={330} y={630} s={0.95} r={6} sag={1} /><Steak x={680} y={640} s={1.05} r={-9} sag={1} /><Steak x={500} y={1040} s={1.15} r={4} sag={1} /><Steak x={800} y={1060} s={0.8} r={-14} sag={1} /><Steak x={300} y={1060} s={0.8} r={12} sag={1} />
    {[230, 400, 560, 720, 850].map((x, i) => { const u = (t * 1.6 + i * 0.37) % 1; return <path key={x} d={`M${x},${(i % 2 ? 745 : 1155) + u * u * 330} q14,22 0,32 q-14,-10 0,-32 Z`} fill="#b8433b" opacity={1 - u * 0.6} />; })}
    <path d="M200,1560 q160,-56 340,-20 q180,-40 350,14 q40,36 -60,40 H240 q-80,-6 -40,-34 Z" fill="#b8433b" opacity={0.85} />
    <g transform={`translate(90 0) scale(${lerp(1, 0.12, o)} 1)`}><rect x={0} y={250} width={900} height={1400} rx={30} fill="#eef3f4" stroke={OUTL} strokeWidth={14} /><rect x={790} y={760} width={40} height={320} rx={20} fill="#8fa0a5" stroke={OUTL} strokeWidth={9} /></g>
  </svg>); };
const Plug: React.FC<{ t: number }> = ({ t }) => (
  <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}><rect width={1080} height={1920} fill="#4c5b5e" /><path d="M0,1500 H1080 V1920 H0 Z" fill="#2f3a3c" stroke={OUTL} strokeWidth={9} />{[0, 270, 540, 810].map((x) => <path key={x} d={`M${x},0 V1500`} stroke="#415053" strokeWidth={7} />)}
    <rect x={390} y={560} width={300} height={300} rx={36} fill="#f4eee8" stroke={OUTL} strokeWidth={13} /><circle cx={540} cy={710} r={96} fill="#e2dace" stroke={OUTL} strokeWidth={9} /><circle cx={502} cy={710} r={16} fill={OUTL} /><circle cx={578} cy={710} r={16} fill={OUTL} />
    <g transform={`translate(${620 + Math.sin(t * 3) * 6} 1420) rotate(${-64 + Math.sin(t * 3) * 3})`}><path d="M-10,60 C-40,240 120,330 380,300" fill="none" stroke={OUTL} strokeWidth={42} /><path d="M-10,60 C-40,240 120,330 380,300" fill="none" stroke="#1d2629" strokeWidth={24} /><rect x={-70} y={-60} width={130} height={140} rx={28} fill="#1d2629" stroke={OUTL} strokeWidth={12} /><path d="M-36,-60 V-120 M26,-60 V-120" stroke="#c9d2d5" strokeWidth={20} strokeLinecap="round" /></g>
  </svg>);
const Bin: React.FC<{ t: number }> = ({ t }) => (
  <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
    {[0, 1, 2, 3, 4].map((i) => { const u = p(t, S.bin + 0.35 + i * 0.34, 0.5, 'in'); return u < 1 ? <Steak key={i} x={360 + i * 90} y={lerp(-160, 1130, u)} s={1.05} r={u * 160 + i * 40} sag={1} /> : null; })}
    <path d="M260,1080 H820 L770,1700 H310 Z" fill="#33464a" stroke={OUTL} strokeWidth={14} strokeLinejoin="round" />{[380, 480, 600, 700].map((x) => <path key={x} d={`M${x},1130 L${540 + (x - 540) * 0.84},1660`} stroke="#26363a" strokeWidth={14} />)}<rect x={226} y={1036} width={628} height={70} rx={22} fill="#41585d" stroke={OUTL} strokeWidth={13} />
    {t > S.bin + 1.9 && <><Steak x={420} y={1010} s={0.8} r={-12} sag={1} /><Steak x={640} y={1000} s={0.9} r={16} sag={1} /></>}
  </svg>);

export const Freezer: React.FC = () => {
  const { t, f } = useT();
  return (
    <Film T={T} t={t} f={f} id="freezer" turn={S.turn} end={S.end} cta={9} ask={['مين بيقفل', 'المطعم عندك؟', ['واحد معروف', 'كله بيقفل', 'كله افتكر حد تاني 😬']]} capFrom={S.open} capTop={seg(t, S.list, S.end) ? 1560 : 1620}
      flashes={[S.open, S.when, S.who, S.sorry]} fades={[S.night, S.bin, S.turn]} bars={[[S.bin, S.turn]]}
      sfx={[['whoosh.wav', S.turn, 0.15], ['whoosh.wav', S.list - 0.1, 0.2], ['pop.wav', W(8, 8), 0.3], ['ding.wav', W(8, 12), 0.3]]}>
      <Rage T={T} t={t} f={f} who="M" a={-1} b={S.open} kick={W(1, 3)} kicks={1.3} front={<Fumes t={t} />} />
      {t < W(1, 3) - 0.05 && <Words t={t} at={-0.15} top={210} size={190}>ريحة إيه دي؟!</Words>}
      {seg(t, W(1, 3) - 0.05, S.open) && <Words t={t} at={W(1, 3) - 0.05} top={190} size={200} color="#ff4136">افتح الفريزر!</Words>}
      {seg(t, S.open, S.plug) && <Shot t={t} a={S.open} b={S.plug} s0={1} s1={1.14} y={960} kick={S.open + 0.2} kicks={0.8}><Inside t={t} /><Fumes t={t} o={0.6} /></Shot>}
      {seg(t, S.plug, S.when) && <Shot t={t} a={S.plug} b={S.when} s0={1.02} s1={1.16} y={960} kick={S.plug} kicks={1}><Plug t={t} /><Tone c="#0a1417" o={0.25} /></Shot>}
      {seg(t, S.plug, S.when) && <Words t={t} at={S.plug} top={905} size={230} color="#ff4136" rot={-3}>مفصول!</Words>}
      <Rage T={T} t={t} f={f} who="M" a={S.when} b={S.night} kick={W(3, 1)} r0={3} r1={5} />
      {seg(t, S.when, S.night) && <Words t={t} at={S.when} top={200} size={215}>من إمتى؟!</Words>}
      <Close T={T} t={t} f={f} who="C" a={S.night} b={S.who} mood="cold" s0={1.4} s1={1.55} fy={820} brow="concern" smile={-0.4} lookX={0.4} sweat={1} hurt={0.8} />
      <Rage T={T} t={t} f={f} who="M" a={S.who} b={S.sorry} kick={W(5, 3)} kicks={1.3} />
      {seg(t, S.who, S.sorry) && <Words t={t} at={S.who} top={190} size={170}>مين اللي<div style={{ height: 8 }} /><span style={{ color: '#ff4136' }}>قفل المطعم؟!</span></Words>}
      <Close T={T} t={t} f={f} who="C" a={S.sorry} b={S.tags} mood="dark" s0={1.15} s1={1.2} brow="concern" smile={-0.4} hurt={0.5} />
      {seg(t, S.tags, S.bin) && <Shot t={t} a={S.tags} b={S.bin} s0={1} s1={1.08} y={960}><Light m="dark" t={t} /><svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <Tag x={540} y={620} r={-4} off={false} name="محمد" /><Tag x={540} y={1260} r={4} off={false} name="كريم" />
        {([[W(6, 2) - 0.05, 'M300,780 C120,880 120,1000 300,1100', '300,1100 236,1072 262,1034', AMBER], [W(6, 4) - 0.05, 'M780,1100 C960,1000 960,880 780,780', '780,780 844,808 818,846', RED]] as [number, string, string, string][]).map(([at, d, h, c]) => <g key={d} opacity={p(t, at, 0.1)}><path d={d} fill="none" stroke={OUTL} strokeWidth={42} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p(t, at, 0.4, 'inOut')} /><path d={d} fill="none" stroke={c} strokeWidth={24} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p(t, at, 0.4, 'inOut')} />{t > at + 0.35 && <polygon points={h} fill={c} stroke={OUTL} strokeWidth={12} strokeLinejoin="round" transform={`translate(${c === AMBER ? 14 : -14} ${c === AMBER ? 14 : -14})`} />}</g>)}
      </svg></Shot>}
      {seg(t, S.bin, S.turn) && <Shot t={t} a={S.bin} b={S.turn} s0={1} s1={1.14} y={1150}><Light m="cold" t={t} /><Bin t={t} /><Tone c="#04142c" o={0.2} /></Shot>}
      {seg(t, W(7, 0) - 0.05, W(7, 5) - 0.1) && <Words t={t} at={W(7, 0) - 0.05} top={210} size={138}>لحمة الخميس <span style={{ color: '#ff4136' }}>كلها</span></Words>}
      {seg(t, W(7, 5) - 0.05, S.turn) && <Words t={t} at={W(7, 5) - 0.05} top={210} size={150}>كله افتكر<div style={{ height: 8 }} /><span style={{ color: '#ff4136' }}>حد تاني</span></Words>}
      <Ivra t={t} from={S.turn} until={S.end} logo={S.turn + 0.15} shots={[
        { at: S.list, src: 'ten/check.png', iw: 1036, ih: 1524, fh: 900, top: 470, title: <>لستة قفل <Hi>على موبايله</Hi></>, keys: [{ at: 0, x: 518, y: 485, s: 1 }, { at: W(8, 8) + 0.5, x: 518, y: 700, s: 1 }], boxes: [{ at: W(8, 5), until: W(8, 8) - 0.1, x: 700, y: 40, w: 300, h: 80 }, { at: W(8, 8), until: 999, x: 50, y: 568, w: 936, h: 114 }] }]} />
      {seg(t, W(8, 12) - 0.05, S.end) && <Words t={t} at={W(8, 12) - 0.05} top={1425} size={96} color={AMBER}>كل واحد باسمه ✅</Words>}
    </Film>
  );
};
