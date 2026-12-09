import { EMPTY_DRAFT, type SaleDetail, type SaleDraft } from './sale';
import { buildSaleUpdateInput, draftFromSale, NOT_EDITABLE_DELETED_PRODUCT } from './saleEdit';

const TODAY = '2026-11-10';

const venta: SaleDetail = {
  id: 's1',
  clientId: 'c1',
  clientName: 'Marta',
  vendidaEl: '2026-11-02',
  venceEl: '2026-11-05',
  notas: 'nota',
  estado: 'activa',
  totalCentavos: 1500000,
  pagadoCentavos: 400000,
  saldoCentavos: 1100000,
  createdAt: '',
  items: [
    {
      id: 'i1',
      productId: 'p1',
      nombreProducto: 'Crema',
      cantidad: 2,
      precioCentavos: 600000,
      costoCentavos: 0,
      precioListaCentavos: null,
    },
    {
      id: 'i2',
      productId: 'p2',
      nombreProducto: 'Labial',
      cantidad: 1,
      precioCentavos: 300000,
      costoCentavos: 0,
      precioListaCentavos: null,
    },
  ],
  payments: [],
};

describe('draftFromSale', () => {
  it('arma el borrador con el stock actual más lo que ya vendió la venta', () => {
    const result = draftFromSale(venta, { p1: 3, p2: 0 });
    expect(result).toEqual({
      ok: true,
      edit: {
        draft: {
          clientId: 'c1',
          lines: [
            { productId: 'p1', nombre: 'Crema', stock: 5, cantidad: '2', precio: '6000' },
            { productId: 'p2', nombre: 'Labial', stock: 1, cantidad: '1', precio: '3000' },
          ],
          venceEl: '05/11/2026',
          notas: 'nota',
          pago: '',
          medio: 'efectivo',
        },
        vendidaEl: '02/11/2026',
        soldUnits: { p1: 2, p2: 1 },
      },
    });
  });

  it('junta renglones repetidos del mismo producto', () => {
    const doble = {
      ...venta,
      items: [venta.items[0], { ...venta.items[0], id: 'i3', cantidad: 1 }],
    };
    const result = draftFromSale(doble, { p1: 0 });
    expect(result).toMatchObject({
      ok: true,
      edit: { draft: { lines: [{ productId: 'p1', cantidad: '3', stock: 3 }] } },
    });
  });

  it('no deja editar si un producto ya no está en el catálogo', () => {
    const borrado = { ...venta, items: [{ ...venta.items[0], productId: null }] };
    expect(draftFromSale(borrado, {})).toEqual({
      ok: false,
      message: NOT_EDITABLE_DELETED_PRODUCT,
    });
    expect(draftFromSale(venta, { p1: 3 })).toEqual({
      ok: false,
      message: NOT_EDITABLE_DELETED_PRODUCT,
    });
  });

  it('no deja editar una venta anulada', () => {
    expect(draftFromSale({ ...venta, estado: 'anulada' }, { p1: 3, p2: 0 })).toMatchObject({
      ok: false,
    });
  });
});

describe('buildSaleUpdateInput', () => {
  const draft: SaleDraft = {
    ...EMPTY_DRAFT,
    clientId: 'c1',
    lines: [{ productId: 'p1', nombre: 'Crema', stock: 5, cantidad: '2', precio: '6.000' }],
    notas: '  hola ',
  };
  const context = { pagadoCentavos: 400000, originalVenceEl: '2026-11-05' };

  it('arma la edición con la fecha ISO y las notas recortadas', () => {
    expect(buildSaleUpdateInput(draft, '09/11/2026', context, TODAY)).toEqual({
      ok: true,
      totalCentavos: 1200000,
      saldoCentavos: 800000,
      input: {
        clientId: 'c1',
        vendidaEl: '2026-11-09',
        venceEl: null,
        notas: 'hola',
        items: [{ productId: 'p1', cantidad: 2, precioCentavos: 600000 }],
      },
    });
  });

  it('rechaza un total por debajo de lo ya cobrado', () => {
    const result = buildSaleUpdateInput(
      { ...draft, lines: [{ ...draft.lines[0], cantidad: '1', precio: '1.000' }] },
      '09/11/2026',
      context,
      TODAY,
    );
    expect(result).toMatchObject({ ok: false, field: 'lines' });
    if (!result.ok) expect(result.message).toContain('$ 4.000');
  });

  it.each([
    ['31/02/2026', 'Ingresá la fecha como DD/MM/AAAA.'],
    ['11/11/2026', 'La fecha de la venta no puede ser futura.'],
  ])('rechaza la fecha de venta %s', (fecha, message) => {
    expect(buildSaleUpdateInput(draft, fecha, context, TODAY)).toEqual({
      ok: false,
      field: 'vendidaEl',
      message,
    });
  });

  it('exige clienta si queda saldo', () => {
    expect(
      buildSaleUpdateInput({ ...draft, clientId: null }, '09/11/2026', context, TODAY),
    ).toMatchObject({ ok: false, field: 'cliente' });
    // Sin saldo (pagado = total) no hace falta clienta.
    expect(
      buildSaleUpdateInput(
        { ...draft, clientId: null },
        '09/11/2026',
        { ...context, pagadoCentavos: 1200000 },
        TODAY,
      ),
    ).toMatchObject({ ok: true, input: { clientId: null, venceEl: null } });
  });

  it('conserva un vencimiento ya pasado si no se cambió, pero no acepta uno nuevo pasado', () => {
    expect(
      buildSaleUpdateInput({ ...draft, venceEl: '05/11/2026' }, '09/11/2026', context, TODAY),
    ).toMatchObject({ ok: true, input: { venceEl: '2026-11-05' } });
    expect(
      buildSaleUpdateInput({ ...draft, venceEl: '06/11/2026' }, '09/11/2026', context, TODAY),
    ).toMatchObject({ ok: false, field: 'venceEl' });
  });

  it('valida cantidades contra el stock disponible del renglón', () => {
    expect(
      buildSaleUpdateInput(
        { ...draft, lines: [{ ...draft.lines[0], cantidad: '6' }] },
        '09/11/2026',
        context,
        TODAY,
      ),
    ).toMatchObject({ ok: false, field: 'lines' });
  });
});
