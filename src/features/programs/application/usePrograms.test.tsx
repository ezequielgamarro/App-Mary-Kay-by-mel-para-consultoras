import { act, renderHook, waitFor } from '@testing-library/react-native';

import { useCirculoRosaEdit, usePrograms } from './usePrograms';

// Evita cargar el cliente real de Supabase (exige variables de entorno) en los tests.
jest.mock('@/features/orders/data/supabaseOrderRepository', () => ({
  supabaseOrderRepository: {},
}));
jest.mock('../data/supabaseCirculoRepository', () => ({ supabaseCirculoRepository: {} }));
jest.mock('@/core/data/offlineCache', () => ({
  readCache: jest.fn().mockResolvedValue(null),
  writeCache: jest.fn().mockResolvedValue(undefined),
}));

const today = () => '2026-12-08';
const sinBase = { get: jest.fn().mockResolvedValue({ ok: true, data: null }) };

describe('usePrograms', () => {
  it('calcula los programas con el historial de pedidos', async () => {
    const repository = {
      list: jest.fn().mockResolvedValue({
        ok: true,
        data: [{ pedidoEl: '2026-12-01', estado: 'recibido', puntos: 3700, descuentoPct: 40 }],
      }),
    };
    const { result } = await renderHook(() => usePrograms(repository, today, sinBase));

    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    const state = result.current.state;
    if (state.status !== 'ready') throw new Error('sin datos');
    expect(state.data.estrella.nivel).toBe('Zafiro');
    expect(state.data.circulo).toMatchObject({ racha: 1, nivelMes: 'Gold' });
  });

  it('pasa el error del repositorio', async () => {
    const repository = {
      list: jest.fn().mockResolvedValue({ ok: false, message: 'Sin conexión' }),
    };
    const { result } = await renderHook(() => usePrograms(repository, today, sinBase));

    await waitFor(() =>
      expect(result.current.state).toEqual({ status: 'error', message: 'Sin conexión' }),
    );
  });

  it('usa el mes del Círculo Rosa que anotó la consultora', async () => {
    const repository = {
      list: jest.fn().mockResolvedValue({
        ok: true,
        data: [{ pedidoEl: '2026-12-01', estado: 'recibido', puntos: 100, descuentoPct: 35 }],
      }),
    };
    const base = { mes: 5, ref: '2026-12-01' };
    const circulo = { get: jest.fn().mockResolvedValue({ ok: true, data: base }) };
    const { result } = await renderHook(() => usePrograms(repository, today, circulo));

    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    const state = result.current.state;
    if (state.status !== 'ready') throw new Error('sin datos');
    expect(state.data.circulo.racha).toBe(5);
    expect(state.data.circuloBase).toEqual(base);
  });

  it('si no se puede leer el perfil, pasa el error', async () => {
    const repository = { list: jest.fn().mockResolvedValue({ ok: true, data: [] }) };
    const circulo = { get: jest.fn().mockResolvedValue({ ok: false, message: 'Sin perfil' }) };
    const { result } = await renderHook(() => usePrograms(repository, today, circulo));
    await waitFor(() =>
      expect(result.current.state).toEqual({ status: 'error', message: 'Sin perfil' }),
    );
  });
});

describe('useCirculoRosaEdit', () => {
  it('guarda el mes y avisa para recargar', async () => {
    const repository = { set: jest.fn().mockResolvedValue({ ok: true, data: null }) };
    const onSaved = jest.fn();
    const { result } = await renderHook(() => useCirculoRosaEdit(onSaved, repository));
    await act(async () => {
      expect(await result.current.save(6)).toBe(true);
    });
    expect(repository.set).toHaveBeenCalledWith(6);
    expect(onSaved).toHaveBeenCalled();
  });

  it('null vuelve a contar desde los pedidos', async () => {
    const repository = { set: jest.fn().mockResolvedValue({ ok: true, data: null }) };
    const { result } = await renderHook(() => useCirculoRosaEdit(jest.fn(), repository));
    await act(async () => {
      await result.current.save(null);
    });
    expect(repository.set).toHaveBeenCalledWith(null);
  });

  it('rechaza un mes fuera de rango sin llamar a la base', async () => {
    const repository = { set: jest.fn() };
    const { result } = await renderHook(() => useCirculoRosaEdit(jest.fn(), repository));
    await act(async () => {
      expect(await result.current.save(0)).toBe(false);
    });
    expect(repository.set).not.toHaveBeenCalled();
    expect(result.current.error).toBe('Elegí un mes entre 1 y 120.');
  });

  it('muestra el error de la base y no recarga', async () => {
    const repository = { set: jest.fn().mockResolvedValue({ ok: false, message: 'No se pudo' }) };
    const onSaved = jest.fn();
    const { result } = await renderHook(() => useCirculoRosaEdit(onSaved, repository));
    await act(async () => {
      expect(await result.current.save(4)).toBe(false);
    });
    expect(result.current.error).toBe('No se pudo');
    expect(onSaved).not.toHaveBeenCalled();
  });
});
