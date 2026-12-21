import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { lerp, p } from '../lib';
import { font } from '../components';
import { Screen } from '../Sun1';
import { AMBER, RED } from '../series/kit';
import { FPS, Pic, V, timing, type Wd } from './kit';
import RAW from '../data/st2.json';

/* Story ad #2: the true story of Danny Meyer's «Hospitality Included» (2015 → 2020), told like a short
   documentary: a paradox hook to camera, black beats, place and date, rise, fall, the name reveal, our lesson,
   then IVRA's real «فلوسي» screens and the fixed ending. Stills by Higgsfield with slow Ken Burns moves, one
   narrator (ElevenLabs, emotion tags), word captions with the current word in yellow. The owner is never shown
   with a real face. Script and sources: video/series/story-02-danny-meyer.md */

const T = timing(RAW);
const { D, A, W } = T;
const END = D.end + 1.2;
export const ST2_FPS = FPS;
export const ST2_DURATION = Math.ceil((V + END) * FPS);
const Y = '#ffd60a';

const Caps: React.FC<{ t: number; top: number }> = ({ t, top }) => {
  const line = D.lines.find((l) => t >= l.start - 0.05 && t < l.start + l.dur + 0.15);
  if (!line) return null;
  const ws = line.words.map((w) => ({ ...w, start: w.start + line.start, end: w.end + line.start }));
  const chunks: Wd[][] = [];
  let cur: Wd[] = [];
  ws.forEach((w, i) => { cur.push(w); if (/[….،؟!:]$/.test(w.text) || cur.length >= 3 || !ws[i + 1]) { chunks.push(cur); cur = []; } });
  const c = chunks.find((ch, i) => t >= ch[0].start - 0.05 && (i === chunks.length - 1 || t < chunks[i + 1][0].start - 0.05));
  if (!c) return null;
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 18px', direction: 'rtl', zIndex: 45 }}>
      {c.map((w, i) => {
        const on = t >= w.start - 0.03;
        const now = on && t < w.end + 0.06;
        const k = p(t, w.start - 0.03, 0.16, 'back');
        return <span key={i} style={{ fontFamily: font, fontWeight: 900, fontSize: 76, lineHeight: 1.25, color: now ? Y : '#fff', opacity: on ? 1 : 0, display: 'inline-block', transform: `scale(${on ? 0.8 + 0.2 * k : 0.8})`, textShadow: '0 0 18px rgba(0,0,0,.9), 0 5px 0 rgba(0,0,0,.8)', WebkitTextStroke: '2px rgba(0,0,0,.55)' }}>{w.text.replace(/[…،.]+$/, '')}</span>;
      })}
    </div>
  );
};

/* a typed place/date label */
const Typed: React.FC<{ t: number; at: number; text: string; top: number; size?: number; ltr?: boolean }> = ({ t, at, text, top, size = 58, ltr }) => {
  if (t < at) return null;
  const n = Math.min(text.length, Math.floor((t - at) / 0.045));
  return <div style={{ position: 'absolute', left: 0, right: 0, top, textAlign: 'center', zIndex: 40, fontFamily: 'monospace, ' + font, fontWeight: 800, fontSize: size, color: '#fff', letterSpacing: 2, direction: ltr ? 'ltr' : 'rtl', textShadow: '0 0 20px rgba(0,0,0,.9)' }}>{text.slice(0, n)}<span style={{ opacity: Math.sin(t * 12) > 0 ? 1 : 0 }}>|</span></div>;
};

const Title: React.FC<{ t: number; at: number; top: number; size?: number; color?: string; children: React.ReactNode }> = ({ t, at, top, size = 92, color = '#fff', children }) => (
  t < at ? null : <div style={{ position: 'absolute', left: 40, right: 40, top, textAlign: 'center', zIndex: 41, fontFamily: font, fontWeight: 900, fontSize: size, lineHeight: 1.2, color, direction: 'rtl', textShadow: '0 0 30px rgba(0,0,0,.9), 0 6px 0 rgba(0,0,0,.7)', opacity: p(t, at, 0.25), transform: `scale(${lerp(1.25, 1, p(t, at, 0.5, 'out4'))})`, letterSpacing: size > 100 ? 2 : 0 }}>{children}</div>
);

const Shade: React.FC<{ k?: number }> = ({ k = 0.55 }) => <AbsoluteFill style={{ background: `linear-gradient(rgba(0,0,0,${k * 0.7}), rgba(0,0,0,0) 30%, rgba(0,0,0,0) 55%, rgba(0,0,0,${k + 0.2}))` }} />;

export const Story2: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  const blk1 = A(1) + D.lines[0].dur + 0.05;
  const blk2 = A(7) + D.lines[6].dur + 0.1;
  const S = {
    ny: A(2) - 0.05, room: A(3) - 0.05, tip: W(3, 7) - 0.05, cook: A(4) - 0.05, env: W(4, 10) - 0.05,
    team: A(5) - 0.05, cross: W(5, 3) - 0.05, scale: W(5, 8) - 0.05, news: A(6) - 0.05,
    apron: A(7) - 0.05, door: W(7, 8) - 0.05, empty: W(7, 11) - 0.05,
    bar: A(8) - 0.05, cart: A(9) - 0.05, lesson: A(10) - 0.05, app: A(11) - 0.05, det: W(11, 10) - 0.05, end: W(11, 15) - 0.1,
  };
  const pic = (a: number, b: number, src: string, o: Partial<React.ComponentProps<typeof Pic>> = {}) => seg(a - 0.01, b) && <Pic t={t} a={a} b={b} src={`st2/${src}.jpg`} {...o} />;
  const black = seg(blk1, S.ny) || seg(blk2, S.bar);

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* hook: the owner in shadow, a paradox to camera */}
      {pic(-V, blk1, 's1', { s0: 1.28, s1: 1.05, y1: 0 })}
      {seg(-V, blk1) && <Shade k={0.6} />}
      {seg(-V, blk1) && <Title t={t} at={W(1, 2) - 0.05} top={300} size={84}>عدل في المرتبات… ⚖️</Title>}
      {seg(W(1, 7) - 0.05, blk1) && <Title t={t} at={W(1, 7) - 0.05} top={430} size={96} color={RED}>فخسر أحسن ناسه؟</Title>}

      {/* rise */}
      {pic(S.ny, S.room, 's2', { s0: 1.05, s1: 1.2, y1: -60 })}
      {seg(S.ny, S.room) && <Typed t={t} at={S.ny + 0.1} text="نيويورك · أكتوبر 2015" top={330} />}
      {pic(S.room, S.tip, 's3', { s0: 1.15, s1: 1.04, x0: 40, x1: -40 })}
      {pic(S.tip, S.cook, 's4', { s0: 1.05, s1: 1.25, y1: 30 })}
      {seg(S.tip, S.cook) && <Title t={t} at={W(3, 10) - 0.05} top={300} size={80} color={Y}>💵 بقشيش يقلب الشهر</Title>}
      {pic(S.cook, S.env, 's5', { s0: 1.2, s1: 1.05, y1: 0 })}
      {pic(S.env, S.team, 's6', { s0: 1.05, s1: 1.22 })}
      {seg(S.env, S.team) && <Title t={t} at={W(4, 10) - 0.02} top={300} size={88} color={RED}>مرتب ثابت.</Title>}

      {/* the decision */}
      {pic(S.team, S.cross, 's7', { s0: 1.05, s1: 1.18, y1: -20 })}
      {pic(S.cross, S.scale, 's15', { s0: 1.25, s1: 1.1, hit: S.cross + 0.05, y1: 0 })}
      {seg(S.cross, S.scale) && <Title t={t} at={S.cross + 0.1} top={300} size={110} color={RED}>❌ مفيش بقشيش</Title>}
      {pic(S.scale, S.news, 's14', { s0: 1.05, s1: 1.2 })}
      {seg(S.scale, S.news) && <Title t={t} at={S.scale + 0.1} top={300} size={90} color={Y}>الكل ياخد مرتب</Title>}
      {pic(S.news, S.apron, 's8', { s0: 1.25, s1: 1.05, y1: 0 })}
      {seg(S.news, S.apron) && <Title t={t} at={W(6, 5) - 0.05} top={300} size={110} color={Y}>«ده العدل»</Title>}

      {/* the fall */}
      {pic(S.apron, S.door, 's9', { s0: 1.05, s1: 1.2 })}
      {pic(S.door, S.empty, 's10', { s0: 1.2, s1: 1.06, y1: 0 })}
      {pic(S.empty, blk2, 's11', { s0: 1.04, s1: 1.16, hit: W(7, 12) })}
      {seg(W(7, 12) - 0.1, blk2) && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 260, textAlign: 'center', zIndex: 41, fontFamily: font, direction: 'rtl', transform: `scale(${0.4 + 0.6 * p(t, W(7, 12) - 0.1, 0.35, 'back')})` }}>
          <div style={{ fontSize: 56, fontWeight: 900, color: '#fff', textShadow: '0 0 20px #000' }}>لحد</div>
          <div style={{ fontSize: 200, fontWeight: 900, color: RED, lineHeight: 1, textShadow: '0 8px 0 rgba(0,0,0,.7)' }}>{Math.round(40 * p(t, W(7, 12) - 0.1, 0.7, 'out'))}%</div>
          <div style={{ fontSize: 54, fontWeight: 900, color: '#fff', textShadow: '0 0 20px #000' }}>من قدامى الصالة مشيوا</div>
        </div>
      )}

      {/* years of trying, then the reversal */}
      {pic(S.bar, S.cart, 's12', { s0: 1.22, s1: 1.04, y1: 0 })}
      {seg(S.bar, S.cart) && <Typed t={t} at={W(8, 5) - 0.1} text="2015 → 2020" top={330} size={70} ltr />}
      {seg(S.bar, S.cart) && <Title t={t} at={W(8, 6) - 0.05} top={440} size={80} color={RED}>رجّع البقشيش ↩</Title>}

      {/* the name reveal */}
      {pic(S.cart, S.lesson, 's13', { s0: 1.05, s1: 1.2 })}
      {seg(S.cart, S.lesson) && <Shade k={0.7} />}
      {seg(S.cart, S.lesson) && <Title t={t} at={W(9, 3) - 0.05} top={300} size={124}>Danny Meyer</Title>}
      {seg(S.cart, S.lesson) && <Title t={t} at={W(9, 5) - 0.05} top={460} size={70} color={Y}>مؤسس Shake Shack 🍔</Title>}

      {/* our lesson */}
      {seg(S.lesson, S.app) && <AbsoluteFill style={{ filter: 'blur(6px) brightness(.35)' }}><Pic t={t} a={S.lesson} b={S.app} src="st2/s6.jpg" s0={1.1} s1={1.2} /></AbsoluteFill>}
      {seg(S.lesson, S.app) && <Title t={t} at={W(10, 1) - 0.05} top={420} size={66}>الموظف مش بيحكم على نيتك</Title>}
      {seg(S.lesson, S.app) && <Title t={t} at={W(10, 6) - 0.05} top={600} size={84} color={Y}>بيحكم على اللي<br />بيوصل في إيده 💵</Title>}

      {/* the fix: IVRA's real «فلوسي» screens */}
      {seg(S.app, S.end) && (
        <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 35%, #12302c, #050a0a 70%)' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 120, display: 'flex', justifyContent: 'center', opacity: p(t, S.app, 0.3) }}><Img src={staticFile('ivra-logo-white.png')} style={{ height: 110 }} /></div>
          {t < S.det
            ? <Screen t={t} src="mon1/cap_hero.png" iw={1120} ih={1180} fw={760} fh={800} top={300} enter={S.app} keys={[{ at: 0, x: 560, y: 590, s: 1 }]} boxes={[{ at: W(11, 7), until: 99, x: 30, y: 60, w: 1060, h: 250, color: AMBER }]} />
            : <Screen t={t} src="mon1/cap_details.png" iw={1098} ih={867} fw={760} fh={700} top={330} enter={S.det} keys={[{ at: 0, x: 549, y: 520, s: 1.1 }]} boxes={[{ at: W(11, 11), until: 99, x: 30, y: 455, w: 1040, h: 165, color: RED }]} />}
        </AbsoluteFill>
      )}

      {/* the fixed ending */}
      {t >= S.end && (
        <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 40%, #12302c, #050a0a 70%)' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 420, display: 'flex', justifyContent: 'center', transform: `scale(${p(t, S.end, 0.4, 'back')})` }}><Img src={staticFile('ivra-logo-white.png')} style={{ height: 170 }} /></div>
          <Title t={t} at={W(11, 15) - 0.05} top={680} size={108}>جرّب <span style={{ color: AMBER }}>14 يوم</span> ببلاش</Title>
          {t >= W(11, 19) - 0.1 && <div style={{ position: 'absolute', left: 0, right: 0, top: 880, display: 'flex', justifyContent: 'center' }}><div style={{ padding: '16px 48px', borderRadius: 999, background: AMBER, fontFamily: font, fontWeight: 900, fontSize: 72, color: '#1a1206', transform: `scale(${0.6 + 0.4 * p(t, W(11, 19) - 0.1, 0.35, 'back')})` }}>ivra.web.app</div></div>}
        </AbsoluteFill>
      )}

      {black && <AbsoluteFill style={{ background: '#000', zIndex: 60 }} />}
      <AbsoluteFill style={{ boxShadow: 'inset 0 0 260px rgba(0,0,0,.75)', pointerEvents: 'none', zIndex: 44 }} />
      {seg(-V, S.lesson) && !black && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 70, textAlign: 'center', zIndex: 46, fontFamily: font, fontSize: 26, color: 'rgba(255,255,255,.6)', direction: 'rtl' }}>قصة حقيقية · Fortune 2015 · Restaurant Dive 2020 · الصور تمثيلية</div>}
      {!black && t < S.end && <Caps t={t} top={1330} />}

      <Sequence from={Math.round(V * FPS)}><Audio src={staticFile('st2/voice.mp3')} /></Sequence>
      <Audio src={staticFile('st2/drone.mp3')} volume={(fr) => { const tt = fr / FPS - V; return 0.9 * (tt > blk1 && tt < S.ny ? 0.4 : 1) * (1 - Math.max(0, (tt - (END - 1)) / 1)); }} />
      {([['boom.wav', -0.1, 0.5], ['whoosh.wav', S.ny, 0.35], ['ding.wav', S.tip, 0.25], ['hit.wav', S.cross, 0.5], ['papers.mp3', S.news, 0.4], ['boom.wav', W(7, 12) - 0.1, 0.45], ['riser.wav', S.cart - 1.2, 0.3], ['hit.wav', W(9, 3) - 0.05, 0.45], ['shimmer.wav', S.app, 0.35], ['pop.wav', S.end, 0.4]] as [string, number, number][]).map(([n, at, v], i) => (
        <Sequence key={i} from={Math.max(0, Math.round((at + V) * FPS))} durationInFrames={90}><Audio src={staticFile(`sfx/${n}`)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
