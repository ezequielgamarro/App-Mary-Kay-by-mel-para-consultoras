import type { CatalogProduct } from '@/features/products/domain/catalog';

import {
  MAX_CATALOG_QUANTITY,
  addToCart,
  cartLines,
  catalogOrderTotals,
  setCartQuantity,
} from './catalogOrder';
import { discountForOrderTotal, nearestDiscountPct } from './discount';

function product(sku: string, precioCentavos: number, puntos: number | null): CatalogProduct {
  return {
    sku,
    nombre: `Producto ${sku}`,
    tono: null,
    categoria: 'Maquillaje',
    precioCentavos,
    puntos,
    imagenUrl: null,
    esSet: false,
    nuevo: false,
  };
}

const crema = product('1', 3_500_000, 32);
const labial = product('2', 1_999_900, 10);
const sinPuntos = product('3', 1_000_000, null);

describe('catalogOrderTotals', () => {
  it('suma unidades, puntos y precios con el descuento del pedido', () => {
    const totals = catalogOrderTotals(
      [
        { item: crema, cantidad: 2 },
        { item: labial, cantidad: 1 },
      ],
      35,
    );
    expect(totals.unidades).toBe(3);
    expect(totals.puntos).toBe(74);
    expect(totals.publicoCentavos).toBe(2 * 3_500_000 + 1_999_900);
    // 35.000 con 35 % = 22.750 (x2); 19.999 con 35 % = 12.999,35 (en centavos: 1.299.935)
    expect(totals.pagasCentavos).toBe(2 * 2_275_000 + 1_299_935);
    expect(totals.gananciaCentavos).toBe(totals.publicoCentavos - totals.pagasCentavos);
  });

  it('el descuento de un pedido no cambia con otro: se recalcula solo con el que se pasa', () => {
    const lines = [{ item: crema, cantidad: 1 }];
    expect(catalogOrderTotals(lines, 25).pagasCentavos).toBe(2_625_000);
    expect(catalogOrderTotals(lines, 45).pagasCentavos).toBe(1_925_000);
    expect(catalogOrderTotals(lines, 0).pagasCentavos).toBe(3_500_000);
  });

  it('un producto sin puntos suma 0 y un pedido vacío da todo en 0', () => {
    expect(catalogOrderTotals([{ item: sinPuntos, cantidad: 3 }], 35).puntos).toBe(0);
    expect(catalogOrderTotals([], 35)).toEqual({
      unidades: 0,
      puntos: 0,
      publicoCentavos: 0,
      pagasCentavos: 0,
      gananciaCentavos: 0,
    });
  });
});

describe('carrito', () => {
  it('suma, resta y saca al llegar a 0', () => {
    let cart = addToCart(new Map(), '1', 1);
    cart = addToCart(cart, '1', 1);
    expect(cart.get('1')).toBe(2);
    cart = addToCart(cart, '1', -1);
    expect(cart.get('1')).toBe(1);
    cart = addToCart(cart, '1', -1);
    expect(cart.has('1')).toBe(false);
  });

  it('no modifica el carrito anterior', () => {
    const before = new Map([['1', 1]]);
    setCartQuantity(before, '1', 5);
    expect(before.get('1')).toBe(1);
  });

  it('pone una cantidad, ignora lo inválido y corta en el tope', () => {
    expect(setCartQuantity(new Map(), '1', 7).get('1')).toBe(7);
    expect(setCartQuantity(new Map(), '1', 99_999).get('1')).toBe(MAX_CATALOG_QUANTITY);
    expect(setCartQuantity(new Map([['1', 2]]), '1', NaN).has('1')).toBe(false);
    expect(setCartQuantity(new Map([['1', 2]]), '1', -3).has('1')).toBe(false);
  });

  it('arma los renglones en el orden del catálogo y descarta SKU desconocidos', () => {
    const cart = new Map([
      ['2', 1],
      ['1', 3],
      ['999', 4],
    ]);
    expect(cartLines(cart, [crema, labial, sinPuntos])).toEqual([
      { item: crema, cantidad: 3 },
      { item: labial, cantidad: 1 },
    ]);
  });
});

describe('nearestDiscountPct', () => {
  it('lleva cualquier porcentaje al tramo válido más cercano', () => {
    expect(nearestDiscountPct(35)).toBe(35);
    expect(nearestDiscountPct(33)).toBe(35);
    expect(nearestDiscountPct(60)).toBe(45);
    expect(nearestDiscountPct(2)).toBe(0);
    expect(nearestDiscountPct(30)).toBe(25);
  });
});

describe('descuento según el total del pedido', () => {
  it('el total a precio de catálogo define el tramo y no depende del descuento usado', () => {
    const lines = [{ item: product('a', 10_000_000, 5), cantidad: 4 }];
    const { publicoCentavos } = catalogOrderTotals(lines, 0);
    expect(publicoCentavos).toBe(40_000_000);
    expect(discountForOrderTotal(publicoCentavos)).toBe(40);
    expect(catalogOrderTotals(lines, 45).publicoCentavos).toBe(publicoCentavos);
  });
});
