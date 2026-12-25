import { describe, expect, it } from 'vitest';
import { brandOf } from '../../shared/brand';

const LOGO = 'data:image/png;base64,AAAA', OWN = 'data:image/webp;base64,BBBB';
const rest = { name: 'مطعم الأصل', logo: LOGO, logoTone: 'light' };

describe('the name and logo people see', () => {
  it('the main branch, and any branch without a logo of its own, go by the restaurant', () => {
    const r = { name: 'مطعم الأصل', logo: LOGO, tone: 'light', own: false };
    expect(brandOf(rest)).toEqual(r);
    expect(brandOf(rest, 'saada-main', { nameAr: 'الفرع الرئيسي', logo: OWN })).toEqual(r);
    expect(brandOf(rest, 'b2', { nameAr: 'فرع المعادي' })).toEqual(r);
    expect(brandOf(rest, 'b2', undefined)).toEqual(r);
  });
  it('a branch with its own logo goes by its own name, with nothing of the restaurant', () => {
    expect(brandOf(rest, 'b2', { nameAr: 'بوبيني', logo: OWN })).toEqual({ name: 'بوبيني', logo: OWN, tone: null, own: true });
    expect(brandOf(rest, 'b2', { nameAr: 'بوبيني', logo: OWN, logoTone: 'dark' }).tone).toBe('dark');
  });
  it('anything that is not an uploaded picture is not a logo', () => {
    expect(brandOf(rest, 'b2', { nameAr: 'بوبيني', logo: 'https://example.com/x.png' }).own).toBe(false);
    expect(brandOf({ name: 'مطعم', logo: 'javascript:alert(1)', logoTone: 'red' })).toEqual({ name: 'مطعم', logo: null, tone: null, own: false });
    expect(brandOf(null)).toEqual({ name: '', logo: null, tone: null, own: false });
  });
});
