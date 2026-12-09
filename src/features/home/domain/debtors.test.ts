import type { Sale } from '@/features/sales/domain/sale';

import { debtNote, debtorsFromSales, debtSummary, HOME_DEBTORS_LIMIT, totalDebt } from './debtors';

const TODAY = '2026-11-04';

function sale(overrides: Partial<Sale> = {}): Sale {
  return {
    id: 's1',
    clientId: 'c1',
    clientName: 'Marta',
    vendidaEl: '2026-10-01',
    venceEl: null,
    notas: null,
    estado: 'activa',
    totalCentavos: 100000,
    pagadoCentavos: 0,
    saldoCentavos: 100000,
    createdAt: '',
    ...overrides,
  };
}

describe('HOME_DEBTORS_LIMIT', () => {
  it('el inicio muestra como máximo 3 clientas', () => {
    expect(HOME_DEBTORS_LIMIT).toBe(3);
  });
});

describe('debtNote', () => {
  it('describe el vencimiento', () => {
    expect(debtNote(null, false, TODAY)).toBe('Con saldo');
    expect(debtNote('2026-11-01', true, TODAY)).toBe('Vencido hace 3 días');
    expect(debtNote('2026-11-03', true, TODAY)).toBe('Vencido ayer');
    expect(debtNote('2026-11-04', false, TODAY)).toBe('Vence hoy');
    expect(debtNote('2026-11-05', false, TODAY)).toBe('Vence mañana');
    expect(debtNote('2026-11-06', false, TODAY)).toBe('Vence en 2 días');
  });
});

describe('debtorsFromSales', () => {
  it('suma el saldo por clienta y toma el vencimiento más próximo', () => {
    const result = debtorsFromSales(
      [
        sale({ id: 'a', saldoCentavos: 100000, venceEl: '2026-11-20' }),
        sale({ id: 'b', saldoCentavos: 50000, venceEl: '2026-11-10' }),
        sale({ id: 'c', saldoCentavos: 25000, venceEl: null }),
      ],
      TODAY,
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      clientId: 'c1',
      saldoCentavos: 175000,
      venceEl: '2026-11-10',
      vencida: false,
      nota: 'Vence en 6 días',
    });
  });

  it('marca vencidas y las ordena primero, después por monto y por nombre', () => {
    const result = debtorsFromSales(
      [
        sale({ id: '1', clientId: 'a', clientName: 'Ana', saldoCentavos: 900000 }),
        sale({
          id: '2',
          clientId: 'b',
          clientName: 'Bea',
          saldoCentavos: 10000,
          venceEl: '2026-11-01',
        }),
        sale({ id: '3', clientId: 'c', clientName: 'Zoe', saldoCentavos: 500000 }),
        sale({ id: '4', clientId: 'd', clientName: 'Cora', saldoCentavos: 500000 }),
      ],
      TODAY,
    );
    expect(result.map((d) => d.nombre)).toEqual(['Bea', 'Ana', 'Cora', 'Zoe']);
    expect(result[0]).toMatchObject({ vencida: true, nota: 'Vencido hace 3 días' });
  });

  it('un vencimiento igual a hoy no está vencido', () => {
    const [d] = debtorsFromSales([sale({ venceEl: TODAY })], TODAY);
    expect(d).toMatchObject({ vencida: false, nota: 'Vence hoy' });
  });

  it('mezcla ventas con y sin vencimiento de la misma clienta', () => {
    const [d] = debtorsFromSales(
      [
        sale({ id: 'a', venceEl: null }),
        sale({ id: 'b', venceEl: '2026-11-01' }),
        sale({ id: 'c', venceEl: null }),
      ],
      TODAY,
    );
    expect(d).toMatchObject({ venceEl: '2026-11-01', vencida: true });
  });

  it('desempata por nombre respetando acentos', () => {
    const result = debtorsFromSales(
      [
        sale({ id: '1', clientId: 'a', clientName: 'Zoe' }),
        sale({ id: '2', clientId: 'b', clientName: 'Álvarez' }),
        sale({ id: '3', clientId: 'c', clientName: 'Beatriz' }),
      ],
      TODAY,
    );
    expect(result.map((d) => d.nombre)).toEqual(['Álvarez', 'Beatriz', 'Zoe']);
  });

  it('excluye ventas sin clienta, anuladas y sin saldo', () => {
    const result = debtorsFromSales(
      [
        sale({ id: '1', clientId: null, clientName: null }),
        sale({ id: '2', estado: 'anulada' }),
        sale({ id: '3', saldoCentavos: 0, pagadoCentavos: 100000 }),
      ],
      TODAY,
    );
    expect(result).toEqual([]);
  });
});

describe('totalDebt', () => {
  it('suma lo que deben todas', () => {
    expect(
      totalDebt(
        debtorsFromSales(
          [sale({ saldoCentavos: 100 }), sale({ id: 'x', clientId: 'c2', saldoCentavos: 250 })],
          TODAY,
        ),
      ),
    ).toBe(350);
  });
});

describe('debtSummary', () => {
  it('separa lo vencido, lo que vence en 7 días y el resto', () => {
    const debtors = debtorsFromSales(
      [
        sale({ id: '1', clientId: 'a', saldoCentavos: 100, venceEl: '2026-11-01' }),
        sale({ id: '2', clientId: 'a', saldoCentavos: 50, venceEl: '2026-11-11' }),
        sale({ id: '3', clientId: 'b', saldoCentavos: 30, venceEl: '2026-11-12' }),
        sale({ id: '4', clientId: 'c', saldoCentavos: 20, venceEl: null }),
      ],
      TODAY,
    );
    expect(debtSummary(debtors)).toEqual({
      totalCentavos: 200,
      clientas: 3,
      vencidoCentavos: 100,
      clientasVencidas: 1,
      porVencerCentavos: 50,
      restoCentavos: 50,
    });
  });

  it('sin deudoras devuelve todo en cero', () => {
    expect(debtSummary([])).toMatchObject({ totalCentavos: 0, clientas: 0, restoCentavos: 0 });
  });
});
