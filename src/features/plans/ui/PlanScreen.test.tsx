import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { confirmDestructive } from '@/core/ui/confirm';

import { useMyPlan, useMyRequests, usePlanActions } from '../application/usePlans';
import type { MyPlan, PaymentRequest } from '../domain/plan';
import { PlanScreen } from './PlanScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/ui/confirm', () => ({ confirmDestructive: jest.fn() }));
jest.mock('../application/usePlans', () => ({
  useMyPlan: jest.fn(),
  useMyRequests: jest.fn(),
  usePlanActions: jest.fn(),
}));

const free: MyPlan = {
  plan: 'gratis',
  hasta: null,
  liderPorEquipo: false,
  activas: 0,
  referencia: 'BELLA-ABC123',
  clientas: 3,
  limiteClientas: 7,
  esAdmin: false,
};

const pending: PaymentRequest = {
  id: 'r1',
  plan: 'pro',
  periodo: 'mes',
  montoCentavos: 699000,
  comprobantePath: null,
  nota: null,
  estado: 'pendiente',
  motivoRechazo: null,
  diasOtorgados: null,
  createdAt: '2026-12-09T15:00:00Z',
  resueltoEl: null,
};

function setup(myPlan: MyPlan, requests: PaymentRequest[]) {
  const cancel = jest.fn().mockResolvedValue({ ok: true });
  const refreshRequests = jest.fn();
  jest.mocked(useMyPlan).mockReturnValue({
    state: { status: 'ready', data: myPlan },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  jest.mocked(useMyRequests).mockReturnValue({
    state: { status: 'ready', data: requests },
    retry: jest.fn(),
    refresh: refreshRequests,
  });
  jest.mocked(usePlanActions).mockReturnValue({ submit: jest.fn(), cancel });
  return { cancel, refreshRequests };
}

beforeEach(() => mockPush.mockClear());

describe('PlanScreen', () => {
  it('en gratis muestra las clientas y el botón «Pasate a Pro»', async () => {
    setup(free, []);
    await render(<PlanScreen />);
    expect(screen.getByText('Plan gratis: 3 de 7 clientas')).toBeTruthy();
    await fireEvent.press(screen.getByText('Pasate a Pro'));
    expect(mockPush).toHaveBeenCalledWith('/plan/pagar');
    expect(screen.queryByText('Revisar pagos')).toBeNull();
  });

  it('con un aviso pendiente oculta el botón y deja retirarlo', async () => {
    const { cancel, refreshRequests } = setup(free, [pending]);
    jest.mocked(confirmDestructive).mockResolvedValue(true);
    await render(<PlanScreen />);
    expect(screen.queryByText('Pasate a Pro')).toBeNull();
    expect(screen.getByText('Estamos revisando tu transferencia')).toBeTruthy();
    await fireEvent.press(screen.getByText('Retirar aviso'));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith('r1'));
    expect(refreshRequests).toHaveBeenCalled();
  });

  it('muestra el motivo del último rechazo', async () => {
    setup(free, [{ ...pending, estado: 'rechazado', motivoRechazo: 'No vimos la plata' }]);
    await render(<PlanScreen />);
    expect(screen.getByText(/No vimos la plata/)).toBeTruthy();
    expect(screen.getByText('Pasate a Pro')).toBeTruthy();
  });

  it('ofrece «Renovar» a quien ya paga Pro', async () => {
    setup({ ...free, plan: 'pro', hasta: '2027-01-09', limiteClientas: null }, []);
    await render(<PlanScreen />);
    expect(screen.getByText('Renovar')).toBeTruthy();
  });

  it('el administrador ve «Revisar pagos»', async () => {
    setup({ ...free, esAdmin: true }, []);
    await render(<PlanScreen />);
    await fireEvent.press(screen.getByText('Revisar pagos'));
    expect(mockPush).toHaveBeenCalledWith('/plan/admin');
  });
});
