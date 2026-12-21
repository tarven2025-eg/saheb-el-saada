import { AMBER, OK, RED } from '../series/kit';
import { timing } from './kit';
import { epDuration, makeEp } from './Ep';
import RAW from '../data/thu4.json';

/* Thursday #4 (midnight) «يعني إيه موتزاريلا؟». A guest asked the captain what mozzarella is, he said «cheese»,
   she said «I know it's cheese!». Talking to captains: you've been there. The real ingredient glossary (cheese,
   meat, vegetables and spices, sweets), each item in Arabic and English with what it is. The captain answers
   properly. Script: video/series/thursday-04-glossary.md */
const { A, W } = timing(RAW);
export const THU4_DURATION = epDuration(RAW);
export const Thu4 = makeEp({
  raw: RAW, ep: 'thu4', chip: 'يعني إيه موتزاريلا؟ 🧀', musicBeat: 2,
  q: { q1: 'أصعب سؤال ضيف', q2: 'اتسألته إيه؟', opts: [] },
  beats: [
    { at: -0.15, pic: { src: 'thu4/hook.jpg', s0: 1.05, s1: 1.22, y1: -60 }, big: [{ at: W(1, 6) - 0.05, text: 'يعني إيه موتزاريلا؟ 🧀', top: 230, size: 92 }, { at: W(1, 8) - 0.05, text: '«جبنة» 😐', color: AMBER, top: 230, size: 116 }, { at: W(1, 12) - 0.05, text: 'ما أنا عارفة! 🙄', color: RED, top: 230, size: 104 }] },
    { at: A(2) - 0.05, who: 'M', bg: 'studio', arms: [{ at: -1, L: 'rest', R: 'pointIn' }], face: { brow: 'up', smile: 0.4 }, big: [{ at: A(2), text: 'لو إنت كابتن… 👈', color: AMBER, top: 230 }, { at: W(2, 8) - 0.05, text: 'ووقفت تبص في السقف 🙃', top: 230, size: 84 }] },
    { at: A(3) - 0.05, bg: 'studio', screens: [
      { from: A(3) - 0.05, src: 'thu4/gl.png', iw: 1098, ih: 1100, boxes: [{ at: W(3, 3), until: W(3, 5) - 0.05, x: 20, y: 60, w: 1060, h: 260 }, { at: W(3, 5), until: W(3, 10) - 0.1, x: 30, y: 460, w: 1040, h: 620, color: OK }] },
      { from: W(3, 10) - 0.1, src: 'thu4/cheese.png', iw: 1098, ih: 1900, fh: 1000, keys: [{ at: 0, x: 549, y: 700, s: 1.1 }], boxes: [{ at: W(3, 12), x: 30, y: 540, w: 1040, h: 300, color: AMBER }] },
    ], labels: [{ at: W(3, 9), text: '🧀🥩🌶️🍰 كل الخامات', x: 220, y: 1180 }, { at: W(3, 13), text: '🇪🇬 عربي + 🇬🇧 إنجليزي', x: 200, y: 1300, tone: 'gold' }] },
    { at: A(4) - 0.05, who: 'C', bg: 'warm', arms: [{ at: -1, L: 'rest', R: 'talk' }, { at: W(4, 9), L: 'rest', R: 'thumb' }], face: { brow: 'up', smile: 1 },
      big: [{ at: A(4), text: 'موتزاريلا 🧀', color: AMBER, top: 230, size: 116 }], stickers: [{ at: W(4, 3) - 0.05, text: 'إيطالي طرية', x: 80, y: 1080, color: OK, rot: -4 }, { at: W(4, 5) - 0.05, text: 'بتسيح وتمط', x: 520, y: 1180, color: OK, rot: 4 }, { at: W(4, 8) - 0.05, text: 'أساس البيتزا 🍕', x: 220, y: 1310, color: AMBER, rot: -2 }] },
  ],
});
