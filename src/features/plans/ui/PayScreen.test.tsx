import { fireEvent, render, screen } from '@testing-library/react-native';

import { useMyPlan, usePaySettings, usePlanActions } from '../application/usePlans';
import type { PaySettings } from '../domain/plan';
import { PayScreen } from './PayScreen';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/media/pickImage', () => ({ pickImage: jest.fn() }));
jest.mock('../application/usePlans', () => ({
  useMyPlan: jest.fn(),
  usePaySettings: jest.fn(),
  usePlanActions: jest.fn(),
}));

const settings: PaySettings = {
  precioProMes: 699000,
  precioProAnio: 6990000,
  precioLiderMes: 1499000,
  precioLiderAnio: 14990000,
  alias: 'bella.mk',
  cbu: '',
  titular: 'Mel',
};

function setup(data: PaySettings) {
  const submit = jest.fn().mockResolvedValue({ ok: true });
  jest.mocked(useMyPlan).mockReturnValue({
    state: {
      status: 'ready',
      data: {
        plan: 'gratis',
        hasta: null,
        liderPorEquipo: false,
        activas: 0,
        referencia: 'BELLA-ABC123',
        clientas: 1,
        limiteClientas: 7,
        esAdmin: false,
      },
    },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  jest.mocked(usePaySettings).mockReturnValue({
    state: { status: 'ready', data },
    retry: jest.fn(),
    refresh: jest.fn(),
  });
  jest.mocked(usePlanActions).mockReturnValue({ submit, cancel: jest.fn() });
  return submit;
}

describe('PayScreen', () => {
  it('cambia el precio al elegir «Por año»', async () => {
    setup(settings);
    await render(<PayScreen />);
    expect(screen.getByText('$ 6.990')).toBeTruthy();
    await fireEvent.press(screen.getByText('Por año'));
    expect(screen.getByText('$ 69.900')).toBeTruthy();
    expect(screen.getByText('BELLA-ABC123')).toBeTruthy();
  });

  it('con datos de transferencia deja avisar el pago', async () => {
    const submit = setup(settings);
    await render(<PayScreen />);
    await fireEvent.press(screen.getByText('Ya transferí'));
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ plan: 'pro', periodo: 'mes', receiptUri: null }),
    );
  });

  it('sin datos de transferencia avisa y no deja enviar', async () => {
    const submit = setup({ ...settings, alias: '', cbu: '' });
    await render(<PayScreen />);
    expect(
      screen.getByText(
        'Todavía no cargamos los datos para transferir. Escribinos y te los pasamos.',
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('Ya transferí'));
    expect(submit).not.toHaveBeenCalled();
  });
});
