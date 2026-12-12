import { describe, expect, it } from 'vitest';
import { linesTotal, deductionReason, isDeductionType } from '../../shared/deductions';

describe('deductions', () => {
  it('prices menu lines with the share', () => {
    expect(linesTotal([{ price: 120, qty: 2 }, { price: 45, qty: 1 }], 100)).toBe(285);
    expect(linesTotal([{ price: 125, qty: 1 }], 50)).toBe(63);
  });
  it('writes a reason the employee understands', () => {
    expect(deductionReason('menu_item', [{ nameAr: 'شاي', qty: 2 }], 50, 'وقع')).toBe('صنف من المنيو: 2 × شاي (50٪ من السعر) — وقع');
    expect(deductionReason('breakage', [], 100, '')).toBe('كسر أو تلف');
  });
  it('accepts known types only', () => {
    expect(isDeductionType('walkout')).toBe(true);
    expect(isDeductionType('bonus')).toBe(false);
  });
});
