import React from 'react';
import { AbsoluteFill } from 'remotion';
import { p, rnd } from '../lib';
import { font } from '../components';
import { OUTL } from '../series/kit';
import { Shot, Tone, Words } from './Thief';
import { Close, Film, Hi, HomeBg, Ivra, Rage, lengthOf, seg, stage, useT } from './Act';
import RAW from '../data/guest.json';

/* Story #7 «هو بابا ضيف؟»: three in the morning, still adding up salaries. His daughter asks if daddy is a guest. */
const T = stage(RAW);
const { A, W, Z } = T;
export const GUEST_DURATION = lengthOf(T);
const S = { cap: A(2) - 0.45, sad: A(3) - 0.15, guest: W(3, 5) - 0.1, door: Z(3) + 0.35, turn: A(5) - 0.35, real: W(5, 5) - 0.15, home: A(6) - 0.2, end: A(7) - 0.15 };

const Papers: React.FC<{ t: number }> = ({ t }) => (
  <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
    {Array.from({ length: 34 }).map((_, i) => { const left = i % 2 === 0, k = Math.floor(i / 2); return <g key={i} transform={`translate(${(left ? 60 : 760) + rnd(i) * 40} ${1500 - k * 34}) rotate(${(rnd(i * 3) - 0.5) * 10})`}><rect width={270} height={40} rx={4} fill={i % 5 ? '#f3ead4' : '#ffd98a'} stroke={OUTL} strokeWidth={6} /><path d="M22,16 H180 M22,28 H140" stroke="#8d846e" strokeWidth={4} /></g>; })}
    {Array.from({ length: 6 }).map((_, i) => { const u = (t * 0.5 + i / 6) % 1; return <g key={`f${i}`} transform={`translate(${(i % 2 ? 860 : 150) + (i % 3) * 40 + Math.sin(t * 3 + i) * 30} ${620 + u * 900}) rotate(${u * 300 + i * 40})`} opacity={0.9}><rect x={-46} y={-60} width={92} height={120} fill="#f3ead4" stroke={OUTL} strokeWidth={5} /><path d="M-28,-34 H26 M-28,-12 H16 M-28,10 H26" stroke="#8d846e" strokeWidth={5} /></g>; })}
  </svg>
);

/* her drawing on the back of the door, first without him, then with him */
const Drawing: React.FC<{ t: number; at: number; happy?: boolean }> = ({ t, at, happy }) => {
  const d = (k: number) => ({ pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - p(t, at + k, 0.5, 'inOut'), fill: 'none', strokeWidth: 13, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });
  const man = (x: number, h: number, c: string, k: number, girl?: boolean) => <g transform={`translate(${x} 620)`} stroke={c}><circle cx={0} cy={-h} r={36} {...d(k)} /><path d={`M0,${-h + 36} V-90 M0,-90 L-36,0 M0,-90 L36,0 M-52,${-h + 96} L0,${-h + 70} L52,${-h + 96}`} {...d(k + 0.1)} />{girl && <path d={`M-34,${-h - 14} q-34,30 -22,64 M34,${-h - 14} q34,30 22,64`} {...d(k + 0.2)} />}<path d={`M-13,${-h + 10} q13,${happy || !girl ? 14 : -12} 26,0`} {...d(k + 0.2)} strokeWidth={8} /></g>;
  return (
    <svg viewBox="0 0 800 900" width={800} height={900} style={{ overflow: 'visible' }}>
      <rect x={14} y={18} width={800} height={880} fill="#000" opacity={0.35} /><path d="M6,8 L794,0 L800,888 L0,900 Z" fill="#fffdf4" stroke={OUTL} strokeWidth={9} />
      <g stroke="#e2574c"><path d="M150,620 V330 L330,180 L510,330 V620 Z" {...d(0)} /></g><g stroke="#f0a52a"><circle cx={110} cy={120} r={52} {...d(0.1)} /></g>
      {man(260, 230, '#8a5bd0', 0.25)}{man(390, 170, '#e85fa2', 0.4, true)}
      {happy ? <>{man(520, 260, '#2673c9', 0.5)}<g stroke="#e2574c"><path d="M400,120 C370,70 310,100 340,150 L400,205 L460,150 C490,100 430,70 400,120 Z" {...d(0.75)} /></g></>
        : <>{man(690, 260, '#2673c9', 0.6)}<g stroke="#7a5a3a"><path d="M612,560 h50 v60 h-50 Z M624,560 v-16 h26 v16" {...d(0.8)} strokeWidth={9} /></g></>}
      <text x={400} y={800} textAnchor="middle" fontFamily={font} fontWeight={900} fontSize={happy ? 120 : 112} fill={happy ? '#e2574c' : '#2673c9'} opacity={p(t, at + (happy ? 0.9 : 0.8), 0.25)} transform="rotate(-3 400 800)" style={{ direction: 'rtl' }}>{happy ? 'بابا جه ❤️' : 'بابا… ضيف'}</text>
    </svg>
  );
};

export const Guest: React.FC = () => {
  const { t, f } = useT();
  return (
    <Film T={T} t={t} f={f} id="guest" turn={S.turn} end={S.end} cta={7} ask={['المرتبات عندك', 'بتاخد كام ليلة؟', ['ليلة واحدة', 'كام ليلة', 'متسألش 😅']]} capFrom={S.cap} capTop={seg(t, S.real, S.home) ? 1560 : 1620}
      flashes={[S.cap]} fades={[S.sad, S.door, S.turn]} bars={[[S.sad, S.turn]]} hush={[]}
      sfx={[['whoosh.wav', S.turn, 0.15], ['whoosh.wav', S.real - 0.1, 0.2], ['pop.wav', W(5, 5), 0.3], ['pop.wav', W(5, 6), 0.3], ['pop.wav', W(5, 7), 0.3], ['shimmer.wav', S.home, 0.25]]}>
      <Rage T={T} t={t} f={f} who="M" a={-1} b={S.cap} kick={W(1, 2)} kicks={1.2} s0={1.35} s1={1.6} fy={900} y={600} front={<><Papers t={t} /></>} keys={[{ at: -1, L: 'shrug', R: 'shrug' }]} />
      {t < W(1, 3) - 0.05 && <Words t={t} at={-0.15} top={180} size={190}>الساعة 3<div style={{ height: 8 }} /><span style={{ color: '#ff4136' }}>الفجر!</span></Words>}
      {seg(t, W(1, 3) - 0.05, S.cap) && <Words t={t} at={W(1, 3) - 0.05} top={200} size={150}>ولسه بحسب<div style={{ height: 8 }} />مرتبات!</Words>}

      <Close T={T} t={t} f={f} who="C" a={S.cap} b={S.sad} mood="dark" s0={1.15} s1={1.3} brow="concern" smile={-0.2} lookX={-0.4} tilt={4}
        front={<svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}><rect x={-200} y={-200} width={420} height={2400} fill="#3a2012" stroke={OUTL} strokeWidth={14} /><rect x={150} y={900} width={44} height={130} rx={14} fill="#c9a24a" stroke={OUTL} strokeWidth={8} /></svg>} />

      <Close T={T} t={t} f={f} who="M" a={S.sad} b={S.door} mood="cold" s0={1.2} s1={1.75} fy={800} brow="concern" smile={t < W(3, 2) ? 0.35 : -0.6} lookX={0.1} tears={p(t, W(3, 2), 0.8)} hurt={0.4 + 0.6 * p(t, W(3, 2), 1)} />
      {seg(t, S.guest, S.door) && <Words t={t} at={S.guest} top={210} size={146}>هو بابا <span style={{ color: '#ff4136' }}>ضيف؟</span></Words>}

      {seg(t, S.door, S.turn) && (
        <Shot t={t} a={S.door} b={S.turn} s0={1} s1={1.13} y={900} hand={0.7}>
          <AbsoluteFill style={{ background: '#20324f' }} /><svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}><rect x={60} y={90} width={960} height={2000} fill="#4a5f86" stroke={OUTL} strokeWidth={14} /><rect x={120} y={160} width={840} height={1200} rx={16} fill="#56709b" stroke={OUTL} strokeWidth={8} /><circle cx={930} cy={1480} r={42} fill="#c9a24a" stroke={OUTL} strokeWidth={9} /></svg>
          <div style={{ position: 'absolute', left: 170, top: 270, width: 740, transform: 'rotate(-2deg) scale(.94)' }}><Drawing t={t} at={S.door + 0.1} /></div>
          {/* his own shadow, standing behind that door */}
          <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, filter: 'blur(14px)' }} opacity={0.5 * p(t, A(4) + 0.6, 0.8)}><path d="M620,2000 V1180 C620,1040 760,1010 800,1000 C730,960 730,800 850,800 C970,800 970,960 900,1000 C940,1010 1080,1040 1080,1180 V2000 Z" fill="#020814" /></svg>
          <Tone c="#04142c" o={0.3} />
        </Shot>
      )}

      <Ivra t={t} from={S.turn} until={S.home} logo={W(5, 2) - 0.1} shots={[{ at: S.real, src: 'ten/pay.png', iw: 1024, ih: 1440, fh: 810, top: 480, title: <>كله في <Hi>صفحة واحدة</Hi></>, keys: [{ at: 0, x: 512, y: 1010, s: 1 }, { at: W(5, 9) + 0.4, x: 512, y: 420, s: 1 }], boxes: [{ at: W(5, 5), until: W(5, 6) - 0.05, x: 196, y: 590, w: 250, h: 740 }, { at: W(5, 6), until: W(5, 7) - 0.05, x: 86, y: 1112, w: 122, h: 92 }, { at: W(5, 7), until: W(5, 8), x: 10, y: 1112, w: 1004, h: 96 }, { at: W(5, 9) + 0.3, until: 999, x: 528, y: 14, w: 492, h: 210 }], chips: [[W(5, 5), 'الحضور'], [W(5, 6), 'السلف'], [W(5, 7), 'الخصومات']] }]} />

      {seg(t, S.home, S.end) && (t < W(6, 6) - 0.12
        ? <Close T={T} t={t} f={f} who="M" a={S.home} b={W(6, 6) - 0.12} mood="warm" bg={<HomeBg />} s0={1.15} s1={1.35} brow="up" smile={0.9} tears={0.8} lookX={0.1} />
        : <Shot t={t} a={W(6, 6) - 0.12} b={S.end} s0={1} s1={1.08} y={900} kick={W(6, 6)} kicks={0.4}><AbsoluteFill style={{ background: 'radial-gradient(70% 50% at 50% 45%, #ffe2a8, #e79a4a)' }} /><div style={{ position: 'absolute', left: 140, top: 300, transform: 'rotate(2deg)' }}><Drawing t={t} at={W(6, 6) - 0.75} happy /></div></Shot>)}
    </Film>
  );
};
