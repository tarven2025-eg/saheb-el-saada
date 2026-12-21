import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { win } from '../lib';
import { Cam, Label } from '../Fun';
import { Chip, Screen } from '../Sun1';
import { AMBER, Grain, OK, RED, Studio, Vig } from '../series/kit';
import { Big, Cap, Captions, EndCard, FPS, Flashes, Mgr, Pic, Question, Sound, Sticker, V, timing } from './kit';
import RAW from '../data/thu2.json';

/* Thursday #2 (light) «الأعذار». The captain bursts in at 9:47 with today's excuse; the manager recites the
   earlier ones. IVRA already counted every late day to the minute; the fingerprint believes the clock only, and a
   real reason gets a permission request in advance. The fixed ending and a comment question.
   Script: video/series/thursday-02-excuses.md */

const T = timing(RAW);
const { D, A, W, Q, END } = T;
export const THU2_FPS = FPS;
export const THU2_DURATION = T.DURATION;

export const Thu2: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  const S = { s2: A(2) - 0.05, s3: A(3) - 0.05, s4: A(4) - 0.05, s5: A(5) - 0.05, sheet: A(6) - 0.05, s7: A(7) - 0.05, s8: A(8) - 0.05, end: A(9) - 0.05, q: Q };
  const CUTS = [S.s2, S.s3, S.s4, S.s5, S.sheet, S.s7, S.s8, S.end, S.q];
  const capShot = (a: number, b: number, brow: 'up' | 'concern', arms: string, sweat = 0) => seg(a, b) && (
    <Cam t={t} a={a} b={b} s0={1.55} s1={1.72} x={540} y={760}>
      <Studio t={t} />
      <Cap D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: arms, R: arms }]} brow={brow} smile={0.3} lookX={-0.2} sweat={sweat} />
    </Cam>
  );

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1 · cold open: 9:47 and the excuse */}
      {seg(-V, S.s2) && <Pic t={t} a={-V} b={S.s2} src="thu2/hook.jpg" s0={1.28} s1={1.08} y0={-50} y1={20} hit={-0.05} />}
      {seg(-V, S.s2) && <AbsoluteFill style={{ background: 'linear-gradient(rgba(0,0,0,.6), rgba(0,0,0,0) 42%)' }} />}
      {seg(-V, S.s2) && <Big t={t} at={-0.12} top={180} size={150} color={RED}>9:47 ⏰</Big>}
      {seg(W(1, 3) - 0.05, S.s2) && <Sticker t={t} at={W(1, 3) - 0.05} text="🚗 العربية عطلت" x={140} y={1150} color={AMBER} rot={-5} />}

      {/* 2 · the manager knows them all */}
      {seg(S.s2, S.s3) && (
        <Cam t={t} a={S.s2} b={S.s3} s0={1.4} s1={1.5} x={540} y={820}>
          <Studio t={t} />
          <Mgr D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'rest' }]} brow="concern" smile={0.15} lookX={0.3} />
        </Cam>
      )}
      {seg(S.s2, S.s3) && <Sticker t={t} at={S.s2 + 0.05} text="🚗 العربية" x={90} y={250} color={AMBER} rot={-5} size={58} />}
      {seg(W(2, 1) - 0.05, S.s3) && <Sticker t={t} at={W(2, 1) - 0.05} text="🚇 المترو" x={560} y={330} color={AMBER} rot={5} size={58} />}
      {seg(W(2, 6) - 0.05, S.s3) && <Sticker t={t} at={W(2, 6) - 0.05} text="👧 أختك" x={250} y={460} color={AMBER} rot={-3} size={58} />}

      {/* 3 · today, for real */}
      {capShot(S.s3, S.s4, 'up', 'shrug')}
      {seg(S.s3, S.s4) && <Big t={t} at={S.s3 + 0.05} top={240} size={96} color={AMBER}>النهارده بجد والله! 🙏</Big>}

      {/* 4 · how many this month? */}
      {seg(S.s4, S.s5) && (
        <Cam t={t} a={S.s4} b={S.s5} s0={1.5} s1={1.65} x={540} y={760}>
          <Studio t={t} />
          <Mgr D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'pointIn' }]} brow="up" smile={0.3} lookX={0} />
        </Cam>
      )}
      {seg(W(4, 2) - 0.05, S.s5) && <Big t={t} at={W(4, 2) - 0.05} top={250} size={96}>كام عذر الشهر ده؟ 🤔</Big>}

      {/* 5 · not that many… */}
      {capShot(S.s5, S.sheet, 'concern', 'shrug', 0.9)}
      {seg(S.s5, S.sheet) && <Big t={t} at={S.s5 + 0.05} top={250} size={96} color={AMBER}>مش كتير يعني… 😅</Big>}

      {/* 6 · real screen: every late day, to the minute */}
      {seg(S.sheet, S.s7) && (
        <AbsoluteFill>
          <Studio t={t} />
          <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />
          <Screen t={t} src="sun1/sheet.png" iw={1784} ih={1660} fh={1000} top={250} enter={S.sheet} keys={[{ at: 0, x: 892, y: 830, s: 1 }, { at: W(6, 3), x: 900, y: 760, s: 1.45 }]} boxes={[{ at: W(6, 3), until: 99, x: 470, y: 372, w: 140, h: 790, color: RED }]} />
          {seg(W(6, 5), S.s7) && <Label t={t} at={W(6, 5)} text="⏱️ مكتوب بالدقيقة" x={280} y={1330} tone="gold" />}
        </AbsoluteFill>
      )}

      {/* 7 · the fingerprint doesn't believe excuses? */}
      {capShot(S.s7, S.s8, 'up', 'shrug')}
      {seg(W(7, 1) - 0.05, S.s8) && <Big t={t} at={W(7, 1) - 0.05} top={240} size={88} color={AMBER}>البصمة مش بتصدّق<br />الأعذار؟! 😳</Big>}

      {/* 8 · only the clock; a real reason gets a permission in advance */}
      {seg(S.s8, S.end) && (
        <Cam t={t} a={S.s8} b={S.end} s0={1.45} s1={1.6} x={540} y={760}>
          <Studio t={t} warm />
          <Mgr D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} brow="up" smile={0.6} lookX={0} />
        </Cam>
      )}
      {seg(S.s8, S.end) && <Big t={t} at={S.s8 + 0.05} top={240} size={88}>بتصدّق <span style={{ color: AMBER }}>الساعة</span> بس ⏰</Big>}
      {seg(W(8, 8) - 0.05, S.end) && <Label t={t} at={W(8, 8) - 0.05} text="📝 ظرف بجد؟ إذن قبلها" x={150} y={520} tone="ok" />}

      {seg(S.end, S.q) && <EndCard D={D} t={t} f={f} at={S.end} w0={W(9, 0)} w4={W(9, 4)} />}
      {t >= S.q && <Question D={D} t={t} f={f} at={S.q} q1="إيه أغرب عذر تأخير" q2="سمعته؟ 😂" opts={[]} />}

      <Flashes t={t} cuts={CUTS} />
      <Vig s={0.42} />
      <Chip text="خميس خفيف 😂 الأعذار" o={seg(S.s2, S.sheet) ? win(t, S.s2 + 0.2, S.sheet, 0.3, 0.2) : 0} />
      {t < S.end && <Captions D={D} t={t} top={seg(S.sheet, S.s7) ? 1560 : 1500} />}
      <Grain f={f} o={0.08} />

      <Sound voice="thu2/voice.mp3" musicFrom={S.s2} end={END} vol={0.12} sfx={[
        ['tick.wav', -0.1, 0.5], ['hit.wav', -0.05, 0.4], ['pop.wav', W(1, 3) - 0.05, 0.3], ['whoosh.wav', S.s2 - 0.1, 0.3], ['pop.wav', S.s2 + 0.05, 0.3], ['pop.wav', W(2, 1) - 0.05, 0.3], ['pop.wav', W(2, 6) - 0.05, 0.3],
        ['whoosh.wav', S.s3 - 0.1, 0.3], ['boom.wav', S.s3 + 0.05, 0.25], ['whoosh.wav', S.s4 - 0.1, 0.3], ['hit.wav', W(4, 2) - 0.05, 0.3], ['glitch.wav', S.s5 + 0.05, 0.3],
        ['whoosh.wav', S.sheet - 0.1, 0.35], ['pop.wav', W(6, 3), 0.3], ['ding.wav', W(6, 5), 0.3], ['whoosh.wav', S.s7 - 0.1, 0.3], ['boom.wav', W(7, 1) - 0.05, 0.25],
        ['shimmer.wav', S.s8, 0.3], ['ding.wav', W(8, 8) - 0.05, 0.3],
        ['riser.wav', S.end - 0.8, 0.25], ['hit.wav', S.end, 0.35], ['whoosh.wav', S.q - 0.1, 0.35], ['pop.wav', S.q + 0.3, 0.3],
      ]} />
    </AbsoluteFill>
  );
};
