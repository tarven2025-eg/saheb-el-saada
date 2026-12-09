import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { C, clamp, lerp, p, rnd, type Ease } from './lib';

export const font = "'Cairo', system-ui, sans-serif";

/* ---------- atmosphere ---------- */

export const Backdrop: React.FC<{ t: number; tint: string; tint2: string; energy?: number }> = ({ t, tint, tint2, energy = 1 }) => {
  const a = Math.sin(t * 0.25) * 8;
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(60% 70% at ${30 + a}% 30%, ${tint} 0%, transparent 70%),
                       radial-gradient(55% 60% at ${75 - a}% 80%, ${tint2} 0%, transparent 70%)`,
          opacity: 0.55 * energy,
          filter: 'blur(20px)',
        }}
      />
      {/* perspective floor grid */}
      <div
        style={{
          position: 'absolute', left: '-50%', right: '-50%', bottom: '-30%', height: '70%',
          transform: 'perspective(900px) rotateX(72deg)',
          backgroundImage:
            'linear-gradient(rgba(255,255,255,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.07) 1px, transparent 1px)',
          backgroundSize: '80px 80px',
          backgroundPosition: `0 ${(t * 40) % 80}px`,
          maskImage: 'linear-gradient(to top, black 10%, transparent 85%)',
          WebkitMaskImage: 'linear-gradient(to top, black 10%, transparent 85%)',
          opacity: 0.5 * energy,
        }}
      />
    </AbsoluteFill>
  );
};

export const Particles: React.FC<{ t: number; n?: number; color?: string; speed?: number; opacity?: number }> = ({
  t, n = 70, color = '#fff', speed = 1, opacity = 1,
}) => (
  <AbsoluteFill style={{ pointerEvents: 'none', opacity }}>
    {Array.from({ length: n }).map((_, i) => {
      const depth = 0.3 + rnd(i * 3) * 0.7;
      const x = rnd(i) * 1920 + Math.sin(t * 0.4 + i) * 20 * depth;
      const y = (((rnd(i * 7) * 1300 - t * 30 * speed * depth) % 1300) + 1300) % 1300 - 110;
      const s = 1.5 + depth * 3.5;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + rnd(i * 5)) + i));
      return (
        <div
          key={i}
          style={{
            position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%',
            background: color, opacity: tw * depth * 0.75,
            boxShadow: `0 0 ${s * 4}px ${color}`, filter: depth < 0.5 ? 'blur(1.5px)' : undefined,
          }}
        />
      );
    })}
  </AbsoluteFill>
);

export const Grain: React.FC<{ frame: number; amount?: number }> = ({ frame, amount = 0.07 }) => (
  <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'overlay', opacity: amount * 2.2 }}>
    <svg width="1920" height="1080">
      <filter id={`g${frame % 8}`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={frame % 8} />
      </filter>
      <rect width="1920" height="1080" filter={`url(#g${frame % 8})`} />
    </svg>
  </AbsoluteFill>
);

export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.85 }) => (
  <AbsoluteFill
    style={{ pointerEvents: 'none', background: `radial-gradient(75% 75% at 50% 50%, transparent 45%, rgba(0,0,0,${strength}) 100%)` }}
  />
);

export const LightSweep: React.FC<{ t: number; at: number; dur?: number; color?: string; angle?: number }> = ({
  t, at, dur = 1.4, color = 'rgba(255,255,255,.22)', angle = 20,
}) => {
  const k = clamp((t - at) / dur);
  if (k <= 0 || k >= 1) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden', mixBlendMode: 'screen' }}>
      <div
        style={{
          position: 'absolute', top: '-50%', height: '200%', width: 380, left: lerp(-600, 2300, k),
          transform: `rotate(${angle}deg)`,
          background: `linear-gradient(90deg, transparent, ${color}, transparent)`,
          filter: 'blur(30px)',
        }}
      />
    </AbsoluteFill>
  );
};

/* ---------- typography ---------- */

/** Kinetic headline: words rise out of blur one by one. */
export const Words: React.FC<{
  t: number; at: number; text: string; size?: number; color?: string; weight?: number;
  stagger?: number; style?: React.CSSProperties; ease?: Ease; glow?: string; dur?: number;
}> = ({ t, at, text, size = 96, color = C.ink, weight = 900, stagger = 0.09, style, ease = 'out4', glow, dur = 0.7 }) => {
  const words = text.split(' ');
  return (
    <div
      style={{
        direction: 'rtl', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: `0 ${size * 0.26}px`,
        fontFamily: font, fontSize: size, fontWeight: weight, color, lineHeight: 1.25, ...style,
      }}
    >
      {words.map((w, i) => {
        const k = p(t, at + i * stagger, dur, ease);
        return (
          <span
            key={i}
            style={{
              display: 'inline-block', opacity: k, transform: `translateY(${(1 - k) * size * 0.55}px) scale(${lerp(1.12, 1, k)})`,
              filter: `blur(${(1 - k) * 14}px)`, textShadow: glow ? `0 0 ${size * 0.4}px ${glow}` : undefined,
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
};

export const Label: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({ children, color = C.gold, style }) => (
  <div
    style={{
      fontFamily: font, fontWeight: 700, fontSize: 26, letterSpacing: 2, color, direction: 'rtl',
      padding: '8px 22px', borderRadius: 999, border: `1px solid ${color}55`, background: `${color}14`,
      backdropFilter: 'blur(10px)', display: 'inline-block', ...style,
    }}
  >
    {children}
  </div>
);

/* ---------- glass ---------- */

export const Glass: React.FC<{ style?: React.CSSProperties; children?: React.ReactNode; edge?: string }> = ({ style, children, edge = 'rgba(255,255,255,.18)' }) => (
  <div
    style={{
      position: 'absolute', borderRadius: 32, background: 'linear-gradient(145deg, rgba(255,255,255,.12), rgba(255,255,255,.03))',
      border: `1px solid ${edge}`, boxShadow: '0 40px 90px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.25)',
      backdropFilter: 'blur(22px)', fontFamily: font, direction: 'rtl', color: C.ink, overflow: 'hidden', ...style,
    }}
  >
    {children}
  </div>
);

/* ---------- devices ---------- */

const PHONE_W = 440;
const SCREEN_W = PHONE_W - 28;
const SCREEN_H = (SCREEN_W * 2202) / 1082;

/** Phone mockup with crossfading real screens and an optional scroll/zoom into the screen. */
export const Phone: React.FC<{
  t: number; screens: { src: string; at: number; scroll?: number }[];
  rx?: number; ry?: number; rz?: number; scale?: number; x?: number; y?: number; glow?: string;
}> = ({ t, screens, rx = 0, ry = 0, rz = 0, scale = 1, x = 0, y = 0, glow = 'rgba(47,191,113,.35)' }) => {
  const outerH = SCREEN_H + 28;
  return (
    <div
      style={{
        position: 'absolute', left: 960 - PHONE_W / 2 + x, top: 540 - outerH / 2 + y, width: PHONE_W, height: outerH,
        transform: `perspective(2200px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${scale})`,
        transformStyle: 'preserve-3d',
      }}
    >
      <div style={{ position: 'absolute', inset: -60, borderRadius: 120, background: glow, filter: 'blur(80px)', opacity: 0.8 }} />
      <div
        style={{
          position: 'absolute', inset: 0, borderRadius: 72, padding: 14,
          background: 'linear-gradient(150deg,#3a3d42,#0e0f11 40%,#1d1f22)',
          boxShadow: '0 60px 120px rgba(0,0,0,.7), inset 0 0 0 2px rgba(255,255,255,.08), inset 0 0 0 9px #050506',
        }}
      >
        <div style={{ position: 'relative', width: SCREEN_W, height: SCREEN_H, borderRadius: 58, overflow: 'hidden', background: '#fff' }}>
          {screens.map((s, i) => {
            const next = screens[i + 1];
            const o = Math.min(p(t, s.at, 0.45, 'inOut'), next ? 1 - p(t, next.at, 0.45, 'inOut') : 1);
            if (o <= 0) return null;
            const sc = s.scroll ?? 0;
            return (
              <Img
                key={i}
                src={staticFile(`shots/${s.src}.png`)}
                style={{
                  position: 'absolute', left: 0, top: 0, width: SCREEN_W, height: SCREEN_H, opacity: o,
                  transform: `translateY(${-sc * p(t, s.at + 0.4, 2.2, 'inOut')}px) scale(${lerp(1.04, 1, p(t, s.at, 0.8))})`,
                }}
              />
            );
          })}
          {/* dynamic island + glass reflection */}
          <div style={{ position: 'absolute', top: 14, left: '50%', width: 120, height: 34, marginLeft: -60, borderRadius: 20, background: '#000' }} />
          <div
            style={{
              position: 'absolute', inset: 0,
              background: `linear-gradient(${115 + ry * 2}deg, rgba(255,255,255,.0) 35%, rgba(255,255,255,.22) 48%, rgba(255,255,255,0) 60%)`,
              mixBlendMode: 'screen',
            }}
          />
        </div>
      </div>
    </div>
  );
};

/** Laptop mockup: screen lid + keyboard deck, real desktop screenshots. */
export const Laptop: React.FC<{
  t: number; screens: { src: string; at: number; zoom?: [number, number, number] }[];
  rx?: number; ry?: number; scale?: number; x?: number; y?: number; open?: number;
}> = ({ t, screens, rx = 8, ry = 0, scale = 1, x = 0, y = 0, open = 1 }) => {
  const W = 1240, H = W / 1.6 + 36;
  return (
    <div
      style={{
        position: 'absolute', left: 960 - W / 2 + x, top: 540 - H / 2 - 40 + y, width: W, height: H,
        transform: `perspective(2600px) rotateX(${rx}deg) rotateY(${ry}deg) scale(${scale})`, transformStyle: 'preserve-3d',
      }}
    >
      <div style={{ position: 'absolute', inset: -80, background: 'rgba(233,194,122,.18)', filter: 'blur(110px)' }} />
      {/* lid */}
      <div
        style={{
          position: 'absolute', inset: 0, borderRadius: '26px 26px 8px 8px', padding: 18,
          background: 'linear-gradient(180deg,#2b2e33,#121316)',
          boxShadow: '0 50px 120px rgba(0,0,0,.75), inset 0 0 0 2px rgba(255,255,255,.07)',
          transformOrigin: '50% 100%', transform: `rotateX(${(1 - open) * -88}deg)`,
        }}
      >
        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 8, overflow: 'hidden', background: '#f6f1ec' }}>
          {screens.map((s, i) => {
            const next = screens[i + 1];
            const o = Math.min(p(t, s.at, 0.35, 'inOut'), next ? 1 - p(t, next.at, 0.35, 'inOut') : 1);
            if (o <= 0) return null;
            const [zx, zy, zs] = s.zoom ?? [50, 30, 1];
            const k = p(t, s.at + 0.3, 2.4, 'inOut');
            return (
              <Img
                key={i}
                src={staticFile(`shots/${s.src}.png`)}
                style={{
                  position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: o,
                  transformOrigin: `${zx}% ${zy}%`, transform: `scale(${lerp(1, zs, k)})`,
                }}
              />
            );
          })}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(120deg, transparent 40%, rgba(255,255,255,.18) 50%, transparent 62%)' }} />
        </div>
      </div>
      {/* deck */}
      <div
        style={{
          position: 'absolute', left: -90, right: -90, top: H - 4, height: 34, borderRadius: '0 0 30px 30px',
          background: 'linear-gradient(180deg,#9a9ea6,#4a4d53 60%,#2a2c30)', boxShadow: '0 40px 60px rgba(0,0,0,.6)',
        }}
      >
        <div style={{ margin: '0 auto', width: 220, height: 10, borderRadius: '0 0 12px 12px', background: 'rgba(0,0,0,.35)' }} />
      </div>
    </div>
  );
};

export const Logo: React.FC<{ w?: number; style?: React.CSSProperties }> = ({ w = 520, style }) => (
  <Img src={staticFile('servio-logo-white.png')} style={{ width: w, height: (w * 318) / 900, ...style }} />
);
