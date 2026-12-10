import { renderHook } from '@testing-library/react-native';

import type { PlanRepository } from '../domain/planRepository';
import { usePlanActions } from './usePlans';

jest.mock('../data/supabasePlanRepository', () => ({ supabasePlanRepository: {} }));

function fakeRepo(overrides: Partial<PlanRepository> = {}): PlanRepository {
  return {
    myPlan: jest.fn(),
    settings: jest.fn(),
    myRequests: jest.fn(),
    uploadReceipt: jest.fn().mockResolvedValue({ ok: true, data: 'u1/foto.jpg' }),
    submitRequest: jest.fn().mockResolvedValue({ ok: true, data: null }),
    cancelRequest: jest.fn(),
    adminRequests: jest.fn(),
    resolve: jest.fn(),
    receiptUrl: jest.fn(),
    ...overrides,
  };
}

describe('usePlanActions.submit', () => {
  it('sube la foto y manda su ruta', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => usePlanActions(repo));
    const outcome = await result.current.submit({
      plan: 'pro',
      periodo: 'mes',
      receiptUri: 'file:///foto.jpg',
      nota: ' hola ',
    });
    expect(outcome).toEqual({ ok: true });
    expect(repo.uploadReceipt).toHaveBeenCalledWith('file:///foto.jpg');
    expect(repo.submitRequest).toHaveBeenCalledWith({
      plan: 'pro',
      periodo: 'mes',
      comprobantePath: 'u1/foto.jpg',
      nota: 'hola',
    });
  });

  it('sin foto no sube nada', async () => {
    const repo = fakeRepo();
    const { result } = await renderHook(() => usePlanActions(repo));
    await result.current.submit({ plan: 'pro_lider', periodo: 'anio', receiptUri: null, nota: '' });
    expect(repo.uploadReceipt).not.toHaveBeenCalled();
    expect(repo.submitRequest).toHaveBeenCalledWith({
      plan: 'pro_lider',
      periodo: 'anio',
      comprobantePath: null,
      nota: null,
    });
  });

  it('si la foto no sube, no avisa el pago', async () => {
    const repo = fakeRepo({
      uploadReceipt: jest.fn().mockResolvedValue({ ok: false, message: 'No subió' }),
    });
    const { result } = await renderHook(() => usePlanActions(repo));
    const outcome = await result.current.submit({
      plan: 'pro',
      periodo: 'mes',
      receiptUri: 'file:///foto.jpg',
      nota: '',
    });
    expect(outcome).toEqual({ ok: false, message: 'No subió' });
    expect(repo.submitRequest).not.toHaveBeenCalled();
  });
});
