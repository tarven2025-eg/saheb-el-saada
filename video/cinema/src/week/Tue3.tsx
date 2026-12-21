import { AMBER, OK, RED } from '../series/kit';
import { timing } from './kit';
import { epDuration, makeEp } from './Ep';
import RAW from '../data/tue3.json';

/* Tuesday #3 (midnight) «قلتلك على الواتساب». The captain swapped his shift over WhatsApp and the manager never
   saw it in a group of a hundred messages. The cost: a short shift that nobody knew about. The real swap request:
   the colleague accepts, then the manager approves, and it is all recorded. Script: video/series/tuesday-03-swap.md */
const { A, W } = timing(RAW);
export const TUE3_DURATION = epDuration(RAW);
export const Tue3 = makeEp({
  raw: RAW, ep: 'tue3', chip: 'التبديل على الواتساب 📱', musicBeat: 3,
  q: { q1: 'التبديل عندكم', q2: 'بيتم إزاي؟', opts: ['واتساب 📱', 'كلام شفهي 🗣️', 'مفيش نظام 😅'] },
  beats: [
    { at: -0.15, pic: { src: 'tue3/hook.jpg', s0: 1.06, s1: 1.22 }, big: [{ at: W(1, 3) - 0.05, text: 'بدّلت مع كريم 🔁', top: 230, size: 104 }, { at: W(1, 7) - 0.05, text: '«قلتلك على الواتساب!» 📱', color: AMBER, top: 230, size: 84 }] },
    { at: A(2) - 0.05, who: 'M', bg: 'resto', hit: W(2, 1), arms: [{ at: -1, L: 'shrug', R: 'shrug' }], face: { brow: 'angry', smile: 0, sweat: 0.6 },
      stickers: [{ at: W(2, 4) - 0.05, text: '💬 100 رسالة', x: 120, y: 300, color: RED, rot: -5 }, { at: W(2, 8) - 0.05, text: '📋 الجدول: جاي ✅', x: 400, y: 450, color: AMBER, rot: 4 }] },
    { at: A(3) - 0.05, who: 'M', bg: 'studio', arms: [{ at: -1, L: 'rest', R: 'pointIn' }], face: { brow: 'concern', smile: 0.1 }, big: [{ at: A(3), text: 'لو إنت مدير… 👈', color: AMBER, top: 230 }],
      labels: [{ at: W(3, 7) - 0.05, text: '❌ وردية ناقصة', x: 130, y: 400, tone: 'gold' }, { at: W(3, 9) - 0.05, text: '❌ ومحدش عارف', x: 470, y: 520, tone: 'gold' }] },
    { at: A(4) - 0.05, bg: 'studio', screens: [
      { from: A(4) - 0.05, src: 'tue3/swap.png', iw: 1098, ih: 1300, boxes: [{ at: W(4, 2), until: W(4, 4), x: 50, y: 120, w: 500, h: 150 }, { at: W(4, 5), until: W(4, 8), x: 30, y: 500, w: 1040, h: 210, color: OK }, { at: W(4, 10), x: 30, y: 1140, w: 1040, h: 150, color: OK }] },
    ], labels: [{ at: W(4, 6), text: '1️⃣ زميلك يوافق', x: 330, y: 1150 }, { at: W(4, 9), text: '2️⃣ وبعدين إنت', x: 120, y: 1270, tone: 'gold' }, { at: W(4, 11), text: '📝 متسجّل', x: 560, y: 1270 }] },
    { at: A(5) - 0.05, who: 'C', bg: 'warm', arms: [{ at: -1, L: 'shrug', R: 'shrug' }, { at: W(5, 6), L: 'rest', R: 'thumb' }], face: { brow: 'up', smile: 0.8, lookX: -0.2 },
      big: [{ at: W(5, 2) - 0.05, text: 'مفيش «قلتلك» تاني 😅', color: OK, top: 230, size: 88 }] },
  ],
});
