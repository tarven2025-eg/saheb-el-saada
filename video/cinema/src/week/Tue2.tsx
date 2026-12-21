import { AMBER, OK, RED } from '../series/kit';
import { timing } from './kit';
import { epDuration, makeEp } from './Ep';
import RAW from '../data/tue2.json';

/* Tuesday #2 (8:30 PM) «الضيف بيسأل… والكابتن مش عارف». A guest asks if the dish has nuts, the captain says
   «I'll ask the kitchen». The manager talks to the viewer: this happened to you. The real daily drill: a question
   from the restaurant's own menu, and the right answer with the reason when it's wrong. The captain answers
   with confidence. Script: video/series/tuesday-02-allergy.md */
const { A, W } = timing(RAW);
export const TUE2_DURATION = epDuration(RAW);
export const Tue2 = makeEp({
  raw: RAW, ep: 'tue2', chip: 'الضيف بيسأل… والكابتن مش عارف 🥜', musicBeat: 3,
  q: { q1: 'الكابتن عندك بيعرف', q2: 'يرد على أسئلة المنيو؟', opts: ['على طول ✅', 'ساعات 🤔', 'بيسأل المطبخ 😅'] },
  beats: [
    { at: -0.15, pic: { src: 'tue2/hook.jpg', s0: 1.05, s1: 1.2 }, big: [{ at: W(1, 1) - 0.05, text: 'فيه مكسرات؟ 🥜', top: 230, size: 110 }, { at: W(1, 8) - 0.05, text: '«هسأل المطبخ…» 😬', color: RED, top: 230, size: 96 }] },
    { at: A(2) - 0.05, who: 'M', bg: 'studio', arms: [{ at: -1, L: 'rest', R: 'pointIn' }], face: { brow: 'up', smile: 0.3 }, big: [{ at: A(2), text: 'لو إنت مدير… 👈', color: AMBER, top: 230 }],
      stickers: [{ at: W(2, 7) - 0.05, text: 'الضيف بيسأل ❓', x: 90, y: 420, color: AMBER, rot: -5 }, { at: W(2, 9) - 0.05, text: 'الكابتن مش عارف 😶', x: 380, y: 560, color: RED, rot: 4 }] },
    { at: A(3) - 0.05, who: 'C', bg: 'resto', arms: [{ at: -1, L: 'shrug', R: 'shrug' }], face: { brow: 'concern', smile: 0, sweat: 0.8, lookX: 0.3 },
      big: [{ at: W(3, 1) - 0.05, text: '«هسأل المطبخ» ❌', color: RED, top: 230 }], labels: [{ at: W(3, 6) - 0.05, text: 'والضيف بيفقد الثقة 💔', x: 170, y: 420, tone: 'gold' }] },
    { at: A(4) - 0.05, bg: 'studio', screens: [
      { from: A(4) - 0.05, src: 'tue2/q.png', iw: 1082, ih: 1200, boxes: [{ at: W(4, 9), until: A(5) - 0.1, x: 40, y: 430, w: 1000, h: 150 }] },
      { from: A(5) - 0.05, src: 'tue2/wrong.png', iw: 1082, ih: 1300, boxes: [{ at: W(5, 1), until: W(5, 5) - 0.05, x: 30, y: 600, w: 1020, h: 430, color: RED }, { at: W(5, 5), x: 40, y: 870, w: 1000, h: 140, color: AMBER }] },
    ], labels: [{ at: W(4, 6), text: '⏱️ دقيقتين كل يوم', x: 300, y: 1190 }, { at: W(4, 11), text: '🍕 من منيو مطعمك', x: 120, y: 1300, tone: 'gold' }] },
    { at: A(6) - 0.05, who: 'C', bg: 'warm', arms: [{ at: -1, L: 'rest', R: 'talk' }, { at: W(6, 4), L: 'rest', R: 'thumb' }], face: { brow: 'up', smile: 1, lookX: -0.2 },
      big: [{ at: W(6, 3) - 0.05, text: 'مفيهوش مكسرات ✅', color: OK, top: 230 }], stickers: [{ at: W(6, 7) - 0.05, text: 'بس فيه سمسم 👌', x: 300, y: 420, color: AMBER, rot: -3 }] },
  ],
});
