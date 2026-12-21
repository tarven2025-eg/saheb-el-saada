import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from 'remotion';
import { win } from '../lib';
import { Cam, Label } from '../Fun';
import { Chip, Screen } from '../Sun1';
import { AMBER, Grain, OK, RED, RestoBg, Studio, Vig } from '../series/kit';
import { Big, Cap, Captions, Clip, EndCard, FPS, Flashes, Mgr, Question, Sound, Split, Sticker, V, timing } from './kit';
import RAW from '../data/tue1.json';

/* Tuesday #1 «قبل وبعد: الورق قصاد IVRA». Cold open: the captain says his sheet is wrong (Friday was his day off,
   not an absence) and the manager would have to redo the whole month. The month-end on paper (fingerprint printout,
   leave list, advances book, calculator) against the same month-end on IVRA: upload the file, names checked before
   saving, the captain sees his days, the sheet and slips ready. The fixed ending and a question.
   Script: video/series/tuesday-01-before-after.md */

const T = timing(RAW);
const { D, A, W, Q, END } = T;
export const TUE1_FPS = FPS;
export const TUE1_DURATION = T.DURATION;

/* the phone still with a real screen laid over its blank display (cover-fit: x 335–691, y 604–1181) */
const Phone: React.FC<{ dx: number }> = ({ dx }) => (
  <AbsoluteFill>
    <Img src={staticFile('tue1/phone.jpg')} style={{ position: 'absolute', left: dx, top: -8, width: 1080, height: 1936, objectFit: 'cover' }} />
    <div style={{ position: 'absolute', left: 337 + dx, top: 606, width: 352, height: 572, overflow: 'hidden', borderRadius: 26, background: '#f6f1e9' }}>
      <Img src={staticFile('sun1/me.png')} style={{ width: 352 }} />
    </div>
  </AbsoluteFill>
);

export const Tue1: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  const S = { s2: A(2) - 0.05, paper: A(3) - 0.05, split: A(4) - 0.05, up: A(5) - 0.05, rev: W(5, 7) - 0.1, me: A(7) - 0.05, pay: A(8) - 0.05, slip: W(8, 4) - 0.1, nine: A(9) - 0.05, end: A(10) - 0.05, q: Q };
  const CUTS = [S.s2, S.paper, S.split, S.up, S.rev, S.me, S.pay, S.slip, S.nine, S.end, S.q];

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1 · cold open: the captain, furious, his sheet says absent */}
      {seg(-V, S.s2) && (
        <Cam t={t} a={-V} b={S.s2} s0={1.6} s1={1.45} x={540} y={760} hit={W(1, 4) - 0.05}>
          <Studio t={t} />
          <Cap D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'pointIn' }, { at: W(1, 5), L: 'shrug', R: 'shrug' }]} brow="angry" smile={0} lookX={-0.2} />
        </Cam>
      )}
      {seg(-V, S.s2) && <Big t={t} at={-0.12} top={190} size={116} color={RED}>الكشف غلط! 😡</Big>}
      {seg(W(1, 7) - 0.05, S.s2) && <Sticker t={t} at={W(1, 7) - 0.05} text="أجازة ✅" x={110} y={420} color={OK} rot={-5} />}
      {seg(W(1, 10) - 0.05, S.s2) && <Sticker t={t} at={W(1, 10) - 0.05} text="مش غياب ❌" x={540} y={520} color={RED} rot={4} />}

      {/* 2 · the manager: redo the whole month? */}
      {seg(S.s2, S.paper) && (
        <Cam t={t} a={S.s2} b={S.paper} s0={1.05} s1={1.18} x={540} y={980}>
          <RestoBg t={t} mood={1} />
          <AbsoluteFill style={{ background: 'rgba(0,0,0,.25)' }} />
          <Mgr D={D} t={t} f={f} x={140} y={480} w={800} keys={[{ at: -1, L: 'shrug', R: 'shrug' }]} brow="concern" smile={0} sweat={0.8} lookX={0.2} />
        </Cam>
      )}
      {seg(W(2, 3) - 0.05, S.paper) && <Big t={t} at={W(2, 3) - 0.05} top={240} size={92} color={AMBER}>أعيد الشهر كله؟! 😩</Big>}

      {/* 3 · month-end on paper */}
      {seg(S.paper, S.split) && <Clip from={S.paper} src="mon1/desk.mp4" t={t} a={S.paper} b={S.split} s0={1.05} s1={1.2} rate={0.9} />}
      {seg(S.paper, S.split) && <AbsoluteFill style={{ background: 'linear-gradient(rgba(0,0,0,.65), rgba(0,0,0,.15) 55%, rgba(0,0,0,.5))' }} />}
      {seg(S.paper, S.split) && <Big t={t} at={S.paper + 0.05} top={200} size={96}>آخر الشهر <span style={{ color: RED }}>بالورق</span></Big>}
      {seg(S.paper, S.split) && <Sticker t={t} at={W(3, 4) - 0.05} text="📄 ورق البصمة" x={90} y={460} color={AMBER} rot={-5} size={60} />}
      {seg(S.paper, S.split) && <Sticker t={t} at={W(3, 6) - 0.05} text="📋 كشف الأجازات" x={470} y={620} color={AMBER} rot={4} size={60} />}
      {seg(S.paper, S.split) && <Sticker t={t} at={W(3, 8) - 0.05} text="📒 دفتر السلف" x={110} y={790} color={AMBER} rot={-3} size={60} />}
      {seg(S.paper, S.split) && <Sticker t={t} at={W(3, 10) - 0.05} text="🧮 الآلة الحاسبة" x={430} y={960} color={RED} rot={5} size={60} />}

      {/* 4 · the same month-end: before / after */}
      {seg(S.split, S.up) && (
        <Split t={t} at={S.split} lt="بالورق 😩" rt="على IVRA ✅"
          left={<Img src={staticFile('mon1/book.jpg')} style={{ position: 'absolute', left: -270, top: 0, width: 1080, height: 1920, objectFit: 'cover' }} />}
          right={<Phone dx={-243} />} />
      )}

      {/* 5 · upload the file as it is, IVRA does the counting */}
      {seg(S.up, S.me) && (
        <AbsoluteFill>
          <Studio t={t} />
          <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />
          {t < S.rev ? (
            <Screen t={t} src="sun1/upload.png" iw={1780} ih={593} fh={420} top={460} enter={S.up} keys={[{ at: 0, x: 890, y: 296, s: 1.3 }, { at: W(5, 1), x: 800, y: 310, s: 1.75 }]} boxes={[{ at: W(5, 1), until: 99, x: 385, y: 258, w: 820, h: 115 }]} />
          ) : (
            <Screen t={t} src="sun1/review.png" iw={1780} ih={1200} fh={1000} top={260} enter={S.rev} keys={[{ at: 0, x: 890, y: 600, s: 1 }, { at: W(6, 2) + 0.2, x: 1200, y: 300, s: 1.5 }]} boxes={[
              { at: W(5, 9), until: W(6, 2) - 0.05, x: 30, y: 300, w: 1720, h: 560, color: OK },
              { at: W(6, 2), until: W(6, 5), x: 1430, y: 50, w: 320, h: 130, color: AMBER },
              { at: W(6, 5), until: 99, x: 46, y: 50, w: 324, h: 104, color: OK },
            ]} />
          )}
          {seg(W(5, 12), S.rev + 99) && t < A(6) && <Label t={t} at={W(5, 12)} text="✅ لوحده" x={380} y={1330} />}
          {seg(W(6, 5), S.me) && <Label t={t} at={W(6, 5)} text="👀 راجع قبل الحفظ" x={300} y={1330} tone="gold" />}
        </AbsoluteFill>
      )}

      {/* 6 · the captain sees his own days */}
      {seg(S.me, S.pay) && (
        <AbsoluteFill>
          <RestoBg t={t} />
          <AbsoluteFill style={{ background: 'rgba(0,0,0,.3)' }} />
          <Screen t={t} src="sun1/me.png" iw={1098} ih={2300} fw={560} fh={1060} top={250} enter={S.me} keys={[{ at: 0, x: 549, y: 520, s: 1 }, { at: W(7, 3), x: 549, y: 900, s: 1.15 }]} boxes={[{ at: W(7, 3), until: 99, x: 40, y: 905, w: 1010, h: 140, color: OK }]} />
          <Cap D={D} t={t} f={f} x={560} y={1180} w={560} keys={[{ at: -1, L: 'rest', R: 'pointUp' }, { at: W(7, 8), L: 'rest', R: 'thumb' }]} smile={0.8} lookX={-0.6} />
          {seg(W(7, 8), S.pay) && <Label t={t} at={W(7, 8)} text="قبل القبض… مش بعده ✅" x={60} y={1380} tone="gold" />}
        </AbsoluteFill>
      )}

      {/* 7 · the sheet and the slips, ready */}
      {seg(S.pay, S.nine) && (
        <AbsoluteFill>
          <Studio t={t} />
          <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />
          {t < S.slip ? (
            <Screen t={t} src="mon1/pay_table.png" iw={1780} ih={1000} fh={1000} top={260} enter={S.pay} keys={[{ at: 0, x: 1120, y: 420, s: 1.35 }]} boxes={[{ at: W(8, 2), until: 99, x: 0, y: 285, w: 1780, h: 110, color: OK }]} />
          ) : (
            <Screen t={t} src="mon1/slip.png" iw={1820} ih={2280} fh={1100} top={230} enter={S.slip} keys={[{ at: 0, x: 910, y: 1200, s: 1 }]} boxes={[{ at: W(8, 6), until: 99, x: 25, y: 1592, w: 1770, h: 182, color: OK }]} />
          )}
          {seg(W(8, 6), S.nine) && <Label t={t} at={W(8, 6)} text="🖨️ جاهز للطباعة" x={330} y={1360} />}
        </AbsoluteFill>
      )}

      {/* 8 · the real difference */}
      {seg(S.nine, S.end) && (
        <Cam t={t} a={S.nine} b={S.end} s0={1.45} s1={1.6} x={540} y={760}>
          <Studio t={t} warm />
          <Mgr D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} brow="up" smile={0.5} lookX={0} />
        </Cam>
      )}
      {seg(S.nine, W(9, 5) - 0.05) && <Big t={t} at={S.nine + 0.05} top={250} size={84}>الفرق مش في الوقت بس…</Big>}
      {seg(W(9, 5) - 0.05, S.end) && <Big t={t} at={W(9, 5) - 0.05} top={250} size={104} color={AMBER}>محدش بيتظلم ⚖️</Big>}

      {seg(S.end, S.q) && <EndCard D={D} t={t} f={f} at={S.end} w0={W(10, 0)} w4={W(10, 4)} />}
      {t >= S.q && <Question D={D} t={t} f={f} at={S.q} q1="آخر الشهر عندك" q2="بياخد قد إيه؟" opts={['يوم ⏱️', '3 أيام 😮‍💨', 'أسبوع 😩']} />}

      <Flashes t={t} cuts={CUTS} />
      <Vig s={0.42} />
      <Chip text="قبل وبعد · الورق قصاد IVRA" o={seg(S.s2, S.up) ? win(t, S.s2 + 0.2, S.up, 0.3, 0.2) : 0} />
      {t < S.end && <Captions D={D} t={t} top={seg(S.up, S.me) || seg(S.pay, S.nine) ? 1560 : 1500} />}
      <Grain f={f} o={0.08} />

      <Sound voice="tue1/voice.mp3" musicFrom={S.split} end={END} sfx={[
        ['hit.wav', -0.1, 0.45], ['pop.wav', W(1, 7) - 0.05, 0.3], ['glitch.wav', W(1, 10) - 0.05, 0.35], ['whoosh.wav', S.s2 - 0.1, 0.3], ['boom.wav', W(2, 3) - 0.05, 0.3],
        ['papers.mp3', S.paper, 0.35], ['pop.wav', W(3, 4) - 0.05, 0.3], ['pop.wav', W(3, 6) - 0.05, 0.3], ['pop.wav', W(3, 8) - 0.05, 0.3], ['glitch.wav', W(3, 10) - 0.05, 0.3],
        ['whoosh.wav', S.split - 0.1, 0.4], ['shimmer.wav', S.split + 0.2, 0.35], ['whoosh.wav', S.up - 0.1, 0.3], ['pop.wav', W(5, 1), 0.3], ['whoosh.wav', S.rev - 0.1, 0.3], ['ding.wav', W(5, 12), 0.3],
        ['glitch.wav', W(6, 2), 0.3], ['pop.wav', W(6, 5), 0.3], ['whoosh.wav', S.me - 0.1, 0.3], ['pop.wav', W(7, 3), 0.3], ['ding.wav', W(7, 8), 0.3],
        ['whoosh.wav', S.pay - 0.1, 0.3], ['pop.wav', W(8, 2), 0.3], ['whoosh.wav', S.slip - 0.1, 0.3], ['ding.wav', W(8, 6), 0.3], ['shimmer.wav', S.nine, 0.3], ['hit.wav', W(9, 5) - 0.05, 0.35],
        ['riser.wav', S.end - 0.8, 0.25], ['hit.wav', S.end, 0.35], ['whoosh.wav', S.q - 0.1, 0.35], ['pop.wav', S.q + 0.3, 0.3], ['pop.wav', S.q + 0.45, 0.3], ['pop.wav', S.q + 0.6, 0.3],
      ]} />
    </AbsoluteFill>
  );
};
