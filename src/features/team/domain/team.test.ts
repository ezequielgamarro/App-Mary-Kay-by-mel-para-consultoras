import {
  activityText,
  hasNotOrdered,
  hasOrdered,
  indentSteps,
  inviteMessage,
  latestLoadedAt,
  newsDetail,
  orderStatusText,
  orderTeamTree,
  teamNews,
  teamOrderSummary,
  timeAgo,
  visibleActivity,
  type TeamActivity,
  teamHasData,
  teamPointsTotal,
  memberProgressPct,
  normalizeInviteCode,
  teamSalesTotal,
  type TeamMember,
} from './team';

function member(overrides: Partial<TeamMember> = {}): TeamMember {
  return {
    id: 'm1',
    nombre: 'Beti',
    comparte: true,
    ventasMesCentavos: 500000,
    cantidadVentas: 2,
    metaVentasCentavos: 2000000,
    puntosMes: 1200,
    nivel: 1,
    patrocinadoraId: null,
    pedidosMes: 1,
    descuentoMes: 35,
    ultimoPedidoEl: '2026-12-03',
    ...overrides,
  };
}

describe('normalizeInviteCode', () => {
  it('acepta minúsculas y espacios', () => {
    expect(normalizeInviteCode('  ab12cd34ef ')).toBe('AB12CD34EF');
    expect(normalizeInviteCode('AB12 CD34 EF')).toBe('AB12CD34EF');
  });
  it('rechaza códigos de largo incorrecto o con símbolos', () => {
    expect(normalizeInviteCode('')).toBeNull();
    expect(normalizeInviteCode('AB12')).toBeNull();
    expect(normalizeInviteCode('AB12CD34EF5')).toBeNull();
    expect(normalizeInviteCode('AB12CD34E-')).toBeNull();
  });
});

describe('teamSalesTotal', () => {
  it('suma solo a quienes comparten', () => {
    expect(
      teamSalesTotal([
        member(),
        member({ id: 'm2', ventasMesCentavos: 250000 }),
        member({ id: 'm3', comparte: false, ventasMesCentavos: null }),
      ]),
    ).toBe(750000);
    expect(teamSalesTotal([])).toBe(0);
  });
});

describe('memberProgressPct', () => {
  it('calcula el avance hacia la meta', () => {
    expect(memberProgressPct(member())).toBe(25);
  });
  it('es null si no comparte o no tiene meta', () => {
    expect(memberProgressPct(member({ comparte: false, ventasMesCentavos: null }))).toBeNull();
    expect(memberProgressPct(member({ metaVentasCentavos: null }))).toBeNull();
  });
});

describe('inviteMessage', () => {
  it('incluye el código', () => {
    expect(inviteMessage('AB12CD34EF')).toContain('AB12CD34EF');
  });
});

describe('teamPointsTotal', () => {
  it('suma solo los puntos de quienes comparten', () => {
    const members = [
      member({ puntosMes: 1200 }),
      member({ id: 'm2', puntosMes: 300 }),
      member({ id: 'm3', comparte: false, puntosMes: null }),
    ];
    expect(teamPointsTotal(members)).toBe(1500);
    expect(teamPointsTotal([])).toBe(0);
  });
});

describe('teamHasData', () => {
  it('es verdadero si alguna integrante tiene números del mes', () => {
    expect(teamHasData([member({ ventasMesCentavos: 100 })])).toBe(true);
    expect(teamHasData([member({ ventasMesCentavos: null }), member({ comparte: false })])).toBe(
      false,
    );
    expect(teamHasData([])).toBe(false);
  });
});

describe('orderTeamTree', () => {
  it('pone cada subequipo debajo de quien la sumó, hasta el nivel 3', () => {
    const ana = member({ id: 'a', nombre: 'Ana' });
    const bea = member({ id: 'b', nombre: 'Bea' });
    const cora = member({ id: 'c', nombre: 'Cora', nivel: 2, patrocinadoraId: 'a' });
    const dani = member({ id: 'd', nombre: 'Dani', nivel: 3, patrocinadoraId: 'c' });
    const eli = member({ id: 'e', nombre: 'Eli', nivel: 2, patrocinadoraId: 'b' });
    // Llegan ordenadas por nivel y nombre, como las devuelve la base.
    const ordered = orderTeamTree([ana, bea, cora, eli, dani]);
    expect(ordered.map((m) => m.nombre)).toEqual(['Ana', 'Cora', 'Dani', 'Bea', 'Eli']);
  });

  it('una integrante sin patrocinadora conocida no desaparece: va al final', () => {
    const ana = member({ id: 'a', nombre: 'Ana' });
    const sola = member({ id: 'x', nombre: 'Sola', nivel: 2, patrocinadoraId: 'no-esta' });
    expect(orderTeamTree([ana, sola]).map((m) => m.nombre)).toEqual(['Ana', 'Sola']);
  });
});

describe('niveles profundos', () => {
  it('ordena un equipo de 5 niveles en cadena', () => {
    const chain = [1, 2, 3, 4, 5].map((n) =>
      member({
        id: `n${n}`,
        nombre: `N${n}`,
        nivel: n,
        patrocinadoraId: n === 1 ? null : `n${n - 1}`,
      }),
    );
    expect(orderTeamTree([...chain].reverse()).map((m) => m.nombre)).toEqual(
      expect.arrayContaining(['N1', 'N2', 'N3', 'N4', 'N5']),
    );
    expect(orderTeamTree(chain).map((m) => m.nombre)).toEqual(['N1', 'N2', 'N3', 'N4', 'N5']);
  });

  it('la sangría tiene tope de 3 pasos', () => {
    expect([1, 2, 3, 4, 5, 10].map(indentSteps)).toEqual([0, 1, 2, 3, 3, 3]);
  });
});

describe('pidió o no pidió', () => {
  it('distingue pidió, no pidió y sin datos', () => {
    const pidio = member({ pedidosMes: 2 });
    const noPidio = member({ pedidosMes: 0 });
    const noComparte = member({ comparte: false, pedidosMes: null });
    expect(hasOrdered(pidio)).toBe(true);
    expect(hasNotOrdered(noPidio)).toBe(true);
    expect(hasOrdered(noComparte) || hasNotOrdered(noComparte)).toBe(false);
  });

  it('arma el texto con puntos y descuento', () => {
    expect(orderStatusText(member(), true)).toBe('Ya pidió ✓ · 1.200 puntos · 35 %');
    expect(orderStatusText(member({ puntosMes: 0, descuentoMes: null }), true)).toBe('Ya pidió ✓');
    expect(orderStatusText(member(), false)).toBe('Pidió ✓ · 1.200 puntos · 35 %');
    expect(orderStatusText(member({ pedidosMes: 0 }), true)).toBe('Todavía no pidió este mes');
    expect(orderStatusText(member({ pedidosMes: 0 }), false)).toBe('No pidió en este mes');
    expect(orderStatusText(member({ comparte: false, pedidosMes: null }), true)).toBeNull();
  });

  it('resume cuántas pidieron, cuántas faltan y los puntos', () => {
    const summary = teamOrderSummary([
      member({ id: 'a', pedidosMes: 1, puntosMes: 1000 }),
      member({ id: 'b', pedidosMes: 0, puntosMes: 0 }),
      member({ id: 'c', comparte: false, pedidosMes: null, puntosMes: null }),
    ]);
    expect(summary).toEqual({ integrantes: 3, pidieron: 1, faltan: 1, sinDatos: 1, puntos: 1000 });
  });
});

describe('timeAgo', () => {
  const now = new Date('2026-12-08T15:00:00Z');
  it('usa minutos, horas, ayer y días', () => {
    expect(timeAgo('2026-12-08T14:59:40Z', now)).toBe('recién');
    expect(timeAgo('2026-12-08T14:59:00Z', now)).toBe('hace 1 minuto');
    expect(timeAgo('2026-12-08T14:30:00Z', now)).toBe('hace 30 minutos');
    expect(timeAgo('2026-12-08T13:00:00Z', now)).toBe('hace 2 horas');
    expect(timeAgo('2026-12-07T10:00:00Z', now)).toBe('ayer');
    expect(timeAgo('2026-12-05T10:00:00Z', now)).toBe('hace 3 días');
  });
});

describe('novedades', () => {
  const now = new Date('2026-12-08T15:00:00Z');
  const ana = member({ id: 'a', nombre: 'Ana' });
  const cora = member({ id: 'c', nombre: 'Cora', nivel: 2, patrocinadoraId: 'a' });
  function activity(overrides: Partial<TeamActivity> = {}): TeamActivity {
    return {
      orderId: 'o1',
      memberId: 'a',
      nombre: 'Ana',
      nivel: 1,
      pedidoEl: '2026-12-08',
      puntos: 1200,
      descuentoPct: 35,
      estado: 'recibido',
      cargadoEl: '2026-12-08T13:00:00Z',
      ...overrides,
    };
  }

  it('redacta la novedad de nivel 1', () => {
    expect(activityText(activity(), [ana, cora], now)).toBe(
      'Ana cargó su pedido · 1.200 puntos · 35 % · hace 2 horas',
    );
  });

  it('en nivel 2 aclara de qué equipo es', () => {
    expect(
      activityText(activity({ memberId: 'c', nombre: 'Cora', nivel: 2 }), [ana, cora], now),
    ).toBe('Cora cargó su pedido · 1.200 puntos · 35 % · hace 2 horas · del equipo de Ana');
  });

  it('omite puntos y descuento si no los hay', () => {
    expect(activityText(activity({ puntos: null, descuentoPct: null }), [ana], now)).toBe(
      'Ana cargó su pedido · hace 2 horas',
    );
  });

  it('ignora los pedidos cancelados', () => {
    expect(
      visibleActivity([activity(), activity({ orderId: 'o2', estado: 'cancelado' })]),
    ).toHaveLength(1);
  });

  it('encuentra el pedido cargado más recientemente', () => {
    expect(latestLoadedAt([])).toBeNull();
    expect(
      latestLoadedAt([
        activity({ cargadoEl: '2026-12-08T10:00:00Z' }),
        activity({ orderId: 'o2', cargadoEl: '2026-12-08T13:00:00Z' }),
      ]),
    ).toBe('2026-12-08T13:00:00Z');
  });

  it('el aviso cuenta solo lo cargado después de lo último que vio', () => {
    const list = [
      activity({ orderId: 'o3', nombre: 'Luisa', puntos: null, cargadoEl: '2026-12-08T14:00:00Z' }),
      activity({ orderId: 'o2', cargadoEl: '2026-12-08T13:00:00Z' }),
      activity({ orderId: 'o1', nombre: 'Vieja', cargadoEl: '2026-12-01T10:00:00Z' }),
    ];
    const news = teamNews(list, '2026-12-05T00:00:00Z');
    expect(news).toEqual({
      cantidad: 2,
      nombres: [
        { nombre: 'Luisa', puntos: null },
        { nombre: 'Ana', puntos: 1200 },
      ],
    });
    expect(newsDetail(news!)).toBe('Luisa, Ana (1.200 puntos)');
    expect(teamNews(list, '2026-12-08T14:00:00Z')).toBeNull();
  });

  it('sin «visto» anterior cuenta todo, y sin pedidos no hay aviso', () => {
    expect(teamNews([activity()], null)?.cantidad).toBe(1);
    expect(teamNews([], null)).toBeNull();
  });

  it('con muchos pedidos nombra a tres y dice cuántos más', () => {
    const list = ['A', 'B', 'C', 'D', 'E'].map((nombre, i) =>
      activity({ orderId: `o${i}`, nombre, puntos: null }),
    );
    expect(newsDetail(teamNews(list, null)!)).toBe('A, B, C y 2 más');
  });
});
