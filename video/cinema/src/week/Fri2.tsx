import { AMBER, OK, RED } from '../series/kit';
import { timing } from './kit';
import { epDuration, makeEp } from './Ep';
import RAW from '../data/fri2.json';

/* Friday #2 (8:30 PM) «الحافز بيتحسب إزاي؟». The captain asks why a colleague who works less got more, and the
   manager's only answer is «تقييمي». The cost: good people leave when they don't understand their number. The real
   monthly evaluation: each part with its own score, and the captain sees his own score and how to raise it.
   Script: video/series/friday-02-kpi.md */
const { A, W } = timing(RAW);
export const FRI2_DURATION = epDuration(RAW);
export const Fri2 = makeEp({
  raw: RAW, ep: 'fri2', chip: 'الحافز بيتحسب إزاي؟ 💰', musicBeat: 3,
  q: { q1: 'الحافز عندكم', q2: 'بيتحسب إزاي؟', opts: ['بنظام واضح 📊', 'بتقدير المدير 🤷', 'مفيش حافز 😅'] },
  beats: [
    { at: -0.15, pic: { src: 'fri2/hook.jpg', s0: 1.06, s1: 1.22 }, big: [{ at: W(1, 3) - 0.05, text: 'الحافز بيتحسب إزاي؟ 🤔', top: 230, size: 100 }, { at: W(1, 10) - 0.05, text: '«وهو واخد أكتر!» 😤', color: AMBER, top: 230, size: 92 }] },
    { at: A(2) - 0.05, who: 'M', bg: 'resto', hit: W(2, 1), arms: [{ at: -1, L: 'shrug', R: 'shrug' }], face: { brow: 'neutral', smile: 0.1, lookX: 0.5 },
      stickers: [{ at: W(2, 1) - 0.05, text: 'تقييمي 🤷', x: 300, y: 330, color: RED, rot: -5, size: 90 }] },
    { at: A(3) - 0.05, who: 'M', bg: 'studio', arms: [{ at: -1, L: 'rest', R: 'pointIn' }], face: { brow: 'concern', smile: 0.1 }, big: [{ at: A(3), text: 'لو إنت مدير… 👈', color: AMBER, top: 230 }],
      labels: [{ at: W(3, 5) - 0.05, text: '❌ بتخسر أحسن ناسك', x: 120, y: 400, tone: 'gold' }, { at: W(3, 13) - 0.05, text: '❓ مش فاهم الرقم', x: 460, y: 520, tone: 'gold' }] },
    { at: A(4) - 0.05, bg: 'studio', screens: [
      { from: A(4) - 0.05, src: 'fri2/kpi.png', iw: 1098, ih: 1550, boxes: [{ at: W(4, 2), until: W(4, 5), x: 30, y: 150, w: 1040, h: 170 }, { at: W(4, 5), x: 30, y: 780, w: 1040, h: 540, color: OK }] },
    ], labels: [{ at: W(4, 12), text: 'كل جزء بدرجته 📊', x: 330, y: 1250, tone: 'gold' }] },
    { at: A(5) - 0.05, bg: 'warm', screens: [
      { from: A(5) - 0.05, src: 'fri2/pay.png', iw: 1098, ih: 2150, keys: [{ at: 0, x: 549, y: 980, s: 1 }, { at: W(5, 3), x: 549, y: 1450, s: 1 }], boxes: [{ at: W(5, 1), until: W(5, 3), x: 30, y: 900, w: 1040, h: 120, color: OK }, { at: W(5, 3), x: 30, y: 1785, w: 1040, h: 270, color: OK }] },
    ], side: { who: 'C', arms: [{ at: -1, L: 'rest', R: 'thumb' }], face: { brow: 'up', smile: 0.9, lookX: -0.4 } },
      big: [{ at: W(5, 2) - 0.05, text: 'شايف درجتي ✅', color: OK, top: 150, size: 84 }] },
  ],
});
