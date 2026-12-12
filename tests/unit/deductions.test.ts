import { describe, expect, it } from 'vitest';
import { orderBill, deductionReason, isDeductionType, validDiscount } from '../../shared/deductions';

describe('deductions', () => {
  it('bills menu items like a guest: discount, then 12% service, then 14% tax', () => {
    // 100 → +12 service → 112 → +15.68 tax → 127.68 → 128
    expect(orderBill([{ price: 50, qty: 2 }], 0)).toMatchObject({ subtotal: 100, service: 12, tax: 15.68, total: 128 });
    // 200 − 50% = 100 → 128
    expect(orderBill([{ price: 200, qty: 1 }], 50)).toMatchObject({ discount: 100, total: 128 });
  });
  it('allows a discount of 0 or 10…50%', () => {
    expect([0, 10, 25, 50].every(validDiscount)).toBe(true);
    expect([5, 60, 12.5, -10].some(validDiscount)).toBe(false);
  });
  it('writes a reason the employee understands', () => {
    expect(deductionReason('menu_item', [{ nameAr: 'شاي', qty: 2 }], 20, 'وقع')).toBe('صنف من المنيو: 2 × شاي (بالخدمة والضريبة، بعد خصم 20٪) — وقع');
    expect(deductionReason('breakage', [], 100, '')).toBe('كسر أو تلف');
  });
  it('accepts known types only', () => {
    expect(isDeductionType('walkout')).toBe(true);
    expect(isDeductionType('bonus')).toBe(false);
  });
});
