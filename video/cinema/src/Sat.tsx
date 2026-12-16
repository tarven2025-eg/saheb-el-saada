import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, rnd, win } from './lib';
import { font } from './components';
import WORDS from './data/sat1_words.json';
import type { W } from './series/kit';

/* «مشكلة من الواقع» #1 — formal series for owners/managers. The host is the owner's own photo (public/host/host.jpg).
   Fast cuts (1–2.5 s), punch zooms, shakes and whip pans; real IVRA texts (penalty row + the notification the
   employee gets: «نازل عليك جزاء…» / «اتخصم … من مرتبك — السبب: …»). */

export const SAT_FPS = 30;
const V = 0.3;
const ws = WORDS as W[];
const at = (s: string, after = -1) => ws.find((w) => w.start > after && w.text.startsWith(s))?.start ?? 0;
const END = ws[ws.length - 1].end;
export const SAT_DURATION = Math.ceil((V + END + 1.8) * SAT_FPS);

const GOLD = '#e9c27a';
const GOLD2 = '#c9913f';
const INK = '#f6f1ea';
const RED = '#ff4b3e';
const TEAL = '#00524F';
const OK = '#2fbf71';

/* cut points (voice seconds) */
const T = {
  emp: at('الموظف'),
  q: at('«اتخصم'),
  forgot: at('وإنت'),
  who: at('مين'),
  when: at('إمتى'),
  what: at('وعلى'),
  paper: at('الورقة'),
  sup: at('والمشرف'),
  result: at('والنتيجة'),
  fight: at('خناقة'),
  trust: at('وثقة'),
  leave: at('وموظف'),
  ivra: at('في'),
  reason: at('بالسبب'),
  by: at('واسم'),
  notif: at('والموظف', 20),
  notPay: at('مش', 24),
  calm: at('ويوم'),
  cta: at('تابعنا'),
};
const CUTS = [T.emp, T.q, T.forgot, T.who, T.paper, T.sup, T.result, T.fight, T.trust, T.leave, T.ivra, T.notif, T.calm, T.cta];
const WHIPS = [T.ivra, T.calm];

/* ── helpers ── */
const punch = (t: number, a: number, k = 0.1) => 1 + k * (1 - p(t, a, 0.35, 'out'));
const shake = (t: number, a: number, amp = 18, d = 0.35) => {
  const e = 1 - p(t, a, d, 'lin');
  if (t < a || e <= 0) return { x: 0, y: 0 };
  return { x: Math.sin(t * 90) * amp * e, y: Math.cos(t * 77) * amp * 0.7 * e };
};

/* full-frame photo with a camera move: `from`/`to` = [scale, originX, originY] */
const Photo: React.FC<{ src: string; t: number; a: number; b: number; from: [number, number, number]; to: [number, number, number]; filter?: string; hit?: number }> = ({ src, t, a, b, from, to, filter, hit }) => {
  const k = p(t, a, b - a, 'sine');
  const s = lerp(from[0], to[0], k) * punch(t, a, 0.08);
  const sh = hit != null ? shake(t, hit) : { x: 0, y: 0 };
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#000' }}>
      <Img src={staticFile(src)} style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, objectFit: 'cover', transformOrigin: `${lerp(from[1], to[1], k)}px ${lerp(from[2], to[2], k)}px`, transform: `translate(${sh.x}px, ${sh.y}px) scale(${s})`, filter }} />
    </AbsoluteFill>
  );
};

const Shade: React.FC<{ top?: number; bottom?: number }> = ({ top = 0.55, bottom = 0.75 }) => (
  <AbsoluteFill style={{ background: `linear-gradient(rgba(0,0,0,${top}) 0%, transparent 26%, transparent 58%, rgba(0,0,0,${bottom}) 100%)`, pointerEvents: 'none' }} />
);

const Big: React.FC<{ t: number; a: number; b: number; text: React.ReactNode; top: number; size?: number; color?: string; rot?: number; slam?: boolean }> = ({ t, a, b, text, top, size = 120, color = INK, rot = 0, slam }) => {
  const o = win(t, a, b, 0.06, 0.12);
  if (o <= 0) return null;
  const k = p(t, a, slam ? 0.28 : 0.4, slam ? 'out4' : 'back');
  const sc = slam ? lerp(2.4, 1, k) : lerp(0.7, 1, k);
  return (
    <div style={{ position: 'absolute', left: 30, right: 30, top, textAlign: 'center', direction: 'rtl', fontFamily: font, fontWeight: 900, fontSize: size, lineHeight: 1.12, color, opacity: o, transform: `rotate(${rot}deg) scale(${sc})`, textShadow: '0 8px 30px rgba(0,0,0,.65), 0 3px 0 rgba(0,0,0,.6)', zIndex: 30 }}>
      {text}
    </div>
  );
};

/* word-by-word captions, the spoken word pops in gold */
const Captions: React.FC<{ vt: number; top?: number }> = ({ vt, top = 1450 }) => {
  const chunks: { words: W[]; a: number; b: number }[] = [];
  let cur: W[] = [];
  ws.forEach((w, i) => {
    cur.push(w);
    const n = ws[i + 1];
    if (/[….،؟!:»]$/.test(w.text) || cur.length >= 3 || !n || n.start - w.end > 0.3) {
      chunks.push({ words: cur, a: cur[0].start, b: n ? n.start : w.end + 0.8 });
      cur = [];
    }
  });
  const c = chunks.find((x) => vt >= x.a - 0.04 && vt < x.b);
  if (!c) return null;
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top, display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '0 20px', direction: 'rtl', zIndex: 45 }}>
      {c.words.map((w, i) => {
        const on = vt >= w.start - 0.03;
        const now = on && vt < w.end + 0.05;
        const k = p(vt, w.start - 0.03, 0.18, 'back');
        return (
          <span key={i} style={{ fontFamily: font, fontWeight: 900, fontSize: 76, lineHeight: 1.25, color: now ? GOLD : INK, opacity: on ? 1 : 0.35, display: 'inline-block', transform: `translateY(${on ? (1 - k) * 22 : 0}px) scale(${on ? 0.86 + 0.14 * k : 0.9})`, textShadow: '0 5px 0 rgba(0,0,0,.75), 0 0 30px rgba(0,0,0,.6)' }}>
            {w.text.replace(/[«»]/g, '')}
          </span>
        );
      })}
    </div>
  );
};

const Tag: React.FC<{ o: number }> = ({ o }) => (
  <div style={{ position: 'absolute', top: 90, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: o, zIndex: 50 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 28px', borderRadius: 999, background: 'rgba(8,8,8,.62)', border: `2px solid ${GOLD}`, fontFamily: font, direction: 'rtl', backdropFilter: 'blur(6px)' }}>
      <span style={{ fontSize: 34, fontWeight: 900, color: GOLD }}>مشكلة من الواقع</span>
      <span style={{ width: 2, height: 30, background: 'rgba(233,194,122,.5)' }} />
      <span style={{ fontSize: 30, fontWeight: 800, color: INK }}>#1 · يوم القبض</span>
    </div>
  </div>
);

/* ── IVRA screens (drawn, real texts) ── */
const PhoneFrame: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ position: 'absolute', width: 640, height: 1300, borderRadius: 86, padding: 18, background: 'linear-gradient(150deg,#3a3d42,#0e0f11 40%,#1d1f22)', boxShadow: '0 80px 160px rgba(0,0,0,.75), inset 0 0 0 2px rgba(255,255,255,.08), inset 0 0 0 10px #050506', ...style }}>
    <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 70, overflow: 'hidden', background: '#f3f6f5', direction: 'rtl', fontFamily: font }}>
      <div style={{ position: 'absolute', top: 18, left: '50%', width: 150, height: 40, marginLeft: -75, borderRadius: 22, background: '#000', zIndex: 5 }} />
      {children}
    </div>
  </div>
);

const PenaltyScreen: React.FC<{ vt: number }> = ({ vt }) => {
  const row = p(vt, T.ivra + 0.35, 0.45, 'back');
  const hiR = win(vt, T.reason, T.by, 0.15, 0.15);
  const hiB = p(vt, T.by, 0.25);
  return (
    <>
      <div style={{ padding: '90px 40px 30px', background: `linear-gradient(160deg, ${TEAL}, #0b7a74)`, color: '#fff' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Img src={staticFile('ivra-logo-white.png')} style={{ height: 46 }} />
          <span style={{ fontSize: 34 }}>🔔</span>
        </div>
        <div style={{ marginTop: 34, fontSize: 52, fontWeight: 900 }}>الجزاءات والخصومات</div>
        <div style={{ marginTop: 8, fontSize: 25, fontWeight: 600, opacity: 0.88, lineHeight: 1.45 }}>اللي بتسجله بيتخصم من مرتب الموظف على طول، وبيوصله إشعار بالسبب</div>
      </div>
      <div style={{ padding: 30, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div style={{ opacity: row, transform: `translateY(${(1 - row) * 60}px) scale(${0.92 + 0.08 * row})`, background: '#fff', borderRadius: 30, padding: '28px 28px', boxShadow: '0 14px 40px rgba(0,60,55,.14)', border: '2px solid rgba(0,82,79,.12)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: 40, fontWeight: 900, color: '#14302e' }}>كريم — يوم</div>
            <div style={{ fontSize: 40, fontWeight: 900, color: RED }}><span style={{ direction: 'ltr', unicodeBidi: 'isolate', display: 'inline-block' }}>−300</span> ج</div>
          </div>
          <div style={{ marginTop: 16, display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 31, fontWeight: 800 }}>
            <span style={{ padding: '8px 18px', borderRadius: 16, background: hiR > 0 ? `rgba(233,194,122,${0.25 + 0.5 * hiR})` : '#eef3f2', color: '#3d2a08', boxShadow: hiR > 0.5 ? `0 0 0 4px ${GOLD}` : 'none' }}>السبب: تأخير متكرر</span>
            <span style={{ padding: '8px 18px', borderRadius: 16, background: hiB > 0 ? `rgba(47,191,113,${0.15 + 0.35 * hiB})` : '#eef3f2', color: '#0c3b23', boxShadow: hiB > 0.5 ? `0 0 0 4px ${OK}` : 'none' }}>من: المشرف أحمد</span>
          </div>
          <div style={{ marginTop: 14, fontSize: 26, color: '#6b7d7a', fontWeight: 700 }}>الخميس ١٠ ديسمبر · ٤:١٥ م</div>
        </div>
        {[0, 1].map((i) => (
          <div key={i} style={{ background: '#fff', borderRadius: 30, padding: '26px 28px', opacity: 0.55 * row, border: '2px solid rgba(0,82,79,.08)' }}>
            <div style={{ height: 30, width: 260 - i * 50, borderRadius: 10, background: '#dfe7e5' }} />
            <div style={{ marginTop: 16, height: 24, width: 400 - i * 70, borderRadius: 10, background: '#edf2f1' }} />
          </div>
        ))}
      </div>
    </>
  );
};

const LockScreen: React.FC<{ vt: number }> = ({ vt }) => {
  const k = p(vt, T.notif + 0.25, 0.5, 'back');
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(170deg,#1c2b3a,#0b1118 70%)', color: '#fff' }}>
      <div style={{ marginTop: 150, textAlign: 'center', fontSize: 34, fontWeight: 700, opacity: 0.8 }}>الخميس ١٠ ديسمبر</div>
      <div style={{ textAlign: 'center', fontSize: 170, fontWeight: 300, letterSpacing: 2, direction: 'ltr', lineHeight: 1.1 }}>4:15</div>
      <div style={{ margin: '60px 26px 0', transform: `translateY(${(1 - k) * -260}px)`, opacity: Math.min(1, k * 1.5), background: 'rgba(245,245,245,.94)', borderRadius: 40, padding: '26px 28px', color: '#111', boxShadow: '0 20px 50px rgba(0,0,0,.45)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 58, height: 58, borderRadius: 16, background: TEAL, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Img src={staticFile('ivra-512.png')} style={{ width: 44, height: 44, borderRadius: 10 }} />
          </div>
          <span style={{ fontSize: 30, fontWeight: 800, color: '#444' }}>IVRA</span>
          <span style={{ marginInlineStart: 'auto', fontSize: 26, color: '#777', fontWeight: 700 }}>الآن</span>
        </div>
        <div style={{ marginTop: 14, fontSize: 38, fontWeight: 900 }}>نازل عليك جزاء يوم ⚠️</div>
        <div style={{ marginTop: 6, fontSize: 32, fontWeight: 700, color: '#333', lineHeight: 1.4 }}>اتخصم 300 جنيه من مرتبك — السبب: تأخير متكرر</div>
      </div>
    </div>
  );
};

/* ── the episode ── */
export const Sat1: React.FC = () => {
  const f = useCurrentFrame();
  const vt = f / SAT_FPS - V;
  const seg = (a: number, b: number) => vt >= a && vt < b;
  const whipX = WHIPS.reduce((acc, w) => acc + (vt > w - 0.12 && vt < w + 0.12 ? (vt - w) * -9000 : 0), 0);
  const whipBlur = WHIPS.some((w) => Math.abs(vt - w) < 0.12) ? 22 : 0;

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `translateX(${whipX}px)`, filter: whipBlur ? `blur(${whipBlur}px)` : undefined }}>
        {/* 1 · hook: the host, payday */}
        {vt < T.emp && (
          <AbsoluteFill>
            <Photo src="host/host.jpg" t={vt} a={-V} b={T.emp} from={[1.18, 620, 560]} to={[1.05, 560, 760]} />
            <Shade top={0.8} />
            <Big t={vt} a={-0.1} b={T.emp} text="يوم القبض…" top={300} size={150} color={GOLD} slam />
          </AbsoluteFill>
        )}
        {/* 2 · the employee in front of you */}
        {seg(T.emp, T.q) && (
          <AbsoluteFill>
            <Photo src="payday/fight_raw.jpg" t={vt} a={T.emp} b={T.q} from={[1.05, 540, 960]} to={[1.3, 470, 760]} />
            <Shade />
          </AbsoluteFill>
        )}
        {/* 3 · «-300 … ليه؟» */}
        {seg(T.q, T.forgot) && (
          <AbsoluteFill>
            <Photo src="payday/fight_raw.jpg" t={vt} a={T.q} b={T.forgot} from={[1.9, 700, 640]} to={[2.3, 720, 680]} filter="saturate(.7) contrast(1.15)" hit={T.q + 0.6} />
            <AbsoluteFill style={{ background: 'rgba(60,0,0,.35)' }} />
            <Big t={vt} a={T.q + 0.55} b={T.forgot} text={<><span style={{ direction: 'ltr', unicodeBidi: 'isolate', display: 'inline-block' }}>−300</span> جنيه</>} top={520} size={190} color={RED} slam />
            <Big t={vt} a={at('ليه')} b={T.forgot} text="ليه؟" top={790} size={210} slam rot={-4} />
          </AbsoluteFill>
        )}
        {/* 4 · and you don't remember (host close-up) */}
        {seg(T.forgot, T.who) && (
          <AbsoluteFill>
            <Photo src="host/host.jpg" t={vt} a={T.forgot} b={T.who} from={[2.0, 660, 480]} to={[2.2, 660, 470]} filter="saturate(.75)" />
            <Shade />
          </AbsoluteFill>
        )}
        {/* 5 · who? when? on what? */}
        {seg(T.who, T.paper) && (
          <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 40%, #1d1a16, #050505 70%)' }}>
            {[
              { a: T.who, txt: 'مين خصم؟', y: 360 },
              { a: T.when, txt: 'إمتى؟', y: 640 },
              { a: T.what, txt: 'وعلى إيه؟', y: 900 },
            ].map((q, i) => {
              const sh = shake(vt, q.a, 14, 0.25);
              return (
                <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: q.y, transform: `translate(${sh.x}px,${sh.y}px)` }}>
                  <Big t={vt} a={q.a} b={T.paper} text={q.txt} top={0} size={150} color={i === 2 ? GOLD : INK} slam />
                </div>
              );
            })}
          </AbsoluteFill>
        )}
        {/* 6 · the paper is lost */}
        {seg(T.paper, T.sup) && (
          <AbsoluteFill>
            <Photo src="payday/fight_raw.jpg" t={vt} a={T.paper} b={T.sup} from={[1.9, 700, 1600]} to={[2.2, 760, 1640]} filter="saturate(.6) brightness(.85)" />
            {Array.from({ length: 9 }).map((_, i) => {
              const d = vt - T.paper - i * 0.06;
              if (d < 0) return null;
              const x = 120 + rnd(i) * 840 + Math.sin(d * 3 + i) * 50;
              const y = -200 + d * (900 + rnd(i + 3) * 500);
              return <div key={i} style={{ position: 'absolute', left: x, top: y, width: 150, height: 200, background: '#f4efe4', border: '2px solid #cfc6b4', borderRadius: 6, transform: `rotate(${d * (120 + rnd(i + 7) * 200) * (i % 2 ? 1 : -1)}deg)`, boxShadow: '0 10px 30px rgba(0,0,0,.5)' }}>
                {[0, 1, 2, 3].map((j) => <div key={j} style={{ margin: '22px 18px 0', height: 8, background: '#d8cfbd', borderRadius: 4 }} />)}
              </div>;
            })}
            <Shade />
            <Big t={vt} a={T.paper + 0.1} b={T.sup} text="الورقة ضاعت" top={330} size={130} slam />
          </AbsoluteFill>
        )}
        {/* 7 · the supervisor: «مش أنا» */}
        {seg(T.sup, T.result) && (
          <AbsoluteFill>
            <Photo src="payday/fight_raw.jpg" t={vt} a={T.sup} b={T.result} from={[2.0, 770, 640]} to={[2.3, 790, 640]} filter="saturate(.7)" />
            <Shade />
            {vt > at('«مش') - 0.05 && (
              <div style={{ position: 'absolute', left: 0, right: 0, top: 380, display: 'flex', justifyContent: 'center', zIndex: 30 }}>
                <div style={{ transform: `scale(${lerp(0.3, 1, p(vt, at('«مش') - 0.05, 0.35, 'back'))}) rotate(-3deg)`, background: '#fff', color: '#111', borderRadius: 50, padding: '26px 60px', fontFamily: font, fontWeight: 900, fontSize: 110, direction: 'rtl', boxShadow: '0 20px 50px rgba(0,0,0,.6)' }}>«مش أنا» 🤷‍♂️</div>
              </div>
            )}
          </AbsoluteFill>
        )}
        {/* 8 · the result */}
        {seg(T.result, T.fight) && (
          <AbsoluteFill style={{ background: '#070707' }}>
            <Big t={vt} a={T.result} b={T.fight} text="والنتيجة؟" top={760} size={150} color={GOLD} />
          </AbsoluteFill>
        )}
        {seg(T.fight, T.trust) && (
          <AbsoluteFill>
            <Photo src="payday/fight_raw.jpg" t={vt} a={T.fight} b={T.trust} from={[1.4, 560, 800]} to={[1.6, 560, 800]} filter="saturate(.5) contrast(1.2)" hit={T.fight} />
            <AbsoluteFill style={{ background: 'rgba(90,0,0,.38)' }} />
            <Big t={vt} a={T.fight} b={T.trust} text="خناقة" top={380} size={190} color={INK} slam />
          </AbsoluteFill>
        )}
        {seg(T.trust, T.leave) && (
          <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, #1a1512, #050505 70%)' }}>
            <Big t={vt} a={T.trust} b={T.leave} text="الثقة" top={420} size={150} />
            <div style={{ position: 'absolute', left: 140, right: 140, top: 700, height: 70, borderRadius: 40, background: 'rgba(255,255,255,.1)', border: '3px solid rgba(255,255,255,.25)', overflow: 'hidden' }}>
              {(() => {
                const k = p(vt, T.trust + 0.2, 0.9, 'inOut');
                const w = lerp(96, 18, k);
                return <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: `${w}%`, background: k > 0.55 ? RED : `linear-gradient(90deg, ${GOLD2}, ${GOLD})`, borderRadius: 40 }} />;
              })()}
            </div>
            <Big t={vt} a={T.trust + 0.6} b={T.leave} text="↓" top={800} size={170} color={RED} slam />
          </AbsoluteFill>
        )}
        {seg(T.leave, T.ivra) && (
          <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, #14181a, #050505 70%)' }}>
            {(() => {
              const k = p(vt, T.leave + 0.8, 1.2, 'in');
              return (
                <div style={{ position: 'absolute', left: lerp(300, 1180, k), top: 520, width: 480, transform: `rotate(${k * 8}deg)`, opacity: 1 - k * 0.4 }}>
                  <div style={{ background: '#fff', borderRadius: 34, padding: '34px 30px', fontFamily: font, direction: 'rtl', boxShadow: '0 30px 70px rgba(0,0,0,.6)', borderTop: `16px solid ${GOLD}` }}>
                    <div style={{ fontSize: 34, color: '#777', fontWeight: 700 }}>كابتن</div>
                    <div style={{ fontSize: 64, fontWeight: 900, color: '#111' }}>كريم</div>
                    <div style={{ marginTop: 10, fontSize: 40, color: GOLD2 }}>★★★★★</div>
                  </div>
                </div>
              );
            })()}
            <Big t={vt} a={T.leave} b={T.ivra} text="موظف كويس…" top={300} size={110} />
            <Big t={vt} a={at('شغل') - 0.2} b={T.ivra} text="بيدوّر على شغل تاني" top={1120} size={90} color={RED} slam />
          </AbsoluteFill>
        )}
        {/* 9 · IVRA: every deduction with its reason and who recorded it */}
        {seg(T.ivra, T.notif) && (
          <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, #0f5a56, #021614 75%)` }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 120, display: 'flex', justifyContent: 'center', opacity: p(vt, T.ivra, 0.3), transform: `scale(${punch(vt, T.ivra, 0.25)})` }}>
              <Img src={staticFile('ivra-logo-white.png')} style={{ height: 90 }} />
            </div>
            {(() => {
              const k = p(vt, T.ivra, 0.6, 'out4');
              const zoom = lerp(1, 1.32, p(vt, T.reason - 0.1, 0.6, 'inOut'));
              return (
                <div style={{ position: 'absolute', left: 220, top: 270, transform: `translateY(${(1 - k) * 700}px) rotate(${(1 - k) * 8}deg) scale(${zoom})`, transformOrigin: '320px 420px' }}>
                  <PhoneFrame style={{ position: 'relative' }}><PenaltyScreen vt={vt} /></PhoneFrame>
                </div>
              );
            })()}
          </AbsoluteFill>
        )}
        {/* 10 · the employee is notified right away */}
        {seg(T.notif, T.calm) && (
          <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 40%, #1d2733, #050709 75%)' }}>
            <div style={{ position: 'absolute', left: 220, top: 250, transform: `scale(${punch(vt, T.notif, 0.12)})` }}>
              <PhoneFrame style={{ position: 'relative' }}><LockScreen vt={vt} /></PhoneFrame>
            </div>
            {vt > T.notPay - 0.05 && (
              <div style={{ position: 'absolute', left: 0, right: 0, top: 1200, display: 'flex', justifyContent: 'center', zIndex: 30 }}>
                <div style={{ transform: `rotate(-4deg) scale(${lerp(2.2, 1, p(vt, T.notPay - 0.05, 0.3, 'out4'))})`, padding: '14px 40px', border: `8px solid ${GOLD}`, borderRadius: 22, background: 'rgba(5,5,5,.85)', color: GOLD, fontFamily: font, fontWeight: 900, fontSize: 72, whiteSpace: 'nowrap', direction: 'rtl' }}>ساعتها… مش يوم القبض</div>
              </div>
            )}
          </AbsoluteFill>
        )}
        {/* 11 · payday without a fight (host) */}
        {seg(T.calm, T.cta) && (
          <AbsoluteFill>
            <Photo src="host/host.jpg" t={vt} a={T.calm} b={T.cta} from={[1.0, 540, 900]} to={[1.12, 560, 800]} />
            <Shade />
            <Big t={vt} a={at('من', 27) - 0.05} b={T.cta} text="✅ من غير خناقة" top={300} size={110} color={INK} slam />
          </AbsoluteFill>
        )}
        {/* 12 · close */}
        {vt >= T.cta && (
          <AbsoluteFill>
            <Photo src="host/host.jpg" t={vt} a={T.cta} b={END + 1.8} from={[1.12, 560, 800]} to={[1.2, 560, 820]} filter="brightness(.55)" />
            <AbsoluteFill style={{ background: 'linear-gradient(rgba(0,0,0,.2), rgba(0,0,0,.75))' }} />
            <div style={{ position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26, fontFamily: font, direction: 'rtl', zIndex: 30 }}>
              <div style={{ fontSize: 60, fontWeight: 800, color: INK, opacity: p(vt, T.cta, 0.3) }}>كل سبت</div>
              <div style={{ fontSize: 112, fontWeight: 900, color: GOLD, transform: `scale(${lerp(0.7, 1, p(vt, T.cta + 0.6, 0.4, 'back'))})`, opacity: p(vt, T.cta + 0.6, 0.2), textShadow: '0 8px 30px rgba(0,0,0,.6)' }}>مشكلة من الواقع</div>
              <div style={{ fontSize: 64, fontWeight: 800, color: INK, opacity: p(vt, at('وحلها') - 0.05, 0.25) }}>…وحلها</div>
              <div style={{ marginTop: 60, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, opacity: p(vt, END - 0.2, 0.4) }}>
                <Img src={staticFile('ivra-logo-white.png')} style={{ height: 96 }} />
                <div style={{ fontSize: 46, fontWeight: 800, color: INK, letterSpacing: 2 }}>ivra.web.app</div>
              </div>
            </div>
          </AbsoluteFill>
        )}
      </AbsoluteFill>

      {/* flash on every hard cut */}
      {CUTS.map((c) => (
        <AbsoluteFill key={c} style={{ background: '#fff', opacity: Math.max(0, 1 - Math.abs(vt - c) / 0.05) * 0.18, pointerEvents: 'none' }} />
      ))}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,.55) 100%)', pointerEvents: 'none' }} />
      <Tag o={Math.min(1, (vt + V) * 3) * (1 - p(vt, T.ivra - 0.1, 0.1))} />
      {vt < T.cta && <Captions vt={vt} top={vt >= T.ivra && vt < T.calm ? 1665 : 1450} />}

      {/* sound */}
      <Sequence from={Math.round(V * SAT_FPS)}><Audio src={staticFile('sat1/voice.mp3')} /></Sequence>
      <Sequence durationInFrames={Math.round((T.ivra + V + 0.1) * SAT_FPS)}>
        <Audio src={staticFile('music_bz2.mp3')} volume={(fr) => { const tt = fr / SAT_FPS - V; return 0.12 * Math.min(1, fr / 8) * (1 - Math.max(0, (tt - (T.ivra - 0.25)) / 0.3)); }} />
      </Sequence>
      <Sequence from={Math.round((T.ivra + V) * SAT_FPS)}>
        <Audio src={staticFile('music.mp3')} trimBefore={84 * SAT_FPS} volume={(fr) => { const tt = fr / SAT_FPS + T.ivra; return (tt < T.cta ? 0.12 : 0.22) * Math.min(1, fr / 6) * (1 - Math.max(0, (tt - (END + 1.0)) / 0.7)); }} />
      </Sequence>
      {[
        ['hit.wav', -0.2, 0.5], ['whoosh.wav', T.emp - 0.08, 0.25], ['boom.wav', T.q + 0.55, 0.45], ['hit.wav', at('ليه'), 0.45],
        ['tick.wav', T.who, 0.4], ['tick.wav', T.when, 0.4], ['tick.wav', T.what, 0.4], ['papers.mp3', T.paper, 0.45], ['pop.wav', at('«مش') - 0.05, 0.4],
        ['boom.wav', T.fight, 0.4], ['glitch.wav', T.trust + 0.6, 0.25], ['whoosh.wav', T.leave + 0.8, 0.3], ['whoosh.wav', T.ivra - 0.12, 0.4],
        ['shimmer.wav', T.ivra, 0.3], ['ding.wav', T.reason, 0.3], ['ding.wav', T.by, 0.3], ['pop.wav', T.notif + 0.25, 0.45], ['hit.wav', T.notPay - 0.05, 0.4],
        ['whoosh.wav', T.calm - 0.12, 0.3], ['shimmer.wav', T.cta + 0.6, 0.3],
      ].map(([n, t, v]) => (
        <Sequence key={`${n}${t}`} from={Math.max(0, Math.round(((t as number) + V) * SAT_FPS))} durationInFrames={90}>
          <Audio src={staticFile(`sfx/${n}`)} volume={v as number} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
