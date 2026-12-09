import type { SuggestionLine } from './order';
import {
  buildOrderInput,
  buildPointsInput,
  buildPointsOrderInput,
  monthPoints,
  orderRowText,
  orderSummaryText,
  recordMessage,
  totalPoints,
  type OrderForm,
  type OrderRecord,
  type OrderRecordDetail,
} from './orderRecord';

function line(productId: string, nombre: string, sugerido: number): SuggestionLine {
  return {
    productId,
    nombre,
    stock: 0,
    stockMinimo: sugerido,
    vendidas: 0,
    costoCentavos: 100000,
    precioCentavos: 600000,
    sugerido,
    motivo: 'Sin stock',
  };
}

const TODAY = '2026-11-10';
const form = (change: Partial<OrderForm> = {}): OrderForm => ({
  notas: '',
  puntos: '',
  fecha: '10/11/2026',
  ...change,
});

describe('buildOrderInput', () => {
  const lines = [line('a', 'Crema', 4), line('b', 'Labial', 2)];

  it('toma lo sugerido, recorta las notas y valida puntos y fecha', () => {
    expect(
      buildOrderInput(
        lines,
        {},
        form({ notas: '  ciclo 11  ', puntos: '1.250', fecha: '05/11/2026' }),
        TODAY,
      ),
    ).toEqual({
      ok: true,
      input: {
        notas: 'ciclo 11',
        puntos: 1250,
        pedidoEl: '2026-11-05',
        items: [
          { productId: 'a', cantidad: 4 },
          { productId: 'b', cantidad: 2 },
        ],
      },
    });
  });

  it('descarta los renglones en 0 y deja notas y puntos vacíos en null', () => {
    expect(buildOrderInput(lines, { a: '0', b: '5' }, form({ notas: '   ' }), TODAY)).toEqual({
      ok: true,
      input: {
        notas: null,
        puntos: null,
        pedidoEl: '2026-11-10',
        items: [{ productId: 'b', cantidad: 5 }],
      },
    });
  });

  it('rechaza un pedido sin productos', () => {
    expect(buildOrderInput(lines, { a: '0', b: '' }, form(), TODAY)).toEqual({
      ok: false,
      message: 'Elegí al menos un producto para pedir.',
    });
  });

  it('rechaza notas largas, puntos inválidos y fechas malas o futuras', () => {
    expect(buildOrderInput(lines, {}, form({ notas: 'x'.repeat(2001) }), TODAY)).toMatchObject({
      ok: false,
      field: 'notas',
    });
    expect(buildOrderInput(lines, {}, form({ puntos: 'abc' }), TODAY)).toMatchObject({
      ok: false,
      field: 'puntos',
    });
    expect(buildOrderInput(lines, {}, form({ fecha: '31/02/2026' }), TODAY)).toMatchObject({
      ok: false,
      field: 'fecha',
    });
    expect(buildOrderInput(lines, {}, form({ fecha: '11/11/2026' }), TODAY)).toMatchObject({
      ok: false,
      field: 'fecha',
    });
  });
});

describe('buildPointsInput', () => {
  it('acepta puntos con separador de miles o vacíos (sin cargar)', () => {
    expect(buildPointsInput('2.500', '01/11/2026', TODAY)).toEqual({
      ok: true,
      input: { puntos: 2500, pedidoEl: '2026-11-01' },
    });
    expect(buildPointsInput('  ', '01/11/2026', TODAY)).toMatchObject({
      ok: true,
      input: { puntos: null },
    });
  });

  it.each(['-5', '1,5', '10000001', '12a'])('rechaza los puntos %s', (text) => {
    expect(buildPointsInput(text, '01/11/2026', TODAY)).toMatchObject({
      ok: false,
      field: 'puntos',
    });
  });
});

describe('buildPointsOrderInput: descuento', () => {
  it('pasa el descuento elegido, también el 0', () => {
    const base = { puntos: '100', fecha: '05/11/2026', notas: '' };
    const con35 = buildPointsOrderInput({ ...base, descuento: 35 }, '2026-11-10');
    const con0 = buildPointsOrderInput({ ...base, descuento: 0 }, '2026-11-10');
    expect(con35.ok && con35.input.descuentoPct).toBe(35);
    expect(con0.ok && con0.input.descuentoPct).toBe(0);
  });
});

describe('buildPointsOrderInput', () => {
  const form = { puntos: '1.200', fecha: '05/11/2026', notas: '  ciclo 11 ' };

  it('arma el pedido de puntos con la nota recortada', () => {
    expect(buildPointsOrderInput(form, '2026-11-10')).toEqual({
      ok: true,
      input: { puntos: 1200, pedidoEl: '2026-11-05', notas: 'ciclo 11', descuentoPct: null },
    });
    expect(buildPointsOrderInput({ ...form, notas: ' ' }, '2026-11-10')).toMatchObject({
      ok: true,
      input: { notas: null },
    });
  });

  it('exige los puntos, una fecha válida y no futura', () => {
    expect(buildPointsOrderInput({ ...form, puntos: '' }, '2026-11-10')).toMatchObject({
      ok: false,
      field: 'puntos',
    });
    expect(buildPointsOrderInput({ ...form, puntos: 'abc' }, '2026-11-10')).toMatchObject({
      ok: false,
      field: 'puntos',
    });
    expect(buildPointsOrderInput({ ...form, fecha: '06/11/2026' }, '2026-11-05')).toMatchObject({
      ok: false,
      field: 'fecha',
    });
    expect(buildPointsOrderInput({ ...form, fecha: 'x' }, '2026-11-10')).toMatchObject({
      ok: false,
      field: 'fecha',
    });
  });

  it('rechaza notas largas', () => {
    expect(buildPointsOrderInput({ ...form, notas: 'a'.repeat(2001) }, '2026-11-10')).toMatchObject(
      { ok: false, field: 'notas' },
    );
  });
});

describe('puntos acumulados', () => {
  const order = (
    pedidoEl: string,
    puntos: number | null,
    estado: OrderRecord['estado'],
  ): OrderRecord => ({
    id: pedidoEl + estado,
    pedidoEl,
    estado,
    notas: null,
    puntos,
    unidades: 1,
    costoCentavos: 0,
    ventaCentavos: 0,
    descuentoPct: null,
    createdAt: '',
  });
  const orders = [
    order('2026-11-03', 100, 'recibido'),
    order('2026-11-08', 50, 'pendiente'),
    order('2026-11-09', 999, 'cancelado'),
    order('2026-10-20', 200, 'recibido'),
    order('2026-10-21', null, 'recibido'),
  ];

  it('suma todos menos los cancelados y los que no tienen puntos', () => {
    expect(totalPoints(orders)).toBe(350);
  });

  it('suma solo los del mes de hoy', () => {
    expect(monthPoints(orders, TODAY)).toBe(150);
    expect(monthPoints(orders, '2026-10-15')).toBe(200);
  });
});

describe('textos del historial', () => {
  const order: OrderRecordDetail = {
    id: 'o1',
    pedidoEl: '2026-11-05',
    estado: 'pendiente',
    notas: null,
    puntos: 120,
    unidades: 6,
    costoCentavos: 600000,
    ventaCentavos: 3600000,
    descuentoPct: null,
    createdAt: '',
    items: [
      {
        id: 'i1',
        productId: 'a',
        nombreProducto: 'Crema',
        cantidad: 6,
        costoCentavos: 100000,
        precioCentavos: 600000,
        catalogoSku: null,
        puntos: null,
      },
    ],
  };

  it('resume el estado y las unidades', () => {
    expect(orderSummaryText(order)).toBe('Pendiente · 6 unidades · 120 puntos');
    expect(orderSummaryText({ ...order, unidades: 1, estado: 'cancelado', puntos: null })).toBe(
      'Cancelado · 1 unidad',
    );
  });

  it('arma el mensaje para compartir', () => {
    expect(recordMessage(order)).toBe(
      'Pedido del 05/11/2026\n• 6 × Crema\nTotal: 6 unidades · costo $ 6.000',
    );
  });
});

describe('orderRowText', () => {
  const base: OrderRecord = {
    id: 'o1',
    pedidoEl: '2026-11-05',
    estado: 'recibido',
    notas: null,
    puntos: 120,
    unidades: 2,
    costoCentavos: 200000,
    ventaCentavos: 0,
    descuentoPct: null,
    createdAt: '',
  };
  it('incluye unidades y costo solo si el pedido tiene productos', () => {
    expect(orderRowText(base)).toBe('Recibido · 2 unidades · costo $ 2.000');
    expect(orderRowText({ ...base, unidades: 0, costoCentavos: 0 })).toBe('Recibido');
  });
});
