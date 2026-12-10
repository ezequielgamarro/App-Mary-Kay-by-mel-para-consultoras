import type { Client } from '@/features/clients/domain/client';
import type { Product } from '@/features/products/domain/product';
import type { Sale } from '@/features/sales/domain/sale';

import type { ActivityGoal } from '@/features/goals/domain/activityGoal';
import type { Meeting } from '@/features/meetings/domain/meeting';

import {
  buildDailySummary,
  planMeetingNotices,
  planNotices,
  type SummaryData,
} from './dailySummary';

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

describe('metas y reuniones', () => {
  const vacio: SummaryData = { sales: [], clients: [], products: [] };
  const goal = (overrides: Partial<ActivityGoal> = {}): ActivityGoal => ({
    id: 'g1',
    creadaPor: 'yo',
    creadaPorNombre: null,
    puedeQuitar: true,
    lote: 'l1',
    tipo: 'faciales',
    titulo: null,
    periodo: 'semana',
    objetivo: 7,
    // Semana del lunes 9 al domingo 15 de noviembre de 2026.
    desde: '2026-11-09',
    hasta: '2026-11-15',
    avance: 0,
    ...overrides,
  });
  const meeting = (overrides: Partial<Meeting> = {}): Meeting => ({
    id: 'm1',
    userId: 'dire',
    titulo: 'Lanzamiento',
    descripcion: null,
    fecha: '2026-11-12',
    hora: '19:30',
    lugar: null,
    alcance: 'todo',
    ...overrides,
  });

  it('avisa si va atrasada en una meta, sin avisar el lunes', () => {
    const data = { ...vacio, goals: [goal()] };
    expect(buildDailySummary(data, '2026-11-09')).toBeNull();
    expect(buildDailySummary(data, '2026-11-12')?.body).toBe('Vas atrasada en 1 meta');
  });

  it('en los avisos de días futuros no proyecta el avance de hoy', () => {
    const data = { ...vacio, goals: [goal()] };
    // Hoy (martes 10/11) ya va atrasada: avisa hoy y no repite el dato viejo los días siguientes.
    const planned = planNotices(data, TODAY, 9, 8);
    expect(planned.map((n) => n.date)).toEqual([TODAY]);
    expect(planned[0]?.body).toBe('Vas atrasada en 1 meta');
  });

  it('no avisa de metas cumplidas', () => {
    const data = { ...vacio, goals: [goal({ avance: 7 })] };
    expect(buildDailySummary(data, '2026-11-12')).toBeNull();
  });

  it('avisa el día de la reunión sin decir el tema', () => {
    const data = { ...vacio, meetings: [meeting()] };
    expect(buildDailySummary(data, '2026-11-12')?.body).toBe('Hoy tenés reunión a las 19:30');
    expect(buildDailySummary(data, '2026-11-11')).toBeNull();
  });

  it('programa un aviso 2 horas antes de cada reunión con hora', () => {
    const notices = planMeetingNotices(
      [meeting(), meeting({ id: 'm2', hora: null }), meeting({ id: 'm3', fecha: '2026-11-30' })],
      TODAY,
      9 * 60,
    );
    expect(notices).toEqual([
      {
        date: '2026-11-12',
        hour: 17,
        minute: 30,
        title: 'Reunión de equipo',
        body: 'Hoy a las 19:30 tenés reunión. ¡Te esperamos!',
      },
    ]);
  });

  it('no programa el aviso de hoy si ya pasó', () => {
    const today = [meeting({ fecha: TODAY, hora: '10:00' })];
    expect(planMeetingNotices(today, TODAY, 9 * 60)).toEqual([]);
    expect(planMeetingNotices(today, TODAY, 7 * 60)).toHaveLength(1);
  });
});
