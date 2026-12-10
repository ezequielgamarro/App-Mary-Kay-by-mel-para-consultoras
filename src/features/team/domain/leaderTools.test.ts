import {
  countWithoutData,
  lastOrderText,
  membersToReactivate,
  reactivationMessage,
  teamReportHtml,
  teamReportTotals,
  topByPoints,
  topBySales,
} from './leaderTools';
import type { TeamMember } from './team';

function member(overrides: Partial<TeamMember> = {}): TeamMember {
  return {
    id: 'm1',
    nombre: 'Beti',
    comparte: true,
    ventasMesCentavos: 100000,
    cantidadVentas: 1,
    metaVentasCentavos: null,
    puntosMes: 500,
    nivel: 1,
    patrocinadoraId: null,
    pedidosMes: 1,
    descuentoMes: null,
    ultimoPedidoEl: '2026-12-03',
    ...overrides,
  };
}

const TODAY = '2026-12-10';

describe('membersToReactivate', () => {
  it('el 1° del mes pasado todavía cuenta como activa; el último día del anterior no', () => {
    const activa = member({ id: 'a', ultimoPedidoEl: '2026-11-01' });
    const inactiva = member({ id: 'b', ultimoPedidoEl: '2026-10-31' });
    expect(membersToReactivate([activa, inactiva], TODAY).map((m) => m.id)).toEqual(['b']);
  });

  it('sin pedidos (null) va a reactivar y primero; después, la que hace más que no pide', () => {
    const vieja = member({ id: 'v', nombre: 'Vieja', ultimoPedidoEl: '2026-08-15' });
    const reciente = member({ id: 'r', nombre: 'Reciente', ultimoPedidoEl: '2026-10-20' });
    const nunca = member({ id: 'n', nombre: 'Nunca', ultimoPedidoEl: null });
    expect(membersToReactivate([reciente, vieja, nunca], TODAY).map((m) => m.id)).toEqual([
      'n',
      'v',
      'r',
    ]);
  });

  it('las que no comparten o no tienen datos quedan aparte', () => {
    const noComparte = member({
      id: 'x',
      comparte: false,
      ventasMesCentavos: null,
      ultimoPedidoEl: null,
    });
    const sinDatos = member({ id: 'y', ventasMesCentavos: null, ultimoPedidoEl: null });
    const ok = member({ id: 'z', ultimoPedidoEl: null });
    expect(membersToReactivate([noComparte, sinDatos, ok], TODAY).map((m) => m.id)).toEqual(['z']);
    expect(countWithoutData([noComparte, sinDatos, ok])).toBe(2);
  });

  it('cruza el año: en enero el mes pasado es diciembre', () => {
    const m = member({ ultimoPedidoEl: '2026-12-01' });
    expect(membersToReactivate([m], '2027-01-15')).toEqual([]);
    expect(membersToReactivate([m], '2027-02-01')).toEqual([m]);
  });
});

describe('textos', () => {
  it('último pedido', () => {
    expect(lastOrderText(member({ ultimoPedidoEl: '2026-09-03' }))).toBe(
      'Último pedido: 3 sep 2026',
    );
    expect(lastOrderText(member({ ultimoPedidoEl: null }))).toBe('Sin pedidos cargados');
  });

  it('el mensaje usa el primer nombre', () => {
    expect(reactivationMessage('Ana María Pérez')).toMatch(/^Hola Ana! ¿Cómo estás\?/);
  });
});

describe('rankings', () => {
  const team = [
    member({ id: '1', nombre: 'Ana', ventasMesCentavos: 300, puntosMes: 10 }),
    member({ id: '2', nombre: 'Bea', ventasMesCentavos: 900, puntosMes: 5 }),
    member({ id: '3', nombre: 'Cora', ventasMesCentavos: 0, puntosMes: 0 }),
    member({ id: '4', nombre: 'Dani', comparte: false, ventasMesCentavos: null, puntosMes: null }),
    member({ id: '5', nombre: 'Eli', ventasMesCentavos: 300, puntosMes: 7 }),
    member({ id: '6', nombre: 'Fer', ventasMesCentavos: 100, puntosMes: 70 }),
    member({ id: '7', nombre: 'Gigi', ventasMesCentavos: 50, puntosMes: 60 }),
    member({ id: '8', nombre: 'Hebe', ventasMesCentavos: 40, puntosMes: 50 }),
  ];

  it('top 5 por plata: excluye cero y sin datos; empata por nombre', () => {
    expect(topBySales(team).map((r) => [r.puesto, r.nombre])).toEqual([
      [1, 'Bea'],
      [2, 'Ana'],
      [3, 'Eli'],
      [4, 'Fer'],
      [5, 'Gigi'],
    ]);
  });

  it('top 5 por puntos', () => {
    expect(topByPoints(team).map((r) => r.nombre)).toEqual(['Fer', 'Gigi', 'Hebe', 'Ana', 'Eli']);
  });

  it('sin datos devuelve vacío', () => {
    expect(topBySales([member({ ventasMesCentavos: 0 })])).toEqual([]);
  });
});

describe('teamReportHtml', () => {
  const team = [
    member({
      id: '1',
      nombre: 'Ana <b>&',
      ventasMesCentavos: 250000,
      puntosMes: 1200,
      pedidosMes: 2,
    }),
    member({
      id: '2',
      nombre: 'Bea',
      comparte: false,
      ventasMesCentavos: null,
      puntosMes: null,
      pedidosMes: null,
    }),
  ];

  it('totales', () => {
    expect(teamReportTotals(team, 7)).toEqual({
      integrantes: 2,
      activas: 7,
      ventasCentavos: 250000,
      puntos: 1200,
      pedidos: 2,
    });
  });

  it('lleva título, totales, nombres escapados y «No comparte»', () => {
    const html = teamReportHtml(team, 7, '2026-12-01');
    expect(html).toContain('Informe de mi equipo — diciembre 2026');
    expect(html).toContain('Ana &lt;b&gt;&amp;');
    expect(html).not.toContain('<b>&');
    expect(html).toContain('No comparte');
    expect(html).toContain('Integrantes: 2');
    expect(html).toContain('Activas: 7');
    expect(html).toContain('Ranking por plata vendida');
    expect(html).toContain('Ranking por puntos');
  });
});
