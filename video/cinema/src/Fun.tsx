import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p, rnd } from './lib';
import { font } from './components';
import { ME_TIE, POSES, Toon, armsAt, blinkAt, type Look } from './Toon';
import WORDS from './data/fun1_words.json';
import ENV from './data/fun1_env.json';
import { AMBER, Bubble, CREAM, Grain, OK, OUTL, RED, RestoBg, Studio, TEAL, TXT, Table, Vig, mouthFromEnv, type W } from './series/kit';

/* «فاصل خفيف» #1 — the host shows off his new look (white shirt, tie and waistcoat), the manager teases him,
   he answers with the daily one-minute training on IVRA, and asks the audience to rate the look out of 10.
   Same cartoon series style and fast editing as «3 أنواع كابتن» (src/Thu.tsx). */

export const FUN_FPS = 30;
const V = 0.3;
const ws = WORDS as W[];
const env = ENV as number[];
const END = ws[ws.length - 1].end;
export const FUN_DURATION = Math.ceil((V + END + 1.8) * FUN_FPS);

const BOSS: Look = { skin: '#d29a74', skinShade: '#b07a56', hair: 'short', hairColor: '#3b3532', top: '#26324a', topShade: '#1a2335', inner: '#f2efe9', zip: true };

/* shots (voice seconds) */
const S = { shirt: 1.45, clean: 3.4, morning: 4.75, ask: 7.05, ring: 8.36, reply: 9.6, phone: 11.9, tie: 13.73, ready: 15.9, boss: 17.3, shocked: 18.4, cta: 19.3 };
const CUTS = [S.shirt, S.clean, S.morning, S.ask, S.reply, S.tie, S.ready, S.boss, S.shocked, S.cta];
const WHIPS = new Set([S.morning, S.reply, S.ready, S.cta]);
const BOSS_TALK: [number, number][] = [[7.05, 9.5], [14.45, 15.85]];
const bossTalks = (t: number) => BOSS_TALK.some(([a, b]) => t >= a && t <= b);

const punch = (t: number, a: number, k = 0.12) => 1 + k * (1 - p(t, a, 0.3, 'out'));
const shake = (t: number, a: number, amp = 16, d = 0.3) => {
  const e = 1 - p(t, a, d, 'lin');
  return t < a || e <= 0 ? { x: 0, y: 0 } : { x: Math.sin(t * 95) * amp * e, y: Math.cos(t * 71) * amp * 0.7 * e };
};

export const Cam: React.FC<{ t: number; a: number; b: number; s0: number; s1: number; x: number; y: number; x1?: number; y1?: number; hit?: number; children: React.ReactNode }> = ({ t, a, b, s0, s1, x, y, x1, y1, hit, children }) => {
  const k = p(t, a, b - a, 'sine');
  const s = lerp(s0, s1, k) * punch(t, a);
  const cx = lerp(x, x1 ?? x, k), cy = lerp(y, y1 ?? y, k);
  const sh = hit != null ? shake(t, hit) : { x: 0, y: 0 };
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${540 - cx + sh.x}px, ${960 - cy + sh.y}px) scale(${s})`, transformOrigin: `${cx}px ${cy}px` }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

const Host: React.FC<{ t: number; f: number; x: number; y: number; w: number; keys: { at: number; L: string; R: string }[]; brow?: 'neutral' | 'up' | 'concern' | 'angry'; smile?: number; wave?: boolean; quiet?: boolean }> = ({ t, f, x, y, w, keys, brow = 'up', smile = 0.6, wave, quiet }) => {
  const arms = armsAt(t, keys);
  const R = wave ? { ...arms.R, a2: arms.R.a2 + Math.sin(t * 9) * 16 } : arms.R;
  const m = quiet || bossTalks(t) ? 0 : mouthFromEnv(env, t, f);
  return (
    <div style={{ position: 'absolute', left: x, top: y }}>
      <Toon look={ME_TIE} w={w} face={{ mouth: m, blink: blinkAt(t, 1), brow, smile }} L={arms.L} R={R} tilt={Math.sin(t * 1.4) * 1.8 + m * 2.4} bob={Math.sin(t * 2) * 4} />
    </div>
  );
};

/* sparkles that pop around a point */
export const Sparkles: React.FC<{ t: number; at: number; cx: number; cy: number; r: number; n?: number }> = ({ t, at, cx, cy, r, n = 7 }) => (
  <>
    {Array.from({ length: n }).map((_, i) => {
      const a0 = at + i * 0.07;
      if (t < a0) return null;
      const k = p(t, a0, 0.5, 'back');
      const fade = 1 - p(t, a0 + 0.9, 0.5);
      const ang = (i / n) * Math.PI * 2 + rnd(i) * 0.6;
      const rr = r * (0.7 + rnd(i + 3) * 0.5);
      const size = 34 + rnd(i + 9) * 30;
      return (
        <svg key={i} width={size} height={size} viewBox="-10 -10 20 20" style={{ position: 'absolute', left: cx + Math.cos(ang) * rr - size / 2, top: cy + Math.sin(ang) * rr - size / 2, transform: `scale(${k}) rotate(${t * 90 + i * 40}deg)`, opacity: fade, zIndex: 30 }}>
          <path d="M0,-10 L2.5,-2.5 L10,0 L2.5,2.5 L0,10 L-2.5,2.5 L-10,0 L-2.5,-2.5 Z" fill={i % 3 === 0 ? AMBER : '#fff'} />
        </svg>
      );
    })}
  </>
);

export const Label: React.FC<{ t: number; at: number; text: string; x: number; y: number; tone?: 'ok' | 'gold' }> = ({ t, at, text, x, y, tone = 'ok' }) => {
  if (t < at) return null;
  const k = p(t, at, 0.35, 'back');
  return <div style={{ position: 'absolute', left: x, top: y, transform: `scale(${0.3 + 0.7 * k}) rotate(-3deg)`, padding: '12px 26px', borderRadius: 999, background: tone === 'ok' ? '#effaf3' : '#fff7e3', border: `5px solid ${tone === 'ok' ? OK : AMBER}`, color: TXT, fontFamily: font, fontWeight: 900, fontSize: 50, direction: 'rtl', boxShadow: '8px 10px 0 rgba(0,0,0,.35)', zIndex: 30 }}>{text}</div>;
};

/* bouncing word captions */
const Captions: React.FC<{ t: number; top: number }> = ({ t, top }) => {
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
  const c = chunks.find((x) => t >= x.a - 0.04 && t < x.b);
  if (!c) return null;
  return (
    <div style={{ position: 'absolute', left: 30, right: 30, top, display: 'flex', justifyContent: 'center', zIndex: 45 }}>
      <div style={{ direction: 'rtl', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 18px', padding: '10px 28px', borderRadius: 26, background: 'rgba(5,10,10,.7)' }}>
        {c.words.map((w, i) => {
          const on = t >= w.start - 0.03;
          const now = on && t < w.end + 0.05;
          const k = p(t, w.start - 0.03, 0.18, 'back');
          return <span key={i} style={{ fontFamily: font, fontWeight: 900, fontSize: 70, lineHeight: 1.25, color: now ? AMBER : '#fff', opacity: on ? 1 : 0.4, display: 'inline-block', transform: `translateY(${on ? (1 - k) * 20 : 0}px) scale(${on ? 0.86 + 0.14 * k : 0.9})`, textShadow: '0 4px 0 rgba(0,0,0,.6)' }}>{w.text.replace(/[«»]/g, '')}</span>;
        })}
      </div>
    </div>
  );
};

/* the office scene: the manager (left) and the host (right) */
const Office: React.FC<{ t: number; f: number; bossBrow?: 'neutral' | 'up' | 'concern' | 'angry'; bossShock?: number; hostKeys?: { at: number; L: string; R: string }[] }> = ({ t, f, bossBrow = 'up', bossShock = 0, hostKeys = [{ at: -1, L: 'rest', R: 'rest' }] }) => (
  <>
    <RestoBg t={t} />
    <div style={{ position: 'absolute', left: -60, top: 560 }}>
      <Toon look={BOSS} w={600} face={{ mouth: bossTalks(t) ? mouthFromEnv(env, t, f) : bossShock ? 0.7 : 0, blink: blinkAt(t, 6), brow: bossShock ? 'up' : bossBrow, smile: bossShock ? 0 : 0.2, lookX: 0.8, sweat: bossShock }} L={POSES.rest} R={bossTalks(t) ? POSES.point : POSES.rest} tilt={bossShock ? -4 : 2} />
    </div>
    <Host t={t} f={f} x={520} y={520} w={600} keys={hostKeys} smile={0.8} />
    <Table top={1300} t={t} />
  </>
);

export const Fun1: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FUN_FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  let whip = 0;
  WHIPS.forEach((w) => { if (Math.abs(t - w) < 0.1) whip = (t - w) * -10000; });
  const shine = (a: number) => {
    const k = p(t, a, 0.6, 'inOut');
    if (t < a || k >= 1) return null;
    return <div style={{ position: 'absolute', top: -200, left: lerp(-500, 1300, k), width: 220, height: 2400, transform: 'rotate(20deg)', background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent)', zIndex: 35, pointerEvents: 'none' }} />;
  };

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `translateX(${whip}px)`, filter: whip ? 'blur(18px)' : undefined }}>
        {/* 0 · the reveal */}
        {t < S.shirt && (
          <Cam t={t} a={-V} b={S.shirt} s0={1.15} s1={1.0} x={540} y={900}>
            <Studio t={t} warm />
            <div style={{ position: 'absolute', left: 0, right: 0, top: 220, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 118, color: '#fff', direction: 'rtl', textShadow: '0 8px 0 rgba(0,0,0,.55)', transform: `scale(${lerp(2.4, 1, p(t, -0.2, 0.3, 'out4'))})`, zIndex: 20 }}>
              اللوك <span style={{ color: AMBER }}>الجديد</span> ✨
            </div>
            <Host t={t} f={f} x={60} y={600} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: 0.2, L: 'talk', R: 'thumb' }]} smile={1} />
            <Sparkles t={t} at={0.1} cx={540} cy={1000} r={420} n={9} />
            {shine(0.2)}
          </Cam>
        )}
        {/* 1 · white shirt and tie: the camera slides from the face to the tie */}
        {seg(S.shirt, S.clean) && (
          <Cam t={t} a={S.shirt} b={S.clean} s0={1.7} s1={1.8} x={540} y={1050} x1={540} y1={1450}>
            <Studio t={t} warm />
            <Host t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }]} smile={0.8} />
          </Cam>
        )}
        {seg(S.shirt, S.clean) && (
          <>
            <Label t={t} at={1.6} text="قميص أبيض ✔" x={600} y={980} />
            <Label t={t} at={2.4} text="كرافتة ✔" x={110} y={1180} tone="gold" />
            <Label t={t} at={2.95} text="فيست ✔" x={620} y={1260} />
          </>
        )}
        {/* 2 · cleaned up */}
        {seg(S.clean, S.morning) && (
          <Cam t={t} a={S.clean} b={S.morning} s0={1.25} s1={1.32} x={540} y={820}>
            <Studio t={t} warm />
            <Host t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'thumb' }]} smile={1} />
            <Sparkles t={t} at={S.clean + 0.1} cx={540} cy={760} r={330} />
            {shine(S.clean + 0.15)}
          </Cam>
        )}
        {seg(S.clean, S.morning) && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: 230, display: 'flex', justifyContent: 'center', zIndex: 30 }}>
            <div style={{ transform: `rotate(-5deg) scale(${lerp(2.2, 1, p(t, 3.75, 0.3, 'out4'))})`, opacity: p(t, 3.75, 0.1), padding: '14px 44px', border: `8px solid ${AMBER}`, borderRadius: 24, background: 'rgba(10,10,10,.7)', color: AMBER, fontFamily: font, fontWeight: 900, fontSize: 92 }}>نضف شوية 😎</div>
          </div>
        )}
        {/* 3 · the manager saw me this morning */}
        {seg(S.morning, S.ask) && (
          <Cam t={t} a={S.morning} b={S.ask} s0={1.0} s1={1.08} x={540} y={960}>
            <Office t={t} f={f} bossBrow="concern" />
            <div style={{ position: 'absolute', left: 0, right: 0, top: 240, display: 'flex', justifyContent: 'center', opacity: p(t, S.morning + 0.2, 0.2) }}>
              <div style={{ padding: '14px 40px', borderRadius: 34, background: 'rgba(10,10,10,.75)', border: `6px solid ${AMBER}`, fontFamily: font, fontWeight: 900, fontSize: 80, color: '#fff', direction: 'rtl' }}>☀️ الصبح…</div>
            </div>
          </Cam>
        )}
        {/* 4 · «work or wedding?» */}
        {seg(S.ask, S.reply) && (
          <Cam t={t} a={S.ask} b={S.reply} s0={1.7} s1={1.85} x={230} y={900} hit={S.ring}>
            <Office t={t} f={f} bossBrow="up" />
            {t > S.ring && <div style={{ position: 'absolute', left: 330, top: 560, fontSize: 110, transform: `scale(${p(t, S.ring, 0.3, 'back')}) rotate(${Math.sin(t * 8) * 12}deg)` }}>💍</div>}
          </Cam>
        )}
        {seg(S.ask, S.reply) && <Bubble t={t} at={S.ask + 0.05} until={S.reply} x={60} y={300} w={820} text="إنت جاي تشتغل… ولا جاي تتجوز؟ 🤨" tail="left" size={64} />}
        {/* 5 · «I train one minute a day on IVRA» */}
        {seg(S.reply, S.tie) && (
          <Cam t={t} a={S.reply} b={S.tie} s0={1.55} s1={1.65} x={830} y={860}>
            <Office t={t} f={f} bossBrow="neutral" hostKeys={[{ at: -1, L: 'rest', R: 'talk2' }, { at: S.phone, L: 'rest', R: 'note' }]} />
          </Cam>
        )}
        {seg(S.reply, S.tie) && <Bubble t={t} at={S.reply + 0.1} until={S.tie} x={100} y={280} w={860} text="لا يا فندم… أنا بتدرب دقيقة كل يوم على إيفرا 📱" tail="right" size={58} tone="ok" />}
        {seg(S.phone, S.tie) && (
          <div style={{ position: 'absolute', left: 90, top: 780, width: 360, height: 640, borderRadius: 56, padding: 12, background: 'linear-gradient(150deg,#3a3d42,#0e0f11)', boxShadow: '0 40px 80px rgba(0,0,0,.6)', transform: `translateY(${(1 - p(t, S.phone, 0.4, 'back')) * 700}px) rotate(-6deg)`, zIndex: 32 }}>
            <div style={{ width: '100%', height: '100%', borderRadius: 46, background: `radial-gradient(circle at 50% 30%,#13645f,${TEAL})`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 26, fontFamily: font, direction: 'rtl' }}>
              <Img src={staticFile('ivra-logo-white.png')} style={{ width: 220 }} />
              <div style={{ padding: '12px 24px', borderRadius: 22, background: CREAM, color: TXT, fontWeight: 900, fontSize: 36 }}>تدريب النهارده ⚡</div>
              <div style={{ color: '#fff', fontWeight: 800, fontSize: 32 }}>دقيقة واحدة</div>
            </div>
          </div>
        )}
        {/* 6 · «and the tie?» */}
        {seg(S.tie, S.ready) && (
          <Cam t={t} a={S.tie} b={S.ready} s0={1.6} s1={1.75} x={300} y={880}>
            <Office t={t} f={f} bossBrow="angry" />
          </Cam>
        )}
        {seg(S.tie, S.ready) && <Bubble t={t} at={S.tie + 0.05} until={S.ready} x={60} y={300} w={760} text="طب والكرافتة دي ليه؟ 🧐" tail="left" size={66} />}
        {/* 7 · «so when I'm a manager… I'm ready» */}
        {seg(S.ready, S.boss) && (
          <Cam t={t} a={S.ready} b={S.boss} s0={1.15} s1={1.22} x={540} y={820}>
            <Studio t={t} warm />
            <Host t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} smile={0.9} />
          </Cam>
        )}
        {seg(S.boss, S.shocked) && (
          <Cam t={t} a={S.boss} b={S.shocked} s0={1.12} s1={1.2} x={540} y={820}>
            <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 40%,#7a5410,#1a1206 80%)' }} />
            <Host t={t} f={f} x={60} y={560} w={960} keys={[{ at: -1, L: 'rest', R: 'thumb' }]} smile={1} />
            <div style={{ position: 'absolute', left: 0, right: 0, top: 260, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 110, color: AMBER, textShadow: '0 8px 0 rgba(0,0,0,.6)', transform: `scale(${lerp(2.2, 1, p(t, S.boss, 0.3, 'out4'))})` }}>👑 المدير</div>
            <Sparkles t={t} at={S.boss + 0.05} cx={540} cy={900} r={420} n={10} />
          </Cam>
        )}
        {seg(S.shocked, S.cta) && (
          <Cam t={t} a={S.shocked} b={S.cta} s0={2.1} s1={2.2} x={230} y={880} hit={S.shocked}>
            <Office t={t} f={f} bossShock={1} />
            <div style={{ position: 'absolute', left: 330, top: 600, fontSize: 110, transform: `scale(${p(t, S.shocked, 0.25, 'back')})` }}>😳</div>
          </Cam>
        )}
        {/* 8 · rate the look */}
        {t >= S.cta && (
          <AbsoluteFill>
            <Studio t={t} warm />
            <div style={{ position: 'absolute', left: 0, right: 0, top: 190, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 88, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)', transform: `scale(${lerp(1.8, 1, p(t, S.cta, 0.3, 'out4'))})` }}>اللوك ده كام من <span style={{ color: AMBER }}>10</span>؟</div>
            <div style={{ position: 'absolute', left: 60, right: 60, top: 350, display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 16, direction: 'rtl' }}>
              {Array.from({ length: 10 }).map((_, i) => {
                const n = i + 1;
                const k = p(t, S.cta + 0.2 + i * 0.07, 0.3, 'back');
                const top = n === 10;
                return (
                  <div key={n} style={{ height: 120, borderRadius: 26, display: 'grid', placeItems: 'center', background: top ? AMBER : n >= 7 ? OK : n >= 4 ? TEAL : RED, border: `5px solid ${OUTL}`, color: top ? '#1a1206' : '#fff', fontFamily: font, fontWeight: 900, fontSize: 62, transform: `scale(${(0.3 + 0.7 * k) * (top ? 1 + 0.06 * Math.sin(t * 8) : 1)})`, boxShadow: '8px 10px 0 rgba(0,0,0,.35)' }}>{n}</div>
                );
              })}
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 660, display: 'flex', justifyContent: 'center', opacity: p(t, 20.3, 0.25) }}>
              <div style={{ padding: '14px 40px', borderRadius: 999, background: AMBER, border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 54, color: '#1a1206', direction: 'rtl', transform: `translateY(${Math.sin(t * 6) * 6}px)` }}>اكتب الرقم في الكومنت 👇</div>
            </div>
            <Host t={t} f={f} x={140} y={880} w={800} keys={[{ at: -1, L: 'rest', R: 'wave' }]} wave smile={1} />
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 80, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, opacity: p(t, END - 0.2, 0.4) }}>
              <Img src={staticFile('ivra-logo-white.png')} style={{ height: 58 }} />
              <span style={{ fontFamily: font, fontWeight: 800, fontSize: 36, color: CREAM, letterSpacing: 1 }}>ivra.web.app</span>
            </div>
          </AbsoluteFill>
        )}
      </AbsoluteFill>

      {CUTS.filter((c) => !WHIPS.has(c)).map((c) => (
        <AbsoluteFill key={c} style={{ background: '#fff', opacity: Math.max(0, 1 - Math.abs(t - c) / 0.05) * 0.2, pointerEvents: 'none' }} />
      ))}
      <Vig s={0.45} />
      <div style={{ position: 'absolute', top: 80, right: 40, opacity: t < S.cta ? 1 : 0, zIndex: 50, padding: '8px 24px', borderRadius: 999, background: AMBER, color: '#1a1206', fontFamily: font, fontWeight: 900, fontSize: 34, border: `4px solid ${OUTL}`, direction: 'rtl' }}>فاصل خفيف 😄</div>
      {t < S.cta && <Captions t={t} top={t >= S.phone && t < S.tie ? 1660 : 1500} />}
      <Grain f={f} o={0.1} />

      <Sequence from={Math.round(V * FUN_FPS)}><Audio src={staticFile('fun1/voice.mp3')} /></Sequence>
      <Audio src={staticFile('music.mp3')} trimBefore={84 * FUN_FPS} volume={(fr) => { const tt = fr / FUN_FPS - V; return 0.13 * Math.min(1, fr / 6) * (1 - Math.max(0, (tt - (END + 0.9)) / 0.7)); }} />
      {[
        ['shimmer.wav', -0.1, 0.4], ['pop.wav', 1.6, 0.35], ['pop.wav', 2.4, 0.35], ['pop.wav', 2.95, 0.35], ['shimmer.wav', S.clean + 0.1, 0.35], ['hit.wav', 3.75, 0.4],
        ['whoosh.wav', S.morning - 0.1, 0.35], ['pop.wav', S.ask + 0.05, 0.35], ['boom.wav', S.ring, 0.4], ['whoosh.wav', S.reply - 0.1, 0.35],
        ['whoosh.wav', S.phone, 0.3], ['ding.wav', S.phone + 0.3, 0.35], ['pop.wav', S.tie + 0.05, 0.35], ['whoosh.wav', S.ready - 0.1, 0.35],
        ['riser.wav', S.ready + 0.2, 0.25], ['shimmer.wav', S.boss, 0.4], ['glitch.wav', S.shocked, 0.3], ['whoosh.wav', S.cta - 0.1, 0.35],
        ...Array.from({ length: 10 }).map((_, i) => ['pop.wav', S.cta + 0.2 + i * 0.07, 0.18]),
      ].map(([n, at, v], i) => (
        <Sequence key={`${n}${at}${i}`} from={Math.max(0, Math.round(((at as number) + V) * FUN_FPS))} durationInFrames={90}>
          <Audio src={staticFile(`sfx/${n}`)} volume={v as number} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
