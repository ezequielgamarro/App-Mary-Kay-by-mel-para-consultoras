import { DEFAULT_DESCUENTO_PCT, isValidDescuento } from './descuento';

describe('descuento de la consultora', () => {
  it('por defecto el descuento es 30 %', () => {
    expect(DEFAULT_DESCUENTO_PCT).toBe(30);
  });

  it('acepta descuentos enteros de 0 a 60', () => {
    expect([0, 30, 60].every(isValidDescuento)).toBe(true);
    expect([-1, 61, 30.5, '30', null].some(isValidDescuento)).toBe(false);
  });
});
