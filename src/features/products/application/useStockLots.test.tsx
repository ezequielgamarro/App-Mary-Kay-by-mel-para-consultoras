import { act, renderHook, waitFor } from '@testing-library/react-native';

import type { ProductRepository } from '../domain/productRepository';
import type { StockLot } from '../domain/stockLot';
import { useStockLots } from './useStockLots';

// Evita cargar el cliente real de Supabase (exige variables de entorno) en los tests.
jest.mock('../data/supabaseProductRepository', () => ({ supabaseProductRepository: {} }));

const lot: StockLot = {
  id: 'l1',
  productId: 'p1',
  orderId: null,
  origen: 'manual',
  cantidad: 3,
  restante: 3,
  costoCentavos: 2_450_000,
  descuentoPct: 30 as never,
  createdAt: '2026-11-12T10:00:00Z',
};

function fakeRepo(overrides: Partial<ProductRepository> = {}) {
  return {
    listLots: jest.fn().mockResolvedValue({ ok: true, data: [lot] }),
    addStock: jest.fn().mockResolvedValue({ ok: true, data: null }),
    setLotCost: jest.fn().mockResolvedValue({ ok: true, data: null }),
    ...overrides,
  } as unknown as ProductRepository;
}

describe('useStockLots', () => {
  it('carga los lotes del producto', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useStockLots('p1', repo));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(repo.listLots).toHaveBeenCalledWith('p1');
  });

  it('corregir un lote llama a setLotCost y recarga los lotes', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useStockLots('p1', repo));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    let saved: { ok: boolean } = { ok: false };
    await act(async () => {
      saved = await result.current.setLotCost('l1', { descuentoPct: 35 });
    });
    expect(saved.ok).toBe(true);
    expect(repo.setLotCost).toHaveBeenCalledWith('l1', { descuentoPct: 35 });
    await waitFor(() => expect(repo.listLots).toHaveBeenCalledTimes(2));
  });

  it('sumar unidades llama a addStock con el costo indicado y recarga', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => useStockLots('p1', repo));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    await act(async () => {
      await result.current.addStock(4, { costoCentavos: 2_000_000 });
    });
    expect(repo.addStock).toHaveBeenCalledWith('p1', 4, { costoCentavos: 2_000_000 });
    await waitFor(() => expect(repo.listLots).toHaveBeenCalledTimes(2));
  });

  it('si la base rechaza el cambio, devuelve el mensaje y no recarga', async () => {
    const repo = fakeRepo({
      setLotCost: jest.fn().mockResolvedValue({ ok: false, message: 'Descuento inválido' }),
    });
    const { result } = await renderHook(() => useStockLots('p1', repo));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    let saved: unknown;
    await act(async () => {
      saved = await result.current.setLotCost('l1', { descuentoPct: 25 });
    });
    expect(saved).toEqual({ ok: false, message: 'Descuento inválido' });
    expect(repo.listLots).toHaveBeenCalledTimes(1);
  });
});
