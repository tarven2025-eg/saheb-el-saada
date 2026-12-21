import { AMBER, OK, RED } from '../series/kit';
import { timing } from './kit';
import { epDuration, makeEp } from './Ep';
import RAW from '../data/thu3.json';

/* Thursday #3 (8:30 PM) «مين الضعيف في فريقك؟». The manager doesn't know who is weak in the menu or with guests,
   so he judges by feeling and the loudest looks best. The real team skills map: every person and every skill in
   colours, from daily training, and each person's own skills page. Script: video/series/thursday-03-skills-map.md */
const { A, W } = timing(RAW);
export const THU3_DURATION = epDuration(RAW);
export const Thu3 = makeEp({
  raw: RAW, ep: 'thu3', chip: 'مين الضعيف في فريقك؟ 🤔', musicBeat: 2,
  q: { q1: 'بتعرف أضعف مهارة', q2: 'في فريقك إزاي؟', opts: ['بالأرقام 📊', 'بالإحساس 🤔', 'لما الضيف يشتكي 😬'] },
  beats: [
    { at: -0.15, pic: { src: 'thu3/hook.jpg', s0: 1.05, s1: 1.22 }, big: [{ at: W(1, 3) - 0.05, text: 'مين ضعيف في المنيو؟', top: 230, size: 92 }, { at: W(1, 7) - 0.05, text: 'ومين مع الضيوف؟', top: 230, size: 96 }, { at: W(1, 10) - 0.05, text: 'مش عارف 🤷', color: RED, top: 230, size: 116 }] },
    { at: A(2) - 0.05, who: 'M', bg: 'studio', arms: [{ at: -1, L: 'rest', R: 'pointIn' }, { at: W(2, 4), L: 'shrug', R: 'shrug' }], face: { brow: 'concern', smile: 0.1 }, big: [{ at: A(2), text: 'لو إنت مدير… 👈', color: AMBER, top: 230 }, { at: W(2, 4) - 0.05, text: 'بتحكم بالإحساس 🎲', color: RED, top: 230 }],
      stickers: [{ at: W(2, 8) - 0.05, text: 'اللي صوته عالي = الشاطر؟ 📢', x: 70, y: 420, color: AMBER, rot: -4, size: 58 }] },
    { at: A(3) - 0.05, bg: 'studio', screens: [
      { from: A(3) - 0.05, src: 'thu3/map.png', iw: 1098, ih: 1400, keys: [{ at: 0, x: 549, y: 600, s: 1 }, { at: W(3, 8), x: 640, y: 330, s: 1.35 }], boxes: [{ at: W(3, 2), until: W(3, 8), x: 30, y: 60, w: 1040, h: 340 }, { at: W(3, 9), until: A(4) - 0.1, x: 225, y: 238, w: 800, h: 80, color: OK }, { at: A(4), until: W(4, 4), x: 720, y: 314, w: 305, h: 76, color: RED }, { at: W(4, 4), x: 765, y: 238, w: 145, h: 80, color: RED }] },
    ], labels: [{ at: W(3, 6), text: '👥 كل موظف… كل مهارة', x: 180, y: 1180 }, { at: W(4, 1), text: '🔴 = محتاج تدريب', x: 300, y: 1180, tone: 'gold' }, { at: W(4, 7), text: '🎯 التدريب على أضعف حاجة', x: 120, y: 1300 }] },
    { at: A(5) - 0.05, who: 'C', bg: 'warm', arms: [{ at: -1, L: 'rest', R: 'pointUp' }, { at: W(5, 3), L: 'rest', R: 'thumb' }], face: { brow: 'up', smile: 0.9 }, big: [{ at: W(5, 2) - 0.05, text: 'اللي بيذاكر… بيبان 📈', color: OK, top: 230, size: 92 }] },
  ],
});
