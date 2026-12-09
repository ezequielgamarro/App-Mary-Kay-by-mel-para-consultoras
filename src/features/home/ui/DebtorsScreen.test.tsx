import { fireEvent, render, screen } from '@testing-library/react-native';

import { useDebtors } from '../application/useDebtors';
import type { DebtorDetail } from '../domain/debtors';
import { DebtorsScreen } from './DebtorsScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
  useFocusEffect: jest.fn(),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../application/useDebtors', () => ({ useDebtors: jest.fn() }));

const mockedUseDebtors = jest.mocked(useDebtors);

function debtor(overrides: Partial<DebtorDetail> = {}): DebtorDetail {
  return {
    clientId: 'c1',
    nombre: 'Marta Giménez',
    saldoCentavos: 6200000,
    venceEl: '2026-11-01',
    vencida: true,
    nota: 'Vencido hace 3 días',
    vencidoCentavos: 6200000,
    porVencerCentavos: 0,
    ...overrides,
  };
}

function mockState(state: ReturnType<typeof useDebtors>['state']) {
  const retry = jest.fn();
  mockedUseDebtors.mockReturnValue({ state, retry, refresh: jest.fn() });
  return retry;
}

beforeEach(() => mockPush.mockClear());

describe('DebtorsScreen', () => {
  it('lista a todas las clientas con el total y abre la ficha', async () => {
    mockState({
      status: 'ready',
      data: [
        debtor(),
        debtor({
          clientId: 'c2',
          nombre: 'Lucía',
          saldoCentavos: 1000000,
          vencida: false,
          nota: 'Vence en 2 días',
          vencidoCentavos: 0,
          porVencerCentavos: 1000000,
        }),
      ],
    });
    await render(<DebtorsScreen />);
    expect(screen.getByText('$ 72.000')).toBeTruthy();
    expect(screen.getByText('Vencido hace 3 días')).toBeTruthy();
    expect(screen.getByText('Vence en 2 días')).toBeTruthy();
    await fireEvent.press(screen.getByText('Lucía'));
    expect(mockPush).toHaveBeenCalledWith('/clientas/c2');
  });

  it('resume lo vencido, lo que vence en 7 días y el resto', async () => {
    mockState({
      status: 'ready',
      data: [
        debtor({ saldoCentavos: 5000000, vencidoCentavos: 3000000, porVencerCentavos: 500000 }),
      ],
    });
    await render(<DebtorsScreen />);
    expect(screen.getByText('1 clienta')).toBeTruthy();
    expect(screen.getByText('Vencido (1 clienta)')).toBeTruthy();
    expect(screen.getByText('$ 30.000')).toBeTruthy();
    expect(screen.getByText('Vence en 7 días')).toBeTruthy();
    expect(screen.getByText('$ 5.000')).toBeTruthy();
    expect(screen.getByText('Más adelante o sin fecha')).toBeTruthy();
    expect(screen.getByText('$ 15.000')).toBeTruthy();
  });

  it('avisa cuando nadie debe nada', async () => {
    mockState({ status: 'ready', data: [] });
    await render(<DebtorsScreen />);
    expect(screen.getByText('Todo al día')).toBeTruthy();
    expect(screen.getByText('Nadie te debe nada por ahora.')).toBeTruthy();
  });

  it('muestra el error y permite reintentar', async () => {
    const retry = mockState({ status: 'error', message: 'sin señal' });
    await render(<DebtorsScreen />);
    await fireEvent.press(screen.getByText('Reintentar'));
    expect(retry).toHaveBeenCalled();
  });

  it('muestra el indicador mientras carga', async () => {
    mockState({ status: 'loading' });
    await render(<DebtorsScreen />);
    expect(screen.getByLabelText('Cargando')).toBeTruthy();
  });
});
