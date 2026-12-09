import type { Client } from '@/features/clients/domain/client';
import type { Product } from '@/features/products/domain/product';
import type { Sale } from '@/features/sales/domain/sale';

import { buildDailySummary, planNotices, type SummaryData } from './dailySummary';

const TODAY = '2026-11-10';

function sale(overrides: Partial<Sale> = {}): Sale {
  return {
    id: 's1',
    clientId: 'c1',
    clientName: 'Ana',
    vendidaEl: '2026-11-01',
    venceEl: null,
    notas: null,
    estado: 'activa',
    totalCentavos: 10000,
    pagadoCentavos: 0,
    saldoCentavos: 10000,
    createdAt: '2026-11-01T10:00:00Z',
    ...overrides,
  };
}

function client(overrides: Partial<Client> = {}): Client {
  return {
    id: 'c1',
    nombre: 'Ana',
    telefono: null,
    cumpleanos: null,
    notas: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

function product(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    nombre: 'Labial',
    codigo: null,
    costoCentavos: 0,
    precioCentavos: 0,
    stock: 10,
    valorCostoCentavos: 0,
    stockMinimo: 2,
    imagenPath: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  };
}

const empty: SummaryData = { sales: [], clients: [], products: [] };

describe('buildDailySummary', () => {
  it('devuelve null si no hay nada que avisar', () => {
    expect(buildDailySummary(empty, TODAY)).toBeNull();
    expect(
      buildDailySummary(
        { sales: [sale({ venceEl: '2026-12-30' })], clients: [client()], products: [product()] },
        TODAY,
      ),
    ).toBeNull();
  });

  it('cuenta cobros vencidos y por vencer en los próximos 3 días', () => {
    const data: SummaryData = {
      ...empty,
      sales: [
        sale({ id: 'a', venceEl: '2026-11-05' }),
        sale({ id: 'b', venceEl: '2026-11-10' }),
        sale({ id: 'c', venceEl: '2026-11-13' }),
        sale({ id: 'd', venceEl: '2026-11-14' }),
      ],
    };
    expect(buildDailySummary(data, TODAY)).toEqual({
      title: 'Tu resumen de hoy',
      body: '1 cobro vencido y 2 cobros por vencer',
    });
  });

  it('ignora ventas anuladas, saldadas o sin vencimiento', () => {
    const data: SummaryData = {
      ...empty,
      sales: [
        sale({ id: 'a', venceEl: '2026-11-05', estado: 'anulada' }),
        sale({ id: 'b', venceEl: '2026-11-05', saldoCentavos: 0 }),
        sale({ id: 'c', venceEl: null }),
      ],
    };
    expect(buildDailySummary(data, TODAY)).toBeNull();
  });

  it('avisa el cumpleaños de hoy sin nombrar a la clienta', () => {
    const data: SummaryData = {
      ...empty,
      clients: [
        client({ nombre: 'Marta', cumpleanos: '2000-11-10' }),
        client({ id: 'c2', nombre: 'Otra', cumpleanos: '2000-11-11' }),
      ],
    };
    expect(buildDailySummary(data, TODAY)?.body).toBe('Hoy cumple años 1 clienta');
  });

  it('agrupa varios cumpleaños el mismo día', () => {
    const data: SummaryData = {
      ...empty,
      clients: [
        client({ cumpleanos: '2000-11-10' }),
        client({ id: 'c2', nombre: 'Lola', cumpleanos: '1990-11-10' }),
      ],
    };
    expect(buildDailySummary(data, TODAY)?.body).toBe('Hoy cumplen años 2 clientas');
  });

  it('cuenta productos con stock menor o igual al mínimo', () => {
    const data: SummaryData = {
      ...empty,
      products: [
        product({ id: 'a', stock: 2, stockMinimo: 2 }),
        product({ id: 'b', stock: 1, stockMinimo: 5 }),
        product({ id: 'c', stock: 3, stockMinimo: 2 }),
      ],
    };
    expect(buildDailySummary(data, TODAY)?.body).toBe('2 productos con stock bajo');
  });

  it('no cuenta como stock bajo un producto con stock 0 y mínimo 0, ni uno sin mínimo', () => {
    const data: SummaryData = {
      ...empty,
      products: [
        product({ id: 'a', stock: 0, stockMinimo: 0 }),
        product({ id: 'b', stock: 3, stockMinimo: 0 }),
      ],
    };
    expect(buildDailySummary(data, TODAY)?.body).toBe('1 producto sin stock');
  });

  it('usa el singular y junta todo en una línea', () => {
    const data: SummaryData = {
      sales: [sale({ venceEl: '2026-11-01' })],
      clients: [client({ nombre: 'Marta', cumpleanos: '2000-11-10' })],
      products: [product({ stock: 0, stockMinimo: 1 })],
    };
    expect(buildDailySummary(data, TODAY)?.body).toBe(
      '1 cobro vencido, hoy cumple años 1 clienta y 1 producto sin stock',
    );
  });
});

describe('planNotices', () => {
  const data: SummaryData = {
    ...empty,
    clients: [client({ nombre: 'Marta', cumpleanos: '2000-11-12' })],
  };

  it('arma un aviso por cada día con novedades dentro de los próximos 7 días', () => {
    const planned = planNotices(data, TODAY, 9, 8);
    expect(planned).toEqual([
      {
        date: '2026-11-12',
        hour: 9,
        title: 'Tu resumen de hoy',
        body: 'Hoy cumple años 1 clienta',
      },
    ]);
  });

  it('no agenda hoy si la hora del aviso ya pasó', () => {
    const todayData: SummaryData = {
      ...empty,
      clients: [client({ cumpleanos: '2000-11-10' })],
    };
    expect(planNotices(todayData, TODAY, 9, 9)).toEqual([]);
    expect(planNotices(todayData, TODAY, 9, 8)).toHaveLength(1);
  });

  it('no mira más allá de 7 días', () => {
    const far: SummaryData = { ...empty, clients: [client({ cumpleanos: '2000-11-17' })] };
    expect(planNotices(far, TODAY, 9, 0)).toEqual([]);
  });
});

describe('buildDailySummary: programas', () => {
  const vacio: SummaryData = { sales: [], clients: [], products: [] };
  const conRacha = (pedidoEl: string) => ({
    pedidoEl,
    estado: 'recibido' as const,
    puntos: 300,
    descuentoPct: 35 as const,
  });

  it('a pocos días de fin de mes recuerda la racha del Círculo Rosa', () => {
    const data = { ...vacio, orders: [conRacha('2026-10-05')] };
    expect(buildDailySummary(data, '2026-11-27')?.body).toBe(
      'Quedan 3 días para tu pedido con descuento del Círculo Rosa',
    );
    expect(buildDailySummary(data, '2026-11-30')?.body).toBe(
      'Hoy es el último día para tu pedido con descuento del Círculo Rosa',
    );
    expect(buildDailySummary(data, '2026-11-20')).toBeNull();
  });

  it('si este mes ya pidió con descuento, no molesta', () => {
    const data = { ...vacio, orders: [conRacha('2026-10-05'), conRacha('2026-11-02')] };
    expect(buildDailySummary(data, '2026-11-28')).toBeNull();
  });

  it('en la última semana del trimestre dice cuánto falta para el próximo nivel', () => {
    const data = { ...vacio, orders: [{ ...conRacha('2026-12-02'), puntos: 3000 }] };
    expect(buildDailySummary(data, '2026-12-26')?.body).toBe(
      'Te faltan 600 puntos para Zafiro antes del cierre del trimestre',
    );
  });
});
