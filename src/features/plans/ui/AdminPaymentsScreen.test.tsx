import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { confirmAction } from '@/core/ui/confirm';

import { useAdminActions, useAdminRequests, useMyPlan } from '../application/usePlans';
import type { AdminPaymentRequest } from '../domain/plan';
import { AdminPaymentsScreen } from './AdminPaymentsScreen';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/ui/confirm', () => ({ confirmAction: jest.fn() }));
jest.mock('../application/usePlans', () => ({
  useMyPlan: jest.fn(),
  useAdminRequests: jest.fn(),
  useAdminActions: jest.fn(),
}));

const request: AdminPaymentRequest = {
  id: 'r1',
  userId: 'u1',
  nombre: 'Ana Pérez',
  referencia: 'BELLA-AAAAAA',
  plan: 'pro',
  periodo: 'mes',
  montoCentavos: 699000,
  comprobantePath: 'u1/foto.jpg',
  nota: 'Transferí hoy',
  estado: 'pendiente',
  motivoRechazo: null,
  diasOtorgados: null,
  createdAt: '2026-12-09T15:00:00Z',
  resueltoEl: null,
  planHasta: null,
};

function setup(esAdmin: boolean) {
  const resolve = jest.fn().mockResolvedValue({ ok: true });
  const refresh = jest.fn();
  jest.mocked(useMyPlan).mockReturnValue({
    state: {
      status: 'ready',
      data: {
        plan: 'gratis',
        hasta: null,
        liderPorEquipo: false,
        activas: 0,
        referencia: 'BELLA-X',
        clientas: 0,
        limiteClientas: 7,
        esAdmin,
      },
    },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  jest.mocked(useAdminRequests).mockReturnValue({
    state: { status: 'ready', data: [request] },
    retry: jest.fn(),
    refresh,
  });
  jest.mocked(useAdminActions).mockReturnValue({ resolve, receiptUrl: jest.fn() });
  return { resolve, refresh };
}

describe('AdminPaymentsScreen', () => {
  it('a quien no es administradora le dice que la sección no es para ella', async () => {
    setup(false);
    await render(<AdminPaymentsScreen />);
    expect(screen.getByText('Esta sección es solo para administración.')).toBeTruthy();
    expect(screen.queryByText('Aprobar 30 días')).toBeNull();
  });

  it('aprueba 30 días solo después de confirmar', async () => {
    const { resolve, refresh } = setup(true);
    jest.mocked(confirmAction).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await render(<AdminPaymentsScreen />);
    await fireEvent.press(screen.getByText('Aprobar 30 días'));
    await waitFor(() => expect(confirmAction).toHaveBeenCalledTimes(1));
    expect(resolve).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Aprobar 30 días'));
    await waitFor(() => expect(resolve).toHaveBeenCalledWith('r1', true, 30, null));
    expect(refresh).toHaveBeenCalled();
  });

  it('rechaza con el motivo escrito', async () => {
    const { resolve } = setup(true);
    await render(<AdminPaymentsScreen />);
    await fireEvent.press(screen.getByText('Rechazar'));
    await fireEvent.changeText(screen.getByLabelText('Motivo (opcional)'), ' No llegó ');
    await fireEvent.press(screen.getByText('Confirmar rechazo'));
    await waitFor(() => expect(resolve).toHaveBeenCalledWith('r1', false, null, 'No llegó'));
  });
});
