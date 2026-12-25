/**
 * The situations of «محاكي البيع الإضافي», from the menu in use: the printed menu keeps its three; another
 * restaurant, or a branch with a menu of its own, practises on its own dishes.
 */
import { MENU_CATEGORIES, MENU_ITEMS, isPrintedMenu, type MenuCategory } from './data/menu2026';
import { SWEETS, sectionWords } from './positionFocus';
import { shuffle } from './exam';

export interface UpsellOption { t: string; best: boolean; why: string }
export interface UpsellCase { situation: string; options: UpsellOption[] }

const STARTERS = /مقبل|سلط|شورب|فاتح|بداي|مشارك|starter|appeti|salad|soup|mezz|sharing|to share/i;

function printedCases(): UpsellCase[] {
  const p = (id: string) => MENU_ITEMS.find((i) => i.id === id)!;
  return [
    { situation: `ضيف طلب "${p('single_espresso').nameAr}" (${p('single_espresso').price} ج.م).`, options: [
      { t: `"تحبها ${p('double_espresso').nameAr}؟" (${p('double_espresso').price} ج.م)`, best: true, why: 'ترقية صغيرة لنفس الاختيار (Upgrade).' },
      { t: '"عايز حاجة تانية؟"', best: false, why: 'سؤال مغلق يسهل رفضه.' },
      { t: 'ترشيح طبق رئيسي كبير', best: false, why: 'لا يناسب احتياج الضيف الحالي.' } ] },
    { situation: 'طاولة 4 أفراد انتهت من الشواية وتنتظر الفاتورة.', options: [
      { t: `"تحبوا تختموا بـ ${p('om_ali_classic').nameAr} ولا ${p('cheesecake').nameAr}؟"`, best: true, why: 'اختيار بين بديلين في لحظة مناسبة.' },
      { t: 'تقديم الفاتورة فورًا دون عرض شيء', best: false, why: 'فرصة بيع ضائعة إن لم يكن الضيف مستعجلًا.' },
      { t: '"عندنا حلويات كتير، شوفوا المنيو"', best: false, why: 'لا يساعد الضيف على القرار.' } ] },
    { situation: `ضيف طلب "${p('nutella_banana_feteer').nameAr}".`, options: [
      { t: `"تحب نضيف ${p('addon_sf_ishta').nameAr} عليها؟" (+${p('addon_sf_ishta').price} ج.م)`, best: true, why: 'إضافة مكملة من قائمة الإضافات الرسمية (Add-on).' },
      { t: 'اقتراح تغيير الطلب لفطيرة أغلى', best: false, why: 'يغيّر اختيار الضيف بدل تكميله.' },
      { t: 'عدم اقتراح شيء', best: false, why: 'لا يوجد ضغط في عرض إضافة مناسبة بلطف.' } ] },
  ];
}

/** None while the menu is empty (a branch that is not set up yet). */
export function upsellCases(rand: () => number): UpsellCase[] {
  if (isPrintedMenu()) return printedCases();
  const names = (test: (c: MenuCategory) => boolean) => {
    const ids = new Set(MENU_CATEGORIES.filter(test).map((c) => c.id));
    return shuffle(MENU_ITEMS.filter((i) => !i.isAddon && ids.has(i.categoryId)).map((i) => i.nameAr), rand);
  };
  const sweet = (c: MenuCategory) => c.group === 'food' && SWEETS.test(sectionWords(c));
  const starter = (c: MenuCategory) => c.group === 'food' && !sweet(c) && STARTERS.test(sectionWords(c));
  const drinks = names((c) => c.group === 'drinks'), starters = names(starter);
  const [dish] = [...names((c) => c.group === 'food' && !sweet(c) && !starter(c)), ...starters];
  const last = [...names(sweet), ...drinks.slice(2)].slice(0, 2); // one sweet only: the other choice is a drink
  const out: UpsellCase[] = [];
  if (dish && drinks.length) out.push({ situation: `ضيف طلب "${dish}" ولسه ما طلبش حاجة يشربها.`, options: [
    { t: `"تحب معاه ${drinks.slice(0, 2).join(' ولا ')}؟"`, best: true, why: 'اقتراح محدد من المنيو بيكمّل اللي طلبه.' },
    { t: '"عايز تشرب حاجة؟"', best: false, why: 'سؤال مغلق يسهل رفضه.' },
    { t: 'ترشيح طبق رئيسي تاني أكبر', best: false, why: 'لا يناسب احتياج الضيف الحالي.' } ] });
  if (last.length === 2) out.push({ situation: 'طاولة 4 أفراد خلصت الأكل وتنتظر الفاتورة.', options: [
    { t: `"تحبوا تختموا بـ ${last[0]} ولا ${last[1]}؟"`, best: true, why: 'اختيار بين بديلين في لحظة مناسبة.' },
    { t: 'تقديم الفاتورة فورًا دون عرض شيء', best: false, why: 'فرصة بيع ضائعة إن لم يكن الضيف مستعجلًا.' },
    { t: '"عندنا حاجات كتير، شوفوا المنيو"', best: false, why: 'لا يساعد الضيف على القرار.' } ] });
  const share = starters.find((x) => x !== dish);
  if (share) out.push({ situation: 'طاولة 3 أفراد طلبت الأطباق الرئيسية ولسه قدامها وقت.', options: [
    { t: `"تحبوا تبدأوا بـ ${share} تتشاركوا فيه على ما الأكل يجهز؟"`, best: true, why: 'إضافة بتكمّل الطلب وبتخلّي الانتظار أخف.' },
    { t: 'اقتراح تغيير الطلب لأطباق أغلى', best: false, why: 'يغيّر اختيار الضيف بدل تكميله.' },
    { t: 'عدم اقتراح شيء', best: false, why: 'لا يوجد ضغط في عرض إضافة مناسبة بلطف.' } ] });
  return out;
}
