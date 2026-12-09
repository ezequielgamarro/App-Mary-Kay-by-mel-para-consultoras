import { renderHook, waitFor } from '@testing-library/react-native';

import type { Product } from '@/features/products/domain/product';
import type { ProductRepository } from '@/features/products/domain/productRepository';

import { EMPTY_DRAFT, type Sale, type SaleDetail, type SaleDraft } from '../domain/sale';
import type { SaleRepository } from '../domain/saleRepository';
import { useSale, useSaleActions, useSaleEdit, useSaleList } from './useSales';

// Evita cargar el cliente real de Supabase (exige variables de entorno) en los tests.
jest.mock('../data/supabaseSaleRepository', () => ({ supabaseSaleRepository: {} }));
jest.mock('@/features/products/data/supabaseProductRepository', () => ({
  supabaseProductRepository: {},
}));

const venta: Sale = {
  id: 's1',
  clientId: 'c1',
  clientName: 'Marta',
  vendidaEl: '2026-11-02',
  venceEl: null,
  notas: null,
  estado: 'activa',
  totalCentavos: 1200000,
  pagadoCentavos: 0,
  saldoCentavos: 1200000,
  createdAt: '',
};

const detalle: SaleDetail = { ...venta, items: [], payments: [] };

function fakeRepo(overrides: Partial<SaleRepository> = {}): SaleRepository {
  return {
    list: jest.fn().mockResolvedValue({ ok: true, data: [venta] }),
    get: jest.fn().mockResolvedValue({ ok: true, data: detalle }),
    register: jest.fn().mockResolvedValue({ ok: true, data: 's9' }),
    addPayment: jest.fn().mockResolvedValue({ ok: true, data: null }),
    removePayment: jest.fn().mockResolvedValue({ ok: true, data: null }),
    updatePayment: jest.fn().mockResolvedValue({ ok: true, data: null }),
    listWithBalance: jest.fn().mockResolvedValue({ ok: true, data: [] }),
    profitSince: jest.fn().mockResolvedValue({ ok: true, data: 0 }),
    soldUnitsSince: jest.fn().mockResolvedValue({ ok: true, data: {} }),
    cancel: jest.fn().mockResolvedValue({ ok: true, data: null }),
    update: jest.fn().mockResolvedValue({ ok: true, data: null }),
    remove: jest.fn().mockResolvedValue({ ok: true, data: null }),
    ...overrides,
  };
}

const draft: SaleDraft = {
  ...EMPTY_DRAFT,
  clientId: 'c1',
  lines: [{ productId: 'p1', nombre: 'Crema', stock: 5, cantidad: '2', precio: '6.000' }],
  pago: '4.000',
  medio: 'transferencia',
};

describe('useSaleList', () => {
  it('pasa a listo con las ventas', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useSaleList(repo));
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', data: [venta] }));
  });

  it('muestra el error del repositorio', async () => {
    const repo = fakeRepo({
      list: jest.fn().mockResolvedValue({ ok: false, message: 'sin señal' }),
    });
    const { result } = await renderHook(() => useSaleList(repo));
    await waitFor(() =>
      expect(result.current.state).toEqual({ status: 'error', message: 'sin señal' }),
    );
  });
});

describe('useSale', () => {
  it('carga el detalle por id', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useSale('s1', repo));
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', data: detalle }));
    expect(repo.get).toHaveBeenCalledWith('s1');
  });

  it('devuelve null sin consultar si no hay id', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useSale(undefined, repo));
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', data: null }));
    expect(repo.get).not.toHaveBeenCalled();
  });
});

describe('useSaleActions.register', () => {
  it('valida el borrador y registra con importes en centavos', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useSaleActions(repo));
    expect(await result.current.register(draft, '2026-11-02')).toEqual({ ok: true, saleId: 's9' });
    expect(repo.register).toHaveBeenCalledWith({
      clientId: 'c1',
      venceEl: null,
      notas: null,
      items: [{ productId: 'p1', cantidad: 2, precioCentavos: 600000 }],
      pagos: [{ montoCentavos: 400000, medio: 'transferencia' }],
    });
  });

  it('no llama al repositorio con un borrador inválido y señala el campo', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useSaleActions(repo));
    const registered = await result.current.register({ ...draft, clientId: null }, '2026-11-02');
    expect(registered).toMatchObject({ ok: false, field: 'cliente' });
    expect(repo.register).not.toHaveBeenCalled();
  });

  it('propaga el error de la base (por ejemplo stock insuficiente)', async () => {
    const repo = fakeRepo({
      register: jest
        .fn()
        .mockResolvedValue({ ok: false, message: 'Stock insuficiente de «Crema»: quedan 1.' }),
    });
    const { result } = await renderHook(() => useSaleActions(repo));
    expect(await result.current.register(draft, '2026-11-02')).toEqual({
      ok: false,
      message: 'Stock insuficiente de «Crema»: quedan 1.',
    });
  });
});

describe('useSaleActions cobros y anulación', () => {
  it('registra un cobro válido', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useSaleActions(repo));
    expect(await result.current.addPayment('s1', '2.500', 'efectivo', 1200000)).toEqual({
      ok: true,
    });
    expect(repo.addPayment).toHaveBeenCalledWith('s1', {
      montoCentavos: 250000,
      medio: 'efectivo',
    });
  });

  it('rechaza un cobro mayor al saldo sin llamar al repositorio', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useSaleActions(repo));
    expect(await result.current.addPayment('s1', '20.000', 'efectivo', 1200000)).toMatchObject({
      ok: false,
    });
    expect(repo.addPayment).not.toHaveBeenCalled();
  });

  it('borra un cobro y anula la venta', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useSaleActions(repo));
    expect(await result.current.removePayment('pay1')).toEqual({ ok: true });
    expect(repo.removePayment).toHaveBeenCalledWith('pay1');
    expect(await result.current.cancel('s1')).toEqual({ ok: true });
    expect(repo.cancel).toHaveBeenCalledWith('s1');
  });

  it('edita un cobro validando y pasando monto en centavos y fecha ISO', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useSaleActions(repo));
    const context = {
      totalCentavos: 1000000,
      pagadoCentavos: 400000,
      montoActualCentavos: 400000,
      vendidaEl: '2026-11-02',
    };
    expect(
      await result.current.updatePayment('pay1', '5.000', '05/11/2026', context, '2026-11-10'),
    ).toEqual({ ok: true });
    expect(repo.updatePayment).toHaveBeenCalledWith('pay1', 500000, '2026-11-05');
  });

  it('no llama a la base si el cobro editado es inválido', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useSaleActions(repo));
    const context = {
      totalCentavos: 1000000,
      pagadoCentavos: 400000,
      montoActualCentavos: 400000,
      vendidaEl: '2026-11-02',
    };
    const r = await result.current.updatePayment(
      'pay1',
      '5000',
      '20/11/2026',
      context,
      '2026-11-10',
    );
    expect(r).toMatchObject({ ok: false, field: 'fecha' });
    expect(repo.updatePayment).not.toHaveBeenCalled();
  });

  it('devuelve el mensaje de la base al editar un cobro', async () => {
    const repo = fakeRepo({
      updatePayment: jest.fn().mockResolvedValue({ ok: false, message: 'Venta anulada.' }),
    });
    const { result } = await renderHook(() => useSaleActions(repo));
    const context = {
      totalCentavos: 1000000,
      pagadoCentavos: 400000,
      montoActualCentavos: 400000,
      vendidaEl: '2026-11-02',
    };
    expect(
      await result.current.updatePayment('pay1', '100', '05/11/2026', context, '2026-11-10'),
    ).toEqual({ ok: false, message: 'Venta anulada.' });
  });

  it('devuelve el mensaje cuando la base rechaza la anulación', async () => {
    const repo = fakeRepo({
      cancel: jest
        .fn()
        .mockResolvedValue({ ok: false, message: 'Una venta anulada no se puede modificar.' }),
    });
    const { result } = await renderHook(() => useSaleActions(repo));
    expect(await result.current.cancel('s1')).toEqual({
      ok: false,
      message: 'Una venta anulada no se puede modificar.',
    });
  });
});

describe('useSaleEdit', () => {
  const crema: Product = {
    id: 'p1',
    nombre: 'Crema',
    codigo: null,
    costoCentavos: 0,
    precioCentavos: 600000,
    stock: 3,
    valorCostoCentavos: 0,
    stockMinimo: 0,
    imagenPath: null,
    createdAt: '',
    updatedAt: '',
  };
  const conProducto: SaleDetail = {
    ...detalle,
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
    ],
  };
  const products = (list = [crema]) =>
    ({
      list: jest.fn().mockResolvedValue({ ok: true, data: list }),
    }) as unknown as ProductRepository;

  it('arma el borrador con el stock actual más lo ya vendido', async () => {
    const repo = fakeRepo({ get: jest.fn().mockResolvedValue({ ok: true, data: conProducto }) });
    const catalog = products();
    const { result } = await renderHook(() => useSaleEdit('s1', repo, catalog));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    const state = result.current.state;
    if (state.status !== 'ready' || !state.data || !state.data.prepared.ok)
      throw new Error('no listo');
    expect(state.data.prepared.edit.draft.lines).toEqual([
      { productId: 'p1', nombre: 'Crema', stock: 5, cantidad: '2', precio: '6000' },
    ]);
  });

  it('devuelve null si la venta no existe y propaga errores', async () => {
    const missing = fakeRepo({ get: jest.fn().mockResolvedValue({ ok: true, data: null }) });
    const catalog = products();
    const { result } = await renderHook(() => useSaleEdit('s1', missing, catalog));
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', data: null }));

    const failing = fakeRepo({
      get: jest.fn().mockResolvedValue({ ok: false, message: 'sin señal' }),
    });
    const second = await renderHook(() => useSaleEdit('s1', failing, catalog));
    await waitFor(() =>
      expect(second.result.current.state).toEqual({ status: 'error', message: 'sin señal' }),
    );
  });
});

describe('useSaleActions: editar y eliminar', () => {
  const context = { pagadoCentavos: 400000, originalVenceEl: null };

  it('valida y manda la edición al repositorio', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useSaleActions(repo));
    expect(await result.current.update('s1', draft, '01/11/2026', context, '2026-11-02')).toEqual({
      ok: true,
    });
    expect(repo.update).toHaveBeenCalledWith('s1', {
      clientId: 'c1',
      vendidaEl: '2026-11-01',
      venceEl: null,
      notas: null,
      items: [{ productId: 'p1', cantidad: 2, precioCentavos: 600000 }],
    });
  });

  it('no llama al repositorio si el total queda por debajo de lo cobrado', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useSaleActions(repo));
    const result1 = await result.current.update(
      's1',
      draft,
      '01/11/2026',
      { pagadoCentavos: 2000000, originalVenceEl: null },
      '2026-11-02',
    );
    expect(result1).toMatchObject({ ok: false, field: 'lines' });
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('propaga el mensaje de la base al editar y elimina la venta', async () => {
    const repo = fakeRepo({
      update: jest.fn().mockResolvedValue({ ok: false, message: 'Stock insuficiente' }),
    });
    const { result } = await renderHook(() => useSaleActions(repo));
    expect(await result.current.update('s1', draft, '01/11/2026', context, '2026-11-02')).toEqual({
      ok: false,
      message: 'Stock insuficiente',
    });
    expect(await result.current.remove('s1')).toEqual({ ok: true });
    expect(repo.remove).toHaveBeenCalledWith('s1');
  });
});
