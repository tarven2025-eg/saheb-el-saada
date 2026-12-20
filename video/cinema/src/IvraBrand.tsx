import React from 'react';
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, rnd, win } from './lib';
import { font } from './components';

/* «اتعمل بـ Claude» reel. A premium IVRA brand film (drawn fully in code: no client screenshots) plays on a
   desk monitor in a room facing the Cairo skyline at sunset (room plate generated with Higgsfield). The phone
   camera is handheld and finally pushes into the screen, landing on a full-frame end card.
   Brand film beats: light streak + logo, the pain (paper attendance, penalties with no reason, "how much do I
   get?"), the app on a glowing phone, feature cards orbiting, the payslip, the floor map with the captain's
   route, the notifications, the tagline, logo + link. */

export const IB_FPS = 30;
const SW = 1440, SH = 1050; // brand film canvas (matches the monitor's on-photo aspect)
const AMB = '#F5A623', TEAL = '#00524F', TEAL3 = '#14b8a6', INK = '#f4eee8', DIM = 'rgba(244,238,232,.62)', RED = '#ff5a4e';
const ar = (n: number | string) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);

/* ---------------- brand film ---------------- */

const Streak: React.FC<{ t: number; at: number; dur?: number; y?: number; rot?: number; w?: number }> = ({ t, at, dur = 0.8, y = SH / 2, rot = -8, w = 1100 }) => {
  const k = p(t, at, dur, 'inOut');
  if (k <= 0 || k >= 1) return null;
  const x = lerp(-w - 200, SW + 200, k);
  return (
    <div style={{ position: 'absolute', left: 0, top: y, width: SW, height: 0, transform: `rotate(${rot}deg)` }}>
      <div style={{ position: 'absolute', left: x, top: -60, width: w, height: 120, background: `radial-gradient(closest-side, rgba(245,166,35,.45), transparent)`, filter: 'blur(10px)' }} />
      <div style={{ position: 'absolute', left: x, top: -3, width: w, height: 6, borderRadius: 6, background: `linear-gradient(90deg, transparent, ${AMB} 55%, #fff 80%, ${AMB} 92%, transparent)`, boxShadow: `0 0 30px ${AMB}, 0 0 80px ${AMB}` }} />
    </div>
  );
};

const Bg: React.FC<{ t: number }> = ({ t }) => (
  <AbsoluteFill style={{ background: 'radial-gradient(120% 90% at 50% 45%, #062624 0%, #031211 45%, #010605 100%)', overflow: 'hidden' }}>
    {Array.from({ length: 26 }).map((_, i) => {
      const x = rnd(i) * SW, y = ((rnd(i + 40) * SH - t * (12 + rnd(i + 9) * 22)) % SH + SH) % SH, s = 3 + rnd(i + 3) * 6;
      return <div key={i} style={{ position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: s, background: i % 3 ? 'rgba(20,184,166,.5)' : 'rgba(245,166,35,.55)', filter: 'blur(1.5px)', opacity: 0.25 + 0.4 * rnd(i + 7) }} />;
    })}
  </AbsoluteFill>
);

const Logo: React.FC<{ w: number; style?: React.CSSProperties }> = ({ w, style }) => (
  <Img src={staticFile('ivra-logo-white.png')} style={{ width: w, height: (w * 506) / 1529, ...style }} />
);

const S1Logo: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, 0.75, 2.15, 0.5, 0.3);
  if (o <= 0) return <Streak t={t} at={0.05} dur={0.9} />;
  const k = p(t, 0.75, 0.8, 'expo');
  return (
    <>
      <Streak t={t} at={0.05} dur={0.9} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: o }}>
        <div style={{ position: 'absolute', width: 900, height: 420, background: 'radial-gradient(closest-side, rgba(245,166,35,.30), transparent)', transform: `scale(${lerp(0.4, 1, k)})` }} />
        <Logo w={640} style={{ transform: `scale(${lerp(1.18, 1, k) * lerp(1, 1.08, p(t, 1.85, 0.3, 'in'))})`, filter: `blur(${lerp(14, 0, k)}px) drop-shadow(0 0 30px rgba(245,166,35,.45))` }} />
      </AbsoluteFill>
    </>
  );
};

const PAIN = [
  { at: 2.2, icon: '📄', text: 'ورق حضور بيضيع' },
  { at: 2.55, icon: '😤', text: 'جزاء من غير سبب' },
  { at: 2.9, icon: '❓', text: '«هو أنا هقبض كام؟»' },
];
const S2Pain: React.FC<{ t: number }> = ({ t }) => {
  const wipe = p(t, 4.0, 0.45, 'in');
  if (t < 2.1 || t > 4.6) return null;
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', fontFamily: font, direction: 'rtl' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 26, alignItems: 'center' }}>
        {PAIN.map((r, i) => {
          const k = p(t, r.at, 0.4, 'back');
          const shake = t > r.at && t < r.at + 0.35 ? Math.sin(t * 90) * 6 * (1 - (t - r.at) / 0.35) : 0;
          return (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 22, padding: '22px 44px', borderRadius: 28, minWidth: 760,
              background: 'rgba(255,255,255,.06)', border: '1.5px solid rgba(255,90,78,.45)', boxShadow: '0 0 40px rgba(255,90,78,.15)',
              opacity: k * (1 - wipe), transform: `translateX(${lerp(-120, 0, k) + shake + wipe * (i % 2 ? 300 : -300)}px)`, filter: `blur(${wipe * 12}px)`,
            }}>
              <span style={{ fontSize: 64 }}>{r.icon}</span>
              <span style={{ fontSize: 64, fontWeight: 900, color: INK }}>{r.text}</span>
            </div>
          );
        })}
        <div style={{ marginTop: 18, fontSize: 40, fontWeight: 800, color: AMB, opacity: p(t, 3.35, 0.4) * (1 - wipe) }}>
          وكل ده بيكلّفك ناس وفلوس… كل شهر
        </div>
      </div>
      <Streak t={t} at={3.85} dur={0.7} rot={6} />
    </AbsoluteFill>
  );
};

/* phone drawn in code */
const PW = 420, PH = 860;
const Row: React.FC<{ icon: string; title: string; sub?: string; on: number; accent?: string }> = ({ icon, title, sub, on, accent = TEAL3 }) => (
  <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 16, padding: '12px 18px', borderRadius: 20, background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.08)', opacity: on, transform: `translateY(${(1 - on) * 30}px)` }}>
    <div style={{ width: 54, height: 54, borderRadius: 16, background: `${accent}33`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30 }}>{icon}</div>
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: 26, fontWeight: 900, color: INK }}>{title}</div>
      {sub && <div style={{ fontSize: 19, fontWeight: 700, color: DIM }}>{sub}</div>}
    </div>
    <div style={{ fontSize: 26, color: DIM }}>‹</div>
  </div>
);

const PhoneUI: React.FC<{ t: number; a: number }> = ({ t, a }) => {
  const prog = p(t, a + 1.0, 1.4, 'inOut');
  const tap = t - (a + 2.2);
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '60px 24px 24px', direction: 'rtl', fontFamily: font, display: 'flex', flexDirection: 'column', gap: 13 }}>
      <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontSize: 24, fontWeight: 900, color: INK, whiteSpace: 'nowrap' }}>صباح الخير يا كابتن 👋</div>
        <Img src={staticFile('ivra-logo-white.png')} style={{ width: 84, height: 28 }} />
      </div>
      <div style={{ flexShrink: 0, position: 'relative', borderRadius: 26, padding: '20px 22px 18px', background: `linear-gradient(135deg, ${AMB}, #e08a0b)`, color: '#1b1204', boxShadow: '0 16px 40px rgba(245,166,35,.35)', opacity: p(t, a + 0.35, 0.4), overflow: 'hidden' }}>
        <div style={{ fontSize: 34, fontWeight: 900 }}>تدريب النهارده ⚡</div>
        <div style={{ fontSize: 21, fontWeight: 800, opacity: 0.8 }}>{ar(5)} أسئلة • دقيقتين</div>
        <div style={{ marginTop: 14, height: 12, borderRadius: 8, background: 'rgba(0,0,0,.18)' }}>
          <div style={{ width: `${prog * 80}%`, height: '100%', borderRadius: 8, background: '#1b1204' }} />
        </div>
        {tap > 0 && tap < 0.6 && (
          <div style={{ position: 'absolute', left: 150, top: 40, width: 40 + tap * 260, height: 40 + tap * 260, marginLeft: -(20 + tap * 130), marginTop: -(20 + tap * 130), borderRadius: '50%', border: '4px solid rgba(255,255,255,.8)', opacity: 1 - tap / 0.6 }} />
        )}
      </div>
      <div style={{ flexShrink: 0, borderRadius: 24, padding: '14px 22px', background: 'rgba(20,184,166,.12)', border: '1px solid rgba(20,184,166,.35)', opacity: p(t, a + 0.55, 0.4) }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div style={{ fontSize: 26, fontWeight: 900, color: INK }}>فلوسي 💰</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: DIM }}>المتوقّع الشهر ده</div>
        </div>
        <div style={{ fontSize: 44, fontWeight: 900, color: TEAL3, marginTop: 4 }}>{ar(Math.round(lerp(0, 7750, p(t, a + 0.7, 1.6, 'out'))).toLocaleString('en-US'))} ج</div>
      </div>
      <Row icon="✅" title="الحضور" sub="أيامي ومواعيدي" on={p(t, a + 0.8, 0.35)} />
      <Row icon="⚖️" title="الجزاءات" sub="كل جزاء بسببه" on={p(t, a + 0.95, 0.35)} accent={RED} />
      <Row icon="📈" title="الترقيات" sub="امتحان على قد شغلك" on={p(t, a + 1.1, 0.35)} accent={AMB} />
    </div>
  );
};

const Phone: React.FC<{ t: number; a: number; x?: number; y?: number; s?: number; rx?: number; ry?: number }> = ({ t, a, x = 0, y = 0, s = 1, rx = 0, ry = 0 }) => (
  <div style={{ position: 'absolute', zIndex: 2, left: SW / 2 - PW / 2 + x, top: SH / 2 - PH / 2 + y, width: PW, height: PH, transform: `perspective(2000px) rotateX(${rx}deg) rotateY(${ry}deg) scale(${s})` }}>
    <div style={{ position: 'absolute', inset: -260, background: 'radial-gradient(closest-side, rgba(20,184,166,.35), rgba(245,166,35,.10) 60%, transparent)' }} />
    <div style={{ position: 'absolute', inset: 0, borderRadius: 64, padding: 12, background: 'linear-gradient(150deg,#3b3f44,#0d0e10 45%,#202326)', boxShadow: '0 50px 110px rgba(0,0,0,.7), 0 0 60px rgba(20,184,166,.25), inset 0 0 0 2px rgba(255,255,255,.1)' }}>
      <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 52, overflow: 'hidden', background: 'linear-gradient(180deg,#07211f,#041413 60%,#030c0b)' }}>
        <PhoneUI t={t} a={a} />
        <div style={{ position: 'absolute', top: 14, left: '50%', width: 110, height: 32, marginLeft: -55, borderRadius: 18, background: '#000' }} />
        <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(${120 + ry * 2}deg, transparent 35%, rgba(255,255,255,.14) 48%, transparent 60%)` }} />
      </div>
    </div>
  </div>
);

const CARDS = [
  { icon: '⚡', title: 'تدريب يومي', sub: 'سؤال كل يوم لكل وظيفة', c: AMB },
  { icon: '✅', title: 'الحضور', sub: 'ملف المشرف يترفع… والكل يشوف', c: TEAL3 },
  { icon: '💰', title: 'فلوسي', sub: 'كل موظف عارف هيقبض كام', c: TEAL3 },
  { icon: '⚖️', title: 'جزاء بالسبب', sub: 'مكتوب ومتسجّل', c: RED },
  { icon: '🧭', title: 'الأقسام', sub: 'كل مدير على قسمه', c: '#8b7cf6' },
  { icon: '📈', title: 'ترقيات', sub: 'على حسب نوع الخدمة', c: AMB },
];

const S3Phone: React.FC<{ t: number }> = ({ t }) => {
  const A = 4.45, ORB = 7.4, OUT = 10.1;
  if (t < A - 0.1 || t > OUT + 0.6) return null;
  const rise = p(t, A, 0.9, 'expo');
  const orb = p(t, ORB, 0.8, 'inOut');
  const out = p(t, OUT, 0.5, 'in');
  return (
    <AbsoluteFill style={{ opacity: 1 - out }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 60, textAlign: 'center', fontFamily: font, fontSize: 46, fontWeight: 900, color: INK, direction: 'rtl', opacity: win(t, A + 0.5, ORB + 0.1, 0.4, 0.3) }}>
        كل حاجة الموظف محتاجها… <span style={{ color: AMB }}>في موبايله</span>
      </div>
      <Phone t={t} a={A} y={lerp(700, 40, rise) + orb * 10} s={lerp(1, 0.72, orb) * lerp(1, 0.6, out)} rx={lerp(30, 0, rise)} ry={Math.sin(t * 0.9) * 8 * (1 - orb) + orb * Math.sin(t * 0.6) * 5} />
      {orb > 0 && CARDS.map((c, i) => {
        const ang = (i / CARDS.length) * Math.PI * 2 + (t - ORB) * 0.55;
        const z = Math.sin(ang);
        const k = p(t, ORB + i * 0.08, 0.6, 'back');
        const sx = Math.cos(ang) * 540, sy = z * 150 + 30;
        const sc = lerp(0.72, 1.05, (z + 1) / 2) * k;
        return (
          <div key={i} style={{
            position: 'absolute', left: SW / 2 + sx - 190, top: SH / 2 + sy - 70, width: 380, height: 140, zIndex: z > 0 ? 5 : 1,
            opacity: k * lerp(0.45, 1, (z + 1) / 2) * (1 - out), transform: `scale(${sc}) translateY(${out * -200}px)`, direction: 'rtl', fontFamily: font,
            display: 'flex', alignItems: 'center', gap: 18, padding: '0 26px', borderRadius: 28,
            background: 'linear-gradient(135deg, rgba(255,255,255,.14), rgba(255,255,255,.04))', border: `1.5px solid ${c.c}88`,
            boxShadow: `0 20px 50px rgba(0,0,0,.45), 0 0 34px ${c.c}33`, filter: z < -0.3 ? 'blur(1.5px)' : undefined,
          }}>
            <div style={{ fontSize: 56 }}>{c.icon}</div>
            <div>
              <div style={{ fontSize: 36, fontWeight: 900, color: INK }}>{c.title}</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: DIM }}>{c.sub}</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const SLIP = [
  { k: 'الأساسي', v: '٧٬٠٠٠', c: INK },
  { k: 'حافز التدريب والتقييم', v: '+ ٩٠٠', c: TEAL3 },
  { k: 'خصم تأخير (٣ ديسمبر) — بالسبب', v: '− ١٥٠', c: RED },
];
const S4Slip: React.FC<{ t: number }> = ({ t }) => {
  const A = 10.35, B = 12.85;
  const o = win(t, A, B, 0.5, 0.35);
  if (o <= 0) return null;
  const k = p(t, A, 0.8, 'expo');
  const net = Math.round(lerp(0, 7750, p(t, A + 1.0, 0.9, 'out')));
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: o, fontFamily: font, direction: 'rtl' }}>
      <div style={{ position: 'absolute', width: 1100, height: 800, background: 'radial-gradient(closest-side, rgba(20,184,166,.25), transparent)' }} />
      <div style={{ width: 820, borderRadius: 40, padding: '40px 50px', background: 'linear-gradient(160deg, rgba(255,255,255,.13), rgba(255,255,255,.04))', border: '1.5px solid rgba(255,255,255,.18)', boxShadow: '0 40px 100px rgba(0,0,0,.6)', transform: `perspective(1800px) rotateX(${lerp(25, 4, k)}deg) rotateY(${Math.sin(t * 0.8) * 4}deg) scale(${lerp(0.7, 1, k) * lerp(1, 1.04, p(t, A + 1, 1.4, 'sine'))})` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 44, fontWeight: 900, color: INK }}>قسيمة المرتب</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: AMB, padding: '6px 18px', borderRadius: 14, background: 'rgba(245,166,35,.14)' }}>ديسمبر</div>
        </div>
        <div style={{ height: 1.5, background: 'rgba(255,255,255,.12)', margin: '22px 0' }} />
        {SLIP.map((r, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 32, fontWeight: 800, padding: '10px 0', opacity: p(t, A + 0.35 + i * 0.18, 0.35), transform: `translateX(${(1 - p(t, A + 0.35 + i * 0.18, 0.35)) * -40}px)` }}>
            <span style={{ color: DIM }}>{r.k}</span><span style={{ color: r.c }}>{r.v}</span>
          </div>
        ))}
        <div style={{ height: 1.5, background: 'rgba(255,255,255,.12)', margin: '18px 0' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span style={{ fontSize: 36, fontWeight: 900, color: INK }}>الصافي</span>
          <span style={{ fontSize: 76, fontWeight: 900, color: AMB, textShadow: '0 0 30px rgba(245,166,35,.45)' }}>{ar(net.toLocaleString('en-US'))} ج</span>
        </div>
        <div style={{ marginTop: 24, textAlign: 'center', padding: '20px 0', borderRadius: 22, background: TEAL, color: INK, fontSize: 32, fontWeight: 900, boxShadow: `0 0 ${20 + 20 * Math.sin(t * 6)}px rgba(20,184,166,.45)`, opacity: p(t, A + 1.6, 0.4) }}>
          كل جنيه… بسببه ✓
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* isometric floor map with the captain's route */
const ISO = { cx: SW / 2, cy: 300, s: 74 };
const iso = (x: number, y: number, z = 0): [number, number] => [ISO.cx + (x - y) * 0.866 * ISO.s, ISO.cy + (x + y) * 0.5 * ISO.s - z * ISO.s];
const poly = (pts: [number, number][]) => pts.map((q) => q.join(',')).join(' ');
const ZONES = [
  { name: 'المطبخ', x: 0, y: 0, w: 3, h: 3.2, c: AMB },
  { name: 'البار', x: 0, y: 3.6, w: 3, h: 2.6, c: '#8b7cf6' },
  { name: 'الصالة', x: 3.6, y: 0, w: 4.4, h: 6.2, c: TEAL3 },
];
const TABLES: [number, number][] = [[4.6, 1], [6.8, 1], [4.6, 3.1], [6.8, 3.1], [4.6, 5.2], [6.8, 5.2]];
const ROUTE: [number, number][] = [[6.8, 5.2], [5.7, 5.2], [5.7, 2.1], [3.3, 2.1], [2.6, 1.6]];
const along = (pts: [number, number][], k: number): [number, number] => {
  const seg = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  let d = k * seg.reduce((s, v) => s + v, 0);
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i]) { const f = d / seg[i]; return [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)]; }
    d -= seg[i];
  }
  return pts[pts.length - 1];
};
const S5Map: React.FC<{ t: number }> = ({ t }) => {
  const A = 12.9, B = 15.85;
  const o = win(t, A, B, 0.5, 0.35);
  if (o <= 0) return null;
  const k = p(t, A, 0.9, 'expo');
  const route = p(t, A + 0.8, 1.6, 'inOut');
  const [dx, dy] = along(ROUTE, route);
  const [px, py] = iso(dx, dy, 0.05);
  const rpts = ROUTE.map(([x, y]) => iso(x, y, 0.05));
  const len = rpts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - rpts[i][0], q[1] - rpts[i][1]), 0);
  return (
    <AbsoluteFill style={{ opacity: o, fontFamily: font, direction: 'rtl' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 46, textAlign: 'center', fontSize: 50, fontWeight: 900, color: INK, opacity: p(t, A + 0.3, 0.5) }}>
        كل الأقسام… <span style={{ color: AMB }}>في شاشة واحدة</span>
      </div>
      <div style={{ position: 'absolute', inset: 0, transform: `translateY(${lerp(140, 70, k)}px) scale(${lerp(0.85, 1, k)})`, transformOrigin: '50% 40%' }}>
        <svg width={SW} height={SH} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <defs>
            <filter id="gl"><feGaussianBlur stdDeviation="6" /></filter>
          </defs>
          <polygon points={poly([iso(-0.3, -0.3), iso(8.3, -0.3), iso(8.3, 6.5), iso(-0.3, 6.5)])} fill="rgba(20,184,166,.06)" stroke="rgba(20,184,166,.35)" strokeWidth={2} />
          {Array.from({ length: 9 }).map((_, i) => <line key={`a${i}`} x1={iso(i, -0.3)[0]} y1={iso(i, -0.3)[1]} x2={iso(i, 6.5)[0]} y2={iso(i, 6.5)[1]} stroke="rgba(255,255,255,.05)" />)}
          {Array.from({ length: 7 }).map((_, i) => <line key={`b${i}`} x1={iso(-0.3, i)[0]} y1={iso(-0.3, i)[1]} x2={iso(8.3, i)[0]} y2={iso(8.3, i)[1]} stroke="rgba(255,255,255,.05)" />)}
          {ZONES.map((z, i) => {
            const zk = p(t, A + 0.2 + i * 0.15, 0.5);
            return <polygon key={i} points={poly([iso(z.x, z.y), iso(z.x + z.w, z.y), iso(z.x + z.w, z.y + z.h), iso(z.x, z.y + z.h)])} fill={`${z.c}22`} stroke={z.c} strokeWidth={3} opacity={zk} />;
          })}
          {TABLES.map(([x, y], i) => {
            const h = 0.35 * p(t, A + 0.4 + i * 0.06, 0.5, 'back');
            const top = [iso(x - 0.45, y - 0.45, h), iso(x + 0.45, y - 0.45, h), iso(x + 0.45, y + 0.45, h), iso(x - 0.45, y + 0.45, h)];
            const hot = i === 5 && route > 0;
            return (
              <g key={i}>
                <polygon points={poly([iso(x + 0.45, y - 0.45), iso(x + 0.45, y + 0.45), iso(x + 0.45, y + 0.45, h), iso(x + 0.45, y - 0.45, h)])} fill="#0b3b38" />
                <polygon points={poly([iso(x - 0.45, y + 0.45), iso(x + 0.45, y + 0.45), iso(x + 0.45, y + 0.45, h), iso(x - 0.45, y + 0.45, h)])} fill="#072a28" />
                <polygon points={poly(top as [number, number][])} fill={hot ? AMB : '#1c6a64'} stroke="rgba(255,255,255,.25)" />
              </g>
            );
          })}
          <polyline points={poly(rpts)} fill="none" stroke={AMB} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" filter="url(#gl)" strokeDasharray={len} strokeDashoffset={len * (1 - route)} />
          <polyline points={poly(rpts)} fill="none" stroke="#fff3d6" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - route)} />
          {route > 0 && <circle cx={px} cy={py} r={16 + 3 * Math.sin(t * 10)} fill={AMB} stroke="#fff" strokeWidth={4} style={{ filter: `drop-shadow(0 0 14px ${AMB})` }} />}
        </svg>
        {ZONES.map((z, i) => {
          const [lx, ly] = iso(z.x + z.w / 2, z.y + z.h / 2);
          return <div key={i} style={{ position: 'absolute', left: lx - 100, top: ly - 26, width: 200, textAlign: 'center', fontSize: 30, fontWeight: 900, color: z.c, textShadow: '0 2px 10px rgba(0,0,0,.8)', opacity: p(t, A + 0.5 + i * 0.15, 0.4) }}>{z.name}</div>;
        })}
        {route > 0 && (
          <div style={{ position: 'absolute', left: px - 90, top: py - 86, width: 180, textAlign: 'center' }}>
            <span style={{ padding: '6px 18px', borderRadius: 16, background: AMB, color: '#1b1204', fontSize: 26, fontWeight: 900 }}>الكابتن</span>
          </div>
        )}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 830, textAlign: 'center', fontSize: 32, fontWeight: 800, color: DIM, opacity: p(t, A + 1.6, 0.5) }}>
          الكابتن ياخد الأوردر… والمطبخ والبار والكنترول، كل مدير شايف قسمه
        </div>
      </div>
    </AbsoluteFill>
  );
};

const NOTES = [
  { app: 'تدريب', text: 'الكابتن محمود خلّص تدريب النهارده ⚡ ١٠/١٠' },
  { app: 'الحضور', text: 'حضور ديسمبر اترفع ✓ كل موظف يشوف أيامه' },
  { app: 'ترقية', text: 'مبروك 🎉 نجحت في امتحان الترقية لكابتن' },
  { app: 'جزاء', text: 'جزاء يوم — السبب: تأخير ٤٥ دقيقة (متسجّل)' },
];
const S6Notes: React.FC<{ t: number }> = ({ t }) => {
  const A = 15.9, B = 18.25;
  const o = win(t, A, B, 0.3, 0.35);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{ opacity: o, fontFamily: font, direction: 'rtl', alignItems: 'center' }}>
      <div style={{ position: 'absolute', width: 1000, height: 700, top: 180, background: 'radial-gradient(closest-side, rgba(245,166,35,.16), transparent)' }} />
      <div style={{ position: 'absolute', top: 70, fontSize: 48, fontWeight: 900, color: INK, opacity: p(t, A, 0.4) }}>
        مفيش حاجة <span style={{ color: AMB }}>بتعدّي من غير ما تعرفها</span>
      </div>
      {NOTES.map((n, i) => {
        const at = A + 0.25 + i * 0.42;
        const k = p(t, at, 0.55, 'back');
        return (
          <div key={i} style={{
            position: 'absolute', top: 210 + i * 175, width: 960, height: 150, borderRadius: 34, padding: '0 30px', display: 'flex', alignItems: 'center', gap: 24,
            background: 'rgba(28,32,34,.82)', border: '1px solid rgba(255,255,255,.12)', boxShadow: '0 24px 60px rgba(0,0,0,.5)',
            opacity: k, transform: `translateY(${(1 - k) * -120}px) scale(${lerp(0.9, 1, k)})`,
          }}>
            <Img src={staticFile('ivra-512.png')} style={{ width: 88, height: 88, borderRadius: 22 }} />
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 24, fontWeight: 800, color: DIM }}><span>IVRA • {n.app}</span><span>دلوقتي</span></div>
              <div style={{ fontSize: 34, fontWeight: 900, color: INK }}>{n.text}</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const S7Tag: React.FC<{ t: number }> = ({ t }) => {
  const A = 18.3, B = 20.45;
  const o = win(t, A, B, 0.3, 0.3);
  if (o <= 0) return null;
  const l1 = p(t, A + 0.1, 0.6, 'expo'), l2 = p(t, A + 0.6, 0.6, 'expo');
  return (
    <AbsoluteFill style={{ opacity: o, fontFamily: font, direction: 'rtl', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontSize: 120, fontWeight: 900, color: INK, opacity: l1, transform: `translateY(${(1 - l1) * 60}px)`, filter: `blur(${(1 - l1) * 10}px)` }}>فريقك كله…</div>
      <div style={{ fontSize: 92, fontWeight: 900, color: AMB, opacity: l2, transform: `translateY(${(1 - l2) * 60}px)`, filter: `blur(${(1 - l2) * 10}px)`, textShadow: '0 0 40px rgba(245,166,35,.4)' }}>من أول يوم لآخر الشهر.</div>
      <Streak t={t} at={A + 1.1} dur={0.8} y={SH / 2 + 170} rot={0} />
    </AbsoluteFill>
  );
};

const S8End: React.FC<{ t: number }> = ({ t }) => {
  const A = 20.5;
  if (t < A - 0.1) return null;
  const k = p(t, A, 0.9, 'expo');
  const line = p(t, A + 0.5, 0.8, 'inOut');
  const bloom = p(t, 22.6, 0.4, 'in');
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', fontFamily: font }}>
      <div style={{ position: 'absolute', width: 1000, height: 500, background: 'radial-gradient(closest-side, rgba(245,166,35,.28), transparent)', opacity: k }} />
      <Logo w={600} style={{ opacity: k, transform: `scale(${lerp(0.9, 1, k)})`, filter: `drop-shadow(0 0 ${30 + bloom * 60}px rgba(245,166,35,.55)) blur(${(1 - k) * 10}px)` }} />
      <div style={{ marginTop: 34, width: 520 * line, height: 6, borderRadius: 6, background: `linear-gradient(90deg, transparent, ${AMB}, #fff, ${AMB}, transparent)`, boxShadow: `0 0 26px ${AMB}` }} />
      <div style={{ marginTop: 28, fontSize: 44, fontWeight: 800, color: INK, letterSpacing: 2, opacity: p(t, A + 0.9, 0.5) }}>ivra.web.app</div>
      <AbsoluteFill style={{ background: '#fff4dc', opacity: bloom * 0.35 }} />
    </AbsoluteFill>
  );
};

export const BRAND_LEN = 23.1;
export const BrandFilm: React.FC<{ t: number }> = ({ t }) => (
  <div style={{ position: 'relative', width: SW, height: SH, overflow: 'hidden', background: '#010605' }}>
    <Bg t={t} />
    <S1Logo t={t} />
    <S2Pain t={t} />
    <S3Phone t={t} />
    <S4Slip t={t} />
    <S5Map t={t} />
    <S6Notes t={t} />
    <S7Tag t={t} />
    <S8End t={t} />
    <AbsoluteFill style={{ background: '#000', opacity: p(t, BRAND_LEN - 0.4, 0.4, 'in') }} />
  </div>
);

/* standalone preview of the brand film */
export const IvraBrandH: React.FC = () => {
  const t = useCurrentFrame() / IB_FPS;
  return <BrandFilm t={t} />;
};

/* ---------------- desk reel ---------------- */

const IMG_W = 1536, IMG_H = 2720;
// monitor quad on the photo (outer bezel corners): TL, TR, BR, BL
const Q: [number, number][] = [[237, 647], [1216, 709], [1224, 1347], [262, 1441]];

/** CSS matrix3d that maps a w×h box onto a quad (TL, TR, BR, BL). */
const quadMatrix = (w: number, h: number, q: [number, number][]) => {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den;
  const hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, c = x0;
  const d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3, f = y0;
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, c, f, 0, 1];
  return `matrix3d(${m.join(',')})`;
};
const QM = quadMatrix(SW, SH, Q);

const START = 0.55; // the brand film starts after the monitor wakes
const PUSH = START + BRAND_LEN - 1.2; // camera pushes into the screen on the final logo
const END_CARD = PUSH + 1.1;
export const IB_LEN = END_CARD + 3.3;
export const IB_DURATION = Math.round(IB_LEN * IB_FPS);

const Pill: React.FC<{ children: React.ReactNode; top: number; o: number; size?: number }> = ({ children, top, o, size = 50 }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center', opacity: o, transform: `scale(${lerp(0.85, 1, o)})` }}>
    <div style={{ padding: '14px 38px', borderRadius: 999, background: '#fff', color: '#111', fontFamily: font, fontWeight: 900, fontSize: size, direction: 'rtl', boxShadow: '0 10px 30px rgba(0,0,0,.35)' }}>{children}</div>
  </div>
);

const SFX: [string, number, number][] = [
  ['whoosh.wav', START + 0.05, 0.5], ['shimmer.wav', START + 0.8, 0.45],
  ['glitch.wav', START + 2.2, 0.25], ['hit.wav', START + 2.55, 0.3], ['hit.wav', START + 2.9, 0.3], ['whoosh.wav', START + 3.85, 0.5],
  ['riser.wav', START + 3.9, 0.25], ['pop.wav', START + 4.9, 0.4], ['pop.wav', START + 6.65, 0.35],
  ['whoosh.wav', START + 7.4, 0.4], ['shimmer.wav', START + 7.6, 0.3],
  ['whoosh.wav', START + 10.3, 0.4], ['ding.wav', START + 11.4, 0.35],
  ['whoosh.wav', START + 12.9, 0.4], ['tick.wav', START + 13.8, 0.3],
  ['ding.wav', START + 16.15, 0.35], ['ding.wav', START + 16.57, 0.3], ['ding.wav', START + 16.99, 0.3], ['ding.wav', START + 17.41, 0.3],
  ['whoosh.wav', START + 18.4, 0.4], ['whoosh.wav', START + 19.4, 0.35],
  ['shimmer.wav', START + 20.5, 0.45], ['riser.wav', PUSH - 0.6, 0.3], ['boom.wav', END_CARD, 0.55],
];

export const IvraDesk: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / IB_FPS;
  const bt = t - START;
  // handheld phone camera
  const hx = Math.sin(t * 1.3) * 7 + Math.sin(t * 3.1 + 1) * 2.5;
  const hy = Math.sin(t * 1.1 + 2) * 6 + Math.sin(t * 2.7) * 2;
  const hr = Math.sin(t * 0.8 + 0.5) * 0.45;
  const push = p(t, PUSH, 1.3, 'in');
  const base = (1920 / IMG_H) * 1.03; // cover + room for the handheld shake
  const near = p(t, 1.4, 6.5, 'inOut'); // slow push towards the monitor so the film reads on a phone
  const scale = base * lerp(1.0, 1.3, near) * lerp(1, 1.04, Math.min(1, t / PUSH)) * lerp(1, 1.85, push);
  // keep the monitor centre in frame while pushing
  const mcx = (Q[0][0] + Q[1][0] + Q[2][0] + Q[3][0]) / 4, mcy = (Q[0][1] + Q[1][1] + Q[2][1] + Q[3][1]) / 4;
  const fx = lerp(lerp(IMG_W / 2, mcx, near * 0.8), mcx, push), fy = lerp(lerp(IMG_H / 2, mcy + 120, near), mcy, push);
  const wake = p(t, 0.15, 0.4);
  const endO = p(t, END_CARD - 0.15, 0.45, 'inOut');
  const glowC = bt > 10.2 && bt < 15.9 ? '20,184,166' : '245,166,35';
  const glowA = 0.1 + 0.06 * Math.sin(t * 2.3);
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      <AbsoluteFill style={{ filter: push > 0 ? `blur(${push * push * 6}px)` : undefined }}>
        <div style={{
          position: 'absolute', left: 540, top: 960, width: IMG_W, height: IMG_H,
          transformOrigin: '0 0', transform: `translate(${hx}px, ${hy}px) rotate(${hr}deg) scale(${scale}) translate(${-fx}px, ${-fy}px)`,
        }}>
          <Img src={staticFile('brand1/room.png')} style={{ position: 'absolute', inset: 0, width: IMG_W, height: IMG_H }} />
          {/* the monitor */}
          <div style={{ position: 'absolute', left: 0, top: 0, width: SW, height: SH, transformOrigin: '0 0', transform: QM }}>
            <div style={{ position: 'absolute', inset: 0, background: '#050505', borderRadius: 10 }} />
            <div style={{ position: 'absolute', inset: 14, overflow: 'hidden', borderRadius: 4, opacity: wake }}>
              {/* the film is pre-rendered (IvraBrandH → brand1/film.mp4): nested 3D inside matrix3d glitches in the renderer */}
              <Sequence from={Math.round(START * IB_FPS)}>
                <OffthreadVideo src={staticFile('brand1/film.mp4')} muted style={{ width: '100%', height: '100%' }} />
              </Sequence>
              {/* glass: window reflection + sheen */}
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(115deg, rgba(255,170,90,.10) 0%, transparent 30%, rgba(255,255,255,.05) 55%, transparent 70%)', mixBlendMode: 'screen' }} />
            </div>
            {t < 0.55 && <div style={{ position: 'absolute', inset: 14, background: '#fff', opacity: Math.max(0, 0.5 - Math.abs(t - 0.3) * 3) }} />}
          </div>
          {/* screen light spilling on the desk and laptop */}
          <div style={{ position: 'absolute', left: 120, top: 1300, width: 1300, height: 700, background: `radial-gradient(closest-side, rgba(${glowC},${glowA * wake}), transparent)`, mixBlendMode: 'screen' }} />
        </div>
        {/* phone-camera look */}
        <AbsoluteFill style={{ background: 'radial-gradient(130% 90% at 50% 45%, transparent 55%, rgba(0,0,0,.45))' }} />
      </AbsoluteFill>

      <Pill top={190} o={win(t, 0.4, END_CARD - 0.2, 0.4, 0.3)}>إعلان كامل اتعمل بـ Claude 🤯</Pill>
      <Pill top={1600} o={win(t, 1.2, END_CARD - 0.2, 0.4, 0.3)} size={44}>اللينك في البايو ⬇️</Pill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1720, textAlign: 'center', fontFamily: font, fontWeight: 800, fontSize: 30, color: 'rgba(255,255,255,.75)', opacity: win(t, 1.2, END_CARD - 0.2) }}>ivra.web.app</div>

      {/* end card */}
      {endO > 0 && (
        <AbsoluteFill style={{ opacity: endO, background: 'radial-gradient(120% 80% at 50% 45%, #062624, #010605 70%)', alignItems: 'center', justifyContent: 'center', fontFamily: font, direction: 'rtl' }}>
          <div style={{ position: 'absolute', width: 1000, height: 700, background: 'radial-gradient(closest-side, rgba(245,166,35,.25), transparent)' }} />
          <Logo w={720} style={{ transform: `scale(${lerp(1.15, 1, p(t, END_CARD, 1.2, 'expo'))})`, filter: 'drop-shadow(0 0 40px rgba(245,166,35,.5))' }} />
          <div style={{ marginTop: 40, width: 600 * p(t, END_CARD + 0.3, 0.8, 'inOut'), height: 6, borderRadius: 6, background: `linear-gradient(90deg, transparent, ${AMB}, #fff, ${AMB}, transparent)`, boxShadow: `0 0 26px ${AMB}` }} />
          <div style={{ marginTop: 40, fontSize: 66, fontWeight: 900, color: INK, opacity: p(t, END_CARD + 0.5, 0.5) }}>فريقك كله… في مكان واحد</div>
          <div style={{ marginTop: 26, padding: '16px 44px', borderRadius: 999, background: AMB, color: '#1b1204', fontSize: 50, fontWeight: 900, opacity: p(t, END_CARD + 0.9, 0.5), transform: `scale(${lerp(0.8, 1, p(t, END_CARD + 0.9, 0.5, 'back'))})` }}>ivra.web.app</div>
          <div style={{ marginTop: 60, fontSize: 34, fontWeight: 700, color: DIM, opacity: p(t, END_CARD + 1.4, 0.5) }}>الفيديو ده كله اتعمل بـ Claude 🤖</div>
        </AbsoluteFill>
      )}
      <AbsoluteFill style={{ background: '#000', opacity: p(t, IB_LEN - 0.5, 0.5, 'in') }} />

      <Audio src={staticFile('music.mp3')} trimBefore={84 * IB_FPS} volume={(fr) => { const tt = fr / IB_FPS; return 0.32 * Math.min(1, tt / 0.6) * (1 - Math.max(0, (tt - (IB_LEN - 1.2)) / 1.2)); }} />
      {SFX.map(([n, at, v], i) => (
        <Sequence key={i} from={Math.max(0, Math.round(at * IB_FPS))} durationInFrames={90}>
          <Audio src={staticFile(`sfx/${n}`)} volume={v} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
