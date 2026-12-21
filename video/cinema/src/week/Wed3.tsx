import { AMBER, OK, RED } from '../series/kit';
import { timing } from './kit';
import { epDuration, makeEp } from './Ep';
import RAW from '../data/wed3.json';

/* Wednesday #3 (midnight) «أول يوم». A new captain asks what to do and is told to follow Ahmed. And if Ahmed does
   it wrong, the new one learns it wrong. The real 14-day path for the job and the certificate it ends with.
   Script: video/series/wednesday-03-new-hire.md */
const { A, W } = timing(RAW);
export const WED3_DURATION = epDuration(RAW);
export const Wed3 = makeEp({
  raw: RAW, ep: 'wed3', chip: 'أول يوم شغل 👶', musicBeat: 3,
  q: { q1: 'الموظف الجديد عندك', q2: 'بيتدرب إزاي؟', opts: ['ورا زميله 🚶', 'مدرب 👨‍🏫', 'على طول في الشغل 😅'] },
  beats: [
    { at: -0.15, pic: { src: 'wed3/hook.jpg', s0: 1.05, s1: 1.2 }, big: [{ at: W(1, 3) - 0.05, text: 'أول يوم 😰', top: 230, size: 116 }, { at: W(1, 6) - 0.05, text: 'أعمل إيه؟', color: AMBER, top: 400, size: 96 }] },
    { at: A(2) - 0.05, who: 'M', bg: 'resto', arms: [{ at: -1, L: 'rest', R: 'point' }], face: { brow: 'neutral', smile: 0.2, lookX: 0.5 }, big: [{ at: W(2, 0), text: '«امشي ورا أحمد» 🚶', top: 230 }] },
    { at: A(3) - 0.05, who: 'M', bg: 'studio', arms: [{ at: -1, L: 'rest', R: 'pointIn' }], face: { brow: 'concern', smile: 0 }, big: [{ at: A(3), text: 'لو إنت مدير… 👈', color: AMBER, top: 230 }, { at: W(3, 4) - 0.05, text: 'ولو أحمد غلطان؟ 🤔', top: 230 }],
      stickers: [{ at: W(3, 9) - 0.05, text: 'الجديد هيتعلّم الغلط ❌', x: 120, y: 420, color: RED, rot: -4 }] },
    { at: A(4) - 0.05, bg: 'studio', screens: [
      { from: A(4) - 0.05, src: 'wed3/path.png', iw: 1098, ih: 1300, boxes: [{ at: W(4, 4), x: 25, y: 300, w: 1050, h: 610, color: OK }] },
      { from: W(4, 10) - 0.05, src: 'wed3/cert.png', iw: 1098, ih: 520, top: 420, boxes: [{ at: W(4, 12), x: 20, y: 20, w: 1060, h: 480, color: AMBER }] },
    ], labels: [{ at: W(4, 5), text: '📅 14 يوم… كل يوم خطوة', x: 140, y: 1150 }, { at: W(4, 13), text: '🎓 وفي الآخر شهادة', x: 260, y: 1050, tone: 'gold' }] },
    { at: A(5) - 0.05, who: 'C', bg: 'warm', arms: [{ at: -1, L: 'rest', R: 'pointUp' }, { at: W(5, 4), L: 'rest', R: 'thumb' }], face: { brow: 'up', smile: 1 }, big: [{ at: W(5, 2) - 0.05, text: 'خلّصت الـ14 يوم 💪', color: AMBER, top: 230, size: 92 }, { at: W(5, 4) - 0.05, text: 'والشهادة باسمي 🎓', color: OK, top: 230 }] },
  ],
});
