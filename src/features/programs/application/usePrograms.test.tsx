import { renderHook, waitFor } from '@testing-library/react-native';

import { usePrograms } from './usePrograms';

// Evita cargar el cliente real de Supabase (exige variables de entorno) en los tests.
jest.mock('@/features/orders/data/supabaseOrderRepository', () => ({
  supabaseOrderRepository: {},
}));
jest.mock('@/core/data/offlineCache', () => ({
  readCache: jest.fn().mockResolvedValue(null),
  writeCache: jest.fn().mockResolvedValue(undefined),
}));

const today = () => '2026-12-08';

describe('usePrograms', () => {
  it('calcula los programas con el historial de pedidos', async () => {
    const repository = {
      list: jest.fn().mockResolvedValue({
        ok: true,
        data: [{ pedidoEl: '2026-12-01', estado: 'recibido', puntos: 3700, descuentoPct: 40 }],
      }),
    };
    const { result } = await renderHook(() => usePrograms(repository, today));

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
    const { result } = await renderHook(() => usePrograms(repository, today));

    await waitFor(() =>
      expect(result.current.state).toEqual({ status: 'error', message: 'Sin conexión' }),
    );
  });
});
