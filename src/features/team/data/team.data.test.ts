import { GENERIC_ERROR, teamErrorMessage } from './teamErrors';
import { toMyTeam, toTeamActivity, toTeamMember } from './teamMapper';

describe('teamMapper', () => {
  it('convierte my_team()', () => {
    expect(
      toMyTeam({
        codigo: 'AB12CD34EF',
        patrocinadora_nombre: 'Ana',
        comparte: true,
        integrantes: 3,
      }),
    ).toEqual({ codigo: 'AB12CD34EF', patrocinadoraNombre: 'Ana', comparte: true, integrantes: 3 });
  });

  it('convierte team_tree() y conserva los null de quien no comparte', () => {
    expect(
      toTeamMember({
        member_id: 'm1',
        patrocinadora_id: null,
        nivel: 1,
        nombre: 'Cami',
        comparte: false,
        ventas_mes_centavos: null,
        cantidad_ventas: null,
        meta_ventas_centavos: null,
        puntos_mes: null,
        pedidos_mes: null,
        descuento_mes: null,
        ultimo_pedido_el: null,
      }),
    ).toEqual({
      id: 'm1',
      nombre: 'Cami',
      nivel: 1,
      patrocinadoraId: null,
      pedidosMes: null,
      descuentoMes: null,
      ultimoPedidoEl: null,
      comparte: false,
      ventasMesCentavos: null,
      cantidadVentas: null,
      metaVentasCentavos: null,
      puntosMes: null,
    });
  });

  it('convierte los puntos aunque el bigint llegue como texto', () => {
    const row = {
      member_id: 'm1',
      patrocinadora_id: 'm0',
      nivel: 2,
      pedidos_mes: 1,
      descuento_mes: 35,
      ultimo_pedido_el: '2026-12-03',
      nombre: 'Beti',
      comparte: true,
      ventas_mes_centavos: 100,
      cantidad_ventas: 1,
      meta_ventas_centavos: null,
    };
    expect(toTeamMember({ ...row, puntos_mes: '12500' }).puntosMes).toBe(12500);
    expect(toTeamMember({ ...row, puntos_mes: 80 }).puntosMes).toBe(80);
  });

  it('conserva niveles profundos (hasta 10) y trata uno menor a 1 como nivel 1', () => {
    const row = {
      member_id: 'm1',
      patrocinadora_id: 'm0',
      nivel: 7,
      nombre: 'Beti',
      comparte: true,
      ventas_mes_centavos: 100,
      cantidad_ventas: 1,
      meta_ventas_centavos: null,
      puntos_mes: 0,
      pedidos_mes: 0,
      descuento_mes: null,
      ultimo_pedido_el: null,
    };
    expect(toTeamMember(row).nivel).toBe(7);
    expect(toTeamMember({ ...row, nivel: 0 }).nivel).toBe(1);
  });

  it('conserva nivel, patrocinadora y datos del pedido del mes', () => {
    const member = toTeamMember({
      member_id: 'm1',
      patrocinadora_id: 'm0',
      nivel: 2,
      nombre: 'Beti',
      comparte: true,
      ventas_mes_centavos: 100,
      cantidad_ventas: 1,
      meta_ventas_centavos: null,
      puntos_mes: 800,
      pedidos_mes: 1,
      descuento_mes: 35,
      ultimo_pedido_el: '2026-12-03',
    });
    expect(member).toMatchObject({
      nivel: 2,
      patrocinadoraId: 'm0',
      pedidosMes: 1,
      descuentoMes: 35,
      ultimoPedidoEl: '2026-12-03',
    });
  });

  it('un nivel menor a 1 se trata como nivel 1 y los profundos se conservan', () => {
    const base = {
      member_id: 'm1',
      patrocinadora_id: null,
      nombre: 'X',
      comparte: false,
      ventas_mes_centavos: null,
      cantidad_ventas: null,
      meta_ventas_centavos: null,
      puntos_mes: null,
      pedidos_mes: null,
      descuento_mes: null,
      ultimo_pedido_el: null,
    };
    expect(toTeamMember({ ...base, nivel: 7 }).nivel).toBe(7);
    expect(toTeamMember({ ...base, nivel: 0 }).nivel).toBe(1);
  });

  it('pone un nombre de reemplazo si el perfil no tiene nombre', () => {
    expect(
      toTeamMember({
        member_id: 'm1',
        patrocinadora_id: null,
        nivel: 1,
        pedidos_mes: 0,
        descuento_mes: null,
        ultimo_pedido_el: null,
        nombre: '  ',
        comparte: true,
        ventas_mes_centavos: 0,
        cantidad_ventas: 0,
        meta_ventas_centavos: null,
        puntos_mes: 0,
      }).nombre,
    ).toBe('Sin nombre');
  });
});

describe('toTeamActivity', () => {
  it('convierte team_activity()', () => {
    expect(
      toTeamActivity({
        order_id: 'o1',
        member_id: 'm1',
        nombre: 'Ana',
        nivel: 2,
        pedido_el: '2026-12-08',
        puntos: 1200,
        descuento_pct: 35,
        estado: 'recibido',
        cargado_el: '2026-12-08T15:00:00Z',
      }),
    ).toEqual({
      orderId: 'o1',
      memberId: 'm1',
      nombre: 'Ana',
      nivel: 2,
      pedidoEl: '2026-12-08',
      puntos: 1200,
      descuentoPct: 35,
      estado: 'recibido',
      cargadoEl: '2026-12-08T15:00:00Z',
    });
  });
  it('conserva puntos y descuento nulos y reemplaza el nombre vacío', () => {
    const activity = toTeamActivity({
      order_id: 'o1',
      member_id: 'm1',
      nombre: '',
      nivel: 1,
      pedido_el: '2026-12-08',
      puntos: null,
      descuento_pct: null,
      estado: 'pendiente',
      cargado_el: '2026-12-08T15:00:00Z',
    });
    expect(activity).toMatchObject({ nombre: 'Sin nombre', puntos: null, descuentoPct: null });
  });
});

describe('teamErrorMessage', () => {
  it('muestra el texto de las reglas de equipo', () => {
    expect(teamErrorMessage({ code: 'BT001', message: 'No encontramos ese código.' })).toBe(
      'No encontramos ese código.',
    );
    expect(
      teamErrorMessage({ code: 'BT006', message: 'Esa persona no es parte de tu equipo.' }),
    ).toBe('Esa persona no es parte de tu equipo.');
  });
  it('oculta los errores técnicos y los códigos desconocidos', () => {
    expect(teamErrorMessage({ code: '42501', message: 'permission denied' })).toBe(GENERIC_ERROR);
    expect(teamErrorMessage({ code: 'BT009', message: 'raro' })).toBe(GENERIC_ERROR);
    expect(teamErrorMessage({})).toBe(GENERIC_ERROR);
    expect(teamErrorMessage({ code: 'BT001', message: ' ' })).toBe(GENERIC_ERROR);
  });
});
