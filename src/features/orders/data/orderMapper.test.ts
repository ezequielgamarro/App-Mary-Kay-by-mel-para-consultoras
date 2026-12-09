import { orderErrorMessage, GENERIC_ERROR } from './orderErrors';
import {
  toOrder,
  toOrderItem,
  toRegisterCatalogOrderArgs,
  toRegisterOrderArgs,
  toRegisterPointsOrderArgs,
  type OrderRow,
} from './orderMapper';

describe('toOrder', () => {
  it('suma unidades, costo y venta de los renglones', () => {
    const row: OrderRow = {
      id: 'o1',
      pedido_el: '2026-11-05',
      estado: 'pendiente',
      notas: null,
      puntos: 120,
      descuento_pct: null,
      created_at: '',
      order_items: [
        { cantidad: 4, costo_centavos: 100000, precio_centavos: 600000 },
        { cantidad: 2, costo_centavos: 50000, precio_centavos: 300000 },
      ],
    };
    expect(toOrder(row)).toMatchObject({
      unidades: 6,
      costoCentavos: 500000,
      ventaCentavos: 3000000,
      pedidoEl: '2026-11-05',
      puntos: 120,
    });
  });
});

describe('toRegisterOrderArgs', () => {
  it('usa los nombres de la función de la base', () => {
    expect(
      toRegisterOrderArgs({
        notas: 'x',
        puntos: 80,
        pedidoEl: '2026-10-20',
        items: [{ productId: 'p', cantidad: 3 }],
      }),
    ).toEqual({
      p_notas: 'x',
      p_puntos: 80,
      p_pedido_el: '2026-10-20',
      p_items: [{ product_id: 'p', cantidad: 3 }],
    });
  });
});

describe('toRegisterPointsOrderArgs', () => {
  it('usa los nombres de la función de la base', () => {
    expect(
      toRegisterPointsOrderArgs({
        puntos: 150,
        pedidoEl: '2026-12-01',
        notas: null,
        descuentoPct: 35,
      }),
    ).toEqual({ p_puntos: 150, p_pedido_el: '2026-12-01', p_notas: null, p_descuento: 35 });
  });
});

describe('toOrder: descuento', () => {
  it('lee el tramo guardado y trata un valor desconocido como sin anotar', () => {
    const row = {
      id: 'o',
      pedido_el: '2026-12-01',
      estado: 'recibido' as const,
      notas: null,
      puntos: 100,
      created_at: '2026-12-01T10:00:00Z',
      order_items: [],
    };
    expect(toOrder({ ...row, descuento_pct: 40 }).descuentoPct).toBe(40);
    expect(toOrder({ ...row, descuento_pct: 30 }).descuentoPct).toBeNull();
    expect(toOrder({ ...row, descuento_pct: null }).descuentoPct).toBeNull();
  });
});

describe('orderErrorMessage', () => {
  it('muestra el texto de las reglas de negocio y oculta lo técnico', () => {
    expect(orderErrorMessage({ code: 'BP003', message: 'Ese pedido no existe.' })).toBe(
      'Ese pedido no existe.',
    );
    expect(orderErrorMessage({ code: '42501', message: 'permission denied for table x' })).toBe(
      GENERIC_ERROR,
    );
  });
});

describe('toRegisterCatalogOrderArgs', () => {
  it('usa los nombres de la función de la base', () => {
    expect(
      toRegisterCatalogOrderArgs({
        items: [{ sku: '10234778', cantidad: 2 }],
        descuentoPct: 35,
        pedidoEl: '2026-12-01',
        notas: null,
      }),
    ).toEqual({
      p_items: [{ sku: '10234778', cantidad: 2 }],
      p_descuento: 35,
      p_pedido_el: '2026-12-01',
      p_notas: null,
    });
  });

  it('sin fecha ni nota manda null', () => {
    expect(toRegisterCatalogOrderArgs({ items: [], descuentoPct: 0 })).toMatchObject({
      p_pedido_el: null,
      p_notas: null,
    });
  });
});

describe('toOrderItem', () => {
  const base = {
    id: 'i1',
    product_id: 'p1',
    nombre_producto: 'Crema',
    cantidad: 2,
    costo_centavos: 100,
    precio_centavos: 200,
  };

  it('trae el SKU y los puntos del catálogo', () => {
    expect(toOrderItem({ ...base, catalogo_sku: '10234778', puntos: 32 })).toMatchObject({
      catalogoSku: '10234778',
      puntos: 32,
    });
  });

  it('en los pedidos viejos quedan en null', () => {
    expect(toOrderItem({ ...base, catalogo_sku: null, puntos: null })).toMatchObject({
      catalogoSku: null,
      puntos: null,
    });
  });
});
