import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, win } from '../lib';
import { font } from '../components';
import { Cam } from '../Fun';
import { Chip, Screen } from '../Sun1';
import { AMBER, CREAM, Grain, OK, OUTL, RED, RestoBg, Studio, TEAL, TXT, Table, Vig } from '../series/kit';
import { Big, Cap, Captions, EndCard, FPS, Flashes, Mgr, Question, V, timing } from './kit';
import RAW from '../data/bday.json';

/* «قصة عيد الميلاد» — the manager sits with captain Mohamed after closing and tells him a true story (London, 2017,
   from the inquest reports): a guest told the staff about his milk allergy, the chicken was marinated in buttermilk,
   nobody said so. Then the same question lands on the captain, and IVRA is what teaches him to answer it, and what the
   other daily problems go through too. All motion graphics, the series' own characters. The young man, his name and
   the restaurant are never shown. Script and sources: video/series/story-03-birthday.md */

const T = timing(RAW);
const { D, A, W, Q, END } = T;
const B = (i: number) => T.LN(i).start + T.LN(i).dur;
export const BDAY_DURATION = T.DURATION;

const OUT = W(1, 6) + 0.02; // the flame dies on «ومات»
const S = { sit: B(1) + 0.55, pad: W(2, 2) - 0.12, menu: A(3) - 0.2, chair: A(4) - 0.35, ask: A(5) - 0.4, cap: A(6) - 0.35, app: A(7) - 0.4, right: A(8) - 0.05, guest: B(8) + 0.2, hub: A(10) - 0.5, end: A(13) - 0.2 };

/* ── the burger with one candle ── */
const Burger: React.FC<{ t: number; out: number; cold: number; s?: number }> = ({ t, out, cold, s = 1 }) => {
  const lit = t < out;
  const fl = 1 + 0.1 * Math.sin(t * 23) + 0.06 * Math.sin(t * 41);
  const sway = Math.sin(t * 9) * 5;
  return (
    <g transform={`scale(${s})`}>
      <ellipse cx={0} cy={262} rx={390} ry={64} fill="#f7f2ea" stroke={OUTL} strokeWidth={9} />
      <ellipse cx={0} cy={250} rx={300} ry={40} fill="#e6ddcf" />
      <path d="M-250,190 h500 q20,0 16,30 q-8,38 -50,38 h-432 q-42,0 -50,-38 q-4,-30 16,-30 Z" fill="#d9923f" stroke={OUTL} strokeWidth={9} />
      <path d="M-262,150 q-26,0 -26,24 q0,26 28,26 h520 q28,0 28,-26 q0,-24 -26,-24 Z" fill="#c98a4e" stroke={OUTL} strokeWidth={9} />
      <path d="M-230,172 h90 M-90,178 h120 M80,170 h130" stroke="#8a5426" strokeWidth={9} strokeLinecap="round" />
      <path d="M-280,150 q36,-34 72,0 t72,0 t72,0 t72,0 t72,0 t72,0 t72,0 t56,0 l8,-30 h-568 Z" fill="#6fbf5a" stroke={OUTL} strokeWidth={8} strokeLinejoin="round" />
      <path d="M-240,120 h480 v-16 h-480 Z" fill="#e2503e" stroke={OUTL} strokeWidth={7} />
      <path d="M-268,106 Q-262,-70 0,-76 Q262,-70 268,106 Q0,124 -268,106 Z" fill="#e5a24d" stroke={OUTL} strokeWidth={9} />
      <path d="M-214,46 Q-180,-34 -60,-48" fill="none" stroke="#f6cd86" strokeWidth={16} strokeLinecap="round" />
      {[[-120, -14], [-40, -44], [44, -30], [120, -6], [-70, 28], [20, 14], [96, 42], [176, 40], [-170, 40]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx={12} ry={7} fill="#fff1cf" stroke="#a86a22" strokeWidth={3} transform={`rotate(${i * 37} ${x} ${y})`} />)}
      {/* the candle */}
      <rect x={-17} y={-250} width={34} height={184} rx={8} fill="#fff" stroke={OUTL} strokeWidth={8} />
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M-13,${-222 + i * 42} l26,20`} stroke="#ff7aa2" strokeWidth={12} />)}
      <path d="M0,-250 v-22" stroke={OUTL} strokeWidth={7} strokeLinecap="round" />
      {lit ? (
        <g transform={`translate(${sway * 0.4} -272) scale(${1 / Math.sqrt(fl)} ${fl})`}>
          <circle r={190} cy={-40} fill="#ffb63d" opacity={0.16} /><circle r={105} cy={-40} fill="#ffd277" opacity={0.22} />
          <path d={`M0,10 C-44,-14 -30,-62 ${sway},-118 C30,-62 44,-14 0,10 Z`} fill="#ff9d2e" stroke={OUTL} strokeWidth={6} />
          <path d={`M0,4 C-20,-12 -14,-40 ${sway * 0.5},-68 C16,-40 20,-12 0,4 Z`} fill="#fff2b8" />
        </g>
      ) : <Smoke t={t - out} />}
      <g opacity={cold}><path d="M-300,-300 h600 v640 h-600 Z" fill="#04181c" opacity={0} /></g>
    </g>
  );
};
const Smoke: React.FC<{ t: number }> = ({ t }) => (
  <g opacity={0.75 * Math.max(0, 1 - t / 7)}>
    {[0, 1, 2].map((i) => {
      const k = Math.min(1, Math.max(0, (t - i * 0.18) / 1.6)), h = 300 * k;
      const w = (y: number) => Math.sin(t * 1.7 + y * 0.018 + i * 2) * (10 + y * 0.12) + (i - 1) * 12;
      return <path key={i} d={`M0,-276 C${w(h * 0.3)},${-276 - h * 0.35} ${w(h * 0.6)},${-276 - h * 0.65} ${w(h)},${-276 - h}`} fill="none" stroke="#cfdedd" strokeWidth={13 - i * 3} strokeLinecap="round" opacity={0.5 - i * 0.1} />;
    })}
  </g>
);

export const Dark: React.FC<{ o: number }> = ({ o }) => <AbsoluteFill style={{ background: '#020a0c', opacity: o }} />;
const Floor: React.FC = () => <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 690, background: 'linear-gradient(#0c2b2c, #051416)', borderTop: `8px solid ${OUTL}` }} />;

export const Say: React.FC<{ t: number; at: number; x: number; y: number; w?: number; tail?: 'l' | 'r' | 'none'; tone?: string; size?: number; children: React.ReactNode }> = ({ t, at, x, y, w, tail = 'l', tone = '#fff', size = 62, children }) => {
  if (t < at) return null;
  const k = p(t, at, 0.4, 'back');
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, zIndex: 32, transform: `scale(${0.3 + 0.7 * k})`, transformOrigin: tail === 'r' ? '85% 110%' : '15% 110%', background: tone, border: `7px solid ${OUTL}`, borderRadius: 44, padding: '22px 38px', fontFamily: font, fontWeight: 900, fontSize: size, lineHeight: 1.25, color: tone === '#fff' ? TXT : '#fff', direction: 'rtl', textAlign: 'center', boxShadow: '10px 12px 0 rgba(0,0,0,.35)' }}>
      {children}
      {tail !== 'none' && <svg width={70} height={56} style={{ position: 'absolute', bottom: -50, [tail === 'l' ? 'left' : 'right']: 70 }}><path d={tail === 'l' ? 'M6,2 L10,50 L62,2' : 'M64,2 L60,50 L8,2'} fill={tone} stroke={OUTL} strokeWidth={7} strokeLinejoin="round" /><rect x={0} y={-6} width={70} height={11} fill={tone} /></svg>}
    </div>
  );
};

/* ── the captain's order pad: the burger gets written, the allergy never does ── */
const Pad: React.FC<{ t: number; at: number }> = ({ t, at }) => {
  const k = p(t, at, 0.45, 'back');
  const wr = p(t, at + 0.25, 0.7, 'lin');
  return (
    <div style={{ position: 'absolute', left: 170, top: 790, width: 740, height: 660, transform: `translateY(${(1 - k) * 900}px) rotate(-3deg)`, background: '#fffaf0', border: `8px solid ${OUTL}`, borderRadius: 30, boxShadow: '16px 20px 0 rgba(0,0,0,.4)', direction: 'rtl', fontFamily: font, color: TXT }}>
      <div style={{ height: 92, background: TEAL, borderRadius: '20px 20px 0 0', borderBottom: `7px solid ${OUTL}`, color: '#fff', fontSize: 50, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>أوردر · ترابيزة 7</div>
      {[0, 1, 2, 3].map((i) => <div key={i} style={{ position: 'absolute', left: 50, right: 50, top: 230 + i * 118, height: 4, background: '#d9cdb8' }} />)}
      <div style={{ position: 'absolute', right: 60, top: 142, fontSize: 70, fontWeight: 900, clipPath: `inset(-20px 0 -20px ${(1 - wr) * 100}%)` }}>1 برجر فراخ</div>
      <div style={{ position: 'absolute', right: 60, left: 60, top: 262, height: 82, borderRadius: 18, border: `6px dashed ${RED}`, opacity: p(t, at + 1.35, 0.25), display: 'flex', alignItems: 'center', justifyContent: 'center', color: RED, fontSize: 46, fontWeight: 900 }}>الحساسية؟ مش مكتوبة</div>
    </div>
  );
};

/* ── the menu card: what it says, and what it doesn't ── */
const MenuCard: React.FC<{ t: number }> = ({ t }) => {
  const k = p(t, S.menu, 0.5, 'back');
  const hit = W(3, 1) - 0.05, no = W(3, 4) - 0.05;
  const shake = t > hit && t < hit + 0.35 ? Math.sin(t * 85) * 13 * (1 - (t - hit) / 0.35) : 0;
  return (
    <div style={{ position: 'absolute', left: 110 + shake, top: 300, width: 860, transform: `translateX(${(1 - k) * 1100}px) rotate(${2 * (1 - k)}deg)`, background: '#fffaf0', border: `8px solid ${OUTL}`, borderRadius: 40, boxShadow: '16px 20px 0 rgba(0,0,0,.4)', direction: 'rtl', fontFamily: font, color: TXT, padding: '40px 54px 54px' }}>
      <div style={{ textAlign: 'center', fontSize: 44, fontWeight: 900, color: TEAL, letterSpacing: 1 }}>المنيو</div>
      <div style={{ fontSize: 80, fontWeight: 900, marginTop: 10 }}>برجر فراخ مشوي</div>
      <div style={{ height: 5, background: '#d9cdb8', margin: '18px 0 26px' }} />
      {['فراخ مشوية', 'خس وطماطم', 'عيش برجر'].map((x, i) => <div key={x} style={{ display: 'flex', alignItems: 'center', gap: 22, fontSize: 58, fontWeight: 700, marginTop: 14, opacity: p(t, S.menu + 0.25 + i * 0.12, 0.2) }}><span style={{ width: 24, height: 24, borderRadius: 12, background: AMBER, border: `4px solid ${OUTL}` }} />{x}</div>)}
      <div style={{ marginTop: 34, borderRadius: 26, border: `7px dashed ${RED}`, background: '#fdeceb', padding: '22px 26px', textAlign: 'center', color: RED, fontWeight: 900, opacity: p(t, hit, 0.12), transform: `scale(${lerp(1.6, 1, p(t, hit, 0.3, 'out4'))})` }}>
        <div style={{ fontSize: 66 }}>متتبّلة في لبن</div>
        <div style={{ fontSize: 44, opacity: p(t, no - 0.35, 0.2) }}>مش مكتوب في المنيو</div>
      </div>
    </div>
  );
};

/* ── the empty chair ── */
const Chair: React.FC<{ t: number }> = ({ t }) => (
  <AbsoluteFill style={{ background: 'radial-gradient(60% 40% at 50% 46%, #17383a, #061416 60%, #020809)' }}>
    <Floor />
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <path d="M430,0 L650,0 L980,1500 L100,1500 Z" fill="#ffd58a" opacity={0.07} />
      <ellipse cx={540} cy={1500} rx={420} ry={64} fill="#ffd58a" opacity={0.08} />
      {/* chair, seen from behind the table */}
      <g stroke={OUTL} strokeWidth={10} strokeLinejoin="round">
        <path d="M372,1330 L352,1010 M708,1330 L728,1010" stroke="#3b2113" strokeWidth={34} />
        <path d="M330,650 Q540,596 750,650 L734,1010 Q540,1040 346,1010 Z" fill="#6b3a1f" />
        <path d="M384,700 Q540,662 696,700 L684,960 Q540,984 396,960 Z" fill="#8a4c2a" />
        {[455, 540, 625].map((x) => <circle key={x} cx={x} cy={830} r={9} fill="#4d2816" />)}
      </g>
      {/* the table and the plate he left */}
      <path d="M-20,1230 L1100,1230 L1100,1330 L-20,1330 Z" fill="#4a2a18" stroke={OUTL} strokeWidth={10} />
      <g transform="translate(540 1128) scale(.42)"><Burger t={t} out={-9} cold={1} /></g>
    </svg>
  </AbsoluteFill>
);

/* ── IVRA in the middle: every problem goes through it ── */
export type Node = { x: number; y: number; bad: string; good: string; at: number; icon: string };
const NODES: Node[] = [
  { x: 200, y: 480, bad: 'حساسية ضيف', good: 'الكابتن عارف', at: S.hub + 0.75, icon: 'M-22,8 L-22,-26 L22,-26 L22,8 Q22,26 0,26 Q-22,26 -22,8 Z M22,-14 q20,0 14,16 q-4,10 -14,10' },
  { x: 880, y: 480, bad: 'تأخير وغياب', good: 'محسوب لوحده', at: W(10, 0) - 0.05, icon: 'M0,-28 A28,28 0 1 1 -0.1,-28 M0,-16 L0,2 L13,10' },
  { x: 200, y: 850, bad: 'خصم مجهول', good: 'باسم وسبب', at: W(11, 5) - 0.1, icon: 'M-20,-28 L12,-28 L22,-16 L22,28 L-20,28 Z M-8,-8 L12,-8 M-8,6 L12,6' },
  { x: 880, y: 850, bad: 'خناقة المرتب', good: 'واضح للكل', at: W(12, 2) - 0.05, icon: 'M-30,-18 L30,-18 L30,18 L-30,18 Z M0,-9 A9,9 0 1 1 -0.1,-9' },
];
const C0 = { x: 540, y: 665 };
export const Hub: React.FC<{ t: number; nodes: Node[]; from: number }> = ({ t, nodes: NODES, from }) => {
  const k = p(t, from + 0.1, 0.5, 'back');
  const last = NODES.filter((n) => t >= n.at).reduce((m, n) => Math.max(m, n.at), from);
  const beat = 1 + 0.08 * Math.max(0, 1 - (t - last) / 0.4);
  return (
    <>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        {NODES.map((n, i) => {
          const g = p(t, n.at, 0.45, 'out'), on = p(t, from + 0.25 + i * 0.08, 0.35);
          return (
            <g key={i}>
              <path d={`M${n.x},${n.y} L${C0.x},${C0.y}`} stroke="#ff6b61" strokeWidth={9} strokeDasharray="18 16" strokeDashoffset={-t * 90} opacity={on * (1 - g)} />
              <path d={`M${C0.x},${C0.y} L${lerp(C0.x, n.x, g)},${lerp(C0.y, n.y, g)}`} stroke="#3fd08a" strokeWidth={12} strokeLinecap="round" opacity={g > 0 ? 1 : 0} />
            </g>
          );
        })}
        {[0, 1].map((i) => { const r = ((t * 0.7 + i * 0.5) % 1); return <circle key={i} cx={C0.x} cy={C0.y} r={150 + r * 190} fill="none" stroke={AMBER} strokeWidth={6} opacity={(1 - r) * 0.35 * k} />; })}
      </svg>
      <div style={{ position: 'absolute', left: C0.x - 165, top: C0.y - 165, width: 330, height: 330, borderRadius: 165, zIndex: 6, background: `linear-gradient(145deg, #15686a, ${TEAL})`, border: `9px solid ${OUTL}`, boxShadow: `0 0 90px rgba(255,190,80,.35), 0 18px 0 rgba(0,0,0,.35)`, transform: `scale(${k * beat})`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Img src={staticFile('ivra-logo-white.png')} style={{ width: 236 }} /></div>
      {NODES.map((n, i) => {
        const done = t >= n.at, kk = p(t, from + 0.2 + i * 0.08, 0.35, 'back'), g = p(t, n.at, 0.4, 'back');
        return (
          <div key={i} style={{ position: 'absolute', left: n.x - 155, top: n.y - 92, width: 310, transform: `scale(${kk * (done ? 0.9 + 0.1 * g : 1)})`, zIndex: 5, background: done ? '#effaf3' : '#fff0ee', border: `7px solid ${done ? OK : RED}`, borderRadius: 34, padding: '14px 10px 16px', textAlign: 'center', fontFamily: font, direction: 'rtl', boxShadow: '8px 10px 0 rgba(0,0,0,.35)' }}>
            <svg width={76} height={70} viewBox="-38 -35 76 70"><path d={n.icon} fill="none" stroke={done ? OK : RED} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" /></svg>
            <div style={{ fontSize: 40, fontWeight: 900, color: TXT, lineHeight: 1.2 }}>{n.bad}</div>
            <div style={{ fontSize: 34, fontWeight: 900, color: done ? OK : RED, lineHeight: 1.25 }}>{done ? n.good : 'لسه مشكلة'}</div>
          </div>
        );
      })}
    </>
  );
};

export const Bday: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  const dead = p(t, OUT, 0.25);
  const story = t < S.ask;
  const cuts = [S.pad, S.menu, S.cap, S.app, S.right, S.guest, S.hub, S.end, Q];
  // a slow heart under the story: it stops when he does
  const beats: number[] = []; for (let x = S.sit + 0.3; x < S.chair - 0.4; x += 1.05) beats.push(x);
  const sfx: [string, number, number][] = [['whoosh.wav', OUT - 0.08, 0.35], ['boom.wav', OUT + 0.02, 0.6], ['whoosh.wav', S.pad - 0.1, 0.08], ['tick.wav', S.pad + 0.3, 0.3], ['tick.wav', S.pad + 0.55, 0.3], ['whoosh.wav', S.menu - 0.05, 0.09], ['hit.wav', W(3, 1) - 0.05, 0.5], ['boom.wav', W(3, 4) - 0.05, 0.4], ['boom.wav', W(4, 2), 0.45],
    ['pop.wav', S.ask + 0.35, 0.25], ['whoosh.wav', S.cap - 0.1, 0.05], ['hit.wav', W(6, 1) - 0.05, 0.15], ['riser.wav', S.app - 0.75, 0.12], ['shimmer.wav', S.app, 0.4], ['whoosh.wav', S.right - 0.1, 0.25], ['ding.wav', W(8, 3), 0.35], ['whoosh.wav', S.guest - 0.1, 0.25], ['pop.wav', S.guest + 0.2, 0.35], ['ding.wav', W(9, 7), 0.3],
    ['whoosh.wav', S.hub - 0.1, 0.3], ...NODES.map((n): [string, number, number] => ['ding.wav', n.at, 0.4]), ['riser.wav', S.end - 0.8, 0.25], ['hit.wav', S.end, 0.35], ['whoosh.wav', Q - 0.1, 0.35], ['pop.wav', Q + 0.3, 0.3], ['pop.wav', Q + 0.45, 0.3], ['pop.wav', Q + 0.6, 0.3]];
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1 · the hook */}
      {t < S.sit && (
        <Cam t={t} a={-V} b={S.sit} s0={1.0} s1={1.13} x={540} y={960} hit={OUT}>
          <Studio t={t} warm={t < OUT} />
          <Dark o={0.35 + 0.5 * dead} />
          <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}><ellipse cx={540} cy={1330} rx={470} ry={70} fill="#000" opacity={0.35} /><g transform="translate(540 1060) scale(1.12)" opacity={1 - 0.45 * dead}><Burger t={t} out={OUT} cold={dead} /></g></svg>
          {t < OUT && <div style={{ position: 'absolute', left: 30, right: 30, top: 250, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 104, lineHeight: 1.2, color: '#fff', direction: 'rtl', textShadow: '0 7px 0 rgba(0,0,0,.6)' }}>طلب برجر<br /><span style={{ color: AMBER }}>في عيد ميلاده</span></div>}
          {t >= OUT && <div style={{ position: 'absolute', left: 0, right: 0, top: 230, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 250, lineHeight: 1.2, color: RED, direction: 'rtl', textShadow: '0 12px 0 rgba(0,0,0,.7)', transform: `scale(${lerp(1.9, 1, p(t, OUT, 0.28, 'out4'))})` }}>ومات.</div>}
        </Cam>
      )}
      {/* 2 · the manager sits with the captain */}
      {seg(S.sit, S.pad) && (
        <Cam t={t} a={S.sit} b={S.pad} s0={1.0} s1={1.1} x={540} y={960}>
          <RestoBg t={t} mood={0.5} /><Dark o={0.28} />
          <Mgr D={D} t={t} f={f} x={-60} y={640} w={640} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: A(2) - 0.2, L: 'rest', R: 'talk' }]} brow="concern" smile={-0.2} lookX={0.8} />
          <Cap D={D} t={t} f={f} x={500} y={660} w={620} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: A(14) - 0.1, L: 'shrug', R: 'shrug' }, { at: B(14) + 0.4, L: 'rest', R: 'rest' }]} brow={t < B(14) + 0.3 ? 'up' : 'concern'} smile={-0.35} lookX={-0.8} />
          <Table top={1330} t={t} />
          <Say t={t} at={A(14) - 0.05} x={600} y={440} tail="r">مات؟! إزاي؟</Say>
        </Cam>
      )}
      {/* 3 · what he said, and what got written */}
      {seg(S.pad, S.menu) && (<><Studio t={t} /><Dark o={0.45} /><Pad t={t} at={S.pad} /><Say t={t} at={S.pad + 0.05} x={150} y={400} w={780} tone={RED} size={78} tail="l">عندي حساسية لبن</Say></>)}
      {/* 4 · what nobody told him */}
      {seg(S.menu, S.chair) && (<><Studio t={t} /><Dark o={0.45} /><MenuCard t={t} /><Big t={t} at={W(3, 4) - 0.05} top={1352} size={118} color={RED}>ومحدش قاله</Big></>)}
      {/* 5 · the chair */}
      {seg(S.chair, S.ask) && (
        <Cam t={t} a={S.chair} b={S.ask} s0={1.12} s1={1.0} x={540} y={900}>
          <Chair t={t} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 250, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 190, color: '#fff', direction: 'rtl', opacity: p(t, W(4, 2) - 0.05, 0.4) }}>18 سنة</div>
        </Cam>
      )}
      {/* 6 · the same question, to him */}
      {seg(S.ask, S.cap) && (
        <Cam t={t} a={S.ask} b={S.cap} s0={1.42} s1={1.56} x={540} y={800}>
          <RestoBg t={t} mood={0.35} /><Dark o={0.35} />
          <Mgr D={D} t={t} f={f} x={60} y={560} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: W(5, 2) - 0.2, L: 'rest', R: 'point' }]} brow="concern" smile={0} lookX={0.35} />
        </Cam>
      )}
      {seg(S.cap, S.app) && (
        <>
          <Cam t={t} a={S.cap} b={S.app} s0={1.5} s1={1.62} x={540} y={780}>
            <RestoBg t={t} mood={0.35} /><Dark o={0.3} />
            <Cap D={D} t={t} f={f} x={60} y={540} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: W(6, 1) - 0.15, L: 'shrug', R: 'shrug' }]} brow="concern" smile={-0.3} sweat={1} lookX={t < W(6, 1) ? 0.9 : -0.4} />
          </Cam>
          <Big t={t} at={W(6, 1) - 0.05} top={230} size={104} color={RED}>«هسأل المطبخ…»</Big>
        </>
      )}
      {/* 7 · IVRA asks him first: the real screens */}
      {seg(S.app, S.guest) && (
        <>
          <Studio t={t} warm />
          {t < S.right
            ? <Screen key="q" t={t} src="bday/q.png" iw={1084} ih={1310} fw={880} fh={1064} top={320} enter={S.app} keys={[{ at: 0, x: 542, y: 655, s: 1 }]} boxes={[{ at: W(7, 9), until: S.right, x: 60, y: 205, w: 964, h: 190, color: AMBER }]} />
            : <Screen key="a" t={t} src="bday/a.png" iw={1084} ih={1880} fw={880} fh={1064} top={320} enter={S.right - 1} keys={[{ at: 0, x: 542, y: 655, s: 1 }, { at: W(8, 2) + 0.5, x: 542, y: 1240, s: 1 }]} boxes={[{ at: W(8, 2), until: W(8, 5), x: 100, y: 1306, w: 884, h: 124, color: OK }, { at: W(8, 5) + 0.1, until: 99, x: 110, y: 1668, w: 864, h: 180, color: AMBER }]} />}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 172, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 66, color: '#fff', direction: 'rtl', textShadow: '0 5px 0 rgba(0,0,0,.5)', opacity: p(t, S.app + 0.2, 0.3) }}>IVRA بيسأله <span style={{ color: AMBER }}>قبل الضيف</span></div>
        </>
      )}
      {/* 8 · the captain, ready */}
      {seg(S.guest, S.hub) && (
        <>
          <Cam t={t} a={S.guest} b={S.hub} s0={1.36} s1={1.46} x={540} y={800}>
            <RestoBg t={t} />
            <Cap D={D} t={t} f={f} x={60} y={560} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: A(9), L: 'rest', R: 'talk' }, { at: W(9, 8), L: 'rest', R: 'thumb' }]} brow="up" smile={0.9} lookX={-0.3} />
          </Cam>
          <Say t={t} at={S.guest + 0.2} x={90} y={210} w={900} size={64} tail="none">عندي حساسية مكسرات… الطبق ده ينفعني؟</Say>
        </>
      )}
      {/* 9 · everything goes through IVRA */}
      {seg(S.hub, S.end) && (
        <>
          <Studio t={t} warm />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 130, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 84, lineHeight: 1.2, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)', opacity: p(t, S.hub + 0.1, 0.3) }}>مشاكل كل يوم…<br /><span style={{ color: AMBER }}>حلها في مكان واحد</span></div>
          <Hub t={t} nodes={NODES} from={S.hub} />
          <Mgr D={D} t={t} f={f} x={-30} y={1040} w={580} keys={[{ at: -1, L: 'rest', R: 'talk' }]} brow="up" smile={0.5} lookX={0.5} />
          <Cap D={D} t={t} f={f} x={530} y={1060} w={560} brow="up" smile={0.8} lookX={-0.5} />
        </>
      )}
      {t >= S.end && t < Q && <EndCard D={D} t={t} f={f} at={S.end} w0={W(13, 0)} w4={W(13, 4)} />}
      {t >= Q && <Question D={D} t={t} f={f} at={Q} q1="ضيف عنده حساسية…" q2="الكابتن عندك هيعمل إيه؟" opts={['عارف يرد', 'هيسأل المطبخ', 'مش هياخد باله']} />}

      <Flashes t={t} cuts={cuts.slice(3)} />
      <Vig s={story ? 0.62 : 0.42} />
      {seg(S.sit, S.ask) && <div style={{ position: 'absolute', left: 0, right: 0, top: 108, display: 'flex', justifyContent: 'center', zIndex: 40, opacity: win(t, S.sit + 0.3, S.ask, 0.4, 0.2) }}><div style={{ padding: '10px 34px', borderRadius: 999, background: 'rgba(4,14,16,.85)', border: `4px solid ${CREAM}`, color: CREAM, fontFamily: font, fontWeight: 900, fontSize: 42, direction: 'rtl' }}>قصة حقيقية · لندن 2017</div></div>}
      {seg(S.app, S.guest) && <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />}
      {t < S.end && !(t < S.sit) && <Captions D={D} t={t} top={seg(S.app, S.guest) ? 1580 : t >= S.ask ? 1620 : 1540} />}
      <Grain f={f} o={0.07} />

      <Sequence from={Math.round(V * FPS)}><Audio src={staticFile('bday/voice.mp3')} /></Sequence>
      <Sequence durationInFrames={Math.round((S.app + V + 0.6) * FPS)}><Audio src={staticFile('bday/story_bed.mp3')} volume={(fr) => 0.2 * (1 - p(fr / FPS - V, S.app - 0.5, 0.9, 'lin'))} /></Sequence>
      {beats.map((x) => <Sequence key={x} from={Math.round((x + V) * FPS)} durationInFrames={30}><Audio src={staticFile('bday/heart.mp3')} volume={0.32} /></Sequence>)}
      <Sequence from={Math.round((S.app + V) * FPS)}><Audio src={staticFile('music.mp3')} trimBefore={84 * FPS} volume={(fr) => { const tt = fr / FPS + S.app; return 0.1 * Math.min(1, fr / 20) * (1 - Math.max(0, (tt - (END - 0.9)) / 0.8)); }} /></Sequence>
      {sfx.map(([n, at, v], i) => <Sequence key={i} from={Math.max(0, Math.round((at + V) * FPS))} durationInFrames={90}><Audio src={staticFile(`sfx/${n}`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
