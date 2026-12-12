/**
 * Deductions (خصومات): money an employee bears, apart from penalties in days.
 * - menu_item: a menu item "اتشال" on the employee (dropped, wrong order, ate it…) → menu price × qty × share.
 * - the rest: a fixed amount the manager types (breakage, cash shortage, walk-out, lost custody, other).
 */
export type DeductionType = 'menu_item' | 'breakage' | 'cash_shortage' | 'walkout' | 'lost_custody' | 'other';

export const DEDUCTION_TYPES: Record<DeductionType, { ar: string; hint: string }> = {
  menu_item: { ar: 'صنف من المنيو', hint: 'صنف اتشال على الموظف: وقع، اتعمل غلط، اترجع، أو اتاخد من غير بون' },
  breakage: { ar: 'كسر أو تلف', hint: 'أطباق، كاسات، فناجين أو أي أداة اتكسرت' },
  cash_shortage: { ar: 'عجز في الفلوس', hint: 'عجز في الكاشير أو في فلوس الترابيزة' },
  walkout: { ar: 'زبون مشي من غير ما يدفع', hint: 'الحساب اتشال على الموظف المسؤول عن الترابيزة' },
  lost_custody: { ar: 'عهدة ضايعة', hint: 'يونيفورم، أداة، أو أي حاجة متسلمة للموظف' },
  other: { ar: 'سبب تاني', hint: 'اكتب السبب بالتفصيل' },
};
export const isDeductionType = (t: unknown): t is DeductionType => typeof t === 'string' && t in DEDUCTION_TYPES;

/** How much of the menu price the employee pays. */
export const DEDUCTION_SHARES = [100, 50] as const;
export const MAX_DEDUCTION = 100_000;

export interface DeductionLine { itemId: string; nameAr: string; price: number; qty: number }

export const linesTotal = (lines: Pick<DeductionLine, 'price' | 'qty'>[], share: number) =>
  Math.round(lines.reduce((s, l) => s + l.price * l.qty, 0) * share / 100);

/** The text the employee sees on فلوسي and his profile. */
export function deductionReason(type: DeductionType, lines: Pick<DeductionLine, 'nameAr' | 'qty'>[], share: number, note: string) {
  const head = type === 'menu_item'
    ? `${DEDUCTION_TYPES.menu_item.ar}: ${lines.map((l) => `${l.qty} × ${l.nameAr}`).join('، ')}${share !== 100 ? ` (${share}٪ من السعر)` : ''}`
    : DEDUCTION_TYPES[type].ar;
  return note ? `${head} — ${note}` : head;
}
