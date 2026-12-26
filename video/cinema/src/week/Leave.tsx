import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, rnd } from '../lib';
import { font } from '../components';
import { Chip, Screen } from '../Sun1';
import { AMBER, CREAM, Grain, OUTL, RED, RestoBg, Studio, TEAL } from '../series/kit';
import { Captions, EndCard, FPS, Question, V, timing } from './kit';
import { Actor as Base, Badge, Bars, Clock, Counter, Shot, Tone, Words, type Act } from './Thief';
import RAW from '../data/leave.json';

/* «أبويا مات!» — an invented story, acted: the captain's father died while he was serving tables. He had asked for the
   day off three times, in the work group, and the manager had answered with a like without listening. Red while they
   shout, cold blue when the manager is alone with the phone, green hospital light behind each voice note, black when he
   understands, and warm only when IVRA comes in. Sound: leave_mix.py. Script: video/series/story-06-leave.md */

const T = timing(RAW);
const { D, LN, A, W, Q, END } = T;
export const LEAVE_DURATION = Math.ceil((V + END) * FPS);
const Z = (i: number) => A(i) + LN(i).dur;
const S = { hook2: W(1, 2) - 0.06, mgr: A(2) - 0.05, break: Z(2) + 0.12, badge: Z(3) + 0.08, alone: Z(3) + 1.95, phone: A(5) - 0.45, notes: A(6) - 0.75, like: A(9) - 0.35, black: Z(10) + 0.1, sorry: A(11) - 0.6, turn: A(12) - 0.3, logo: W(12, 8) - 0.1, bell: W(12, 11) - 0.12, card: W(12, 15) - 0.1, ok: W(12, 19) + 0.45, end: A(13) - 0.15 };
const Actor: React.FC<Act> = (a) => <Base {...a} D={D} />;
const Cold: React.FC<{ o?: number }> = ({ o = 0.6 }) => <><Tone c="#04142c" o={o} /><Tone c="#2f63b8" o={0.3} m="multiply" /></>;

const Rays: React.FC<{ t: number }> = ({ t }) => <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>{Array.from({ length: 34 }).map((_, i) => { const n = Math.floor(t * 14), a = (i / 34) * Math.PI * 2 + n * 0.31, r = 330 + rnd(i + n) * 90; return <path key={i} d={`M${540 + Math.cos(a) * r},${830 + Math.sin(a) * r} L${540 + Math.cos(a - 0.03) * 1500},${830 + Math.sin(a - 0.03) * 1500} L${540 + Math.cos(a + 0.03) * 1500},${830 + Math.sin(a + 0.03) * 1500} Z`} fill="#ff3b2f" opacity={0.35} />; })}</svg>;

/* the hospital corridor behind the voice notes */
const Ward: React.FC<{ t: number; dark: number }> = ({ t, dark }) => (
  <AbsoluteFill style={{ background: '#9fc4b8' }}>
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <rect width={1080} height={1920} fill="#a9cdc1" /><path d="M0,980 H1080 V1920 H0 Z" fill="#6fa596" /><path d="M0,980 H1080" stroke={OUTL} strokeWidth={8} />
      {[150, 540, 930].map((x, i) => <g key={x}><rect x={x - 110} y={90} width={220} height={34} rx={14} fill="#f6fff9" stroke={OUTL} strokeWidth={7} opacity={i === 1 && Math.sin(t * 23) > 0.93 ? 0.5 : 1} /><path d={`M${x - 110},124 L${x - 230},980 H${x + 230} L${x + 110},124 Z`} fill="#f6fff9" opacity={0.13} /></g>)}
      <rect x={690} y={330} width={330} height={700} fill="#dfeee8" stroke={OUTL} strokeWidth={10} /><path d="M855,330 V1030" stroke={OUTL} strokeWidth={8} />{[772, 938].map((x) => <circle key={x} cx={x} cy={500} r={54} fill="#5d8f9c" stroke={OUTL} strokeWidth={8} />)}
      <rect x={672} y={216} width={366} height={88} rx={14} fill="#d8332a" stroke={OUTL} strokeWidth={8} /><text x={855} y={277} textAnchor="middle" fontFamily={font} fontWeight={900} fontSize={48} fill="#fff">العناية المركزة</text>
    </svg>
    <Tone c="#03201c" o={0.25 + dark} />
  </AbsoluteFill>
);

/* ── the work group ── */
const FILL: [string, string][] = [['كريم', 'حد شاف مفتاح المخزن؟'], ['هدى', '😂😂😂'], ['الشيف', 'السمك خلص يا جماعة'], ['كريم', 'مين معايا بكرة؟'], ['هدى', 'صورة المنيو الجديد 📎'], ['الشيف', 'فين العهدة؟'], ['كريم', 'تمام'], ['هدى', 'المعاد 4 ولا 5؟'], ['الشيف', '👌👌'], ['كريم', 'حد ياخد ترابيزة 7'], ['هدى', 'صباح الفل'], ['الشيف', 'البصل قرب يخلص']];
const Bub: React.FC<{ who: string; children: React.ReactNode; o?: number }> = ({ who, children, o = 1 }) => <div style={{ alignSelf: 'flex-start', maxWidth: 720, padding: '14px 28px 18px', borderRadius: '10px 34px 34px 34px', background: '#fff', border: `5px solid ${OUTL}`, fontFamily: font, direction: 'rtl', opacity: o }}><div style={{ fontWeight: 900, fontSize: 30, color: TEAL }}>{who}</div><div style={{ fontWeight: 800, fontSize: 46, color: '#14302e', lineHeight: 1.25 }}>{children}</div></div>;
const Group: React.FC<{ t: number }> = ({ t }) => {
  const n = Math.round(300 * p(t, W(5, 3) - 0.5, 0.9, 'out')), roll = p(t, S.phone + 0.35, 4.6, 'inOut') * 2100;
  return (
    <div style={{ position: 'absolute', left: 120, top: 610, width: 840, height: 1010, borderRadius: 70, background: '#0b0f14', border: `10px solid ${OUTL}`, boxShadow: '0 0 160px rgba(120,190,255,.35)', transform: `translateY(${(1 - p(t, S.phone, 0.45, 'out4')) * 1200}px) rotate(${-2 + Math.sin(t * 27) * 0.25}deg)` }}>
      <div style={{ position: 'absolute', inset: 22, borderRadius: 50, overflow: 'hidden', background: '#dfe8e2' }}>
        <div style={{ position: 'absolute', left: 28, right: 28, top: 170, display: 'flex', flexDirection: 'column', gap: 20, direction: 'rtl', transform: `translateY(${-roll}px)` }}>{[...FILL, ...FILL].map(([w, x], i) => <Bub key={i} who={w}>{x}</Bub>)}</div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 146, background: TEAL, borderBottom: `6px solid ${OUTL}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 34px', direction: 'rtl', fontFamily: font, fontWeight: 900, color: '#fff' }}><span style={{ fontSize: 56 }}>جروب الشغل</span><span style={{ fontSize: 50, minWidth: 84, textAlign: 'center', padding: '2px 24px', borderRadius: 99, background: RED, border: `5px solid ${OUTL}`, transform: `scale(${1 + 0.35 * Math.max(0, 1 - Math.abs(t - W(5, 3) - 0.3) / 0.3)})` }}>{Math.max(12, n)}</span></div>
      </div>
    </div>
  );
};

const DAYS = ['الثلاثاء', 'الأربعاء', 'الخميس'];
const Voice: React.FC<{ t: number; i: number; liked?: number; y: number; big?: number }> = ({ t, i, liked, y, big = 1 }) => {
  const n = 6 + i, k = Math.max(0, Math.min(1, (t - A(n)) / LN(n).dur)), on = t >= A(n) && t < Z(n);
  const like = liked != null ? p(t, liked, 0.3, 'back') : 0;
  return (
    <div style={{ position: 'absolute', left: 90, width: 900, top: y, transform: `scale(${big * lerp(0.6, 1, p(t, i ? A(n) - 0.5 : S.notes + 0.1, 0.35, 'back'))})`, opacity: p(t, i ? A(n) - 0.5 : S.notes, 0.2) }}>
      <div style={{ padding: '20px 34px 24px', borderRadius: '14px 50px 50px 50px', background: '#fff', border: `7px solid ${OUTL}`, boxShadow: on ? '0 0 90px rgba(159,216,255,.55)' : '0 14px 0 rgba(0,0,0,.35)', direction: 'rtl', fontFamily: font, fontWeight: 900 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 38 }}><span style={{ color: TEAL }}>محمد الكابتن</span><span style={{ color: '#6b7d7a' }}>{DAYS[i]}</span></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, marginTop: 10 }}>
          <svg width={84} height={84}><circle cx={42} cy={42} r={38} fill={TEAL} stroke={OUTL} strokeWidth={6} />{on ? <path d="M31,26 V58 M53,26 V58" stroke="#fff" strokeWidth={11} strokeLinecap="round" /> : <path d="M54,24 V60 L26,42 Z" fill="#fff" />}</svg>
          <svg width={700} height={96}>{Array.from({ length: 38 }).map((_, j) => { const h = 14 + rnd(j * 7 + i * 31) * 66 * (on ? 0.75 + 0.35 * Math.sin(t * 16 + j) : 0.8); return <rect key={j} x={686 - j * 18.4} y={48 - h / 2} width={10} height={h} rx={5} fill={j / 38 < k ? '#1f8fd6' : '#b8c6c2'} />; })}</svg>
        </div>
      </div>
      {like > 0 && <div style={{ position: 'absolute', left: 60, bottom: -84, padding: '4px 30px', borderRadius: 99, background: '#fff', border: `7px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 58, color: '#14302e', direction: 'rtl', transform: `scale(${like})`, transformOrigin: '50% 0' }}>👍 المدير</div>}
    </div>
  );
};

export const Leave: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  const note = t < A(7) - 0.55 ? 0 : t < A(8) - 0.55 ? 1 : 2;
  const capTop = seg(S.phone, S.notes) ? 1655 : seg(S.notes, S.like) ? 1560 : seg(S.like, S.black) ? 1690 : seg(S.logo, S.end) ? 1500 : 1600;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1 · the scream */}
      {t < S.mgr && (
        <Shot t={t} a={-V} b={S.mgr} s0={1.75} s1={2.2} x={540} y={740} r0={4} r1={7} kick={W(1, 1) - 0.02} kicks={1.6} hand={2.2}>
          <RestoBg t={t} mood={1} /><Tone c="#7a0010" o={0.5} /><Rays t={t} />
          <Actor t={t} f={f} who="C" x={60} y={510} w={960} brow="angry" smile={-0.6} rage still tears={p(t, 0.3, 0.6)} hurt={0.6} />
        </Shot>
      )}
      {t < S.hook2 && <Words t={t} at={-V} top={t < W(1, 1) - 0.04 ? 250 : 235} size={t < W(1, 1) - 0.04 ? 210 : 240} color={t < W(1, 1) - 0.04 ? '#fff' : '#ff4136'} rot={-2}>{t < W(1, 1) - 0.04 ? 'أبويا…' : 'أبويا مات!'}</Words>}
      {seg(S.hook2, S.mgr) && <Words t={t} at={S.hook2} top={190} size={158}>وأنا واقف هنا<div style={{ height: 14 }} />بخدم الناس!</Words>}
      {/* 2 · the denial */}
      {seg(S.mgr, S.break) && (
        <Shot t={t} a={S.mgr} b={S.break} s0={1.9} s1={2.15} x={540} y={720} r0={-4} r1={-6} kick={W(2, 1)} kicks={1.3} hand={2}>
          <RestoBg t={t} mood={1} /><Tone c="#7a0010" o={0.42} /><Rays t={t} />
          <Actor t={t} f={f} who="M" x={60} y={510} w={960} brow="angry" smile={-0.5} rage still />
        </Shot>
      )}
      {seg(S.mgr, S.break) && <Words t={t} at={S.mgr} top={190} size={150} rot={3}>إنت مقلتليش<div style={{ height: 14 }} />حاجة!</Words>}
      {/* 3 · he breaks */}
      {seg(S.break, S.badge) && (
        <Shot t={t} a={S.break} b={S.badge} s0={1.2} s1={1.55} x={540} y={960} hand={1.2}>
          <RestoBg t={t} mood={0.4} /><Tone c="#060309" o={0.62} />
          <Actor t={t} f={f} who="C" x={90} y={680} w={900} brow="concern" smile={-0.6} lookX={lerp(0.1, -0.5, p(t, S.break, 1.2))} tears={1} hurt={1} tilt={-3} />
        </Shot>
      )}
      {seg(W(3, 2) - 0.05, S.badge) && <Words t={t} at={W(3, 2) - 0.05} top={230} size={190} color="#ff4136">تلات مرات</Words>}
      {/* 4 · the badge on the counter */}
      {seg(S.badge, S.alone) && (
        <Shot t={t} a={S.badge} b={S.alone} s0={1.0} s1={1.14} y={1000} kick={Z(3) + 0.15} kicks={0.7}>
          <AbsoluteFill style={{ background: 'radial-gradient(60% 40% at 50% 50%, #5c3520, #2a170d 70%, #120904)' }} />
          <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>{[500, 760, 1240, 1480].map((y) => <path key={y} d={`M-20,${y} q300,26 560,0 t560,0`} stroke="#3a2012" strokeWidth={10} fill="none" />)}<Badge x={540} y={lerp(700, 990, p(t, S.badge, 0.12, 'in'))} s={lerp(5.2, 3.7, p(t, S.badge, 0.12, 'in'))} r={lerp(-24, 6, p(t, S.badge, 0.18))} /></svg>
          {/* his shadow leaves with the steps */}
          <div style={{ position: 'absolute', left: lerp(-200, -1400, p(t, S.badge + 0.3, 1.5, 'lin')), top: -200, width: 1100, height: 2400, background: '#000', opacity: 0.5, filter: 'blur(60px)', transform: 'rotate(12deg)' }} />
          <Tone c="#04142c" o={0.2 + 0.7 * p(t, S.alone - 0.45, 0.45)} />
        </Shot>
      )}
      {/* 5 · alone */}
      {seg(S.alone, S.phone) && (
        <Shot t={t} a={S.alone} b={S.phone} s0={1} s1={1.12} y={1100}>
          <RestoBg t={t * 0.4} mood={0} /><Cold o={0.62} />
          <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}><Clock t={t} x={760} y={560} r={112} /></svg>
          <Actor t={t} f={f} who="M" x={200} y={790} w={620} brow={t > W(4, 1) - 0.1 ? 'up' : 'concern'} smile={-0.4} lookX={t > W(4, 1) - 0.1 ? 0.4 : -0.5} tilt={3} hurt={0.3} />
          <Counter top={1450} /><svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}><Badge x={800} y={1590} s={1.05} r={6} /></svg><Tone c="#04142c" o={0.25} />
        </Shot>
      )}
      {/* 6 · three hundred messages */}
      {seg(S.phone, S.notes) && (
        <AbsoluteFill style={{ background: 'linear-gradient(#0e2347, #050d1c)' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 110, height: 440, overflow: 'hidden', borderTop: `10px solid ${OUTL}`, borderBottom: `10px solid ${OUTL}`, background: '#0b1c3a' }}><Actor t={t} f={f} who="M" x={-300} y={-560} w={1680} brow={t > W(5, 5) ? 'concern' : 'up'} smile={-0.4} lookX={0.05 + 0.25 * Math.sin(t * 5)} hurt={0.7} still /><Tone c="#0a2350" o={0.25} m="multiply" /></div>
          <Group t={t} />
        </AbsoluteFill>
      )}
      {/* 7 · the three voice notes */}
      {seg(S.notes, S.like) && (
        <AbsoluteFill style={{ background: '#04101f' }}>
          <div style={{ position: 'absolute', left: 0, top: 96, width: 1080, height: 960, overflow: 'hidden', borderBottom: `12px solid ${OUTL}` }}><div style={{ position: 'absolute', left: 0, top: -480, width: 1080, height: 1920 }}>
            <Shot t={t} a={note ? A(6 + note) - 0.55 : S.notes} b={note === 2 ? S.like : A(7 + note) - 0.55} s0={1.04 + note * 0.36} s1={1.14 + note * 0.46} x={note ? 430 : 540} y={600 + note * 30} hand={0.6 + note * 0.4}>
              <Ward t={t} dark={note * 0.17} />
              <Actor t={t} f={f} who="C" x={20} y={290} w={800} brow="concern" smile={-0.35 - note * 0.15} lookX={note ? -0.1 : 0.4} tears={note === 0 ? 0 : note === 1 ? 0.6 : 1} hurt={0.2 + note * 0.4} phone={note < 2} />
            </Shot></div>
            <Tone c="#000" o={Math.max(0, 1 - Math.min(...[7, 8].map((n) => Math.abs(t - (A(n) - 0.55)))) / 0.16)} />
          </div>
          <Voice t={t} i={note} y={1180} />
        </AbsoluteFill>
      )}
      {/* 8 · the like */}
      {seg(S.like, S.black) && (
        <Shot t={t} a={S.like} b={S.black} s0={1.0} s1={1.13} y={900} hand={1.2} kick={W(9, 3) - 0.02} kicks={0.8}>
          <AbsoluteFill style={{ background: 'linear-gradient(#0b1c3a, #040a16)' }} />
          {[0, 1, 2].map((i) => <Voice key={i} t={t} i={i} y={150 + i * 312} liked={W(9, 3) - 0.05 + i * 0.16} />)}
          <div style={{ position: 'absolute', left: 160, top: 1100, width: 760, height: 760, overflow: 'hidden' }}><Actor t={t} f={f} who="M" x={0} y={-75} w={760} brow="concern" smile={-0.6} lookX={0} tears={p(t, A(10) - 0.2, 0.5)} hurt={1.2} /></div>
          <Tone c="#04142c" o={0.12} />
        </Shot>
      )}
      {/* 9 · one word */}
      {seg(S.sorry, S.turn) && (
        <Shot t={t} a={S.sorry} b={S.turn} s0={1.15} s1={1.5} y={880} hand={0.8}>
          <RestoBg t={t * 0.4} mood={0} /><Cold o={0.75} />
          <Actor t={t} f={f} who="M" x={60} y={560} w={960} brow="concern" smile={-0.6} lookX={-0.1} tears={1} hurt={1} tilt={-3} />
        </Shot>
      )}
      {seg(W(11, 5) - 0.05, S.turn) && <Words t={t} at={W(11, 5) - 0.05} top={210} size={230} color={CREAM}>موافق</Words>}
      {/* 10 · from that day on */}
      {seg(S.turn, S.bell) && (
        <AbsoluteFill><Studio t={t} warm /><Tone c="#04142c" o={0.5 * (1 - p(t, S.turn, 1.2))} />
          {FILL.slice(0, 7).map(([w, x], i) => { const g = p(t, W(12, 5) - 0.1 + i * 0.06, 0.8, 'in'); return <div key={i} style={{ position: 'absolute', left: 130 + (i % 3) * 130, top: 460 + i * 150 + g * 1700, transform: `rotate(${(i % 2 ? 1 : -1) * (3 + g * 40)}deg)`, opacity: p(t, S.turn + i * 0.08, 0.2) }}><Bub who={w}>{x}</Bub></div>; })}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 690, display: 'flex', justifyContent: 'center', transform: `scale(${p(t, S.logo, 0.45, 'back')})` }}><Img src={staticFile('ivra-logo-white.png')} style={{ height: 210 }} /></div>
        </AbsoluteFill>
      )}
      {seg(S.turn + 0.2, S.logo) && <Words t={t} at={W(12, 2)} top={230} size={108} color="#ff6b5f">مش رسالة في جروب</Words>}
      {seg(S.bell, S.end) && (
        <AbsoluteFill>
          <Studio t={t} warm />
          {t < S.card ? (
            <>
              <Screen t={t} src="leave/bell.png" iw={914} ih={430} fw={960} fh={452} top={470} enter={S.bell} keys={[{ at: 0, x: 457, y: 215, s: 1 }]} boxes={[{ at: W(12, 12) - 0.05, until: W(12, 13) - 0.05, x: 466, y: 232, w: 418, h: 60, color: AMBER }, { at: W(12, 13) - 0.05, until: W(12, 14) - 0.05, x: 644, y: 294, w: 240, h: 52, color: AMBER }, { at: W(12, 14) - 0.05, until: 999, x: 310, y: 294, w: 300, h: 52, color: AMBER }]} />
              {(['مين', 'إمتى', 'ليه'] as const).map((x, i) => t >= W(12, 12 + i) - 0.05 && <div key={x} style={{ position: 'absolute', right: 70 + i * 325, top: 1080, width: 290, textAlign: 'center', padding: '20px 0', borderRadius: 34, background: AMBER, border: `7px solid ${OUTL}`, color: '#1a1206', fontFamily: font, fontWeight: 900, fontSize: 86, boxShadow: '10px 12px 0 rgba(0,0,0,.35)', transform: `scale(${p(t, W(12, 12 + i) - 0.05, 0.3, 'back')}) rotate(${(i - 1) * 2}deg)` }}>{x}</div>)}
            </>
          ) : t < S.ok ? (
            <Screen t={t} src="leave/card.png" iw={932} ih={432} fw={960} fh={445} top={500} enter={S.card} keys={[{ at: 0, x: 466, y: 216, s: 1 }]} boxes={[{ at: W(12, 16) - 0.1, until: W(12, 19) - 0.1, x: 30, y: 126, w: 352, h: 64, color: AMBER }, { at: W(12, 19) - 0.1, until: 999, x: 650, y: 302, w: 256, h: 100, color: AMBER }]} />
          ) : (
            <Screen t={t} src="leave/ok.png" iw={914} ih={430} fw={960} fh={452} top={500} enter={S.ok} keys={[{ at: 0, x: 457, y: 215, s: 1 }]} boxes={[{ at: S.ok + 0.2, until: 999, x: 500, y: 228, w: 392, h: 66, color: AMBER }]} />
          )}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 260, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 80, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)' }}>{t < S.card ? <>الأجازة <span style={{ color: AMBER }}>طلب</span></> : t < S.ok ? <>وفاضل <span style={{ color: AMBER }}>مستني ردك</span></> : <>والرد <span style={{ color: AMBER }}>وصله</span></>}</div>
          <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />
        </AbsoluteFill>
      )}
      {seg(S.end, Q) && <EndCard D={D} t={t} f={f} at={S.end} w0={W(13, 0)} w4={W(13, 4)} />}
      {t >= Q && <Question D={D} t={t} f={f} at={Q} q1="الأجازات عندك" q2="بتتطلب إزاي؟" opts={['رسالة في الجروب', 'كلام على الواقف', 'ورقة']} />}

      {[S.mgr, S.break].map((c) => <Tone key={c} c="#fff" o={Math.max(0, 1 - Math.abs(t - c) / 0.06) * 0.5} />)}
      {[S.alone, S.notes, S.like, S.sorry].map((c) => seg(c, c + 0.45) && <Tone key={c} c="#000" o={1 - p(t, c, 0.45)} />)}
      {t < S.turn && <Bars h={seg(S.alone, S.black) || seg(S.sorry, S.turn) ? 96 : 0} />}
      <AbsoluteFill style={{ boxShadow: `inset 0 0 ${t < S.turn ? 340 : 200}px rgba(0,0,0,${t < S.turn ? 0.85 : 0.45})`, pointerEvents: 'none', zIndex: 28 }} />
      {t >= S.break && t < S.end && !seg(S.black, S.sorry) && <Captions D={D} t={t} top={capTop} />}
      <Grain f={f} o={0.08} />
      <Sequence from={Math.round(V * FPS)}><Audio src={staticFile('leave/mix.mp3')} /></Sequence>
      {([['whoosh.wav', S.turn, 0.12], ['whoosh.wav', W(12, 5) - 0.1, 0.25], ['shimmer.wav', S.logo, 0.25], ['whoosh.wav', S.bell - 0.1, 0.2], ['pop.wav', W(12, 12) - 0.05, 0.3], ['pop.wav', W(12, 13) - 0.05, 0.3], ['pop.wav', W(12, 14) - 0.05, 0.3], ['whoosh.wav', S.card - 0.1, 0.2], ['ding.wav', S.ok, 0.35], ['hit.wav', S.end, 0.3], ['whoosh.wav', Q - 0.1, 0.3], ['pop.wav', Q + 0.3, 0.25], ['pop.wav', Q + 0.45, 0.25], ['pop.wav', Q + 0.6, 0.25]] as [string, number, number][]).map(([n, at, v], i) => <Sequence key={i} from={Math.round((at + V) * FPS)} durationInFrames={45}><Audio src={staticFile(`sfx/${n}`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
