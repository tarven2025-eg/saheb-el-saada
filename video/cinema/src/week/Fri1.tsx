import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { win } from '../lib';
import { Cam, Label } from '../Fun';
import { Chip, Screen } from '../Sun1';
import { AMBER, Grain, OK, RED, RestoBg, Studio, Vig } from '../series/kit';
import { Big, Cap, Captions, Clip, Counter, EndCard, FPS, Flashes, Mgr, Question, Sound, Sticker, V, timing } from './kit';
import RAW from '../data/fri1.json';

/* Friday #1 «جرّب 14 يوم». Cold open on the cost of a month without a system (your nerves and your staff), then the
   14-day trial step by step with real screens: an account and your restaurant without a card, staff join with a
   code, the captain's phone, the fingerprint file, the month-end sheet. Not convinced: you pay nothing; convinced:
   your data stays. The fixed ending and «اكتب 14». Script: video/series/friday-01-trial.md */

const T = timing(RAW);
const { D, A, W, Q, END } = T;
export const FRI1_FPS = FPS;
export const FRI1_DURATION = T.DURATION;

const Step: React.FC<{ t: number; at: number; n: number; text: string }> = ({ t, at, n, text }) => (
  <Chip text={`${n} / 5 · ${text}`} o={t >= at ? Math.min(1, (t - at) / 0.2) : 0} />
);

export const Fri1: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS - V;
  const seg = (a: number, b: number) => t >= a && t < b;
  const S = { fix: W(1, 11) - 0.05, s2: A(2) - 0.05, emps: A(3) - 0.05, cap: A(4) - 0.05, up: A(5) - 0.05, pay: A(6) - 0.05, s7: A(7) - 0.05, s8: A(8) - 0.05, end: A(9) - 0.05, q: Q };
  const CUTS = [S.fix, S.s2, S.emps, S.cap, S.up, S.pay, S.s7, S.s8, S.end, S.q];

  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {/* 1 · cold open: the monthly price of no system */}
      {seg(-V, S.fix) && <Clip from={-V} src="mon1/desk.mp4" t={t} a={-V} b={S.fix} s0={1.2} s1={1.05} rate={0.85} />}
      {seg(-V, S.fix) && <AbsoluteFill style={{ background: 'linear-gradient(rgba(0,0,0,.7), rgba(0,0,0,.2) 55%, rgba(0,0,0,.55))' }} />}
      {seg(-V, S.fix) && <Big t={t} at={-0.12} top={200} size={100}>كل شهر من غير نظام…</Big>}
      {seg(W(1, 5) - 0.05, S.fix) && <Big t={t} at={W(1, 5) - 0.05} top={470} size={100} color={RED}>بتدفع تمنه 💸</Big>}
      {seg(W(1, 8) - 0.05, S.fix) && <Sticker t={t} at={W(1, 8) - 0.05} text="😤 من أعصابك" x={110} y={700} color={RED} rot={-5} />}
      {seg(W(1, 10) - 0.05, S.fix) && <Sticker t={t} at={W(1, 10) - 0.05} text="🚪 ومن موظفينك" x={380} y={880} color={RED} rot={4} />}

      {/* 1b · the offer: 14 days */}
      {seg(S.fix, S.s2) && (
        <AbsoluteFill>
          <Studio t={t} warm />
          <Mgr D={D} t={t} f={f} x={160} y={1060} w={760} keys={[{ at: -1, L: 'rest', R: 'pointUp' }]} smile={0.7} lookX={0} />
          <Counter t={t} at={W(1, 14) - 0.1} dur={0.6} to={14} top={300} label="يوم ببلاش" color={AMBER} />
          {t >= W(1, 16) - 0.05 && <Big t={t} at={W(1, 16) - 0.05} top={640} size={80}>قبل ما تدفع ولا جنيه</Big>}
          {t < W(1, 14) - 0.1 && <Big t={t} at={S.fix + 0.05} top={330} size={96} color={AMBER}>جرّب الحل 👇</Big>}
        </AbsoluteFill>
      )}

      {/* 2 · day one: account + restaurant, no card */}
      {seg(S.s2, S.emps) && (
        <Cam t={t} a={S.s2} b={S.emps} s0={1.4} s1={1.55} x={540} y={780}>
          <Studio t={t} warm />
          <Mgr D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'point' }]} brow="up" smile={0.6} lookX={0} />
        </Cam>
      )}
      {seg(S.s2, S.emps) && <Big t={t} at={S.s2 + 0.05} top={270} size={90}>🏪 حساب + مطعمك</Big>}
      {seg(W(2, 6) - 0.05, S.emps) && <Sticker t={t} at={W(2, 6) - 0.05} text="💳 من غير فيزا" x={250} y={430} color={OK} rot={-4} size={72} />}

      {/* 3 · staff join with a code */}
      {seg(S.emps, S.cap) && (
        <AbsoluteFill>
          <Studio t={t} />
          <Screen t={t} src="fri1/emps_head.png" iw={1820} ih={500} fh={420} top={480} enter={S.emps} keys={[{ at: 0, x: 1200, y: 250, s: 1.5 }]} />
          <Mgr D={D} t={t} f={f} x={240} y={1060} w={600} keys={[{ at: -1, L: 'rest', R: 'point' }]} smile={0.5} lookX={0} />
          {seg(W(3, 4), S.cap) && <Label t={t} at={W(3, 4)} text="🔑 كل واحد بكود" x={300} y={1000} />}
        </AbsoluteFill>
      )}

      {/* 4 · the captain's phone */}
      {seg(S.cap, S.up) && (
        <AbsoluteFill>
          <RestoBg t={t} />
          <AbsoluteFill style={{ background: 'rgba(0,0,0,.3)' }} />
          <Screen t={t} src="fri1/cap_home.png" iw={1130} ih={3030} fw={600} fh={1060} top={240} enter={S.cap} keys={[{ at: 0, x: 565, y: 600, s: 1 }, { at: W(4, 4) + 0.3, x: 565, y: 1300, s: 1 }, { at: W(4, 6) + 0.4, x: 565, y: 2200, s: 1 }]} />
          <Cap D={D} t={t} f={f} x={590} y={1200} w={520} keys={[{ at: -1, L: 'rest', R: 'pointUp' }, { at: W(4, 6), L: 'rest', R: 'thumb' }]} smile={0.9} lookX={-0.6} />
          {seg(W(4, 4), S.up) && <Sticker t={t} at={W(4, 4)} text="📚 تدريبي" x={640} y={420} color={AMBER} rot={4} size={50} />}
          {seg(W(4, 5), S.up) && <Sticker t={t} at={W(4, 5)} text="⏱️ حضوري" x={660} y={560} color={AMBER} rot={-3} size={50} />}
          {seg(W(4, 6), S.up) && <Sticker t={t} at={W(4, 6)} text="💰 مرتبي" x={650} y={700} color={OK} rot={3} size={50} />}
        </AbsoluteFill>
      )}

      {/* 5 · the fingerprint file */}
      {seg(S.up, S.pay) && (
        <AbsoluteFill>
          <Studio t={t} />
          <Screen t={t} src="thu2/att_upload.png" iw={1820} ih={600} fh={440} top={460} enter={S.up} keys={[{ at: 0, x: 1150, y: 300, s: 1.45 }]} />
          <Mgr D={D} t={t} f={f} x={240} y={1060} w={600} keys={[{ at: -1, L: 'rest', R: 'point' }]} smile={0.5} lookX={0} />
          {seg(W(5, 3), S.pay) && <Label t={t} at={W(5, 3)} text="✅ يتحسب لوحده" x={300} y={1000} />}
        </AbsoluteFill>
      )}

      {/* 6 · month-end ready */}
      {seg(S.pay, S.s7) && (
        <AbsoluteFill>
          <Studio t={t} />
          <Screen t={t} src="mon1/pay_table.png" iw={1780} ih={1000} fh={1000} top={260} enter={S.pay} keys={[{ at: 0, x: 1120, y: 420, s: 1.35 }]} boxes={[{ at: W(6, 4), until: 99, x: 0, y: 285, w: 1780, h: 110, color: OK }]} />
          {seg(W(6, 4), S.s7) && <Label t={t} at={W(6, 4)} text="📄 جاهزين" x={380} y={1340} />}
        </AbsoluteFill>
      )}

      {/* 7 · no risk */}
      {seg(S.s7, S.s8) && (
        <Cam t={t} a={S.s7} b={S.s8} s0={1.45} s1={1.6} x={540} y={760}>
          <Studio t={t} warm />
          <Mgr D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'shrug', R: 'shrug' }]} brow="up" smile={0.7} lookX={0} />
        </Cam>
      )}
      {seg(S.s7, S.s8) && <Big t={t} at={S.s7 + 0.05} top={240} size={84}>ماعجبكش؟</Big>}
      {seg(W(7, 2) - 0.05, S.s8) && <Big t={t} at={W(7, 2) - 0.05} top={360} size={84} color={OK}>مش هتدفع حاجة 🤝</Big>}

      {/* 8 · your data stays */}
      {seg(S.s8, S.end) && (
        <Cam t={t} a={S.s8} b={S.end} s0={1.5} s1={1.65} x={540} y={760}>
          <Studio t={t} warm />
          <Cap D={D} t={t} f={f} x={60} y={520} w={960} keys={[{ at: -1, L: 'rest', R: 'thumb' }]} brow="up" smile={1} lookX={0} />
        </Cam>
      )}
      {seg(S.s8, S.end) && <Big t={t} at={S.s8 + 0.05} top={240} size={84}>عجبك؟</Big>}
      {seg(W(8, 2) - 0.05, S.end) && <Big t={t} at={W(8, 2) - 0.05} top={360} size={92} color={AMBER}>بياناتك محفوظة 🔒</Big>}

      {seg(S.end, S.q) && <EndCard D={D} t={t} f={f} at={S.end} w0={W(9, 0)} w4={W(9, 4)} />}
      {t >= S.q && <Question D={D} t={t} f={f} at={S.q} q1="عاوز تجرّب؟" q2="اكتب 14 في الكومنت" opts={[]} />}

      <Flashes t={t} cuts={CUTS} />
      <Vig s={0.42} />
      {seg(S.s2, S.emps) && <Step t={t} at={S.s2 + 0.1} n={1} text="حساب ومطعم" />}
      {seg(S.emps, S.cap) && <Step t={t} at={S.emps + 0.1} n={2} text="الموظفين" />}
      {seg(S.cap, S.up) && <Step t={t} at={S.cap + 0.1} n={3} text="موبايل الكابتن · شاشة حقيقية" />}
      {seg(S.up, S.pay) && <Step t={t} at={S.up + 0.1} n={4} text="ملف البصمة · شاشة حقيقية" />}
      {seg(S.pay, S.s7) && <Step t={t} at={S.pay + 0.1} n={5} text="آخر الشهر · شاشة حقيقية" />}
      {t < S.end && <Captions D={D} t={t} top={1500} />}
      <Grain f={f} o={0.08} />

      <Sound voice="fri1/voice.mp3" musicFrom={S.fix} end={END} sfx={[
        ['hit.wav', -0.1, 0.45], ['boom.wav', W(1, 5) - 0.05, 0.3], ['glitch.wav', W(1, 8) - 0.05, 0.3], ['glitch.wav', W(1, 10) - 0.05, 0.3],
        ['shimmer.wav', S.fix, 0.35], ['tick.wav', W(1, 14) - 0.1, 0.4], ['hit.wav', W(1, 14) + 0.5, 0.35], ['pop.wav', W(1, 16) - 0.05, 0.3],
        ['whoosh.wav', S.s2 - 0.1, 0.3], ['ding.wav', W(2, 6) - 0.05, 0.3], ['whoosh.wav', S.emps - 0.1, 0.3], ['pop.wav', W(3, 4), 0.3],
        ['whoosh.wav', S.cap - 0.1, 0.3], ['pop.wav', W(4, 4), 0.3], ['pop.wav', W(4, 5), 0.3], ['pop.wav', W(4, 6), 0.3],
        ['whoosh.wav', S.up - 0.1, 0.3], ['ding.wav', W(5, 3), 0.3], ['whoosh.wav', S.pay - 0.1, 0.3], ['ding.wav', W(6, 4), 0.3],
        ['whoosh.wav', S.s7 - 0.1, 0.3], ['pop.wav', W(7, 2) - 0.05, 0.3], ['whoosh.wav', S.s8 - 0.1, 0.3], ['shimmer.wav', W(8, 2) - 0.05, 0.3],
        ['riser.wav', S.end - 0.8, 0.25], ['hit.wav', S.end, 0.35], ['whoosh.wav', S.q - 0.1, 0.35], ['pop.wav', S.q + 0.3, 0.3],
      ]} />
    </AbsoluteFill>
  );
};
