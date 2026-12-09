import type { Product } from './product';
import { SIN_CATEGORIA, stockReport, TOP_VALOR_LIMIT } from './stockReport';

function product(overrides: Partial<Product>): Product {
  return {
    id: 'p',
    nombre: 'Producto',
    codigo: null,
    costoCentavos: 1000,
    precioCentavos: 2000,
    stock: 1,
    valorCostoCentavos: 1000,
    stockMinimo: 1,
    imagenPath: null,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

describe('stockReport', () => {
  it('suma costo, venta, ganancia y unidades solo de lo que hay en stock', () => {
    const report = stockReport([
      product({
        id: 'a',
        valorCostoCentavos: 3000,
        precioCentavos: 1500,
        stock: 3,
        stockMinimo: 0,
      }),
      product({
        id: 'b',
        valorCostoCentavos: 4000,
        precioCentavos: 3000,
        stock: 2,
        stockMinimo: 0,
      }),
      product({ id: 'c', valorCostoCentavos: 9999, precioCentavos: 9999, stock: 0 }),
    ]);
    expect(report.costoCentavos).toBe(7000);
    expect(report.ventaCentavos).toBe(10500);
    expect(report.gananciaCentavos).toBe(3500);
    expect(report.unidades).toBe(5);
    expect(report.productosConStock).toBe(2);
  });

  it('el costo es lo que se pagó lote por lote, no el costo de la próxima × unidades', () => {
    // 2 u. a $ 1.000 (35 %) y 1 u. a $ 1.400 (25 %): se pagó 3.400, aunque «la próxima» cueste 1.000.
    const report = stockReport([
      product({
        id: 'a',
        costoCentavos: 1000,
        valorCostoCentavos: 3400,
        precioCentavos: 2000,
        stock: 3,
      }),
    ]);
    expect(report.costoCentavos).toBe(3400);
    expect(report.gananciaCentavos).toBe(6000 - 3400);
    expect(report.topValor[0].costoCentavos).toBe(3400);
  });

  it('cuenta sin stock y stock bajo', () => {
    const report = stockReport([
      product({ id: 'a', stock: 0 }),
      product({ id: 'b', stock: 1, stockMinimo: 2 }),
      product({ id: 'c', stock: 5, stockMinimo: 2 }),
    ]);
    expect(report.sinStock).toBe(1);
    expect(report.stockBajo).toBe(1);
  });

  it('agrupa por categoría del catálogo y junta los cargados a mano, de mayor a menor', () => {
    const report = stockReport([
      product({ id: 'a', categoria: 'Maquillaje', valorCostoCentavos: 200, stock: 2 }),
      product({ id: 'b', categoria: 'Maquillaje', valorCostoCentavos: 100, stock: 1 }),
      product({ id: 'c', categoria: null, valorCostoCentavos: 1000, stock: 1 }),
      product({ id: 'd', categoria: 'Fragancias', valorCostoCentavos: 50, stock: 1 }),
    ]);
    expect(report.porCategoria).toEqual([
      { nombre: SIN_CATEGORIA, unidades: 1, costoCentavos: 1000 },
      { nombre: 'Maquillaje', unidades: 3, costoCentavos: 300 },
      { nombre: 'Fragancias', unidades: 1, costoCentavos: 50 },
    ]);
  });

  it(`lista hasta ${TOP_VALOR_LIMIT} productos con más plata al costo`, () => {
    const products = Array.from({ length: 7 }, (_, i) =>
      product({ id: String(i), nombre: `P${i}`, valorCostoCentavos: (i + 1) * 100, stock: 1 }),
    );
    const report = stockReport(products);
    expect(report.topValor.map((l) => l.id)).toEqual(['6', '5', '4', '3', '2']);
    expect(report.topValor[0]).toEqual({ id: '6', nombre: 'P6', stock: 1, costoCentavos: 700 });
  });

  it('sin productos devuelve todo en cero', () => {
    const report = stockReport([]);
    expect(report.costoCentavos).toBe(0);
    expect(report.porCategoria).toEqual([]);
    expect(report.topValor).toEqual([]);
  });
});
