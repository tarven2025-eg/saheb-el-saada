import { describe, expect, it } from 'vitest';
import { isPositionUp, isLevelUp, certSerial } from '../../shared/promotionCert';

describe('promotion certificate triggers', () => {
  it('counts a move up the job ladder, even skipping a step', () => {
    expect(isPositionUp('waiter', 'captain')).toBe(true);
    expect(isPositionUp('busser', 'supervisor')).toBe(true);
    expect(isPositionUp('captain', 'waiter')).toBe(false);
    expect(isPositionUp('waiter', 'chef_de_partie')).toBe(false);
    expect(isPositionUp('waiter', 'waiter')).toBe(false);
    expect(isPositionUp(null, 'captain')).toBe(false);
  });
  it('counts a higher career level only', () => {
    expect(isLevelUp('junior', 'qualified')).toBe(true);
    expect(isLevelUp('senior', 'junior')).toBe(false);
    expect(isLevelUp('junior', 'junior')).toBe(false);
  });
  it('numbers certificates per year', () => expect(certSerial('2026', 7)).toBe('2026-0007'));
});
