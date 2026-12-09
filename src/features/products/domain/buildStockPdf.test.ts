import type { Product } from './product';
import { buildStockPdf } from './buildStockPdf';

const make = (over: Partial<Product>): Product => ({
  id: '1',
  nombre: 'Crema',
  codigo: null,
  costoCentavos: 100000,
  precioCentavos: 200000,
  stock: 5,
  valorCostoCentavos: 500000,
  stockMinimo: 2,
  imagenPath: null,
  createdAt: '',
  updatedAt: '',
  ...over,
});

describe('buildStockPdf', () => {
  const html = buildStockPdf(
    [
      make({}),
      make({ id: '2', nombre: '<b>Labial</b>', stock: 1, valorCostoCentavos: 100000 }),
      make({ id: '3', stock: 0, valorCostoCentavos: 0 }),
    ],
    '2026-01-05',
  );
  it('arma la tabla con valores y el total a costo', () => {
    expect(html).toContain('Valor a costo');
    expect(html).toContain('$ 5.000'); // lo que se pagó por las 5 unidades
    expect(html).toContain('Valor total del stock a costo');
    expect(html).toContain('$ 6.000'); // 5.000 + 1.000 + 0
  });
  it('muestra la fecha en formato es-AR', () => {
    expect(html).toContain('05/01/2026 · 3 productos');
  });
  it('marca stock bajo y sin stock, y escapa el nombre', () => {
    expect(html).toContain('(stock bajo)');
    expect(html).toContain('(sin stock)');
    expect(html).toContain('&lt;b&gt;Labial');
    expect(html).not.toContain('<b>Labial');
  });
});
