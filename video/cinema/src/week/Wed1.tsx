import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { win } from '../lib';
import { Cam, Label } from '../Fun';
import { Chip, Screen } from '../Sun1';
import { AMBER, Grain, RED, RestoBg, Studio, Vig } from '../series/kit';
import { Big, Cap, Captions, EndCard, FPS, Flashes, Mgr, Pic, Question, Sound, Sticker, TipCard, V, timing } from './kit';
import RAW from '../data/wed1.json';

/* Wednesday #1 «نصيحة: أحسن كابتن عندك بيدوّر على شغل تاني». Cold open on the captain alone after closing, on his
   phone. Why the good ones leave (not only the pay: their effort is treated like nobody's), what it costs (his
   regulars leave with him, you train a new one from zero), three tips, then the captain's own IVRA screens:
   his rating, training and the next level. The fixed ending and a question.
   Script: video/series/wednesday-01-best-captain.md */

const T = timing(RAW);
const { D, A, W, Q, END } = T;
export const WED1_FPS = FPS;
export const WED1_DURATION = T.DURATION;

export const Wed1: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  const S = { s2: A(2) - 0.05, s3: A(3) - 0.05, cost: A(4) - 0.05, tip: A(5) - 0.05, app: A(8) - 0.05, kpi: W(8, 2) - 0.1, path: W(8, 6) - 0.1, nine: A(9) - 0.05, end: A(10) - 0.05, q: Q };
  const CUTS = [S.s2, S.s3, S.cost, S.tip, S.app, S.kpi, S.path, S.nine, S.end, S.q];

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1 · cold open: after closing, your best captain is on the job sites */}
      {seg(-V, S.s2) && <Pic t={t} a={-V} b={S.s2} src="wed1/hook.jpg" s0={1.25} s1={1.06} y0={-40} y1={30} hit={W(1, 5) - 0.05} />}
      {seg(-V, S.s2) && <AbsoluteFill style={{ background: 'linear-gradient(rgba(0,0,0,.65), rgba(0,0,0,0) 48%)' }} />}
      {seg(-V, S.s2) && <Big t={t} at={-0.12} top={190} size={104}>أحسن كابتن عندك…</Big>}
      {seg(W(1, 5) - 0.05, S.s2) && <Big t={t} at={W(1, 5) - 0.05} top={340} size={92} color={RED}>بيدوّر على شغل تاني 📱</Big>}
      {seg(W(1, 10) - 0.05, S.s2) && <Sticker t={t} at={W(1, 10) - 0.05} text="وانت مش واخد بالك 👀" x={150} y={1180} color={AMBER} rot={-4} size={60} />}

      {/* 2 · the captain: nobody sees */}
      {seg(S.s2, S.s3) && (
        <Cam t={t} a={S.s2} b={S.s3} s0={1.5} s1={1.68} x={540} y={760}>
          <Studio t={t} />
          <Cap D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'shrug', R: 'shrug' }]} brow="concern" smile={0} lookX={0.2} />
        </Cam>
      )}
      {seg(W(2, 5) - 0.05, S.s3) && <Big t={t} at={W(2, 5) - 0.05} top={260} size={100} color={AMBER}>«ومحدش شايف» 😔</Big>}

      {/* 3 · why the good ones leave */}
      {seg(S.s3, S.cost) && (
        <Cam t={t} a={S.s3} b={S.cost} s0={1.05} s1={1.16} x={540} y={980}>
          <RestoBg t={t} mood={1} />
          <AbsoluteFill style={{ background: 'rgba(0,0,0,.25)' }} />
          <Mgr D={D} t={t} f={f} x={140} y={480} w={800} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} brow="up" smile={0.1} lookX={0} />
        </Cam>
      )}
      {seg(W(3, 3) - 0.05, S.cost) && <Sticker t={t} at={W(3, 3) - 0.05} text="💰 المرتب بس؟ ❌" x={120} y={300} color={RED} rot={-4} />}
      {seg(W(3, 10) - 0.05, S.cost) && <Sticker t={t} at={W(3, 10) - 0.05} text="تعبه = قلّته 💔" x={380} y={470} color={AMBER} rot={4} />}

      {/* 4 · what it costs you */}
      {seg(S.cost, S.tip) && <Pic t={t} a={S.cost} b={S.tip} src="sun1/exit.jpg" s0={1.05} s1={1.22} />}
      {seg(S.cost, S.tip) && <AbsoluteFill style={{ background: 'linear-gradient(rgba(0,0,0,.6), rgba(0,0,0,0) 45%)' }} />}
      {seg(S.cost, S.tip) && <Big t={t} at={S.cost + 0.05} top={210} size={92} color={RED}>وكل كابتن بيمشي… 🚪</Big>}
      {seg(W(4, 5) - 0.05, S.tip) && <Sticker t={t} at={W(4, 5) - 0.05} text="❌ زباينه معاه" x={120} y={520} color={RED} rot={-4} />}
      {seg(W(4, 11) - 0.05, S.tip) && <Sticker t={t} at={W(4, 11) - 0.05} text="❌ تدريب من الصفر" x={330} y={700} color={RED} rot={4} />}

      {/* 5 · three tips */}
      {seg(S.tip, S.app) && (
        <AbsoluteFill>
          <Studio t={t} warm />
          <Mgr D={D} t={t} f={f} x={220} y={1040} w={640} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} smile={0.35} lookX={0} />
          <TipCard t={t} at={S.tip + 0.05} title="💡 النصيحة: 3 حاجات" rows={[[W(5, 3), '🎯', 'قوله المطلوب بالظبط'], [A(6), '📊', 'قيّمه بالأرقام… مش بالمزاج'], [A(7), '🪜', 'وريّه الترقية الجاية']]} />
        </AbsoluteFill>
      )}

      {/* 6 · the captain's own screens on IVRA */}
      {seg(S.app, S.nine) && (
        <AbsoluteFill>
          <RestoBg t={t} />
          <AbsoluteFill style={{ background: 'rgba(0,0,0,.3)' }} />
          <Chip text="شاشة حقيقية من IVRA · مطعم تجريبي" o={1} />
          {t < S.kpi && <Screen t={t} src="wed1/home_top.png" iw={1130} ih={780} fw={900} fh={621} top={260} enter={S.app} keys={[{ at: 0, x: 565, y: 390, s: 1 }]} />}
          {seg(S.kpi, S.path) && <Screen t={t} src="wed1/kpi_hist.png" iw={1130} ih={760} fw={900} fh={605} top={260} enter={S.kpi} keys={[{ at: 0, x: 565, y: 380, s: 1 }]} />}
          {t >= S.path && <Screen t={t} src="wed1/path.png" iw={1130} ih={1870} fw={900} fh={900} top={250} enter={S.path} keys={[{ at: 0, x: 565, y: 560, s: 1 }, { at: W(8, 9) + 0.4, x: 565, y: 1300, s: 1 }]} />}
          <Cap D={D} t={t} f={f} x={-110} y={1020} w={620} keys={[{ at: -1, L: 'rest', R: 'pointIn' }, { at: W(8, 6), L: 'rest', R: 'thumb' }]} smile={0.8} lookX={0.6} />
          {seg(W(8, 4), S.path) && <Label t={t} at={W(8, 4)} text="📊 تقييمي" x={520} y={1120} />}
          {seg(W(8, 7), S.nine) && <Label t={t} at={W(8, 7)} text="🪜 المستوى الجاي" x={470} y={1250} tone="gold" />}
        </AbsoluteFill>
      )}

      {/* 7 · the payoff */}
      {seg(S.nine, S.end) && (
        <Cam t={t} a={S.nine} b={S.end} s0={1.45} s1={1.6} x={540} y={760}>
          <Studio t={t} warm />
          <Mgr D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'thumb' }]} brow="up" smile={0.7} lookX={0} />
        </Cam>
      )}
      {seg(S.nine, S.end) && <Big t={t} at={S.nine + 0.05} top={250} size={100} color={AMBER}>واللي بيتعب… بيبان ✨</Big>}

      {seg(S.end, S.q) && <EndCard D={D} t={t} f={f} at={S.end} w0={W(10, 0)} w4={W(10, 4)} />}
      {t >= S.q && <Question D={D} t={t} f={f} at={S.q} q1="إيه أكتر حاجة" q2="بتخلّي الكويس يمشي؟" opts={['💰 المرتب', '😤 الظلم', '🚪 مفيش ترقية']} />}

      <Flashes t={t} cuts={CUTS} />
      <Vig s={0.42} />
      <Chip text="نصيحة الأربع 💡 إدارة الموظفين" o={seg(S.s2, S.tip) ? win(t, S.s2 + 0.2, S.tip, 0.3, 0.2) : 0} />
      {t < S.end && <Captions D={D} t={t} top={seg(S.tip, S.app) ? 1640 : 1500} />}
      <Grain f={f} o={0.08} />

      <Sound voice="wed1/voice.mp3" musicFrom={S.s3} end={END} sfx={[
        ['hit.wav', -0.1, 0.45], ['glitch.wav', W(1, 5) - 0.05, 0.35], ['pop.wav', W(1, 10) - 0.05, 0.3], ['whoosh.wav', S.s2 - 0.1, 0.3], ['boom.wav', W(2, 5) - 0.05, 0.3],
        ['whoosh.wav', S.s3 - 0.1, 0.3], ['glitch.wav', W(3, 3) - 0.05, 0.3], ['pop.wav', W(3, 10) - 0.05, 0.3], ['boom.wav', S.cost, 0.35], ['glitch.wav', W(4, 5) - 0.05, 0.3], ['glitch.wav', W(4, 11) - 0.05, 0.3],
        ['shimmer.wav', S.tip, 0.35], ['pop.wav', W(5, 3), 0.3], ['pop.wav', A(6), 0.3], ['pop.wav', A(7), 0.3],
        ['whoosh.wav', S.app - 0.1, 0.35], ['whoosh.wav', S.kpi - 0.1, 0.3], ['pop.wav', W(8, 4), 0.3], ['whoosh.wav', S.path - 0.1, 0.3], ['ding.wav', W(8, 7), 0.3], ['shimmer.wav', S.nine, 0.35],
        ['riser.wav', S.end - 0.8, 0.25], ['hit.wav', S.end, 0.35], ['whoosh.wav', S.q - 0.1, 0.35], ['pop.wav', S.q + 0.3, 0.3], ['pop.wav', S.q + 0.45, 0.3], ['pop.wav', S.q + 0.6, 0.3],
      ]} />
    </AbsoluteFill>
  );
};
