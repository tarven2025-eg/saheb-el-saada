import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { win } from '../lib';
import { Cam, Label } from '../Fun';
import { Chip, Screen } from '../Sun1';
import { AMBER, Grain, OK, RED, RestoBg, Studio, Vig } from '../series/kit';
import { Big, Cap, Captions, EndCard, FPS, Flashes, Mgr, Pic, Question, Sound, Sticker, TipCard, V, timing } from './kit';
import RAW from '../data/sat2.json';

/* Saturday #2 «الخصم اللي محدش يعرف سببه» — a real-life problem. Cold open on the captain's face: a day taken from
   his pay and nobody knows who or why. The slip says «يوم» only. The cost: he starts looking for another place.
   Then the real IVRA penalties screen (pick the employee, the days, a required reason), the notification on his
   phone and the «من:» line in his pay, the manager can edit or remove it, a tip, the fixed ending and a question.
   Script: video/series/saturday-02-penalty.md */

const T = timing(RAW);
const { D, A, W, Q, END } = T;
export const SAT2_FPS = FPS;
export const SAT2_DURATION = T.DURATION;

export const Sat2: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  const S = { s2: A(2) - 0.05, s3: A(3) - 0.05, slip: A(4) - 0.05, s5: A(5) - 0.05, exit: W(5, 6) - 0.1, turn: A(6) - 0.05, form: A(7) - 0.05, me: A(8) - 0.05, pay: W(8, 5) - 0.1, edit: A(9) - 0.05, tip: A(10) - 0.05, end: A(11) - 0.05, q: Q };
  const CUTS = [S.s2, S.s3, S.slip, S.s5, S.exit, S.turn, S.form, S.me, S.pay, S.edit, S.tip, S.end, S.q];

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1 · cold open: the captain and the slip (no music) */}
      {seg(-V, S.s2) && <Pic t={t} a={-V} b={S.s2} src="sat2/hook.jpg" s0={1.22} s1={1.05} y0={-60} y1={40} hit={W(1, 2) - 0.05} />}
      {seg(-V, S.s2) && <AbsoluteFill style={{ background: 'linear-gradient(rgba(0,0,0,.6), rgba(0,0,0,0) 45%)' }} />}
      {seg(-V, S.s2) && <Big t={t} at={-0.12} top={200} size={110}>اتخصم يوم 😡</Big>}
      {seg(W(1, 6) - 0.05, S.s2) && <Big t={t} at={W(1, 6) - 0.05} top={360} size={96} color={RED}>ومحدش عارف مين!</Big>}

      {/* 2 · the manager has no answer either */}
      {seg(S.s2, S.s3) && (
        <Cam t={t} a={S.s2} b={S.s3} s0={1.05} s1={1.15} x={540} y={980}>
          <RestoBg t={t} mood={1} />
          <AbsoluteFill style={{ background: 'rgba(0,0,0,.25)' }} />
          <Mgr D={D} t={t} f={f} x={140} y={480} w={800} keys={[{ at: -1, L: 'shrug', R: 'shrug' }]} brow="concern" smile={0} sweat={0.6} lookX={0.3} />
        </Cam>
      )}
      {seg(W(2, 3) - 0.05, S.s3) && <Sticker t={t} at={W(2, 3) - 0.05} text="السوبر فايزر؟ 🤷" x={80} y={300} color={AMBER} />}
      {seg(W(2, 6) - 0.05, S.s3) && <Sticker t={t} at={W(2, 6) - 0.05} text="الكنترول؟ 🤷" x={470} y={470} color={AMBER} rot={4} />}

      {/* 3 · the captain: I wasn't absent */}
      {seg(S.s3, S.slip) && (
        <Cam t={t} a={S.s3} b={S.slip} s0={1.5} s1={1.7} x={540} y={760}>
          <Studio t={t} />
          <Cap D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'pointIn' }]} brow="angry" smile={0} lookX={-0.2} />
        </Cam>
      )}
      {seg(W(3, 4) - 0.05, S.slip) && <Big t={t} at={W(3, 4) - 0.05} top={260} size={96} color={AMBER}>«ماغبتش ولا يوم!»</Big>}

      {/* 4 · the slip: «يوم» and nothing else */}
      {seg(S.slip, S.s5) && <Pic t={t} a={S.slip} b={S.s5} src="sat2/slip.jpg" s0={1.1} s1={1.35} y0={60} y1={-20} />}
      {seg(S.slip, S.s5) && <Sticker t={t} at={W(4, 3) - 0.05} text="«يوم» وبس" x={330} y={560} color={AMBER} rot={-6} size={84} />}
      {seg(S.slip, S.s5) && <Sticker t={t} at={W(4, 6) - 0.05} text="❌ مين؟" x={110} y={1080} color={RED} rot={3} />}
      {seg(S.slip, S.s5) && <Sticker t={t} at={W(4, 8) - 0.05} text="❌ ليه؟" x={600} y={1200} color={RED} rot={-3} />}

      {/* 5 · the cost: the good one leaves */}
      {seg(S.s5, S.exit) && (
        <Cam t={t} a={S.s5} b={S.exit} s0={1.45} s1={1.6} x={540} y={760}>
          <Studio t={t} />
          <Cap D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'shrug', R: 'shrug' }]} brow="concern" smile={0} lookX={0.2} />
        </Cam>
      )}
      {seg(W(5, 2) - 0.05, S.exit) && <Label t={t} at={W(5, 2) - 0.05} text="❌ يوم من مرتبه… من غير سبب" x={110} y={300} tone="gold" />}
      {seg(S.exit, S.turn) && <Pic t={t} a={S.exit} b={S.turn} src="sun1/exit.jpg" s0={1.05} s1={1.2} />}
      {seg(S.exit, S.turn) && <AbsoluteFill style={{ background: 'linear-gradient(rgba(0,0,0,.55), rgba(0,0,0,0) 45%)' }} />}
      {seg(S.exit, S.turn) && <Big t={t} at={S.exit + 0.05} top={230} size={92} color={RED}>والكويس… بيمشي 🚪</Big>}

      {/* 6 · the turn */}
      {seg(S.turn, S.form) && (
        <Cam t={t} a={S.turn} b={S.form} s0={1.45} s1={1.6} x={540} y={760}>
          <Studio t={t} warm />
          <Mgr D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} brow="up" smile={0.4} lookX={0} />
        </Cam>
      )}
      {seg(W(6, 3) - 0.05, S.form) && <Big t={t} at={W(6, 3) - 0.05} top={250} size={88} color={AMBER}>مفيش جزاء من غير<br />اسم وسبب ✋</Big>}

      {/* 7 · real screen: the penalties form */}
      {seg(S.form, S.me) && (
        <AbsoluteFill>
          <Studio t={t} />
          <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />
          <Screen t={t} src="sat2/pen_form.png" iw={1820} ih={1230} fh={900} top={330} enter={S.form} keys={[{ at: 0, x: 910, y: 615, s: 1 }, { at: W(7, 5) + 0.3, x: 1250, y: 330, s: 1.4 }, { at: W(7, 9) + 0.3, x: 1250, y: 800, s: 1.4 }]} boxes={[
            { at: W(7, 5), until: W(7, 7) - 0.05, x: 73, y: 164, w: 1674, h: 113 },
            { at: W(7, 7), until: W(7, 9) - 0.05, x: 560, y: 505, w: 1190, h: 125 },
            { at: W(7, 9), until: 99, x: 73, y: 700, w: 1674, h: 105, color: OK },
          ]} />
          {seg(W(7, 10), S.me) && <Label t={t} at={W(7, 10)} text="✍️ السبب إجباري" x={300} y={1330} />}
        </AbsoluteFill>
      )}

      {/* 8 · the captain gets it on his phone, and in his pay */}
      {seg(S.me, S.edit) && (
        <AbsoluteFill>
          <RestoBg t={t} />
          <AbsoluteFill style={{ background: 'rgba(0,0,0,.3)' }} />
          <Cap D={D} t={t} f={f} x={-120} y={1000} w={640} keys={[{ at: -1, L: 'rest', R: 'pointIn' }, { at: W(8, 5), L: 'rest', R: 'thumb' }]} smile={0.6} lookX={0.6} />
          {t < S.pay ? (
            <Screen t={t} src="sat2/notif.png" iw={985} ih={760} fw={860} fh={664} top={300} enter={S.me} keys={[{ at: 0, x: 492, y: 380, s: 1 }]} boxes={[{ at: W(8, 1), until: 99, x: 10, y: 170, w: 965, h: 240, color: AMBER }]} />
          ) : (
            <Screen t={t} src="sat2/pay_row.png" iw={1110} ih={940} fw={860} fh={728} top={300} enter={S.pay} keys={[{ at: 0, x: 555, y: 470, s: 1 }]} boxes={[{ at: S.pay + 0.3, until: 99, x: 20, y: 520, w: 1070, h: 220, color: RED }]} />
          )}
          {seg(W(8, 5), S.edit) && <Label t={t} at={W(8, 5)} text="مين ✅ ليه ✅ كام ✅" x={470} y={1100} />}
        </AbsoluteFill>
      )}

      {/* 9 · edit or remove, all on record */}
      {seg(S.edit, S.tip) && (
        <AbsoluteFill>
          <Studio t={t} />
          <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />
          <Screen t={t} src="sat2/pen_list.png" iw={1820} ih={540} fh={420} top={440} enter={S.edit} keys={[{ at: 0, x: 1230, y: 230, s: 1.45 }, { at: W(9, 4), x: 640, y: 230, s: 1.45 }]} boxes={[
            { at: W(9, 2), until: W(9, 4), x: 30, y: 150, w: 1760, h: 150 },
            { at: W(9, 4), until: 99, x: 70, y: 165, w: 110, h: 110, color: RED },
          ]} />
          <Mgr D={D} t={t} f={f} x={240} y={1050} w={600} keys={[{ at: -1, L: 'rest', R: 'point' }]} smile={0.5} lookX={0} />
          {seg(W(9, 7), S.tip) && <Label t={t} at={W(9, 7)} text="📜 كل حاجة متسجلة" x={260} y={1000} />}
        </AbsoluteFill>
      )}

      {/* 10 · the tip */}
      {seg(S.tip, S.end) && (
        <AbsoluteFill>
          <Studio t={t} warm />
          <Mgr D={D} t={t} f={f} x={220} y={980} w={640} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} smile={0.3} lookX={0} />
          <TipCard t={t} at={A(10)} rows={[[A(10) + 0.2, '👤', 'اسم اللي بيدي الجزاء'], [W(10, 4), '📝', 'وسبب مكتوب'], [W(10, 8), '⚖️', 'غير كده… ظلم']]} />
        </AbsoluteFill>
      )}

      {seg(S.end, S.q) && <EndCard D={D} t={t} f={f} at={S.end} w0={W(11, 0)} w4={W(11, 4)} />}
      {t >= S.q && <Question D={D} t={t} f={f} at={S.q} q1="عندكم الجزاء" q2="بيتكتب له سبب؟" opts={['دايمًا ✅', 'ساعات 🤷', 'لأ ❌']} />}

      <Flashes t={t} cuts={CUTS} />
      <Vig s={0.42} />
      <Chip text="مشكلة من الواقع ⚠️ الخصم المجهول" o={seg(S.s2, S.turn) ? win(t, S.s2 + 0.2, S.turn, 0.3, 0.2) : 0} />
      {t < S.end && <Captions D={D} t={t} top={seg(S.form, S.me) || seg(S.edit, S.tip) ? 1560 : 1500} />}
      <Grain f={f} o={0.08} />

      <Sound voice="sat2/voice.mp3" musicFrom={S.turn} end={END} sfx={[
        ['hit.wav', -0.1, 0.45], ['glitch.wav', W(1, 6) - 0.05, 0.35], ['whoosh.wav', S.s2 - 0.1, 0.3], ['pop.wav', W(2, 3) - 0.05, 0.3], ['pop.wav', W(2, 6) - 0.05, 0.3],
        ['whoosh.wav', S.s3 - 0.1, 0.3], ['boom.wav', W(3, 4) - 0.05, 0.3], ['tick.wav', S.slip, 0.4], ['pop.wav', W(4, 3) - 0.05, 0.3], ['glitch.wav', W(4, 6) - 0.05, 0.3],
        ['glitch.wav', W(4, 8) - 0.05, 0.3], ['whoosh.wav', S.s5 - 0.1, 0.3], ['pop.wav', W(5, 2) - 0.05, 0.3], ['boom.wav', S.exit, 0.35],
        ['shimmer.wav', S.turn, 0.35], ['hit.wav', W(6, 3) - 0.05, 0.3], ['whoosh.wav', S.form - 0.1, 0.35], ['pop.wav', W(7, 5), 0.3], ['pop.wav', W(7, 7), 0.3], ['ding.wav', W(7, 9), 0.3],
        ['whoosh.wav', S.me - 0.1, 0.35], ['ding.wav', W(8, 1), 0.35], ['whoosh.wav', S.pay - 0.1, 0.3], ['pop.wav', W(8, 5), 0.3], ['whoosh.wav', S.edit - 0.1, 0.3], ['pop.wav', W(9, 4), 0.3],
        ['ding.wav', W(9, 7), 0.3], ['shimmer.wav', S.tip, 0.35], ['pop.wav', W(10, 4), 0.3], ['pop.wav', W(10, 8), 0.3],
        ['riser.wav', S.end - 0.8, 0.25], ['hit.wav', S.end, 0.35], ['whoosh.wav', S.q - 0.1, 0.35], ['pop.wav', S.q + 0.3, 0.3], ['pop.wav', S.q + 0.45, 0.3], ['pop.wav', S.q + 0.6, 0.3],
      ]} />
    </AbsoluteFill>
  );
};
