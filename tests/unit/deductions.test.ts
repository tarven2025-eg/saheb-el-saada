import { describe, expect, it } from 'vitest';
import { orderBill, deductionReason, isDeductionType, validDiscount } from '../../shared/deductions';

describe('deductions', () => {
  it('bills menu items like a guest: discount, then 12% service, then 14% tax', () => {
    // 100 → +12 service → 112 → +15.68 tax → 127.68 → 128
    expect(orderBill([{ price: 50, qty: 2 }], 0)).toMatchObject({ subtotal: 100, service: 12, tax: 15.68, total: 128 });
    // 200 − 50% = 100 → 128
    expect(orderBill([{ price: 200, qty: 1 }], 50)).toMatchObject({ discount: 100, total: 128 });
  });
  it('uses the service and tax of the branch when its menu is not the printed one', () => {
    const line = [{ price: 200, qty: 1 }];
    expect(orderBill(line, 0, { serviceRatePercent: 0, taxRatePercent: 14, taxBase: 'subtotal_plus_service' })).toMatchObject({ service: 0, tax: 28, total: 228 });
    expect(orderBill(line, 0, { serviceRatePercent: 10, taxRatePercent: 14, taxBase: 'subtotal' })).toMatchObject({ service: 20, tax: 28, total: 248 });
    const none = { serviceRatePercent: 0, taxRatePercent: 0, taxBase: 'subtotal' } as const;
    expect(orderBill(line, 10, none)).toMatchObject({ service: 0, tax: 0, total: 180 });
    expect(deductionReason('menu_item', [{ nameAr: 'بط', qty: 1 }], 0, '', none)).toBe('صنف من المنيو: 1 × بط');
    expect(deductionReason('menu_item', [{ nameAr: 'بط', qty: 1 }], 10, '', { ...none, taxRatePercent: 14 })).toBe('صنف من المنيو: 1 × بط (بالضريبة، بعد خصم 10٪)');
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
