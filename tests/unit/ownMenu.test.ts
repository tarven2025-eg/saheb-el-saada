/** Nothing of the printed (Saheb El Saada) menu may reach another restaurant, or a branch with a menu of its own. */
import { describe, it, expect } from 'vitest';
import { MENU_ITEMS, isPrintedMenu, menuName } from '../../shared/data/menu2026';
import { upsellCases } from '../../shared/upsell';
import { generateMenuQuestions } from '../../shared/menuQuestions';
import { ingredientQuestions } from '../../shared/ingredients';
import { factoryQuestions } from '../../shared/questionFactory';
import { staffAnswer } from '../../shared/staffHelper';
import { similarItemTraps } from '../../shared/menuInsights';
import { pickNudge } from '../../shared/nudges';
import { bankOf, mulberry32, type Question } from '../../shared/exam';
import { withOwnMenu, type OwnSection } from './withOwnMenu';

const OPENING: OwnSection[] = [['cold', 'مقبلات باردة', 'Cold starters', 'food'], ['mains', 'الطبق الرئيسي', 'Main course', 'food'], ['sweet_end', 'الحلو', 'Dessert', 'food'], ['house', 'مشروبات الدار', 'House drinks', 'drinks']];
const PRINTED = MENU_ITEMS.map((i) => i.nameAr).filter((x) => x.length > 5);

describe('the upsell exercise', () => {
  it('keeps the three situations of the printed menu', () => {
    const cases = upsellCases(mulberry32(1));
    const p = (id: string) => MENU_ITEMS.find((i) => i.id === id)!;
    expect(cases.map((c) => c.situation)).toEqual([`ضيف طلب "${p('single_espresso').nameAr}" (${p('single_espresso').price} ج.م).`, 'طاولة 4 أفراد انتهت من الشواية وتنتظر الفاتورة.', `ضيف طلب "${p('nutella_banana_feteer').nameAr}".`]);
    for (const c of cases) expect(c.options.filter((o) => o.best)).toHaveLength(1);
  });
  it('is built from the dishes of any other menu', () => withOwnMenu(OPENING, () => {
    for (let s = 1; s <= 30; s++) {
      const cases = upsellCases(mulberry32(s));
      expect(cases).toHaveLength(3);
      const dishes = new Set(MENU_ITEMS.map((i) => i.nameAr));
      const best = cases.map((c) => c.options.find((o) => o.best)!.t);
      expect(best[0]).toMatch(/مشروبات الدار \d ولا مشروبات الدار \d/); expect(best[1]).toMatch(/الحلو \d ولا الحلو \d/); expect(best[2]).toMatch(/مقبلات باردة \d/);
      expect(dishes.has(/"(.+?)"/.exec(cases[0].situation)![1])).toBe(true);
      const text = JSON.stringify(cases);
      expect(PRINTED.filter((x) => text.includes(x))).toEqual([]);
      expect(text).not.toMatch(/ج\.م|undefined/);
    }
  }));
  it('works with a short menu and with none', async () => {
    await withOwnMenu([['mains', 'الأطباق', 'Mains', 'food'], ['bev', 'المشروبات', 'Beverages', 'drinks']], () => expect(upsellCases(mulberry32(3))).toHaveLength(1));
    await withOwnMenu([['mains', 'الأطباق', 'Mains', 'food']], () => expect(upsellCases(mulberry32(3))).toEqual([]));
    await withOwnMenu([], () => expect(upsellCases(mulberry32(3))).toEqual([]));
  });
});

describe('texts about the menu', () => {
  it('a question says which menu it came from', async () => {
    expect(isPrintedMenu()).toBe(true);
    expect(generateMenuQuestions()[0].reference).toContain('منيو 2026');
    await withOwnMenu(OPENING, () => {
      expect(menuName()).toBe('المنيو');
      const qs = [...generateMenuQuestions(), ...ingredientQuestions()];
      expect(qs.length).toBeGreaterThan(0);
      expect(qs.filter((q) => JSON.stringify(q).includes('2026'))).toEqual([]);
    });
    expect(isPrintedMenu()).toBe(true);
  });
  it('general questions never quote a price of the printed menu', () => {
    const general = factoryQuestions().filter((q) => !q.menuItemId && q.competency !== 'menu');
    expect(general.length).toBeGreaterThan(500);
    expect(general.filter((q) => /حسب المنيو|صاحب السعادة/.test(JSON.stringify(q))).map((q) => q.id)).toEqual([]);
  });
  it('two dishes are not told apart by a price that is not printed', () => withOwnMenu(OPENING, () => {
    const [a, b] = MENU_ITEMS; b.nameAr = a.nameAr; b.price = 90;
    expect(similarItemTraps(MENU_ITEMS).flatMap((t) => t.differences).join()).not.toContain('السعر');
  }));
  it('nobody is asked the price of a dish that has none', () => {
    const about = (itemPriced?: boolean) => Array.from({ length: 60 }, (_, d) => pickNudge({ firstName: 'سيد', streak: 0, studiedToday: false, dueCards: 0, weekLeft: 0, itemName: 'محار', itemPriced }, d).body).join();
    expect(about()).toContain('سعر "محار"');
    expect(about(false)).toContain('محار'); expect(about(false)).not.toContain('سعر');
  });
});

describe('the question bank', () => {
  const q = (id: string, more: Partial<Question> = {}) => ({ id, ...more }) as Question;
  const all = [q('general'), q('main_dish', { menuItemId: 'single_espresso' }), q('gone', { menuItemId: 'no_such_dish' }), q('b2__general', { branchId: 'b2' }), q('b2__dish', { branchId: 'b2', menuItemId: 'mains_1' }), q('b2__old', { branchId: 'b2', menuItemId: 'opening_1' }), q('b3__dish', { branchId: 'b3', menuItemId: 'mains_1' })];
  const ids = (own: string | null) => bankOf(all, own, MENU_ITEMS).map((x) => x.id);
  it('of the main branch holds no question of a branch with its own menu, and the other way round', async () => {
    expect(ids(null)).toEqual(['general', 'main_dish']);
    await withOwnMenu(OPENING, () => expect(ids('b2')).toEqual(['b2__general', 'b2__dish']));
    await withOwnMenu([], () => expect(ids('b2')).toEqual(['b2__general']));
  });
  it('of the printed menu keeps every generated question', () => {
    const generated = generateMenuQuestions();
    expect(bankOf(generated, null, MENU_ITEMS)).toHaveLength(generated.length);
  });
});

describe('the staff assistant tells the service and tax of the branch', () => {
  const ask = (q: string, billing?: object) => staffAnswer(q, { firstName: 'سيد', billing }).text;
  it('printed menu: the printed note', () => {
    expect(ask('الضريبة كام؟', { serviceRatePercent: 5, taxRatePercent: 5 })).toMatch(/12% خدمة و 14% ضريبة.*رسوم الحفلة/);
  });
  it('another menu: what the management set', () => withOwnMenu(OPENING, () => {
    MENU_ITEMS[0].price = 200;
    expect(ask('الضريبة كام؟', { serviceRatePercent: 10, taxRatePercent: 14, showFeePerPerson: null })).toBe('يضاف 10% خدمة و 14% ضريبة.');
    expect(ask('رسوم الحفلة كام؟', { serviceRatePercent: 0, taxRatePercent: 14, showFeePerPerson: 150 })).toBe('يضاف 14% ضريبة. ورسوم الحفلة 150 ج.م لكل فرد.');
    expect(ask('الضريبة كام؟', { serviceRatePercent: 0, taxRatePercent: 0 })).toBe('مفيش خدمة ولا ضريبة بتتضاف على الأسعار.');
    expect(ask('سعر مقبلات باردة 1 كام؟', { serviceRatePercent: 10, taxRatePercent: 14 })).toMatch(/200 ج\.م[^]*يضاف 10% خدمة و 14% ضريبة/);
    expect(ask('سعر مشروبات الدار 2 كام؟', { serviceRatePercent: 10, taxRatePercent: 14 })).not.toContain('يضاف');
    expect(ask('سعر السوشي سالمون', {})).not.toContain('2026');
  }));
});
