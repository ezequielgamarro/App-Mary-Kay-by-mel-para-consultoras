import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { useOrderActions } from '../application/useOrders';
import { QuickOrderScreen } from './QuickOrderScreen';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: mockReplace,
    canGoBack: () => true,
  }),
}));
jest.mock('@expo/vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('../application/useOrders', () => ({ useOrderActions: jest.fn() }));

const mockedActions = jest.mocked(useOrderActions);

function setup(result: unknown) {
  const saveQuick = jest.fn().mockResolvedValue(result);
  mockedActions.mockReturnValue({
    save: jest.fn(),
    saveQuick,
    savePoints: jest.fn(),
    receive: jest.fn(),
    cancel: jest.fn(),
    remove: jest.fn(),
  });
  return saveQuick;
}

beforeEach(() => mockReplace.mockClear());

describe('QuickOrderScreen', () => {
  it('guarda puntos y descuento y vuelve a la lista', async () => {
    const saveQuick = setup({ ok: true, orderId: 'o5' });
    await render(<QuickOrderScreen />);
    await fireEvent.changeText(screen.getByLabelText('Puntos del pedido'), '150');
    await fireEvent.changeText(screen.getByLabelText('Fecha del pedido'), '05/11/2026');
    await fireEvent.changeText(screen.getByLabelText('Nota (opcional)'), 'ciclo 11');
    await fireEvent.press(screen.getByRole('radio', { name: '35 por ciento de descuento' }));
    await fireEvent.press(screen.getByText('Guardar pedido'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/pedidos'));
    expect(saveQuick).toHaveBeenCalledWith({
      puntos: '150',
      fecha: '05/11/2026',
      notas: 'ciclo 11',
      descuento: 35,
    });
  });

  it('ayuda a cargar los puntos: placeholder y foco en el campo', async () => {
    setup({ ok: true, orderId: 'o5' });
    await render(<QuickOrderScreen />);
    const input = screen.getByLabelText('Puntos del pedido');
    expect(input.props.placeholder).toBe('Ej.: 450');
    expect(input.props.autoFocus).toBe(true);
    expect(
      screen.getByText('O anotá los puntos y el descuento que te muestra la página de tu empresa.'),
    ).toBeTruthy();
  });

  it('muestra el error bajo el campo de puntos y no navega', async () => {
    setup({ ok: false, field: 'puntos', message: 'Ingresá los puntos del pedido.' });
    await render(<QuickOrderScreen />);
    await fireEvent.press(screen.getByText('Guardar pedido'));
    expect(await screen.findByText('Ingresá los puntos del pedido.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
