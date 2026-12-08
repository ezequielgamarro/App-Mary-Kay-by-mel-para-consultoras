import { fireEvent, render, screen } from '@testing-library/react-native';

import { usePrograms } from '../application/usePrograms';
import { programas } from '../domain/programs';
import { ProgramsScreen } from './ProgramsScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/navigation/useGoBack', () => ({ useGoBack: () => jest.fn() }));
jest.mock('../application/usePrograms', () => ({ usePrograms: jest.fn() }));

const mocked = jest.mocked(usePrograms);

function mockState(state: ReturnType<typeof usePrograms>['state']) {
  const retry = jest.fn();
  mocked.mockReturnValue({ state, retry, refresh: jest.fn() });
  return retry;
}

describe('ProgramsScreen', () => {
  it('muestra los tres programas, la escalera de niveles y el acceso al Manual', async () => {
    mockState({ status: 'ready', data: programas([], '2026-12-08') });
    await render(<ProgramsScreen />);

    expect(screen.getByText('Círculo Rosa')).toBeTruthy();
    expect(screen.getByText('Consultora Estrella')).toBeTruthy();
    expect(screen.getByText('Corte de Ventas')).toBeTruthy();
    expect(screen.getByLabelText('Esmeralda: desde 7.200 puntos')).toBeTruthy();
    await fireEvent.press(screen.getByText('¿Cómo funciona cada programa?'));
    expect(mockPush).toHaveBeenCalledWith('/manual');
  });

  it('si falla, ofrece reintentar', async () => {
    const retry = mockState({ status: 'error', message: 'Sin conexión' });
    await render(<ProgramsScreen />);

    await fireEvent.press(screen.getByText('Reintentar'));
    expect(retry).toHaveBeenCalled();
  });
});
