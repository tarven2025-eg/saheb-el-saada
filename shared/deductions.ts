/**
 * Deductions (خصومات): money an employee bears, apart from penalties in days.
 * - menu_item: a menu item "اتشال" on the employee (dropped, wrong order, ate it…) → billed like a guest: (price × qty − discount) + service + tax.
 * - the rest: a fixed amount the manager types (breakage, cash shortage, walk-out, lost custody, other).
 */
import { DEFAULT_BILLING_POLICY, type BillingPolicy } from './billing';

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

/** What is added to the prices. The printed menu says it (يضاف 12% خدمة و 14% ضريبة); any other menu: what its management set. */
export type AddedRates = Pick<BillingPolicy, 'serviceRatePercent' | 'taxRatePercent' | 'taxBase'>;
/** The manager may give the employee a discount on the order: none, or 10%…50%. */
export const DISCOUNT_MIN = 10;
export const DISCOUNT_MAX = 50;
export const DISCOUNT_CHOICES = [0, 10, 20, 30, 40, 50] as const;
export const validDiscount = (d: number) => d === 0 || (Number.isInteger(d) && d >= DISCOUNT_MIN && d <= DISCOUNT_MAX);
export const MAX_DEDUCTION = 100_000;

export interface DeductionLine { itemId: string; nameAr: string; price: number; qty: number }

/** Like the guest's bill: items − discount, then service, then tax on (items + service), or on the items alone where the management set it so. */
export function orderBill(lines: Pick<DeductionLine, 'price' | 'qty'>[], discount: number, rates: AddedRates = DEFAULT_BILLING_POLICY) {
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const discountAmt = subtotal * discount / 100;
  const net = subtotal - discountAmt;
  const service = net * rates.serviceRatePercent / 100;
  const tax = (rates.taxBase === 'subtotal' ? net : net + service) * rates.taxRatePercent / 100;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return { subtotal: r2(subtotal), discount: r2(discountAmt), service: r2(service), tax: r2(tax), total: Math.round(net + service + tax) };
}

/** The text the employee sees on فلوسي and his profile. */
export function deductionReason(type: DeductionType, lines: Pick<DeductionLine, 'nameAr' | 'qty'>[], discount: number, note: string, rates: AddedRates = DEFAULT_BILLING_POLICY) {
  const added = [rates.serviceRatePercent > 0 ? 'الخدمة' : '', rates.taxRatePercent > 0 ? 'الضريبة' : ''].filter(Boolean);
  const how = [added.length ? `ب${added.join(' و')}` : '', discount ? `بعد خصم ${discount}٪` : ''].filter(Boolean).join('، ');
  const head = type === 'menu_item'
    ? `${DEDUCTION_TYPES.menu_item.ar}: ${lines.map((l) => `${l.qty} × ${l.nameAr}`).join('، ')}${how ? ` (${how})` : ''}`
    : DEDUCTION_TYPES[type].ar;
  return note ? `${head} — ${note}` : head;
}
