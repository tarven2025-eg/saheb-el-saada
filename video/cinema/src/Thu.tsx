import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p } from './lib';
import { font } from './components';
import { ME_SUIT, POSES, Toon, armsAt, blinkAt, type Look } from './Toon';
import WORDS from './data/thu1_words.json';
import ENV from './data/thu1_env.json';
import { AMBER, Bubble, Card, CREAM, Grain, Halftone, OK, OUTL, RED, RestoBg, Studio, TEAL, TXT, Table, Vig, mouthFromEnv, type W } from './series/kit';

/* Thursday · light video: «3 أنواع كابتن». Cartoon series style (Ep1) with the host in his suit, but cut fast:
   every shot 0.6–2 s, punch-in on each cut, whip pans between shots, shakes on slams, bouncing captions.
   Ends with an easy comment prompt (write 1, 2 or 3). */

export const THU_FPS = 30;
const V = 0.3;
const ws = WORDS as W[];
const env = ENV as number[];
const END = ws[ws.length - 1].end;
export const THU_DURATION = Math.ceil((V + END + 1.7) * THU_FPS);

const GUEST: Look = { skin: '#d9a17a', skinShade: '#b9805a', hair: 'short', hairColor: '#4a4440', top: '#3f6a9c', topShade: '#2f5280', inner: '#3f6a9c' };
const C1: Look = { skin: '#c98e66', skinShade: '#a8724f', hair: 'short', hairColor: '#1a1210', top: '#f2efe9', topShade: '#d6d0c6', inner: '#f2efe9', apron: '#1f2429', bow: '#9b1c1c' };
const C2: Look = { skin: '#e0a984', skinShade: '#c08860', hair: 'kid', hairColor: '#2b1b12', top: '#f2efe9', topShade: '#d6d0c6', inner: '#f2efe9', apron: '#1f2429', bow: '#c47a12' };
const C3: Look = { skin: '#d6a07a', skinShade: '#b47e58', hair: 'short', hairColor: '#120c09', top: '#f7f5f0', topShade: '#d9d4ca', inner: '#f7f5f0', apron: '#0f3e3b', bow: '#00524F', pin: true };

/* shot boundaries (voice seconds) */
const S = {
  guest: 1.45, c1card: 2.88, c1: 4.25, meh: 5.8, c2card: 6.4, c2: 7.6, gone: 8.7, c3card: 10.75, c3: 12.05, happy: 14.85,
  diff: 15.75, drill: 16.55, ivra: 19.35, cta: 20.3,
};
const CUTS = [S.guest, S.c1card, S.c1, S.meh, S.c2card, S.c2, S.gone, S.c3card, S.c3, S.happy, S.diff, S.drill, S.ivra, S.cta];
const WHIPS = new Set([S.c1card, S.c2card, S.c3card, S.diff, S.cta]);
const TALK: Record<string, [number, number]> = { guest: [1.5, 2.82], c1: [4.3, 5.78], c2: [7.66, 8.58], c3: [12.1, 15.7] };

const mouth = (vt: number, f: number, who?: string) => (!who || (vt >= TALK[who][0] && vt <= TALK[who][1]) ? mouthFromEnv(env, vt, f) : 0);
const punch = (vt: number, a: number, k = 0.12) => 1 + k * (1 - p(vt, a, 0.3, 'out'));
const shake = (vt: number, a: number, amp = 16, d = 0.3) => {
  const e = 1 - p(vt, a, d, 'lin');
  return vt < a || e <= 0 ? { x: 0, y: 0 } : { x: Math.sin(vt * 95) * amp * e, y: Math.cos(vt * 71) * amp * 0.7 * e };
};

/* a shot: camera framing (scale + focus point) with a punch-in on its first frames */
const Cam: React.FC<{ vt: number; a: number; b: number; s0: number; s1: number; x: number; y: number; hit?: number; children: React.ReactNode }> = ({ vt, a, b, s0, s1, x, y, hit, children }) => {
  const s = lerp(s0, s1, p(vt, a, b - a, 'sine')) * punch(vt, a);
  const sh = hit != null ? shake(vt, hit) : { x: 0, y: 0 };
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${540 - x + sh.x}px, ${960 - y + sh.y}px) scale(${s})`, transformOrigin: `${x}px ${y}px` }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

const Host: React.FC<{ vt: number; f: number; x: number; y: number; w: number; keys: { at: number; L: string; R: string }[]; brow?: 'neutral' | 'up' | 'concern' | 'angry'; smile?: number; wave?: boolean }> = ({ vt, f, x, y, w, keys, brow = 'neutral', smile = 0.4, wave }) => {
  const arms = armsAt(vt, keys);
  const R = wave ? { ...arms.R, a2: arms.R.a2 + Math.sin(vt * 9) * 16 } : arms.R;
  const m = mouth(vt, f);
  return (
    <div style={{ position: 'absolute', left: x, top: y }}>
      <Toon look={ME_SUIT} w={w} face={{ mouth: m, blink: blinkAt(vt, 1), brow, smile }} L={arms.L} R={R} tilt={Math.sin(vt * 1.4) * 1.8 + m * 2.4} bob={Math.sin(vt * 2) * 4} />
    </div>
  );
};

/* the dining room with the guest seated (left) and one captain (right) */
const Room: React.FC<{ vt: number; f: number; cap?: Look; capWho?: string; capArms?: { L: string; R: string }; capFace?: Partial<{ brow: 'neutral' | 'up' | 'concern' | 'angry'; smile: number; sweat: number }>; guestFace?: Partial<{ brow: 'neutral' | 'up' | 'concern' | 'angry'; smile: number }>; guestArms?: { L: string; R: string }; capX?: number; dish?: 'full' | 'none' }> = ({ vt, f, cap, capWho, capArms = { L: 'note', R: 'rest' }, capFace = {}, guestFace = {}, guestArms = { L: 'rest', R: 'rest' }, capX = 560, dish = 'none' }) => {
  const notepad = (
    <g transform="translate(20 -10) rotate(-10)">
      <rect x={-40} y={-70} width={80} height={100} rx={6} fill="#fff" stroke={OUTL} strokeWidth={4} />
      <path d="M-28,-48 H28 M-28,-30 H20 M-28,-12 H26" stroke="#9aa" strokeWidth={4} />
    </g>
  );
  return (
    <>
      <RestoBg t={vt} />
      <div style={{ position: 'absolute', left: -40, top: 620 }}>
        <Toon look={GUEST} w={540} face={{ mouth: mouth(vt, f, 'guest'), blink: blinkAt(vt, 5), brow: guestFace.brow ?? 'neutral', smile: guestFace.smile ?? 0.1, lookX: 0.8 }} L={POSES[guestArms.L]} R={POSES[guestArms.R]} tilt={-2} />
      </div>
      {cap && (
        <div style={{ position: 'absolute', left: capX, top: 470 }}>
          <Toon look={cap} w={600} face={{ mouth: capWho ? mouth(vt, f, capWho) : 0, blink: blinkAt(vt, 7), brow: capFace.brow ?? 'neutral', smile: capFace.smile ?? 0.4, sweat: capFace.sweat, lookX: -0.8 }} L={POSES[capArms.L]} R={POSES[capArms.R]} propL={capArms.L === 'note' ? notepad : undefined} tilt={Math.sin(vt * 2) * 1.5} />
        </div>
      )}
      <Table top={1250} dish={dish} t={vt} />
    </>
  );
};

/* full-screen title card for each captain type */
const TypeCard: React.FC<{ vt: number; a: number; n: number; label: string; emoji: string; color: string; look: Look; f: number }> = ({ vt, a, n, label, emoji, color, look, f }) => {
  const k = p(vt, a, 0.3, 'out4');
  const sh = shake(vt, a + 0.05, 14, 0.25);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, ${color}, #0a0a0a 80%)` }}>
      <Halftone o={0.1} c="#fff" />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 230, textAlign: 'center', fontFamily: font, direction: 'rtl', transform: `translate(${sh.x}px,${sh.y}px)` }}>
        <div style={{ fontSize: 70, fontWeight: 900, color: CREAM, opacity: k }}>الكابتن</div>
        <div style={{ fontSize: 300, fontWeight: 900, lineHeight: 1, color: '#fff', transform: `scale(${lerp(2.6, 1, k)}) rotate(${(1 - k) * -10}deg)`, textShadow: `0 14px 0 ${OUTL}` }}>#{n}</div>
        <div style={{ marginTop: 20, display: 'inline-block', padding: '12px 40px', borderRadius: 999, background: '#fff', color: TXT, border: `6px solid ${OUTL}`, fontSize: 64, fontWeight: 900, transform: `scale(${lerp(0.3, 1, p(vt, a + 0.35, 0.35, 'back'))})` }}>{emoji} {label}</div>
      </div>
      <div style={{ position: 'absolute', left: 240, top: 1050, transform: `translateY(${(1 - p(vt, a + 0.1, 0.4, 'back')) * 700}px)` }}>
        <Toon look={look} w={600} face={{ mouth: 0, blink: blinkAt(vt, n), brow: n === 3 ? 'up' : 'neutral', smile: n === 2 ? 0 : 0.8 }} L={POSES.rest} R={n === 1 ? POSES.thumb : n === 2 ? POSES.pointUp : POSES.thumb} tilt={Math.sin(vt * 3) * 3} />
      </div>
      <Vig s={0.6} />
    </AbsoluteFill>
  );
};

/* the daily drill on a phone (real texts: «تدريب النهارده (دقيقة واحدة)») */
const Drill: React.FC<{ vt: number }> = ({ vt }) => {
  const a = S.drill;
  const left = Math.max(0, 20 - Math.floor((vt - a) * 4));
  const picked = vt > 18.1;
  const k = p(vt, a, 0.45, 'out4');
  return (
    <div style={{ position: 'absolute', left: 230, top: 250, width: 620, height: 1240, borderRadius: 84, padding: 16, background: 'linear-gradient(150deg,#3a3d42,#0e0f11 40%,#1d1f22)', boxShadow: '0 70px 140px rgba(0,0,0,.7)', transform: `translateY(${(1 - k) * 900}px) rotate(${(1 - k) * -8}deg) scale(${punch(vt, 17.5, 0.06)})` }}>
      <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 68, overflow: 'hidden', background: '#f3f6f5', direction: 'rtl', fontFamily: font, padding: '86px 30px 30px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ position: 'absolute', top: 18, left: '50%', width: 150, height: 40, marginLeft: -75, borderRadius: 22, background: '#000' }} />
        <div style={{ fontSize: 28, fontWeight: 800, color: TEAL }}>تدريب النهارده · كابتن</div>
        <div style={{ fontSize: 42, fontWeight: 900, color: TXT }}>دقيقة واحدة ⚡</div>
        <Card style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div style={{ position: 'relative', width: 96, height: 96, flexShrink: 0 }}>
            <svg width="96" height="96"><circle cx="48" cy="48" r="38" stroke="#e3ebe9" strokeWidth="10" fill="none" /><circle cx="48" cy="48" r="38" stroke={AMBER} strokeWidth="10" fill="none" strokeDasharray={239} strokeDashoffset={239 * (1 - left / 20)} transform="rotate(-90 48 48)" strokeLinecap="round" /></svg>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, fontWeight: 900, color: TXT }}>{left}</div>
          </div>
          <div style={{ fontSize: 34, fontWeight: 900, color: TXT, lineHeight: 1.35 }}>«الفراخ بصوص الجبنة» فيها مكسرات؟</div>
        </Card>
        {['أيوه فيها', 'لأ — مافيهاش', 'مش عارف'].map((o, i) => {
          const right = i === 1;
          return (
            <Card key={i} style={{ padding: '20px 24px', background: picked && right ? '#e3f4ea' : 'rgba(255,255,255,.92)', border: `3px solid ${picked && right ? OK : 'rgba(0,82,79,.12)'}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', transform: `scale(${picked && right ? punch(vt, 18.1, 0.08) : 1})` }}>
              <span style={{ fontSize: 34, fontWeight: 800, color: TXT }}>{o}</span>
              {picked && right && <span style={{ fontSize: 38, fontWeight: 900, color: OK }}>✓</span>}
            </Card>
          );
        })}
      </div>
    </div>
  );
};

/* bouncing word captions */
const Captions: React.FC<{ vt: number; top: number }> = ({ vt, top }) => {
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
    <div style={{ position: 'absolute', left: 30, right: 30, top, display: 'flex', justifyContent: 'center', zIndex: 45 }}>
      <div style={{ direction: 'rtl', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 18px', padding: '10px 28px', borderRadius: 26, background: 'rgba(5,10,10,.7)' }}>
        {c.words.map((w, i) => {
          const on = vt >= w.start - 0.03;
          const now = on && vt < w.end + 0.05;
          const k = p(vt, w.start - 0.03, 0.18, 'back');
          return (
            <span key={i} style={{ fontFamily: font, fontWeight: 900, fontSize: 70, lineHeight: 1.25, color: now ? AMBER : '#fff', opacity: on ? 1 : 0.4, display: 'inline-block', transform: `translateY(${on ? (1 - k) * 20 : 0}px) scale(${on ? 0.86 + 0.14 * k : 0.9})`, textShadow: '0 4px 0 rgba(0,0,0,.6)' }}>
              {w.text.replace(/[«»]/g, '')}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const Chip: React.FC<{ vt: number; at: number; text: string; bad?: boolean; x: number; y: number }> = ({ vt, at, text, bad, x, y }) => {
  if (vt < at) return null;
  const k = p(vt, at, 0.35, 'back');
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `scale(${0.3 + 0.7 * k}) rotate(${bad ? -4 : 3}deg)`, padding: '12px 28px', borderRadius: 999, background: bad ? '#fff1ef' : '#effaf3', border: `5px solid ${bad ? RED : OK}`, color: TXT, fontFamily: font, fontWeight: 900, fontSize: 48, direction: 'rtl', boxShadow: '8px 10px 0 rgba(0,0,0,.35)', zIndex: 30 }}>{text}</div>
  );
};

export const Thu1: React.FC = () => {
  const f = useCurrentFrame();
  const vt = f / THU_FPS - V;
  const seg = (a: number, b: number) => vt >= a && vt < b;
  /* whip pan: the outgoing shot slides out in the last 0.1 s and the new one slides in for 0.1 s */
  let whip = 0;
  WHIPS.forEach((w) => { if (Math.abs(vt - w) < 0.1) whip = (vt - w) * -10000; });

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <AbsoluteFill style={{ transform: `translateX(${whip}px)`, filter: whip ? 'blur(18px)' : undefined }}>
        {/* 0 · hook */}
        {vt < S.guest && (
          <Cam vt={vt} a={-V} b={S.guest} s0={1.08} s1={1.0} x={540} y={900}>
            <Studio t={vt} />
            <div style={{ position: 'absolute', left: 0, right: 0, top: 230, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 112, color: '#fff', direction: 'rtl', textShadow: '0 8px 0 rgba(0,0,0,.55)', transform: `scale(${lerp(2.2, 1, p(vt, -0.2, 0.3, 'out4'))})`, zIndex: 20 }}>
              3 أنواع <span style={{ color: AMBER }}>كابتن</span> 👀
            </div>
            <Host vt={vt} f={f} x={60} y={640} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }, { at: 0.1, L: 'talk', R: 'rest' }]} brow="up" smile={0.7} />
          </Cam>
        )}
        {/* 1 · the guest asks */}
        {seg(S.guest, S.c1card) && (
          <Cam vt={vt} a={S.guest} b={S.c1card} s0={1.25} s1={1.4} x={260} y={980}>
            <Room vt={vt} f={f} guestArms={{ L: 'talk', R: 'rest' }} guestFace={{ brow: 'up' }} />
          </Cam>
        )}
        {seg(S.guest, S.c1card) && <Bubble t={vt} at={S.guest + 0.02} until={S.c1card} x={150} y={360} w={760} text="الطبق ده فيه إيه؟ 🤔" tail="left" size={72} />}

        {/* 2 · captain #1 — the confident guesser */}
        {seg(S.c1card, S.c1) && <TypeCard vt={vt} a={S.c1card} n={1} label="الواثق" emoji="😎" color="#7a2a20" look={C1} f={f} />}
        {seg(S.c1, S.meh) && (
          <Cam vt={vt} a={S.c1} b={S.meh} s0={1.55} s1={1.7} x={860} y={820}>
            <Room vt={vt} f={f} cap={C1} capWho="c1" capArms={{ L: 'note', R: 'thumb' }} capFace={{ smile: 1, brow: 'up' }} />
          </Cam>
        )}
        {seg(S.c1, S.meh) && <Bubble t={vt} at={S.c1 + 0.05} until={S.meh} x={60} y={300} w={720} text="حلو يا فندم… جرّبه 😎" tail="right" size={70} />}
        {seg(S.meh, S.c2card) && (
          <Cam vt={vt} a={S.meh} b={S.c2card} s0={2.1} s1={2.2} x={230} y={900} hit={S.meh}>
            <Room vt={vt} f={f} guestFace={{ brow: 'angry', smile: 0 }} guestArms={{ L: 'shrug', R: 'shrug' }} />
            <div style={{ position: 'absolute', left: 300, top: 640, fontSize: 90, transform: `scale(${p(vt, S.meh, 0.25, 'back')})` }}>🤨</div>
          </Cam>
        )}

        {/* 3 · captain #2 — the one who disappears */}
        {seg(S.c2card, S.c2) && <TypeCard vt={vt} a={S.c2card} n={2} label="المختفي" emoji="🏃" color="#7a5410" look={C2} f={f} />}
        {seg(S.c2, S.gone) && (
          <Cam vt={vt} a={S.c2} b={S.gone} s0={1.55} s1={1.65} x={860} y={820}>
            <Room vt={vt} f={f} cap={C2} capWho="c2" capArms={{ L: 'note', R: 'pointUp' }} capFace={{ smile: 0.5 }} />
          </Cam>
        )}
        {seg(S.c2, S.gone) && <Bubble t={vt} at={S.c2 + 0.05} until={S.gone} x={60} y={300} w={720} text="ثانية واحدة… ☝️" tail="right" size={74} />}
        {seg(S.gone, S.c3card) && (() => {
          const run = p(vt, S.gone, 0.45, 'in');
          const clock = Math.min(15, Math.floor(p(vt, S.gone + 0.5, 1.3, 'inOut') * 15));
          return (
            <Cam vt={vt} a={S.gone} b={S.c3card} s0={1.0} s1={1.08} x={540} y={960}>
              <Room vt={vt} f={f} cap={C2} capX={lerp(560, 1300, run)} capFace={{ sweat: 1 }} capArms={{ L: 'note', R: 'rest' }} guestFace={{ brow: vt > S.gone + 1 ? 'angry' : 'neutral', smile: 0 }} />
              {run > 0.2 && run < 1 && <div style={{ position: 'absolute', left: lerp(500, 1000, run), top: 900, fontSize: 90, opacity: 1 - run }}>💨</div>}
              <div style={{ position: 'absolute', left: 0, right: 0, top: 260, display: 'flex', justifyContent: 'center', opacity: p(vt, S.gone + 0.4, 0.2) }}>
                <div style={{ padding: '18px 44px', borderRadius: 34, background: 'rgba(10,10,10,.75)', border: `6px solid ${AMBER}`, fontFamily: font, fontWeight: 900, fontSize: 96, color: '#fff', direction: 'rtl' }}>⏱️ {clock} دقيقة</div>
              </div>
            </Cam>
          );
        })()}

        {/* 4 · captain #3 — the trained one */}
        {seg(S.c3card, S.c3) && <TypeCard vt={vt} a={S.c3card} n={3} label="المتدرّب" emoji="✅" color="#0d5c3a" look={C3} f={f} />}
        {seg(S.c3, S.happy) && (
          <Cam vt={vt} a={S.c3} b={S.happy} s0={1.4} s1={1.6} x={820} y={860}>
            <Room vt={vt} f={f} cap={C3} capWho="c3" capArms={{ L: 'note', R: 'talk2' }} capFace={{ smile: 0.8, brow: 'up' }} dish="full" />
          </Cam>
        )}
        {seg(S.c3, S.happy) && (
          <>
            <Chip vt={vt} at={12.28} text="🍗 فراخ مشوية" x={90} y={330} />
            <Chip vt={vt} at={13.24} text="🧀 صوص جبنة" x={240} y={470} />
            <Chip vt={vt} at={14.24} text="🚫 مكسرات" bad x={110} y={610} />
          </>
        )}
        {seg(S.happy, S.diff) && (
          <Cam vt={vt} a={S.happy} b={S.diff} s0={2.0} s1={2.1} x={230} y={900}>
            <Room vt={vt} f={f} guestFace={{ brow: 'up', smile: 1 }} guestArms={{ L: 'thumb', R: 'rest' }} dish="full" />
            <div style={{ position: 'absolute', left: 300, top: 640, fontSize: 90, transform: `scale(${p(vt, S.happy, 0.25, 'back')})` }}>😍</div>
          </Cam>
        )}

        {/* 5 · the difference */}
        {seg(S.diff, S.drill) && (
          <Cam vt={vt} a={S.diff} b={S.drill} s0={1.12} s1={1.2} x={540} y={900}>
            <Studio t={vt} warm />
            <Host vt={vt} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} brow="up" smile={0.5} />
            <div style={{ position: 'absolute', left: 0, right: 0, top: 330, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 130, color: AMBER, textShadow: '0 6px 0 rgba(0,0,0,.6)', transform: `scale(${lerp(2, 1, p(vt, S.diff, 0.25, 'out4'))})` }}>الفرق؟</div>
          </Cam>
        )}
        {seg(S.drill, S.ivra) && (
          <AbsoluteFill>
            <Studio t={vt} warm />
            <Drill vt={vt} />
            <div style={{ position: 'absolute', left: -170, top: 1290, transform: `translateX(${(1 - p(vt, S.drill + 0.2, 0.4, 'back')) * -400}px)` }}>
              <Toon look={C3} w={440} face={{ mouth: 0, blink: blinkAt(vt, 4), brow: 'up', smile: 1 }} L={POSES.rest} R={POSES.thumb} />
            </div>
          </AbsoluteFill>
        )}
        {seg(S.ivra, S.cta) && (
          <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, #13645f, #021614 75%)`, alignItems: 'center', justifyContent: 'center' }}>
            <Img src={staticFile('ivra-logo-white.png')} style={{ width: 640, transform: `scale(${lerp(2.4, 1, p(vt, S.ivra, 0.3, 'out4'))})` }} />
          </AbsoluteFill>
        )}

        {/* 6 · CTA: which captain do you have? */}
        {vt >= S.cta && (
          <AbsoluteFill>
            <Studio t={vt} warm />
            <div style={{ position: 'absolute', left: 0, right: 0, top: 200, textAlign: 'center', fontFamily: font, fontWeight: 900, fontSize: 92, color: '#fff', direction: 'rtl', textShadow: '0 6px 0 rgba(0,0,0,.55)', transform: `scale(${lerp(1.8, 1, p(vt, S.cta, 0.3, 'out4'))})` }}>عندك أنهي <span style={{ color: AMBER }}>كابتن</span>؟</div>
            <div style={{ position: 'absolute', left: 40, right: 40, top: 360, display: 'flex', justifyContent: 'center', gap: 24, direction: 'rtl' }}>
              {[['1', '😎', '#7a2a20'], ['2', '🏃', '#7a5410'], ['3', '✅', '#0d5c3a']].map(([n, e, c], i) => {
                const k = p(vt, S.cta + 0.25 + i * 0.15, 0.35, 'back');
                return (
                  <div key={n} style={{ width: 280, padding: '22px 0', borderRadius: 34, background: c, border: `6px solid ${OUTL}`, textAlign: 'center', fontFamily: font, color: '#fff', transform: `scale(${0.3 + 0.7 * k}) rotate(${(i - 1) * 3}deg)`, boxShadow: '10px 12px 0 rgba(0,0,0,.35)' }}>
                    <div style={{ fontSize: 110, fontWeight: 900, lineHeight: 1 }}>{n}</div>
                    <div style={{ fontSize: 70 }}>{e}</div>
                  </div>
                );
              })}
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 720, display: 'flex', justifyContent: 'center', opacity: p(vt, 22.2, 0.25) }}>
              <div style={{ padding: '14px 40px', borderRadius: 999, background: AMBER, border: `5px solid ${OUTL}`, fontFamily: font, fontWeight: 900, fontSize: 56, color: '#1a1206', direction: 'rtl', transform: `translateY(${Math.sin(vt * 6) * 6}px)` }}>اكتب الرقم في الكومنت 👇</div>
            </div>
            <Host vt={vt} f={f} x={140} y={900} w={800} keys={[{ at: -1, L: 'rest', R: 'wave' }]} wave brow="up" smile={1} />
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 90, textAlign: 'center', fontFamily: font, fontWeight: 800, fontSize: 40, color: CREAM, letterSpacing: 2, opacity: p(vt, END, 0.4) }}>ivra.web.app</div>
          </AbsoluteFill>
        )}
      </AbsoluteFill>

      {CUTS.filter((c) => !WHIPS.has(c)).map((c) => (
        <AbsoluteFill key={c} style={{ background: '#fff', opacity: Math.max(0, 1 - Math.abs(vt - c) / 0.05) * 0.2, pointerEvents: 'none' }} />
      ))}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,.45) 100%)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', top: 80, right: 40, opacity: vt < S.cta ? 1 : 0, zIndex: 50, padding: '8px 24px', borderRadius: 999, background: AMBER, color: '#1a1206', fontFamily: font, fontWeight: 900, fontSize: 34, border: `4px solid ${OUTL}`, direction: 'rtl' }}>خميس خفيف 😄</div>
      {vt < S.cta && !(vt >= S.c1card && vt < S.c1) && !(vt >= S.c2card && vt < S.c2) && !(vt >= S.c3card && vt < S.c3) && vt < S.drill && <Captions vt={vt} top={1500} />}
      {vt >= S.drill && vt < S.cta && <Captions vt={vt} top={1640} />}
      <Grain f={f} o={0.1} />

      <Sequence from={Math.round(V * THU_FPS)}><Audio src={staticFile('thu1/voice.mp3')} /></Sequence>
      <Audio src={staticFile('music.mp3')} trimBefore={84 * THU_FPS} volume={(fr) => { const tt = fr / THU_FPS - V; return 0.13 * Math.min(1, fr / 6) * (1 - Math.max(0, (tt - (END + 0.9)) / 0.7)); }} />
      {[
        ['hit.wav', -0.2, 0.45], ['pop.wav', S.guest, 0.35],
        ['boom.wav', S.c1card, 0.4], ['whoosh.wav', S.c1card - 0.1, 0.35], ['pop.wav', S.c1 + 0.05, 0.35], ['glitch.wav', S.meh, 0.25],
        ['boom.wav', S.c2card, 0.4], ['whoosh.wav', S.c2card - 0.1, 0.35], ['pop.wav', S.c2 + 0.05, 0.35], ['whoosh.wav', S.gone, 0.45], ['tick.wav', S.gone + 0.5, 0.35], ['tick.wav', S.gone + 1.0, 0.35], ['tick.wav', S.gone + 1.5, 0.35],
        ['boom.wav', S.c3card, 0.4], ['whoosh.wav', S.c3card - 0.1, 0.35], ['pop.wav', 12.28, 0.35], ['pop.wav', 13.24, 0.35], ['hit.wav', 14.24, 0.4], ['ding.wav', S.happy, 0.35],
        ['whoosh.wav', S.diff - 0.1, 0.35], ['whoosh.wav', S.drill, 0.3], ['ding.wav', 18.1, 0.35], ['shimmer.wav', S.ivra, 0.35], ['whoosh.wav', S.cta - 0.1, 0.35],
        ['pop.wav', S.cta + 0.25, 0.3], ['pop.wav', S.cta + 0.4, 0.3], ['pop.wav', S.cta + 0.55, 0.3],
      ].map(([n, t, v]) => (
        <Sequence key={`${n}${t}`} from={Math.max(0, Math.round(((t as number) + V) * THU_FPS))} durationInFrames={90}>
          <Audio src={staticFile(`sfx/${n}`)} volume={v as number} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
