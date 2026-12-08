/**
 * Derived (not invented) menu knowledge: every output is computed from the
 * official dataset — choices printed on the menu, "serves two" notes, and
 * name/price collisions between items.
 */
import { MENU_ITEMS, MENU_CATEGORIES, categoryById } from './data/menu2026';
import { normalizeArabic } from './arabic';
export function mergeMenu(overrides) {
    return MENU_ITEMS.map((i) => {
        const o = overrides[i.id] ?? {};
        return { ...i, override: o, effectivePrice: typeof o.price === 'number' ? o.price : i.price };
    });
}
/** Questions the waiter must ask, derived from printed choices and notes. */
export function mandatoryGuestQuestions(item, override) {
    const qs = [];
    for (const ch of item.choices ?? []) {
        qs.push(`اسأل الضيف: ${ch.labelAr}؟ (${ch.options.map((o) => o.ar).join(' / ')})`);
    }
    if (item.id === 'iced_tea')
        qs.push('اسأل الضيف عن النكهة المفضلة (النكهات المتاحة يحددها البار).');
    if (item.serves === 2)
        qs.push('نبّه الضيف أن الطبق يكفي فردين.');
    const cat = categoryById(item.categoryId);
    if (cat?.id === 'grills')
        qs.push('وضّح أن الشواية تُقدَّم مع الأطباق المصاحبة المذكورة في المنيو.');
    for (const q of override?.extraGuestQuestions ?? [])
        qs.push(q);
    return qs;
}
const STOP = new Set(['with', 'and', 'of', 'the', 'your', 'choice', '&', '-', '–', 'classic', 'mix', 'pizza', 'feteer', 'milkshake']);
const tokens = (s) => new Set(s.toLowerCase().replace(/[()’'.,]/g, ' ').split(/\s+/).filter((t) => t && !STOP.has(t)));
/** Items easily confused: same/similar names in different categories, or same price with similar names. */
export function similarItemTraps(items = MENU_ITEMS) {
    const out = [];
    const list = items.filter((i) => !i.isAddon || true);
    for (let x = 0; x < list.length; x++) {
        for (let y = x + 1; y < list.length; y++) {
            const a = list[x], b = list[y];
            const sameAr = normalizeArabic(a.nameAr) === normalizeArabic(b.nameAr);
            const ta = tokens(a.nameEn), tb = tokens(b.nameEn);
            const inter = [...ta].filter((t) => tb.has(t)).length;
            const jac = inter / (new Set([...ta, ...tb]).size || 1);
            const sameEn = a.nameEn.toLowerCase() === b.nameEn.toLowerCase();
            if (!(sameAr || sameEn || jac >= 0.6))
                continue;
            const differences = [];
            if (a.categoryId !== b.categoryId)
                differences.push(`القسم: ${categoryById(a.categoryId)?.nameAr} ↔ ${categoryById(b.categoryId)?.nameAr}`);
            if (a.price !== b.price)
                differences.push(`السعر: ${a.price} ↔ ${b.price} ج.م`);
            if ((a.descAr ?? '') !== (b.descAr ?? '') && (a.descAr || b.descAr))
                differences.push('الوصف/المكونات مختلفة');
            if ((a.serves ?? 1) !== (b.serves ?? 1))
                differences.push('عدد الأفراد مختلف');
            if (!differences.length)
                continue;
            out.push({
                a, b,
                reasonAr: sameAr || sameEn ? 'نفس الاسم في قسمين مختلفين' : 'اسمان متشابهان',
                differences,
            });
        }
    }
    return out;
}
export function itemsInCategory(categoryId) {
    return MENU_ITEMS.filter((i) => i.categoryId === categoryId);
}
export function searchMenu(query, items = MENU_ITEMS) {
    const q = normalizeArabic(query);
    if (!q)
        return items;
    return items.filter((i) => {
        const cat = categoryById(i.categoryId);
        const hay = normalizeArabic([i.nameAr, i.nameEn, i.descAr, i.descEn, cat?.nameAr, cat?.nameEn, ...(i.components ?? []).flatMap((c) => [c.ar, c.en])].join(' '));
        return q.split(' ').every((t) => hay.includes(t));
    });
}
export const FOOD_CATEGORY_IDS = MENU_CATEGORIES.filter((c) => c.group === 'food').map((c) => c.id);
