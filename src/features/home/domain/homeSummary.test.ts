import { summaryFromTotals, type HomeTotals } from './homeSummary';

const TODAY = '2026-11-10';

function totals(overrides: Partial<HomeTotals> = {}): HomeTotals {
  return {
    vendidoMesCentavos: 0,
    ventasMes: 0,
    gananciaMesCentavos: 0,
    gastosMesCentavos: 0,
    porCobrarCentavos: 0,
    valorStockCentavos: 0,
    productosSinStock: 0,
    productosStockBajo: 0,
    deudoras: [],
    ...overrides,
  };
}

describe('summaryFromTotals', () => {
  it('sin datos devuelve todo en cero y sin meta', () => {
    expect(summaryFromTotals(totals(), TODAY, null)).toEqual({
      vendidoMesCentavos: 0,
      ventasMes: 0,
      gananciaMesCentavos: 0,
      gastosMesCentavos: 0,
      gananciaNetaCentavos: 0,
      meta: null,
      porCobrarCentavos: 0,
      valorStockCentavos: 0,
      productosSinStock: 0,
      productosStockBajo: 0,
      deudoras: [],
    });
  });

  it('resta los gastos de la ganancia (puede quedar negativa)', () => {
    const s = summaryFromTotals(
      totals({ gananciaMesCentavos: 100000, gastosMesCentavos: 150000 }),
      TODAY,
      null,
    );
    expect(s.gananciaNetaCentavos).toBe(-50000);
  });

  it('calcula el avance de ventas y de ganancia', () => {
    const goal = { id: 'g', mes: '2026-11-01', ventasCentavos: 1000000, gananciaCentavos: 400000 };
    const s = summaryFromTotals(
      totals({ vendidoMesCentavos: 250000, gananciaMesCentavos: 100000 }),
      TODAY,
      goal,
    );
    expect(s.meta).toEqual({
      ventasMetaCentavos: 1000000,
      ventasPct: 25,
      gananciaMetaCentavos: 400000,
      gananciaPct: 25,
    });
  });

  it('sin meta de ganancia solo informa el avance de ventas', () => {
    const goal = { id: 'g', mes: '2026-11-01', ventasCentavos: 1000000, gananciaCentavos: null };
    const s = summaryFromTotals(totals({ vendidoMesCentavos: 500000 }), TODAY, goal);
    expect(s.meta).toMatchObject({ ventasPct: 50, gananciaMetaCentavos: null, gananciaPct: null });
  });

  it('arma la nota de cada deudora según el vencimiento', () => {
    const s = summaryFromTotals(
      totals({
        deudoras: [
          { clientId: 'a', nombre: 'Ana', saldoCentavos: 1, venceEl: '2026-11-09' },
          { clientId: 'b', nombre: 'Bea', saldoCentavos: 1, venceEl: '2026-11-05' },
          { clientId: 'c', nombre: 'Caro', saldoCentavos: 1, venceEl: '2026-11-10' },
          { clientId: 'd', nombre: 'Dani', saldoCentavos: 1, venceEl: '2026-11-11' },
          { clientId: 'e', nombre: 'Eva', saldoCentavos: 1, venceEl: '2026-11-15' },
          { clientId: 'f', nombre: 'Flor', saldoCentavos: 1, venceEl: null },
        ],
      }),
      TODAY,
      null,
    );
    expect(s.deudoras.map((d) => [d.nombre, d.vencida, d.nota])).toEqual([
      ['Ana', true, 'Vencido ayer'],
      ['Bea', true, 'Vencido hace 5 días'],
      ['Caro', false, 'Vence hoy'],
      ['Dani', false, 'Vence mañana'],
      ['Eva', false, 'Vence en 5 días'],
      ['Flor', false, 'Con saldo'],
    ]);
  });
});
