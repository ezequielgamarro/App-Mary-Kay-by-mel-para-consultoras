import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { useCirculoRosaEdit, usePrograms } from '../application/usePrograms';
import { programas } from '../domain/programs';
import { ProgramsScreen } from './ProgramsScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('@/core/navigation/useGoBack', () => ({ useGoBack: () => jest.fn() }));
jest.mock('../application/usePrograms', () => ({
  usePrograms: jest.fn(),
  useCirculoRosaEdit: jest.fn(),
}));

const mocked = jest.mocked(usePrograms);
const mockedEdit = jest.mocked(useCirculoRosaEdit);

beforeEach(() => {
  mockedEdit.mockReturnValue({ save: jest.fn().mockResolvedValue(true), busy: false, error: null });
});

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

  describe('corregir el mes del Círculo Rosa', () => {
    it('ofrece anotar el mes, arranca en el mes actual y guarda lo elegido', async () => {
      const save = jest.fn().mockResolvedValue(true);
      mockedEdit.mockReturnValue({ save, busy: false, error: null });
      mockState({
        status: 'ready',
        data: programas(
          [{ pedidoEl: '2026-12-01', estado: 'recibido', puntos: 100, descuentoPct: 35 }],
          '2026-12-08',
        ),
      });
      await render(<ProgramsScreen />);

      await fireEvent.press(screen.getByText('¿En qué mes vas? Corregir'));
      expect(screen.getByDisplayValue('1')).toBeTruthy();
      await fireEvent.changeText(screen.getByDisplayValue('1'), '6');
      await fireEvent.press(screen.getByText('Guardar'));
      await waitFor(() => expect(save).toHaveBeenCalledWith(6));
      // Sin nada anotado antes, no hay a qué «volver».
      expect(screen.queryByText('Volver a contar desde mis pedidos')).toBeNull();
    });

    it('si ya anotó un mes, puede volver a contar desde sus pedidos', async () => {
      const save = jest.fn().mockResolvedValue(true);
      mockedEdit.mockReturnValue({ save, busy: false, error: null });
      mockState({
        status: 'ready',
        data: programas([], '2026-12-08', { mes: 5, ref: '2026-12-01' }),
      });
      await render(<ProgramsScreen />);

      await fireEvent.press(screen.getByText('¿En qué mes vas? Corregir'));
      // Este mes todavía no pidió: ya tiene 4 cumplidos, cursa el mes 5.
      expect(screen.getByDisplayValue('5')).toBeTruthy();
      await fireEvent.press(screen.getByText('Volver a contar desde mis pedidos'));
      await waitFor(() => expect(save).toHaveBeenCalledWith(null));
    });

    it('muestra el error si no se pudo guardar y se puede cancelar', async () => {
      mockedEdit.mockReturnValue({ save: jest.fn(), busy: false, error: 'No se pudo' });
      mockState({ status: 'ready', data: programas([], '2026-12-08') });
      await render(<ProgramsScreen />);

      await fireEvent.press(screen.getByText('¿En qué mes vas? Corregir'));
      expect(screen.getByText('No se pudo')).toBeTruthy();
      await fireEvent.press(screen.getByText('Cancelar'));
      expect(screen.getByText('¿En qué mes vas? Corregir')).toBeTruthy();
    });
  });
});
