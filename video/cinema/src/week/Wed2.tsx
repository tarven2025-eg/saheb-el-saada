import { AMBER, OK, RED } from '../series/kit';
import { timing } from './kit';
import { epDuration, makeEp } from './Ep';
import RAW from '../data/wed2.json';

/* Wednesday #2 (8:30 PM) «اجتماع الوردية». The same empty line every day («take care of the guests»), the staff
   bored. The supervisor's daily question: what do I tell them today? The real «topic of the day» card for the
   shift meeting: a question, its answer and why. Script: video/series/wednesday-02-lineup.md */
const { A, W } = timing(RAW);
export const WED2_DURATION = epDuration(RAW);
export const Wed2 = makeEp({
  raw: RAW, ep: 'wed2', chip: 'اجتماع الوردية 🗣️', musicBeat: 3,
  q: { q1: 'اجتماع الوردية', q2: 'عندكم بيتعمل؟', opts: ['كل يوم ✅', 'ساعات 🤷', 'مش بيتعمل 😬'] },
  beats: [
    { at: -0.15, pic: { src: 'wed2/hook.jpg', s0: 1.04, s1: 1.18 }, big: [{ at: W(1, 3) - 0.05, text: 'اجتماع الوردية 🗣️', top: 230, size: 104 }, { at: W(1, 6) - 0.05, text: '«خلّوا بالكم من الضيوف»', color: AMBER, top: 230, size: 84 }] },
    { at: A(2) - 0.05, who: 'C', bg: 'resto', arms: [{ at: -1, L: 'rest', R: 'rest' }], face: { brow: 'concern', smile: 0, lookX: 0.4 }, big: [{ at: W(2, 2) - 0.05, text: 'بقالها سنة 🥱', color: RED, top: 230 }] },
    { at: A(3) - 0.05, who: 'M', bg: 'studio', arms: [{ at: -1, L: 'rest', R: 'pointIn' }], face: { brow: 'up', smile: 0.2 }, big: [{ at: A(3), text: 'لو إنت مشرف… 👈', color: AMBER, top: 230 }, { at: W(3, 8) - 0.05, text: 'هقولهم إيه النهارده؟ 🤔', top: 230, size: 88 }] },
    { at: A(4) - 0.05, bg: 'studio', screens: [
      { from: A(4) - 0.05, src: 'wed2/topic.png', iw: 1098, ih: 1000, keys: [{ at: 0, x: 549, y: 500, s: 1 }, { at: W(4, 8) + 0.3, x: 549, y: 640, s: 1.25 }], boxes: [{ at: W(4, 5), until: W(4, 8), x: 20, y: 260, w: 1060, h: 700 }, { at: W(4, 8), until: W(4, 11), x: 30, y: 560, w: 1040, h: 150, color: OK }, { at: W(4, 11), x: 30, y: 270, w: 1040, h: 160, color: AMBER }] },
    ], labels: [{ at: W(4, 7), text: '✅ جاهز كل يوم', x: 340, y: 1130 }, { at: W(4, 13), text: '🏆 ماشي مع تحدي الشهر', x: 100, y: 1250, tone: 'gold' }] },
    { at: A(5) - 0.05, who: 'M', bg: 'warm', arms: [{ at: -1, L: 'rest', R: 'pointUp' }], face: { brow: 'up', smile: 0.7 }, big: [{ at: A(5), text: 'دقيقتين ⏱️', color: AMBER, top: 230, size: 110 }, { at: W(5, 3) - 0.05, text: 'والفريق كله اتعلم 🧠', color: OK, top: 230, size: 92 }] },
    { at: A(6) - 0.05, who: 'C', bg: 'warm', arms: [{ at: -1, L: 'rest', R: 'thumb' }], face: { brow: 'up', smile: 1 }, big: [{ at: W(6, 1) - 0.05, text: 'بقى ليه لازمة 👌', color: OK, top: 230 }] },
  ],
});
