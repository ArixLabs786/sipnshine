import { describe, expect, it } from 'vitest';
import { cartSubtotal, deliveryFee } from '@/lib/cart-rules';

describe('Migrated drink pricing', () => {
  it('adds the original Large size supplement for each drink', () => {
    expect(cartSubtotal([{ f: 0, s: 1, q: 2 }])).toBe(15.5);
  });
  it('keeps delivery free at the original $25 threshold', () => {
    expect(deliveryFee(25)).toBe(0);
    expect(deliveryFee(24.99)).toBe(2.99);
    expect(deliveryFee(0)).toBe(0);
  });
  it('rejects invalid items before calculating totals', () => {
    expect(() => cartSubtotal([{ f: 6, s: 0, q: 1 }])).toThrow('Invalid drink');
    expect(() => cartSubtotal([{ f: 0, s: 0, q: 0 }])).toThrow('Invalid drink');
  });
});