import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { openWhatsapp } from '@/core/share/whatsapp';
import { confirmDestructive } from '@/core/ui/confirm';

import { useMyPlan, useMyRequests, usePaySettings, usePlanActions } from '../application/usePlans';
import type { MyPlan, PaymentRequest, PaySettings } from '../domain/plan';
import { PlanScreen } from './PlanScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/share/whatsapp', () => ({ openWhatsapp: jest.fn() }));
jest.mock('@/core/ui/confirm', () => ({ confirmDestructive: jest.fn() }));
jest.mock('../application/usePlans', () => ({
  useMyPlan: jest.fn(),
  useMyRequests: jest.fn(),
  usePaySettings: jest.fn(),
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

const settings: PaySettings = {
  precioProMes: 699000,
  precioProAnio: 6990000,
  precioLiderMes: 1499000,
  precioLiderAnio: 14990000,
  alias: '',
  cbu: '',
  titular: '',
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
  jest.mocked(usePaySettings).mockReturnValue({
    state: { status: 'ready', data: settings },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  jest.mocked(usePlanActions).mockReturnValue({ submit: jest.fn(), cancel });
  return { cancel, refreshRequests };
}

beforeEach(() => mockPush.mockClear());

describe('PlanScreen', () => {
  it('muestra los 3 planes con su precio y la cabecera', async () => {
    setup(free, []);
    await render(<PlanScreen />);
    expect(screen.getByText('Hacé crecer tu negocio')).toBeTruthy();
    expect(screen.getByText('Plan gratis: 3 de 7 clientas')).toBeTruthy();
    expect(screen.getByText('Gratis')).toBeTruthy();
    expect(screen.getByText('Pro')).toBeTruthy();
    expect(screen.getByText('Pro Líder')).toBeTruthy();
    expect(screen.getByText('$ 6.990')).toBeTruthy();
    expect(screen.getByText('$ 14.990')).toBeTruthy();
    expect(screen.getByText('Gratis con 20 consultoras activas en tu equipo')).toBeTruthy();
    expect(screen.getByText('Pagás por transferencia, sin tarjeta')).toBeTruthy();
    expect(screen.queryByText('Revisar pagos')).toBeNull();
  });

  it('marca el plan actual y deshabilita su botón', async () => {
    setup(free, []);
    await render(<PlanScreen />);
    expect(screen.getAllByText('Tu plan')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Tu plan actual' })).toBeDisabled();
  });

  it('«Por año» muestra el ahorro y los precios anuales', async () => {
    setup(free, []);
    await render(<PlanScreen />);
    await fireEvent.press(screen.getByText('Por año'));
    expect(screen.getByText('2 meses gratis: ahorrás $ 13.980')).toBeTruthy();
    expect(screen.getByText('$ 69.900')).toBeTruthy();
    expect(screen.getByText('$ 5.825 por mes')).toBeTruthy();
  });

  it('«Elegir Pro» navega a pagar con plan y período', async () => {
    setup(free, []);
    await render(<PlanScreen />);
    await fireEvent.press(screen.getByText('Elegir Pro'));
    expect(mockPush).toHaveBeenCalledWith('/plan/pagar?plan=pro&periodo=mes');
    await fireEvent.press(screen.getByText('Por año'));
    await fireEvent.press(screen.getByText('Elegir Pro Líder'));
    expect(mockPush).toHaveBeenCalledWith('/plan/pagar?plan=pro_lider&periodo=anio');
  });

  it('con un aviso pendiente no se puede elegir y se puede retirar', async () => {
    const { cancel, refreshRequests } = setup(free, [pending]);
    jest.mocked(confirmDestructive).mockResolvedValue(true);
    await render(<PlanScreen />);
    expect(screen.queryByText('Elegir Pro')).toBeNull();
    expect(screen.queryByText('Elegir Pro Líder')).toBeNull();
    expect(screen.getByText('Estamos revisando tu transferencia')).toBeTruthy();
    await fireEvent.press(screen.getByText('Retirar aviso'));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith('r1'));
    expect(refreshRequests).toHaveBeenCalled();
  });

  it('muestra el motivo del último rechazo', async () => {
    setup(free, [{ ...pending, estado: 'rechazado', motivoRechazo: 'No vimos la plata' }]);
    await render(<PlanScreen />);
    expect(screen.getByText(/No vimos la plata/)).toBeTruthy();
    expect(screen.getByText('Elegir Pro')).toBeTruthy();
  });

  it('ofrece «Renovar» en la tarjeta del plan Pro actual', async () => {
    setup({ ...free, plan: 'pro', hasta: '2027-01-09', limiteClientas: null }, []);
    await render(<PlanScreen />);
    expect(screen.getByText('Renovar')).toBeTruthy();
    expect(screen.getAllByText('Tu plan')).toHaveLength(2);
    expect(screen.getByText('Elegir Pro Líder')).toBeTruthy();
  });

  it('en la prueba marca Pro Líder y los días que quedan', async () => {
    const hasta = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
    setup({ ...free, plan: 'prueba', hasta, limiteClientas: null }, []);
    await render(<PlanScreen />);
    expect(screen.getByText('Tu prueba')).toBeTruthy();
    expect(screen.getByText(/Estás probando Pro Líder: te quedan/)).toBeTruthy();
  });

  it('muestra el avance hacia Pro Líder gratis', async () => {
    setup({ ...free, activas: 8 }, []);
    await render(<PlanScreen />);
    expect(screen.getByText('Tenés 8 de 20 consultoras activas')).toBeTruthy();
  });

  it('sin precios muestra las tarjetas igual y deja elegir', async () => {
    setup(free, []);
    jest.mocked(usePaySettings).mockReturnValue({
      state: { status: 'loading' },
      retry: jest.fn(),
      refresh: jest.fn(),
    });
    await render(<PlanScreen />);
    expect(screen.getAllByText('—')).toHaveLength(2);
    await fireEvent.press(screen.getByText('Elegir Pro'));
    expect(mockPush).toHaveBeenCalledWith('/plan/pagar?plan=pro&periodo=mes');
  });

  it('el administrador ve «Revisar pagos»', async () => {
    setup({ ...free, esAdmin: true }, []);
    await render(<PlanScreen />);
    await fireEvent.press(screen.getByText('Revisar pagos'));
    expect(mockPush).toHaveBeenCalledWith('/plan/admin');
  });

  it('«¿Dudas?» abre WhatsApp y muestra el error si falla', async () => {
    setup(free, []);
    jest
      .mocked(openWhatsapp)
      .mockResolvedValue({ ok: false, message: 'No pudimos abrir WhatsApp.' });
    await render(<PlanScreen />);
    await fireEvent.press(screen.getByText('¿Dudas? Escribinos por WhatsApp'));
    expect(openWhatsapp).toHaveBeenCalledWith('+54 9 381 355-3492', expect.any(String));
    expect(await screen.findByText('No pudimos abrir WhatsApp.')).toBeTruthy();
  });
});
