import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, rnd, win } from '../lib';
import { font } from '../components';
import { Cam } from '../Fun';
import { Chip, Screen } from '../Sun1';
import { AMBER, CREAM, Grain, OK, OUTL, RED, RestoBg, Studio, TEAL, TXT, Table, Vig } from '../series/kit';
import { Dark, Hub, Say, type Node } from './Bday';
import { Big, Cap, Captions, EndCard, FPS, Flashes, Mgr, Question, Sticker, V, timing } from './kit';
import RAW from '../data/roster.json';

/* «ورقة بـ20 مليون دولار» — the manager tells captain Mohamed a true story (New York, settled in 2022): shifts changed
   without notice, 160 workers complained, and the chain agreed to pay up to $20 million to about 13,000 of them. Then the
   captain turns out to do the same over WhatsApp, and the real IVRA swap and days-off screens are the way out. All motion
   graphics. Script and sources: video/series/story-04-roster.md */

const T = timing(RAW);
const { D, A, W, Q, END } = T;
const B = (i: number) => T.LN(i).start + T.LN(i).dur;
const DRAFT = (RAW as unknown as { lines: { missing: boolean }[] }).lines.some((l) => l.missing);
export const ROSTER_DURATION = T.DURATION;

const FIRE = W(1, 3) - 0.35; // the paper catches on «كلّفت»
const BURNT = W(1, 7) - 0.05; // the number is out on «20»
const S = { sit: B(1) + 0.7, night: W(2, 2) - 0.15, count: A(3) - 0.3, pay: A(4) - 0.35, ask: A(5) - 0.5, cap: A(6) - 0.3, chat: W(6, 7) + 0.45, boss: A(7) - 0.05, app: A(8) - 0.45, two: W(8, 7) - 0.1, bell: A(9) - 0.35, happy: A(10) - 0.3, hub: A(11) - 0.5, end: A(13) - 0.2 };
const NODES: Node[] = [
  { x: 200, y: 480, bad: 'تبديل الشيفت', good: 'بموافقتك', at: S.hub + 0.55, icon: 'M-24,-10 L18,-10 L6,-22 M24,12 L-18,12 L-6,24' },
  { x: 880, y: 480, bad: 'جدول الإجازات', good: 'واصل للكل', at: S.hub + 0.95, icon: 'M-26,-20 L26,-20 L26,26 L-26,26 Z M-26,-6 L26,-6 M-12,-28 L-12,-14 M12,-28 L12,-14' },
  { x: 200, y: 850, bad: 'تأخير وغياب', good: 'محسوب لوحده', at: W(11, 3) - 0.05, icon: 'M0,-28 A28,28 0 1 1 -0.1,-28 M0,-16 L0,2 L13,10' },
  { x: 880, y: 850, bad: 'خناقة المرتب', good: 'واضح للكل', at: W(12, 2) - 0.05, icon: 'M-30,-18 L30,-18 L30,18 L-30,18 Z M0,-9 A9,9 0 1 1 -0.1,-9' },
];

/* ── the roster on the wall, burning from the bottom up ── */
const NAMES = ['محمد', 'كريم', 'هدى', 'سامي', 'منى'], DAYS = ['سبت', 'حد', 'اتنين', 'تلات', 'أربع'];
const SHIFT = ['ص', 'م', 'ص', 'OFF', 'م', 'م', 'ص', 'OFF', 'م', 'ص', 'OFF', 'م', 'ص', 'ص', 'م', 'ص', 'م', 'م', 'ص', 'OFF', 'م', 'OFF', 'ص', 'م', 'ص'];
const COL: Record<string, [string, string]> = { ص: ['#ffe2a8', '#7a4a00'], م: ['#bfe3e0', '#07403d'], OFF: ['#f6c9c4', '#8d1f16'] };
const Paper: React.FC<{ t: number }> = ({ t }) => {
  const k = p(t, FIRE, BURNT - FIRE + 0.25, 'in');
  const base = lerp(1660, 180, k);
  const edge = (x: number, o = 0) => base + o + Math.sin(x * 0.021 + t * 3) * 34 + Math.sin(x * 0.063 - t * 5) * 16 + Math.sin(x * 0.17 + 2) * 9;
  const xs = Array.from({ length: 45 }, (_, i) => 90 + i * 20.5);
  const line = xs.map((x, i) => `${i ? 'L' : 'M'}${x},${edge(x)}`).join(' ');
  const on = t > FIRE - 0.02 && k < 1;
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <defs><clipPath id="burn"><path d={`${line} L1010,0 L70,0 Z`} /></clipPath></defs>
      <g clipPath={t > FIRE - 0.02 ? 'url(#burn)' : undefined}>
        <g transform={`rotate(${-2 + Math.sin(t * 1.3) * 0.5} 540 340)`} style={{ direction: 'rtl' }}>
          <rect x={132} y={352} width={840} height={1130} rx={10} fill="#000" opacity={0.35} />
          <rect x={118} y={336} width={844} height={1130} rx={10} fill="#fffaf0" stroke={OUTL} strokeWidth={8} />
          <rect x={118} y={336} width={844} height={150} rx={10} fill={TEAL} stroke={OUTL} strokeWidth={8} />
          <text x={540} y={438} textAnchor="middle" fontFamily={font} fontWeight={900} fontSize={76} fill="#fff">جدول الشيفتات</text>
          {DAYS.map((d, i) => <text key={d} x={722 - i * 130} y={572} textAnchor="middle" fontFamily={font} fontWeight={900} fontSize={40} fill={TXT}>{d}</text>)}
          {NAMES.map((n, r) => (
            <g key={n}>
              <path d={`M150,${610 + r * 162} H930`} stroke="#d9cdb8" strokeWidth={4} />
              <text x={878} y={706 + r * 162} textAnchor="middle" fontFamily={font} fontWeight={900} fontSize={48} fill={TXT}>{n}</text>
              {DAYS.map((_, c) => { const s = SHIFT[r * 5 + c]; const [bg, fg] = COL[s]; return <g key={c}><rect x={722 - c * 130 - 56} y={636 + r * 162} width={112} height={108} rx={20} fill={bg} stroke={OUTL} strokeWidth={5} /><text x={722 - c * 130} y={706 + r * 162} textAnchor="middle" fontFamily={font} fontWeight={900} fontSize={s === 'OFF' ? 38 : 52} fill={fg}>{s}</text></g>; })}
            </g>
          ))}
        </g>
        {on && <path d={line} fill="none" stroke="#1b0d06" strokeWidth={70} strokeLinejoin="round" opacity={0.9} />}
      </g>
      {t < FIRE + 0.4 && <g transform="translate(540 352)"><circle r={30} fill={RED} stroke={OUTL} strokeWidth={7} /><circle cx={-9} cy={-9} r={8} fill="#ffb3ac" /></g>}
      {on && (
        <g>
          <path d={line} fill="none" stroke="#ff5a1f" strokeWidth={26} strokeLinejoin="round" opacity={0.9} /><path d={line} fill="none" stroke="#ffd36b" strokeWidth={11} strokeLinejoin="round" />
          {xs.filter((_, i) => i % 2 === 0).map((x, i) => {
            const h = (90 + rnd(i * 5) * 120) * (0.75 + 0.35 * Math.sin(t * 17 + i * 1.9)), y = edge(x) + 16, sw = Math.sin(t * 11 + i) * 16;
            return <g key={i}><path d={`M${x - 30},${y} C${x - 34},${y - h * 0.5} ${x + sw - 8},${y - h * 0.6} ${x + sw},${y - h} C${x + sw + 10},${y - h * 0.55} ${x + 34},${y - h * 0.4} ${x + 30},${y} Z`} fill="#ff8a24" stroke={OUTL} strokeWidth={5} /><path d={`M${x - 13},${y} C${x - 14},${y - h * 0.3} ${x + sw * 0.5},${y - h * 0.4} ${x + sw * 0.5},${y - h * 0.58} C${x + sw * 0.5 + 6},${y - h * 0.3} ${x + 14},${y - h * 0.2} ${x + 13},${y} Z`} fill="#ffe27a" /></g>;
          })}
        </g>
      )}
      {t > FIRE && Array.from({ length: 34 }).map((_, i) => { const a = FIRE + rnd(i * 3) * 1.5, u = t - a; if (u < 0 || u > 1.5) return null; return <circle key={i} cx={130 + rnd(i) * 820 + Math.sin(u * 5 + i) * 30} cy={lerp(1500, 500, rnd(i * 7)) - u * 420} r={4 + rnd(i * 9) * 7} fill={i % 3 ? '#ffb347' : '#ff6a2a'} opacity={1 - u / 1.5} />; })}
    </svg>
  );
};

/* ── New York at night, and the phone that says it last ── */
const Night: React.FC<{ t: number }> = ({ t }) => {
  const ring = W(2, 3) - 0.1, buzz = t > ring && t < ring + 0.7 ? Math.sin(t * 95) * 9 : 0, k = p(t, ring, 0.4, 'back');
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(#0a1430, #14204a 55%, #2a2350)' }}>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        {Array.from({ length: 50 }).map((_, i) => <circle key={i} cx={rnd(i) * 1080} cy={rnd(i * 3) * 620} r={1.5 + rnd(i * 5) * 3} fill="#fff" opacity={0.3 + 0.5 * Math.abs(Math.sin(t * 1.4 + i))} />)}
        <circle cx={850} cy={330} r={86} fill="#ffeec2" stroke={OUTL} strokeWidth={7} /><circle cx={815} cy={305} r={74} fill="#101b40" />
        {[[-20, 170, 620], [140, 130, 470], [262, 176, 760], [430, 120, 560], [545, 190, 900], [728, 140, 610], [862, 120, 720], [975, 160, 520]].map(([x, w, h], i) => (
          <g key={i}>
            {i === 4 && <path d={`M${x + w / 2},${1230 - h - 170} V${1230 - h}`} stroke={OUTL} strokeWidth={12} />}
            {i === 4 && <rect x={x + 42} y={1230 - h - 70} width={w - 84} height={80} fill="#131c3d" stroke={OUTL} strokeWidth={7} />}
            <rect x={x} y={1230 - h} width={w} height={h + 20} fill={i % 2 ? '#1a2550' : '#131c3d'} stroke={OUTL} strokeWidth={8} />
            {Array.from({ length: Math.floor(h / 62) * 3 }).map((_, j) => <rect key={j} x={x + 22 + (j % 3) * ((w - 44) / 3)} y={1262 - h + Math.floor(j / 3) * 62} width={24} height={32} rx={4} fill="#ffd98a" opacity={rnd(i * 31 + j) > 0.45 ? 0.9 : 0.1} />)}
          </g>
        ))}
        <path d="M-20,1236 H1100 V1920 H-20 Z" fill="#3a2114" stroke={OUTL} strokeWidth={10} /><path d="M-20,1290 H1100" stroke="#5a3722" strokeWidth={8} />
      </svg>
      <div style={{ position: 'absolute', left: 215 + buzz, top: 640, width: 650, height: 860, borderRadius: 70, background: '#0b0f14', border: `10px solid ${OUTL}`, boxShadow: '18px 24px 0 rgba(0,0,0,.4), 0 0 90px rgba(120,170,255,.25)', transform: `rotate(${-3 + buzz * 0.12}deg)`, fontFamily: font, direction: 'rtl' }}>
        <div style={{ position: 'absolute', inset: 18, borderRadius: 52, background: 'linear-gradient(#22315f, #141d3a)', overflow: 'hidden', color: '#fff', textAlign: 'center' }}>
          <div style={{ marginTop: 70, fontSize: 130, fontWeight: 900, lineHeight: 1 }}>11:48</div><div style={{ fontSize: 40, fontWeight: 700, opacity: 0.8, marginTop: 10 }}>بالليل</div>
          {t >= ring && <div style={{ margin: '50px 28px 0', padding: '24px 28px', borderRadius: 34, background: '#fff', color: TXT, textAlign: 'right', border: `6px solid ${RED}`, transform: `scale(${0.5 + 0.5 * k})` }}><div style={{ fontSize: 40, fontWeight: 900, color: RED }}>الشغل</div><div style={{ fontSize: 50, fontWeight: 900, lineHeight: 1.3 }}>شيفتك بكرة اتغيّر.<br />تعالى 7 الصبح.</div></div>}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ── one, then another, then 160 ── */
const Crowd: React.FC<{ t: number }> = ({ t }) => {
  const one = W(3, 1) - 0.1, two = W(3, 3) - 0.1, all = W(3, 4) - 0.1, end = W(3, 6) + 0.1;
  const n = t < one ? 0 : t < two ? 1 : t < all ? 2 : Math.min(160, Math.round(2 + 158 * p(t, all, end - all, 'in')));
  return (
    <>
      <Studio t={t} /><Dark o={0.5} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 222, textAlign: 'center', fontFamily: font, fontWeight: 900, direction: 'rtl' }}><div style={{ fontSize: 200, lineHeight: 1, color: RED, textShadow: '0 10px 0 rgba(0,0,0,.6)', transform: `scale(${1 + 0.12 * Math.max(0, 1 - (t - end) / 0.35) * (t > end ? 1 : 0)})` }}>{n}</div><div style={{ fontSize: 62, color: '#fff', marginTop: 12 }}>{n < 2 ? 'موظف اشتكى' : n === 2 ? 'موظفين اشتكوا' : 'موظف اشتكوا'}</div></div>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        {Array.from({ length: 160 }).map((_, i) => { const c = i % 16, r = Math.floor(i / 16), on = i < n, x = 114 + c * 56.8, y = 640 + r * 86; return <g key={i} transform={`translate(${x} ${y}) scale(${on ? 1 : 0.82})`} opacity={on ? 1 : 0.2}><circle cy={-20} r={14} fill={on ? RED : '#6d8a88'} stroke={OUTL} strokeWidth={4} /><path d="M-22,28 Q-22,-3 0,-3 Q22,-3 22,28 Z" fill={on ? RED : '#6d8a88'} stroke={OUTL} strokeWidth={4} /></g>; })}
      </svg>
    </>
  );
};

/* ── the bill ── */
const Bill: React.FC<{ x: number; y: number; r: number; s: number }> = ({ x, y, r, s }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><rect x={-90} y={-46} width={180} height={92} rx={12} fill="#7cc46a" stroke={OUTL} strokeWidth={7} /><rect x={-74} y={-31} width={148} height={62} rx={8} fill="none" stroke="#2f6d2a" strokeWidth={4} /><circle r={24} fill="#dff3d6" stroke="#2f6d2a" strokeWidth={4} /><text y={14} textAnchor="middle" fontFamily={font} fontWeight={900} fontSize={38} fill="#2f6d2a">$</text></g>
);
const Pay: React.FC<{ t: number }> = ({ t }) => {
  const at = W(4, 3) - 0.1, n = Math.round(13000 * p(t, at, 0.9, 'out'));
  return (
    <>
      <Studio t={t} /><Dark o={0.45} />
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>{Array.from({ length: 26 }).map((_, i) => { const v = 520 + rnd(i * 3) * 420, y = ((rnd(i * 7) * 2300 + (t - S.pay) * v) % 2300) - 180; return <Bill key={i} x={60 + rnd(i) * 960} y={y} r={Math.sin(t * 2.2 + i) * 38 + rnd(i * 11) * 40} s={0.65 + rnd(i * 5) * 0.6} />; })}</svg>
      <Dark o={0.3} />
      <div style={{ position: 'absolute', left: 60, right: 60, top: 560, padding: '44px 30px 50px', borderRadius: 50, background: '#fffaf0', border: `9px solid ${OUTL}`, boxShadow: '16px 20px 0 rgba(0,0,0,.4)', textAlign: 'center', fontFamily: font, fontWeight: 900, direction: 'rtl', color: TXT, transform: `scale(${lerp(0.6, 1, p(t, S.pay, 0.4, 'back'))})` }}>
        <div style={{ fontSize: 60 }}>لحد 20 مليون دولار</div><div style={{ height: 6, background: '#d9cdb8', margin: '22px 60px' }} /><div style={{ fontSize: 50, color: '#5b6b6a' }}>لحوالي</div>
        <div style={{ fontSize: 190, lineHeight: 1.05, color: RED }}>{(n || 1).toLocaleString('en-US')}</div><div style={{ fontSize: 66 }}>موظف</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1300, textAlign: 'center', fontFamily: font, fontWeight: 800, fontSize: 40, color: CREAM, direction: 'rtl' }}><span style={{ padding: '10px 30px', borderRadius: 999, background: 'rgba(4,14,16,.88)' }}>بسبب مواعيد الشيفتات والإجازات المرضية</span></div>
    </>
  );
};

/* ── the group chat that swallows his message ── */
const CHAT = ['صباح الخير يا رجالة', 'مين معاه مفتاح المخزن؟', '😂😂😂', 'التكييف عطل تاني', 'يا جماعة حد يرد', 'أنا بدّلت بكرة مع كريم', 'مين نازل بدري؟', 'صورة', 'تمام', 'الأوردر وصل', '👍', 'هو بكرة كام فرد؟', 'مين سايب الموبايل ده؟', 'كل سنة وانتوا طيبين', '❤️', 'حد شاف الشاحن؟', 'أوك'];
const Chat: React.FC<{ t: number }> = ({ t }) => {
  const u = t - S.chat, y = -Math.max(0, u - 0.35) * 620 + 40;
  return (
    <div style={{ position: 'absolute', left: 190, top: 330, width: 700, height: 1120, borderRadius: 70, background: '#0b0f14', border: `10px solid ${OUTL}`, boxShadow: '18px 24px 0 rgba(0,0,0,.4)', transform: `translateY(${(1 - p(t, S.chat - 0.1, 0.4, 'back')) * 1300}px) rotate(2deg)`, fontFamily: font, direction: 'rtl', zIndex: 20 }}>
      <div style={{ position: 'absolute', inset: 18, borderRadius: 52, background: '#e9e2d6', overflow: 'hidden' }}>
        <div style={{ transform: `translateY(${110 + y}px)`, padding: '30px 30px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          {CHAT.map((m, i) => { const his = i === 5; return <div key={i} style={{ alignSelf: his ? 'flex-start' : 'flex-end', padding: '16px 28px', borderRadius: 28, background: his ? '#ffe2a8' : '#fff', border: his ? `6px solid ${RED}` : `4px solid ${OUTL}`, fontSize: 42, fontWeight: his ? 900 : 700, color: TXT }}>{m}</div>; })}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 116, background: TEAL, borderBottom: `7px solid ${OUTL}`, color: '#fff', fontSize: 48, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 34px' }}><span>جروب الشيفت</span><span style={{ background: RED, borderRadius: 40, padding: '2px 24px', fontSize: 42 }}>{Math.min(100, Math.round(12 + 88 * p(t, S.chat, 1.2, 'out')))}</span></div>
      </div>
    </div>
  );
};

const Head: React.FC<{ t: number; at: number; a: string; b: string }> = ({ t, at, a, b }) => <div style={{ position: 'absolute', left: 0, right: 0, top: 190, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 74, color: '#fff', direction: 'rtl', textShadow: '0 5px 0 rgba(0,0,0,.5)', opacity: p(t, at, 0.25), transform: `translateY(${(1 - p(t, at, 0.3)) * 30}px)` }}>{a} <span style={{ color: AMBER }}>{b}</span></div>;

export const Roster: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  const lit = p(t, FIRE, 0.4) * (1 - p(t, BURNT + 0.6, 0.8));
  const cuts = [S.night, S.count, S.pay, S.cap, S.boss, S.app, S.two, S.bell, S.happy, S.hub, S.end, Q];
  const sfx: [string, number, number][] = [['hit.wav', -0.1, 0.35], ['riser.wav', FIRE - 0.5, 0.14], ['whoosh.wav', FIRE, 0.22], ['boom.wav', BURNT, 0.55], ['whoosh.wav', S.night - 0.1, 0.09], ['pop.wav', W(2, 3) - 0.1, 0.35], ['whoosh.wav', S.count - 0.1, 0.09], ['pop.wav', W(3, 1) - 0.1, 0.3], ['pop.wav', W(3, 3) - 0.1, 0.3], ['riser.wav', W(3, 4) - 0.3, 0.16], ['boom.wav', W(3, 6) + 0.1, 0.45],
    ['whoosh.wav', S.pay - 0.1, 0.12], ['papers.mp3', S.pay, 0.2], ['hit.wav', W(4, 4), 0.35], ['whoosh.wav', S.cap - 0.1, 0.06], ['whoosh.wav', S.chat - 0.1, 0.2], ['tick.wav', S.chat + 0.4, 0.25], ['tick.wav', S.chat + 0.65, 0.25], ['tick.wav', S.chat + 0.9, 0.25], ['hit.wav', S.boss, 0.25], ['pop.wav', W(7, 3), 0.3], ['pop.wav', W(7, 7), 0.3],
    ['riser.wav', S.app - 0.75, 0.12], ['shimmer.wav', S.app, 0.4], ['pop.wav', W(8, 5), 0.25], ['ding.wav', W(8, 6), 0.35], ['whoosh.wav', S.two - 0.1, 0.2], ['ding.wav', W(8, 9), 0.35], ['whoosh.wav', S.bell - 0.1, 0.2], ['ding.wav', W(9, 2), 0.4], ['whoosh.wav', S.happy - 0.1, 0.2], ['whoosh.wav', S.hub - 0.1, 0.25], ...NODES.map((n): [string, number, number] => ['ding.wav', n.at, 0.35]),
    ['riser.wav', S.end - 0.8, 0.2], ['hit.wav', S.end, 0.35], ['whoosh.wav', Q - 0.1, 0.35], ['pop.wav', Q + 0.3, 0.3], ['pop.wav', Q + 0.45, 0.3], ['pop.wav', Q + 0.6, 0.3]];
  const appOn = seg(S.app, S.happy);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1 · the hook */}
      {t < S.sit && (
        <Cam t={t} a={-V} b={S.sit} s0={1} s1={1.08} x={540} y={960} hit={BURNT}>
          <Studio t={t} warm /><Dark o={0.45 + 0.2 * p(t, BURNT, 0.4)} />
          <AbsoluteFill style={{ background: 'radial-gradient(70% 50% at 50% 60%, rgba(255,120,30,.5), transparent)', opacity: lit * (0.8 + 0.2 * Math.sin(t * 19)) }} />
          {t > FIRE && <div style={{ position: 'absolute', left: 0, right: 0, top: 690, textAlign: 'center', fontFamily: font, fontWeight: 900, direction: 'rtl', color: '#fff', transform: `scale(${1 + 0.1 * Math.max(0, 1 - Math.abs(t - BURNT) / 0.3)})` }}><div style={{ fontSize: 90 }}>لحد</div><div style={{ fontSize: 200, lineHeight: 1.05, color: RED, textShadow: '0 12px 0 rgba(0,0,0,.7)' }}>20 مليون</div><div style={{ fontSize: 130, lineHeight: 1.15, color: AMBER, textShadow: '0 8px 0 rgba(0,0,0,.6)' }}>دولار</div></div>}
          <Paper t={t} />
        </Cam>
      )}
      {/* 2 · the manager tells the captain */}
      {seg(S.sit, S.night) && (
        <Cam t={t} a={S.sit} b={S.night} s0={1} s1={1.09} x={540} y={960}>
          <RestoBg t={t} mood={0.35} /><Dark o={0.22} />
          <Mgr D={D} t={t} f={f} x={-60} y={640} w={640} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: A(2) - 0.2, L: 'rest', R: 'talk' }]} brow="concern" smile={0} lookX={0.8} />
          <Cap D={D} t={t} f={f} x={500} y={660} w={620} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: S.sit + 0.2, L: 'shrug', R: 'shrug' }]} brow="up" smile={-0.2} lookX={-0.8} />
          <Table top={1330} t={t} /><Say t={t} at={S.sit + 0.15} x={455} y={420} w={590} size={58} tail="r">20 مليون عشان ورقة؟!</Say>
        </Cam>
      )}
      {seg(S.night, S.count) && <Cam t={t} a={S.night} b={S.count} s0={1.14} s1={1.03} x={540} y={960}><Night t={t} /></Cam>}
      {seg(S.count, S.pay) && <Crowd t={t} />}
      {seg(S.pay, S.ask) && <Pay t={t} />}
      {/* 3 · and you? */}
      {seg(S.ask, S.cap) && <Cam t={t} a={S.ask} b={S.cap} s0={1.3} s1={1.42} x={540} y={800}><RestoBg t={t} mood={0.2} /><Dark o={0.28} /><Mgr D={D} t={t} f={f} x={60} y={560} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: W(5, 2) - 0.3, L: 'rest', R: 'point' }]} brow="up" smile={0.2} lookX={0.4} /></Cam>}
      {seg(S.cap, S.boss) && (
        <>
          <Cam t={t} a={S.cap} b={S.boss} s0={1.34} s1={1.44} x={540} y={800}><RestoBg t={t} mood={0.2} /><Dark o={0.2} /><Cap D={D} t={t} f={f} x={60} y={560} w={960} keys={[{ at: -1, L: 'rest', R: 'talk' }]} brow="up" smile={0.7} lookX={0.4} /></Cam>
          {t >= S.chat - 0.1 && <><Dark o={0.45 * p(t, S.chat - 0.1, 0.3)} /><Chat t={t} /></>}
          {t < S.chat - 0.1 && <Big t={t} at={W(6, 3) - 0.05} top={230} size={104}>بدّلت مع كريم</Big>}
        </>
      )}
      {seg(S.boss, S.app) && (
        <>
          <Cam t={t} a={S.boss} b={S.app} s0={1.34} s1={1.46} x={540} y={800} hit={S.boss}><RestoBg t={t} mood={0.6} /><Dark o={0.2} /><Mgr D={D} t={t} f={f} x={60} y={560} w={960} keys={[{ at: -1, L: 'shrug', R: 'shrug' }]} brow="angry" smile={-0.2} sweat={0.7} lookX={0.4} /></Cam>
          <Sticker t={t} at={W(7, 3) - 0.05} text="100 رسالة" x={110} y={250} color={RED} rot={-5} /><Sticker t={t} at={W(7, 7) - 0.05} text="الجدول: إنت جاي" x={390} y={400} color={AMBER} rot={4} />
        </>
      )}
      {/* 4 · the real screens */}
      {appOn && (
        <>
          <Studio t={t} warm />
          {t < S.two && <><Head t={t} at={S.app + 0.1} a="زميلك" b="يوافق" /><Screen t={t} src="roster/peer.png" iw={1084} ih={560} fw={960} fh={496} top={520} enter={S.app} keys={[{ at: 0, x: 542, y: 280, s: 1 }]} boxes={[{ at: W(8, 5), until: 99, x: 622, y: 367, w: 360, h: 104, color: OK }]} /></>}
          {seg(S.two, S.bell) && <><Head t={t} at={S.two} a="وبعدين" b="المدير يوافق" /><Screen t={t} src="roster/boss.png" iw={1084} ih={625} fw={960} fh={553} top={520} enter={S.two} keys={[{ at: 0, x: 542, y: 312, s: 1 }]} boxes={[{ at: W(8, 8), until: 99, x: 726, y: 430, w: 256, h: 104, color: OK }]} /></>}
          {seg(S.bell, S.happy) && <><Head t={t} at={S.bell} a="والإشعار بيوصل" b="لوحده" /><Screen t={t} src="roster/bell.png" iw={904} ih={657} fw={960} fh={698} top={480} enter={S.bell} keys={[{ at: 0, x: 452, y: 328, s: 1 }]} boxes={[{ at: W(9, 1), until: 99, x: 6, y: 208, w: 892, h: 208, color: AMBER }]} /></>}
        </>
      )}
      {seg(S.happy, S.hub) && <><Cam t={t} a={S.happy} b={S.hub} s0={1.34} s1={1.44} x={540} y={800}><Studio t={t} warm /><Cap D={D} t={t} f={f} x={60} y={560} w={960} keys={[{ at: -1, L: 'shrug', R: 'shrug' }, { at: W(10, 6), L: 'rest', R: 'thumb' }]} brow="up" smile={0.9} lookX={-0.3} /></Cam><Big t={t} at={W(10, 1) - 0.05} top={230} size={96} color="#59d99a">مفيش «قلتلك» تاني</Big></>}
      {/* 5 · everything goes through IVRA */}
      {seg(S.hub, S.end) && (
        <>
          <Studio t={t} warm />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 130, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 84, lineHeight: 1.2, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)', opacity: p(t, S.hub + 0.1, 0.3) }}>مشاكل كل يوم…<br /><span style={{ color: AMBER }}>حلها في مكان واحد</span></div>
          <Hub t={t} nodes={NODES} from={S.hub} />
          <Mgr D={D} t={t} f={f} x={-30} y={1040} w={580} keys={[{ at: -1, L: 'rest', R: 'talk' }]} brow="up" smile={0.5} lookX={0.5} /><Cap D={D} t={t} f={f} x={530} y={1060} w={560} brow="up" smile={0.8} lookX={-0.5} />
        </>
      )}
      {t >= S.end && t < Q && <EndCard D={D} t={t} f={f} at={S.end} w0={W(13, 0)} w4={W(13, 4)} />}
      {t >= Q && <Question D={D} t={t} f={f} at={Q} q1="موظفينك بيعرفوا" q2="شيفتهم إزاي؟" opts={['جروب الواتساب', 'ورقة على الحيطة', 'بالكلام']} />}

      <Flashes t={t} cuts={cuts} /><Vig s={t < S.ask ? 0.55 : 0.42} />
      {seg(S.sit, S.ask) && <div style={{ position: 'absolute', left: 0, right: 0, top: 108, display: 'flex', justifyContent: 'center', zIndex: 40, opacity: win(t, S.sit + 0.2, S.ask, 0.3, 0.2) }}><div style={{ padding: '10px 34px', borderRadius: 999, background: 'rgba(4,14,16,.85)', border: `4px solid ${CREAM}`, color: CREAM, fontFamily: font, fontWeight: 900, fontSize: 42, direction: 'rtl' }}>قصة حقيقية · نيويورك 2022</div></div>}
      {appOn && <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />}
      {t >= S.sit && t < S.end && <Captions D={D} t={t} top={appOn ? 1420 : t >= S.ask ? 1620 : 1540} />}
      {t < S.sit && <Captions D={D} t={t} top={1600} />}
      <Grain f={f} o={0.07} />
      {DRAFT && <div style={{ position: 'absolute', left: 28, bottom: 28, zIndex: 90, padding: '6px 22px', borderRadius: 14, background: 'rgba(0,0,0,.6)', color: '#fff', fontFamily: font, fontWeight: 800, fontSize: 30 }}>مسودة</div>}

      <Sequence from={Math.round(V * FPS)}><Audio src={staticFile('roster/voice.mp3')} /></Sequence>
      <Sequence durationInFrames={Math.round((S.app + V + 0.6) * FPS)}><Audio src={staticFile('roster/bed.mp3')} volume={(fr) => 0.22 * (1 - p(fr / FPS - V, S.app - 0.5, 0.9, 'lin'))} /></Sequence>
      <Sequence from={Math.round((S.app + V) * FPS)}><Audio src={staticFile('music.mp3')} trimBefore={84 * FPS} volume={(fr) => { const tt = fr / FPS + S.app; return 0.1 * Math.min(1, fr / 20) * (1 - Math.max(0, (tt - (END - 0.9)) / 0.8)); }} /></Sequence>
      {sfx.map(([n, at, v], i) => <Sequence key={i} from={Math.max(0, Math.round((at + V) * FPS))} durationInFrames={90}><Audio src={staticFile(`sfx/${n}`)} volume={v} /></Sequence>)}
    </AbsoluteFill>
  );
};
