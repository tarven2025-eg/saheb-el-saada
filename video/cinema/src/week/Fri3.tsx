import { AMBER, OK, RED } from '../series/kit';
import { timing } from './kit';
import { epDuration, makeEp } from './Ep';
import RAW from '../data/fri3.json';

/* Friday #3 (midnight) «الفحم جنب الستارة». A hot coal falls by the curtain and nobody trained the shisha man.
   The real shisha path in IVRA: coal and safety, cleaning per guest and guest service, without the menu and floor
   questions that are not his job. Script: video/series/friday-03-shisha.md */
const { A, W } = timing(RAW);
export const FRI3_DURATION = epDuration(RAW);
export const Fri3 = makeEp({
  raw: RAW, ep: 'fri3', chip: 'الفحم جنب الستارة 🔥', musicBeat: 3,
  q: { q1: 'عندك مين مسؤول', q2: 'عن الشيشة؟', opts: ['موظف متدرب ✅', 'أي حد فاضي 😬', 'مفيش شيشة 🚭'] },
  beats: [
    { at: -0.15, pic: { src: 'fri3/hook.jpg', s0: 1.06, s1: 1.24 }, big: [{ at: W(1, 2) - 0.05, text: 'الفحم وقع! 🔥', color: RED, top: 230, size: 110 }, { at: W(1, 5) - 0.05, text: 'جنب الستارة 😱', color: AMBER, top: 230, size: 100 }] },
    { at: A(2) - 0.05, who: 'M', bg: 'resto', hit: W(2, 0), arms: [{ at: -1, L: 'shrug', R: 'shrug' }], face: { brow: 'angry', smile: 0, sweat: 0.7 },
      stickers: [{ at: W(2, 0) - 0.05, text: '🧯 الطفاية فين؟', x: 120, y: 300, color: RED, rot: -5 }, { at: W(2, 5) - 0.05, text: '✋ بإيده؟!', x: 480, y: 450, color: AMBER, rot: 4 }] },
    { at: A(3) - 0.05, who: 'M', bg: 'studio', arms: [{ at: -1, L: 'rest', R: 'pointIn' }], face: { brow: 'concern', smile: 0.1 }, big: [{ at: A(3), text: 'لو عندك شيشة… 👈', color: AMBER, top: 230 }],
      labels: [{ at: W(3, 5) - 0.05, text: '❌ محدش بيدرّبها', x: 130, y: 400, tone: 'gold' }, { at: W(3, 8) - 0.05, text: '❌ «بالبركة»', x: 500, y: 520, tone: 'gold' }] },
    { at: A(4) - 0.05, bg: 'studio', screens: [
      { from: A(4) - 0.05, src: 'fri3/acad.png', iw: 1098, ih: 900, top: 330, boxes: [{ at: W(4, 2), x: 30, y: 330, w: 1040, h: 510, color: OK }] },
      { from: W(4, 8) - 0.1, src: 'fri3/path.png', iw: 1098, ih: 1150, boxes: [{ at: W(4, 8), until: W(4, 10), x: 30, y: 900, w: 1040, h: 120, color: AMBER }, { at: W(4, 10), x: 30, y: 480, w: 1040, h: 670, color: OK }] },
    ], labels: [{ at: W(4, 8), text: '🔥 الفحم والأمان', x: 330, y: 1250, tone: 'gold' }] },
    { at: A(5) - 0.05, bg: 'warm', screens: [
      { from: A(5) - 0.05, src: 'fri3/les.png', iw: 1098, ih: 2100, keys: [{ at: 0, x: 549, y: 800, s: 1 }, { at: W(5, 9), x: 549, y: 1300, s: 1 }] },
    ], labels: [{ at: W(5, 2), text: '🚫 أسئلة المنيو', x: 100, y: 1250 }, { at: W(5, 4), text: '🚫 الصالة', x: 560, y: 1250 }, { at: W(5, 11), text: '✅ شغله هو', x: 330, y: 1370, tone: 'gold' }] },
  ],
});
