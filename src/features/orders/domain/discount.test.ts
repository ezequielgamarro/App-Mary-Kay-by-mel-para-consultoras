import { discountForOrderTotal, nextDiscountTier } from './discount';

describe('discountForOrderTotal', () => {
  it.each([
    [0, 0],
    [21_499_999, 0],
    [21_500_000, 35],
    [36_999_999, 35],
    [37_000_000, 40],
    [75_999_999, 40],
    [76_000_000, 45],
    [200_000_000, 45],
  ])('con %i centavos da %i %%', (total, pct) => {
    expect(discountForOrderTotal(total)).toBe(pct);
  });
});

describe('nextDiscountTier', () => {
  it('dice el próximo tramo y cuánto falta', () => {
    expect(nextDiscountTier(0)).toEqual({ pct: 35, faltaCentavos: 21_500_000 });
    expect(nextDiscountTier(21_499_999)).toEqual({ pct: 35, faltaCentavos: 1 });
    expect(nextDiscountTier(21_500_000)).toEqual({ pct: 40, faltaCentavos: 15_500_000 });
    expect(nextDiscountTier(36_999_999)).toEqual({ pct: 40, faltaCentavos: 1 });
    expect(nextDiscountTier(37_000_000)).toEqual({ pct: 45, faltaCentavos: 39_000_000 });
    expect(nextDiscountTier(75_999_999)).toEqual({ pct: 45, faltaCentavos: 1 });
  });

  it('devuelve null si ya está en el tramo más alto', () => {
    expect(nextDiscountTier(76_000_000)).toBeNull();
    expect(nextDiscountTier(90_000_000)).toBeNull();
  });
});
