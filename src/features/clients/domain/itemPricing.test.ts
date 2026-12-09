import { hasDiscount, listPriceCentavos } from './itemPricing';

describe('itemPricing', () => {
  it('usa el precio de lista guardado y detecta el descuento', () => {
    const item = { precioCentavos: 600000, precioListaCentavos: 700000 };
    expect(listPriceCentavos(item)).toBe(700000);
    expect(hasDiscount(item)).toBe(true);
  });

  it('sin precio de lista usa lo cobrado y no hay descuento', () => {
    const item = { precioCentavos: 600000, precioListaCentavos: null };
    expect(listPriceCentavos(item)).toBe(600000);
    expect(hasDiscount(item)).toBe(false);
  });

  it('lista igual a cobrado no es descuento', () => {
    expect(hasDiscount({ precioCentavos: 600000, precioListaCentavos: 600000 })).toBe(false);
  });
});
