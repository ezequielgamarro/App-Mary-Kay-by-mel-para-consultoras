import { renderHook, waitFor } from '@testing-library/react-native';

import type { GoalRepository } from '@/features/goals/domain/goalRepository';

import type { HomeTotals } from '../domain/homeSummary';
import type { HomeSummaryRepository } from '../domain/homeSummaryRepository';
import { useHomeSummary } from './useHomeSummary';

// Evita cargar el cliente real de Supabase (exige variables de entorno) en los tests.
jest.mock('../data/supabaseHomeSummaryRepository', () => ({ supabaseHomeSummaryRepository: {} }));
jest.mock('@/features/goals/data/supabaseGoalRepository', () => ({ supabaseGoalRepository: {} }));

const totals: HomeTotals = {
  vendidoMesCentavos: 500000,
  ventasMes: 1,
  gananciaMesCentavos: 120000,
  gastosMesCentavos: 20000,
  porCobrarCentavos: 500000,
  valorStockCentavos: 0,
  productosSinStock: 0,
  productosStockBajo: 0,
  deudoras: [{ clientId: 'c1', nombre: 'Marta', saldoCentavos: 500000, venceEl: null }],
};

function repos(summary: Partial<HomeSummaryRepository> = {}, goals: Partial<GoalRepository> = {}) {
  return {
    summary: {
      totals: jest.fn().mockResolvedValue({ ok: true, data: totals }),
      ...summary,
    } as HomeSummaryRepository,
    goals: {
      get: jest.fn().mockResolvedValue({
        ok: true,
        data: { id: 'g', mes: '2026-11-01', ventasCentavos: 1000000, gananciaCentavos: null },
      }),
      ...goals,
    } as unknown as GoalRepository,
  };
}

const today = () => '2026-11-10';

describe('useHomeSummary', () => {
  it('pide los totales del día y la meta del mes', async () => {
    const r = repos();
    const { result } = await renderHook(() => useHomeSummary(r, today));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(r.summary.totals).toHaveBeenCalledWith('2026-11-10');
    expect(r.goals.get).toHaveBeenCalledWith('2026-11-01');
    expect(result.current.state).toMatchObject({
      status: 'ready',
      data: {
        vendidoMesCentavos: 500000,
        porCobrarCentavos: 500000,
        gananciaNetaCentavos: 100000,
        meta: { ventasPct: 50 },
        deudoras: [{ nombre: 'Marta', nota: 'Con saldo' }],
      },
    });
  });

  it('muestra el error si fallan los totales', async () => {
    const r = repos({ totals: jest.fn().mockResolvedValue({ ok: false, message: 'sin señal' }) });
    const { result } = await renderHook(() => useHomeSummary(r, today));
    await waitFor(() =>
      expect(result.current.state).toEqual({ status: 'error', message: 'sin señal' }),
    );
  });

  it('muestra el error si falla la meta', async () => {
    const r = repos({}, { get: jest.fn().mockResolvedValue({ ok: false, message: 'meta caída' }) });
    const { result } = await renderHook(() => useHomeSummary(r, today));
    await waitFor(() =>
      expect(result.current.state).toEqual({ status: 'error', message: 'meta caída' }),
    );
  });
});
