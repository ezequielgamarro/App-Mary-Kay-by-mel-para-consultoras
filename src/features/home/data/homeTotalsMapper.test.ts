import { toHomeTotals } from './homeTotalsMapper';

const row = {
  vendido_mes: 13000,
  ventas_mes: 2,
  ganancia_mes: 2400,
  gastos_mes: 700,
  por_cobrar: 12000,
  valor_stock: 10600,
  productos_sin_stock: 1,
  productos_stock_bajo: 1,
  deudoras: [{ client_id: 'c1', nombre: 'Ana', saldo: 3000, vence_el: '2026-12-10' }],
};

it('traduce la respuesta de home_summary', () => {
  expect(toHomeTotals(row)).toEqual({
    vendidoMesCentavos: 13000,
    ventasMes: 2,
    gananciaMesCentavos: 2400,
    gastosMesCentavos: 700,
    porCobrarCentavos: 12000,
    valorStockCentavos: 10600,
    productosSinStock: 1,
    productosStockBajo: 1,
    deudoras: [{ clientId: 'c1', nombre: 'Ana', saldoCentavos: 3000, venceEl: '2026-12-10' }],
  });
});

it('acepta montos que llegan como texto (bigint)', () => {
  expect(toHomeTotals({ ...row, vendido_mes: '13000' })?.vendidoMesCentavos).toBe(13000);
});

it('devuelve null si la forma no es la esperada', () => {
  expect(toHomeTotals(null)).toBeNull();
  expect(toHomeTotals({ ...row, deudoras: 'x' })).toBeNull();
});
